import type { StateStorage } from 'zustand/middleware';
import type { WordNestDesktopStorageBridge } from '../types/window.d.ts';

const pendingDesktopWrites = new Map<string, string>();
const desktopWriteChain = new Map<string, Promise<void>>();
let unloadHookRegistered = false;

/**
 * Synchronously discards any queued in-flight Desktop or IndexedDB writes so
 * logout / account switch (Phase 0) cannot flush stale User A snapshots.
 */
export function clearPendingDesktopWrites(): void {
  pendingDesktopWrites.clear();
  pendingIdbWrites.clear();
  lastPersistedRawByKey.clear();
  for (const timer of pendingIdbTimers.values()) {
    clearTimeout(timer);
  }
  pendingIdbTimers.clear();
}

function registerDesktopUnloadFlush(): void {
  if (unloadHookRegistered || typeof window === 'undefined') return;
  unloadHookRegistered = true;

  const flushSync = () => {
    if (pendingDesktopWrites.size === 0) return;
    const desktopStorage = getDesktopStorage();
    if (!desktopStorage?.setItemSync) return;
    for (const [k, v] of Array.from(pendingDesktopWrites.entries())) {
      try {
        const ok = desktopStorage.setItemSync(k, v);
        if (ok && pendingDesktopWrites.get(k) === v) {
          pendingDesktopWrites.delete(k);
        }
      } catch {
        // Keep in pendingDesktopWrites so pagehide can retry if beforeunload failed
      }
    }
  };

  window.addEventListener('beforeunload', flushSync);
  window.addEventListener('pagehide', flushSync);
}

const IDB_NAME = 'wordnest-idb';
const IDB_VERSION = 2;
const IDB_STORE = 'kv';
const IDB_AUDIO_STORE = 'audio_blobs';
const THEME_MIRROR_KEY = 'wordnest-theme';
const LS_FALLBACK_TS_SUFFIX = '__fallback_ts';
const STATE_SYNC_CHANNEL_NAME = 'wordnest-state-sync';
const TAB_ID = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

let idbPromise: Promise<IDBDatabase | null> | null = null;
let idbBlockedDuringHydration = false;
let stateSyncChannel: BroadcastChannel | null = null;
const crossTabListeners = new Set<(key: string) => void>();
export type CrossTabAuthEvent = { event: 'logout' | 'login'; userId: string | null };
const crossTabAuthListeners = new Set<(ev: CrossTabAuthEvent) => void>();

function ensureStateSyncChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!stateSyncChannel) {
    try {
      stateSyncChannel = new BroadcastChannel(STATE_SYNC_CHANNEL_NAME);
      stateSyncChannel.onmessage = (ev) => {
        const msg = ev?.data as
          | { type?: string; key?: string; tabId?: string; event?: 'logout' | 'login'; userId?: string | null }
          | undefined;
        if (!msg || msg.tabId === TAB_ID) return;
        if (msg.type === 'state-updated' && typeof msg.key === 'string') {
          for (const listener of crossTabListeners) {
            try {
              listener(msg.key);
            } catch {
              // Ignore listener errors
            }
          }
        } else if (
          msg.type === 'auth-session-changed' &&
          (msg.event === 'logout' || msg.event === 'login')
        ) {
          for (const listener of crossTabAuthListeners) {
            try {
              listener({ event: msg.event, userId: msg.userId ?? null });
            } catch {
              // Ignore listener errors
            }
          }
        }
      };
    } catch {
      stateSyncChannel = null;
    }
  }
  return stateSyncChannel;
}

export function subscribeCrossTabStorageSync(listener: (key: string) => void): () => void {
  ensureStateSyncChannel();
  crossTabListeners.add(listener);
  return () => {
    crossTabListeners.delete(listener);
  };
}

export function subscribeCrossTabAuthSync(listener: (ev: CrossTabAuthEvent) => void): () => void {
  ensureStateSyncChannel();
  crossTabAuthListeners.add(listener);
  return () => {
    crossTabAuthListeners.delete(listener);
  };
}

