import { AsyncStatus } from '../components/AsyncStatus';
import React, { useState } from 'react';
import {
  IonPage,
  IonContent,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonItem,
  IonInput,
  IonButton,
  IonIcon,
  IonText,
  IonSegment,
  IonSegmentButton,
  IonLabel,
} from '@ionic/react';
import { logoGoogle, sparklesOutline, shieldCheckmarkOutline, mailOutline } from 'ionicons/icons';
import { authService } from '../services/AuthService';
import { useAppStore } from '../store/useAppStore';
import { SafetyDisclaimerBanner } from '../components/SafetyDisclaimerBanner';

export const AuthPage: React.FC = () => {
  const { enterDemoMode, setUser } = useAppStore();
  const [mode, setMode] = useState<'signin' | 'register' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMessage(null);
    try {
      const account = await authService.signInWithGoogle();
      setUser(account);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      if (mode === 'signin') {
        const account = await authService.signInWithEmail(email, password);
        setUser(account);
      } else if (mode === 'register') {
        const account = await authService.registerWithEmail(email, password, displayName || 'Parent');
        setUser(account);
      } else {
        await authService.sendPasswordReset(email);
        setStatusMessage('Password reset email sent. Please check your inbox.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <IonPage>
      <IonContent className="ion-padding">
        <div style={{ maxWidth: '520px', margin: '24px auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '18px' }}>
            <div className="kc-pill kc-pill-mint" style={{ marginBottom: '10px' }}>
              <IonIcon icon={shieldCheckmarkOutline} />
              <span>Firebase Hybrid AI · Wispr Flow Ready</span>
            </div>
            <h1 className="kc-heading" style={{ fontSize: '2rem', margin: '4px 0', fontWeight: 800 }}>
              KidsCare AI
            </h1>
            <p style={{ color: 'var(--kc-text-secondary)', margin: 0 }}>
              Intelligent care. Safer surroundings. Happier childhood.
            </p>
          </div>

          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>Hackathon Demo & Quick Start</IonCardTitle>
              <IonCardSubtitle>
                Try the complete application immediately with synthetic child profiles and staged scenarios.
              </IonCardSubtitle>
            </IonCardHeader>
            <IonCardContent>
              <IonButton expand="block" color="primary" onClick={enterDemoMode}>
                <IonIcon icon={sparklesOutline} slot="start" />
                Launch Hackathon Demo Mode
              </IonButton>
            </IonCardContent>
          </IonCard>

          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>Parent & Caregiver Sign-In</IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              <IonSegment
                value={mode}
                onIonChange={(e) => setMode(e.detail.value as 'signin' | 'register' | 'reset')}
                style={{ marginBottom: '14px' }}
              >
                <IonSegmentButton value="signin">
                  <IonLabel>Sign In</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="register">
                  <IonLabel>Register</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="reset">
                  <IonLabel>Reset</IonLabel>
                </IonSegmentButton>
              </IonSegment>

              <form onSubmit={handleEmailSubmit}>
                {mode === 'register' && (
                  <IonItem lines="none" style={{ marginBottom: '10px' }}>
                    <IonInput
                      fill="outline"
                      label="Parent Name"
                      labelPlacement="stacked"
                      value={displayName}
                      onIonInput={(e) => setDisplayName(String(e.detail.value || ''))}
                      required
                    />
                  </IonItem>
                )}

                <IonItem lines="none" style={{ marginBottom: '10px' }}>
                  <IonInput
                    fill="outline"
                    label="Email"
                    labelPlacement="stacked"
                    type="email"
                    value={email}
                    onIonInput={(e) => setEmail(String(e.detail.value || ''))}
                    required
                  />
                </IonItem>

                {mode !== 'reset' && (
                  <IonItem lines="none" style={{ marginBottom: '14px' }}>
                    <IonInput
                      fill="outline"
                      label="Password"
                      labelPlacement="stacked"
                      type="password"
                      value={password}
                      onIonInput={(e) => setPassword(String(e.detail.value || ''))}
                      required
                    />
                  </IonItem>
                )}

                <IonButton expand="block" type="submit" disabled={busy} color="secondary">
                  <IonIcon icon={mailOutline} slot="start" />
                  {mode === 'signin'
                    ? 'Sign In with Email'
                    : mode === 'register'
                    ? 'Create Parent Account'
                    : 'Send Password Reset'}
                </IonButton>
              </form>

              <div style={{ margin: '12px 0', textAlign: 'center', color: 'var(--kc-text-secondary)' }}>
                or
              </div>

              <IonButton expand="block" fill="outline" onClick={handleGoogleSignIn} disabled={busy}>
                <IonIcon icon={logoGoogle} slot="start" />
                Continue with Google
              </IonButton>

              {busy && <AsyncStatus message="Connecting securely. Please wait…" />}
              {statusMessage && (
                <IonText color="success">
                  <p style={{ marginTop: '10px' }}>{statusMessage}</p>
                </IonText>
              )}
              {errorMessage && (
                <IonText color="danger">
                  <p style={{ marginTop: '10px' }}>{errorMessage}</p>
                </IonText>
              )}
            </IonCardContent>
          </IonCard>

          <SafetyDisclaimerBanner />
        </div>
      </IonContent>
    </IonPage>
  );
};
