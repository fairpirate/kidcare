import { beforeEach, describe, expect, it, vi } from 'vitest';
import { subscribeFamilyData } from '../services/FamilyDataService';
import { localStorageService } from '../services/LocalStorageService';
import { syncService } from '../services/SyncService';

const state = vi.hoisted(() => ({
  listeners: new Map<string, (snapshot: unknown) => void>(),
  errors: new Map<string, (error: Error) => void>(),
  stop: vi.fn(),
}));
vi.mock('../config/firebase', () => ({ getFirebaseDb: () => ({}) }));
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, path: string) => path,
  onSnapshot: (path: string, changed: (snapshot: unknown) => void, failed: (error: Error) => void) => {
    state.listeners.set(path, changed); state.errors.set(path, failed); return state.stop;
  },
}));
beforeEach(() => {
  window.localStorage.clear(); localStorageService.setScope('family-test');
  state.listeners.clear(); state.errors.clear(); state.stop.mockClear();
});
function snapshot(path: string, documents: Array<Record<string, unknown>>) {
  state.listeners.get(`families/family-test/${path}`)!({
    docs: documents.map(document => ({ id: document.id || document.uid, data: () => document })),
  });
}

describe('Live family data', () => {
  it('restores cloud profiles while preserving unsynced local changes', () => {
    const changed = vi.fn();
    subscribeFamilyData('family-test', changed, vi.fn());
    syncService.enqueue('families/family-test/childProfiles', 'child', { displayName: 'Local edit', familyId: 'family-test' });
    snapshot('childProfiles', [{ id: 'child', displayName: 'Cloud version' }, { id: 'remote-child', displayName: 'Remote child' }]);
    expect(localStorageService.get<Array<{ displayName: string }>>('child_profiles', []).map(child => child.displayName))
      .toEqual(['Local edit', 'Remote child']);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('keeps local incident photos when cloud metadata arrives', () => {
    localStorageService.set('safety_incidents', [{ id: 'incident', localImageDataUrl: 'data:image/jpeg;base64,synthetic' }]);
    subscribeFamilyData('family-test', vi.fn(), vi.fn());
    snapshot('safetyIncidents', [{ id: 'incident', status: 'resolved' }]);
    expect(localStorageService.get('safety_incidents', [])).toEqual([
      { id: 'incident', status: 'resolved', localImageDataUrl: 'data:image/jpeg;base64,synthetic' },
    ]);
  });

  it('ignores stale callbacks after switching family scope and cleans up listeners', () => {
    const changed = vi.fn();
    const stop = subscribeFamilyData('family-test', changed, vi.fn());
    localStorageService.setScope('family-other');
    snapshot('childProfiles', [{ id: 'foreign-child' }]);
    expect(localStorageService.get('child_profiles', [])).toEqual([]);
    expect(changed).not.toHaveBeenCalled();
    stop();
    expect(state.stop).toHaveBeenCalledTimes(4);
  });

  it('does not open cloud subscriptions for synthetic demo families', () => {
    subscribeFamilyData('demo-family-1', vi.fn(), vi.fn());
    expect(state.listeners.size).toBe(0);
  });
});
