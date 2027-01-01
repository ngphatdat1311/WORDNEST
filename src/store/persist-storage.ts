import {
  createJSONStorage,
  type PersistStorage,
  type StateStorage,
  type StorageValue,
} from 'zustand/middleware';

function shallowEqualPlainObject(
  a: Record<string, unknown>,
  b: Record<string, unknown>
): boolean {
  if (a === b) return true;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i++) {
    const k = aKeys[i];
    if (!Object.is(a[k], b[k])) return false;
  }
  return true;
}

function isPersistedSnapshotUnchanged(
  prev: StorageValue<Record<string, unknown>> | undefined,
  next: StorageValue<Record<string, unknown>>
): boolean {
  if (!prev || prev.version !== next.version) return false;
  const a = prev.state;
  const b = next.state;
  if (a === b) return true;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i++) {
    const k = aKeys[i];
    const av = a[k];
    const bv = b[k];
    if (Object.is(av, bv)) continue;
    // `cloudSync` is recreated by `stripCloudSyncSecrets` on every partialize call; compare flat fields.
    if (
      k === 'cloudSync' &&
      av &&
      bv &&
      typeof av === 'object' &&
      typeof bv === 'object' &&
      !Array.isArray(av) &&
      !Array.isArray(bv) &&
      shallowEqualPlainObject(av as Record<string, unknown>, bv as Record<string, unknown>)
    ) {
      continue;
    }
    return false;
  }
  return true;
}

/**
 * Wraps Zustand's JSON storage so transient UI mutations (`activeTab`, `toast`,
 * `examStudioActive`, `activeDictationLessonId`, `activePlanTier`) never trigger
 * synchronous `JSON.stringify` of the entire learner state or redundant IndexedDB writes.
 */
export function createDeduplicatedPersistStorage(
  getStorage: () => StateStorage
): PersistStorage<Record<string, unknown>> | undefined {
  const base = createJSONStorage<Record<string, unknown>>(getStorage);
  if (!base) return undefined;
  const lastWritten = new Map<string, StorageValue<Record<string, unknown>>>();

  return {
    getItem: async (name) => {
      lastWritten.delete(name);
      const val = await base.getItem(name);
      if (val && typeof val === 'object') {
        lastWritten.set(name, val);
      }
      return val;
    },
    setItem: (name, value) => {
      const prev = lastWritten.get(name);
      if (isPersistedSnapshotUnchanged(prev, value)) {
        return;
      }
      lastWritten.set(name, value);
      return base.setItem(name, value);
    },
    removeItem: (name) => {
      lastWritten.delete(name);
      return base.removeItem(name);
    },
  };
}
