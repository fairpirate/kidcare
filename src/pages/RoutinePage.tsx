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
} from '@ionic/react';
import {
  checkmarkCircleOutline,
  playSkipForwardOutline,
  arrowUpOutline,
  arrowDownOutline,
  volumeHighOutline,
} from 'ionicons/icons';
import { useAppStore } from '../store/useAppStore';
import { EmptyChildPage } from '../components/EmptyChildPage';
import { ChildSelectorBar } from '../components/ChildSelectorBar';
import { routineService } from '../services/RoutineService';
import { textToSpeechService } from '../services/TextToSpeechService';
import { SPEECH_PRIORITY } from '../services/AudioPriorityQueue';
import type { RoutineItem } from '../types/domain';

export const RoutinePage: React.FC = () => {
  const { children, selectedChildId } = useAppStore();
  const child = children.find((c) => c.id === selectedChildId) || children[0];
  const [items, setItems] = useState<RoutineItem[]>([]);

  useEffect(() => {
    if (child) {
      setItems(routineService.getRoutines(child));
    }
  }, [child]);

  if (!child) return <EmptyChildPage title="Daily Routine Planner" />;

  const handleStatus = (id: string, status: RoutineItem['status']) => {
    setItems(routineService.updateStatus(child.id, id, status));
  };

  const handleMove = (id: string, dir: 'up' | 'down') => {
    setItems(routineService.moveItem(child.id, id, dir));
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Daily Routine Planner</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <ChildSelectorBar />

        <div className="ion-padding" style={{ maxWidth: '900px', margin: '0 auto' }}>
          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>{child.displayName}&apos;s Flexible Daily Schedule</IonCardTitle>
              <IonCardSubtitle>
                Age-adapted suggestions for {child.ageGroup} yrs. Routines are supportive guides, never rigid medical rules.
              </IonCardSubtitle>
            </IonCardHeader>
            <IonCardContent>
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  style={{
                    border: '1px solid var(--kc-border)',
                    borderRadius: '14px',
                    padding: '12px',
                    marginBottom: '10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                    background: item.status === 'completed' ? 'var(--kc-bg-mint-soft)' : 'var(--kc-card-bg)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <strong>{item.scheduledTime}</strong>
                      <span>{item.title}</span>
                      <IonBadge color={item.status === 'completed' ? 'success' : item.status === 'skipped' ? 'medium' : 'primary'}>
                        {item.status}
                      </IonBadge>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--kc-text-secondary)' }}>
                      {item.category.replace(/_/g, ' ')} · {item.durationMinutes} min
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    <IonButton size="small" fill="clear" disabled={idx === 0} onClick={() => handleMove(item.id, 'up')}>
                      <IonIcon icon={arrowUpOutline} />
                    </IonButton>
                    <IonButton size="small" fill="clear" disabled={idx === items.length - 1} onClick={() => handleMove(item.id, 'down')}>
                      <IonIcon icon={arrowDownOutline} />
                    </IonButton>
                    <IonButton
                      size="small"
                      fill="clear"
                      onClick={() =>
                        textToSpeechService.speak(`It is time for ${item.title}.`, SPEECH_PRIORITY.ROUTINE_REMINDER, {
                          cooldownMs: 500,
                        })
                      }
                    >
                      <IonIcon icon={volumeHighOutline} />
                    </IonButton>
                    <IonButton size="small" color="success" fill="outline" onClick={() => handleStatus(item.id, 'completed')}>
                      <IonIcon icon={checkmarkCircleOutline} slot="start" />
                      Done
                    </IonButton>
                    <IonButton size="small" color="medium" fill="clear" onClick={() => handleStatus(item.id, 'skipped')}>
                      <IonIcon icon={playSkipForwardOutline} />
                    </IonButton>
                  </div>
                </div>
              ))}
            </IonCardContent>
          </IonCard>
        </div>
      </IonContent>
    </IonPage>
  );
};
