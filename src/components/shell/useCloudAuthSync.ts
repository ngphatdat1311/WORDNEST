'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import {
  clearRotatedSupabaseSessions,
  resolveSupabaseEndpoints,
  syncTwoWayWithSupabase,
} from '@/lib/cloud-sync';
import { clearSeenBankHistory } from '@/lib/custom-bank-history';
import {
  ENTITLEMENT_DOM_EVENT,
  fetchAuthMeWithRetry,
  isValidVerifiedUserEntitlement,
  shouldApplyIncomingEntitlement,
  subscribeEntitlementBroadcast,
} from '@/lib/entitlement-sync';
import {
  clearAllExamDraftStorage,
  SIDECAR_DATA_CHANGED_EVENT,
} from '@/lib/exam-draft-storage';
import { clearStaticExamExplanationsCache } from '@/lib/exam-static-explanations';
import {
  clearOfflineSyncMeta,
  markLocalMutationPending,
  markSyncFailed,
  markSyncSucceeded,
  readOfflineSyncMeta,
  syncAuthProgressConflictFree,
  type ConflictFreeSyncResult,
  type OfflineSyncMeta,
  type OfflineSyncVisualState,
  type StorageLike,
} from '@/lib/offline-sync-queue';
import { clearAllCustomPdfExams } from '@/lib/pdf-exam-storage';
import { resolveEffectivePlanTier, type EffectivePlanTier } from '@/lib/plan-entitlements';
import {
  broadcastAuthSessionChanged,
  clearAllWordNestIndexedDbStores,
  clearPendingDesktopWrites,
  subscribeCrossTabAuthSync,
} from '@/lib/storage-adapter';
import { clearAllSwDrafts } from '@/lib/sw-draft-storage';
import {
  consumeSkipNextAutoSync,
  markSkipNextAutoSync,
  runSerializedCloudSync,
} from '@/lib/sync-coordinator';
import { mergeWordNestBackups } from '@/lib/sync-merge';
import { DEFAULT_TEACHER_SETTINGS } from '@/lib/teacher-defaults';
import { clearArcadeStorage } from '@/lib/vocab-arcade';
import { clearClientSecrets } from '@/store/secret-storage';
import { isCrossTabRehydrating, useWordNestStore, type WordNestState } from '@/store/useWordNestStore';
import type { NavTab, WordNestBackupV1 } from '@/types/wordnest';

export const LAST_AUTH_UID_STORAGE_KEY = 'wn_last_auth_uid';
export const PENDING_EXAM_GRADES_STORAGE_KEY = 'wn_pending_exam_grades_v1';
export const LOGOUT_DEADLINE_MS = 5_000;
export const LOGOUT_PHASE_A_SYNC_CAP_MS = 1_500;
export const LOGOUT_PHASE_B_FETCH_CAP_MS = 1_800;
export const LOGOUT_PHASE_B_LOCAL_CAP_MS = 1_500;

export type LogoutActionMode = 'normal' | 'delete_local_data';

function withBoundedTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  fallbackValue: T
): Promise<T> {
  if (timeoutMs <= 0) return Promise.resolve(fallbackValue);
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallbackValue);
      }
    }, timeoutMs);
    promise.then(
      (val) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(val);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallbackValue);
        }
      }
    );
  });
}

export async function deriveClientUidHash(userId: string): Promise<string> {
  const clean = String(userId || '').trim();
  if (!clean) return '';
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clean));
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback below
    }
  }
  // Deterministic 64-hex fallback when crypto.subtle is unavailable (e.g. non-secure test context)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(4);
}

export interface AuthState {
  checking: boolean;
  user: PublicAuthUser | null;
  storageMode: StorageBackendMode;
  deviceEvicted?: boolean;
}

interface UseCloudAuthSyncParams {
  hydrated: boolean;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  showToast: (message: string, tone?: 'default' | 'success' | 'error') => void;
  onDevAutoLogin: () => void;
}

/**
 * Checks whether any learner-owned state slice changed between two Zustand snapshots.
 * Includes ALL persisted learning & preference slices so auto-sync triggers reliably (MR-13).
 */
export function hasLearningDataChanged(state: WordNestState, prev: WordNestState): boolean {
  return (
    state.words !== prev.words ||
    state.folders !== prev.folders ||
    state.trash !== prev.trash ||
    state.deletedItems !== prev.deletedItems ||
    state.dictationProgress !== prev.dictationProgress ||
    state.streak !== prev.streak ||
    state.customLessons !== prev.customLessons ||
    state.dailyGoal !== prev.dailyGoal ||
    state.studyGoalTrack !== prev.studyGoalTrack ||
    state.dailyMinutes !== prev.dailyMinutes ||
    state.learningPreferences !== prev.learningPreferences ||
    state.learnerLevel !== prev.learnerLevel ||
    state.quizStats !== prev.quizStats ||
    state.airCombatStats !== prev.airCombatStats ||
    state.examHistory !== prev.examHistory ||
    state.swGradingHistory !== prev.swGradingHistory ||
    state.examMistakes !== prev.examMistakes ||
    state.savedExamIds !== prev.savedExamIds ||
    state.teacherSettings !== prev.teacherSettings ||
    state.roadmapProgress !== prev.roadmapProgress ||
    state.placementProfile !== prev.placementProfile ||
    state.onboardingCompleted !== prev.onboardingCompleted ||
    state.seenTours !== prev.seenTours ||
    state.starterChecklistDismissed !== prev.starterChecklistDismissed ||
    state.settingsUpdatedAt !== prev.settingsUpdatedAt ||
    state.progressResetAt !== prev.progressResetAt
  );
}

/**
 * Clean default values for every user-scoped Zustand slice (MR-04).
 */
export function buildCleanUserStoreState(): Partial<WordNestState> {
  return {
    activeDictationLessonId: null,
    examStudioActive: false,
    activePlanTier: 'free',
    toast: null,
    words: [],
    folders: [],
    trash: [],
    deletedItems: [],
    customLessons: [],
    dictationProgress: {},
    examHistory: [],
    swGradingHistory: [],
    examMistakes: [],
    savedExamIds: [],
    teacherSettings: { ...DEFAULT_TEACHER_SETTINGS },
    streak: { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] },
    quizStats: { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 },
    airCombatStats: {
      gamesPlayed: 0,
      bestScore: 0,
      bestWave: 0,
      bestWpm: 0,
      totalDestroyed: 0,
    },
    dailyGoal: 15,
    dailyMinutes: 30,
    studyGoalTrack: 'toeic_550',
    learningPreferences: null,
    placementProfile: null,
    roadmapProgress: {
      currentWeekByTrack: {},
      completedWeeksByTrack: {},
      dailyCompletedByDate: {},
    },
    onboardingCompleted: false,
    seenTours: {},
    starterChecklistDismissed: false,
    learnerLevel: 'intermediate',
    settingsUpdatedAt: undefined,
    progressResetAt: undefined,
    cloudSync: {
      enabled: false,
      autoSync: false,
      supabaseUrl: '',
      supabaseAnonKey: '',
      syncCode: '',
      lastSyncedAt: null,
    },
  };
}

