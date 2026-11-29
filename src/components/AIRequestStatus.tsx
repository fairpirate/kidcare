import React, { useEffect, useState } from 'react';
import { IonButton } from '@ionic/react';
import { AsyncStatus } from './AsyncStatus';

export const AIRequestStatus: React.FC<{ message: string; onCancel: () => void }> = ({ message, onCancel }) => {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 10000);
    return () => clearTimeout(timer);
  }, []);
  return <>
    <AsyncStatus message={slow ? 'Still working on your answer. The first request can take longer; we’ll wait up to 60 seconds.' : message} />
    <IonButton fill="clear" color="medium" onClick={onCancel}>Cancel request</IonButton>
  </>;
};
