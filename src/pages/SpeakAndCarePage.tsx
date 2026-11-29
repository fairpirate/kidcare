import { AIResponse } from '../components/AIResponse';
import { useAIRequest } from '../hooks/useAIRequest';
import { AIRequestStatus } from '../components/AIRequestStatus';
import { AsyncStatus } from '../components/AsyncStatus';
import React, { useEffect, useRef, useState } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonButton,
  IonIcon,
  IonTextarea,
  IonSelect,
  IonSelectOption,
  IonInput,
  IonBadge,
  IonText,
  IonToggle,
} from '@ionic/react';
import {
  micOutline,
  stopOutline,
  sparklesOutline,
  checkmarkDoneOutline,
  trashOutline,
  volumeHighOutline,
} from 'ionicons/icons';
import { useAppStore } from '../store/useAppStore';
import { AI_SOURCE_LABELS, HybridAIControls } from '../components/HybridAIControls';
import { ChildSelectorBar } from '../components/ChildSelectorBar';
import { speechInputService } from '../services/SpeechInputService';
import { wisprFlowAdapter } from '../services/WisprFlowAdapter';
import { hybridAIService, type ExtractedCareRecord } from '../services/HybridAIService';
import { textToSpeechService } from '../services/TextToSpeechService';
import { SPEECH_PRIORITY } from '../services/AudioPriorityQueue';
import type { CareEventCategory, SupportedLanguage } from '../types/domain';

const CATEGORIES: CareEventCategory[] = [
  'food',
  'water',
  'sleep',
  'wake_up',
  'physical_activity',
  'learning',
  'hygiene',
  'mood',
  'caregiver_observation',
  'appointment',
  'reminder',
  'safety_incident',
];

