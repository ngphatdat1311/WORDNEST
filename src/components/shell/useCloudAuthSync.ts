'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import {
  resolveSupabaseEndpoints,
  syncTwoWayWithSupabase,
} from '@/lib/cloud-sync';
import {
  ENTITLEMENT_DOM_EVENT,
  fetchAuthMeWithRetry,
  isValidVerifiedUserEntitlement,
  shouldApplyIncomingEntitlement,
  subscribeEntitlementBroadcast,
} from '@/lib/entitlement-sync';
import { SIDECAR_DATA_CHANGED_EVENT } from '@/lib/exam-draft-storage';
import { clearStaticExamExplanationsCache } from '@/lib/exam-static-explanations';
import {
  markSyncSucceeded,
  readOfflineSyncMeta,
  type OfflineSyncMeta,
  type OfflineSyncVisualState,
} from '@/lib/offline-sync-queue';
import { resolveEffectivePlanTier, type EffectivePlanTier } from '@/lib/plan-entitlements';
import {
  broadcastAuthSessionChanged,
  subscribeCrossTabAuthSync,
} from '@/lib/storage-adapter';
import {
  consumeSkipNextAutoSync,
  markSkipNextAutoSync,
  runSerializedCloudSync,
} from '@/lib/sync-coordinator';
import { mergeWordNestBackups } from '@/lib/sync-merge';
import { isCrossTabRehydrating, useWordNestStore } from '@/store/useWordNestStore';
import type { NavTab } from '@/types/wordnest';
import {
  LAST_AUTH_UID_STORAGE_KEY,
  PENDING_EXAM_GRADES_STORAGE_KEY,
  LOGOUT_DEADLINE_MS,
  LOGOUT_PHASE_A_SYNC_CAP_MS,
  LOGOUT_PHASE_B_FETCH_CAP_MS,
  LOGOUT_PHASE_B_LOCAL_CAP_MS,
  deriveClientUidHash,
  hasLearningDataChanged,
  buildCleanUserStoreState,
  postClearUserCachesToServiceWorker,
  purgeLocalUserSessionData,
  executeBoundedLogout,
  createAuthProgressSyncController,
  hydrateUserProgressWithIsolation,
  type LogoutActionMode,
  type AuthState,
  type PurgeLocalUserSessionOptions,
  type ExecuteBoundedLogoutOptions,
  type BoundedLogoutResult,
  type AuthProgressSyncControllerOptions,
  type AuthProgressSyncController,
  type HydrateUserProgressOptions,
} from '@/lib/cloud-auth-sync-engine';

export {
  LAST_AUTH_UID_STORAGE_KEY,
  PENDING_EXAM_GRADES_STORAGE_KEY,
  LOGOUT_DEADLINE_MS,
  LOGOUT_PHASE_A_SYNC_CAP_MS,
  LOGOUT_PHASE_B_FETCH_CAP_MS,
  LOGOUT_PHASE_B_LOCAL_CAP_MS,
  deriveClientUidHash,
  hasLearningDataChanged,
  buildCleanUserStoreState,
  postClearUserCachesToServiceWorker,
  purgeLocalUserSessionData,
  executeBoundedLogout,
  createAuthProgressSyncController,
  hydrateUserProgressWithIsolation,
};
export type {
  LogoutActionMode,
  AuthState,
  PurgeLocalUserSessionOptions,
  ExecuteBoundedLogoutOptions,
  BoundedLogoutResult,
  AuthProgressSyncControllerOptions,
  AuthProgressSyncController,
  HydrateUserProgressOptions,
};

interface UseCloudAuthSyncParams {
  hydrated: boolean;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  showToast: (message: string, tone?: 'default' | 'success' | 'error') => void;
  onDevAutoLogin: () => void;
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
