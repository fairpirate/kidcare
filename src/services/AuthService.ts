import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  deleteUser,
  onAuthStateChanged,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, setDoc, getDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebaseAuth, getFirebaseDb } from '../config/firebase';
import type { UserAccount, SupportedLanguage } from '../types/domain';
import { localStorageService } from './LocalStorageService';

const DEMO_USER_KEY = 'demo_user';

export class AuthService {
  subscribeAuth(callback: (user: User | null) => void): () => void {
    const auth = getFirebaseAuth();
    if (!auth) {
      callback(null);
      return () => {};
    }
    return onAuthStateChanged(auth, callback);
  }

  async signInWithGoogle(): Promise<UserAccount> {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Firebase Authentication is not configured. Use Demo Mode or add Firebase config.');
    }
    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(auth, provider);
    return this.ensureUserDocument(credential.user);
  }

  async signInWithEmail(email: string, password: string): Promise<UserAccount> {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Firebase Authentication is not configured.');
    }
    const credential = await signInWithEmailAndPassword(auth, email, password);
    return this.ensureUserDocument(credential.user);
  }

  async registerWithEmail(
    email: string,
    password: string,
    displayName: string,
    preferredLanguage: SupportedLanguage = 'en'
  ): Promise<UserAccount> {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Firebase Authentication is not configured.');
    }
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName });
    return this.ensureUserDocument(credential.user, preferredLanguage);
  }

  async sendPasswordReset(email: string): Promise<void> {
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Firebase Authentication is not configured.');
    }
    await sendPasswordResetEmail(auth, email);
  }

  clearDemoSession(): void {
    localStorageService.remove(DEMO_USER_KEY);
  }

  async logout(wasDemo = !!this.getSavedDemoUser()): Promise<void> {
    this.clearDemoSession();
    if (wasDemo) return;
    const auth = getFirebaseAuth();
    if (auth) {
      try {
        await signOut(auth);
      } catch (err) {
        // Local storage is already cleared above. Re-throw so the caller can
        // decide whether to surface the error, while still clearing local state.
        throw err;
      }
    }
  }

  async deleteAccountAndLocalData(): Promise<void> {
    if (this.getSavedDemoUser()) {
      localStorageService.clearAllKidsCareData();
      return;
    }
    const auth = getFirebaseAuth();
    const db = getFirebaseDb();
    const currentUser = auth?.currentUser;

    if (currentUser && db) {
      await deleteDoc(doc(db, 'users', currentUser.uid)).catch(() => undefined);
    }
    if (currentUser) {
      await deleteUser(currentUser);
    }
    localStorageService.clearAllKidsCareData();
  }

  async ensureUserDocument(
    user: User,
    preferredLanguage: SupportedLanguage = 'en'
  ): Promise<UserAccount> {
    const now = new Date().toISOString();
    const fallbackAccount: UserAccount = {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || 'Parent',
      ...(user.photoURL ? { photoURL: user.photoURL } : {}),
      familyIds: [],
      preferredLanguage,
      onboardingCompleted: false,
      createdAt: now,
      updatedAt: now,
    };

    const db = getFirebaseDb();
    if (!db) return fallbackAccount;

    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserAccount;
    }

    await setDoc(userRef, {
      ...fallbackAccount,
      serverCreatedAt: serverTimestamp(),
    });
    return fallbackAccount;
  }

  signInDemoUser(displayName = 'Priya (Demo Parent)'): UserAccount {
    const now = new Date().toISOString();
    const demoAccount: UserAccount = {
      uid: 'demo-parent-uid',
      email: 'demo.parent@kidscare.local',
      displayName,
      familyIds: ['demo-family-1'],
      activeFamilyId: 'demo-family-1',
      preferredLanguage: 'en',
      onboardingCompleted: true,
      createdAt: now,
      updatedAt: now,
    };
    localStorageService.set(DEMO_USER_KEY, demoAccount);
    return demoAccount;
  }

  getSavedDemoUser(): UserAccount | null {
    return localStorageService.get<UserAccount | null>(DEMO_USER_KEY, null);
  }

  async prepareOnboardingFamily(uid: string, familyName: string, familyId: string): Promise<void> {
    const db = getFirebaseDb();
    const now = new Date().toISOString();
    if (!db || uid.startsWith('demo-')) return;
    const currentUser = getFirebaseAuth()?.currentUser;
    // Establish membership before any child/profile writes require it.
    await setDoc(doc(db, 'families', familyId),
      { name: familyName, ownerId: uid, createdAt: now, updatedAt: now }, { merge: true });
    await setDoc(doc(db, 'families', familyId, 'familyMembers', uid), {
      uid, familyId, email: currentUser?.email || '',
      displayName: currentUser?.displayName || 'Parent', role: 'owner',
      status: 'active', joinedAt: now,
    }, { merge: true });
  }

  async markOnboardingComplete(uid: string, familyId: string): Promise<void> {
    if (uid.startsWith('demo-')) return;
    const db = getFirebaseDb();
    if (!db) return;
    await setDoc(doc(db, 'users', uid), {
      onboardingCompleted: true, activeFamilyId: familyId, familyIds: [familyId], updatedAt: new Date().toISOString(),
    }, { merge: true });
  }
}

export const authService = new AuthService();
