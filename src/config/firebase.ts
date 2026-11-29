import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  connectFirestoreEmulator,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, connectStorageEmulator, type FirebaseStorage } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator, type Functions } from 'firebase/functions';
import { getRemoteConfig, type RemoteConfig } from 'firebase/remote-config';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider, getToken, type AppCheck } from 'firebase/app-check';
import { getMessaging, type Messaging } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId &&
      !firebaseConfig.apiKey.includes('your-firebase')
  );
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let functions: Functions | null = null;
let remoteConfig: RemoteConfig | null = null;
let appCheck: AppCheck | null = null;
let messaging: Messaging | null = null;
const emulatorsConnected = new Set<string>();

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (!app) {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return app;
}

export function getFirebaseAuth(): Auth | null {
  const firebaseApp = getFirebaseApp();
  if (!firebaseApp) return null;
  if (!auth) {
    auth = getAuth(firebaseApp);
    maybeConnectEmulators();
  }
  return auth;
}

export function getFirebaseDb(): Firestore | null {
  const firebaseApp = getFirebaseApp();
  if (!firebaseApp) return null;
  if (!db) {
    try {
      db = initializeFirestore(firebaseApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        ignoreUndefinedProperties: true,
      });
    } catch {
      db = initializeFirestore(firebaseApp, { ignoreUndefinedProperties: true });
    }
    maybeConnectEmulators();
  }
  return db;
}

export function getFirebaseStorage(): FirebaseStorage | null {
  const firebaseApp = getFirebaseApp();
  if (!firebaseApp) return null;
  if (!storage) {
    storage = getStorage(firebaseApp);
    maybeConnectEmulators();
  }
  return storage;
}

export function getFirebaseFunctions(): Functions | null {
  const firebaseApp = getFirebaseApp();
  if (!firebaseApp) return null;
  if (!functions) {
    functions = getFunctions(firebaseApp);
    maybeConnectEmulators();
  }
  return functions;
}

export function getFirebaseRemoteConfig(): RemoteConfig | null {
  const firebaseApp = getFirebaseApp();
  if (!firebaseApp) return null;
  if (!remoteConfig) {
    remoteConfig = getRemoteConfig(firebaseApp);
    remoteConfig.settings.minimumFetchIntervalMillis = 3600000;
    remoteConfig.defaultConfig = {
      hybrid_ai_default_mode: 'PREFER_ON_DEVICE',
      safety_alert_cooldown_ms: 15000,
      max_incident_retention_days: 30,
    };
  }
  return remoteConfig;
}

export function initFirebaseAppCheck(): AppCheck | null {
  const firebaseApp = getFirebaseApp();
  const siteKey = import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY;
  if (!firebaseApp || !siteKey || typeof window === 'undefined') {
    return null;
  }
  if (!appCheck) {
    // Boolean debug mode generates a per-browser token; no token is bundled.
    if (import.meta.env.DEV && import.meta.env.VITE_APPCHECK_DEBUG === 'true') {
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }
    appCheck = initializeAppCheck(firebaseApp, {
      provider: import.meta.env.VITE_FIREBASE_APPCHECK_PROVIDER === 'enterprise'
        ? new ReCaptchaEnterpriseProvider(siteKey)
        : new ReCaptchaV3Provider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }
  return appCheck;
}

export function getFirebaseMessaging(): Messaging | null {
  const firebaseApp = getFirebaseApp();
  if (!firebaseApp) return null;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (!messaging) {
    try {
      messaging = getMessaging(firebaseApp);
    } catch {
      return null;
    }
  }
  return messaging;
}

export async function verifyAppCheck(): Promise<{ verified: boolean; message: string }> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const check = initFirebaseAppCheck();
    if (!check) return { verified: false, message: 'App Check is not configured. Set the reCAPTCHA site key and register the app in Firebase.' };
    await Promise.race([
      getToken(check, true),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('App Check verification timed out. Check your domain registration and network.')), 60000);
      }),
    ]);
    return { verified: true, message: 'App Check token verified. No token is displayed or stored in the report.' };
  } catch (error) {
    return { verified: false, message: error instanceof Error ? error.message : 'App Check verification failed.' };
  } finally {
    clearTimeout(timeoutId);
  }
}

function maybeConnectEmulators(): void {
  if (import.meta.env.VITE_USE_FIREBASE_EMULATORS !== 'true') return;
  if (auth && !emulatorsConnected.has('auth')) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    emulatorsConnected.add('auth');
  }
  if (db && !emulatorsConnected.has('db')) {
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    emulatorsConnected.add('db');
  }
  if (storage && !emulatorsConnected.has('storage')) {
    connectStorageEmulator(storage, '127.0.0.1', 9199);
    emulatorsConnected.add('storage');
  }
  if (functions && !emulatorsConnected.has('functions')) {
    connectFunctionsEmulator(functions, '127.0.0.1', 5001);
    emulatorsConnected.add('functions');
  }
}
