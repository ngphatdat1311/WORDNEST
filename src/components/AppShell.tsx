'use client';

import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { MotionConfig } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  Flame,
  GraduationCap,
  Headphones,
  HelpCircle,
  Home,
  Loader2,
  LogOut,
  Moon,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { PublicAuthUser, StorageBackendMode } from '@/lib/auth-db.server';
import { resolveSupabaseEndpoints, syncTwoWayWithSupabase } from '@/lib/cloud-sync';
import {
  consumeSkipNextAutoSync,
  markSkipNextAutoSync,
  runSerializedCloudSync,
} from '@/lib/sync-coordinator';
import { CURATED_LESSONS_META } from '@/lib/curated-lessons-meta';
import { extractYoutubeId } from '@/lib/dictation-engine';
import { resolveTourIdForTab, type GuidedTourId } from '@/lib/guided-tour';
import { getLessonSegmentCount } from '@/lib/lesson-loader';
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
import { getEffectiveStreakCount, isSrsDue } from '@/lib/srs';
import { mergeWordNestBackups } from '@/lib/sync-merge';
import { useWordNestStore } from '@/store/useWordNestStore';
import { DictationLesson, NavTab } from '@/types/wordnest';
import { CommandPalette } from './CommandPalette';
import { ErrorBoundary } from './ErrorBoundary';
import { HomeView } from './HomeView';
import { LoginGate } from './LoginGate';
import { OfflineStatusBanner } from './OfflineStatusBanner';
import { SplashIntro } from './SplashIntro';
import { UpdateNoticeModal, useAppUpdater } from './UpdateNoticeModal';
import { WordLookupPopover } from './WordLookupPopover';

function TabLoadingFallback() {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-2.5" style={{ color: 'var(--text3)' }}>
      <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-text)' }} />
      <span className="text-xs font-medium">Đang tải...</span>
    </div>
  );
}

// Code-split secondary views so initial load only ships AppShell + HomeView
const DictationView = dynamic(
  () => import('./DictationView').then((m) => ({ default: m.DictationView })),
  { ssr: false, loading: () => <TabLoadingFallback /> }
);
const ExamView = dynamic(
  () => import('./ExamView').then((m) => ({ default: m.ExamView })),
  { ssr: false, loading: () => <TabLoadingFallback /> }
);
const VocabHubView = dynamic(
  () => import('./VocabHubView').then((m) => ({ default: m.VocabHubView })),
  { ssr: false, loading: () => <TabLoadingFallback /> }
);
const ProgressView = dynamic(
  () => import('./ProgressView').then((m) => ({ default: m.ProgressView })),
  { ssr: false, loading: () => <TabLoadingFallback /> }
);
const AdminPortalShell = dynamic(
  () => import('./AdminPortalShell').then((m) => ({ default: m.AdminPortalShell })),
  { ssr: false, loading: () => <TabLoadingFallback /> }
);
const OnboardingWizard = dynamic(
  () => import('./OnboardingWizard').then((m) => ({ default: m.OnboardingWizard })),
  { ssr: false }
);
const GuidedTourOverlay = dynamic(
  () => import('./GuidedTourOverlay').then((m) => ({ default: m.GuidedTourOverlay })),
  { ssr: false }
);
const QuickHelpModal = dynamic(
  () => import('./QuickHelpModal').then((m) => ({ default: m.QuickHelpModal })),
  { ssr: false }
);
const AccountProfileModal = dynamic(
  () => import('./AccountProfileModal').then((m) => ({ default: m.AccountProfileModal })),
  { ssr: false }
);

// Prefetch dynamic tab chunks on hover / idle so tab switching feels instant (0ms)
const prefetchedTabs = new Set<NavTab>();
function prefetchTabView(tab: NavTab): void {
  if (tab === 'home' || prefetchedTabs.has(tab)) return;
  prefetchedTabs.add(tab);
  switch (tab) {
    case 'exam':
      void import('./ExamView');
      break;
    case 'dictation':
      void import('./DictationView');
      break;
    case 'flashcard':
    case 'quiz':
    case 'spelling':
    case 'game':
    case 'wordlist':
    case 'add':
      void import('./VocabHubView');
      break;
    case 'progress':
      void import('./ProgressView');
      break;
  }
}

function WordNestLogo({ size = 34 }: { size?: number }) {
  const gradId = `wnLogoGrad-${useId().replace(/:/g, '')}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 rounded-[9px] shadow-xs"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#9C7F57" />
          <stop offset="1" stopColor="#6E5538" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="24" fill={`url(#${gradId})`} />
      <path
        d="M22 36 C22 31 33 29 50 33 C67 29 78 31 78 36 L78 67 C78 62 67 60 50 64 C33 60 22 62 22 67 Z"
        fill="#FDFAF5"
      />
      <path d="M50 33 L50 64" stroke="#D8D0C0" strokeWidth="1.6" />
      <path
        d="M30 41 L42 38.5 M30 48 L42 46 M30 55 L41 53.5"
        stroke="#C8BFA8"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M70 41 L58 38.5 M70 48 L58 46 M70 55 L59 53.5"
        stroke="#C8BFA8"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M50 26 C45 21 46 14 53 11 C56 17 54 24 50 26 Z" fill="#8FAE7A" />
      <path d="M50 26 C54 22 55 17 53 12" stroke="#6F8F5C" strokeWidth="0.8" fill="none" />
    </svg>
  );
}