export function broadcastAuthSessionChanged(event: 'logout' | 'login', userId: string | null): void {
  try {
    ensureStateSyncChannel()?.postMessage({
      type: 'auth-session-changed',
      event,
      userId,
      tabId: TAB_ID,
      ts: Date.now(),
    });
  } catch {
    // Ignore broadcast errors
  }
}

function broadcastStateUpdated(key: string): void {
  try {
    ensureStateSyncChannel()?.postMessage({
      type: 'state-updated',
      key,
      tabId: TAB_ID,
      ts: Date.now(),
    });
  } catch {
    // Ignore broadcast errors
  }
}

function validateOrQuarantineJson(
  raw: string | null,
  storageKey: string,
  source: 'idb' | 'localStorage' | 'desktop'
): string | null {
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Root state is not a JSON object');
    }
    const maybeState = (parsed as { state?: unknown }).state;
    if (
      maybeState !== undefined &&
      (!maybeState || typeof maybeState !== 'object' || Array.isArray(maybeState))
    ) {
      throw new Error('Persisted state field is not a JSON object');
    }
    return raw;
  } catch (err) {
    console.error(`[WordNest Storage] Corrupted JSON in ${source} (${storageKey}), quarantining:`, err);
    try {
      window.localStorage.setItem(`${storageKey}.corrupt`, raw.slice(0, 64_000));
    } catch {
      // Best-effort quarantine
    }
    if (source === 'localStorage') {
      try {
        window.localStorage.removeItem(storageKey);
        window.localStorage.removeItem(`${storageKey}${LS_FALLBACK_TS_SUFFIX}`);
      } catch {
        // Ignore cleanup errors
      }
    } else if (source === 'idb') {
      void idbRemove(storageKey);
    }
    return null;
  }
}

function openWordNestIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (idbPromise) return idbPromise;

  const thisPromise = new Promise<IDBDatabase | null>((resolve) => {
    let settled = false;
    let blockedTimer: ReturnType<typeof setTimeout> | null = null;
    let hardTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = (db: IDBDatabase | null) => {
      if (blockedTimer) {
        clearTimeout(blockedTimer);
        blockedTimer = null;
      }
      if (hardTimer) {
        clearTimeout(hardTimer);
        hardTimer = null;
      }
      if (settled) {
        // Close late connection so an abandoned blocked request never leaks a handle
        if (db) {
          try {
            db.close();
          } catch {
            // Ignore
          }
        }
        return;
      }
      settled = true;
      if (!db && idbPromise === thisPromise) idbPromise = null;
      resolve(db);
    };

    // Overall safety timeout so hydration never hangs indefinitely if IDB open stalls
    hardTimer = setTimeout(() => {
      idbBlockedDuringHydration = true;
      finish(null);
    }, 4000);

    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
        if (!db.objectStoreNames.contains(IDB_AUDIO_STORE)) {
          db.createObjectStore(IDB_AUDIO_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        if (settled) {
          try {
            db.close();
          } catch {
            // Ignore
          }
          return;
        }
        // Reset cached handle only if it still refers to this promise
        db.onclose = () => {
          if (idbPromise === thisPromise) idbPromise = null;
        };
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // Ignore
          }
          if (idbPromise === thisPromise) idbPromise = null;
        };
        finish(db);
      };
      req.onerror = () => finish(null);
      req.onblocked = () => {
        // Give other tabs a brief grace period to close via onversionchange before falling back
        if (!blockedTimer) {
          blockedTimer = setTimeout(() => {
            idbBlockedDuringHydration = true;
            finish(null);
          }, 1500);
        }
      };
    } catch {
      finish(null);
    }
  });

  idbPromise = thisPromise;
  return thisPromise;
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openWordNestIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      idbPromise = null;
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: string): Promise<boolean> {
  const db = await openWordNestIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      idbPromise = null;
      resolve(false);
    }
  });
}

async function idbRemove(key: string): Promise<boolean> {
  const db = await openWordNestIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      idbPromise = null;
      resolve(false);
    }
  });
}

/**
 * Durable local Blob storage for user-uploaded MP3/audio files so they survive
 * tab switches and page reloads without keeping ephemeral blob: URLs in Zustand JSON.
 */
