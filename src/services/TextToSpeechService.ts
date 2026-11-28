import type { SupportedLanguage, VoiceSettings, SpeechPriority } from '../types/domain';
import { AudioPriorityQueue, SPEECH_PRIORITY } from './AudioPriorityQueue';
import { localStorageService } from './LocalStorageService';
import { speechInputService } from './SpeechInputService';

const VOICE_SETTINGS_KEY = 'voice_settings';

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  spokenResponsesEnabled: true,
  safetyAnnouncementsEnabled: true,
  routineAnnouncementsEnabled: true,
  monitoringStatusAnnouncementsEnabled: true,
  caregiverSummariesEnabled: true,
  voiceMode: 'proactive',
  language: 'en',
  rate: 1.0,
  pitch: 1.0,
  volume: 1.0,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '06:30',
  criticalAlertOverride: true,
};

const LANG_CODE: Record<SupportedLanguage, string> = {
  en: 'en-IN',
  ta: 'ta-IN',
  hi: 'hi-IN',
};

export class TextToSpeechService {
  private queue = new AudioPriorityQueue();
  private isSpeaking = false;
  private currentPriority: SpeechPriority | null = null;
  private listeners = new Set<(speaking: boolean, text?: string) => void>();

  getSettings(): VoiceSettings {
    return localStorageService.get<VoiceSettings>(VOICE_SETTINGS_KEY, DEFAULT_VOICE_SETTINGS);
  }

  updateSettings(partial: Partial<VoiceSettings>): VoiceSettings {
    const updated = { ...this.getSettings(), ...partial };
    localStorageService.set(VOICE_SETTINGS_KEY, updated);
    return updated;
  }

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  getAvailableVoices(): SpeechSynthesisVoice[] {
    if (!this.isSupported()) return [];
    return window.speechSynthesis.getVoices();
  }

  subscribe(listener: (speaking: boolean, text?: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(speaking: boolean, text?: string): void {
    this.listeners.forEach((cb) => cb(speaking, text));
  }

  isInQuietHours(settings: VoiceSettings, now = new Date()): boolean {
    if (!settings.quietHoursEnabled) return false;
    const [startH, startM] = settings.quietHoursStart.split(':').map(Number);
    const [endH, endM] = settings.quietHoursEnd.split(':').map(Number);
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const startMins = startH * 60 + startM;
    const endMins = endH * 60 + endM;

    if (startMins <= endMins) {
      return currentMins >= startMins && currentMins <= endMins;
    }
    return currentMins >= startMins || currentMins <= endMins;
  }

  shouldSpeakForPriority(priority: SpeechPriority, settings: VoiceSettings): boolean {
    if (settings.voiceMode === 'silent') return false;

    const isCritical = priority >= SPEECH_PRIORITY.MONITORING_FAILURE;
    if (this.isInQuietHours(settings) && !(isCritical && settings.criticalAlertOverride)) {
      return false;
    }

    if (settings.voiceMode === 'safety_only') {
      return priority >= SPEECH_PRIORITY.SAFETY_OBSERVATION && settings.safetyAnnouncementsEnabled;
    }

    if (settings.voiceMode === 'conversational') {
      if (priority === SPEECH_PRIORITY.CONVERSATIONAL) return settings.spokenResponsesEnabled;
      return isCritical && settings.safetyAnnouncementsEnabled;
    }

    // Proactive mode
    if (priority >= SPEECH_PRIORITY.SAFETY_OBSERVATION) return settings.safetyAnnouncementsEnabled;
    if (priority === SPEECH_PRIORITY.ROUTINE_REMINDER) return settings.routineAnnouncementsEnabled;
    if (priority === SPEECH_PRIORITY.CONVERSATIONAL) return settings.spokenResponsesEnabled;
    return settings.caregiverSummariesEnabled;
  }

  speak(
    text: string,
    priority: SpeechPriority = SPEECH_PRIORITY.CONVERSATIONAL,
    options?: { dedupKey?: string; cooldownMs?: number; language?: SupportedLanguage }
  ): boolean {
    const settings = this.getSettings();
    if (!this.shouldSpeakForPriority(priority, settings)) {
      return false;
    }

    const result = this.queue.enqueue({
      text,
      priority,
      language: options?.language || settings.language,
      dedupKey: options?.dedupKey,
      cooldownMs: options?.cooldownMs,
    });

    if (!result.accepted) {
      return false;
    }

    if (
      result.shouldInterrupt &&
      this.isSpeaking &&
      this.currentPriority !== null &&
      priority > this.currentPriority
    ) {
      this.cancelCurrentSpeechOnly();
    }

    if (!this.isSpeaking) {
      this.processNext();
    }
    return true;
  }

  stopAll(): void {
    this.queue.clear();
    this.cancelCurrentSpeechOnly();
  }

  private cancelCurrentSpeechOnly(): void {
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking = false;
    this.currentPriority = null;
    speechInputService.pauseForTts(false);
    this.notify(false);
  }

  private processNext(): void {
    const next = this.queue.dequeue();
    if (!next) {
      this.isSpeaking = false;
      this.currentPriority = null;
      speechInputService.pauseForTts(false);
      this.notify(false);
      return;
    }

    if (!this.isSupported()) {
      this.processNext();
      return;
    }

    const settings = this.getSettings();
    const utterance = new SpeechSynthesisUtterance(next.text);
    utterance.lang = LANG_CODE[next.language] || 'en-IN';
    utterance.rate = settings.rate;
    utterance.pitch = settings.pitch;
    utterance.volume = settings.volume;

    if (settings.voiceURI) {
      const match = this.getAvailableVoices().find((v) => v.voiceURI === settings.voiceURI);
      if (match) utterance.voice = match;
    }

    this.isSpeaking = true;
    this.currentPriority = next.priority;
    speechInputService.pauseForTts(true);
    this.notify(true, next.text);

    utterance.onend = () => {
      this.isSpeaking = false;
      this.currentPriority = null;
      speechInputService.pauseForTts(false);
      this.notify(false);
      this.processNext();
    };

    utterance.onerror = () => {
      this.isSpeaking = false;
      this.currentPriority = null;
      speechInputService.pauseForTts(false);
      this.notify(false);
      this.processNext();
    };

    window.speechSynthesis.speak(utterance);
  }
}

export const textToSpeechService = new TextToSpeechService();