export const SpeakAndCarePage: React.FC = () => {
  const { user, children, selectedChildId, addCareEvent, voiceSettings, consent, updateConsent } = useAppStore();
  const child = children.find((c) => c.id === selectedChildId) || children[0];
  const aiRequest = useAIRequest(child?.id);

  const activeChildRef = useRef(child?.id);
  activeChildRef.current = child?.id;
  const [language, setLanguage] = useState<SupportedLanguage>(voiceSettings.language || 'en');
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [requestingMic, setRequestingMic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedCareRecord[]>([]);
  const [aiSource, setAiSource] = useState<string | null>(null);
  const [aiLatencyMs, setAiLatencyMs] = useState<number | null>(null);
  const [summaryResponse, setSummaryResponse] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => () => speechInputService.stopListening(), []);
  useEffect(() => {
    setExtracted([]); setSavedNotice(null); setSummaryResponse(null); setFallbackReason(null);
  }, [child?.id]);

  const wisprStatus = wisprFlowAdapter.getStatus();

  const handleToggleListening = async () => {
    setSpeechError(null);
    if (isListening) {
      speechInputService.stopListening();
      setIsListening(false);
      return;
    }

    if (!consent.externalVoiceTranscription) {
      setSpeechError('Allow external voice transcription below, or type your care note.');
      return;
    }
    if (requestingMic) return;
    setRequestingMic(true);
    try {
    const perm = await speechInputService.requestMicrophonePermission();
    if (perm !== 'granted') {
      setSpeechError('Microphone permission denied. Please allow microphone access or use Wispr Flow external dictation.');
      return;
    }

    const started = speechInputService.startBrowserListening(
      language,
      (text) => setTranscript(text),
      (err) => {
        setSpeechError(err);
        setIsListening(false);
      },
      () => setIsListening(false)
    );
    setIsListening(started);
    } catch (error) {
      setSpeechError(error instanceof Error ? error.message : 'Could not start the microphone.');
    } finally { setRequestingMic(false); }
  };

  const handleExtract = async () => {
    if (!child || !transcript.trim() || extracting) return;
    setExtracting(true);
    setSavedNotice(null);
    setSpeechError(null);
    try {
      const result = await aiRequest.run(signal => hybridAIService.extractCareEvents(transcript, child.displayName, language, signal));
      if (activeChildRef.current !== child.id) return;
      setExtracted(result.records);
      setFallbackReason(result.fallbackReason || null);
      setAiSource(result.source);
      setAiLatencyMs(result.latencyMs);
      setSummaryResponse(result.summaryResponse);
    } catch (error) {
      setSpeechError(error instanceof Error ? error.message : 'Could not extract care events. Please retry.');
    } finally {
      setExtracting(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!child || extracted.length === 0) return;

    if (saving) return;
    setSaving(true);
    try {
      for (const rec of extracted) {
      await addCareEvent({
        familyId: child.familyId,
        childId: child.id,
        category: rec.category,
        title: rec.title,
        description: rec.description,
        quantity: rec.quantity,
        durationMinutes: rec.durationMinutes,
        occurredAt: new Date().toISOString(),
        createdByUid: user?.uid || 'parent',
        createdByName: user?.displayName || 'Parent',
        source: 'ai_extracted',
        isPrivate: false,
      });
    }

    const confirmationText = `Saved ${extracted.length} care ${extracted.length === 1 ? 'record' : 'records'} for ${child.displayName}.`;
    setSavedNotice(confirmationText);
    setExtracted([]);
    setTranscript('');

    if (voiceSettings.spokenResponsesEnabled) {
      textToSpeechService.speak(confirmationText, SPEECH_PRIORITY.CONVERSATIONAL, {
        language,
        cooldownMs: 1000,
      });
    }
    } catch (error) {
      setSpeechError(error instanceof Error ? error.message : 'Could not save care records. Please retry.');
    } finally { setSaving(false); }
  };

  const updateRecord = (idx: number, patch: Partial<ExtractedCareRecord>) => {
    setExtracted((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const removeRecord = (idx: number) => {
    setExtracted((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Speak & Care</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <ChildSelectorBar />

        <div className="ion-padding" style={{ maxWidth: '900px', margin: '0 auto' }}>
          <HybridAIControls />
          <IonCard className="kc-card">
            <IonCardHeader>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <IonCardTitle>Voice-First Care Logging</IonCardTitle>
                  <IonCardSubtitle>{wisprStatus.label}</IonCardSubtitle>
                </div>
                <IonBadge color={wisprStatus.apiConfigured ? 'success' : 'tertiary'}>
                  {wisprStatus.apiConfigured ? 'Wispr API Adapter Configured' : 'Wispr External Dictation Ready'}
                </IonBadge>
              </div>
            </IonCardHeader>
            <IonCardContent>
              {extracting && <AIRequestStatus message="Extracting care events from your note…" onCancel={aiRequest.cancel} />}
              <p style={{ fontSize: '0.84rem', color: 'var(--kc-text-secondary)', marginTop: 0 }}>
                {wisprStatus.description}
              </p>

              <IonToggle checked={consent.externalVoiceTranscription} onIonChange={(event) => {
                updateConsent({ externalVoiceTranscription: event.detail.checked });
                if (!event.detail.checked) { speechInputService.stopListening(); setIsListening(false); }
              }}>Allow external voice transcription</IonToggle>
              <p>Browser speech recognition may send audio to your browser provider. Manual typing remains available.</p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '12px', alignItems: 'center' }}>
                <IonSelect
                  aria-label="Dictation Language"
                  value={language}
                  interface="popover"
                  onIonChange={(e) => setLanguage(e.detail.value as SupportedLanguage)}
                  style={{ maxWidth: '170px', border: '1px solid var(--kc-border)', borderRadius: '10px', padding: '0 8px' }}
                >
                  <IonSelectOption value="en">English (en-IN)</IonSelectOption>
                  <IonSelectOption value="ta">Tamil (ta-IN)</IonSelectOption>
                  <IonSelectOption value="hi">Hindi (hi-IN)</IonSelectOption>
                </IonSelect>

                <IonButton
                  color={isListening ? 'danger' : 'primary'}
                  disabled={requestingMic}
                  onClick={handleToggleListening}
                >
                  <IonIcon icon={isListening ? stopOutline : micOutline} slot="start" />
                  {isListening ? 'Stop Listening' : 'Push to Talk (Browser STT)'}
                </IonButton>

                <IonButton
                  fill="outline"
                  color="secondary"
                  onClick={() =>
                    setTranscript(
                      'My daughter woke up at seven, ate two idlis, played outside for thirty minutes and slept at one.'
                    )
                  }
                >
                  Load Demo Sentence
                </IonButton>
              </div>

              {requestingMic && <AsyncStatus message="Waiting for microphone permission…" />}
              {isListening && (
                <div className="kc-pill kc-pill-urgent" style={{ marginBottom: '10px' }}>
                  <span className="kc-recording-dot" />
                  <span>Listening in {language.toUpperCase()}... Speak naturally.</span>
                </div>
              )}

              <IonTextarea
                aria-label="Editable voice transcript"
                label="Transcript (Focus here to dictate with Wispr Flow or edit manually)"
                labelPlacement="stacked"
                fill="outline"
                rows={4}
                value={transcript}
                placeholder='Example: "My daughter woke up at seven, ate two idlis, played outside for thirty minutes and slept at one."'
                onIonInput={(e) => setTranscript(String(e.detail.value || ''))}
              />

              {speechError && (
                <IonText color="danger">
                  <p style={{ fontSize: '0.85rem' }}>{speechError}</p>
                </IonText>
              )}

              <div style={{ marginTop: '12px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <IonButton
                  color="primary"
                  disabled={!transcript.trim() || extracting || !child}
                  onClick={handleExtract}
                >
                  <IonIcon icon={sparklesOutline} slot="start" />
                  {extracting ? 'Extracting Events...' : 'Extract Structured Events'}
                </IonButton>
              </div>
            </IonCardContent>
          </IonCard>

          {extracted.length > 0 && (
            <IonCard className="kc-card">
              <IonCardHeader>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <IonCardTitle>Review & Confirm Extracted Records</IonCardTitle>
                    <IonCardSubtitle>
                      Source: {AI_SOURCE_LABELS[aiSource || 'unavailable']} · {aiLatencyMs} ms · Edit any field before saving
                    </IonCardSubtitle>
                  </div>
                </div>
              </IonCardHeader>
              <IonCardContent>
                {summaryResponse && <AIResponse text={summaryResponse} />}
                {fallbackReason && <p role="status">AI unavailable: {fallbackReason} Local rules prepared these records; review them before saving.</p>}
                {extracted.map((rec, idx) => (
                  <div
                    key={idx}
                    style={{
                      border: '1px solid var(--kc-border)',
                      borderRadius: '12px',
                      padding: '12px',
                      marginBottom: '10px',
                      background: 'var(--kc-bg-cream)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <IonSelect
                        aria-label="Event Category"
                        value={rec.category}
                        interface="popover"
                        onIonChange={(e) => updateRecord(idx, { category: e.detail.value as CareEventCategory })}
                        style={{ minWidth: '180px' }}
                      >
                        {CATEGORIES.map((cat) => (
                          <IonSelectOption key={cat} value={cat}>
                            {cat.replace(/_/g, ' ')}
                          </IonSelectOption>
                        ))}
                      </IonSelect>

                      <IonButton size="small" fill="clear" color="danger" onClick={() => removeRecord(idx)}>
                        <IonIcon icon={trashOutline} slot="icon-only" />
                      </IonButton>
                    </div>

                    <IonInput
                      label="Title"
                      labelPlacement="stacked"
                      value={rec.title}
                      onIonInput={(e) => updateRecord(idx, { title: String(e.detail.value || '') })}
                    />
                    <IonInput
                      label="Description"
                      labelPlacement="stacked"
                      value={rec.description}
                      onIonInput={(e) => updateRecord(idx, { description: String(e.detail.value || '') })}
                    />
                    {rec.quantity && (
                      <IonInput
                        label="Quantity"
                        labelPlacement="stacked"
                        value={rec.quantity}
                        onIonInput={(e) => updateRecord(idx, { quantity: String(e.detail.value || '') })}
                      />
                    )}
                  </div>
                ))}

                {saving && <AsyncStatus message="Saving your reviewed care records…" />}
                <IonButton expand="block" color="success" onClick={handleConfirmSave} disabled={saving}>
                  <IonIcon icon={checkmarkDoneOutline} slot="start" />
                  {saving ? 'Saving Records…' : `Confirm & Save ${extracted.length} Records`}
                </IonButton>
              </IonCardContent>
            </IonCard>
          )}

          {savedNotice && (
            <IonCard className="kc-card" style={{ background: 'var(--kc-bg-mint-soft)' }}>
              <IonCardContent style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div>
                  <strong>Saved!</strong> {savedNotice}
                </div>
                <IonButton
                  size="small"
                  fill="outline"
                  onClick={() => textToSpeechService.speak(savedNotice, SPEECH_PRIORITY.CONVERSATIONAL, { language, cooldownMs: 500 })}
                >
                  <IonIcon icon={volumeHighOutline} slot="start" />
                  Replay
                </IonButton>
              </IonCardContent>
            </IonCard>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};
