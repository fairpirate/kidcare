import { LocalNotifications } from '@capacitor/local-notifications';
import { consentService } from './ConsentService';
import { fcmService } from './FCMService';

export class NotificationService {
  async requestPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
    try {
      const capResult = await LocalNotifications.requestPermissions();
      if (capResult.display === 'granted') return 'granted';
    } catch {
      // Fallback to browser Notification API
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await window.Notification.requestPermission();
      return perm === 'granted' ? 'granted' : 'denied';
    }
    return 'unsupported';
  }

  /**
   * Register FCM token for push notifications.
   * Call after sign-in when push consent is granted.
   */
  async registerFCMToken(familyId: string, uid: string): Promise<string | null> {
    if (!consentService.hasConsent('pushNotifications')) return null;
    return fcmService.requestFCMToken(familyId, uid);
  }

  /**
   * Subscribe to foreground FCM messages (while app is open).
   * Returns an unsubscribe function.
   */
  subscribeForegroundMessages(handler: (title: string, body: string) => void): () => void {
    return fcmService.onForegroundMessage((msg) => handler(msg.title, msg.body));
  }

  async sendLocalNotification(title: string, body: string): Promise<boolean> {
    if (!consentService.hasConsent('pushNotifications')) {
      return false;
    }

    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 2147483647),
            title,
            body,
            schedule: { at: new Date(Date.now() + 200) },
          },
        ],
      });
      return true;
    } catch {
      if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
        new window.Notification(title, { body });
        return true;
      }
      return false;
    }
  }
}

export const notificationService = new NotificationService();
