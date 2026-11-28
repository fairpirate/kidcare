import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebaseDb } from '../config/firebase';
import { localStorageService } from './LocalStorageService';

export interface SyncQueueItem {
  id: string;
  collectionPath: string;
  docId: string;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  revision: string;
}
const QUEUE_KEY = 'sync_queue';

export class SyncService {
  private flushingScopes = new Set<string>();
  getQueue(): SyncQueueItem[] { return localStorageService.get<SyncQueueItem[]>(QUEUE_KEY, []); }

  enqueue(collectionPath: string, docId: string, payload: Record<string, unknown>): SyncQueueItem[] {
    if (collectionPath.startsWith('families/demo-') || payload.isPrivate === true) return this.getQueue();
    const queue = this.getQueue();
    const id = `${collectionPath}/${docId}`;
    const index = queue.findIndex((item) => item.id === id);
    const item: SyncQueueItem = {
      id, collectionPath, docId, payload, createdAt: new Date().toISOString(),
      attempts: index >= 0 ? queue[index].attempts : 0, revision: crypto.randomUUID(),
    };
    if (index >= 0) queue[index] = item; else queue.push(item);
    localStorageService.set(QUEUE_KEY, queue);
    return queue;
  }

  async flush(familyId: string): Promise<{ synced: number; remaining: number }> {
    const scope = localStorageService.getScope();
    if (!familyId || familyId.startsWith('demo-') || scope !== familyId || this.flushingScopes.has(scope) || !navigator.onLine) {
      return { synced: 0, remaining: this.getQueue().length };
    }
    const db = getFirebaseDb();
    if (!db) return { synced: 0, remaining: this.getQueue().length };
    this.flushingScopes.add(scope);
    let synced = 0;
    try {
      const snapshot = this.getQueue();
      for (const item of snapshot) {
        if (localStorageService.getScope() !== scope) break;
        if (!item.collectionPath.startsWith(`families/${familyId}/`) || item.payload.isPrivate === true) continue;
        try {
          await setDoc(doc(db, item.collectionPath, item.docId),
            { ...item.payload, syncedAt: serverTimestamp() }, { merge: true });
          // Remove only the revision we sent; keep edits/new items queued during the request.
          const current = localStorageService.get<SyncQueueItem[]>(QUEUE_KEY, [], scope);
          localStorageService.set(QUEUE_KEY, current.filter((entry) =>
            entry.id !== item.id || entry.revision !== item.revision), scope);
          if (item.collectionPath.endsWith('/careEvents')) {
            const events = localStorageService.get<Array<{ id: string; syncedToCloud: boolean }>>('care_events', [], scope);
            localStorageService.set('care_events', events.map((event) =>
              event.id === item.docId ? { ...event, syncedToCloud: true } : event), scope);
          }
          synced++;
        } catch {
          const current = localStorageService.get<SyncQueueItem[]>(QUEUE_KEY, [], scope);
          localStorageService.set(QUEUE_KEY, current.map((entry) => entry.id === item.id && entry.revision === item.revision
            ? { ...entry, attempts: entry.attempts + 1 } : entry), scope);
          break;
        }
      }
      return { synced, remaining: localStorageService.get<SyncQueueItem[]>(QUEUE_KEY, [], scope).length };
    } finally { this.flushingScopes.delete(scope); }
  }
  clearQueue(): void { localStorageService.set(QUEUE_KEY, []); }
}
export const syncService = new SyncService();
