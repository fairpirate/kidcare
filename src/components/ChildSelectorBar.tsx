import React from 'react';
import {
  IonChip,
  IonIcon,
  IonLabel,
  IonSelect,
  IonSelectOption,
  IonButton,
} from '@ionic/react';
import {
  cloudOfflineOutline,
  cloudDoneOutline,
  volumeHighOutline,
  stopCircleOutline,
  sparklesOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import { useAppStore } from '../store/useAppStore';
import { textToSpeechService } from '../services/TextToSpeechService';

export const ChildSelectorBar: React.FC = () => {
  const {
    children,
    selectedChildId,
    selectChild,
    isOnline,
    demoMode,
    voiceSettings,
    isTtsSpeaking,
    ttsBannerText,
    monitoringSession,
    pendingSyncCount,
  } = useAppStore();

  return (
    <div style={{ padding: '10px 14px 4px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div style={{ minWidth: '180px', flex: '1 1 180px' }}>
          <IonSelect
            aria-label="Select Child Profile"
            interface="popover"
            value={selectedChildId}
            onIonChange={(e) => selectChild(String(e.detail.value))}
            style={{
              background: 'var(--kc-card-bg)',
              borderRadius: '12px',
              paddingLeft: '12px',
              paddingRight: '8px',
              border: '1px solid var(--kc-border)',
              fontWeight: 600,
            }}
          >
            {children.map((child) => (
              <IonSelectOption key={child.id} value={child.id}>
                {child.displayName} ({child.ageYears} yrs · {child.ageGroup})
              </IonSelectOption>
            ))}
          </IonSelect>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          {demoMode && (
            <IonChip color="tertiary" style={{ margin: 0, height: '28px', fontSize: '0.75rem' }}>
              <IonIcon icon={sparklesOutline} />
              <IonLabel>Demo Mode</IonLabel>
            </IonChip>
          )}

          <IonChip
            color={isOnline ? 'success' : 'warning'}
            style={{ margin: 0, height: '28px', fontSize: '0.75rem' }}
          >
            <IonIcon icon={isOnline ? cloudDoneOutline : cloudOfflineOutline} />
            <IonLabel>
              {isOnline ? 'Online' : 'Offline'}
              {pendingSyncCount > 0 ? ` (${pendingSyncCount} queued)` : ''}
            </IonLabel>
          </IonChip>

          <IonChip color="primary" style={{ margin: 0, height: '28px', fontSize: '0.75rem' }}>
            <IonIcon icon={volumeHighOutline} />
            <IonLabel>Voice: {voiceSettings.voiceMode}</IonLabel>
          </IonChip>

          {monitoringSession?.status === 'active' && (
            <IonChip color="danger" style={{ margin: 0, height: '28px', fontSize: '0.75rem' }}>
              <span className="kc-recording-dot" style={{ marginRight: '6px' }} />
              <IonLabel>Camera Active</IonLabel>
            </IonChip>
          )}
        </div>
      </div>

      {isTtsSpeaking && (
        <div
          className="kc-pill kc-pill-blue"
          style={{ justifyContent: 'space-between', width: '100%', padding: '6px 12px' }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <IonIcon icon={shieldCheckmarkOutline} />
            <strong>Speaking:</strong> {ttsBannerText || 'Voice announcement active'}
          </span>
          <IonButton
            size="small"
            fill="clear"
            color="danger"
            onClick={() => textToSpeechService.stopAll()}
          >
            <IonIcon icon={stopCircleOutline} slot="start" />
            Stop
          </IonButton>
        </div>
      )}
    </div>
  );
};
