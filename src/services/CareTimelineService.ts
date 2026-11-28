import { doc, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../config/firebase';
import type { CareEvent } from '../types/domain';
import { localStorageService } from './LocalStorageService';
import { syncService } from './SyncService';

const EVENTS_KEY = 'care_events';

export class CareTimelineService {
  getEvents(childId?: string): CareEvent[] {
    const all = localStorageService.get<CareEvent[]>(EVENTS_KEY, []);
    const sorted = [...all].sort(
      (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
    );
    return childId ? sorted.filter((e) => e.childId === childId) : sorted;
  }

  saveEventsLocally(events: CareEvent[]): void {
    localStorageService.set(EVENTS_KEY, events);
  }

  async addEvent(eventInput: Omit<CareEvent, 'id' | 'syncedToCloud'>): Promise<CareEvent> {
    const event: CareEvent = {
      ...eventInput,
      id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      syncedToCloud: false,
    };

    const updated = [event, ...this.getEvents()];
    this.saveEventsLocally(updated);

    // Sensitive private records stay local by default
    if (!event.isPrivate) {
      const collectionPath = `families/${event.familyId}/careEvents`;
      const db = event.familyId.startsWith('demo-') ? null : getFirebaseDb();
      if (db && typeof navigator !== 'undefined' && navigator.onLine) {
        await setDoc(doc(db, collectionPath, event.id), { ...event, syncedToCloud: true })
          .then(() => {
            event.syncedToCloud = true;
            this.saveEventsLocally(
              this.getEvents().map((e) => (e.id === event.id ? { ...e, syncedToCloud: true } : e))
            );
          })
          .catch(() => {
            syncService.enqueue(collectionPath, event.id, event as unknown as Record<string, unknown>);
          });
      } else if (db) {
        syncService.enqueue(collectionPath, event.id, event as unknown as Record<string, unknown>);
      }
    }

    return event;
  }

  exportEventsJson(childId: string): string {
    const events = this.getEvents(childId).filter((e) => !e.isPrivate);
    return JSON.stringify(events, null, 2);
  }
}

export const careTimelineService = new CareTimelineService();
