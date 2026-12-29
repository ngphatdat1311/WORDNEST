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
  storage: StorageLike | null = getDefaultStorage(),
  remainingPending = 0
): OfflineSyncMeta {
  const prev = readOfflineSyncMeta(storage);
  const safeRemaining =
    typeof remainingPending === 'number' && Number.isFinite(remainingPending)
      ? Math.max(0, Math.floor(remainingPending))
      : 0;
  const next: OfflineSyncMeta = {
    pendingMutations: safeRemaining,
    lastModifiedAt: prev.lastModifiedAt,
    lastSyncedAt: syncedAt,
    lastError: null,
  };
  return writeOfflineSyncMeta(next, storage);
}

export function clearOfflineSyncMeta(
  storage: StorageLike | null = getDefaultStorage()
): OfflineSyncMeta {
  if (storage) {
    try {
      if (typeof storage.removeItem === 'function') {
        storage.removeItem(OFFLINE_SYNC_META_STORAGE_KEY);
      } else {
        storage.setItem(OFFLINE_SYNC_META_STORAGE_KEY, JSON.stringify(DEFAULT_META));
      }
    } catch {
      // Ignore storage cleanup errors
    }
  }
  return { ...DEFAULT_META };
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
  payloadTooLarge?: boolean;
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

    // NEVER proceed to PUT when GET failed with 5xx/429/etc., otherwise a fresh device would wipe Cloud data!
    if (!getRes.ok && getRes.status !== 404) {
      const errBody = (await getRes.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        error:
          errBody.error ||
          `Không thể tải dữ liệu đám mây để đối chiếu (HTTP ${getRes.status}). Đã hủy đồng bộ để bảo vệ dữ liệu.`,
      };
    }

    let remotePayload: WordNestBackupV1 | null = null;
    let remoteUpdatedAt: string | null = null;
    if (getRes.ok) {
      const getData = (await getRes.json().catch(() => null)) as {
        payload?: unknown;
        updatedAt?: unknown;
      } | null;
      if (!getData || typeof getData !== 'object') {
        return {
          ok: false,
          error: 'Phản hồi dữ liệu từ máy chủ không hợp lệ. Đã hủy đồng bộ để bảo vệ dữ liệu.',
        };
      }
      if (getData.payload && typeof getData.payload === 'object') {
        remotePayload = getData.payload as WordNestBackupV1;
      }
      remoteUpdatedAt = typeof getData.updatedAt === 'string' ? getData.updatedAt : null;
    }

    const MAX_CONFLICT_RETRIES = 2;
    let mergedRemote = false;

    for (let attempt = 0; attempt <= MAX_CONFLICT_RETRIES; attempt++) {
      const freshLocal = params.getLocalSnapshot();
      let payloadToPush: WordNestBackupV1 = freshLocal;

      if (remotePayload) {
        payloadToPush = mergeWordNestBackups(freshLocal, remotePayload);
        mergedRemote = true;
      }

      const putRes = await fetchFn('/api/auth/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payload: payloadToPush,
          expectedUpdatedAt: remoteUpdatedAt,
        }),
      });

      if (putRes.status === 401 || putRes.status === 403) {
        if (putRes.status === 403) {
          const forbiddenBody = (await putRes.json().catch(() => null)) as {
            code?: unknown;
            error?: unknown;
            upgradeUrl?: unknown;
          } | null;
          const code = typeof forbiddenBody?.code === 'string' ? forbiddenBody.code : '';
          const isPlanLimit =
            code.startsWith('PLAN_LIMIT') ||
            code === 'FREE_TIER_QUOTA_EXCEEDED' ||
            Boolean(forbiddenBody?.upgradeUrl);
          if (isPlanLimit) {
            // BE-08: Do NOT apply over-limit merged state into local store on 403 PLAN_LIMIT_* (avoids infinite 403 sync loop)
            return {
              ok: false,
              error:
                typeof forbiddenBody?.error === 'string' && forbiddenBody.error.trim()
                  ? forbiddenBody.error
                  : 'Tài khoản miễn phí đã chạm giới hạn lưu trữ đám mây.',
            };
          }
        }
        return {
          ok: false,
          unauthorized: true,
          error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để đồng bộ.',
        };
      }

      if (mergedRemote && putRes.ok) {
        params.applyMergedLocal(payloadToPush);
      }

      if (putRes.status === 409) {
        if (attempt >= MAX_CONFLICT_RETRIES) {
          return {
            ok: false,
            error:
              'Dữ liệu trên máy chủ đang được thiết bị khác cập nhật liên tục. Vui lòng thử đồng bộ lại sau.',
          };
        }
        const conflictBody = (await putRes.json().catch(() => null)) as {
          payload?: unknown;
          updatedAt?: unknown;
        } | null;

        if (
          conflictBody &&
          Object.prototype.hasOwnProperty.call(conflictBody, 'updatedAt') &&
          (typeof conflictBody.updatedAt === 'string' || conflictBody.updatedAt === null)
        ) {
          remoteUpdatedAt = conflictBody.updatedAt;
          remotePayload =
            conflictBody.payload && typeof conflictBody.payload === 'object'
              ? (conflictBody.payload as WordNestBackupV1)
              : null;
        } else {
          // Fallback: pull latest remote state before re-merging
          const reGetRes = await fetchFn('/api/auth/progress', { cache: 'no-store' });
          if (reGetRes.status === 401 || reGetRes.status === 403) {
            return {
              ok: false,
              unauthorized: true,
              error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để đồng bộ.',
            };
          }
          if (!reGetRes.ok && reGetRes.status !== 404) {
            return {
              ok: false,
              error: `Không thể tải lại dữ liệu mới nhất sau xung đột đồng bộ (HTTP ${reGetRes.status}).`,
            };
          }
          if (reGetRes.ok) {
            const reGetData = (await reGetRes.json().catch(() => null)) as {
              payload?: unknown;
              updatedAt?: unknown;
            } | null;
            if (!reGetData || typeof reGetData !== 'object') {
              return {
                ok: false,
                error: 'Phản hồi máy chủ không hợp lệ khi xử lý xung đột đồng bộ.',
              };
            }
            remoteUpdatedAt = typeof reGetData.updatedAt === 'string' ? reGetData.updatedAt : null;
            remotePayload =
              reGetData.payload && typeof reGetData.payload === 'object'
                ? (reGetData.payload as WordNestBackupV1)
                : null;
          } else {
            remoteUpdatedAt = null;
            remotePayload = null;
          }
        }
        continue;
      }

      if (!putRes.ok) {
        const errBody = (await putRes.json().catch(() => ({}))) as { error?: string };
        return {
          ok: false,
          ...(putRes.status === 413 ? { payloadTooLarge: true } : {}),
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
    }

    return {
      ok: false,
      error: 'Không thể hoàn tất đồng bộ do xung đột dữ liệu.',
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