/**
 * Sends `CLEAR_USER_CACHES` postMessage to active/waiting Service Worker instances and awaits
 * `CLEAR_USER_CACHES_DONE` acknowledgment via MessageChannel, bounded by `timeoutMs` (MR-05 & PR-MED-5).
 */
export async function postClearUserCachesToServiceWorker(
  timeoutMs = LOGOUT_PHASE_B_LOCAL_CAP_MS
): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return true;
  try {
    const sw = navigator.serviceWorker;
    const targets = new Set<ServiceWorker>();
    if (sw.controller) {
      targets.add(sw.controller);
    }
    if (typeof sw.getRegistration === 'function') {
      const reg = await withBoundedTimeout(
        sw.getRegistration().catch(() => null),
        Math.min(500, timeoutMs),
        null
      );
      if (reg?.active) targets.add(reg.active);
      if (reg?.waiting) targets.add(reg.waiting);
    }
    if (targets.size === 0) return true;

    const ackPromises: Array<Promise<boolean>> = [];
    const openChannels: MessageChannel[] = [];
    for (const worker of targets) {
      if (typeof MessageChannel !== 'undefined') {
        const ack = new Promise<boolean>((resolve) => {
          try {
            const channel = new MessageChannel();
            openChannels.push(channel);
            channel.port1.onmessage = (ev) => {
              const d = ev?.data as { type?: string } | undefined;
              if (!d || d.type === 'CLEAR_USER_CACHES_DONE') {
                try {
                  channel.port1.close();
                  channel.port2.close();
                } catch {
                  // Ignore
                }
                resolve(true);
              }
            };
            worker.postMessage({ type: 'CLEAR_USER_CACHES' }, [channel.port2]);
          } catch {
            try {
              worker.postMessage({ type: 'CLEAR_USER_CACHES' });
            } catch {
              // Ignore
            }
            resolve(true);
          }
        });
        ackPromises.push(ack);
      } else {
        try {
          worker.postMessage({ type: 'CLEAR_USER_CACHES' });
        } catch {
          // Ignore individual SW postMessage errors
        }
        ackPromises.push(Promise.resolve(true));
      }
    }

    const result = await withBoundedTimeout(
      Promise.allSettled(ackPromises).then(() => true),
      timeoutMs,
      false
    );
    for (const ch of openChannels) {
      try {
        ch.port1.close();
        ch.port2.close();
      } catch {
        // Ignore
      }
    }
    return result;
  } catch {
    return false;
  }
}

export interface PurgeLocalUserSessionOptions {
  /** Cancel any pending debounced DB or Supabase sync timers BEFORE mutating store/storage. */
  cancelTimers?: () => void;
  /** Wrap store reset inside caller's synchronous `isApplyingRemote` guard so auto-sync never fires. */
  runWithRemoteGuard?: (fn: () => void) => void;
  /** Remove `wn_last_auth_uid` as well (true on explicit logout; false on account-switch until caller writes new uid). */
  clearLastAuthUid?: boolean;
  /** F3 Data-Preserving Logout: preserve Desktop partitioned storage/PDFs on disk while clearing browser/RAM/IDB. */
  preserveDesktopPartition?: boolean;
  /** Bounded timeout for SW cache clear ack. */
  swTimeoutMs?: number;
  /** Skip SW message if caller runs SW purge in parallel (Phase B4). */
  skipServiceWorkerPurge?: boolean;
  /** Optional hook to revoke offline auth snapshot (e.g., server logout / Desktop sealer `rotateOrClear()`). */
  revokeOfflineSnapshot?: () => Promise<void> | void;
}

/**
 * Centralized cross-account & logout isolation purge (MR-04, MR-05, F3, F12).
 * Must be invoked unconditionally on `handleLogout()` AND BEFORE `GET /api/auth/progress`
 * whenever an account switch (`prevUid && prevUid !== nextUser.id`) is detected.
 */
