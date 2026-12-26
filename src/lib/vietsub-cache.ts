import type { VietsubSource } from '@/types/wordnest';

export interface VietsubEntry {
  vi: string;
  source: VietsubSource;
  textSig: string;
}

interface StoredLessonVietsub {
  lessonId: string;
  updatedAt: number;
  entries: Record<string, VietsubEntry>;
}

const DB_NAME = 'wordnest-vietsub-cache';
const STORE_NAME = 'lessons';
const MAX_CACHED_LESSONS = 40;

let vietsubDbPromise: Promise<IDBDatabase | null> | null = null;
let idbUnavailable = false;
const memoryVietsubCache = new Map<string, StoredLessonVietsub>();

export function isVietsubIdbUnavailable(): boolean {
  return idbUnavailable;
}

/**
 * Resets internal IndexedDB availability flags & in-memory fallback cache (for unit tests).
 */
export function resetVietsubCacheStateForTest(): void {
  vietsubDbPromise = null;
  idbUnavailable = false;
  memoryVietsubCache.clear();
}

function readFromMemoryCache(lessonId: string): Record<string, VietsubEntry> {
  const rec = memoryVietsubCache.get(lessonId);
  if (!rec || !rec.entries || typeof rec.entries !== 'object') return {};
  return { ...rec.entries };
}

function writeToMemoryCache(lessonId: string, entries: Record<string, VietsubEntry>): void {
  memoryVietsubCache.set(lessonId, {
    lessonId,
    updatedAt: Date.now(),
    entries: { ...entries },
  });
  if (memoryVietsubCache.size > MAX_CACHED_LESSONS) {
    const oldest = Array.from(memoryVietsubCache.values()).sort(
      (a, b) => (a.updatedAt || 0) - (b.updatedAt || 0)
    );
    const excess = oldest.length - MAX_CACHED_LESSONS;
    for (let i = 0; i < excess; i++) {
      if (oldest[i].lessonId !== lessonId) {
        memoryVietsubCache.delete(oldest[i].lessonId);
      }
    }
  }
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: unknown; message?: unknown; code?: unknown };
  const name = typeof e.name === 'string' ? e.name : '';
  const message = typeof e.message === 'string' ? e.message : '';
  const code = typeof e.code === 'number' ? e.code : -1;
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    code === 22 ||
    code === 1014 ||
    /quota/i.test(message)
  );
}

/**
 * Lightweight signature for a segment's English text so edited transcripts auto-invalidate stale translations.
 */