export async function saveLocalAudioBlob(lessonId: string, blob: Blob): Promise<boolean> {
  const db = await openWordNestIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_AUDIO_STORE, 'readwrite');
      tx.objectStore(IDB_AUDIO_STORE).put(blob, lessonId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      idbPromise = null;
      resolve(false);
    }
  });
}

export async function getLocalAudioBlob(lessonId: string): Promise<Blob | null> {
  const db = await openWordNestIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_AUDIO_STORE, 'readonly');
      const req = tx.objectStore(IDB_AUDIO_STORE).get(lessonId);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      idbPromise = null;
      resolve(null);
    }
  });
}

export async function deleteLocalAudioBlob(lessonId: string): Promise<boolean> {
  const db = await openWordNestIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_AUDIO_STORE, 'readwrite');
      tx.objectStore(IDB_AUDIO_STORE).delete(lessonId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      idbPromise = null;
      resolve(false);
    }
  });
}

const idbWriteChain = new Map<string, Promise<void>>();
const pendingIdbWrites = new Map<string, string>();
const pendingIdbTimers = new Map<string, ReturnType<typeof setTimeout>>();
const lastPersistedRawByKey = new Map<string, string>();
const IDB_WRITE_DEBOUNCE_MS = 200;
let idbUnloadHookRegistered = false;

function flushIdbKeyNow(name: string): Promise<void> {
  const timer = pendingIdbTimers.get(name);
  if (timer) {
    clearTimeout(timer);
    pendingIdbTimers.delete(name);
  }
  const value = pendingIdbWrites.get(name);
  if (value === undefined) return Promise.resolve();

  const prevIdb = idbWriteChain.get(name) || Promise.resolve();
  const nextIdb = prevIdb
    .catch(() => {})
    .then(async () => {
      if (pendingIdbWrites.get(name) !== value) return;
      // Data-loss guard (3.3): Never write default/unhydrated state into IndexedDB if IDB was
      // blocked during initial hydration, otherwise closing the old tab would wipe real data!
      const savedIdb = idbBlockedDuringHydration ? false : await idbSet(name, value);
      if (savedIdb) {
        if (pendingIdbWrites.get(name) === value) {
          pendingIdbWrites.delete(name);
        }
        lastPersistedRawByKey.set(name, value);
        try {
          window.localStorage.removeItem(name);
          window.localStorage.removeItem(`${name}${LS_FALLBACK_TS_SUFFIX}`);
        } catch {
          // Ignore
        }
        broadcastStateUpdated(name);
        return;
      }

      // 3. Fallback to localStorage if IndexedDB is unavailable.
      // IMPORTANT: Never stamp LS_FALLBACK_TS_SUFFIX if IDB was blocked during v1->v2 hydration,
      // otherwise default empty state would overwrite the real IDB data once the old tab closes!
      try {
        window.localStorage.setItem(name, value);
        lastPersistedRawByKey.set(name, value);
        if (!idbBlockedDuringHydration) {
          window.localStorage.setItem(`${name}${LS_FALLBACK_TS_SUFFIX}`, String(Date.now()));
          broadcastStateUpdated(name);
        }
      } catch (err) {
        console.error('[WordNest Storage] Failed to persist state (quota exceeded?):', err);
        if (typeof window.dispatchEvent === 'function') {
          window.dispatchEvent(new CustomEvent('wordnest:storage-quota-error'));
        }
      }
    });
  idbWriteChain.set(name, nextIdb);
  return nextIdb;
}

function registerIdbUnloadFlush(): void {
  if (idbUnloadHookRegistered || typeof window === 'undefined') return;
  idbUnloadHookRegistered = true;

  const flushAllPending = () => {
    for (const key of Array.from(pendingIdbWrites.keys())) {
      void flushIdbKeyNow(key);
    }
  };
  window.addEventListener('beforeunload', flushAllPending);
  window.addEventListener('pagehide', flushAllPending);
}