export async function purgeLocalUserSessionData(
  opts?: PurgeLocalUserSessionOptions
): Promise<void> {
  // 1. Cancel pending auto-sync timers & pending desktop/IDB writes immediately
  clearPendingDesktopWrites();
  try {
    if (typeof window !== 'undefined') {
      window.wordnestDesktop?.account?.beginSessionPurgeSync?.();
    }
  } catch {
    // Ignore desktop IPC errors
  }
  try {
    opts?.cancelTimers?.();
  } catch {
    // Ignore timer cancellation errors
  }

  // 2. Reset EVERY Zustand slice to clean defaults without re-triggering auto-sync
  const resetStore = () => {
    markSkipNextAutoSync();
    useWordNestStore.setState(buildCleanUserStoreState());
  };
  if (opts?.runWithRemoteGuard) {
    opts.runWithRemoteGuard(resetStore);
  } else {
    resetStore();
  }

  // 3. Wipe isolated client secrets & rotated Supabase tokens
  clearClientSecrets();
  clearRotatedSupabaseSessions();

  // 4. Clear all sidecar localStorage/sessionStorage keys & in-memory static explanation cache
  clearAllExamDraftStorage();
  clearAllSwDrafts();
  clearArcadeStorage();
  clearSeenBankHistory({ silent: true });
  clearOfflineSyncMeta();
  clearStaticExamExplanationsCache();

  if (typeof window !== 'undefined') {
    const keysToRemove = [
      'wordnest_exam_drafts_v1',
      'wordnest_exam_draft_tombstones_v1',
      PENDING_EXAM_GRADES_STORAGE_KEY,
      'wordnest_sw_prompt_drafts_v1',
      'wordnest-arcade-profile-v1',
      'wordnest-arcade-scores-v1',
      'wn_custom_bank_seen_v1',
      'wn_offline_sync_meta_v1',
      'wordnest-auth-rotated-v1',
      ...(opts?.clearLastAuthUid ? [LAST_AUTH_UID_STORAGE_KEY] : []),
    ];
    for (const key of keysToRemove) {
      try {
        window.localStorage?.removeItem(key);
      } catch {
        // Ignore storage errors
      }
      try {
        window.sessionStorage?.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    }
  }

  // 5. Clear IndexedDB stores (`wordnest-idb` & `wordnest_pdf_exams_v1`) and desktop disk mirror (unless preserved)
  const preserveDesktop = Boolean(opts?.preserveDesktopPartition);
  await Promise.allSettled([
    clearAllWordNestIndexedDbStores('wordnest-v2-storage', {
      preserveDesktopPartition: preserveDesktop,
    }),
    preserveDesktop ? Promise.resolve() : clearAllCustomPdfExams(),
  ]);

  // 6. Revoke sealed offline auth snapshot if a revoker callback is provided
  if (opts?.revokeOfflineSnapshot) {
    try {
      await opts.revokeOfflineSnapshot();
    } catch {
      // Best-effort offline snapshot revocation
    }
  }

  // 7. Ask Service Worker to purge dynamic user caches (unless caller runs it in parallel)
  if (!opts?.skipServiceWorkerPurge) {
    await postClearUserCachesToServiceWorker(opts?.swTimeoutMs ?? LOGOUT_PHASE_B_LOCAL_CAP_MS);
  }
}

export interface ExecuteBoundedLogoutOptions {
  mode?: LogoutActionMode;
  userId?: string | null;
  shouldSyncBeforeLogout?: boolean;
  isOnline?: boolean;
  hasPendingMutations?: boolean;
  deadlineMs?: number;
  cancelTimers?: () => void;
  bumpPurgeEpoch?: () => void;
  runWithRemoteGuard?: (fn: () => void) => void;
  fetchImpl?: typeof fetch;
  syncBeforeLogout?: () => Promise<unknown>;
  desktopAccountBridge?: Window['wordnestDesktop'] extends infer B
    ? B extends { account?: infer A }
      ? A
      : never
    : never;
}

export interface BoundedLogoutResult {
  elapsedMs: number;
  mode: LogoutActionMode;
  desktopIpcTimedOut: boolean;
  swAckTimedOut: boolean;
  fetchTimedOut: boolean;
}

/**
 * Single-Deadline Parallel Logout Controller (V3 §5.2.3 F9):
 * - Phase 0 (0ms): Synchronous fence (`cancelTimers`, `bumpPurgeEpoch`, `clearPendingDesktopWrites`, `beginSessionPurgeSync`).
 * - Phase A (<=1,500ms): Optional CAS sync ONLY if online & pending mutations exist.
 * - Phase B (PARALLEL, max(1,800, 1,500, 1,500, 1,500) = 1,800ms):
 *   B1: POST /api/auth/logout
 *   B2: Local RAM/Zustand/secrets/localStorage/IDB purge
 *   B3: Desktop IPC lockActivePartition (or deleteUserPartition) + clearSessionHttpCache
 *   B4: SW CLEAR_USER_CACHES -> CLEAR_USER_CACHES_DONE
 * Guaranteed worst-case local completion <= 3,500 ms (< 5,000 ms overall deadline).
 */
export async function executeBoundedLogout(
  opts: ExecuteBoundedLogoutOptions = {}
): Promise<BoundedLogoutResult> {
  const startMs = Date.now();
  const mode: LogoutActionMode = opts.mode || 'normal';
  const totalDeadlineMs = opts.deadlineMs ?? LOGOUT_DEADLINE_MS;
  const deadlineAt = startMs + totalDeadlineMs;
  const rem = (cap: number) => Math.max(0, Math.min(cap, deadlineAt - Date.now()));

  const desktopAccount =
    opts.desktopAccountBridge ??
    (typeof window !== 'undefined' ? window.wordnestDesktop?.account : undefined);
  const fetchFn = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);

  // Phase 0: Synchronous fence (t = 0 ms)
  clearPendingDesktopWrites();
  try {
    opts.bumpPurgeEpoch?.();
  } catch {
    // Ignore
  }
  try {
    opts.cancelTimers?.();
  } catch {
    // Ignore
  }
  try {
    desktopAccount?.beginSessionPurgeSync?.();
  } catch {
    // Ignore
  }

  // Phase A: Optional pre-logout CAS sync ONLY if online AND pending mutations exist
  const isOnline =
    opts.isOnline !== undefined
      ? opts.isOnline
      : typeof navigator === 'undefined'
        ? true
        : navigator.onLine !== false;
  const hasPending =
    opts.hasPendingMutations !== undefined
      ? opts.hasPendingMutations
      : readOfflineSyncMeta().pendingMutations > 0;

  if (opts.shouldSyncBeforeLogout && isOnline && hasPending) {
    const syncCap = rem(LOGOUT_PHASE_A_SYNC_CAP_MS);
    if (syncCap > 0) {
      const syncPromise = opts.syncBeforeLogout
        ? opts.syncBeforeLogout().catch(() => null)
        : syncAuthProgressConflictFree({
            getLocalSnapshot: () => useWordNestStore.getState().exportBackup(),
            applyMergedLocal: () => {
              // Logout is about to purge all local state unconditionally
            },
            fetchImpl: fetchFn || undefined,
          }).catch(() => null);
      await withBoundedTimeout(syncPromise, syncCap, null);
    }
  }

  // Phase B: Run B1 (server logout), B2 (local purge), B3 (desktop IPC), B4 (SW ack) IN PARALLEL!
  let fetchTimedOut = false;
  let desktopIpcTimedOut = false;
  let swAckTimedOut = false;

  const b1Fetch = (async () => {
    if (!fetchFn) return;
    const fetchCap = rem(LOGOUT_PHASE_B_FETCH_CAP_MS);
    if (fetchCap <= 0) {
      fetchTimedOut = true;
      return;
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const done = await withBoundedTimeout(
      fetchFn('/api/auth/logout', {
        method: 'POST',
        signal: controller?.signal,
      })
        .then(() => true)
        .catch(() => true),
      fetchCap,
      false
    );
    if (!done) {
      fetchTimedOut = true;
      try {
        controller?.abort();
      } catch {
        // Ignore abort errors
      }
    }
  })();

  const b2LocalPurge = withBoundedTimeout(
    purgeLocalUserSessionData({
      cancelTimers: opts.cancelTimers,
      runWithRemoteGuard: opts.runWithRemoteGuard,
      clearLastAuthUid: true,
      // F3 Action 1 (Normal Logout) preserves Desktop partitioned data locked on disk;
      // F3 Action 3 (delete_local_data) deletes it explicitly in B3.
      preserveDesktopPartition: Boolean(desktopAccount && mode === 'normal'),
      skipServiceWorkerPurge: true,
    }),
    rem(LOGOUT_PHASE_B_LOCAL_CAP_MS),
    undefined
  );

  const b3DesktopIpc = (async () => {
    if (!desktopAccount) return;
    const ipcCap = rem(LOGOUT_PHASE_B_LOCAL_CAP_MS);
    if (ipcCap <= 0) {
      desktopIpcTimedOut = true;
      return;
    }
    const ipcTask = (async () => {
      if (mode === 'delete_local_data') {
        const uidHash = opts.userId ? await deriveClientUidHash(opts.userId) : undefined;
        await desktopAccount.deleteUserPartition({ uidHash, confirmDelete: true }).catch(() => null);
      } else {
        await desktopAccount
          .lockActivePartition({ purgeSecrets: true, purgePaidPacks: true })
          .catch(() => null);
      }
      await desktopAccount.clearSessionHttpCache().catch(() => null);
      return true;
    })();
    const ok = await withBoundedTimeout(ipcTask, ipcCap, false);
    if (!ok) {
      desktopIpcTimedOut = true;
      console.warn('[WordNest Logout] DESKTOP_IPC_TIMEOUT');
    }
  })();

  const b4SwPurge = (async () => {
    const swCap = rem(LOGOUT_PHASE_B_LOCAL_CAP_MS);
    const acked = await postClearUserCachesToServiceWorker(swCap);
    if (!acked) {
      swAckTimedOut = true;
    }
  })();

  await Promise.allSettled([b1Fetch, b2LocalPurge, b3DesktopIpc, b4SwPurge]);

  return {
    elapsedMs: Date.now() - startMs,
    mode,
    desktopIpcTimedOut,
    swAckTimedOut,
    fetchTimedOut,
  };
}

export interface AuthProgressSyncControllerOptions {
  isEligible: () => boolean;
  isOnline: () => boolean;
  getLocalSnapshot: () => WordNestBackupV1;
  applyMergedLocal: (merged: WordNestBackupV1) => void;
  storage?: StorageLike | null;
  fetchImpl?: typeof fetch;
  onOnlineStatusChange?: (online: boolean) => void;
  onVisualStateChange?: (state: OfflineSyncVisualState) => void;
  onMetaChange?: (meta: OfflineSyncMeta) => void;
  onSyncedBanner?: () => void;
}

export interface AuthProgressSyncController {
  noteLocalMutation: () => OfflineSyncMeta;
  isApplyingRemote: () => boolean;
  runWithRemoteGuard: <T>(fn: () => T) => T;
  bumpPurgeEpoch: () => number;
  getLocalMutationSeq: () => number;
  runSync: (opts?: { showSuccessBanner?: boolean }) => Promise<ConflictFreeSyncResult | null>;
}

/**
 * Single-flight serialized sync controller with monotonic `localMutationSeq` tracking
 * and synchronous `isApplyingRemote` guard (MR-09).
 */
export function createAuthProgressSyncController(
  opts: AuthProgressSyncControllerOptions
): AuthProgressSyncController {
  let localMutationSeq = 0;
  let purgeEpoch = 0;
  let applyingRemote = false;
  let inFlightPromise: Promise<ConflictFreeSyncResult | null> | null = null;
  let followUpNeeded = false;
  let followUpShowBanner = false;

  const runWithRemoteGuard = <T,>(fn: () => T): T => {
    const prev = applyingRemote;
    applyingRemote = true;
    try {
      return fn();
    } finally {
      applyingRemote = prev;
    }
  };

  const executeSingleRun = async (
    showSuccessBanner: boolean
  ): Promise<ConflictFreeSyncResult | null> => {
    if (!opts.isEligible()) return null;

    if (!opts.isOnline()) {
      opts.onOnlineStatusChange?.(false);
      opts.onVisualStateChange?.('offline_queued');
      return {
        ok: false,
        offline: true,
        error: 'Thiết bị đang ngoại tuyến. Tiến độ đã được lưu an toàn trên máy.',
      };
    }

    if (showSuccessBanner) {
      opts.onVisualStateChange?.('syncing');
    }

    const startSeq = localMutationSeq;
    const startPurgeEpoch = purgeEpoch;

    const res = await syncAuthProgressConflictFree({
      getLocalSnapshot: opts.getLocalSnapshot,
      applyMergedLocal: (merged) => {
        if (purgeEpoch !== startPurgeEpoch) return;
        // ARCH-003: If the learner edited local state while PUT was in-flight,
        // re-merge with the fresh local snapshot so in-flight edits are NEVER clobbered.
        const safeMerged =
          localMutationSeq !== startSeq
            ? mergeWordNestBackups(opts.getLocalSnapshot(), merged)
            : merged;
        runWithRemoteGuard(() => {
          opts.applyMergedLocal(safeMerged);
        });
      },
      fetchImpl: opts.fetchImpl,
      isOnline: opts.isOnline(),
    });

    // Discard stale sync result if logout or account switch purged state while PUT was in-flight
    if (purgeEpoch !== startPurgeEpoch) {
      return null;
    }

    if (res.ok) {
      const remaining = Math.max(0, localMutationSeq - startSeq);
      const nextMeta = markSyncSucceeded(res.syncedAt, opts.storage, remaining);
      opts.onMetaChange?.(nextMeta);

      if (remaining > 0) {
        // Edits occurred while PUT was in-flight: keep pendingMutations > 0 and schedule immediate follow-up
        followUpNeeded = true;
        followUpShowBanner = followUpShowBanner || showSuccessBanner;
        return res;
      }

      if (showSuccessBanner) {
        opts.onVisualStateChange?.('synced_recently');
        opts.onSyncedBanner?.();
      } else {
        opts.onVisualStateChange?.('idle');
      }
      return res;
    }

    if (res.offline) {
      const nextMeta = markSyncFailed(
        res.error || 'Thiết bị đang ngoại tuyến. Dữ liệu đã lưu an toàn trên máy.',
        opts.storage
      );
      opts.onMetaChange?.(nextMeta);
      if (!opts.isOnline()) {
        opts.onOnlineStatusChange?.(false);
      }
      opts.onVisualStateChange?.('offline_queued');
      return res;
    }

    if (res.payloadTooLarge) {
      const msg =
        res.error ||
        'Dữ liệu tiến độ vượt quá giới hạn đồng bộ (900KB). Hãy dọn Thùng rác từ vựng hoặc xóa bớt nháp bài thi cũ để đồng bộ tiếp.';
      const nextMeta = markSyncFailed(msg, opts.storage);
      opts.onMetaChange?.(nextMeta);
      opts.onVisualStateChange?.('error');
      return res;
    }

    const nextMeta = markSyncFailed(res.error || 'Chưa thể đồng bộ lúc này.', opts.storage);
    opts.onMetaChange?.(nextMeta);
    opts.onVisualStateChange?.('error');
    return res;
  };

  const runSync = async (runOpts?: {
    showSuccessBanner?: boolean;
  }): Promise<ConflictFreeSyncResult | null> => {
    const wantBanner = Boolean(runOpts?.showSuccessBanner);
    if (inFlightPromise) {
      followUpNeeded = true;
      followUpShowBanner = followUpShowBanner || wantBanner;
      return inFlightPromise;
    }

    const runner = (async () => {
      let lastRes: ConflictFreeSyncResult | null = null;
      let nextBanner = wantBanner;
      let safetyLoops = 0;

      do {
        followUpNeeded = false;
        followUpShowBanner = false;
        const loopEpoch = purgeEpoch;
        lastRes = await executeSingleRun(nextBanner);
        if (purgeEpoch !== loopEpoch) {
          followUpNeeded = false;
          break;
        }
        nextBanner = followUpShowBanner;
        safetyLoops += 1;
      } while (followUpNeeded && safetyLoops < 5 && opts.isEligible() && opts.isOnline());

      return lastRes;
    })().finally(() => {
      inFlightPromise = null;
    });

    inFlightPromise = runner;
    return runner;
  };

  return {
    noteLocalMutation: () => {
      localMutationSeq += 1;
      const meta = markLocalMutationPending(opts.storage);
      opts.onMetaChange?.(meta);
      return meta;
    },
    isApplyingRemote: () => applyingRemote,
    runWithRemoteGuard,
    bumpPurgeEpoch: () => {
      purgeEpoch += 1;
      followUpNeeded = false;
      followUpShowBanner = false;
      return purgeEpoch;
    },
    getLocalMutationSeq: () => localMutationSeq,
    runSync,
  };
}

export interface HydrateUserProgressOptions {
  user: PublicAuthUser;
  allowAdmin?: boolean;
  cancelTimers?: () => void;
  runWithRemoteGuard?: (fn: () => void) => void;
  applyRemoteBackup: (payload: unknown, mode: 'merge' | 'replace') => void;
  onSyncSucceeded?: (syncedAt?: string) => void;
  showToast?: (message: string, tone?: 'default' | 'success' | 'error') => void;
  fetchImpl?: typeof fetch;
  storage?: StorageLike | null;
}

/**
 * Isolated progress hydration helper (MR-04 & MR-07):
 * - On account switch (`prevUid && prevUid !== user.id`): purges local session data
 *   UNCONDITIONALLY BEFORE calling `GET /api/auth/progress` and NEVER updates
 *   `wn_last_auth_uid` until purge completes.
 * - Uses conflict-free CAS sync (`syncAuthProgressConflictFree`) instead of raw `PUT`
 *   when migrating pre-login local progress.
 */
export async function hydrateUserProgressWithIsolation(
  opts: HydrateUserProgressOptions
): Promise<{ purged: boolean; serverHasPayload: boolean }> {
  const { user, allowAdmin = false } = opts;
  if (user.role === 'admin' && !allowAdmin) {
    return { purged: false, serverHasPayload: false };
  }

  const ls =
    opts.storage !== undefined
      ? opts.storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  const fetchFn = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);

  const prevUid = ls ? ls.getItem(LAST_AUTH_UID_STORAGE_KEY) : null;
  const isFirstUpgradeLogin = !prevUid;
  const isAccountSwitch = Boolean(prevUid && prevUid !== user.id);

  let purged = false;
  const desktopAccount =
    typeof window !== 'undefined' ? window.wordnestDesktop?.account : undefined;

  if (isAccountSwitch) {
    // MR-04 CRITICAL: Lock User A's Desktop partition BEFORE resetting Zustand to empty state
    // so no async store write during purge can overwrite User A's persisted partition on disk!
    if (desktopAccount) {
      await withBoundedTimeout(
        desktopAccount.lockActivePartition({ purgeSecrets: true, purgePaidPacks: true }).catch(() => null),
        LOGOUT_PHASE_B_LOCAL_CAP_MS,
        null
      );
    }
    // Purge User A's browser/RAM/IDB/SW state BEFORE touching network or updating wn_last_auth_uid!
    // On Desktop, User A's partition stays retained & locked on disk while switching active root to User B.
    await purgeLocalUserSessionData({
      cancelTimers: opts.cancelTimers,
      runWithRemoteGuard: opts.runWithRemoteGuard,
      clearLastAuthUid: false,
      preserveDesktopPartition: Boolean(desktopAccount),
    });
    if (desktopAccount) {
      await withBoundedTimeout(
        desktopAccount.clearSessionHttpCache().catch(() => null),
        LOGOUT_PHASE_B_LOCAL_CAP_MS,
        null
      );
    }
    purged = true;
    try {
      ls?.setItem(LAST_AUTH_UID_STORAGE_KEY, user.id);
    } catch {
      // Ignore storage errors
    }
  }

  // Mount target user's Desktop partition (`users/<uidHash>/`) BEFORE hydrating from server,
  // then immediately rehydrate Zustand from the newly unlocked partition so offline startup
  // and logout -> re-login never render empty defaults or silently overwrite disk data (P0).
  if (desktopAccount) {
    const uidHash = await deriveClientUidHash(user.id);
    if (uidHash) {
      await withBoundedTimeout(
        desktopAccount.setActivePartition(uidHash).catch(() => null),
        LOGOUT_PHASE_B_LOCAL_CAP_MS,
        null
      );
      if (typeof useWordNestStore.persist?.rehydrate === 'function') {
        let rehydratePromise: Promise<unknown> | undefined;
        const invokeRehydrate = () => {
          markSkipNextAutoSync();
          const res = useWordNestStore.persist.rehydrate();
          if (res && typeof (res as Promise<unknown>).then === 'function') {
            rehydratePromise = res as Promise<unknown>;
          }
        };
        if (opts.runWithRemoteGuard) {
          opts.runWithRemoteGuard(invokeRehydrate);
        } else {
          invokeRehydrate();
        }
        if (rehydratePromise) {
          await withBoundedTimeout(
            rehydratePromise.catch(() => null),
            LOGOUT_PHASE_B_LOCAL_CAP_MS,
            null
          );
        }
      }
    }
  }

  const storeBefore = useWordNestStore.getState();
  const localBeforeCount =
    storeBefore.words.length +
    storeBefore.examHistory.length +
    storeBefore.customLessons.length;

  let serverHasPayload = false;
  if (!fetchFn) {
    if (!isAccountSwitch) {
      try {
        ls?.setItem(LAST_AUTH_UID_STORAGE_KEY, user.id);
      } catch {
        // Ignore storage errors
      }
    }
    return { purged, serverHasPayload };
  }

  try {
    const res = await fetchFn('/api/auth/progress', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { payload?: unknown };
      if (data.payload) {
        serverHasPayload = true;
        opts.applyRemoteBackup(data.payload, isAccountSwitch ? 'replace' : 'merge');
      }
    }

    if (!isAccountSwitch) {
      try {
        ls?.setItem(LAST_AUTH_UID_STORAGE_KEY, user.id);
      } catch {
        // Ignore storage errors
      }
    }

    // MR-07: Zero-data-loss migration using conflict-free CAS sync (NEVER raw non-CAS PUT)
    if ((isFirstUpgradeLogin || !serverHasPayload) && !isAccountSwitch && localBeforeCount > 0) {
      const casRes = await syncAuthProgressConflictFree({
        getLocalSnapshot: () => useWordNestStore.getState().exportBackup(),
        applyMergedLocal: (merged) => {
          opts.applyRemoteBackup(merged, 'replace');
        },
        fetchImpl: fetchFn,
      });
      if (casRes.ok) {
        opts.onSyncSucceeded?.(casRes.syncedAt);
        if (isFirstUpgradeLogin && opts.showToast) {
          const latest = useWordNestStore.getState().exportBackup();
          const wCount = latest.words?.length || 0;
          const eCount = latest.examHistory?.length || 0;
          opts.showToast(
            `Đã giữ nguyên & đồng bộ dữ liệu cũ (${wCount} từ${eCount > 0 ? `, ${eCount} đề` : ''}) lên tài khoản @${user.username}!`,
            'success'
          );
        }
      }
    }
  } catch {
    // If offline/network error:
    // - On account switch: User A's state was ALREADY purged above (fail-closed isolation).
    // - On same account / first login: keep local data intact until reconnect.
  }

  return { purged, serverHasPayload };
}

