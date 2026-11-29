import { AsyncStatus } from '../components/AsyncStatus';
import React, { useEffect, useState } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButtons,
  IonBackButton,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonItem,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonToggle,
  IonButton,
  IonBadge,
  IonLabel,
  IonRange,
  IonText,
  IonAlert,
} from '@ionic/react';
import { useAppStore } from '../store/useAppStore';
import { textToSpeechService } from '../services/TextToSpeechService';
import { SPEECH_PRIORITY } from '../services/AudioPriorityQueue';
import { diagnosticsService, type SystemDiagnostics } from '../services/DiagnosticsService';
import { HybridAIControls } from '../components/HybridAIControls';
import { authService } from '../services/AuthService';
import type { SupportedLanguage, VoiceMode } from '../types/domain';

export const SettingsHubPage: React.FC = () => {
  const {
    user,
    children,
    upsertChild,
    members,
    inviteCaregiver,
    revokeCaregiver,
    voiceSettings,
    updateVoiceSettings,
    consent,
    updateConsent,
    darkMode,
    toggleDarkMode,
    logout,
    syncError,
    pendingSyncCount,
    flushSyncQueue,
  } = useAppStore();

  const [newChildName, setNewChildName] = useState('');
  const [newChildAge, setNewChildAge] = useState('3');
  const [newChildAllergies, setNewChildAllergies] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'parent' | 'authorized_caregiver' | 'read_only_caregiver'>(
    'authorized_caregiver'
  );
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [diag, setDiag] = useState<SystemDiagnostics | null>(null);

  useEffect(() => {
    void diagnosticsService.collect().then(setDiag);
  }, [consent]);

  const handleAddChild = async () => {
    if (!newChildName.trim()) return;
    await upsertChild({
      id: `child_${Date.now()}`,
      familyId: user?.activeFamilyId || 'demo-family-1',
      displayName: newChildName.trim(),
      ageYears: Math.min(10, Math.max(1, Number(newChildAge) || 3)),
      preferredLanguage: voiceSettings.language,
      interests: ['music', 'drawing'],
      foodPreferences: {
        dietaryType: 'vegetarian',
        regionalPreference: 'tamil_nadu',
        favorites: [],
      },
      allergies: newChildAllergies
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      sleepSchedule: { bedtime: '20:30', wakeTime: '07:00', napMinutes: 60 },
      learningPreferences: ['storytelling'],
      caregiverNotes: '',
      accessibilityPreferences: { highContrast: false, largeText: false, visualAlertCaptions: true },
      safetyPreferences: {
        cameraMonitoringEnabled: false,
        photoCaptureOnHazard: true,
        cloudIncidentUploadConsented: false,
        faceBlurBeforeUpload: true,
        retentionDays: 14,
      },
    });
    setNewChildName('');
    setNewChildAllergies('');
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;
    await inviteCaregiver(inviteEmail.trim(), inviteName.trim() || inviteEmail.trim(), inviteRole);
    setInviteEmail('');
    setInviteName('');
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
    } catch (err) {
      setLogoutError(err instanceof Error ? err.message : 'Sign out failed.');
    } finally {
      setLoggingOut(false);
    }
  };

  const handleDelete = async () => {
    setLoggingOut(true); setLogoutError(null);
    try { await authService.deleteAccountAndLocalData(); await logout(); }
    catch (error) { setLogoutError(error instanceof Error ? error.message : 'Could not delete account.'); }
    finally { setLoggingOut(false); }
  };

  const runAction = async (action: () => Promise<void>) => {
    setActionBusy(true); setActionError('');
    try { await action(); }
    catch (error) { setActionError(error instanceof Error ? error.message : 'Could not complete this action.'); }
    finally { setActionBusy(false); }
  };

  return (
    <IonPage>
      <IonAlert isOpen={confirmDelete} onDidDismiss={() => setConfirmDelete(false)}
        header="Delete this sign-in account?"
        message="This clears this family’s local browser records and removes the sign-in account. Shared cloud records are retained."
        buttons={[{ text: 'Cancel', role: 'cancel' }, { text: 'Delete', role: 'destructive', handler: () => { void handleDelete(); } }]} />
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/tabs/home" />
          </IonButtons>
          <IonTitle>Profiles, Voice & Privacy</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <div style={{ maxWidth: '940px', margin: '0 auto' }}>
          <HybridAIControls showVerification />
          <p role="status">{pendingSyncCount} records waiting to sync.</p>
          {syncError && <IonText color="danger"><p role="alert">Family sync: {syncError}</p></IonText>}
          {actionBusy && <AsyncStatus message="Saving changes. Please wait…" />}
          <IonButton disabled={actionBusy} fill="outline" onClick={() => void runAction(flushSyncQueue)}>Sync care records</IonButton>
          {actionError && <IonText color="danger"><p role="alert">{actionError}</p></IonText>}
          {/* Child Profiles */}
          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>Child Profiles ({children.length})</IonCardTitle>
              <IonCardSubtitle>Children do not need independent accounts.</IonCardSubtitle>
            </IonCardHeader>
            <IonCardContent>
              {children.map((c) => (
                <div key={c.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--kc-border)' }}>
                  <strong>{c.displayName}</strong> · {c.ageYears} yrs ({c.ageGroup}) · Allergies:{' '}
                  {c.allergies.join(', ') || 'None'}
                </div>
              ))}
              <div style={{ marginTop: '12px', display: 'grid', gap: '8px' }}>
                <IonInput
                  label="Add Child Name"
                  labelPlacement="stacked"
                  fill="outline"
                  value={newChildName}
                  onIonInput={(e) => setNewChildName(String(e.detail.value || ''))}
                />
                <IonInput
                  label="Age (1–10 years)"
                  labelPlacement="stacked"
                  fill="outline"
                  type="number"
                  value={newChildAge}
                  onIonInput={(e) => setNewChildAge(String(e.detail.value || '3'))}
                />
                <IonInput
                  label="Allergies (comma-separated)"
                  labelPlacement="stacked"
                  fill="outline"
                  value={newChildAllergies}
                  onIonInput={(e) => setNewChildAllergies(String(e.detail.value || ''))}
                />
                <IonButton disabled={actionBusy || !newChildName.trim()} onClick={() => void runAction(handleAddChild)}>Add Child Profile</IonButton>
              </div>
            </IonCardContent>
          </IonCard>

          {/* Family & Caregiver Access */}
          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>Family & Caregiver Roles</IonCardTitle>
              <IonCardSubtitle>Invitations record pending access requests; this prototype does not send invitation emails.</IonCardSubtitle>
            </IonCardHeader>
            <IonCardContent>
              {members.map((m) => (
                <div
                  key={m.uid}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '6px 0',
                    borderBottom: '1px solid var(--kc-border)',
                  }}
                >
                  <div>
                    <strong>{m.displayName}</strong> ({m.email}) · <IonBadge>{m.role}</IonBadge>{' '}
                    <IonBadge color={m.status === 'active' ? 'success' : 'medium'}>{m.status}</IonBadge>
                  </div>
                  {m.role !== 'owner' && m.status !== 'revoked' && (
                    <IonButton size="small" color="danger" fill="clear" disabled={actionBusy} onClick={() => void runAction(() => revokeCaregiver(m.uid))}>
                      Revoke
                    </IonButton>
                  )}
                </div>
              ))}

              <div style={{ marginTop: '12px', display: 'grid', gap: '8px' }}>
                <IonInput
                  label="Caregiver Email"
                  labelPlacement="stacked"
                  fill="outline"
                  value={inviteEmail}
                  onIonInput={(e) => setInviteEmail(String(e.detail.value || ''))}
                />
                <IonInput
                  label="Display Name"
                  labelPlacement="stacked"
                  fill="outline"
                  value={inviteName}
                  onIonInput={(e) => setInviteName(String(e.detail.value || ''))}
                />
                <IonSelect
                  label="Role"
                  labelPlacement="stacked"
                  value={inviteRole}
                  interface="popover"
                  onIonChange={(e) =>
                    setInviteRole(e.detail.value as 'parent' | 'authorized_caregiver' | 'read_only_caregiver')
                  }
                >
                  <IonSelectOption value="parent">Parent</IonSelectOption>
                  <IonSelectOption value="authorized_caregiver">Authorized Caregiver</IonSelectOption>
                  <IonSelectOption value="read_only_caregiver">Read-Only Caregiver</IonSelectOption>
                </IonSelect>
                <IonButton color="secondary" disabled={actionBusy || !inviteEmail.trim()} onClick={() => void runAction(handleInvite)}>
                  Invite Family Member
                </IonButton>
              </div>
            </IonCardContent>
          </IonCard>

          {/* Voice & TTS Settings */}
          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>Voice & Automatic Announcements</IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              <IonItem>
                <IonSelect
                  label="Voice Mode"
                  value={voiceSettings.voiceMode}
                  interface="popover"
                  onIonChange={(e) => updateVoiceSettings({ voiceMode: e.detail.value as VoiceMode })}
                >
                  <IonSelectOption value="silent">Silent (Visual Only)</IonSelectOption>
                  <IonSelectOption value="conversational">Conversational</IonSelectOption>
                  <IonSelectOption value="proactive">Proactive (Automatic Alerts & Events)</IonSelectOption>
                  <IonSelectOption value="safety_only">Safety Only</IonSelectOption>
                </IonSelect>
              </IonItem>

              <IonItem>
                <IonSelect
                  label="Announcement Language"
                  value={voiceSettings.language}
                  interface="popover"
                  onIonChange={(e) => updateVoiceSettings({ language: e.detail.value as SupportedLanguage })}
                >
                  <IonSelectOption value="en">English</IonSelectOption>
                  <IonSelectOption value="ta">Tamil (தமிழ்)</IonSelectOption>
                  <IonSelectOption value="hi">Hindi (हिन्दी)</IonSelectOption>
                </IonSelect>
              </IonItem>

              <IonItem>
                <IonToggle
                  checked={voiceSettings.spokenResponsesEnabled}
                  onIonChange={(e) => updateVoiceSettings({ spokenResponsesEnabled: e.detail.checked })}
                >
                  Spoken AI Responses
                </IonToggle>
              </IonItem>
              <IonItem>
                <IonToggle
                  checked={voiceSettings.safetyAnnouncementsEnabled}
                  onIonChange={(e) => updateVoiceSettings({ safetyAnnouncementsEnabled: e.detail.checked })}
                >
                  Automatic Safety Announcements
                </IonToggle>
              </IonItem>
              <IonItem>
                <IonToggle
                  checked={voiceSettings.quietHoursEnabled}
                  onIonChange={(e) => updateVoiceSettings({ quietHoursEnabled: e.detail.checked })}
                >
                  Quiet Hours ({voiceSettings.quietHoursStart} – {voiceSettings.quietHoursEnd})
                </IonToggle>
              </IonItem>
              <IonItem>
                <IonLabel>Speech Rate ({voiceSettings.rate.toFixed(1)}x)</IonLabel>
                <IonRange
                  min={0.7}
                  max={1.4}
                  step={0.1}
                  value={voiceSettings.rate}
                  onIonChange={(e) => updateVoiceSettings({ rate: Number(e.detail.value) })}
                />
              </IonItem>

              <IonButton
                fill="outline"
                style={{ marginTop: '10px' }}
                onClick={() =>
                  textToSpeechService.speak(
                    "Your child's afternoon nap has been recorded.",
                    SPEECH_PRIORITY.CONVERSATIONAL,
                    { cooldownMs: 200 }
                  )
                }
              >
                Test Voice Announcement
              </IonButton>
            </IonCardContent>
          </IonCard>

          {/* Privacy & Consent Controls */}
          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>Privacy, Consent & Appearance</IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              <IonItem>
                <IonToggle
                  checked={consent.cloudAiFallback}
                  onIonChange={(e) => updateConsent({ cloudAiFallback: e.detail.checked })}
                >
                  Allow Consented Cloud AI Fallback (Non-Private Records Only)
                </IonToggle>
              </IonItem>
              <IonItem>
                <IonToggle
                  checked={consent.externalVoiceTranscription}
                  onIonChange={(e) => updateConsent({ externalVoiceTranscription: e.detail.checked })}
                >
                  Allow External Voice Transcription (Wispr / Browser STT)
                </IonToggle>
              </IonItem>
              <IonItem>
                <IonToggle
                  checked={consent.incidentPhotoCapture}
                  onIonChange={(e) => updateConsent({ incidentPhotoCapture: e.detail.checked })}
                >
                  Capture Local Incident Photos on Hazard Detection
                </IonToggle>
              </IonItem>
              <IonItem>
                <IonToggle
                  checked={consent.incidentPhotoCloudUpload}
                  onIonChange={(e) => updateConsent({ incidentPhotoCloudUpload: e.detail.checked })}
                >
                  Allow Incident Photo Cloud Upload (Default: Off)
                </IonToggle>
              </IonItem>
              <IonItem>
                <IonToggle checked={darkMode} onIonChange={toggleDarkMode}>
                  Dark Mode
                </IonToggle>
              </IonItem>
            </IonCardContent>
          </IonCard>

          <IonButton expand="block" routerLink="/devices" fill="outline">
            Manage Monitoring Devices
          </IonButton>

          {/* AI Diagnostics */}
          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>AI & System Diagnostics</IonCardTitle>
              <IonCardSubtitle>Honest runtime capability report</IonCardSubtitle>
            </IonCardHeader>
            <IonCardContent>
              {!diag && <AsyncStatus message="Loading system diagnostics…" />}
              {diag && (
                <div style={{ fontSize: '0.88rem', lineHeight: 1.7 }}>
                  <div>• Browser On-Device Prompt API: <strong>{String(diag.ai.browserPromptApiAvailable)}</strong></div>
                  <div>• Firebase AI Logic Configured: <strong>{String(diag.ai.firebaseConfigured)}</strong></div>
                  <div>• Cloud Fallback Consented: <strong>{String(diag.cloudFallbackConsented)}</strong></div>
                  <div>• Wispr Flow Mode: <strong>{diag.wispr.label}</strong></div>
                  <div>• Web Speech Synthesis Supported: <strong>{String(diag.ttsSupported)}</strong></div>
                  <div>• MediaPipe Vision Status: <strong>{diag.visionModelStatus}</strong></div>
                  <div>• Pending Offline Sync Items: <strong>{diag.pendingSyncCount}</strong></div>
                </div>
              )}
            </IonCardContent>
          </IonCard>

          <p>Deleting a sign-in account clears this family’s local records on this browser. Shared cloud records are retained; this does not erase the family’s cloud data.</p>
          {loggingOut && <AsyncStatus message="Updating your account. Please wait…" />}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '24px' }}>
            <IonButton
              color="medium"
              fill="outline"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? 'Signing out...' : 'Sign Out'}
            </IonButton>
            <IonButton
              color="danger"
              fill="outline"
              onClick={() => setConfirmDelete(true)}
              disabled={loggingOut}
            >
              Delete Sign-In Account & Local Family Data
            </IonButton>
            {logoutError && (
              <IonText color="danger" style={{ marginTop: '8px', minWidth: '100%' }}>
                {logoutError}
              </IonText>
            )}
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};