export function segmentTextSignature(text: string): string {
  const norm = text.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < norm.length; i++) {
    hash ^= norm.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${norm.length}:${(hash >>> 0).toString(36)}`;
}

/**
 * Opens and caches a single shared IDBDatabase handle with onclose/onversionchange
 * cleanup so repeated Vietsub reads/writes never leak IndexedDB connections.
 * When IndexedDB is blocked/unavailable (e.g. incognito/SecurityError/timeout),
 * permanently sets `idbUnavailable = true` to avoid retrying on every call.
 */
function openVietsubDb(): Promise<IDBDatabase | null> {
  if (idbUnavailable) return Promise.resolve(null);
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  if (vietsubDbPromise) return vietsubDbPromise;

  let thisPromise: Promise<IDBDatabase | null> | null = null;
  let openedSynchronouslyFailed = false;

  thisPromise = new Promise<IDBDatabase | null>((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null, markUnavailable = false) => {
      if (settled) {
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
      if (!db) {
        if (markUnavailable) idbUnavailable = true;
        openedSynchronouslyFailed = true;
        if (thisPromise && vietsubDbPromise === thisPromise) {
          vietsubDbPromise = null;
        }
      }
      resolve(db);
    };
    const timer = setTimeout(() => finish(null, true), 1500);
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'lessonId' });
        }
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        const db = req.result;
        if (settled) {
          try {
            db.close();
          } catch {
            // Ignore
          }
          return;
        }
        db.onclose = () => {
          if (thisPromise && vietsubDbPromise === thisPromise) vietsubDbPromise = null;
        };
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // Ignore
          }
          if (thisPromise && vietsubDbPromise === thisPromise) vietsubDbPromise = null;
        };
        finish(db);
      };
      req.onerror = () => {
        clearTimeout(timer);
        finish(null, true);
      };
      req.onblocked = () => {
        clearTimeout(timer);
        finish(null, true);
      };
    } catch {
      clearTimeout(timer);
      finish(null, true);
    }
  });

  if (!openedSynchronouslyFailed && !idbUnavailable) {
    vietsubDbPromise = thisPromise;
  }
  return thisPromise;
}

export async function loadLessonVietsubCache(
  lessonId: string
): Promise<Record<string, VietsubEntry>> {
  const db = await openVietsubDb();
  if (!db) return readFromMemoryCache(lessonId);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(lessonId);
      req.onsuccess = () => {
        const rec = req.result as StoredLessonVietsub | undefined;
        if (rec?.entries && typeof rec.entries === 'object') {
          writeToMemoryCache(lessonId, rec.entries);
          resolve(rec.entries);
        } else {
          resolve(readFromMemoryCache(lessonId));
        }
      };
      req.onerror = () => resolve(readFromMemoryCache(lessonId));
      tx.onabort = () => resolve(readFromMemoryCache(lessonId));
    } catch {
      vietsubDbPromise = null;
      resolve(readFromMemoryCache(lessonId));
    }
  });
}

type IdbWriteOutcome = 'ok' | 'quota' | 'error';

function putVietsubRecord(db: IDBDatabase, record: StoredLessonVietsub): Promise<IdbWriteOutcome> {
  return new Promise((resolve) => {
    let settled = false;
    let sawQuotaError = false;
    const done = (outcome: IdbWriteOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const putReq = store.put(record);
      putReq.onerror = () => {
        if (isQuotaExceededError(putReq.error)) {
          sawQuotaError = true;
        }
      };

      // Keep cache bounded by evicting oldest lessons if > MAX_CACHED_LESSONS
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = (getAllReq.result || []) as StoredLessonVietsub[];
        if (all.length > MAX_CACHED_LESSONS) {
          all.sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
          const excess = all.length - MAX_CACHED_LESSONS;
          for (let i = 0; i < excess; i++) {
            if (all[i].lessonId !== record.lessonId) {
              store.delete(all[i].lessonId);
            }
          }
        }
      };

      tx.oncomplete = () => done('ok');
      tx.onerror = () => {
        if (sawQuotaError || isQuotaExceededError(tx.error) || isQuotaExceededError(putReq.error)) {
          done('quota');
        } else {
          done('error');
        }
      };
      tx.onabort = () => {
        if (sawQuotaError || isQuotaExceededError(tx.error) || isQuotaExceededError(putReq.error)) {
          done('quota');
        } else {
          done('error');
        }
      };
    } catch (err) {
      if (isQuotaExceededError(err)) {
        done('quota');
      } else {
        vietsubDbPromise = null;
        done('error');
      }
    }
  });
}

function evictOldestHalfFromIdb(db: IDBDatabase, preserveLessonId: string): Promise<number> {
  return new Promise((resolve) => {
    let evicted = 0;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = ((getAllReq.result || []) as StoredLessonVietsub[]).sort(
          (a, b) => (a.updatedAt || 0) - (b.updatedAt || 0)
        );
        if (all.length === 0) return;
        const targetCount = Math.max(1, Math.ceil(all.length * 0.5));
        const others = all.filter((item) => item.lessonId !== preserveLessonId);
        const candidates = others.length > 0 ? others : all;
        const deleteCount = Math.min(candidates.length, targetCount);
        for (let i = 0; i < deleteCount; i++) {
          store.delete(candidates[i].lessonId);
          evicted += 1;
        }
      };
      tx.oncomplete = () => resolve(evicted);
      tx.onerror = () => resolve(evicted);
      tx.onabort = () => resolve(evicted);
    } catch {
      resolve(evicted);
    }
  });
}

export async function saveLessonVietsubCache(
  lessonId: string,
  entries: Record<string, VietsubEntry>
): Promise<void> {
  // Always mirror in memory so incognito / full-disk environments remain functional
  writeToMemoryCache(lessonId, entries);

  const db = await openVietsubDb();
  if (!db) return;

  const record: StoredLessonVietsub = {
    lessonId,
    updatedAt: Date.now(),
    entries,
  };

  const firstAttempt = await putVietsubRecord(db, record);
  if (firstAttempt !== 'quota') return;

  // QuotaExceededError: evict oldest 50% of cached lessons (LRU by updatedAt) and retry once
  await evictOldestHalfFromIdb(db, lessonId);
  await putVietsubRecord(db, record);
}
