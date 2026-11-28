import type { HealthJournalEntry } from '../types/domain';
import { localStorageService } from './LocalStorageService';

const HEALTH_JOURNAL_KEY = 'private_health_journal';

/**
 * Private caregiver-managed health journal.
 * Strictly stored locally on-device by default and never sent to cloud AI.
 */
export class HealthJournalService {
  getEntries(childId: string): HealthJournalEntry[] {
    const all = localStorageService.get<HealthJournalEntry[]>(HEALTH_JOURNAL_KEY, []);
    return all
      .filter((entry) => entry.childId === childId)
      .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
  }

  addEntry(entryInput: Omit<HealthJournalEntry, 'id' | 'recordedAt' | 'localOnly'>): HealthJournalEntry {
    const entry: HealthJournalEntry = {
      ...entryInput,
      id: `hj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recordedAt: new Date().toISOString(),
      localOnly: true,
    };

    const all = localStorageService.get<HealthJournalEntry[]>(HEALTH_JOURNAL_KEY, []);
    localStorageService.set(HEALTH_JOURNAL_KEY, [entry, ...all]);
    return entry;
  }

  deleteEntry(entryId: string): void {
    const all = localStorageService.get<HealthJournalEntry[]>(HEALTH_JOURNAL_KEY, []);
    localStorageService.set(
      HEALTH_JOURNAL_KEY,
      all.filter((e) => e.id !== entryId)
    );
  }
}

export const healthJournalService = new HealthJournalService();