export function useCloudAuthSync({
  hydrated,
  activeTab,
  setActiveTab,
  showToast,
  onDevAutoLogin,
}: UseCloudAuthSyncParams) {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [offlineSyncState, setOfflineSyncState] = useState<OfflineSyncVisualState>('idle');
  const [offlineSyncMeta, setOfflineSyncMeta] = useState<OfflineSyncMeta>(() =>
    readOfflineSyncMeta()
  );

  const [authState, setAuthState] = useState<AuthState>({
    checking: true,
    user: null,
    storageMode: 'local_file',
    deviceEvicted: false,
  });
  const [adminWorkspaceMode, setAdminWorkspaceMode] = useState<'admin' | 'learner'>('admin');
  const [authHydratedUserId, setAuthHydratedUserId] = useState<string | null>(null);

  const wasOfflineRef = useRef(false);
  const syncSuccessHideTimerRef = useRef<number | null>(null);
  const authSyncedUserIdRef = useRef<string | null>(null);
  const dbSyncTimerRef = useRef<number | null>(null);
  const supabaseAutoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextAutoSyncRef = useRef(false);
  const stateRevisionRef = useRef(0);
  const mountedRef = useRef(true);
  const latestUserRef = useRef<PublicAuthUser | null>(null);
  const latestAdminModeRef = useRef<'admin' | 'learner'>('admin');
  const onDevAutoLoginRef = useRef(onDevAutoLogin);

  useEffect(() => {
    latestUserRef.current = authState.user;
  }, [authState.user]);

  useEffect(() => {
    latestAdminModeRef.current = adminWorkspaceMode;
  }, [adminWorkspaceMode]);

  useEffect(() => {
    onDevAutoLoginRef.current = onDevAutoLogin;
  }, [onDevAutoLogin]);

  const cancelAllPendingSyncTimers = useCallback(() => {
    stateRevisionRef.current += 1;
    if (dbSyncTimerRef.current) {
      window.clearTimeout(dbSyncTimerRef.current);
      dbSyncTimerRef.current = null;
    }
    if (supabaseAutoSyncTimerRef.current) {
      clearTimeout(supabaseAutoSyncTimerRef.current);
      supabaseAutoSyncTimerRef.current = null;
    }
    if (syncSuccessHideTimerRef.current) {
      window.clearTimeout(syncSuccessHideTimerRef.current);
      syncSuccessHideTimerRef.current = null;
    }
  }, []);

  const syncControllerRef = useRef<AuthProgressSyncController | null>(null);
  const getSyncController = useCallback((): AuthProgressSyncController => {
    if (syncControllerRef.current === null) {
      syncControllerRef.current = createAuthProgressSyncController({
        isEligible: () => {
          const u = latestUserRef.current;
          if (!u?.id) return false;
          if (u.role === 'admin' && latestAdminModeRef.current !== 'learner') return false;
          return true;
        },
        isOnline: () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false),
        getLocalSnapshot: () => useWordNestStore.getState().exportBackup(),
        applyMergedLocal: (merged) => {
          markSkipNextAutoSync();
          useWordNestStore.getState().importBackup(merged, 'replace');
        },
        onOnlineStatusChange: (online) => {
          if (mountedRef.current) setIsOnline(online);
        },
        onVisualStateChange: (nextState) => {
          if (mountedRef.current) setOfflineSyncState(nextState);
        },
        onMetaChange: (meta) => {
          if (mountedRef.current) setOfflineSyncMeta(meta);
        },
        onSyncedBanner: () => {
          if (typeof window === 'undefined') return;
          if (syncSuccessHideTimerRef.current) {
            window.clearTimeout(syncSuccessHideTimerRef.current);
          }
          syncSuccessHideTimerRef.current = window.setTimeout(() => {
            if (mountedRef.current) {
              setOfflineSyncState((curr) => (curr === 'synced_recently' ? 'idle' : curr));
            }
          }, 6000);
        },
      });
    }
    return syncControllerRef.current;
  }, []);

  const applyRemoteBackupSafely = useCallback(
    (payload: unknown, mode: 'merge' | 'replace') => {
      getSyncController().runWithRemoteGuard(() => {
        markSkipNextAutoSync();
        useWordNestStore.getState().importBackup(payload, mode);
      });
    },
    [getSyncController]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const hydrateUserProgressFromDb = useCallback(
    async (user: PublicAuthUser, allowAdmin = false) => {
      if (user.role === 'admin' && !allowAdmin) return;
      if (authSyncedUserIdRef.current === user.id) return;
      authSyncedUserIdRef.current = user.id;

      // P0 Web/PWA hydration race guard: wait until local Zustand/IndexedDB persistence finishes
      // hydrating before reading local state or merging remote progress (capped at 5s fail-safe).
      if (
        typeof window !== 'undefined' &&
        typeof useWordNestStore.persist?.hasHydrated === 'function' &&
        !useWordNestStore.persist.hasHydrated()
      ) {
        await new Promise<void>((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            window.clearTimeout(timer);
            unsub();
            resolve();
          };
          const unsub = useWordNestStore.persist.onFinishHydration(finish);
          const timer = window.setTimeout(finish, 5000);
          if (useWordNestStore.persist.hasHydrated()) finish();
        });
      }

      await hydrateUserProgressWithIsolation({
        user,
        allowAdmin,
        cancelTimers: () => {
          getSyncController().bumpPurgeEpoch();
          cancelAllPendingSyncTimers();
        },
        runWithRemoteGuard: (fn) => {
          getSyncController().runWithRemoteGuard(fn);
        },
        applyRemoteBackup: applyRemoteBackupSafely,
        onSyncSucceeded: (syncedAt) => {
          const nextMeta = markSyncSucceeded(syncedAt);
          if (mountedRef.current) setOfflineSyncMeta(nextMeta);
        },
        showToast,
      });

      if (mountedRef.current && latestUserRef.current?.id === user.id) {
        setAuthHydratedUserId(user.id);
      }

      // P1 Startup offline-mutation flush: if prior offline edits remain pending on reload while online,
      // flush them cleanly via conflict-free CAS sync without waiting for an offline -> online event.
      if (
        mountedRef.current &&
        (typeof navigator === 'undefined' || navigator.onLine !== false) &&
        readOfflineSyncMeta().pendingMutations > 0
      ) {
        void getSyncController().runSync({ showSuccessBanner: false });
      }
    },
    [
      applyRemoteBackupSafely,
      cancelAllPendingSyncTimers,
      getSyncController,
      showToast,
    ]
  );

  // Initial /api/auth/me check
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: PublicAuthUser | null;
          effectivePlanTier?: EffectivePlanTier;
          deviceEvicted?: boolean;
          storageMode?: StorageBackendMode;
          devAutoLogin?: boolean;
        };
        if (!active) return;
        const authedUser = data.authenticated && data.user ? data.user : null;
        if (data.devAutoLogin) {
          onDevAutoLoginRef.current();
        }
        useWordNestStore
          .getState()
          .setActivePlanTier(
            data.effectivePlanTier || resolveEffectivePlanTier(authedUser)
          );
        setAuthState({
          checking: false,
          user: authedUser,
          storageMode: data.storageMode || 'local_file',
          deviceEvicted: Boolean(data.deviceEvicted),
        });
        if (authedUser) {
          void hydrateUserProgressFromDb(authedUser);
        }
      } catch {
        if (!active) return;
        setAuthState({ checking: false, user: null, storageMode: 'local_file' });
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrateUserProgressFromDb]);

  // Phase 3 (P3-MED-1 & P3-MED-3): Immediately refresh user & plan entitlement across current window
  // AND sibling tabs (`BroadcastChannel('wordnest-entitlement-v1')`) without creating broadcast/refetch loops.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let refetchInFlight = false;
    const refetchAbort = new AbortController();

    const applyFreshUser = (nextUser: PublicAuthUser, explicitTier?: EffectivePlanTier) => {
      if (!mountedRef.current) return;
      if (!isValidVerifiedUserEntitlement(nextUser)) return;
      if (!shouldApplyIncomingEntitlement(latestUserRef.current, nextUser)) return;
      latestUserRef.current = nextUser;
      useWordNestStore
        .getState()
        .setActivePlanTier(explicitTier || resolveEffectivePlanTier(nextUser));
      setAuthState((prev) => ({
        ...prev,
        checking: false,
        user: nextUser,
      }));
    };

    const refetchFromServer = async () => {
      if (refetchInFlight) return;
      refetchInFlight = true;
      try {
        const res = await fetchAuthMeWithRetry({
          maxAttempts: 2,
          baseDelayMs: 600,
          signal: refetchAbort.signal,
        });
        if (res.ok && res.data?.authenticated && res.data.user) {
          applyFreshUser(res.data.user, res.data.effectivePlanTier);
        }
      } finally {
        refetchInFlight = false;
      }
    };

    const handleEntitlementUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{
        authenticated?: boolean;
        user?: PublicAuthUser | null;
        effectivePlanTier?: EffectivePlanTier;
      }>).detail;
      if (detail?.authenticated && detail.user) {
        applyFreshUser(detail.user, detail.effectivePlanTier);
        return;
      }
      void refetchFromServer();
    };

    window.addEventListener(ENTITLEMENT_DOM_EVENT, handleEntitlementUpdated);
    const unsubscribeBroadcast = subscribeEntitlementBroadcast(() => {
      // Strictly refetch from server — NEVER re-broadcast back onto the channel (loop-free)
      void refetchFromServer();
    });

    return () => {
      refetchAbort.abort();
      window.removeEventListener(ENTITLEMENT_DOM_EVENT, handleEntitlementUpdated);
      unsubscribeBroadcast();
    };
  }, []);

  const runAuthProgressSync = useCallback(
    async (opts?: { showSuccessBanner?: boolean }) => {
      const userId = authState.user?.id;
      const role = authState.user?.role;
      if (!userId || (role === 'admin' && adminWorkspaceMode !== 'learner')) return;
      await getSyncController().runSync(opts);
    },
    [authState.user?.id, authState.user?.role, adminWorkspaceMode, getSyncController]
  );

  // Offline-First Resilience: listen to browser online/offline transitions and auto-flush pending progress
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
      setOfflineSyncState('offline_queued');
    };

    const handleOnline = () => {
      setIsOnline(true);
      const pending = readOfflineSyncMeta().pendingMutations;
      if (wasOfflineRef.current || pending > 0) {
        wasOfflineRef.current = false;
        void runAuthProgressSync({ showSuccessBanner: true });
      } else {
        setOfflineSyncState('idle');
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (syncSuccessHideTimerRef.current) {
        window.clearTimeout(syncSuccessHideTimerRef.current);
      }
    };
  }, [runAuthProgressSync]);

  // Auto-save authenticated progress to shared DB (Cloudflare D1 / Local DB) with Offline Queue resilience
  // Subscribes to ALL learner Zustand slices AND `wordnest:sidecar-data-changed` events (MR-09 & MR-13).
  useEffect(() => {
    const userId = authState.user?.id;
    const role = authState.user?.role;
    if (!hydrated || !userId || (role === 'admin' && adminWorkspaceMode !== 'learner')) return;

    const scheduleDbProgressSync = () => {
      if (isCrossTabRehydrating()) {
        return;
      }
      const controller = getSyncController();
      if (controller.isApplyingRemote()) {
        return;
      }

      controller.noteLocalMutation();

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        wasOfflineRef.current = true;
        setIsOnline(false);
        setOfflineSyncState('offline_queued');
        return;
      }

      if (dbSyncTimerRef.current) window.clearTimeout(dbSyncTimerRef.current);
      dbSyncTimerRef.current = window.setTimeout(() => {
        dbSyncTimerRef.current = null;
        void runAuthProgressSync({ showSuccessBanner: false });
      }, 3500);
    };

    const unsub = useWordNestStore.subscribe((state, prev) => {
      if (!hasLearningDataChanged(state, prev)) return;
      scheduleDbProgressSync();
    });

    const handleSidecarChange = () => {
      scheduleDbProgressSync();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener(SIDECAR_DATA_CHANGED_EVENT, handleSidecarChange);
    }

    return () => {
      unsub();
      if (typeof window !== 'undefined') {
        window.removeEventListener(SIDECAR_DATA_CHANGED_EVENT, handleSidecarChange);
      }
      if (dbSyncTimerRef.current) {
        window.clearTimeout(dbSyncTimerRef.current);
        dbSyncTimerRef.current = null;
      }
    };
  }, [
    hydrated,
    authState.user?.id,
    authState.user?.role,
    adminWorkspaceMode,
    getSyncController,
    runAuthProgressSync,
  ]);

  // Prevent non-admin users or admins in Learner mode from landing on /?tab=admin (T3-04)
  useEffect(() => {
    const canUseAdminTab =
      Boolean(authState.user) &&
      authState.user?.role === 'admin' &&
      adminWorkspaceMode === 'admin';
    if (activeTab === 'admin' && authState.user && !canUseAdminTab) {
      setActiveTab('home');
    }
  }, [activeTab, authState.user, adminWorkspaceMode, setActiveTab]);

  // Background debounced Conflict-Free Two-Way Auto Cloud Sync (Supabase BYOK)
  useEffect(() => {
    if (!hydrated) return;

    let activeRunCancelled = false;

    const scheduleAutoSync = () => {
      stateRevisionRef.current += 1;
      activeRunCancelled = true;
      if (supabaseAutoSyncTimerRef.current) {
        clearTimeout(supabaseAutoSyncTimerRef.current);
        supabaseAutoSyncTimerRef.current = null;
      }

      const currentSync = useWordNestStore.getState().cloudSync;
      const { url, anonKey } = resolveSupabaseEndpoints(currentSync);
      const hasAuth = Boolean(
        currentSync.accessToken && currentSync.userId && currentSync.authMode !== 'code'
      );
      const isExplicitAccount =
        currentSync.authMode === 'account' ||
        Boolean(currentSync.userId && currentSync.authMode !== 'code');
      if (
        !currentSync.enabled ||
        !currentSync.autoSync ||
        !url ||
        !anonKey ||
        (isExplicitAccount ? !hasAuth : !currentSync.syncCode)
      ) {
        return;
      }
      const skippedLocal = skipNextAutoSyncRef.current;
      skipNextAutoSyncRef.current = false;
      const skippedShared = consumeSkipNextAutoSync();
      if (skippedLocal || skippedShared) {
        return;
      }

      activeRunCancelled = false;
      supabaseAutoSyncTimerRef.current = setTimeout(() => {
        supabaseAutoSyncTimerRef.current = null;
        void runSerializedCloudSync(async () => {
          if (!mountedRef.current) return;
          const latestState = useWordNestStore.getState();
          const latestSync = latestState.cloudSync;
          if (!latestSync.enabled || !latestSync.autoSync) return;
          const syncStartRev = stateRevisionRef.current;
          const snapshot = latestState.exportBackup();
          const res = await syncTwoWayWithSupabase(latestSync, snapshot);
          if (!mountedRef.current) return;
          if (res.sessionExpired) {
            latestState.updateCloudSync({
              accessToken: '',
              refreshToken: '',
              enabled: false,
              autoSync: false,
            });
            latestState.showToast(
              'Phiên đăng nhập Cloud Sync đã hết hạn. Vui lòng đăng nhập lại ở mục Tiến Độ!',
              'error'
            );
            return;
          }
          if (res.refreshedAuth) {
            latestState.updateCloudSync(res.refreshedAuth);
          }
          if (res.ok) {
            const postState = useWordNestStore.getState();
            const stillSameTarget =
              postState.cloudSync.enabled &&
              postState.cloudSync.autoSync &&
              postState.cloudSync.userId === latestSync.userId &&
              postState.cloudSync.syncCode === latestSync.syncCode;
            if (!stillSameTarget) return;

            if (res.mergedPayload) {
              const payloadToApply =
                activeRunCancelled || stateRevisionRef.current !== syncStartRev
                  ? mergeWordNestBackups(postState.exportBackup(), res.mergedPayload)
                  : res.mergedPayload;
              applyRemoteBackupSafely(payloadToApply, 'replace');
            }
            if (res.syncedAt) {
              useWordNestStore.getState().updateCloudSync({ lastSyncedAt: res.syncedAt });
            }
          }
        }).catch(() => {
          // Transient background sync failure; next local edit or manual sync will retry safely
        });
      }, 5000);
    };

    scheduleAutoSync();

    const unsubscribe = useWordNestStore.subscribe((state, prev) => {
      if (isCrossTabRehydrating() || getSyncController().isApplyingRemote()) return;
      const changed =
        hasLearningDataChanged(state, prev) ||
        state.cloudSync.enabled !== prev.cloudSync.enabled ||
        state.cloudSync.autoSync !== prev.cloudSync.autoSync ||
        state.cloudSync.supabaseUrl !== prev.cloudSync.supabaseUrl ||
        state.cloudSync.supabaseAnonKey !== prev.cloudSync.supabaseAnonKey ||
        state.cloudSync.syncCode !== prev.cloudSync.syncCode ||
        state.cloudSync.userId !== prev.cloudSync.userId;
      if (changed) {
        scheduleAutoSync();
      }
    });

    const handleSidecarChange = () => {
      if (getSyncController().isApplyingRemote()) return;
      scheduleAutoSync();
    };
    const handleOnlineRetry = () => {
      scheduleAutoSync();
    };
    window.addEventListener(SIDECAR_DATA_CHANGED_EVENT, handleSidecarChange);
    window.addEventListener('online', handleOnlineRetry);

    return () => {
      activeRunCancelled = true;
      if (supabaseAutoSyncTimerRef.current) {
        clearTimeout(supabaseAutoSyncTimerRef.current);
        supabaseAutoSyncTimerRef.current = null;
      }
      window.removeEventListener(SIDECAR_DATA_CHANGED_EVENT, handleSidecarChange);
      window.removeEventListener('online', handleOnlineRetry);
      unsubscribe();
    };
  }, [hydrated, applyRemoteBackupSafely, getSyncController]);

  const handleLoginSuccess = useCallback(
    (user: PublicAuthUser, storageMode: StorageBackendMode) => {
      setAdminWorkspaceMode('admin');
      setAuthHydratedUserId(null);
      useWordNestStore.getState().setActivePlanTier(resolveEffectivePlanTier(user));
      setAuthState({ checking: false, user, storageMode, deviceEvicted: false });
      broadcastAuthSessionChanged('login', user.id);
      void hydrateUserProgressFromDb(user);
      showToast(`Chào mừng ${user.displayName} quay lại WordNest!`, 'success');
    },
    [hydrateUserProgressFromDb, showToast]
  );

  const logoutInFlightRef = useRef<Promise<void> | null>(null);

  const handleLogout = useCallback(
    async (opts?: { mode?: LogoutActionMode }) => {
      if (logoutInFlightRef.current) {
        return logoutInFlightRef.current;
      }

      const run = (async () => {
        const controller = getSyncController();
        const shouldSync = Boolean(
          authState.user && (authState.user.role !== 'admin' || adminWorkspaceMode === 'learner')
        );
        try {
          await executeBoundedLogout({
            mode: opts?.mode || 'normal',
            userId: authState.user?.id || null,
            shouldSyncBeforeLogout: shouldSync,
            cancelTimers: cancelAllPendingSyncTimers,
            bumpPurgeEpoch: () => {
              controller.bumpPurgeEpoch();
            },
            runWithRemoteGuard: (fn) => {
              controller.runWithRemoteGuard(fn);
            },
          });
        } finally {
          authSyncedUserIdRef.current = null;
          broadcastAuthSessionChanged('logout', null);
          if (mountedRef.current) {
            setAuthHydratedUserId(null);
            setOfflineSyncMeta(readOfflineSyncMeta());
            setOfflineSyncState('idle');
            setAuthState((prev) => ({
              ...prev,
              checking: false,
              user: null,
              deviceEvicted: false,
            }));
            setActiveTab('home');
          }
        }
      })().finally(() => {
        logoutInFlightRef.current = null;
      });

      logoutInFlightRef.current = run;
      return run;
    },
    [
      adminWorkspaceMode,
      authState.user,
      cancelAllPendingSyncTimers,
      getSyncController,
      setActiveTab,
    ]
  );

  // Cross-tab auth session sync: if another tab logs out or switches accounts,
  // immediately clear this tab's stale auth session AND in-memory Zustand store (ARCH-001)
  // so User A's RAM state can NEVER leak or contaminate User B on subsequent login.
  useEffect(() => {
    return subscribeCrossTabAuthSync((ev) => {
      const currentUid = latestUserRef.current?.id || null;
      if (ev.event === 'logout' || (ev.event === 'login' && currentUid && ev.userId !== currentUid)) {
        cancelAllPendingSyncTimers();
        const controller = getSyncController();
        controller.bumpPurgeEpoch();
        authSyncedUserIdRef.current = null;
        latestUserRef.current = null;
        controller.runWithRemoteGuard(() => {
          useWordNestStore.setState(buildCleanUserStoreState());
        });
        clearStaticExamExplanationsCache();
        if (mountedRef.current) {
          setAuthHydratedUserId(null);
          setAuthState((prev) => ({
            ...prev,
            checking: false,
            user: null,
            deviceEvicted: false,
          }));
        }
      }
    });
  }, [cancelAllPendingSyncTimers, getSyncController]);

  return {
    authState,
    setAuthState,
    authHydratedUserId,
    adminWorkspaceMode,
    setAdminWorkspaceMode,
    isOnline,
    offlineSyncState,
    setOfflineSyncState,
    offlineSyncMeta,
    hydrateUserProgressFromDb,
    runAuthProgressSync,
    handleLoginSuccess,
    handleLogout,
  };
}
