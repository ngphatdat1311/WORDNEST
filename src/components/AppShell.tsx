'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  BarChart3,
  BookOpen,
  GraduationCap,
  Headphones,
  Home,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  resolveCanvasContainerClass,
  VOCAB_HUB_MATCH_TABS,
} from '@/lib/app-navigation';
import { stopAllAudioChannels } from '@/lib/audio-coordinator';
import { PENDING_CHAT_CLASS_ID_STORAGE_KEY } from '@/lib/chat-types';
import { createGlobalPendingGradesFlusher } from '@/lib/exam-grading-client';
import { computeJourneySummary } from '@/lib/game-journey';
import { resolveTourIdForTab, type GuidedTourId } from '@/lib/guided-tour-types';
import { getEffectiveStreakCount, isSrsDue } from '@/lib/srs';
import { useStoreHydrated, useWordNestStore } from '@/store/useWordNestStore';
import type { NavTab } from '@/types/wordnest';
import { ErrorBoundary } from './ErrorBoundary';
import {
  AdminCockpitSkeleton,
  ExamWorkspaceSkeleton,
  PageViewSkeleton,
  VocabHubSkeleton,
} from './LoadingSkeleton';
import { OfflineStatusBanner } from './OfflineStatusBanner';
import { SplashIntro } from './SplashIntro';
import {
  DesktopSidebar,
  ExtensionInboxBanner,
  MobileBottomNav,
  MobileTopHeader,
  WordNestLogo,
  type PrimaryNavItem,
} from './shell/AppShellNavigation';
import { useAppUpdater } from './shell/useAppUpdater';
import { useCloudAuthSync } from './shell/useCloudAuthSync';
import { useDesktopExtensionInbox } from './shell/useDesktopExtensionInbox';
import { useGlobalShortcuts } from './shell/useGlobalShortcuts';