interface CapturedWordItem {
  word: string;
  pageUrl?: string;
  ts?: number;
}

interface DesktopExtensionBridge {
  drainPending?: () => Promise<CapturedWordItem[]>;
  onCapture?: (cb: (item: CapturedWordItem) => void) => () => void;
}

function subscribeHydration(cb: () => void) {
  return useWordNestStore.persist.onFinishHydration(cb);
}

function useStoreHydrated(): boolean {
  return useSyncExternalStore(
    subscribeHydration,
    () => useWordNestStore.persist.hasHydrated(),
    () => false
  );
}

const VOCAB_TABS: NavTab[] = ['flashcard', 'wordlist', 'quiz', 'spelling', 'game', 'add'];
const VALID_TABS: NavTab[] = [
  'home',
  'dictation',
  'exam',
  'flashcard',
  'quiz',
  'spelling',
  'game',
  'wordlist',
  'add',
  'progress',
  'admin',
];

export function AppShell() {
  const activeTab = useWordNestStore((s) => s.activeTab);
  const activeDictationLessonId = useWordNestStore((s) => s.activeDictationLessonId);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const theme = useWordNestStore((s) => s.theme);
  const toggleTheme = useWordNestStore((s) => s.toggleTheme);
  const effectiveStreak = useWordNestStore((s) => getEffectiveStreakCount(s.streak));
  const srsDueCount = useWordNestStore((s) => {
    let count = 0;
    for (const w of s.words) {
      if (!w.suspended && isSrsDue(w)) count++;
    }
    return count;
  });
  const hasStarterActivity = useWordNestStore(
    (s) =>
      s.streak.count > 0 ||
      s.folders.length > 0 ||
      Object.keys(s.dictationProgress).length > 0
  );
  const toast = useWordNestStore((s) => s.toast);
  const clearToast = useWordNestStore((s) => s.clearToast);
  const addCustomLesson = useWordNestStore((s) => s.addCustomLesson);
  const openDictationLesson = useWordNestStore((s) => s.openDictationLesson);
  const onboardingCompleted = useWordNestStore((s) => s.onboardingCompleted);
  const markTourSeen = useWordNestStore((s) => s.markTourSeen);
  const showToast = useWordNestStore((s) => s.showToast);
  const hydrated = useStoreHydrated();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickHelpOpen, setQuickHelpOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [activeTourId, setActiveTourId] = useState<GuidedTourId | null>(null);
  const [quickLookupWord, setQuickLookupWord] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [offlineSyncState, setOfflineSyncState] = useState<OfflineSyncVisualState>('idle');
  const [offlineSyncMeta, setOfflineSyncMeta] = useState<OfflineSyncMeta>(() => readOfflineSyncMeta());
  const skipNextDbSyncRef = useRef(false);
  const wasOfflineRef = useRef(false);
  const syncSuccessHideTimerRef = useRef<number | null>(null);
  const [extensionInbox, setExtensionInbox] = useState<CapturedWordItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.sessionStorage.getItem('wn_extension_inbox_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const extensionInboxRef = useRef<CapturedWordItem[]>(extensionInbox);
  useEffect(() => {
    extensionInboxRef.current = extensionInbox;
    try {
      if (extensionInbox.length > 0) {
        window.sessionStorage.setItem('wn_extension_inbox_v1', JSON.stringify(extensionInbox.slice(0, 100)));
      } else {
        window.sessionStorage.removeItem('wn_extension_inbox_v1');
      }
    } catch {
      // Ignore storage errors
    }
  }, [extensionInbox]);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [onboardingForcedOpen, setOnboardingForcedOpen] = useState(false);
  const [onboardingInitialMode, setOnboardingInitialMode] = useState<'welcome' | 'test'>('welcome');
  const updater = useAppUpdater(hydrated);

  // ═══ CINEMATIC LAUNCH SPLASH INTRO (plays once per app/tab session) ═══
  const [splashOpen, setSplashOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem('wn_splash_seen_v1') !== '1';
    } catch {
      return true;
    }
  });
  const handleSplashFinish = React.useCallback(() => {
    setSplashOpen(false);
    try {
      window.sessionStorage.setItem('wn_splash_seen_v1', '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  // ═══ STRICT INVITE-ONLY AUTH GATE (Cloudflare D1 / Local File DB) ═══
  const [authState, setAuthState] = useState<{
    checking: boolean;
    user: PublicAuthUser | null;
    storageMode: StorageBackendMode;
    deviceEvicted?: boolean;
  }>({ checking: true, user: null, storageMode: 'local_file', deviceEvicted: false });
  // Admin lands in Admin Portal by default, and can switch into full Learner Workspace anytime
  const [adminWorkspaceMode, setAdminWorkspaceMode] = useState<'admin' | 'learner'>('admin');
  const authSyncedUserIdRef = useRef<string | null>(null);
  const dbSyncTimerRef = useRef<number | null>(null);

  const hydrateUserProgressFromDb = React.useCallback(async (user: PublicAuthUser, allowAdmin = false) => {
    if (user.role === 'admin' && !allowAdmin) return;
    if (authSyncedUserIdRef.current === user.id) return;
    authSyncedUserIdRef.current = user.id;
    try {
      const prevUid = typeof window !== 'undefined' ? window.localStorage.getItem('wn_last_auth_uid') : null;
      const isFirstUpgradeLogin = !prevUid;
      const isAccountSwitch = Boolean(prevUid && prevUid !== user.id);

      const storeBefore = useWordNestStore.getState();
      const localBeforeCount =
        storeBefore.words.length + storeBefore.examHistory.length + storeBefore.customLessons.length;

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
              airCombatStats: { gamesPlayed: 0, bestScore: 0, bestWave: 0, bestWpm: 0, totalDestroyed: 0 },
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
  }, [showToast]);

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
          setSplashOpen(false);
          setOnboardingDismissed(true);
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

  const runAuthProgressSync = React.useCallback(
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
  // For Admin, syncs when Admin is actively using the Learner Workspace mode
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

  // Prevent non-admin users from landing on /?tab=admin
  useEffect(() => {
    if (activeTab === 'admin' && authState.user && authState.user.role !== 'admin') {
      setActiveTab('home');
    }
  }, [activeTab, authState.user, setActiveTab]);

  const handleLoginSuccess = React.useCallback(
    (user: PublicAuthUser, storageMode: StorageBackendMode) => {
      setAdminWorkspaceMode('admin');
      useWordNestStore.getState().setActivePlanTier(resolveEffectivePlanTier(user));
      setAuthState({ checking: false, user, storageMode, deviceEvicted: false });
      void hydrateUserProgressFromDb(user);
      showToast(`Chào mừng ${user.displayName} quay lại WordNest!`, 'success');
    },
    [hydrateUserProgressFromDb, showToast]
  );

  const handleLogout = React.useCallback(async () => {
    try {
      // Flush latest progress before logging out (when learner, or when Admin used Learner mode)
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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOpenOnboarding = (event: Event) => {
      const detail = (event as CustomEvent<{ startAtTest?: boolean }>).detail;
      setOnboardingInitialMode(detail?.startAtTest ? 'test' : 'welcome');
      setOnboardingDismissed(false);
      setOnboardingForcedOpen(true);
    };
    const onStartTour = (event: Event) => {
      const detail = (event as CustomEvent<{ tourId?: GuidedTourId }>).detail;
      const nextTour = detail?.tourId || resolveTourIdForTab(useWordNestStore.getState().activeTab);
      setActiveTourId(nextTour);
    };
    window.addEventListener('wordnest:open-onboarding', onOpenOnboarding);
    window.addEventListener('wordnest:start-tour', onStartTour);
    return () => {
      window.removeEventListener('wordnest:open-onboarding', onOpenOnboarding);
      window.removeEventListener('wordnest:start-tour', onStartTour);
    };
  }, []);

  const shouldShowOnboarding =
    hydrated &&
    !splashOpen &&
    Boolean(authState.user) &&
    authState.user?.role !== 'admin' &&
    (onboardingForcedOpen ||
      (!onboardingCompleted && !onboardingDismissed && !hasStarterActivity));

  const historyInitRef = useRef(false);
  const isPoppingHistoryRef = useRef(false);
  const skipNextAutoSyncRef = useRef(false);
  const stateRevisionRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Global Command Palette shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => {
          if (open) return false;
          // Do not stack CommandPalette over another open modal dialog
          if (document.querySelector('[role="dialog"]')) return false;
          return true;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hydrated]);

  // Chrome Extension Bridge (supports BOTH Electron IPC 127.0.0.1:51789 & Web postMessage)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;

    const pushToInbox = (incoming: CapturedWordItem[]) => {
      if (!incoming.length) return;
      const existing = extensionInboxRef.current;
      const merged = [...existing];
      const newlyAdded: CapturedWordItem[] = [];
      for (const item of incoming) {
        const clean = String(item?.word || '').trim();
        if (!clean) continue;
        if (!merged.some((x) => x.word.toLowerCase() === clean.toLowerCase())) {
          const entry: CapturedWordItem = {
            word: clean,
            pageUrl: item.pageUrl,
            ts: item.ts || Date.now(),
          };
          merged.push(entry);
          newlyAdded.push(entry);
        }
      }
      if (newlyAdded.length > 0) {
        extensionInboxRef.current = merged;
        setExtensionInbox(merged);
        showToast(
          newlyAdded.length === 1
            ? `Tiện ích Chrome vừa gửi từ "${newlyAdded[0].word}" vào hộp thư!`
            : `Tiện ích Chrome vừa gửi ${newlyAdded.length} từ mới vào hộp thư!`,
          'default'
        );
      }
    };

    // 1. Web bridge (extension/content-bridge.js)
    const onWindowMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data as { source?: string; type?: string; words?: CapturedWordItem[] } | null;
      if (data?.source === 'wordnest-extension' && data.type === 'PENDING_WORDS' && Array.isArray(data.words)) {
        pushToInbox(data.words);
      }
    };
    window.addEventListener('message', onWindowMessage);
    // Request any words captured before React finished hydrating
    window.postMessage(
      { source: 'wordnest-page', type: 'REQUEST_PENDING_WORDS' },
      window.location.origin
    );

    // 2. Electron Desktop IPC bridge
    const desktopExt = (window as unknown as { wordnestDesktop?: { extension?: DesktopExtensionBridge } })
      .wordnestDesktop?.extension;
    let unsubDesktop: (() => void) | undefined;
    if (desktopExt) {
      desktopExt.drainPending?.().then((items) => {
        if (Array.isArray(items) && items.length) pushToInbox(items);
      }).catch(() => {});
      unsubDesktop = desktopExt.onCapture?.((item) => {
        pushToInbox([item]);
      });
    }

    return () => {
      window.removeEventListener('message', onWindowMessage);
      unsubDesktop?.();
    };
  }, [hydrated, showToast]);

  const consumeExtensionWord = (word: string) => {
    const next = extensionInboxRef.current.filter(
      (x) => x.word.toLowerCase() !== word.toLowerCase()
    );
    extensionInboxRef.current = next;
    setExtensionInbox(next);
    if (typeof window !== 'undefined') {
      window.postMessage(
        { source: 'wordnest-page', type: 'CONSUME_WORD', word },
        window.location.origin
      );
    }
  };

  // Sync activeTab & activeDictationLessonId with Browser History API
  // Enables native Chrome/Safari Back & Forward buttons + 2-finger trackpad swipe!
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;

    const buildUrl = (tab: NavTab, lessonId: string | null) => {
      const qs = new URLSearchParams();
      if (tab !== 'home') qs.set('tab', tab);
      if (tab === 'dictation' && lessonId) qs.set('lesson', lessonId);
      const qStr = qs.toString();
      return qStr ? `${window.location.pathname}?${qStr}` : window.location.pathname;
    };

    if (!historyInitRef.current) {
      historyInitRef.current = true;
      const params = new URLSearchParams(window.location.search);
      // Skip overwriting if ?yt= deep-link is being handled below
      if (!params.get('yt')) {
        const urlTab = params.get('tab') as NavTab | null;
        const urlLesson = params.get('lesson');
        if (urlTab && VALID_TABS.includes(urlTab)) {
          const targetLesson = urlTab === 'dictation' ? urlLesson : null;
          if (urlTab !== activeTab || targetLesson !== activeDictationLessonId) {
            isPoppingHistoryRef.current = true;
            useWordNestStore.setState({
              activeTab: urlTab,
              activeDictationLessonId: targetLesson,
            });
          }
          window.history.replaceState(
            { tab: urlTab, lessonId: targetLesson },
            '',
            buildUrl(urlTab, targetLesson)
          );
          return;
        }
        window.history.replaceState(
          { tab: activeTab, lessonId: activeDictationLessonId },
          '',
          buildUrl(activeTab, activeDictationLessonId)
        );
      }
      return;
    }

    if (isPoppingHistoryRef.current) {
      isPoppingHistoryRef.current = false;
      return;
    }

    const nextUrl = buildUrl(activeTab, activeDictationLessonId);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    const currentState = window.history.state as { tab?: NavTab; lessonId?: string | null } | null;
    if (
      nextUrl === currentUrl &&
      currentState?.tab === activeTab &&
      (currentState?.lessonId ?? null) === (activeDictationLessonId ?? null)
    ) {
      return;
    }
    if (nextUrl === currentUrl) {
      window.history.replaceState(
        { tab: activeTab, lessonId: activeDictationLessonId },
        '',
        nextUrl
      );
      return;
    }
    window.history.pushState(
      { tab: activeTab, lessonId: activeDictationLessonId },
      '',
      nextUrl
    );
  }, [hydrated, activeTab, activeDictationLessonId]);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const onPopState = (e: PopStateEvent) => {
      const state = e.state as { tab?: NavTab; lessonId?: string | null } | null;
      let nextTab: NavTab;
      let nextLesson: string | null;
      if (state?.tab && VALID_TABS.includes(state.tab)) {
        nextTab = state.tab;
        nextLesson = state.tab === 'dictation' ? (state.lessonId ?? null) : null;
      } else {
        const params = new URLSearchParams(window.location.search);
        const rawTab = params.get('tab') as NavTab | null;
        nextTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'home';
        nextLesson = nextTab === 'dictation' ? params.get('lesson') : null;
      }
      const cur = useWordNestStore.getState();
      if (cur.activeTab !== nextTab || cur.activeDictationLessonId !== nextLesson) {
        isPoppingHistoryRef.current = true;
        useWordNestStore.setState({
          activeTab: nextTab,
          activeDictationLessonId: nextLesson,
        });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme, hydrated]);

  // Reset scroll position and clear stale nav button focus when switching tabs or opening/closing a lesson
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl.closest('aside, header, nav')) {
      activeEl.blur();
    }
  }, [activeTab, activeDictationLessonId, hydrated]);

  // Register PWA Offline Service Worker (Web/PWA only — never inside Electron Desktop, M-5!)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const isDesktop = Boolean((window as unknown as { wordnestDesktop?: unknown }).wordnestDesktop);
    if ('serviceWorker' in navigator && !isDesktop) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const onQuotaError = () => {
      showToast(
        'Bộ nhớ trình duyệt gần đầy (5MB)! Hãy xuất file sao lưu JSON hoặc xóa bớt bài nghe tự thêm.',
        'error'
      );
    };
    window.addEventListener('wordnest:storage-quota-error', onQuotaError);
    return () => window.removeEventListener('wordnest:storage-quota-error', onQuotaError);
  }, [hydrated, showToast]);

  // Idle-time background prefetch of the 3 most-used tabs so first click opens with zero spinner
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const warmCoreTabs = () => {
      prefetchTabView('exam');
      prefetchTabView('dictation');
      prefetchTabView('flashcard');
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warmCoreTabs, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(warmCoreTabs, 1200);
    return () => clearTimeout(t);
  }, [hydrated]);

  // Background debounced Conflict-Free Two-Way Auto Cloud Sync (revision-safe & serialized!)
  // Auto-sync via imperative Zustand store subscription (zero AppShell React re-renders on store edits)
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
          // Always persist rotated single-use refresh tokens & session-expiry notices even if
          // local state changed mid-flight.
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

    // Initial background sync shortly after hydration when auto-sync is enabled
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

  // Deep-link support for Zalo quick-share: https://wordnest.app/?yt=VIDEO_ID
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ytParam = params.get('yt');
    if (!ytParam) return;
    const vid = extractYoutubeId(ytParam);
    if (!vid) return;

    // Clean query param from URL bar while preserving history state metadata
    const cleanUrl = window.location.pathname;
    window.history.replaceState(
      { tab: activeTab, lessonId: activeDictationLessonId },
      '',
      cleanUrl
    );

    const existing = [...useWordNestStore.getState().customLessons, ...CURATED_LESSONS_META].find(
      (l) => l.youtubeId === vid
    );
    if (existing && (!existing.isCustom || getLessonSegmentCount(existing) > 0)) {
      openDictationLesson(existing.id);
      return;
    }

    const controller = new AbortController();
    showToast('Đang tải video YouTube được chia sẻ...', 'default');
    fetch(`/api/youtube/transcript?url=${encodeURIComponent(vid)}`, {
      signal: controller.signal,
    })
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (!r.ok || !data || data.error) {
          showToast(data?.error || 'Không tải được video chia sẻ', 'error');
          return;
        }
        const lesson: DictationLesson = {
          id: `yt_${vid}`,
          youtubeId: vid,
          sourceType: 'youtube',
          title: data.title || `YouTube (${vid})`,
          channel: data.channel || 'YouTube',
          category: 'custom',
          level: 'medium',
          durationSec: data.durationSec || 120,
          thumbnail: data.thumbnail || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          segments: Array.isArray(data.segments) ? data.segments : [],
          isCustom: true,
          addedAt: new Date().toISOString(),
        };
        addCustomLesson(lesson);
        openDictationLesson(lesson.id);
        showToast(`Đã mở video chia sẻ (${lesson.segments.length} câu)!`, 'success');
      })
      .catch((err) => {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        showToast('Lỗi tải video chia sẻ', 'error');
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const isVocabTab = VOCAB_TABS.includes(activeTab);

  // Streamlined 5-item primary navigation (zero clutter on both Desktop & Mobile)
  const primaryNavItems: Array<{
    id: NavTab;
    testId: string;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    match: boolean;
    badge?: string;
  }> = [
    {
      id: 'home',
      testId: 'nav-home',
      label: 'Hôm nay',
      subtitle: 'Bàn học & mục tiêu',
      icon: Home,
      match: activeTab === 'home',
    },
    {
      id: 'flashcard',
      testId: 'nav-vocab',
      label: 'Từ vựng',
      subtitle: 'Ôn thẻ · Bộ sẵn · Luyện nhanh',
      icon: BookOpen,
      match: isVocabTab,
      badge: srsDueCount > 0 ? String(srsDueCount) : undefined,
    },
    {
      id: 'exam',
      testId: 'nav-exam',
      label: 'Luyện đề',
      subtitle: 'Đề thực chiến & Cô My',
      icon: GraduationCap,
      match: activeTab === 'exam',
    },
    {
      id: 'dictation',
      testId: 'nav-dictation',
      label: 'Nghe video',
      subtitle: 'Nghe chép & nói nhại',
      icon: Headphones,
      match: activeTab === 'dictation',
    },
    {
      id: 'progress',
      testId: 'nav-progress',
      label: 'Tiến độ',
      subtitle: 'Kết quả & cài đặt học',
      icon: BarChart3,
      match: activeTab === 'progress',
    },
  ];

  // Prevent SSR/client hydration mismatch with Zustand localStorage persistence
  if (!hydrated || authState.checking) {
    return (
      <MotionConfig reducedMotion="user">
        <SplashIntro open={hydrated && splashOpen} onFinish={handleSplashFinish} />
        <div className="min-h-dvh flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-3 animate-pulse">
            <WordNestLogo size={48} />
            <span
              className="font-serif-display text-lg font-semibold"
              style={{ color: 'var(--accent-text)' }}
            >
              WordNest
            </span>
          </div>
        </div>
      </MotionConfig>
    );
  }

  // Hard Auth Lock Gate: Invite-only Login (ZERO public sign-up!)
  if (!authState.user) {
    const isPreAuthDevice =
      typeof window !== 'undefined' && !window.localStorage.getItem('wn_last_auth_uid');
    const st = useWordNestStore.getState();
    const hasRealLegacyProgress =
      isPreAuthDevice &&
      (st.onboardingCompleted ||
        st.examHistory.length > 0 ||
        st.customLessons.length > 0 ||
        st.streak.count > 0 ||
        st.words.length > 0 ||
        st.words.some((w) => w.seen > 0));
    const legacySummary = hasRealLegacyProgress
      ? {
          wordsCount: st.words.length,
          examsCount: st.examHistory.length,
          lessonsCount: st.customLessons.length,
        }
      : null;
    return (
      <MotionConfig reducedMotion="user">
        <SplashIntro open={hydrated && splashOpen} onFinish={handleSplashFinish} />
        <LoginGate
          theme={theme}
          onToggleTheme={toggleTheme}
          legacyDataSummary={legacySummary}
          noticeBanner={
            authState.deviceEvicted
              ? 'Tài khoản của bạn vừa đăng nhập trên thiết bị thứ 3 (giới hạn tối đa 2 thiết bị cùng lúc). Thiết bị này đã tự động đăng xuất để bảo vệ tiến độ học.'
              : null
          }
          onLoginSuccess={handleLoginSuccess}
        />
      </MotionConfig>
    );
  }

  const currentUser = authState.user;

  // Dedicated Admin Workspace (default for Admin; can toggle into full Learner Workspace anytime)
  if (currentUser.role === 'admin' && adminWorkspaceMode === 'admin') {
    return (
      <MotionConfig reducedMotion="user">
        <SplashIntro open={hydrated && splashOpen} onFinish={handleSplashFinish} />
        <AdminPortalShell
          currentUser={currentUser}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          onEnterLearnerMode={() => {
            setAdminWorkspaceMode('learner');
            void hydrateUserProgressFromDb(currentUser, true);
          }}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <SplashIntro open={hydrated && splashOpen} onFinish={handleSplashFinish} />
    <div className="min-h-dvh flex flex-col lg:flex-row">
      {/* ═══ DESKTOP SIDEBAR (>= lg) ═══ */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r z-30"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {/* Brand */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="w-full h-16 px-5 flex items-center gap-3 border-b cursor-pointer text-left"
          style={{ borderColor: 'var(--border)' }}
        >
          <WordNestLogo size={34} />
          <div>
            <div
              className="font-serif-display font-semibold text-lg leading-none"
              style={{ color: 'var(--accent-text)' }}
            >
              WordNest
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
              Học tiếng Anh
            </div>
          </div>
        </button>

        {/* Admin Return-to-Console Switcher (when Admin is using Learner Workspace) */}
        {currentUser.role === 'admin' && (
          <div className="px-3 pt-3">
            <button
              type="button"
              data-testid="back-to-admin-portal-btn"
              onClick={() => setAdminWorkspaceMode('admin')}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 shadow-xs"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>Quay lại Cổng Admin</span>
            </button>
          </div>
        )}

        {/* Quick Search Trigger (Ctrl+K) */}
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text3)',
            }}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Tìm nhanh từ / bài...</span>
            </span>
            <kbd
              className="text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Primary 5-Item Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Điều hướng chính" data-testid="desktop-primary-nav">
          {primaryNavItems.map((item) => {
            const Icon = item.icon;
            const active = item.match;
            return (
              <button
                key={item.testId}
                type="button"
                data-testid={item.testId}
                aria-current={active ? 'page' : undefined}
                onPointerEnter={() => prefetchTabView(item.id)}
                onFocus={() => prefetchTabView(item.id)}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                  active ? 'font-semibold' : 'font-medium hover:bg-black/[0.025]'
                }`}
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className="w-4.5 h-4.5 shrink-0"
                    style={{ color: active ? 'var(--accent-text)' : 'var(--text3)' }}
                  />
                  <span className="min-w-0">
                    <span className="block text-[14px] leading-tight truncate">{item.label}</span>
                    <span
                      className="block text-[11px] font-normal leading-tight mt-0.5 truncate"
                      style={{ color: active ? 'var(--accent-text)' : 'var(--text3)', opacity: active ? 0.85 : 1 }}
                    >
                      {item.subtitle}
                    </span>
                  </span>
                </span>
                {item.badge && (
                  <span
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0 tabular-nums"
                    style={{
                      backgroundColor: active ? 'var(--card)' : 'var(--bg2)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Minimized Update Pill when a new version is available */}
        {updater.hasAvailableUpdate && !updater.modalOpen && (
          <div className="px-3 pb-2">
            <button
              type="button"
              onClick={() => updater.setModalOpen(true)}
              className="w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-all hover:opacity-90 cursor-pointer"
              style={{
                backgroundColor: 'var(--green-soft)',
                borderColor: 'var(--green-border)',
                color: 'var(--green-text)',
              }}
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold truncate">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Có bản mới v{updater.state.latestVersion}</span>
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[var(--green)] text-white shrink-0">
                Xem
              </span>
            </button>
          </div>
        )}

        {/* Footer Controls */}
        <div
          className="p-3 border-t space-y-2.5"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <button
              type="button"
              data-testid="desktop-account-profile-btn"
              onClick={() => setAccountModalOpen(true)}
              className="flex-1 flex items-center gap-2.5 min-w-0 p-1.5 -m-1 rounded-xl text-left transition-colors hover:bg-black/[0.04] cursor-pointer"
              title="Mở Hồ sơ & Cài đặt tài khoản"
              aria-label="Mở Hồ sơ và Cài đặt tài khoản"
            >
              <div
                className="w-8 h-8 rounded-full border flex items-center justify-center text-xs font-semibold shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border2)',
                  color: 'var(--accent-text)',
                }}
              >
                {(currentUser.displayName || currentUser.username || 'H').trim().charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate" data-testid="sidebar-user-display-name">
                  {currentUser.displayName}
                </div>
                <div className="text-[10.5px] truncate" style={{ color: 'var(--text3)' }}>
                  Hồ sơ &amp; Cài đặt
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors hover:opacity-80 shrink-0"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border"
              style={{
                backgroundColor: 'var(--bg2)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              <Flame className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
              {effectiveStreak} ngày
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="desktop-quick-help-btn"
                onClick={() => setQuickHelpOpen(true)}
                className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg2)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent-text)',
                }}
                title="Hướng dẫn nhanh & Chỉ tay trên màn hình"
                aria-label="Mở hướng dẫn nhanh"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg2)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent-text)',
                }}
                aria-label="Đổi giao diện sáng/tối"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div
            className="pt-2 border-t flex items-center justify-between text-[11px] font-medium px-1"
            style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
          >
            <Link href="/gioi-thieu" className="hover:underline">
              Giới thiệu
            </Link>
            <Link href="/bang-gia" className="hover:underline">
              Bảng giá
            </Link>
            <Link href="/huong-dan" className="hover:underline">
              Hướng dẫn
            </Link>
          </div>
        </div>
      </aside>

      {/* ═══ MOBILE STICKY TOP HEADER (< lg) ═══ */}
      <header
        className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b flex items-center justify-between backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--card) 92%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <WordNestLogo size={30} />
          <span
            className="font-serif-display font-semibold text-lg"
            style={{ color: 'var(--accent-text)' }}
          >
            WordNest
          </span>
        </button>

        <div className="flex items-center gap-2">
          {currentUser.role === 'admin' && (
            <button
              type="button"
              onClick={() => setAdminWorkspaceMode('admin')}
              className="px-2.5 h-8 rounded-xl text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
              aria-label="Quay lại Cổng Admin"
            >
              <Shield className="w-3.5 h-3.5" />
              Admin
            </button>
          )}
          {updater.hasAvailableUpdate && !updater.modalOpen && (
            <button
              type="button"
              onClick={() => updater.setModalOpen(true)}
              className="px-2 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: 'var(--green-soft)',
                borderColor: 'var(--green-border)',
                color: 'var(--green-text)',
              }}
              aria-label="Xem bản cập nhật mới"
            >
              <Sparkles className="w-3 h-3" />
              v{updater.state.latestVersion}
            </button>
          )}

          <button
            type="button"
            data-testid="mobile-quick-help-btn"
            onClick={() => setQuickHelpOpen(true)}
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--accent-text)',
            }}
            aria-label="Mở hướng dẫn nhanh"
            title="Hướng dẫn nhanh"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
            aria-label="Tìm nhanh từ và bài nghe"
          >
            <Search className="w-4 h-4" />
          </button>

          {activeTab !== 'home' && (
            <div
              className="inline-flex items-center gap-1 px-2.5 h-9 rounded-full text-xs font-semibold border"
              style={{
                backgroundColor: 'var(--bg2)',
                borderColor: 'var(--border)',
                color: 'var(--text2)',
              }}
            >
              <Flame className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
              {effectiveStreak}
            </div>
          )}

          <button
            type="button"
            data-testid="mobile-account-profile-btn"
            onClick={() => setAccountModalOpen(true)}
            className="w-9 h-9 rounded-full border flex items-center justify-center text-xs font-bold cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border2)',
              color: 'var(--accent-text)',
            }}
            aria-label="Mở Hồ sơ và Cài đặt tài khoản"
            title="Hồ sơ & Cài đặt tài khoản"
          >
            {(currentUser.displayName || currentUser.username || 'H').trim().charAt(0).toUpperCase()}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--accent-text)',
            }}
            aria-label="Đổi chế độ sáng tối"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* ═══ MAIN CONTENT CANVAS ═══ */}
      <main className="flex-1 min-w-0 lg:pl-64 pb-24 lg:pb-12">
        <div
          className={`mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 ${
            activeTab === 'dictation' || activeTab === 'game' || activeTab === 'exam' || activeTab === 'admin'
              ? 'max-w-6xl'
              : activeTab === 'home' || isVocabTab
                ? 'max-w-5xl'
                : 'max-w-4xl'
          }`}
        >
          {/* Offline-First Resilience & Reconnect Sync Status Banner */}
          <OfflineStatusBanner
            isOnline={isOnline}
            syncState={offlineSyncState}
            meta={offlineSyncMeta}
            onSyncNow={() => void runAuthProgressSync({ showSuccessBanner: true })}
            onDismissNotice={() => setOfflineSyncState('idle')}
          />

          {/* Chrome Extension Captured Words Inbox */}
          {extensionInbox.length > 0 && (
            <div
              className="mb-4 rounded-2xl px-4 py-3 border flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border2)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--accent-text)' }}>
                  <Sparkles className="w-3.5 h-3.5" />
                  Hộp thư tiện ích ({extensionInbox.length}):
                </span>
                {extensionInbox.slice(0, 6).map((item) => (
                  <button
                    key={item.word}
                    type="button"
                    onClick={() => {
                      setQuickLookupWord(item.word);
                      consumeExtensionWord(item.word);
                    }}
                    className="px-2.5 py-1 rounded-full border font-medium cursor-pointer transition-opacity hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                    title="Bấm để tra & lưu vào kho từ WordNest"
                  >
                    + {item.word}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  extensionInbox.forEach((item) => consumeExtensionWord(item.word));
                }}
                className="text-[11px] font-medium underline cursor-pointer"
                style={{ color: 'var(--text3)' }}
              >
                Xóa hàng đợi
              </button>
            </div>
          )}

          <ErrorBoundary key={isVocabTab ? 'vocab' : activeTab} onGoHome={() => setActiveTab('home')}>
            {activeTab === 'home' && <HomeView />}
            {isVocabTab && <VocabHubView />}
            {activeTab === 'dictation' && <DictationView />}
            {activeTab === 'exam' && <ExamView />}
            {activeTab === 'progress' && <ProgressView />}
          </ErrorBoundary>
        </div>
      </main>

      {paletteOpen && (
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onLookupWord={(w) => setQuickLookupWord(w)}
        />
      )}

      {quickLookupWord && (
        <WordLookupPopover
          word={quickLookupWord}
          onClose={() => setQuickLookupWord(null)}
        />
      )}

      {shouldShowOnboarding && currentUser.role !== 'admin' && (
        <OnboardingWizard
          key={onboardingInitialMode}
          open={shouldShowOnboarding}
          initialMode={onboardingInitialMode}
          onClose={() => {
            setOnboardingDismissed(true);
            setOnboardingForcedOpen(false);
            setOnboardingInitialMode('welcome');
          }}
        />
      )}

      {quickHelpOpen && (
        <QuickHelpModal
          open={quickHelpOpen}
          activeTourId={resolveTourIdForTab(activeTab)}
          onClose={() => setQuickHelpOpen(false)}
          onStartTour={(tourId) => setActiveTourId(tourId)}
          onStartPlacementTest={() => {
            setOnboardingInitialMode('test');
            setOnboardingDismissed(false);
            setOnboardingForcedOpen(true);
          }}
        />
      )}

      {accountModalOpen && (
        <AccountProfileModal
          open={accountModalOpen}
          user={currentUser}
          isOnline={isOnline}
          syncState={offlineSyncState}
          syncMeta={offlineSyncMeta}
          onClose={() => setAccountModalOpen(false)}
          onUserUpdated={(updatedUser) =>
            setAuthState((prev) => ({ ...prev, user: updatedUser }))
          }
          onSyncNow={() => void runAuthProgressSync({ showSuccessBanner: true })}
          onLogout={() => void handleLogout()}
        />
      )}

      {activeTourId && (
        <GuidedTourOverlay
          key={activeTourId}
          tourId={activeTourId}
          onComplete={(id) => {
            markTourSeen(id);
            setActiveTourId(null);
            showToast('Bạn đã hoàn thành hướng dẫn màn hình này!', 'success');
          }}
          onDismiss={(id) => {
            markTourSeen(id);
            setActiveTourId(null);
          }}
        />
      )}

      {/* ═══ MOBILE FIXED BOTTOM NAVIGATION BAR (< lg) ═══ */}
      <nav
        aria-label="Điều hướng di động"
        data-testid="mobile-primary-nav"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t pb-safe backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--card) 95%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {primaryNavItems.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.testId}
                type="button"
                data-testid={`mobile-${tab.testId}`}
                aria-current={tab.match ? 'page' : undefined}
                onPointerEnter={() => prefetchTabView(tab.id)}
                onClick={() => setActiveTab(tab.id)}
                className="relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors cursor-pointer"
                style={{ color: tab.match ? 'var(--accent-text)' : 'var(--text3)' }}
              >
                <div
                  className="relative px-3 py-1 rounded-full transition-colors"
                  style={{
                    backgroundColor: tab.match ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <Icon className="w-4.5 h-4.5" />
                  {tab.badge && (
                    <span
                      className="absolute -top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white flex items-center justify-center tabular-nums"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      {Number(tab.badge) > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </div>
                <span className={tab.match ? 'font-semibold' : ''}>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ═══ IN-APP UPDATE & WHAT'S NEW MODAL ═══ */}
      <UpdateNoticeModal
        open={updater.modalOpen}
        state={updater.state}
        onClose={() => updater.setModalOpen(false)}
        onPrimaryAction={() => void updater.triggerPrimaryAction()}
      />

      {/* ═══ GLOBAL TOAST & 5s UNDO TOAST ═══ */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:right-6 lg:translate-x-0 z-50 px-4 lg:px-0 w-max max-w-[92vw] lg:max-w-md pointer-events-none"
        >
          <div
            className="pointer-events-auto rounded-2xl px-4 py-2.5 shadow-xl border flex items-center gap-2.5 text-xs sm:text-sm font-medium"
            style={{
              backgroundColor:
                toast.tone === 'success'
                  ? 'var(--green)'
                  : toast.tone === 'error'
                    ? 'var(--red)'
                    : 'var(--text)',
              borderColor: 'transparent',
              color: toast.tone === 'default' ? 'var(--bg)' : '#fff',
            }}
          >
            <span className="leading-snug">{toast.message}</span>
            {toast.undoAction && (
              <button
                type="button"
                onClick={() => {
                  toast.undoAction?.();
                  clearToast();
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
              >
                <RotateCcw className="w-3 h-3" />
                Hoàn tác
              </button>
            )}
            <button
              type="button"
              onClick={clearToast}
              aria-label="Đóng thông báo"
              title="Đóng"
              className="p-1 -mr-1 rounded-lg opacity-75 hover:opacity-100 cursor-pointer shrink-0 transition-opacity"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
    </MotionConfig>
  );
}
