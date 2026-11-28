import { collection, onSnapshot } from 'firebase/firestore';
import { getFirebaseDb } from '../config/firebase';
import { localStorageService } from './LocalStorageService';
import { syncService } from './SyncService';

const COLLECTION_KEYS = {
  childProfiles: 'child_profiles', careEvents: 'care_events',
  safetyIncidents: 'safety_incidents', familyMembers: 'family_members',
} as const;

// Restore family data on a second browser and receive caregiver changes.
// Pending local edits take precedence over a remote snapshot until synced.
export function subscribeFamilyData(familyId: string, changed: () => void, failed: (message: string) => void): () => void {
  if (familyId.startsWith('demo-')) return () => {};
  const db = getFirebaseDb();
  if (!db) return () => {};
  const subscriptions = Object.entries(COLLECTION_KEYS).map(([name, storageKey]) => {
    const path = `families/${familyId}/${name}`;
    return onSnapshot(collection(db, path), (snapshot) => {
      if (localStorageService.getScope() !== familyId) return;
      const local = localStorageService.get<Array<Record<string, unknown>>>(storageKey, []);
      const idKey = name === 'familyMembers' ? 'uid' : 'id';
      const entries = new Map(local.map((entry) => [entry[idKey], entry]));
      snapshot.docs.forEach((document) => {
        const previous = entries.get(document.id);
        const remote = { ...document.data(), [idKey]: document.id };
        // Incident photos are local-only, and must survive metadata synchronization.
        entries.set(document.id, name === 'safetyIncidents' && previous ? {
          ...remote, localImageDataUrl: previous.localImageDataUrl, annotatedImageDataUrl: previous.annotatedImageDataUrl,
        } : remote);
      });
      syncService.getQueue().filter((item) => item.collectionPath === path).forEach((item) => {
        entries.set(item.docId, { ...entries.get(item.docId), ...item.payload, [idKey]: item.docId });
      });
      localStorageService.set(storageKey, Array.from(entries.values()));
      changed();
    }, (error) => failed(error.message));
  });
  return () => subscriptions.forEach((unsubscribe) => unsubscribe());
}
