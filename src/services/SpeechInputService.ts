import type { SpeechProviderType, SupportedLanguage } from '../types/domain';
import { consentService } from './ConsentService';
import { wisprFlowAdapter } from './WisprFlowAdapter';

export interface SpeechProviderInfo {
  id: SpeechProviderType;
  label: string;
  available: boolean;
  requiresExternalConsent: boolean;
  note: string;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

const LANG_TO_BCP47: Record<SupportedLanguage, string> = {
  en: 'en-IN',
  ta: 'ta-IN',
  hi: 'hi-IN',
};

export class SpeechInputService {
  private recognition: BrowserSpeechRecognition | null = null;
  private isListening = false;
  private isPausedForTts = false;

  getAvailableProviders(isSensitiveChildInfo = false): SpeechProviderInfo[] {
    const wisprStatus = wisprFlowAdapter.getStatus();
    const hasBrowserSpeech = this.hasBrowserSpeechRecognition();
    const externalConsented = consentService.hasConsent('externalVoiceTranscription');

    return [
      {
        id: 'wispr_flow_api',
        label: 'Wispr Flow Official API',
        available: wisprStatus.apiConfigured && (!isSensitiveChildInfo || externalConsented),
        requiresExternalConsent: true,
        note: wisprStatus.apiConfigured
          ? 'Official API configured'
          : 'Requires approved Wispr Flow developer API access',
      },
      {
        id: 'wispr_flow_external',
        label: 'Wispr Flow External Dictation',
        available: !isSensitiveChildInfo || externalConsented,
        requiresExternalConsent: true,
        note: 'Use Wispr Flow app/keyboard directly in any editable transcript box',
      },
      {
        id: 'on_device_speech',
        label: 'On-Device Speech Recognition',
        available: false,
        requiresExternalConsent: false,
        note: 'Requires native Android/iOS offline speech pack via Capacitor bridge',
      },
      {
        id: 'browser_speech',
        label: 'Browser Speech Recognition',
        available: hasBrowserSpeech && (!isSensitiveChildInfo || externalConsented),
        requiresExternalConsent: true,
        note: hasBrowserSpeech
          ? 'Web Speech API (requires browser microphone permission)'
          : 'Not supported in this browser',
      },
      {
        id: 'manual',
        label: 'Manual Text Input',
        available: true,
        requiresExternalConsent: false,
        note: 'Always available offline & private',
      },
    ];
  }

  hasBrowserSpeechRecognition(): boolean {
    if (typeof window === 'undefined') return false;
    const win = window as unknown as Record<string, unknown>;
    return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  }

  async requestMicrophonePermission(): Promise<'granted' | 'denied' | 'unavailable'> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return 'unavailable';
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      stream.getTracks().forEach((t) => t.stop());
      return 'granted';
    } catch {
      return 'denied';
    }
  }

  pauseForTts(paused: boolean): void {
    this.isPausedForTts = paused;
    if (paused && this.isListening) {
      this.stopListening();
    }
  }

  startBrowserListening(
    language: SupportedLanguage,
    onTranscript: (text: string, isFinal: boolean) => void,
    onError: (message: string) => void,
    onEnd: () => void
  ): boolean {
    if (!consentService.hasConsent('externalVoiceTranscription')) {
      onError('Allow external voice transcription before using browser speech recognition. You can type instead.');
      return false;
    }
    if (this.isPausedForTts) {
      onError('Microphone paused while voice response is playing to prevent audio feedback.');
      return false;
    }

    const win = window as unknown as Record<string, new () => BrowserSpeechRecognition>;
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      onError('Browser speech recognition is unavailable. Use Wispr Flow external dictation or manual input.');
      return false;
    }

    try {
      this.stopListening();
      const rec = new RecognitionCtor();
      rec.lang = LANG_TO_BCP47[language] || 'en-IN';
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let combined = '';
        let anyFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0].transcript;
          if (event.results[i].isFinal) anyFinal = true;
        }
        onTranscript(combined.trim(), anyFinal);
      };

      rec.onerror = (event) => {
        onError(`Speech recognition error: ${event.error}`);
      };

      rec.onend = () => {
        this.isListening = false;
        onEnd();
      };

      this.recognition = rec;
      this.isListening = true;
      rec.start();
      return true;
    } catch (err) {
      this.isListening = false;
      onError(err instanceof Error ? err.message : 'Unable to start speech recognition.');
      return false;
    }
  }

  stopListening(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.recognition = null;
    }
    this.isListening = false;
  }

  getListeningState(): boolean {
    return this.isListening;
  }
}

export const speechInputService = new SpeechInputService();
