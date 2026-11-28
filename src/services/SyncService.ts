import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebaseDb } from '../config/firebase';
import { localStorageService } from './LocalStorageService';

export interface SyncQueueItem {
  id: string; // Deduplication key (collection + docId)
  collectionPath: string;
  docId: string;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
}

const QUEUE_KEY = 'sync_queue';

export class SyncService {
  private isFlushing = false;

  getQueue(): SyncQueueItem[] {
    return localStorageService.get<SyncQueueItem[]>(QUEUE_KEY, []);
  }

  enqueue(collectionPath: string, docId: string, payload: Record<string, unknown>): SyncQueueItem[] {
    const queue = this.getQueue();
    const dedupId = `${collectionPath}/${docId}`;
    const existingIdx = queue.findIndex((item) => item.id === dedupId);
    const nextItem: SyncQueueItem = {
      id: dedupId,
      collectionPath,
      docId,
      payload,
      createdAt: new Date().toISOString(),
      attempts: existingIdx >= 0 ? queue[existingIdx].attempts : 0,
    };

    if (existingIdx >= 0) {
      queue[existingIdx] = nextItem;
    } else {
      queue.push(nextItem);
    }

    localStorageService.set(QUEUE_KEY, queue);
    return queue;
  }

  async flush(): Promise<{ synced: number; remaining: number }> {
    if (this.isFlushing || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return { synced: 0, remaining: this.getQueue().length };
    }

    const db = getFirebaseDb();
    if (!db) {
      return { synced: 0, remaining: this.getQueue().length };
    }

    this.isFlushing = true;
    const queue = this.getQueue();
    const remaining: SyncQueueItem[] = [];
    let synced = 0;

    try {
      for (const item of queue) {
        try {
          await setDoc(
            doc(db, item.collectionPath, item.docId),
            {
              ...item.payload,
              syncedAt: serverTimestamp(),
            },
            { merge: true }
          );
          synced += 1;
        } catch {
          remaining.push({ ...item, attempts: item.attempts + 1 });
        }
      }
      localStorageService.set(QUEUE_KEY, remaining);
      return { synced, remaining: remaining.length };
    } finally {
      this.isFlushing = false;
    }
  }

  clearQueue(): void {
    localStorageService.set(QUEUE_KEY, []);
  }
}

export const syncService = new SyncService();