// Code-split views & overlays so initial load only ships lightweight AppShell + SplashIntro (T9-01, T9-02)
const HomeView = dynamic(
  () => import('./HomeView').then((m) => ({ default: m.HomeView })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang tải bàn học hôm nay..." /> }
);
const JourneyView = dynamic(
  () => import('./journey/JourneyView').then((m) => ({ default: m.JourneyView })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang tải Hành trình 6 Chặng..." /> }
);
const LoginGate = dynamic(
  () => import('./LoginGate').then((m) => ({ default: m.LoginGate })),
  {
    ssr: false,
    loading: () => (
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
    ),
  }
);
const CommandPalette = dynamic(
  () => import('./CommandPalette').then((m) => ({ default: m.CommandPalette })),
  { ssr: false }
);
const WordLookupPopover = dynamic(
  () => import('./WordLookupPopover').then((m) => ({ default: m.WordLookupPopover })),
  { ssr: false }
);
const UpdateNoticeModal = dynamic(
  () => import('./UpdateNoticeModal').then((m) => ({ default: m.UpdateNoticeModal })),
  { ssr: false }
);
const DictationView = dynamic(
  () => import('./DictationView').then((m) => ({ default: m.DictationView })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang tải phòng nghe chép..." /> }
);
const ExamView = dynamic(
  () => import('./ExamView').then((m) => ({ default: m.ExamView })),
  { ssr: false, loading: () => <ExamWorkspaceSkeleton variant="catalog" /> }
);
const VocabHubView = dynamic(
  () => import('./VocabHubView').then((m) => ({ default: m.VocabHubView })),
  { ssr: false, loading: () => <VocabHubSkeleton /> }
);
const ProgressView = dynamic(
  () => import('./ProgressView').then((m) => ({ default: m.ProgressView })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang tải tiến độ học..." /> }
);
const ChatView = dynamic(
  () => import('./ChatView').then((m) => ({ default: m.ChatView })),
  { ssr: false, loading: () => <PageViewSkeleton label="Đang tải hộp thư tin nhắn..." /> }
);
const AdminPortalShell = dynamic(
  () => import('./AdminPortalShell').then((m) => ({ default: m.AdminPortalShell })),
  { ssr: false, loading: () => <AdminCockpitSkeleton /> }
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

const VOCAB_TABS: readonly NavTab[] = VOCAB_HUB_MATCH_TABS;

type AppZone = 'dashboard' | 'journey' | 'vocab' | 'listening' | 'exam' | 'analytics' | 'tutor';

function resolveZoneForTab(tab: NavTab): AppZone {
  if (tab === 'home' || tab === 'admin') return 'dashboard';
  if (tab === 'journey') return 'journey';
  if (tab === 'dictation') return 'listening';
  if (tab === 'exam') return 'exam';
  if (tab === 'progress') return 'analytics';
  if (tab === 'messages') return 'tutor';
  return 'vocab';
}

export function AppShell() {
  const activeTab = useWordNestStore((s) => s.activeTab);
  const activeDictationLessonId = useWordNestStore((s) => s.activeDictationLessonId);
  const examStudioActive = useWordNestStore((s) => s.examStudioActive);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const theme = useWordNestStore((s) => s.theme);
  const toggleTheme = useWordNestStore((s) => s.toggleTheme);
  const streak = useWordNestStore((s) => s.streak);
  const words = useWordNestStore((s) => s.words);
  const foldersCount = useWordNestStore((s) => s.folders.length);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const roadmapProgress = useWordNestStore((s) => s.roadmapProgress);
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const placementProfile = useWordNestStore((s) => s.placementProfile);

  const effectiveStreak = useMemo(() => getEffectiveStreakCount(streak), [streak]);
  const journeyBadge = useMemo(() => {
    const summary = computeJourneySummary(roadmapProgress.journey, studyGoalTrack, placementProfile);
    return `${summary.clearedCount}/${summary.totalStages}`;
  }, [roadmapProgress.journey, studyGoalTrack, placementProfile]);
  const srsDueCount = useMemo(() => {
    let count = 0;
    for (const w of words) {
      if (!w.suspended && isSrsDue(w)) count++;
    }
    return count;
  }, [words]);
  const hasStarterActivity = useMemo(() => {
    if (streak.count > 0 || foldersCount > 0) return true;
    for (const key in dictationProgress) {
      if (Object.prototype.hasOwnProperty.call(dictationProgress, key)) return true;
    }
    return false;
  }, [streak.count, foldersCount, dictationProgress]);

  const toast = useWordNestStore((s) => s.toast);
  const clearToast = useWordNestStore((s) => s.clearToast);
  const addCustomLesson = useWordNestStore((s) => s.addCustomLesson);
  const openDictationLesson = useWordNestStore((s) => s.openDictationLesson);
  const onboardingCompleted = useWordNestStore((s) => s.onboardingCompleted);
  const markTourSeen = useWordNestStore((s) => s.markTourSeen);
  const recordExamAttempt = useWordNestStore((s) => s.recordExamAttempt);
  const showToast = useWordNestStore((s) => s.showToast);
  const hydrated = useStoreHydrated();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickHelpOpen, setQuickHelpOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [activeTourId, setActiveTourId] = useState<GuidedTourId | null>(null);
  const [quickLookupWord, setQuickLookupWord] = useState<string | null>(null);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [onboardingForcedOpen, setOnboardingForcedOpen] = useState(false);
  const [onboardingInitialMode, setOnboardingInitialMode] = useState<'welcome' | 'test'>('welcome');
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [chatThreadActive, setChatThreadActive] = useState(false);
  const [systemStatus, setSystemStatus] = useState<{
    maintenanceMode?: { enabled?: boolean; message?: string };
    systemBanner?: {
      enabled?: boolean;
      level?: 'info' | 'warning' | 'critical';
      title?: string;
      message?: string;
      ctaLabel?: string;
      ctaUrl?: string;
    };
  } | null>(null);
  const [bannerDismissedKey, setBannerDismissedKey] = useState('');
  const lastStudyTabRef = useRef<NavTab>('home');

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
  const handleSplashFinish = useCallback(() => {
    setSplashOpen(false);
    try {
      window.sessionStorage.setItem('wn_splash_seen_v1', '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleDevAutoLogin = useCallback(() => {
    setSplashOpen(false);
    setOnboardingDismissed(true);
  }, []);

  // ═══ AUTH + CLOUD / OFFLINE-FIRST CONFLICT-FREE SYNC ═══
  const {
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
  } = useCloudAuthSync({
    hydrated,
    activeTab,
    setActiveTab,
    showToast,
    onDevAutoLogin: handleDevAutoLogin,
  });

  // ═══ GLOBAL AUTHENTICATED OFFLINE EXAM GRADE RECONNECT FLUSHER (F12 / ARCH-002) ═══
  // Mounted in AppShell so navigating away from ExamStudio never strands queued offline grades,
  // gated on `authHydratedUserId === authenticatedUserId` so account-switch purge always completes first.
  const authenticatedUserId = authState.user?.id || null;
  const activeAuthUserIdRef = useRef<string | null>(null);
  const prevAuthUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeAuthUserIdRef.current = authenticatedUserId;
    if (prevAuthUserIdRef.current !== null && prevAuthUserIdRef.current !== authenticatedUserId) {
      // UX-002: Prevent transient shell/modal UI state from leaking across logout or account switches.
      setAccountModalOpen(false);
      setOnboardingDismissed(false);
      setOnboardingForcedOpen(false);
      setOnboardingInitialMode('welcome');
      setPaletteOpen(false);
      setQuickHelpOpen(false);
      setActiveTourId(null);
      setQuickLookupWord(null);
      setChatUnreadCount(0);
      setChatThreadActive(false);
      setBannerDismissedKey('');
      lastStudyTabRef.current = 'home';
    }
    prevAuthUserIdRef.current = authenticatedUserId;
  }, [authenticatedUserId]);
  useEffect(() => {
    if (!hydrated || !authenticatedUserId || typeof window === 'undefined') return;
    try {
      if (window.sessionStorage.getItem(PENDING_CHAT_CLASS_ID_STORAGE_KEY)) {
        setActiveTab('messages');
      }
    } catch {
      // ignore storage errors
    }
  }, [hydrated, authenticatedUserId, setActiveTab]);

  useEffect(() => {
    if (!hydrated || !authenticatedUserId || authHydratedUserId !== authenticatedUserId) return;
    const targetUid = authenticatedUserId;
    const flusher = createGlobalPendingGradesFlusher({
      isAuthenticated: () => activeAuthUserIdRef.current === targetUid,
      onGraded: (res) => {
        if (activeAuthUserIdRef.current !== targetUid) return;
        recordExamAttempt(res.summary, res.mistakes);
        // LEARN-010: Resolve previously recorded mistakes when offline-graded attempt succeeds on reconnect
        const correctIds = Object.entries(res.perQuestionCorrect || {})
          .filter(([, ok]) => ok)
          .map(([id]) => id);
        if (correctIds.length > 0) {
          useWordNestStore.getState().resolveMistakesFromPractice(correctIds, {
            examId: res.summary.examId,
            isMistakeDrill: res.summary.examId.startsWith('wn-mistake-'),
          });
        }
        showToast(`Đã chấm bài lưu ngoại tuyến: ${res.summary.scoreLabel}`, 'success');
      },
      onPlanExpired: () => {
        if (activeAuthUserIdRef.current !== targetUid) return;
        showToast('Gói trả phí đã hết hạn — gia hạn để chấm bài làm đã lưu.', 'error');
      },
    });
    const detach = flusher.attachOnlineListener(window);
    if (isOnline) {
      void flusher.flushIfReady();
    }
    return detach;
  }, [hydrated, authenticatedUserId, authHydratedUserId, isOnline, recordExamAttempt, showToast]);

  // Track last non-messages study tab so learner can jump back to studying in 1 click
  useEffect(() => {
    if (activeTab !== 'messages' && activeTab !== 'admin') {
      lastStudyTabRef.current = activeTab;
    }
  }, [activeTab]);

  // Lightweight background unread-count poll (paused while ChatView is mounted so polling never doubles)
  useEffect(() => {
    if (!hydrated || !authenticatedUserId || !isOnline || activeTab === 'messages') return;
    let cancelled = false;
    const pollUnread = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/api/chat/conversations?summaryOnly=1', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data = (await res.json().catch(() => null)) as {
          totalUnread?: number;
          pendingFriendRequests?: number;
        } | null;
        if (!cancelled && data) {
          const unread = typeof data.totalUnread === 'number' ? data.totalUnread : 0;
          const pending =
            typeof data.pendingFriendRequests === 'number' ? data.pendingFriendRequests : 0;
          setChatUnreadCount(unread + pending);
        }
      } catch {
        // non-fatal
      }
    };
    void pollUnread();
    const timer = window.setInterval(() => {
      void pollUnread();
    }, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [hydrated, authenticatedUserId, isOnline, activeTab]);

  // ═══ CHROME EXTENSION / DESKTOP CAPTURE INBOX ═══
  const { extensionInbox, consumeExtensionWord, clearExtensionInbox } =
    useDesktopExtensionInbox({ hydrated, showToast });

  const handleOpenOnboardingEvent = useCallback((startAtTest: boolean) => {
    setOnboardingInitialMode(startAtTest ? 'test' : 'welcome');
    setOnboardingDismissed(false);
    setOnboardingForcedOpen(true);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/system-status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d && d.ok) setSystemStatus(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [adminWorkspaceMode]);

  const allowAdminTab = Boolean(
    authState.user?.role === 'admin' && adminWorkspaceMode === 'admin'
  );

  // ═══ GLOBAL SHORTCUTS, HISTORY API, DEEP-LINK & PWA ═══
  useGlobalShortcuts({
    hydrated,
    theme,
    activeTab,
    activeDictationLessonId,
    allowAdminTab,
    setPaletteOpen,
    onOpenOnboardingEvent: handleOpenOnboardingEvent,
    onStartTourEvent: setActiveTourId,
    addCustomLesson,
    openDictationLesson,
    showToast,
  });

  const shouldShowOnboarding =
    hydrated &&
    !splashOpen &&
    Boolean(authState.user) &&
    authState.user?.role !== 'admin' &&
    (onboardingForcedOpen ||
      (!onboardingCompleted && !onboardingDismissed && !hasStarterActivity));

  const isVocabTab = VOCAB_TABS.includes(activeTab);
  const activeZone = resolveZoneForTab(activeTab);
  useEffect(() => {
    if (examStudioActive && activeTab !== 'exam') {
      stopAllAudioChannels();
    }
  }, [activeTab, examStudioActive]);

  const hideMobileBottomNav = activeTab === 'exam' && examStudioActive;
  const shouldHideMobileBottomNav =
    hideMobileBottomNav || (activeTab === 'messages' && chatThreadActive);

  // Streamlined 5-item primary navigation (plain learner language, zero technical jargon)
  const primaryNavItems: PrimaryNavItem[] = [
    {
      id: 'home',
      testId: 'nav-home',
      label: 'Hôm nay',
      subtitle: 'Bước học tiếp theo',
      icon: Home,
      match: activeTab === 'home',
    },
    {
      id: 'flashcard',
      testId: 'nav-vocab',
      label: 'Từ vựng',
      subtitle: 'Ôn thẻ · Chủ đề · Trò chơi',
      icon: BookOpen,
      match: isVocabTab,
      badge: srsDueCount > 0 ? String(srsDueCount) : undefined,
    },
    {
      id: 'exam',
      testId: 'nav-exam',
      label: 'Luyện đề',
      subtitle: 'Đề TOEIC chuẩn & Luyện từng phần',
      icon: GraduationCap,
      match: activeTab === 'exam',
    },
    {
      id: 'dictation',
      testId: 'nav-dictation',
      label: 'Nghe chép',
      subtitle: 'Nghe chép & nói nhại',
      icon: Headphones,
      match: activeTab === 'dictation',
    },
    {
      id: 'progress',
      testId: 'nav-progress',
      label: 'Kết quả học',
      subtitle: 'Tiến độ & lịch theo tuần',
      icon: BarChart3,
      match: activeTab === 'progress',
    },
  ];

  // Prevent SSR/client hydration mismatch with Zustand localStorage persistence
  if (!hydrated || authState.checking) {
    return (
      <>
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
      </>
    );
  }

  // Global In-App Update Modal (blocks outdated Desktop apps across Login, Admin & Learner views;
  // defers hard lock ONLY while a timed exam session is actively open so in-progress answers are never lost)
  const shouldShowUpdateModal =
    updater.isMandatoryUpdate ? !examStudioActive : updater.modalOpen;
  const globalUpdateOverlay = shouldShowUpdateModal ? (
    <ErrorBoundary
      key="modal-update-notice"
      inlineModal
      onReset={() => updater.setModalOpen(false)}
    >
      <UpdateNoticeModal
        open={shouldShowUpdateModal}
        state={updater.state}
        mandatory={updater.isMandatoryUpdate}
        onClose={() => updater.setModalOpen(false)}
        onPrimaryAction={() => void updater.triggerPrimaryAction()}
      />
    </ErrorBoundary>
  ) : null;

  // Auth Gate wrapped in isolated ErrorBoundary (T3-07)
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
      <>
        <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:px-4 focus:py-2 focus:rounded-xl focus:text-sm focus:font-semibold focus:shadow-lg"
        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
      >
        Chuyển tới nội dung chính
      </a>
      <SplashIntro open={hydrated && splashOpen} onFinish={handleSplashFinish} />
        <ErrorBoundary key="login-gate">
          <LoginGate
            theme={theme}
            onToggleTheme={toggleTheme}
            legacyDataSummary={legacySummary}
            noticeBanner={
              authState.deviceEvicted
                ? 'Tài khoản của bạn vừa đăng nhập vượt quá giới hạn thiết bị đồng thời của gói hiện tại. Thiết bị này đã tự động đăng xuất để bảo vệ tiến độ học.'
                : null
            }
            onLoginSuccess={handleLoginSuccess}
          />
        </ErrorBoundary>
        {globalUpdateOverlay}
      </>
    );
  }

  const currentUser = authState.user;

  // Dedicated Admin Workspace wrapped in isolated ErrorBoundary (T3-07)
  if (currentUser.role === 'admin' && adminWorkspaceMode === 'admin') {
    return (
      <>
        <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:px-4 focus:py-2 focus:rounded-xl focus:text-sm focus:font-semibold focus:shadow-lg"
        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
      >
        Chuyển tới nội dung chính
      </a>
      <SplashIntro open={hydrated && splashOpen} onFinish={handleSplashFinish} />
        <ErrorBoundary
          key="admin-portal"
          onGoHome={() => {
            setAdminWorkspaceMode('learner');
            void hydrateUserProgressFromDb(currentUser, true);
          }}
        >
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
        </ErrorBoundary>
        {globalUpdateOverlay}
      </>
    );
  }

  // Maintenance Mode Gate for non-admin users (Admins always bypass)
  if (currentUser.role !== 'admin' && systemStatus?.maintenanceMode?.enabled) {
    return (
      <div
        className="min-h-dvh flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      >
        <div
          className="max-w-md w-full rounded-3xl border p-6 sm:p-8 text-center space-y-4 shadow-lg"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="text-3xl">🛠️</div>
          <h1 className="font-serif-display font-bold text-xl">
            WordNest đang bảo trì nhanh
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
            {systemStatus.maintenanceMode.message ||
              'Hệ thống đang được nâng cấp. Vui lòng quay lại sau ít phút nhé!'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 h-10 rounded-xl text-sm font-semibold text-white cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Tải lại trang
          </button>
        </div>
      </div>
    );
  }

  const activeSysBanner = systemStatus?.systemBanner?.enabled ? systemStatus.systemBanner : null;
  const sysBannerKey = activeSysBanner
    ? `${activeSysBanner.level}:${activeSysBanner.title}:${activeSysBanner.message}`
    : '';

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:px-4 focus:py-2 focus:rounded-xl focus:text-sm focus:font-semibold focus:shadow-lg"
        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
      >
        Chuyển tới nội dung chính
      </a>
      <SplashIntro open={hydrated && splashOpen} onFinish={handleSplashFinish} />
      <div className="min-h-dvh flex flex-col lg:flex-row">
        {/* ═══ DESKTOP SIDEBAR (>= lg) ═══ */}
        <DesktopSidebar
          currentUser={currentUser}
          primaryNavItems={primaryNavItems}
          activeTab={activeTab}
          chatUnreadCount={chatUnreadCount}
          journeyBadge={journeyBadge}
          theme={theme}
          hasAvailableUpdate={updater.hasAvailableUpdate}
          updateModalOpen={updater.modalOpen}
          latestVersion={updater.state.latestVersion}
          onSelectTab={setActiveTab}
          onBackToAdmin={() => setAdminWorkspaceMode('admin')}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenUpdateModal={() => updater.setModalOpen(true)}
          onOpenAccountModal={() => setAccountModalOpen(true)}
          onOpenQuickHelp={() => setQuickHelpOpen(true)}
          onToggleTheme={toggleTheme}
          onLogout={() => void handleLogout()}
        />

        {/* ═══ MOBILE STICKY TOP HEADER (< lg) ═══ */}
        <MobileTopHeader
          currentUser={currentUser}
          activeTab={activeTab}
          chatUnreadCount={chatUnreadCount}
          effectiveStreak={effectiveStreak}
          theme={theme}
          hasAvailableUpdate={updater.hasAvailableUpdate}
          updateModalOpen={updater.modalOpen}
          latestVersion={updater.state.latestVersion}
          onSelectHome={() => setActiveTab('home')}
          onOpenMessages={() => setActiveTab('messages')}
          onBackToAdmin={() => setAdminWorkspaceMode('admin')}
          onOpenUpdateModal={() => updater.setModalOpen(true)}
          onOpenQuickHelp={() => setQuickHelpOpen(true)}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenAccountModal={() => setAccountModalOpen(true)}
          onToggleTheme={toggleTheme}
        />

        {/* ═══ MAIN CONTENT CANVAS ═══ */}
        <main
          id="main-content"
          tabIndex={-1}
          data-zone={activeZone}
          className={`flex-1 min-w-0 lg:pl-64 ${
            shouldHideMobileBottomNav
              ? 'pb-0 lg:pb-6'
              : activeTab === 'messages'
                ? 'pb-16 lg:pb-5'
                : 'pb-24 lg:pb-12'
          }`}
        >
          <div className={resolveCanvasContainerClass(activeTab)}>
            {/* System-wide Admin Announcement Banner */}
            {activeSysBanner && activeSysBanner.message && bannerDismissedKey !== sysBannerKey && (
              <div
                role="status"
                data-testid="system-announcement-banner"
                className="mb-3 rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                style={{
                  backgroundColor:
                    activeSysBanner.level === 'critical'
                      ? 'var(--red-soft)'
                      : activeSysBanner.level === 'warning'
                        ? 'var(--amber-soft)'
                        : 'var(--blue-soft)',
                  borderColor:
                    activeSysBanner.level === 'critical'
                      ? 'rgba(220,38,38,0.35)'
                      : activeSysBanner.level === 'warning'
                        ? 'rgba(217,119,6,0.35)'
                        : 'rgba(37,99,235,0.28)',
                  color:
                    activeSysBanner.level === 'critical'
                      ? 'var(--red-text)'
                      : activeSysBanner.level === 'warning'
                        ? 'var(--amber-text)'
                        : 'var(--blue-text)',
                }}
              >
                <div className="min-w-0 leading-relaxed">
                  {activeSysBanner.title && <strong className="mr-1.5">{activeSysBanner.title}:</strong>}
                  <span>{activeSysBanner.message}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {activeSysBanner.ctaLabel && activeSysBanner.ctaUrl && (
                    <a
                      href={activeSysBanner.ctaUrl}
                      className="px-2.5 py-1 rounded-lg border font-semibold hover:opacity-85"
                    >
                      {activeSysBanner.ctaLabel}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setBannerDismissedKey(sysBannerKey)}
                    className="px-1.5 py-0.5 rounded-lg font-bold opacity-75 hover:opacity-100 cursor-pointer"
                    aria-label="Đóng thông báo"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            {/* Offline-First Resilience & Reconnect Sync Status Banner (ChatView renders its own single compact offline notice to avoid stacking 2 banners on Mobile) */}
            {activeTab !== 'messages' && (
              <OfflineStatusBanner
                isOnline={isOnline}
                syncState={offlineSyncState}
                meta={offlineSyncMeta}
                onSyncNow={() => void runAuthProgressSync({ showSuccessBanner: true })}
                onDismissNotice={() => setOfflineSyncState('idle')}
              />
            )}

            {/* Chrome Extension Captured Words Inbox */}
            <ExtensionInboxBanner
              items={extensionInbox}
              onPickWord={(word) => {
                setQuickLookupWord(word);
                consumeExtensionWord(word);
              }}
              onClearAll={clearExtensionInbox}
            />

            {/* Keep ExamView mounted while an exam session is active so switching to Messages/other tabs never loses in-progress answers or custom drills (B-01) */}
            {(activeTab === 'exam' || examStudioActive) && (
              <div
                className={activeTab === 'exam' ? undefined : 'hidden'}
                aria-hidden={activeTab !== 'exam'}
              >
                <ErrorBoundary
                  key="exam-active-studio"
                  onGoHome={() => {
                    useWordNestStore.getState().setExamStudioActive(false);
                    setActiveTab('home');
                  }}
                >
                  <ExamView />
                </ErrorBoundary>
              </div>
            )}

            {/* Per-tab ErrorBoundary resets automatically when switching between any tab or vocab sub-tab (T3-07) */}
            {/* Never render a blank page if Learner mode momentarily receives activeTab === 'admin' (T3-04) */}
            <ErrorBoundary key={activeTab} onGoHome={() => setActiveTab('home')}>
              {(activeTab === 'home' || activeTab === 'admin') && <HomeView />}
              {activeTab === 'journey' && <JourneyView />}
              {isVocabTab && <VocabHubView />}
              {activeTab === 'dictation' && <DictationView />}
              {activeTab === 'progress' && <ProgressView />}
              {activeTab === 'messages' && (
                <ChatView
                  currentUser={currentUser}
                  isOnline={isOnline}
                  onOpenWordLookup={(w) => setQuickLookupWord(w)}
                  onBackToStudy={() => setActiveTab(lastStudyTabRef.current)}
                  onUnreadChange={setChatUnreadCount}
                  onThreadActiveChange={setChatThreadActive}
                />
              )}
            </ErrorBoundary>
          </div>
        </main>

        {/* ═══ GLOBAL MODALS & OVERLAYS (Each isolated in ErrorBoundary, T3-07) ═══ */}
        {paletteOpen && (
          <ErrorBoundary
            key="modal-command-palette"
            inlineModal
            onReset={() => setPaletteOpen(false)}
          >
            <CommandPalette
              open={paletteOpen}
              onClose={() => setPaletteOpen(false)}
              onLookupWord={(w) => setQuickLookupWord(w)}
            />
          </ErrorBoundary>
        )}

        {quickLookupWord && (
          <ErrorBoundary
            key="modal-word-lookup"
            inlineModal
            onReset={() => setQuickLookupWord(null)}
          >
            <WordLookupPopover
              word={quickLookupWord}
              onClose={() => setQuickLookupWord(null)}
            />
          </ErrorBoundary>
        )}

        {shouldShowOnboarding && currentUser.role !== 'admin' && (
          <ErrorBoundary
            key="modal-onboarding-wizard"
            inlineModal
            onReset={() => {
              setOnboardingDismissed(true);
              setOnboardingForcedOpen(false);
              setOnboardingInitialMode('welcome');
            }}
          >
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
          </ErrorBoundary>
        )}

        {quickHelpOpen && (
          <ErrorBoundary
            key="modal-quick-help"
            inlineModal
            onReset={() => setQuickHelpOpen(false)}
          >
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
          </ErrorBoundary>
        )}

        {accountModalOpen && (
          <ErrorBoundary
            key="modal-account-profile"
            inlineModal
            onReset={() => setAccountModalOpen(false)}
          >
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
              onEditLearningPlan={(startAtTest) => {
                setAccountModalOpen(false);
                handleOpenOnboardingEvent(Boolean(startAtTest));
              }}
              onSyncNow={() => void runAuthProgressSync({ showSuccessBanner: true })}
              onLogout={() => void handleLogout()}
            />
          </ErrorBoundary>
        )}

        {activeTourId && (
          <ErrorBoundary
            key={`modal-guided-tour-${activeTourId}`}
            inlineModal
            onReset={() => setActiveTourId(null)}
          >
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
          </ErrorBoundary>
        )}

        {/* ═══ MOBILE FIXED BOTTOM NAVIGATION BAR (< lg) ═══ */}
        {!(activeTab === 'messages' && chatThreadActive) && (
          <>
            {!hideMobileBottomNav && (
              <MobileBottomNav
                currentUser={currentUser}
                primaryNavItems={primaryNavItems}
                activeTab={activeTab}
                chatUnreadCount={chatUnreadCount}
                journeyBadge={journeyBadge}
                theme={theme}
                onSelectTab={setActiveTab}
                onOpenAccountModal={() => setAccountModalOpen(true)}
                onOpenQuickHelp={() => setQuickHelpOpen(true)}
                onToggleTheme={toggleTheme}
              />
            )}
          </>
        )}

        {/* ═══ IN-APP UPDATE & MANDATORY UPDATE GATE MODAL ═══ */}
        {globalUpdateOverlay}

        {/* ═══ GLOBAL TOAST & 5s UNDO TOAST ═══ */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed ${
              shouldHideMobileBottomNav ? 'bottom-4' : 'bottom-20'
            } lg:bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:right-6 lg:translate-x-0 z-50 px-4 lg:px-0 w-max max-w-[92vw] lg:max-w-md pointer-events-none`}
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
    </>
  );
}
