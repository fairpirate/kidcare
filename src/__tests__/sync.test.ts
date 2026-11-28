import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SyncService } from '../services/SyncService';
import { localStorageService } from '../services/LocalStorageService';
import { childProfileService } from '../services/ChildProfileService';
import { DEMO_CHILDREN } from '../data/demoData';

const sdk = vi.hoisted(() => ({ write: vi.fn() }));
vi.mock('../config/firebase', () => ({ getFirebaseDb: () => ({}) }));
vi.mock('firebase/firestore', () => ({ doc: (_db: unknown, path: string, id: string) => `${path}/${id}`, setDoc: sdk.write, serverTimestamp: () => 'server-time' }));
let service: SyncService;
beforeEach(() => {
  window.localStorage.clear();
  localStorageService.setScope('family-test');
  sdk.write.mockReset().mockResolvedValue(undefined);
  service = new SyncService();
});

describe('Offline and family isolation', () => {
  it('keeps writes added during a flush and updates the local synced flag', async () => {
    service.enqueue('families/family-test/careEvents', 'first', { title: 'First', isPrivate: false });
    localStorageService.set('care_events', [{ id: 'first', syncedToCloud: false }]);
    sdk.write.mockImplementationOnce(async () => {
      service.enqueue('families/family-test/careEvents', 'second', { title: 'Second' });
    });
    await service.flush('family-test');
    expect(service.getQueue().map((item) => item.docId)).toEqual(['second']);
    expect(localStorageService.get('care_events', [])).toEqual([{ id: 'first', syncedToCloud: true }]);
  });

  it('does not drop a newer revision of the item being sent', async () => {
    service.enqueue('families/family-test/careEvents', 'first', { title: 'Old' });
    sdk.write.mockImplementationOnce(async () => {
      service.enqueue('families/family-test/careEvents', 'first', { title: 'Edited' });
    });
    await service.flush('family-test');
    expect(service.getQueue()[0].payload.title).toBe('Edited');
  });

  it('never queues private notes or demo records', () => {
    service.enqueue('families/family-test/careEvents', 'private', { isPrivate: true });
    service.enqueue('families/demo-family-1/careEvents', 'demo', {});
    expect(service.getQueue()).toEqual([]);
  });

  it('does not overwrite another family queue if the account changes during a write', async () => {
    service.enqueue('families/family-test/careEvents', 'first', {});
    sdk.write.mockImplementationOnce(async () => {
      localStorageService.setScope('family-other');
      service.enqueue('families/family-other/careEvents', 'other', {});
    });
    await service.flush('family-test');
    expect(service.getQueue().map((item) => item.docId)).toEqual(['other']);
    localStorageService.setScope('family-test');
    expect(service.getQueue()).toEqual([]);
  });

  it('keeps failed writes queued for retry', async () => {
    sdk.write.mockRejectedValue(new Error('Offline'));
    service.enqueue('families/family-test/careEvents', 'first', {});
    expect(await service.flush('family-test')).toEqual({ synced: 0, remaining: 1 });
    expect(service.getQueue()[0].attempts).toBe(1);
  });

  it('isolates demo data and migrates only this family’s legacy records', () => {
    localStorageService.setScope('');
    localStorageService.set('child_profiles', [DEMO_CHILDREN[0], { ...DEMO_CHILDREN[0], id: 'real-child', familyId: 'family-test' }]);
    localStorageService.setScope('family-test');
    expect(childProfileService.getChildren().map((child) => child.id)).toEqual(['real-child']);
    localStorageService.setScope('demo-family-1');
    expect(childProfileService.getChildren().map((child) => child.id)).toEqual([DEMO_CHILDREN[0].id]);
    localStorageService.clearCurrentScopeData();
    localStorageService.setScope('family-test');
    expect(childProfileService.getChildren()).toHaveLength(1);
  });
});
