const STORAGE_PREFIX = 'kidscare_ai_v1_';
const SCOPED_KEYS = new Set(['child_profiles', 'care_events', 'safety_incidents', 'family_members',
  'audit_events', 'child_routines', 'private_health_journal', 'sync_queue']);

export class LocalStorageService {
  private scope = '';
  setScope(scope: string): void {
    this.scope = scope;
    if (!scope || scope === 'signed-out') return;
    try {
    // Migrate only records belonging to this family. Keep old keys intact for recovery.
    const children = this.get<Array<{ id: string; familyId: string }>>('child_profiles', [], '');
    const ownedIds = new Set(children.filter((child) => child.familyId === scope).map((child) => child.id));
    for (const key of SCOPED_KEYS) {
      if (window.localStorage.getItem(this.storageKey(key)) !== null) continue;
      const legacy = this.get<unknown>(key, null, '');
      if (legacy === null) continue;
      if (key === 'child_routines' && typeof legacy === 'object' && !Array.isArray(legacy)) {
        this.set(key, Object.fromEntries(Object.entries(legacy).filter(([id]) => ownedIds.has(id))));
      } else if (Array.isArray(legacy)) {
        this.set(key, legacy.filter((entry: { familyId?: string; childId?: string; collectionPath?: string }) =>
          entry.familyId === scope || (key === 'private_health_journal' && ownedIds.has(entry.childId || '')) ||
          (key === 'sync_queue' && entry.collectionPath?.startsWith(`families/${scope}/`))));
      }
    }
    } catch (error) { console.warn('Local family storage is unavailable:', error); }
  }
  getScope(): string { return this.scope; }
  private storageKey(key: string, scope = this.scope): string {
    return `${STORAGE_PREFIX}${SCOPED_KEYS.has(key) && scope ? `${encodeURIComponent(scope)}_` : ''}${key}`;
  }

  get<T>(key: string, fallback: T, scope = this.scope): T {
    try {
      const raw = window.localStorage.getItem(this.storageKey(key, scope));
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  set<T>(key: string, value: T, scope = this.scope): void {
    try {
      window.localStorage.setItem(this.storageKey(key, scope), JSON.stringify(value));
    } catch (error) {
      console.error('LocalStorageService.set failed:', error);
    }
  }

  remove(key: string): void {
    try {
      window.localStorage.removeItem(this.storageKey(key));
    } catch {
      // Ignore storage removal errors
    }
  }

  clearCurrentScopeData(scope = this.scope): void {
    const legacyChildren = this.get<Array<{ id: string; familyId: string }>>('child_profiles', [], '');
    const ownedIds = new Set(legacyChildren.filter((child) => child.familyId === scope).map((child) => child.id));
    for (const key of SCOPED_KEYS) {
      // Tombstones prevent legacy records from being re-imported after deletion.
      this.set(key, key === 'child_routines' ? {} : [], scope);
      const legacy = this.get<unknown>(key, null, '');
      if (key === 'child_routines' && legacy && typeof legacy === 'object' && !Array.isArray(legacy)) {
        this.set(key, Object.fromEntries(Object.entries(legacy).filter(([id]) => !ownedIds.has(id))), '');
      } else if (Array.isArray(legacy)) {
        this.set(key, legacy.filter((entry: { familyId?: string; childId?: string; collectionPath?: string }) =>
          entry.familyId !== scope && !(key === 'private_health_journal' && ownedIds.has(entry.childId || '')) &&
          !(key === 'sync_queue' && entry.collectionPath?.startsWith(`families/${scope}/`))), '');
      }
    }
  }

  clearAllKidsCareData(): void {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(STORAGE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => window.localStorage.removeItem(key));
    } catch (error) {
      console.error('LocalStorageService.clearAllKidsCareData failed:', error);
    }
  }
}

export const localStorageService = new LocalStorageService();
