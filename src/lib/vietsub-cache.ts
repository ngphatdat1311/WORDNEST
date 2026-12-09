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

function openVietsubDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      resolve(db);
    };
    const timer = setTimeout(() => finish(null), 1500);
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
        finish(req.result);
      };
      req.onerror = () => {
        clearTimeout(timer);
        finish(null);
      };
      req.onblocked = () => {
        clearTimeout(timer);
        finish(null);
      };
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

export async function loadLessonVietsubCache(
  lessonId: string
): Promise<Record<string, VietsubEntry>> {
  const db = await openVietsubDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(lessonId);
      req.onsuccess = () => {
        const rec = req.result as StoredLessonVietsub | undefined;
        resolve(rec?.entries && typeof rec.entries === 'object' ? rec.entries : {});
      };
      req.onerror = () => resolve({});
      tx.onabort = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function saveLessonVietsubCache(
  lessonId: string,
  entries: Record<string, VietsubEntry>
): Promise<void> {
  const db = await openVietsubDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredLessonVietsub = {
        lessonId,
        updatedAt: Date.now(),
        entries,
      };
      store.put(record);

      // Keep cache bounded by evicting oldest lessons if > MAX_CACHED_LESSONS
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = (getAllReq.result || []) as StoredLessonVietsub[];
        if (all.length > MAX_CACHED_LESSONS) {
          all.sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
          const excess = all.length - MAX_CACHED_LESSONS;
          for (let i = 0; i < excess; i++) {
            if (all[i].lessonId !== lessonId) {
              store.delete(all[i].lessonId);
            }
          }
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}
