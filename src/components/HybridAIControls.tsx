import React, { useEffect, useState } from 'react';
import { IonButton, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonProgressBar, IonToggle } from '@ionic/react';
import { hybridAIService, type HybridAIResponse } from '../services/HybridAIService';
import { verifyAppCheck } from '../config/firebase';
import { useAppStore } from '../store/useAppStore';

export const AI_SOURCE_LABELS: Record<string, string> = {
  on_device: 'On-device AI', cloud: 'Cloud AI', deterministic_local: 'Local rules (not generative AI)',
  unknown: 'AI source not reported by SDK', unavailable: 'AI unavailable',
};

export const HybridAIControls: React.FC<{ showVerification?: boolean }> = ({ showVerification = false }) => {
  const { consent, updateConsent } = useAppStore();
  const [device, setDevice] = useState(hybridAIService.getDeviceState());
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [check, setCheck] = useState('');
  const [result, setResult] = useState<HybridAIResponse | null>(null);
  useEffect(() => hybridAIService.subscribeDeviceState(setDevice), []);

  const prepare = async () => {
    setPreparing(true);
    setNotice('');
    try { await hybridAIService.prepareDeviceModel(); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Could not prepare on-device AI.'); }
    finally { setPreparing(false); }
  };
  const verify = async (cloud: boolean) => {
    setBusy(true);
    setResult(null);
    try {
      setResult(await hybridAIService.generateText({
        prompt: 'Suggest one short, screen-free activity for a fictional three-year-old. Answer in one English sentence.',
        mode: cloud ? 'ONLY_IN_CLOUD' : 'ONLY_ON_DEVICE', timeoutMs: 30000,
      }));
    } finally { setBusy(false); }
  };

  return (
    <IonCard className="kc-card">
      <IonCardHeader><IonCardTitle>Choose how AI helps</IonCardTitle></IonCardHeader>
      <IonCardContent>
        <p>On-device AI keeps prompts on this computer. Its first download can take several minutes and requires supported desktop Chrome.</p>
        <IonButton fill="outline" onClick={prepare} disabled={preparing || busy}>
          {preparing ? 'Preparing on-device AI…' : 'Enable on-device AI'}
        </IonButton>
        <div role="status" aria-live="polite">
          <p>{device.message}</p>
          {device.status === 'downloading' && <><IonProgressBar value={device.progress} /><p>{Math.round(device.progress * 100)}% downloaded</p></>}
          {notice && <p>{notice}</p>}
        </div>
        <IonToggle checked={consent.cloudAiFallback} onIonChange={(event) => {
          updateConsent({ cloudAiFallback: event.detail.checked });
          setResult(null);
        }}>Allow cloud AI when needed</IonToggle>
        <p>When enabled, care notes, child context, questions, and selected photos may be sent to Google's models through Firebase AI Logic. Private health journal entries stay local. You can turn this off at any time.</p>
        {showVerification && <>
          <p>Test with a fictional prompt. Results below come directly from Firebase AI Logic; these checks have no rule-based fallback.</p>
          <IonButton disabled={busy || preparing} onClick={() => verify(false)}>Verify on-device AI</IonButton>
          <IonButton disabled={busy || preparing || !consent.cloudAiFallback} onClick={() => verify(true)}>Verify cloud AI</IonButton>
          <IonButton disabled={busy} fill="outline" onClick={async () => {
            setBusy(true);
            try { setCheck((await verifyAppCheck()).message); } finally { setBusy(false); }
          }}>Verify App Check</IonButton>
          <div aria-live="polite">
            {busy && <p>Checking…</p>}
            {check && <p>{check}</p>}
            {result && <div data-testid="ai-verification-result">
              <strong>{AI_SOURCE_LABELS[result.source]}</strong>
              <p>Requested: {result.mode || 'default'} · {result.latencyMs} ms</p>
              <p>{result.error || result.text}</p>
            </div>}
          </div>
        </>}
      </IonCardContent>
    </IonCard>
  );
};
