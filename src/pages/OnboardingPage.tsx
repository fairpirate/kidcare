import React, { useState } from 'react';
import {
  IonPage,
  IonContent,
  IonButton,
  IonInput,
  IonItem,
  IonLabel,
  IonSelect,
  IonSelectOption,
  IonCheckbox,
  IonProgressBar,
  IonText,
  IonIcon,
  IonSpinner,
} from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { checkmarkCircleOutline, chevronForwardOutline, chevronBackOutline } from 'ionicons/icons';
import { useAppStore } from '../store/useAppStore';
import { authService } from '../services/AuthService';
import { SAFETY_DISCLAIMER_TEXT } from '../constants/safety';
import type { SupportedLanguage } from '../types/domain';

type Step = 'welcome' | 'family' | 'child' | 'voice' | 'safety' | 'done';

const STEPS: Step[] = ['welcome', 'family', 'child', 'voice', 'safety', 'done'];
const STEP_LABELS = ['Welcome', 'Family', 'Child', 'Voice', 'Safety', 'Done'];

function stepIndex(s: Step): number {
  return STEPS.indexOf(s);
}

export const OnboardingPage: React.FC = () => {
  const history = useHistory();
  const { user, setUser, upsertChild, updateVoiceSettings, updateConsent } = useAppStore();

  const [step, setStep] = useState<Step>('welcome');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Family step
  const [familyName, setFamilyName] = useState('');

  // Child step
  const [childName, setChildName] = useState('');
  const [childDob, setChildDob] = useState('');
  const [childAllergies, setChildAllergies] = useState('');

  // Voice step
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [voiceMode, setVoiceMode] = useState<'conversational' | 'safety_only' | 'silent'>(
    'conversational'
  );

  // Safety step
  const [disclaimerAcked, setDisclaimerAcked] = useState(false);
  const [pushConsent, setPushConsent] = useState(false);
  const [cloudPhotoConsent, setCloudPhotoConsent] = useState(false);

  const totalSteps = STEPS.length;
  const currentIndex = stepIndex(step);
  const progress = currentIndex / (totalSteps - 1);

  function goNext() {
    const idx = stepIndex(step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1]);
  }

  function goBack() {
    const idx = stepIndex(step);
    if (idx > 0) setStep(STEPS[idx - 1]);
  }

  async function finish() {
    if (!disclaimerAcked) {
      setError('Please acknowledge the safety disclaimer to continue.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      // Save voice/language prefs
      updateVoiceSettings({ language, voiceMode });

      // Save consent choices
      updateConsent({
        pushNotifications: pushConsent,
        incidentPhotoCloudUpload: cloudPhotoConsent,
      });

      if (!user) throw new Error('Please sign in to finish setup.');
      const familyId = user.activeFamilyId || `family_${user.uid}`;
      await authService.prepareOnboardingFamily(user.uid, familyName.trim() || 'My Family', familyId);

      // Create first child profile if name provided
      if (childName.trim()) {
        const dob = childDob || new Date(Date.now() - 3 * 365 * 24 * 3600 * 1000).toISOString().split('T')[0];
        const allergiesList = childAllergies
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean);
        await upsertChild({
          id: `child_${Date.now()}`,
          familyId,
          displayName: childName.trim(),
          ageYears: Math.min(10, Math.max(1, Math.floor(
            (Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 3600 * 1000)
          ))),
          dateOfBirth: dob,
          allergies: allergiesList,
          preferredLanguage: language,
          interests: [] as string[],
          foodPreferences: {
            dietaryType: 'vegetarian',
            regionalPreference: 'general',
            favorites: [],
          },
          caregiverNotes: '',
          sleepSchedule: { bedtime: '20:30', wakeTime: '07:00', napMinutes: 60 },
          learningPreferences: [] as string[],
          accessibilityPreferences: {
            highContrast: false,
            largeText: false,
            visualAlertCaptions: false,
          },
          safetyPreferences: {
            cameraMonitoringEnabled: false,
            photoCaptureOnHazard: true,
            cloudIncidentUploadConsented: cloudPhotoConsent,
            faceBlurBeforeUpload: true,
            retentionDays: 30,
          },
        });
      }

      await authService.markOnboardingComplete(user.uid, familyId);
      setStep('done');
    } catch (err) {
      setError((err as Error).message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  }

  function enterApp() {
    if (!user) return;
    const familyId = user.activeFamilyId || `family_${user.uid}`;
    setUser({ ...user, onboardingCompleted: true, activeFamilyId: familyId,
      familyIds: Array.from(new Set([...user.familyIds, familyId])) });
    history.replace('/tabs/home');
  }

  return (
    <IonPage>
      <IonContent className="onboarding-content">
        <div style={{ maxWidth: 480, margin: '0 auto', padding: '24px 16px 80px' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontSize: 48, marginBottom: 8 }}>🌱</div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--ion-color-primary)' }}>
              KidsCare AI
            </h1>
            <p style={{ margin: '4px 0 0', color: 'var(--ion-color-medium)', fontSize: 14 }}>
              Intelligent care. Safer surroundings. Happier childhood.
            </p>
          </div>

          {/* Progress */}
          {step !== 'done' && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                {STEP_LABELS.slice(0, -1).map((label, i) => (
                  <span
                    key={label}
                    style={{
                      fontSize: 11,
                      fontWeight: i === currentIndex ? 700 : 400,
                      color: i <= currentIndex ? 'var(--ion-color-primary)' : 'var(--ion-color-medium)',
                    }}
                  >
                    {label}
                  </span>
                ))}
              </div>
              <IonProgressBar value={progress} color="primary" />
            </div>
          )}

          {/* ── STEP: Welcome ── */}
          {step === 'welcome' && (
            <div>
              <h2 style={{ marginTop: 0 }}>Welcome, {user?.displayName?.split(' ')[0] || 'Parent'}!</h2>
              <p>
                Let's take 2 minutes to set up KidsCare AI for your family. You can always change
                everything later in Settings.
              </p>
              <ul style={{ paddingLeft: 20, lineHeight: 1.8 }}>
                <li>🏠 Create your family space</li>
                <li>👶 Add your first child profile</li>
                <li>🎙️ Choose voice & language preferences</li>
                <li>🛡️ Review safety guidelines</li>
              </ul>
              <IonButton expand="block" onClick={goNext} style={{ marginTop: 24 }}>
                Get Started
                <IonIcon slot="end" icon={chevronForwardOutline} />
              </IonButton>
            </div>
          )}

          {/* ── STEP: Family ── */}
          {step === 'family' && (
            <div>
              <h2 style={{ marginTop: 0 }}>Your Family</h2>
              <p>Give your family space a name. This is visible to caregivers you invite.</p>
              <IonItem lines="full" style={{ marginBottom: 16 }}>
                <IonLabel position="stacked">Family Name</IonLabel>
                <IonInput
                  value={familyName}
                  onIonInput={(e) => setFamilyName(e.detail.value || '')}
                  placeholder="e.g. The Patel Family"
                  maxlength={60}
                />
              </IonItem>
              <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <IonButton fill="outline" onClick={goBack} style={{ flex: 1 }}>
                  <IonIcon slot="start" icon={chevronBackOutline} />
                  Back
                </IonButton>
                <IonButton onClick={goNext} style={{ flex: 2 }}>
                  Continue
                  <IonIcon slot="end" icon={chevronForwardOutline} />
                </IonButton>
              </div>
            </div>
          )}

          {/* ── STEP: Child ── */}
          {step === 'child' && (
            <div>
              <h2 style={{ marginTop: 0 }}>First Child Profile</h2>
              <p>Add your first child. You can add more children in Settings anytime.</p>
              <IonItem lines="full" style={{ marginBottom: 8 }}>
                <IonLabel position="stacked">Child's Name / Nickname *</IonLabel>
                <IonInput
                  value={childName}
                  onIonInput={(e) => setChildName(e.detail.value || '')}
                  placeholder="e.g. Ananya or Aarav"
                  maxlength={40}
                />
              </IonItem>
              <IonItem lines="full" style={{ marginBottom: 8 }}>
                <IonLabel position="stacked">Date of Birth</IonLabel>
                <IonInput
                  type="date"
                  value={childDob}
                  onIonInput={(e) => setChildDob(e.detail.value || '')}
                />
              </IonItem>
              <IonItem lines="full" style={{ marginBottom: 8 }}>
                <IonLabel position="stacked">Allergies (comma-separated)</IonLabel>
                <IonInput
                  value={childAllergies}
                  onIonInput={(e) => setChildAllergies(e.detail.value || '')}
                  placeholder="e.g. peanuts, dairy"
                />
              </IonItem>
              <IonText color="medium" style={{ display: 'block', fontSize: 12, marginTop: 4 }}>
                * Required. You can skip the other fields and fill them later.
              </IonText>
              <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <IonButton fill="outline" onClick={goBack} style={{ flex: 1 }}>
                  <IonIcon slot="start" icon={chevronBackOutline} />
                  Back
                </IonButton>
                <IonButton
                  onClick={goNext}
                  disabled={!childName.trim()}
                  style={{ flex: 2 }}
                >
                  Continue
                  <IonIcon slot="end" icon={chevronForwardOutline} />
                </IonButton>
              </div>
            </div>
          )}

          {/* ── STEP: Voice ── */}
          {step === 'voice' && (
            <div>
              <h2 style={{ marginTop: 0 }}>Voice & Language</h2>
              <p>KidsCare AI uses voice to give you hands-free care updates and safety alerts.</p>
              <IonItem lines="full" style={{ marginBottom: 8 }}>
                <IonLabel>Language</IonLabel>
                <IonSelect
                  value={language}
                  onIonChange={(e) => setLanguage(e.detail.value as SupportedLanguage)}
                  interface="popover"
                >
                  <IonSelectOption value="en">English</IonSelectOption>
                  <IonSelectOption value="ta">தமிழ் (Tamil)</IonSelectOption>
                  <IonSelectOption value="hi">हिन्दी (Hindi)</IonSelectOption>
                </IonSelect>
              </IonItem>
              <IonItem lines="full" style={{ marginBottom: 8 }}>
                <IonLabel>Voice Mode</IonLabel>
                <IonSelect
                  value={voiceMode}
                  onIonChange={(e) => setVoiceMode(e.detail.value)}
                  interface="popover"
                >
                  <IonSelectOption value="conversational">Conversational (recommended)</IonSelectOption>
                  <IonSelectOption value="safety_only">Safety Alerts Only</IonSelectOption>
                  <IonSelectOption value="silent">Silent</IonSelectOption>
                </IonSelect>
              </IonItem>
              <IonText color="medium" style={{ display: 'block', fontSize: 12, marginTop: 4 }}>
                You can change these at any time in Settings → Voice.
              </IonText>
              <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <IonButton fill="outline" onClick={goBack} style={{ flex: 1 }}>
                  <IonIcon slot="start" icon={chevronBackOutline} />
                  Back
                </IonButton>
                <IonButton onClick={goNext} style={{ flex: 2 }}>
                  Continue
                  <IonIcon slot="end" icon={chevronForwardOutline} />
                </IonButton>
              </div>
            </div>
          )}

          {/* ── STEP: Safety ── */}
          {step === 'safety' && (
            <div>
              <h2 style={{ marginTop: 0 }}>Safety & Privacy</h2>
              <div
                style={{
                  background: 'var(--ion-color-warning-tint)',
                  borderLeft: '4px solid var(--ion-color-warning)',
                  padding: '12px 16px',
                  borderRadius: 8,
                  marginBottom: 16,
                  fontSize: 13,
                  lineHeight: 1.6,
                }}
              >
                {SAFETY_DISCLAIMER_TEXT}
              </div>

              <IonItem lines="none" style={{ marginBottom: 8 }}>
                <IonCheckbox
                  slot="start"
                  checked={disclaimerAcked}
                  onIonChange={(e) => setDisclaimerAcked(e.detail.checked)}
                />
                <IonLabel className="ion-text-wrap" style={{ fontSize: 14 }}>
                  I understand that KidsCare AI is a monitoring aid and not a replacement for
                  direct adult supervision.
                </IonLabel>
              </IonItem>

              <IonItem lines="none" style={{ marginBottom: 8 }}>
                <IonCheckbox
                  slot="start"
                  checked={pushConsent}
                  onIonChange={(e) => setPushConsent(e.detail.checked)}
                />
                <IonLabel className="ion-text-wrap" style={{ fontSize: 14 }}>
                  Allow push notifications for safety alerts and care reminders.
                </IonLabel>
              </IonItem>

              <IonItem lines="none" style={{ marginBottom: 16 }}>
                <IonCheckbox
                  slot="start"
                  checked={cloudPhotoConsent}
                  onIonChange={(e) => setCloudPhotoConsent(e.detail.checked)}
                />
                <IonLabel className="ion-text-wrap" style={{ fontSize: 14 }}>
                  Allow incident photos to be uploaded to your private Firebase Storage for
                  multi-device access. (Optional — photos are stored locally by default.)
                </IonLabel>
              </IonItem>

              {error && (
                <IonText color="danger" style={{ display: 'block', marginBottom: 8, fontSize: 13 }}>
                  {error}
                </IonText>
              )}

              <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                <IonButton fill="outline" onClick={goBack} style={{ flex: 1 }} disabled={saving}>
                  <IonIcon slot="start" icon={chevronBackOutline} />
                  Back
                </IonButton>
                <IonButton
                  onClick={finish}
                  disabled={saving || !disclaimerAcked}
                  style={{ flex: 2 }}
                  color="primary"
                >
                  {saving ? <IonSpinner name="crescent" /> : 'Finish Setup'}
                </IonButton>
              </div>
            </div>
          )}

          {/* ── STEP: Done ── */}
          {step === 'done' && (
            <div style={{ textAlign: 'center' }}>
              <IonIcon
                icon={checkmarkCircleOutline}
                style={{ fontSize: 80, color: 'var(--ion-color-success)', display: 'block', margin: '0 auto 16px' }}
              />
              <h2>You're all set!</h2>
              <p>
                KidsCare AI is ready to help you care for{' '}
                <strong>{childName || 'your child'}</strong>.
              </p>
              <p style={{ color: 'var(--ion-color-medium)', fontSize: 14 }}>
                Start by exploring the dashboard, logging a care event with your voice, or activating
                Guardian Monitor.
              </p>
              <IonButton expand="block" onClick={enterApp} style={{ marginTop: 24 }}>
                Open KidsCare AI
                <IonIcon slot="end" icon={chevronForwardOutline} />
              </IonButton>
            </div>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default OnboardingPage;
