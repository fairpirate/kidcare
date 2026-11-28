// FCM token storage key
const FCM_TOKEN_KEY = 'fcm_token';

import { getMessaging, getToken, onMessage, type Messaging } from 'firebase/messaging';
import { doc, setDoc } from 'firebase/firestore';
import { getFirebaseApp, getFirebaseDb, isFirebaseConfigured } from '../config/firebase';
import { consentService } from './ConsentService';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY || '';

export interface FCMMessage {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export class FCMService {
  private messaging: Messaging | null = null;
  private currentToken: string | null = null;

  /** Initialize Firebase Messaging; returns null in unsupported environments */
  private getMessaging(): Messaging | null {
    if (this.messaging) return this.messaging;
    const app = getFirebaseApp();
    if (!app) return null;

    // FCM requires browser environment with service-worker support
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return null;
    }

    try {
      this.messaging = getMessaging(app);
      return this.messaging;
    } catch (err) {
      console.warn('[FCMService] getMessaging failed:', err);
      return null;
    }
  }

  /**
   * Register the service worker, pass the Firebase config to it,
   * then request an FCM registration token.
   * Returns the token or null if unavailable / not consented.
   */
  async requestFCMToken(familyId: string, uid: string): Promise<string | null> {
    if (!consentService.hasConsent('pushNotifications')) {
      console.info('[FCMService] Push notification consent not granted.');
      return null;
    }

    if (!isFirebaseConfigured() || !VAPID_KEY) {
      console.info('[FCMService] Firebase not configured or VAPID key missing.');
      return null;
    }

    const messaging = this.getMessaging();
    if (!messaging) {
      console.info('[FCMService] FCM not supported in this environment.');
      return null;
    }

    try {
      // Register service worker
      const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');

      // Send Firebase config to the service worker so it can initialize Firebase
      const firebaseConfig = {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
      };

      if (registration.active) {
        registration.active.postMessage({ type: 'FIREBASE_CONFIG', config: firebaseConfig });
      } else if (registration.installing) {
        registration.installing.addEventListener('statechange', (e) => {
          if ((e.target as ServiceWorker).state === 'activated') {
            registration.active?.postMessage({ type: 'FIREBASE_CONFIG', config: firebaseConfig });
          }
        });
      }

      const token = await getToken(messaging, {
        vapidKey: VAPID_KEY,
        serviceWorkerRegistration: registration,
      });

      if (!token) return null;

      this.currentToken = token;
      sessionStorage.setItem(FCM_TOKEN_KEY, token);

      // Persist FCM token to Firestore so other family members / Cloud Functions can reach this device
      const db = getFirebaseDb();
      if (db) {
        await setDoc(
          doc(db, `families/${familyId}/notificationPreferences/${uid}`),
          { fcmToken: token, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      }

      return token;
    } catch (err) {
      console.warn('[FCMService] Token request failed:', err);
      return null;
    }
  }

  /** Listen for foreground messages; returns unsubscribe function */
  onForegroundMessage(handler: (msg: FCMMessage) => void): () => void {
    const messaging = this.getMessaging();
    if (!messaging) return () => {};

    const unsubscribe = onMessage(messaging, (payload) => {
      handler({
        title: payload.notification?.title || 'KidsCare AI',
        body: payload.notification?.body || '',
        data: (payload.data as Record<string, string>) || {},
      });
    });

    return unsubscribe;
  }

  getCurrentToken(): string | null {
    return this.currentToken || sessionStorage.getItem(FCM_TOKEN_KEY);
  }
}

export const fcmService = new FCMService();
