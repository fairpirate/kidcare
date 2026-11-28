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

  async logout(): Promise<void> {
    localStorageService.remove(DEMO_USER_KEY);
    const auth = getFirebaseAuth();
    if (auth) {
      await signOut(auth);
    }
  }

  async deleteAccountAndLocalData(): Promise<void> {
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
      photoURL: user.photoURL || undefined,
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

  async markOnboardingComplete(uid: string, familyName: string): Promise<void> {
    const db = getFirebaseDb();
    const now = new Date().toISOString();
    if (db) {
      const userRef = doc(db, 'users', uid);
      await setDoc(
        userRef,
        { onboardingCompleted: true, activeFamilyId: `family_${uid}`, updatedAt: now },
        { merge: true }
      ).catch(console.warn);

      // Create the family document if it doesn't exist
      const familyRef = doc(db, 'families', `family_${uid}`);
      await setDoc(
        familyRef,
        { name: familyName, ownerId: uid, createdAt: now, updatedAt: now },
        { merge: true }
      ).catch(console.warn);
    }
  }
}

export const authService = new AuthService();