function mirrorThemeToLocalStorage(rawJson: string): void {
  try {
    // Scope to the opening state prefix (theme is the first key in partialize)
    // so vocabulary examples or transcripts containing "theme":"dark" can never corrupt it.
    const prefixMatch = rawJson.slice(0, 120).match(/"state"\s*:\s*\{\s*"theme"\s*:\s*"(dark|light)"/);
    if (prefixMatch?.[1]) {
      window.localStorage.setItem(THEME_MIRROR_KEY, prefixMatch[1]);
      return;
    }
    const parsed = JSON.parse(rawJson) as { state?: { theme?: unknown } };
    const t = parsed?.state?.theme;
    if (t === 'dark' || t === 'light') {
      window.localStorage.setItem(THEME_MIRROR_KEY, t);
    }
  } catch {
    // Ignore storage errors
  }
}

function getDesktopStorage(): WordNestDesktopStorageBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.wordnestDesktop?.storage;
}

/**
 * Multi-tier persistent storage adapter:
 * 1) Electron Desktop: serialized atomic JSON file in app.getPath('userData') + backups
 * 2) Web / Mobile PWA: IndexedDB (hundreds of MB quota, no 5MB localStorage wall!)
 * 3) Fallback: safe localStorage with anti-split-brain recovery & QuotaExceededError event
 */
export const wordNestStateStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (typeof window === 'undefined') return null;

    // 1. Electron durable disk storage
    const desktopStorage = getDesktopStorage();
    if (desktopStorage) {
      try {
        const diskVal = validateOrQuarantineJson(desktopStorage.getItemSync(name), name, 'desktop');
        if (diskVal !== null) return diskVal;
      } catch {
        // Fallback below
      }
      // W2A-S2: When per-user Desktop account partitioning is active, NEVER auto-migrate
      // unpartitioned browser localStorage into a signed-in user's Desktop partition.
      if (window.wordnestDesktop?.account) {
        return null;
      }
      try {
        const legacyVal = validateOrQuarantineJson(
          window.localStorage.getItem(name),
          name,
          'localStorage'
        );
        if (legacyVal !== null) {
          void desktopStorage.setItem(name, legacyVal);
          return legacyVal;
        }
      } catch {
        // Ignore
      }
      return null;
    }

    // 2. Web / PWA IndexedDB — reconcile if a newer fallback write exists in localStorage
    let lsFallbackVal: string | null = null;
    let hasNewerLsFallback = false;
    try {
      if (window.localStorage.getItem(`${name}${LS_FALLBACK_TS_SUFFIX}`)) {
        lsFallbackVal = validateOrQuarantineJson(
          window.localStorage.getItem(name),
          name,
          'localStorage'
        );
        hasNewerLsFallback = lsFallbackVal !== null;
      }
    } catch {
      // Ignore
    }

    if (hasNewerLsFallback && lsFallbackVal !== null) {
      const migrated = await idbSet(name, lsFallbackVal);
      if (migrated) {
        try {
          window.localStorage.removeItem(name);
          window.localStorage.removeItem(`${name}${LS_FALLBACK_TS_SUFFIX}`);
        } catch {
          // Ignore
        }
      }
      mirrorThemeToLocalStorage(lsFallbackVal);
      return lsFallbackVal;
    }

    const idbVal = validateOrQuarantineJson(await idbGet(name), name, 'idb');
    if (idbVal !== null) {
      idbBlockedDuringHydration = false;
      return idbVal;
    }

    // Seamless one-time migration from legacy localStorage -> IndexedDB
    try {
      const legacyVal = validateOrQuarantineJson(
        window.localStorage.getItem(name),
        name,
        'localStorage'
      );
      if (legacyVal !== null) {
        const ok = idbBlockedDuringHydration ? false : await idbSet(name, legacyVal);
        if (ok) {
          window.localStorage.removeItem(name);
        }
        mirrorThemeToLocalStorage(legacyVal);
        return legacyVal;
      }
    } catch {
      // Ignore storage read errors
    }

    return null;
  },

  setItem: async (name: string, value: string): Promise<void> => {
    if (typeof window === 'undefined') return;

    // Fast path: skip redundant writes when the serialized snapshot is byte-identical
    if (
      lastPersistedRawByKey.get(name) === value &&
      !pendingDesktopWrites.has(name) &&
      !pendingIdbWrites.has(name)
    ) {
      return;
    }

    mirrorThemeToLocalStorage(value);

    // 1. Electron durable disk storage (strictly serialized per key so older writes never overwrite newer)
    const desktopStorage = getDesktopStorage();
    if (desktopStorage) {
      registerDesktopUnloadFlush();
      pendingDesktopWrites.set(name, value);
      const prev = desktopWriteChain.get(name) || Promise.resolve();
      const next = prev
        .catch(() => {})
        .then(async () => {
          // Skip superseded snapshot if a newer value is already queued
          if (pendingDesktopWrites.get(name) !== value) return;
          const ok = await desktopStorage.setItem(name, value);
          if (ok) {
            lastPersistedRawByKey.set(name, value);
            if (pendingDesktopWrites.get(name) === value) {
              pendingDesktopWrites.delete(name);
            }
          } else if (typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent('wordnest:storage-quota-error'));
          }
        })
        .catch(() => {
          // Retain in pendingDesktopWrites so beforeunload/pagehide can retry
        });
      desktopWriteChain.set(name, next);
      await next;
      return;
    }

    // 2. Web / PWA IndexedDB (coalesced with 200ms debounce + unload flush so rapid UI mutations
    //    never saturate IndexedDB transactions or stall the main thread)
    registerIdbUnloadFlush();
    pendingIdbWrites.set(name, value);
    const existingTimer = pendingIdbTimers.get(name);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }
    const timer = setTimeout(() => {
      pendingIdbTimers.delete(name);
      void flushIdbKeyNow(name);
    }, IDB_WRITE_DEBOUNCE_MS);
    pendingIdbTimers.set(name, timer);
  },

  removeItem: async (name: string): Promise<void> => {
    if (typeof window === 'undefined') return;

    pendingDesktopWrites.delete(name);
    pendingIdbWrites.delete(name);
    lastPersistedRawByKey.delete(name);
    const existingTimer = pendingIdbTimers.get(name);
    if (existingTimer) {
      clearTimeout(existingTimer);
      pendingIdbTimers.delete(name);
    }
    const desktopStorage = getDesktopStorage();
    if (desktopStorage) {
      await desktopStorage.removeItem(name);
    }

    await idbRemove(name);

    try {
      window.localStorage.removeItem(name);
      window.localStorage.removeItem(`${name}${LS_FALLBACK_TS_SUFFIX}`);
    } catch {
      // Ignore cleanup errors
    }
  },
};

