import React, { useEffect, useState } from 'react';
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
  IonBadge,
  IonButtons,
} from '@ionic/react';
import {
  micOutline,
  cameraOutline,
  shieldHalfOutline,
  settingsOutline,
  restaurantOutline,
  moonOutline,
  bulbOutline,
  warningOutline,
  checkmarkCircleOutline,
} from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { ChildSelectorBar } from '../components/ChildSelectorBar';
import { SafetyDisclaimerBanner } from '../components/SafetyDisclaimerBanner';
import { routineService } from '../services/RoutineService';
import { learningService } from '../services/LearningService';
import { diagnosticsService, type SystemDiagnostics } from '../services/DiagnosticsService';
import { AGE_GROUP_LABELS } from '../constants/safety';

export const HomeDashboardPage: React.FC = () => {
  const history = useHistory();
  const {
    user,
    children,
    selectedChildId,
    events,
    incidents,
    monitoringSession,
    voiceSettings,
    isOnline,
  } = useAppStore();

  const [diagnostics, setDiagnostics] = useState<SystemDiagnostics | null>(null);

  useEffect(() => {
    void diagnosticsService.collect().then(setDiagnostics);
  }, [isOnline]);

  const child = children.find((c) => c.id === selectedChildId) || children[0];
  const childEvents = child ? events.filter((e) => e.childId === child.id) : [];
  const childIncidents = child ? incidents.filter((i) => i.childId === child.id) : [];
  const openIncidents = childIncidents.filter((i) => i.status === 'open');
  const routines = child ? routineService.getRoutines(child) : [];
  const upcomingRoutines = routines.filter((r) => r.status === 'pending').slice(0, 3);
  const learningActivities = child ? learningService.getActivitiesForChild(child) : [];

  const foodCount = childEvents.filter((e) => e.category === 'food').length;
  const sleepCount = childEvents.filter((e) => e.category === 'sleep').length;

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>
            <strong>KidsCare AI</strong>
          </IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={() => history.push('/settings')} aria-label="Settings and Profiles">
              <IonIcon icon={settingsOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <ChildSelectorBar />

        <div className="ion-padding" style={{ paddingTop: '8px', maxWidth: '1080px', margin: '0 auto' }}>
          {/* Hero Welcome & Quick Shortcuts */}
          <IonCard
            className="kc-card"
            style={{ background: 'linear-gradient(135deg, var(--kc-bg-mint-soft), var(--kc-bg-blue-soft))' }}
          >
            <IonCardHeader>
              <IonCardSubtitle>
                Welcome, {user?.displayName || 'Parent'} ·{' '}
                {child ? AGE_GROUP_LABELS[child.ageGroup] : 'Add a child profile'}
              </IonCardSubtitle>
              <IonCardTitle style={{ fontSize: '1.35rem' }}>
                {child ? `${child.displayName}'s Care Hub` : 'Get Started with KidsCare AI'}
              </IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <IonButton color="primary" onClick={() => history.push('/tabs/speak')}>
                  <IonIcon icon={micOutline} slot="start" />
                  Speak & Care
                </IonButton>
                <IonButton color="secondary" onClick={() => history.push('/photo-assistant')}>
                  <IonIcon icon={cameraOutline} slot="start" />
                  Photo Assistant
                </IonButton>
                <IonButton color="tertiary" onClick={() => history.push('/tabs/guardian')}>
                  <IonIcon icon={shieldHalfOutline} slot="start" />
                  Guardian Monitor
                </IonButton>
              </div>
            </IonCardContent>
          </IonCard>

          {/* Status Grid */}
          <div className="kc-grid-3" style={{ marginBottom: '14px' }}>
            <IonCard className="kc-card" style={{ margin: 0 }}>
              <IonCardContent>
                <div style={{ fontSize: '0.8rem', color: 'var(--kc-text-secondary)' }}>
                  Camera Monitoring
                </div>
                <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: '4px' }}>
                  {monitoringSession?.status === 'active'
                    ? `Active (${monitoringSession.cameraLabel})`
                    : 'Not Running'}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--kc-text-secondary)', marginTop: '4px' }}>
                  Monitoring availability is shown honestly; AI cannot guarantee safety.
                </div>
              </IonCardContent>
            </IonCard>

            <IonCard className="kc-card" style={{ margin: 0 }}>
              <IonCardContent>
                <div style={{ fontSize: '0.8rem', color: 'var(--kc-text-secondary)' }}>
                  Hybrid AI & Wispr Flow
                </div>
                <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: '4px' }}>
                  {diagnostics?.ai.browserPromptApiAvailable
                    ? 'On-Device Gemini Nano Ready'
                    : diagnostics?.ai.firebaseConfigured && isOnline
                    ? 'Cloud AI + Local Parser Ready'
                    : 'Local Deterministic Mode'}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--kc-text-secondary)', marginTop: '4px' }}>
                  {diagnostics?.wispr.label || 'Wispr Flow External Dictation Ready'}
                </div>
              </IonCardContent>
            </IonCard>

            <IonCard className="kc-card" style={{ margin: 0 }}>
              <IonCardContent>
                <div style={{ fontSize: '0.8rem', color: 'var(--kc-text-secondary)' }}>
                  Voice Announcements
                </div>
                <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: '4px' }}>
                  Mode: {voiceSettings.voiceMode.replace('_', ' ')}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--kc-text-secondary)', marginTop: '4px' }}>
                  Language: {voiceSettings.language.toUpperCase()} ·{' '}
                  {voiceSettings.spokenResponsesEnabled ? 'Speech Enabled' : 'Muted'}
                </div>
              </IonCardContent>
            </IonCard>
          </div>

          {/* Summary Cards */}
          <div className="kc-grid-2">
            {/* Today's Care Summary */}
            <IonCard className="kc-card">
              <IonCardHeader>
                <IonCardTitle>Today&apos;s Care Summary</IonCardTitle>
              </IonCardHeader>
              <IonCardContent>
                <div style={{ display: 'flex', gap: '16px', marginBottom: '12px' }}>
                  <div className="kc-pill kc-pill-mint">
                    <IonIcon icon={restaurantOutline} />
                    <span>{foodCount} Meals Logged</span>
                  </div>
                  <div className="kc-pill kc-pill-blue">
                    <IonIcon icon={moonOutline} />
                    <span>{sleepCount} Sleep Logs</span>
                  </div>
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--kc-text-secondary)' }}>
                  {childEvents.length > 0 ? (
                    childEvents.slice(0, 3).map((ev) => (
                      <div key={ev.id} style={{ padding: '4px 0', borderBottom: '1px solid var(--kc-border)' }}>
                        <strong>{ev.title}</strong> — {ev.description}
                      </div>
                    ))
                  ) : (
                    <p>No care events logged yet today. Use Speak & Care to log by voice!</p>
                  )}
                </div>
              </IonCardContent>
            </IonCard>

            {/* Upcoming Routines */}
            <IonCard className="kc-card">
              <IonCardHeader>
                <IonCardTitle>Upcoming Routines</IonCardTitle>
              </IonCardHeader>
              <IonCardContent>
                {upcomingRoutines.length > 0 ? (
                  upcomingRoutines.map((r) => (
                    <div
                      key={r.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '6px 0',
                        borderBottom: '1px solid var(--kc-border)',
                      }}
                    >
                      <span>
                        <strong>{r.scheduledTime}</strong> · {r.title}
                      </span>
                      <IonBadge color="medium">{r.durationMinutes}m</IonBadge>
                    </div>
                  ))
                ) : (
                  <p>
                    <IonIcon icon={checkmarkCircleOutline} color="success" /> All planned routines completed!
                  </p>
                )}
                <IonButton
                  size="small"
                  fill="clear"
                  onClick={() => history.push('/tabs/routine')}
                  style={{ marginTop: '8px' }}
                >
                  Open Full Routine Planner
                </IonButton>
              </IonCardContent>
            </IonCard>

            {/* Recent Safety Incidents */}
            <IonCard className="kc-card">
              <IonCardHeader>
                <IonCardTitle>
                  Recent Safety Incidents{' '}
                  {openIncidents.length > 0 && <IonBadge color="danger">{openIncidents.length} Open</IonBadge>}
                </IonCardTitle>
              </IonCardHeader>
              <IonCardContent>
                {childIncidents.length > 0 ? (
                  childIncidents.slice(0, 3).map((inc) => (
                    <div
                      key={inc.id}
                      style={{
                        padding: '6px 0',
                        borderBottom: '1px solid var(--kc-border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <IonIcon
                          icon={warningOutline}
                          color={inc.alertLevel === 'URGENT' ? 'danger' : 'warning'}
                          style={{ marginRight: '4px', verticalAlign: 'middle' }}
                        />
                        <strong>{inc.category.replace(/_/g, ' ')}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--kc-text-secondary)' }}>
                          {inc.explanation}
                        </div>
                      </div>
                      <IonBadge color={inc.status === 'open' ? 'danger' : 'medium'}>{inc.status}</IonBadge>
                    </div>
                  ))
                ) : (
                  <p style={{ color: 'var(--kc-text-secondary)' }}>
                    No recent safety incidents recorded. Always supervise your child in person.
                  </p>
                )}
              </IonCardContent>
            </IonCard>

            {/* Age-Adapted Learning & Caregiver Notes */}
            <IonCard className="kc-card">
              <IonCardHeader>
                <IonCardTitle>Age-Adapted Learning Suggestion</IonCardTitle>
              </IonCardHeader>
              <IonCardContent>
                {learningActivities[0] ? (
                  <div>
                    <div className="kc-pill kc-pill-lavender" style={{ marginBottom: '8px' }}>
                      <IonIcon icon={bulbOutline} />
                      <span>{learningActivities[0].category}</span>
                    </div>
                    <h3 style={{ margin: '4px 0', fontSize: '1.05rem' }}>{learningActivities[0].title}</h3>
                    <p style={{ fontSize: '0.88rem', color: 'var(--kc-text-secondary)' }}>
                      {learningActivities[0].description}
                    </p>
                  </div>
                ) : null}
                {child?.caregiverNotes && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 10px',
                      borderRadius: '10px',
                      background: 'var(--kc-bg-cream)',
                      fontSize: '0.84rem',
                    }}
                  >
                    <strong>Caregiver Note:</strong> {child.caregiverNotes}
                  </div>
                )}
              </IonCardContent>
            </IonCard>
          </div>

          <SafetyDisclaimerBanner />
        </div>
      </IonContent>
    </IonPage>
  );
};
