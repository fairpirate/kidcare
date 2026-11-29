import { AIResponse } from '../components/AIResponse';
import { useAIRequest } from '../hooks/useAIRequest';
import { AIRequestStatus } from '../components/AIRequestStatus';
import React, { useRef, useState } from 'react';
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
  IonBadge,
  IonButtons,
  IonBackButton,
  IonText,
} from '@ionic/react';
import { cameraOutline, sparklesOutline, volumeHighOutline } from 'ionicons/icons';
import { AI_SOURCE_LABELS, HybridAIControls } from '../components/HybridAIControls';
import { useAppStore } from '../store/useAppStore';
import { photoAnalysisService, type PhotoAnalysisResult } from '../services/PhotoAnalysisService';
import { textToSpeechService } from '../services/TextToSpeechService';
import { SPEECH_PRIORITY } from '../services/AudioPriorityQueue';

export const PhotoAssistantPage: React.FC = () => {
  const { children, selectedChildId, voiceSettings } = useAppStore();
  const child = children.find((c) => c.id === selectedChildId) || children[0];
  const aiRequest = useAIRequest(child?.id);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string>('');
  const [question, setQuestion] = useState(
    'Check this room and tell me if anything could be dangerous for my two-year-old.'
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [imageReady, setImageReady] = useState(false);
  const [result, setResult] = useState<PhotoAnalysisResult | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(''); setImageReady(false);
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a JPEG or PNG photo under 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setError('Could not read this photo. Please choose another.');
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setPreviewUrl(dataUrl);
      setImageBase64(dataUrl.split(',')[1] || '');
      setResult(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    const image = imgRef.current;
    if (!image || !imageBase64) return;
    if (analyzing) return;
    setAnalyzing(true);
    setError('');
    setResult(null);
    try {
      const res = await aiRequest.run(signal => photoAnalysisService.analyzePhoto(
        image,
        imageBase64,
        question,
        child?.ageYears || 2,
        voiceSettings.language,
        previewUrl?.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
        signal
      ));
      setResult(res);
      if (voiceSettings.spokenResponsesEnabled) {
        textToSpeechService.speak(res.summary, SPEECH_PRIORITY.CONVERSATIONAL, {
          language: voiceSettings.language,
          cooldownMs: 1000,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo analysis failed. Please retry.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/tabs/home" />
          </IonButtons>
          <IonTitle>AI Photo Assistant</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          <HybridAIControls />
          {error && <IonText color="danger"><p role="alert">{error}</p></IonText>}
          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>Inspect Playroom, Toys, or Meals</IonCardTitle>
              <IonCardSubtitle>
                Runs local MediaPipe object detection first, then optional consented Hybrid AI analysis.
              </IonCardSubtitle>
            </IonCardHeader>
            <IonCardContent>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                capture="environment"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />

              {analyzing && <AIRequestStatus message="Inspecting your photo. The first scan may take longer while detection loads…" onCancel={aiRequest.cancel} />}
              <IonButton disabled={analyzing} color="secondary" onClick={() => fileInputRef.current?.click()}>
                <IonIcon icon={cameraOutline} slot="start" />
                Select or Capture Photo
              </IonButton>

              {previewUrl && (
                <div style={{ margin: '14px 0' }}>
                  <img
                    onLoad={() => setImageReady(true)}
                    onError={() => setError('Could not decode this photo.')}
                    ref={imgRef}
                    src={previewUrl}
                    alt="Selected childcare inspection photo"
                    style={{ maxWidth: '100%', maxHeight: '340px', borderRadius: '14px' }}
                  />
                </div>
              )}

              <IonTextarea
                label="Ask about this photo"
                labelPlacement="stacked"
                fill="outline"
                rows={3}
                value={question}
                onIonInput={(e) => setQuestion(String(e.detail.value || ''))}
                style={{ marginTop: '12px' }}
              />

              <IonButton
                expand="block"
                color="primary"
                disabled={!previewUrl || !imageReady || analyzing}
                onClick={handleAnalyze}
                style={{ marginTop: '12px' }}
              >
                <IonIcon icon={sparklesOutline} slot="start" />
                {analyzing ? 'Inspecting Photo...' : 'Analyze Photo'}
              </IonButton>
            </IonCardContent>
          </IonCard>

          {result && (
            <IonCard className="kc-card">
              <IonCardHeader>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <IonCardTitle>Photo Findings</IonCardTitle>
                  <IonBadge color="tertiary">{AI_SOURCE_LABELS[result.source]}</IonBadge>
                </div>
              </IonCardHeader>
              <IonCardContent>
                <AIResponse text={result.summary} />
                {result.detections.length > 0 && (
                  <div style={{ margin: '10px 0' }}>
                    <strong>Local Detections:</strong>{' '}
                    {result.detections.map((d, idx) => (
                      <IonBadge key={idx} color="warning" style={{ marginRight: '6px' }}>
                        {d.label} ({Math.round(d.confidence * 100)}%)
                      </IonBadge>
                    ))}
                  </div>
                )}
                <p style={{ fontSize: '0.82rem', color: 'var(--kc-text-secondary)' }}>{result.disclaimer}</p>
                <IonButton
                  size="small"
                  fill="outline"
                  onClick={() =>
                    textToSpeechService.speak(result.summary, SPEECH_PRIORITY.CONVERSATIONAL, {
                      language: voiceSettings.language,
                      cooldownMs: 500,
                    })
                  }
                >
                  <IonIcon icon={volumeHighOutline} slot="start" />
                  Read Findings Aloud
                </IonButton>
              </IonCardContent>
            </IonCard>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};