export interface ClearWordNestStoresOptions {
  /**
   * F3 Data-Preserving Logout / Account Switch:
   * When true on Desktop, preserves the user's partitioned disk storage (`users/<uidHash>/storage/`)
   * while unconditionally clearing browser localStorage, IndexedDB, and pending write buffers.
   */
  preserveDesktopPartition?: boolean;
}

/**
 * Purges all persisted learning state and local audio blobs from IndexedDB (`wordnest-idb`),
 * Desktop disk bridge (unless `preserveDesktopPartition` is true), and localStorage fallback keys
 * (MR-04 cross-account isolation & F3 data-preserving logout).
 */
export async function clearAllWordNestIndexedDbStores(
  primaryStorageKey = 'wordnest-v2-storage',
  opts?: ClearWordNestStoresOptions
): Promise<void> {
  clearPendingDesktopWrites();

  if (typeof window === 'undefined') return;

  const desktopStorage = getDesktopStorage();
  if (desktopStorage && !opts?.preserveDesktopPartition) {
    try {
      await desktopStorage.removeItem(primaryStorageKey);
    } catch {
      // Best-effort cleanup
    }
  }

  try {
    window.localStorage.removeItem(primaryStorageKey);
    window.localStorage.removeItem(`${primaryStorageKey}${LS_FALLBACK_TS_SUFFIX}`);
    window.localStorage.removeItem(`${primaryStorageKey}.corrupt`);
  } catch {
    // Ignore storage cleanup errors
  }

  const db = await openWordNestIdb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const storeNames = [IDB_STORE, IDB_AUDIO_STORE].filter((name) =>
        db.objectStoreNames.contains(name)
      );
      if (storeNames.length === 0) {
        resolve();
        return;
      }
      const tx = db.transaction(storeNames, 'readwrite');
      for (const storeName of storeNames) {
        tx.objectStore(storeName).clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      idbPromise = null;
      resolve();
    }
  });
}
