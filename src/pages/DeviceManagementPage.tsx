import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButtons,
  IonBackButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonBadge,
  IonButton,
  IonIcon,
  IonText,
  IonSpinner,
  IonItem,
  IonLabel,
  IonList,
  IonRefresher,
  IonRefresherContent,
} from '@ionic/react';
import {
  videocamOutline,
  wifiOutline,
  phonePortraitOutline,
  desktopOutline,
  tabletPortraitOutline,
  refreshOutline,
  alertCircleOutline,
} from 'ionicons/icons';
import {
  collection,
  onSnapshot,
  query,
  where,
  orderBy,
  Unsubscribe,
  Timestamp,
} from 'firebase/firestore';
import { getFirebaseDb } from '../config/firebase';
import { useAppStore } from '../store/useAppStore';
import type { MonitoringSession } from '../types/domain';

interface LiveSession extends MonitoringSession {
  startedBy?: string;
  incidentCount?: number;
}

function deviceIcon(label?: string) {
  if (!label) return phonePortraitOutline;
  const l = label.toLowerCase();
  if (l.includes('desktop') || l.includes('mac') || l.includes('windows')) return desktopOutline;
  if (l.includes('tablet') || l.includes('ipad')) return tabletPortraitOutline;
  return phonePortraitOutline;
}

function sessionAge(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export const DeviceManagementPage: React.FC = () => {
  const { user, monitoringSession, demoMode } = useAppStore();
  const familyId = user?.activeFamilyId || 'demo-family-1';

  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [realtimeError, setRealtimeError] = useState('');
  const listenerRef = useRef<Unsubscribe>(() => {});

  const subscribeToSessions = useCallback(() => {
    listenerRef.current();
    setLoading(true);
    if (demoMode) {
      setLiveSessions(monitoringSession ? [monitoringSession] : []);
      setLoading(false);
      setRealtimeError('Demo mode — showing sessions on this device.');
      return () => {};
    }
    const db = getFirebaseDb();
    if (!db) {
      setLoading(false);
      setRealtimeError('Firebase not configured — running in demo mode.');
      return () => {};
    }

    setRealtimeError('');
    const q = query(
      collection(db, `families/${familyId}/monitoringSessions`),
      where('status', '==', 'active'),
      orderBy('startedAt', 'desc')
    );

    const unsub: Unsubscribe = onSnapshot(
      q,
      (snap) => {
        const sessions: LiveSession[] = snap.docs.map((d) => {
          const data = d.data();
          // Firestore Timestamps → ISO strings
          const normalize = (v: unknown) =>
            v instanceof Timestamp ? v.toDate().toISOString() : (v as string);
          return {
            id: d.id,
            familyId: data.familyId,
            childId: data.childId,
            startedBy: data.startedBy,
            startedAt: normalize(data.startedAt),
            lastHeartbeatAt: normalize(data.lastHeartbeatAt),
            status: data.status,
            incidentCount: data.incidentCount ?? 0,
            deviceLabel: data.deviceLabel,
          } as unknown as LiveSession;
        });
        setLiveSessions(sessions);
        setLoading(false);
      },
      (err) => {
        console.error('Sessions listener error', err);
        setRealtimeError('Real-time sync error: ' + err.message);
        setLoading(false);
      }
    );

    listenerRef.current = unsub;
    return unsub;
  }, [familyId, demoMode, monitoringSession]);

  useEffect(() => {
    subscribeToSessions();
    return () => listenerRef.current();
  }, [subscribeToSessions]);

  function refresh(e: CustomEvent) {
    subscribeToSessions();
    void (e.target as HTMLIonRefresherElement).complete();
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" />
          </IonButtons>
          <IonTitle>Multi-Device Monitor</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={() => subscribeToSessions()}>
              <IonIcon slot="icon-only" icon={refreshOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={refresh}>
          <IonRefresherContent />
        </IonRefresher>

        <div style={{ padding: 16 }}>
          {/* Current device session */}
          <IonCard style={{ marginBottom: 16 }}>
            <IonCardHeader>
              <IonCardTitle style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <IonIcon icon={videocamOutline} color="primary" />
                This Device
              </IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              {monitoringSession ? (
                <>
                  <IonBadge color="success" style={{ marginBottom: 8 }}>
                    ● Monitoring Active
                  </IonBadge>
                  <p style={{ margin: 0, fontSize: 13 }}>
                    Started: {sessionAge(monitoringSession.startedAt)}
                    <br />
                    Incidents detected: {monitoringSession.incidentCount}
                  </p>
                </>
              ) : (
                <IonText color="medium">
                  <p style={{ margin: 0, fontSize: 13 }}>
                    No active monitoring session on this device.
                    <br />
                    Go to <strong>Guardian Monitor</strong> to start one.
                  </p>
                </IonText>
              )}
            </IonCardContent>
          </IonCard>

          {/* Real-time listener status */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <IonIcon icon={wifiOutline} color={realtimeError ? 'warning' : 'success'} />
            <IonText color={realtimeError ? 'warning' : 'medium'} style={{ fontSize: 12 }}>
              {realtimeError
                ? realtimeError
                : 'Live Firestore listener active — sessions update automatically.'}
            </IonText>
          </div>

          {/* Remote sessions */}
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Active Sessions (All Devices)</h3>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 32 }}>
              <IonSpinner name="crescent" />
            </div>
          ) : liveSessions.length === 0 ? (
            <IonCard>
              <IonCardContent>
                <div style={{ textAlign: 'center', padding: 24 }}>
                  <IonIcon
                    icon={alertCircleOutline}
                    style={{ fontSize: 40, color: 'var(--ion-color-medium)' }}
                  />
                  <p style={{ color: 'var(--ion-color-medium)', margin: '8px 0 0', fontSize: 14 }}>
                    No active monitoring sessions found.
                    {!getFirebaseDb() && (
                      <>
                        <br />
                        Firebase is not configured. Connect Firebase to see real-time sessions from
                        other devices.
                      </>
                    )}
                  </p>
                </div>
              </IonCardContent>
            </IonCard>
          ) : (
            <IonList>
              {liveSessions.map((s) => (
                <IonCard key={s.id} style={{ margin: '0 0 12px' }}>
                  <IonItem lines="none">
                    <IonIcon
                      icon={deviceIcon(s.deviceLabel)}
                      slot="start"
                      color="primary"
                      style={{ fontSize: 28 }}
                    />
                    <IonLabel>
                      <h2 style={{ fontSize: 15, fontWeight: 600 }}>
                        {s.deviceLabel || 'Unknown Device'}
                      </h2>
                      <p style={{ fontSize: 12 }}>
                        Started by: {s.startedBy}
                      </p>
                      <p style={{ fontSize: 12 }}>
                        Started: {sessionAge(s.startedAt)}
                        {s.lastHeartbeatAt && ` · Heartbeat: ${sessionAge(s.lastHeartbeatAt)}`}
                      </p>
                      <p style={{ fontSize: 12 }}>
                        Incidents: {s.incidentCount ?? 0}
                      </p>
                    </IonLabel>
                    <IonBadge
                      slot="end"
                      color={s.status === 'active' ? 'success' : 'medium'}
                    >
                      {s.status}
                    </IonBadge>
                  </IonItem>
                </IonCard>
              ))}
            </IonList>
          )}

          <IonText color="medium" style={{ display: 'block', fontSize: 11, marginTop: 16, textAlign: 'center' }}>
            Sessions from all devices sharing this family account are shown here in real time.
            Only active sessions appear. Ended sessions are removed automatically.
          </IonText>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default DeviceManagementPage;
