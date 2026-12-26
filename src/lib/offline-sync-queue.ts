import type { WordNestBackupV1 } from '../types/wordnest.ts';
import { mergeWordNestBackups } from './sync-merge.ts';

export const OFFLINE_SYNC_META_STORAGE_KEY = 'wn_offline_sync_meta_v1';

export type OfflineSyncVisualState =
  | 'idle'
  | 'offline_queued'
  | 'syncing'
  | 'synced_recently'
  | 'error';

export interface OfflineSyncMeta {
  pendingMutations: number;
  lastModifiedAt: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

const DEFAULT_META: OfflineSyncMeta = {
  pendingMutations: 0,
  lastModifiedAt: null,
  lastSyncedAt: null,
  lastError: null,
};

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readOfflineSyncMeta(storage: StorageLike | null = getDefaultStorage()): OfflineSyncMeta {
  if (!storage) return { ...DEFAULT_META };
  try {
    const raw = storage.getItem(OFFLINE_SYNC_META_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_META };
    const parsed = JSON.parse(raw) as Partial<OfflineSyncMeta>;
    return {
      pendingMutations:
        typeof parsed.pendingMutations === 'number' && Number.isFinite(parsed.pendingMutations)
          ? Math.max(0, Math.floor(parsed.pendingMutations))
          : 0,
      lastModifiedAt: typeof parsed.lastModifiedAt === 'string' ? parsed.lastModifiedAt : null,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
    };
  } catch {
    return { ...DEFAULT_META };
  }
}

export function writeOfflineSyncMeta(
  meta: OfflineSyncMeta,
  storage: StorageLike | null = getDefaultStorage()
): OfflineSyncMeta {
  if (!storage) return meta;
  try {
    storage.setItem(OFFLINE_SYNC_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota or private-mode errors
  }
  return meta;
}

export function markLocalMutationPending(
  storage: StorageLike | null = getDefaultStorage(),
  nowIso: string = new Date().toISOString()
): OfflineSyncMeta {
  const prev = readOfflineSyncMeta(storage);
  const next: OfflineSyncMeta = {
    ...prev,
    pendingMutations: prev.pendingMutations + 1,
    lastModifiedAt: nowIso,
  };
  return writeOfflineSyncMeta(next, storage);
}

export function markSyncSucceeded(
  syncedAt: string = new Date().toISOString(),
  storage: StorageLike | null = getDefaultStorage()
): OfflineSyncMeta {
  const prev = readOfflineSyncMeta(storage);
  const next: OfflineSyncMeta = {
    pendingMutations: 0,
    lastModifiedAt: prev.lastModifiedAt,
    lastSyncedAt: syncedAt,
    lastError: null,
  };
  return writeOfflineSyncMeta(next, storage);
}

export function markSyncFailed(
  errorMessage: string,
  storage: StorageLike | null = getDefaultStorage()
): OfflineSyncMeta {
  const prev = readOfflineSyncMeta(storage);
  const next: OfflineSyncMeta = {
    ...prev,
    pendingMutations: Math.max(1, prev.pendingMutations),
    lastError: errorMessage,
  };
  return writeOfflineSyncMeta(next, storage);
}

export interface ConflictFreeSyncResult {
  ok: boolean;
  offline?: boolean;
  unauthorized?: boolean;
  mergedRemote?: boolean;
  syncedAt?: string;
  wordsCount?: number;
  examsCount?: number;
  error?: string;
}

/**
 * Conflict-Free Reconnect Sync for authenticated user progress (`/api/auth/progress`):
 * 1. Fetches remote progress first (if reachable).
 * 2. Merges remote + local snapshots via `mergeWordNestBackups` so offline study progress
 *    is NEVER overwritten by stale server state and vice versa.
 * 3. Applies merged snapshot back into the local store (when remote had data).
 * 4. Pushes the merged snapshot to `/api/auth/progress`.
 */
export async function syncAuthProgressConflictFree(params: {
  getLocalSnapshot: () => WordNestBackupV1;
  applyMergedLocal: (merged: WordNestBackupV1) => void;
  fetchImpl?: typeof fetch;
  isOnline?: boolean;
}): Promise<ConflictFreeSyncResult> {
  const fetchFn = params.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  const online =
    typeof params.isOnline === 'boolean'
      ? params.isOnline
      : typeof navigator !== 'undefined'
        ? navigator.onLine !== false
        : true;

  if (!online || !fetchFn) {
    return {
      ok: false,
      offline: true,
      error: 'Thiết bị đang ngoại tuyến. Tiến độ đã được lưu an toàn trên máy.',
    };
  }

  try {
    const getRes = await fetchFn('/api/auth/progress', { cache: 'no-store' });
    if (getRes.status === 401 || getRes.status === 403) {
      return {
        ok: false,
        unauthorized: true,
        error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để đồng bộ.',
      };
    }

    let remotePayload: WordNestBackupV1 | null = null;
    if (getRes.ok) {
      const getData = (await getRes.json().catch(() => null)) as { payload?: unknown } | null;
      if (getData?.payload && typeof getData.payload === 'object') {
        remotePayload = getData.payload as WordNestBackupV1;
      }
    }

    const freshLocal = params.getLocalSnapshot();
    let payloadToPush: WordNestBackupV1 = freshLocal;
    let mergedRemote = false;

    if (remotePayload) {
      payloadToPush = mergeWordNestBackups(freshLocal, remotePayload);
      mergedRemote = true;
      params.applyMergedLocal(payloadToPush);
    }

    const putRes = await fetchFn('/api/auth/progress', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload: payloadToPush }),
    });

    if (putRes.status === 401 || putRes.status === 403) {
      return {
        ok: false,
        unauthorized: true,
        error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để đồng bộ.',
      };
    }

    if (!putRes.ok) {
      const errBody = (await putRes.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        error: errBody.error || 'Chưa thể đồng bộ lên máy chủ lúc này.',
      };
    }

    const putData = (await putRes.json().catch(() => ({}))) as {
      updatedAt?: string;
      wordsCount?: number;
      examsCount?: number;
    };

    return {
      ok: true,
      mergedRemote,
      syncedAt: putData.updatedAt || new Date().toISOString(),
      wordsCount: putData.wordsCount,
      examsCount: putData.examsCount,
    };
  } catch {
    return {
      ok: false,
      offline: true,
      error: 'Mạng đang chập chờn. Tiến độ vẫn được giữ an toàn trên máy.',
    };
  }
}

export function formatSyncClock(iso: string | null | undefined): string {
  if (!iso) return 'Chưa đồng bộ';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Chưa đồng bộ';
  return dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}
