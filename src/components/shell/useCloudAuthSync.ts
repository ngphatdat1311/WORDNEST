'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import { resolveSupabaseEndpoints, syncTwoWayWithSupabase } from '@/lib/cloud-sync';
import {
  ENTITLEMENT_DOM_EVENT,
  fetchAuthMeWithRetry,
  isValidVerifiedUserEntitlement,
  shouldApplyIncomingEntitlement,
  subscribeEntitlementBroadcast,
} from '@/lib/entitlement-sync';
import {
  markLocalMutationPending,
  markSyncFailed,
  markSyncSucceeded,
  readOfflineSyncMeta,
  syncAuthProgressConflictFree,
  type OfflineSyncMeta,
  type OfflineSyncVisualState,
} from '@/lib/offline-sync-queue';
import { resolveEffectivePlanTier, type EffectivePlanTier } from '@/lib/plan-entitlements';
import {
  consumeSkipNextAutoSync,
  markSkipNextAutoSync,
  runSerializedCloudSync,
} from '@/lib/sync-coordinator';
import { mergeWordNestBackups } from '@/lib/sync-merge';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { NavTab } from '@/types/wordnest';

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

  const skipNextDbSyncRef = useRef(false);
  const wasOfflineRef = useRef(false);
  const syncSuccessHideTimerRef = useRef<number | null>(null);
  const authSyncedUserIdRef = useRef<string | null>(null);
  const dbSyncTimerRef = useRef<number | null>(null);
  const skipNextAutoSyncRef = useRef(false);
  const stateRevisionRef = useRef(0);
  const mountedRef = useRef(true);
  const latestUserRef = useRef<PublicAuthUser | null>(null);
  const onDevAutoLoginRef = useRef(onDevAutoLogin);

  useEffect(() => {
    latestUserRef.current = authState.user;
  }, [authState.user]);

  useEffect(() => {
    onDevAutoLoginRef.current = onDevAutoLogin;
  }, [onDevAutoLogin]);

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
      try {
        const prevUid =
          typeof window !== 'undefined' ? window.localStorage.getItem('wn_last_auth_uid') : null;
        const isFirstUpgradeLogin = !prevUid;
        const isAccountSwitch = Boolean(prevUid && prevUid !== user.id);

        const storeBefore = useWordNestStore.getState();
        const localBeforeCount =
          storeBefore.words.length +
          storeBefore.examHistory.length +
          storeBefore.customLessons.length;

        const res = await fetch('/api/auth/progress', { cache: 'no-store' });
        let serverHasPayload = false;
        if (res.ok) {
          const data = (await res.json()) as { payload?: unknown };
          if (data.payload) {
            serverHasPayload = true;
            useWordNestStore
              .getState()
              .importBackup(data.payload, isAccountSwitch ? 'replace' : 'merge');
          } else if (isAccountSwitch) {
            // Switching to a different account whose DB row is empty: clear previous user's private local state
            useWordNestStore.getState().importBackup(
              {
                version: '2.8.7',
                exportedAt: new Date().toISOString(),
                words: [],
                folders: [],
                trash: [],
                deletedItems: [],
                streak: { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] },
                quizStats: { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 },
                airCombatStats: {
                  gamesPlayed: 0,
                  bestScore: 0,
                  bestWave: 0,
                  bestWpm: 0,
                  totalDestroyed: 0,
                },
                customLessons: [],
                dictationProgress: {},
                examHistory: [],
                examMistakes: [],
              },
              'replace'
            );
          }
        }

        if (typeof window !== 'undefined') {
          window.localStorage.setItem('wn_last_auth_uid', user.id);
        }

        // Critical Zero-Data-Loss Migration:
        // If user upgraded from an older pre-login version (prevUid was null) OR server has no snapshot yet
        // while local device already has learning data, immediately push their preserved data to Cloudflare D1 / DB!
        if ((isFirstUpgradeLogin || !serverHasPayload) && !isAccountSwitch && localBeforeCount > 0) {
          const mergedPayload = useWordNestStore.getState().exportBackup();
          const pushRes = await fetch('/api/auth/progress', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ payload: mergedPayload }),
          }).catch(() => null);
          if (pushRes?.ok && isFirstUpgradeLogin) {
            const wCount = mergedPayload.words?.length || 0;
            const eCount = mergedPayload.examHistory?.length || 0;
            showToast(
              `Đã giữ nguyên & đồng bộ dữ liệu cũ (${wCount} từ${eCount > 0 ? `, ${eCount} đề` : ''}) lên tài khoản @${user.username}!`,
              'success'
            );
          }
        }
      } catch {
        // Keep local data intact if offline
      }
    },
    [showToast]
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

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOnline(false);
        setOfflineSyncState('offline_queued');
        return;
      }

      if (opts?.showSuccessBanner) {
        setOfflineSyncState('syncing');
      }

      const res = await syncAuthProgressConflictFree({
        getLocalSnapshot: () => useWordNestStore.getState().exportBackup(),
        applyMergedLocal: (merged) => {
          skipNextDbSyncRef.current = true;
          useWordNestStore.getState().importBackup(merged, 'replace');
        },
      });

      if (res.ok) {
        const nextMeta = markSyncSucceeded(res.syncedAt);
        setOfflineSyncMeta(nextMeta);
        if (opts?.showSuccessBanner) {
          setOfflineSyncState('synced_recently');
          if (syncSuccessHideTimerRef.current) {
            window.clearTimeout(syncSuccessHideTimerRef.current);
          }
          syncSuccessHideTimerRef.current = window.setTimeout(() => {
            setOfflineSyncState((curr) => (curr === 'synced_recently' ? 'idle' : curr));
          }, 6000);
        } else {
          setOfflineSyncState('idle');
        }
        return;
      }

      if (res.offline) {
        const nextMeta = markSyncFailed(
          res.error || 'Thiết bị đang ngoại tuyến. Dữ liệu đã lưu an toàn trên máy.'
        );
        setOfflineSyncMeta(nextMeta);
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setIsOnline(false);
        }
        setOfflineSyncState('offline_queued');
        return;
      }

      const nextMeta = markSyncFailed(res.error || 'Chưa thể đồng bộ lúc này.');
      setOfflineSyncMeta(nextMeta);
      setOfflineSyncState('error');
    },
    [authState.user?.id, authState.user?.role, adminWorkspaceMode]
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
  useEffect(() => {
    const userId = authState.user?.id;
    const role = authState.user?.role;
    if (!hydrated || !userId || (role === 'admin' && adminWorkspaceMode !== 'learner')) return;
    const unsub = useWordNestStore.subscribe((state, prev) => {
      const learningDataChanged =
        state.words !== prev.words ||
        state.folders !== prev.folders ||
        state.trash !== prev.trash ||
        state.dictationProgress !== prev.dictationProgress ||
        state.streak !== prev.streak ||
        state.customLessons !== prev.customLessons ||
        state.dailyGoal !== prev.dailyGoal ||
        state.quizStats !== prev.quizStats ||
        state.airCombatStats !== prev.airCombatStats ||
        state.examHistory !== prev.examHistory ||
        state.examMistakes !== prev.examMistakes ||
        state.roadmapProgress !== prev.roadmapProgress ||
        state.placementProfile !== prev.placementProfile ||
        state.onboardingCompleted !== prev.onboardingCompleted ||
        state.deletedItems !== prev.deletedItems;

      if (!learningDataChanged) return;
      if (skipNextDbSyncRef.current) {
        skipNextDbSyncRef.current = false;
        return;
      }

      const nextMeta = markLocalMutationPending();
      setOfflineSyncMeta(nextMeta);

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        wasOfflineRef.current = true;
        setIsOnline(false);
        setOfflineSyncState('offline_queued');
        return;
      }

      if (dbSyncTimerRef.current) window.clearTimeout(dbSyncTimerRef.current);
      dbSyncTimerRef.current = window.setTimeout(() => {
        void runAuthProgressSync({ showSuccessBanner: false });
      }, 3500);
    });
    return () => {
      unsub();
      if (dbSyncTimerRef.current) {
        window.clearTimeout(dbSyncTimerRef.current);
        dbSyncTimerRef.current = null;
      }
    };
  }, [hydrated, authState.user?.id, authState.user?.role, adminWorkspaceMode, runAuthProgressSync]);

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

    let timer: ReturnType<typeof setTimeout> | null = null;
    let activeRunCancelled = false;

    const scheduleAutoSync = () => {
      stateRevisionRef.current += 1;
      activeRunCancelled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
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
      timer = setTimeout(() => {
        timer = null;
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
              markSkipNextAutoSync();
              postState.importBackup(payloadToApply, 'replace');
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
      const changed =
        state.words !== prev.words ||
        state.folders !== prev.folders ||
        state.trash !== prev.trash ||
        state.dictationProgress !== prev.dictationProgress ||
        state.streak !== prev.streak ||
        state.customLessons !== prev.customLessons ||
        state.dailyGoal !== prev.dailyGoal ||
        state.quizStats !== prev.quizStats ||
        state.airCombatStats !== prev.airCombatStats ||
        state.examHistory !== prev.examHistory ||
        state.examMistakes !== prev.examMistakes ||
        state.teacherSettings !== prev.teacherSettings ||
        state.deletedItems !== prev.deletedItems ||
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

    const handleOnlineRetry = () => {
      scheduleAutoSync();
    };
    window.addEventListener('online', handleOnlineRetry);

    return () => {
      activeRunCancelled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener('online', handleOnlineRetry);
      unsubscribe();
    };
  }, [hydrated]);

  const handleLoginSuccess = useCallback(
    (user: PublicAuthUser, storageMode: StorageBackendMode) => {
      setAdminWorkspaceMode('admin');
      useWordNestStore.getState().setActivePlanTier(resolveEffectivePlanTier(user));
      setAuthState({ checking: false, user, storageMode, deviceEvicted: false });
      void hydrateUserProgressFromDb(user);
      showToast(`Chào mừng ${user.displayName} quay lại WordNest!`, 'success');
    },
    [hydrateUserProgressFromDb, showToast]
  );

  const handleLogout = useCallback(async () => {
    try {
      if (authState.user?.role !== 'admin' || adminWorkspaceMode === 'learner') {
        const payload = useWordNestStore.getState().exportBackup();
        await fetch('/api/auth/progress', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payload }),
        }).catch(() => {});
      }
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      authSyncedUserIdRef.current = null;
      setAuthState((prev) => ({ ...prev, checking: false, user: null }));
      if (activeTab === 'admin') setActiveTab('home');
    }
  }, [activeTab, adminWorkspaceMode, authState.user?.role, setActiveTab]);

  return {
    authState,
    setAuthState,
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
