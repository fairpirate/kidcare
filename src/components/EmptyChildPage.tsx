import React from 'react';
import { IonButton, IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/react';

export const EmptyChildPage: React.FC<{ title: string }> = ({ title }) => (
  <IonPage>
    <IonHeader><IonToolbar><IonTitle>{title}</IonTitle></IonToolbar></IonHeader>
    <IonContent className="ion-padding">
      <h2>Add a child profile to get started</h2>
      <p>Use Settings to create a profile, then return here to see this child’s care tools.</p>
      <IonButton routerLink="/settings">Add Child Profile</IonButton>
    </IonContent>
  </IonPage>
);
