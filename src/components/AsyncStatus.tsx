import React from 'react';
import { IonSpinner } from '@ionic/react';

export const AsyncStatus: React.FC<{ message: string }> = ({ message }) => (
  <div role="status" aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 0' }}>
    <IonSpinner name="crescent" aria-hidden="true" style={{ flexShrink: 0 }} />
    <span>{message}</span>
  </div>
);
