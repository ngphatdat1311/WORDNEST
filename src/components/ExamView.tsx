'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  BookOpenCheck,
  Clock,
  GraduationCap,
  History,
  Library,
  Loader2,
  Lock,
  Mic,
  PenTool,
  Play,
  RefreshCw,
  Search,
  Settings2,
  ShoppingBasket,
  SlidersHorizontal,
  Star,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { Badge, PageHeader, PageTabs } from '@/components/ui';
import { AI_EXAM_LEVELS, AI_EXAM_LEVEL_MAP } from '@/lib/ai-exam-levels';
import {
  AI_GENERATED_EXAM_SPECS,
  buildAiGeneratedExamsMeta as buildAiGeneratedExams,
} from '@/lib/ai-generated-exams-meta';
import { isExternalCopyrightedExamsEnabled, SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '@/lib/exam-catalog-version';
import { isCustomExamPaper, SKILL_TAG_LABELS_VI } from '@/lib/exam-catalog';
import { clearExamDraft, listExamDrafts, loadExamDraft, type ExamDraftRecord } from '@/lib/exam-draft-storage';
import { hasStaticExamExplanations } from '@/lib/exam-static-explanations';
import {
  clearReturnToDraftExam,
  inferPracticePresetFromQuestion,
  savePendingBuilderPreset,
  saveReturnToDraftExam,
  type BuilderPracticePreset,
} from '@/lib/knowledge-links';
import { resolveMediaUrl } from '@/lib/media-url';
import { trackProductEvent } from '@/lib/observability.client';
import { canAccessExam } from '@/lib/plan-entitlements';
import {
  deleteCustomPdfExam,
  listCustomPdfExams,
} from '@/lib/pdf-exam-storage';
import {
  parseSpaUrlState,
  syncBrowserUrl,
  type ExamShelfMode,
  type ExamUrlMode,
} from '@/lib/spa-url-state';
import { useDialogA11y, useModalEscape } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  AiExamTargetLevel,
  ExamOrigin,
  ExamPaper,
  ExamTrack,
  TutorConnectionStatus,
} from '@/types/exam';
import { ExamWorkspaceSkeleton } from './LoadingSkeleton';

const ExamStudio = dynamic(
  () => import('./exam/ExamStudio').then((m) => ({ default: m.ExamStudio })),
  { ssr: false, loading: () => <ExamWorkspaceSkeleton variant="studio" label="Đang mở phòng thi..." /> }
);
const SpeakingWritingStudio = dynamic(
  () => import('./exam/SpeakingWritingStudio').then((m) => ({ default: m.SpeakingWritingStudio })),
  { ssr: false, loading: () => <ExamWorkspaceSkeleton variant="studio" label="Đang mở phòng luyện Nói & Viết..." /> }
);
const AntigravityConnectionModal = dynamic(
  () => import('./exam/AntigravityConnectionModal').then((m) => ({ default: m.AntigravityConnectionModal })),
  { ssr: false }
);
const TeacherControlPanel = dynamic(
  () => import('./exam/TeacherControlPanel').then((m) => ({ default: m.TeacherControlPanel })),
  { ssr: false }
);
const CustomExamBuilderPanel = dynamic(
  () => import('./exam/CustomExamBuilderPanel').then((m) => ({ default: m.CustomExamBuilderPanel })),
  { ssr: false, loading: () => <ExamWorkspaceSkeleton variant="compact" label="Đang tải kho bài luyện theo chủ đề..." /> }
);
const ExamWarmupModal = dynamic(
  () => import('./exam/ExamWarmupModal').then((m) => ({ default: m.ExamWarmupModal })),
  { ssr: false }
);
const BillingCheckoutModal = dynamic(
  () => import('./BillingCheckoutModal').then((m) => ({ default: m.BillingCheckoutModal })),
  { ssr: false }
);

/**
 * Hide third-party copyrighted publisher books (ETS / Hackers / YBM / Sinagong / Cambridge)
 * by default to guarantee 100% clean copyright compliance.
 */
const SHOW_EXTERNAL_COPYRIGHTED_EXAMS = isExternalCopyrightedExamsEnabled();
const EXCLUSIVE_WORDNEST_EXAMS: ExamPaper[] =
  AI_GENERATED_EXAM_SPECS.length > 0 ? buildAiGeneratedExams() : [];

const preloadedLatexUrls = new Set<string>();

/**
 * Lightweight browser-cache preload for public/free `.tex` exam files on card hover/focus.
 * Deduped per session via `preloadedLatexUrls` and strictly restricted to `/exams-latex/` URLs
 * so locked paid exams (`/api/exam-pack-asset`) are never preloaded (avoiding unnecessary 403s).
 */
export function preloadExamLatex(url?: string | null): boolean {
  if (!url || !url.startsWith('/exams-latex/')) return false;
  if (preloadedLatexUrls.has(url)) return false;
  preloadedLatexUrls.add(url);
  if (typeof window === 'undefined' || typeof fetch !== 'function') return true;
  void fetch(url, { method: 'GET', cache: 'force-cache', priority: 'low' } as RequestInit).catch(
    () => {
      // Best-effort preload only — silently ignore network/abort errors
    }
  );
  return true;
}

export function ExamView() {
  const examHistory = useWordNestStore((s) => s.examHistory);
  const examMistakes = useWordNestStore((s) => s.examMistakes);
  const savedExamIds = useWordNestStore((s) => s.savedExamIds);
  const toggleSavedExam = useWordNestStore((s) => s.toggleSavedExam);
  const clearExamMistake = useWordNestStore((s) => s.clearExamMistake);
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);
  const updateTeacherSettings = useWordNestStore((s) => s.updateTeacherSettings);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const activePlanTier = useWordNestStore((s) => s.activePlanTier);
  const setActivePlanTier = useWordNestStore((s) => s.setActivePlanTier);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [lockedExamPrompt, setLockedExamPrompt] = useState<{
    examTitle: string;
    reason: string;
  } | null>(null);

  const recommendedTargetLevel: AiExamTargetLevel =
    studyGoalTrack === 'toeic_900'
      ? '850-990'
      : studyGoalTrack === 'toeic_750'
        ? '600-700'
        : studyGoalTrack === 'ielts_65'
          ? '750-850'
          : '450-550';

  const [shelfMode, setShelfMode] = useState<ExamShelfMode>(() => {
    if (typeof window !== 'undefined') {
      try {
        const pending = window.sessionStorage.getItem('wn_exam_initial_shelf');
        if (pending === 'builder' || pending === 'history' || pending === 'roadmap' || pending === 'library') {
          return pending;
        }
      } catch {
        // ignore
      }
      const parsed = parseSpaUrlState(window.location.search);
      if (parsed.tab === 'exam') {
        return parsed.examShelf;
      }
    }
    return 'library';
  });
  const [onlySaved, setOnlySaved] = useState(false);

  const pendingUrlPaperRef = useRef<{ paperId: string; mode: ExamUrlMode } | null>(null);
  const mockSessionActiveRef = useRef(false);
  const [leaveRequestTick, setLeaveRequestTick] = useState(0);

  useEffect(() => {
    try {
      const pending = window.sessionStorage.getItem('wn_exam_initial_shelf');
      if (pending) {
        window.sessionStorage.removeItem('wn_exam_initial_shelf');
        if (pending === 'builder' || pending === 'history' || pending === 'roadmap' || pending === 'library') {
          syncBrowserUrl({ tab: 'exam', examShelf: pending }, { replace: true });
        }
      }
    } catch {
      // ignore
    }
  }, []);
  const [originFilter, setOriginFilter] = useState<'all' | ExamOrigin>('all');
  const [aiLevelFilter, setAiLevelFilter] = useState<'all' | AiExamTargetLevel>('all');
  const [trackFilter, setTrackFilter] = useState<'all' | ExamTrack>('all');
  const [skillFilter, setSkillFilter] = useState<'all' | 'listening' | 'reading'>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [warmupExam, setWarmupExam] = useState<ExamPaper | null>(null);
  const [liveEventOpen, setLiveEventOpen] = useState(false);
  const liveEventDialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(liveEventOpen, liveEventDialogRef);
  useModalEscape(liveEventOpen, () => setLiveEventOpen(false));
  const [liveEventCode, setLiveEventCode] = useState('LIVE-BEC-2027');
  const [liveEventExamId, setLiveEventExamId] = useState('toeic-ai-450-t1-rc');
  const filterKey = `${shelfMode}|${onlySaved}|${originFilter}|${aiLevelFilter}|${trackFilter}|${skillFilter}|${groupFilter}|${searchQuery}`;
  const [visibleState, setVisibleState] = useState<{ key: string; count: number }>({
    key: filterKey,
    count: 12,
  });
  const visibleCount = visibleState.key === filterKey ? visibleState.count : 12;
  const setVisibleCount = (updater: number | ((prev: number) => number)) => {
    setVisibleState((prev) => {
      const base = prev.key === filterKey ? prev.count : 12;
      const next = typeof updater === 'function' ? updater(base) : updater;
      return { key: filterKey, count: next };
    });
  };
  const [showAllMistakes, setShowAllMistakes] = useState(false);
  const [loadingMistakeDrill, setLoadingMistakeDrill] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [customExams, setCustomExams] = useState<ExamPaper[]>([]);
  const [activeSession, setActiveSession] = useState<{
    exam: ExamPaper;
    mode: 'tutor' | 'mock';
    questionId?: string;
    initialPartNumber?: number;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    let targetPaperId: string | null = null;
    let targetMode: 'tutor' | 'mock' = 'tutor';
    let targetJumpQuestionNum: number | null = null;
    try {
      const resumeId = window.sessionStorage.getItem('wn_exam_resume_id');
      const jumpQRaw = window.sessionStorage.getItem('wn_exam_jump_q');
      if (jumpQRaw) {
        const parsedQ = Number(jumpQRaw);
        if (Number.isInteger(parsedQ) && parsedQ >= 1 && parsedQ <= 200) {
          targetJumpQuestionNum = parsedQ;
        }
        window.sessionStorage.removeItem('wn_exam_jump_q');
      }
      if (resumeId) {
        targetPaperId = resumeId;
        const savedDraft = loadExamDraft(resumeId);
        if (savedDraft?.mode === 'mock' || savedDraft?.mode === 'tutor') {
          targetMode = savedDraft.mode;
        }
        window.sessionStorage.removeItem('wn_exam_resume_id');
      }
    } catch {
      // ignore storage restrictions
    }
    const parsed = parseSpaUrlState(window.location.search);
    if (!targetPaperId && parsed.tab === 'exam' && parsed.examPaperId) {
      targetPaperId = parsed.examPaperId;
      targetMode = parsed.examMode;
    }
    if (!targetPaperId) return null;
    const builtIn = EXCLUSIVE_WORDNEST_EXAMS.find((e) => e.id === targetPaperId);
    if (builtIn) {
      const tier = useWordNestStore.getState().activePlanTier;
      const access = canAccessExam(tier, builtIn.id, { isCustomExam: isCustomExamPaper(builtIn) });
      if (access.allowed) {
        const jumpQ =
          targetJumpQuestionNum !== null
            ? builtIn.questions.find((q) => q.number === targetJumpQuestionNum)
            : undefined;
        return {
          exam: builtIn,
          mode: targetMode,
          ...(jumpQ ? { questionId: jumpQ.id } : {}),
        };
      }
      return null;
    }
    return null;
  });

  // Capture non-built-in paper ID from initial URL (e.g. OTA or custom PDF) for async restore
  useEffect(() => {
    if (typeof window === 'undefined' || activeSession) return;
    const parsed = parseSpaUrlState(window.location.search);
    if (parsed.tab !== 'exam' || !parsed.examPaperId) return;
    const builtIn = EXCLUSIVE_WORDNEST_EXAMS.find((e) => e.id === parsed.examPaperId);
    if (builtIn) {
      // Built-in existed but was locked for current plan — clean invalid paper param
      syncBrowserUrl({ tab: 'exam', examPaperId: null }, { replace: true });
      return;
    }
    pendingUrlPaperRef.current = { paperId: parsed.examPaperId, mode: parsed.examMode };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [activeSwSkill, setActiveSwSkill] = useState<'speaking' | 'writing' | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connStatus, setConnStatus] = useState<TutorConnectionStatus | null>(null);
  const [examUpdateInfo, setExamUpdateInfo] = useState<{
    localVersion: string;
    latestVersion: string;
    hasExamUpdate: boolean;
    latestTotalExams: number;
    updatedAt: string;
    highlights: string[];
  } | null>(null);
  const [checkingExamUpdates, setCheckingExamUpdates] = useState(false);
  const [syncingExamOta, setSyncingExamOta] = useState(false);
  const [otaExams, setOtaExams] = useState<ExamPaper[]>([]);
  const [externalCatalogExams, setExternalCatalogExams] = useState<ExamPaper[]>([]);
  const [savedDrafts, setSavedDrafts] = useState<ExamDraftRecord[]>(() => listExamDrafts());
  const showToast = useWordNestStore((s) => s.showToast);

  const handleSelectShelfMode = useCallback((next: ExamShelfMode) => {
    setShelfMode(next);
    syncBrowserUrl({ tab: 'exam', examShelf: next, examPaperId: null });
  }, []);

  // Centralized exam access gate so no tab (Library, Roadmap, Drafts, History, Warmup) can bypass Free paywall.
  const handleStartExam = useCallback(
    (paper: ExamPaper, mode: 'tutor' | 'mock', questionId?: string) => {
      const access = canAccessExam(activePlanTier, paper.id, {
        isCustomExam: isCustomExamPaper(paper),
      });
      if (!access.allowed) {
        const reason =
          access.reasonVi ||
          'Bộ đề này yêu cầu gói Tự Học trở lên. Nâng cấp để mở khóa toàn bộ 14 Bộ Đề Thực Chiến (2.800 câu) nhé!';
        trackProductEvent('paywall_prompt_viewed', {
          exam_id: paper.id,
          tier: activePlanTier,
          surface: 'exam_library',
        });
        showToast(reason, 'error');
        setLockedExamPrompt({ examTitle: paper.title, reason });
        return;
      }
      pendingUrlPaperRef.current = null;
      if (!isCustomExamPaper(paper)) {
        clearReturnToDraftExam();
      }
      setActiveSession({ exam: paper, mode, questionId });
      syncBrowserUrl({
        tab: 'exam',
        examShelf: shelfMode,
        examPaperId: paper.id,
        examMode: mode,
      });
    },
    [activePlanTier, shelfMode, showToast]
  );

  const handleExitExamStudio = useCallback(() => {
    mockSessionActiveRef.current = false;
    pendingUrlPaperRef.current = null;
    setActiveSession(null);
    setSavedDrafts(listExamDrafts());
    let nextShelf: ExamShelfMode = shelfMode;
    try {
      const pending = window.sessionStorage.getItem('wn_exam_initial_shelf');
      if (pending) {
        window.sessionStorage.removeItem('wn_exam_initial_shelf');
        if (
          pending === 'builder' ||
          pending === 'history' ||
          pending === 'roadmap' ||
          pending === 'library'
        ) {
          nextShelf = pending;
          setShelfMode(pending);
        }
      }
    } catch {
      // ignore storage restrictions
    }
    syncBrowserUrl({
      tab: 'exam',
      examShelf: nextShelf,
      examPaperId: null,
    });
  }, [shelfMode]);

  const handleMockSessionActiveChange = useCallback((active: boolean) => {
    mockSessionActiveRef.current = active;
  }, []);

  // Load saved custom PDF / scanned PDF exams from IndexedDB
  useEffect(() => {
    let active = true;
    listCustomPdfExams()
      .then((items) => {
        if (!active) return;
        setCustomExams(items);
        const pending = pendingUrlPaperRef.current;
        if (pending) {
          const found = items.find((e) => e.id === pending.paperId);
          if (found) {
            pendingUrlPaperRef.current = null;
            const tier = useWordNestStore.getState().activePlanTier;
            if (canAccessExam(tier, found.id, { isCustomExam: isCustomExamPaper(found) }).allowed) {
              setActiveSession({ exam: found, mode: pending.mode });
            }
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Check Antigravity / Local AI readiness and idle-prefetch studio chunks
  useEffect(() => {
    const prefetchStudios = () => {
      void import('./exam/ExamStudio');
      void import('./exam/SpeakingWritingStudio');
    };
    const idleTimer = window.setTimeout(prefetchStudios, 600);

    const controller = new AbortController();
    const headers: Record<string, string> = {};
    const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
    if (cleanKey) headers['x-gemini-key'] = cleanKey;

    fetch(
      `/api/exam-tutor?action=status&localEndpoint=${encodeURIComponent(teacherSettings.localEndpoint || '')}`,
      { headers, signal: controller.signal }
    )
      .then((r) => (r.ok ? (r.json() as Promise<TutorConnectionStatus>) : null))
      .then((data) => {
        if (data) setConnStatus(data);
      })
      .catch(() => {});

    fetch('/api/exam-catalog', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.otaExams)) {
          setOtaExams(data.otaExams);
          const pending = pendingUrlPaperRef.current;
          if (pending) {
            const found = (data.otaExams as ExamPaper[]).find((e) => e.id === pending.paperId);
            if (found) {
              pendingUrlPaperRef.current = null;
              const tier = useWordNestStore.getState().activePlanTier;
              if (canAccessExam(tier, found.id, { isCustomExam: isCustomExamPaper(found) }).allowed) {
                setActiveSession({ exam: found, mode: pending.mode });
              }
            }
          }
        }
        if (SHOW_EXTERNAL_COPYRIGHTED_EXAMS && data && Array.isArray(data.exams)) {
          setExternalCatalogExams(data.exams);
        }
      })
      .catch(() => {});

    fetch('/api/exam-updates', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.localVersion === 'string') setExamUpdateInfo(data);
      })
      .catch(() => {});

    return () => {
      window.clearTimeout(idleTimer);
      controller.abort();
    };
  }, [geminiApiKey, teacherSettings.localEndpoint]);

  const reloadOtaCatalog = async () => {
    try {
      const catRes = await fetch('/api/exam-catalog', { cache: 'no-store' });
      if (catRes.ok) {
        const catData = await catRes.json();
        if (Array.isArray(catData.otaExams)) setOtaExams(catData.otaExams);
        if (SHOW_EXTERNAL_COPYRIGHTED_EXAMS && Array.isArray(catData.exams)) {
          setExternalCatalogExams(catData.exams);
        }
      }
    } catch {
      // non-fatal
    }
  };

  const handleSyncExamOta = async () => {
    setSyncingExamOta(true);
    try {
      const res = await fetch('/api/exam-updates', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'sync failed');
      }
      await reloadOtaCatalog();
      setExamUpdateInfo((prev) =>
        prev
          ? {
              ...prev,
              localVersion: data.localVersion || data.catalogVersion || prev.latestVersion,
              latestVersion: data.catalogVersion || prev.latestVersion,
              hasExamUpdate: false,
              latestTotalExams: data.localTotalExams || prev.latestTotalExams,
            }
          : null
      );
      showToast(
        `Đã tải kho đề mới v${data.catalogVersion} (${data.localTotalExams} đề) — không cần cập nhật App!`,
        'success'
      );
    } catch {
      showToast('Không thể tải gói đề mới lúc này. Bạn thử lại sau nhé.', 'error');
    } finally {
      setSyncingExamOta(false);
    }
  };

  const handleCheckExamUpdates = async () => {
    setCheckingExamUpdates(true);
    try {
      const res = await fetch('/api/exam-updates?force=1');
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      setExamUpdateInfo(data);
      if (data.hasExamUpdate && data.canOtaSync) {
        await handleSyncExamOta();
      } else {
        await reloadOtaCatalog();
        showToast(
          `Kho đề đã ở phiên bản mới nhất (v${data.localVersion} · ${data.localTotalExams} đề)!`,
          'default'
        );
      }
    } catch {
      showToast('Không kiểm tra được cập nhật bộ đề lúc này.', 'error');
    } finally {
      setCheckingExamUpdates(false);
    }
  };

  const allExams = useMemo(() => {
    const baseLibrary =
      SHOW_EXTERNAL_COPYRIGHTED_EXAMS && externalCatalogExams.length > 0
        ? externalCatalogExams
        : EXCLUSIVE_WORDNEST_EXAMS;
    const otaById = new Map(otaExams.map((e) => [e.id, e]));
    const mergedLibrary = baseLibrary.map((e) => otaById.get(e.id) || e);
    const libraryIds = new Set(baseLibrary.map((e) => e.id));
    for (const e of otaExams) {
      if (!libraryIds.has(e.id)) mergedLibrary.push(e);
    }
    const visibleLibrary = SHOW_EXTERNAL_COPYRIGHTED_EXAMS
      ? mergedLibrary
      : mergedLibrary.filter((e) => e.examOrigin === 'ai_generated');
    return [...visibleLibrary, ...customExams];
  }, [externalCatalogExams, otaExams, customExams]);

  const officialBookCount = useMemo(
    () => allExams.filter((e) => (e.examOrigin || 'official_book') === 'official_book').length,
    [allExams]
  );
  const aiGeneratedCount = useMemo(
    () => allExams.filter((e) => e.examOrigin === 'ai_generated').length,
    [allExams]
  );

  const sourceGroups = useMemo(() => {
    const set = new Set<string>();
    for (const e of allExams) {
      if (originFilter === 'official_book' && e.examOrigin === 'ai_generated') continue;
      if (originFilter === 'ai_generated' && e.examOrigin !== 'ai_generated') continue;
      if (e.sourceGroup) set.add(e.sourceGroup);
    }
    return Array.from(set);
  }, [allExams, originFilter]);

  const [selectedTestByGroup, setSelectedTestByGroup] = useState<Record<string, string>>({});

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allExams.filter((e) => {
      const origin: ExamOrigin = e.examOrigin || 'official_book';
      if (SHOW_EXTERNAL_COPYRIGHTED_EXAMS && originFilter !== 'all' && origin !== originFilter) {
        return false;
      }
      if (
        (!SHOW_EXTERNAL_COPYRIGHTED_EXAMS || originFilter === 'ai_generated') &&
        aiLevelFilter !== 'all' &&
        e.targetLevel !== aiLevelFilter
      ) {
        return false;
      }
      if (trackFilter !== 'all' && e.track !== trackFilter) return false;
      if (skillFilter !== 'all' && (e.skill || 'reading') !== skillFilter) return false;
      if (SHOW_EXTERNAL_COPYRIGHTED_EXAMS && originFilter !== 'ai_generated' && groupFilter !== 'all' && e.sourceGroup !== groupFilter) {
        return false;
      }
      if (q) {
        const hay = `${e.title} ${e.subtitle} ${e.badge} ${e.levelLabel || ''} ${e.targetLevel || ''} ${e.sourceGroup || ''} ${e.bookGroup || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [originFilter, aiLevelFilter, trackFilter, skillFilter, groupFilter, searchQuery, allExams]);

  const allBookCards = useMemo(() => {
    const grouped = new Map<string, ExamPaper[]>();
    const order: string[] = [];
    for (const exam of allExams) {
      const key = exam.bookGroup ? `book:${exam.bookGroup}` : `single:${exam.id}`;
      if (!grouped.has(key)) {
        grouped.set(key, []);
        order.push(key);
      }
      grouped.get(key)!.push(exam);
    }
    return order.map((key) => ({
      key,
      groupName: grouped.get(key)![0].bookGroup,
      tests: grouped.get(key)!,
    }));
  }, [allExams]);

  const savedExamSet = useMemo(() => new Set(savedExamIds), [savedExamIds]);

  const bookCards = useMemo(() => {
    const grouped = new Map<string, ExamPaper[]>();
    const order: string[] = [];
    for (const exam of filteredExams) {
      const key = exam.bookGroup ? `book:${exam.bookGroup}` : `single:${exam.id}`;
      if (!grouped.has(key)) {
        grouped.set(key, []);
        order.push(key);
      }
      grouped.get(key)!.push(exam);
    }
    const LEVEL_ORDER: Record<string, number> = {
      '450-550': 1,
      '600-700': 2,
      '750-850': 3,
      '850-990': 4,
    };
    const extractSetNumber = (label?: string): number => {
      if (!label) return 999;
      const m = label.match(/(?:Bộ|Test)\s*(\d+)/i);
      return m ? Number(m[1]) : 999;
    };
    const list = order
      .map((key) => ({
        key,
        groupName: grouped.get(key)![0].bookGroup,
        tests: grouped.get(key)!,
      }))
      .sort((a, b) => {
        const ea = a.tests[0];
        const eb = b.tests[0];
        const la = LEVEL_ORDER[ea.targetLevel || ''] ?? 99;
        const lb = LEVEL_ORDER[eb.targetLevel || ''] ?? 99;
        if (la !== lb) return la - lb;
        const sa = extractSetNumber(a.groupName || ea.title);
        const sb = extractSetNumber(b.groupName || eb.title);
        if (sa !== sb) return sa - sb;
        return (a.groupName || ea.title).localeCompare(b.groupName || eb.title, 'vi');
      });
    if (onlySaved) {
      return list.filter((card) => savedExamSet.has(card.key));
    }
    return list;
  }, [filteredExams, onlySaved, savedExamSet]);

  const handleToggleSaveBook = (bookKey: string, label: string) => {
    const added = toggleSavedExam(bookKey);
    showToast(
      added ? `Đã lưu "${label}" vào mục Của tôi!` : `Đã gỡ "${label}" khỏi mục Của tôi.`,
      added ? 'success' : 'default'
    );
  };

  const handleDeleteCustomExam = async (paper: ExamPaper) => {
    try {
      await deleteCustomPdfExam(paper.id, paper.pdfStorageId);
      setCustomExams((prev) => prev.filter((e) => e.id !== paper.id));
      showToast(`Đã xóa đề PDF "${paper.title}".`, 'default');
    } catch {
      showToast('Không thể xóa đề PDF này.', 'error');
    }
  };

  const allExamsRef = useRef<ExamPaper[]>(allExams);
  const activeSessionRef = useRef(activeSession);
  const shelfModeRef = useRef(shelfMode);
  const activePlanTierRef = useRef(activePlanTier);

  useEffect(() => {
    allExamsRef.current = allExams;
    activeSessionRef.current = activeSession;
    shelfModeRef.current = shelfMode;
    activePlanTierRef.current = activePlanTier;
  }, [allExams, activeSession, shelfMode, activePlanTier]);

  // Listen to browser Back/Forward (`popstate`) to sync shelfMode & ExamStudio cleanly (T3-04 & T3-03)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const parsed = parseSpaUrlState(window.location.search);
      const currentSession = activeSessionRef.current;

      if (currentSession) {
        const stayingInSamePaper =
          parsed.tab === 'exam' && parsed.examPaperId === currentSession.exam.id;
        if (!stayingInSamePaper) {
          if (mockSessionActiveRef.current) {
            // Respect mock exam confirmation before leaving on browser Back
            if (parsed.tab !== 'exam') {
              useWordNestStore.setState({ activeTab: 'exam' });
            }
            syncBrowserUrl({
              tab: 'exam',
              examShelf: shelfModeRef.current,
              examPaperId: currentSession.exam.id,
              examMode: 'mock',
            });
            setLeaveRequestTick((v) => v + 1);
            return;
          }
          setActiveSession(null);
          setSavedDrafts(listExamDrafts());
        }
      }

      if (parsed.tab !== 'exam') return;

      setShelfMode(parsed.examShelf);
      if (parsed.examPaperId && !currentSession) {
        const found = allExamsRef.current.find((e) => e.id === parsed.examPaperId);
        if (
          found &&
          canAccessExam(activePlanTierRef.current, found.id, {
            isCustomExam: isCustomExamPaper(found),
          }).allowed
        ) {
          setActiveSession({ exam: found, mode: parsed.examMode });
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Listen for CommandPalette (`Ctrl+K`) direct exam launch & ProgressView weak-Part direct launch (UX-301 & UX-303)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const openByExamId = (examId: string, partNum?: number) => {
      const target = allExamsRef.current.find((e) => e.id === examId);
      if (!target) return;
      const access = canAccessExam(activePlanTierRef.current, target.id, {
        isCustomExam: isCustomExamPaper(target),
      });
      if (!access.allowed) {
        const reason =
          access.reasonVi ||
          'Đề này thuộc gói Tự Học trở lên. Nâng cấp để mở trọn 14 Bộ Đề Thực Chiến (2.800 câu) hoặc làm thử Bộ 1 miễn phí trước nhé!';
        trackProductEvent('paywall_prompt_viewed', {
          exam_id: target.id,
          tier: activePlanTierRef.current,
          surface: 'exam_deep_link',
        });
        showToast(reason, 'error');
        setLockedExamPrompt({ examTitle: target.title, reason });
        return;
      }
      setActiveSession({ exam: target, mode: 'tutor', initialPartNumber: partNum });
    };

    try {
      const jumpId = window.sessionStorage.getItem('wn_exam_jump_id');
      if (jumpId) {
        window.sessionStorage.removeItem('wn_exam_jump_id');
        openByExamId(jumpId);
      }
      const targetPartRaw = window.sessionStorage.getItem('wn_exam_target_part');
      const targetSec = window.sessionStorage.getItem('wn_exam_target_section');
      if (targetPartRaw) {
        window.sessionStorage.removeItem('wn_exam_target_part');
        window.sessionStorage.removeItem('wn_exam_target_section');
        const partNum = Number(targetPartRaw);
        const preferredSkill = targetSec === 'listening' ? 'listening' : 'reading';
        const accessible = allExamsRef.current.find(
          (e) =>
            (e.skill || 'reading') === preferredSkill &&
            canAccessExam(activePlanTierRef.current, e.id, { isCustomExam: isCustomExamPaper(e) }).allowed
        );
        if (accessible && Number.isFinite(partNum) && partNum >= 1 && partNum <= 7) {
          setActiveSession({ exam: accessible, mode: 'tutor', initialPartNumber: partNum });
        }
      }
    } catch {
      // ignore storage errors
    }

    const onOpenExamEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ examId?: string }>).detail;
      if (detail?.examId) openByExamId(detail.examId);
    };
    window.addEventListener('wordnest:open-exam-id', onOpenExamEvent);
    return () => window.removeEventListener('wordnest:open-exam-id', onOpenExamEvent);
  }, [showToast]);

  const handleResumeDraftExam = useCallback(
    (examId: string, mode: 'tutor' | 'mock', questionId?: string) => {
      clearReturnToDraftExam();
      const target = allExamsRef.current.find((e) => e.id === examId);
      if (!target) {
        showToast('Không tìm thấy đề thi đang làm dở trong kho đề.', 'error');
        return;
      }
      const savedDraft = loadExamDraft(examId);
      handleStartExam(target, savedDraft?.mode || mode, questionId);
    },
    [handleStartExam, showToast]
  );

  if (activeSession) {
    return (
      <ExamStudio
        key={`${activeSession.exam.id}:${activeSession.mode}`}
        exam={activeSession.exam}
        initialMode={activeSession.mode}
        initialQuestionId={activeSession.questionId}
        initialPartNumber={activeSession.initialPartNumber}
        onBack={handleExitExamStudio}
        onMockSessionActiveChange={handleMockSessionActiveChange}
        externalLeaveRequestTick={leaveRequestTick}
        onResumeDraftExam={handleResumeDraftExam}
        onPracticeSimilar={(preset: BuilderPracticePreset) => {
          if (!isCustomExamPaper(activeSession.exam)) {
            const existingDraft = loadExamDraft(activeSession.exam.id);
            if (existingDraft) {
              saveReturnToDraftExam({
                examId: activeSession.exam.id,
                examTitle: activeSession.exam.title,
                mode: existingDraft.mode,
              });
            }
          }
          savePendingBuilderPreset(preset);
          try {
            window.sessionStorage.setItem('wn_exam_initial_shelf', 'builder');
          } catch {
            // ignore
          }
          handleExitExamStudio();
        }}
      />
    );
  }

  if (activeSwSkill) {
    return (
      <SpeakingWritingStudio
        initialSkill={activeSwSkill}
        onBack={() => setActiveSwSkill(null)}
      />
    );
  }

  void connStatus;

  const historyBadgeCount = examMistakes.length > 0 ? examMistakes.length : examHistory.length;
  const activeExamFilterCount =
    (aiLevelFilter !== 'all' ? 1 : 0) +
    (skillFilter !== 'all' ? 1 : 0) +
    (trackFilter !== 'all' ? 1 : 0) +
    (onlySaved ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* ═══ UNIFIED CATALOG WORKSPACE HEADER (Standard PageHeader + 3-Tab PageTabs) ═══ */}
      <div data-exam-update-bar="true">
        <PageHeader
          title={
            <span className="inline-flex items-center gap-2 flex-wrap">
              <span>Luyện đề</span>
              {!SHOW_IELTS_TRACK && (
                <span
                  data-testid="toeic-only-track-badge"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-sans font-semibold border align-middle"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border2)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <GraduationCap className="w-3 h-3" />
                  <span>TOEIC L&amp;R</span>
                </span>
              )}
              {examUpdateInfo?.hasExamUpdate ? (
                <button
                  type="button"
                  disabled={syncingExamOta}
                  onClick={() => void handleSyncExamOta()}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-sans font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60"
                  style={{ backgroundColor: 'var(--green)' }}
                >
                  {syncingExamOta
                    ? 'Đang tải...'
                    : `Có đề mới v${examUpdateInfo.latestVersion}`}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={checkingExamUpdates}
                  onClick={() => void handleCheckExamUpdates()}
                  title={`Kho đề v${examUpdateInfo?.localVersion || LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion} — Kiểm tra đề mới`}
                  aria-label="Kiểm tra cập nhật kho đề"
                  className="w-7 h-7 rounded-lg inline-flex items-center justify-center hover:bg-black/5 disabled:opacity-50 cursor-pointer shrink-0"
                  style={{ color: 'var(--text3)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingExamUpdates ? 'animate-spin' : ''}`} />
                </button>
              )}
            </span>
          }
          subtitle={
            <span className="inline-flex items-center flex-wrap gap-x-2 gap-y-0.5">
              <span>
                {allBookCards.length} bộ đề chuẩn ({allExams.length} bài) · Luyện trọn bộ hoặc bài ngắn theo chủ đề
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('journey')}
                className="font-semibold hover:underline cursor-pointer inline-flex items-center gap-0.5"
                style={{ color: 'var(--accent-text)' }}
              >
                <span>Xem Hành trình</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </span>
          }
          actions={
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="btn-live-mock-event"
                onClick={() => setLiveEventOpen(true)}
                className="hidden sm:inline-flex h-9 px-3 rounded-xl border text-xs font-medium items-center gap-1.5 cursor-pointer transition-colors hover:bg-black/[0.02] whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
                title="Chế độ Thi Thử Đồng Loạt cho CLB & Lớp học"
              >
                <Timer className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                <span>Thi thử CLB</span>
              </button>
              <button
                type="button"
                data-testid="btn-open-toeic-sw-studio"
                onClick={() => setActiveSwSkill('speaking')}
                className="inline-flex min-h-[40px] sm:min-h-[36px] h-10 sm:h-9 px-3 rounded-xl border text-xs font-semibold items-center gap-1.5 cursor-pointer transition-colors hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--zone-border)',
                  color: 'var(--accent-text)',
                }}
                title="Phòng luyện TOEIC Speaking & Writing chuẩn thực chiến (thang 0–200)"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Nói &amp; Viết</span>
              </button>
              {SHOW_IELTS_TRACK && (
                <button
                  type="button"
                  onClick={() => setActiveSwSkill('writing')}
                  className="hidden sm:inline-flex h-9 px-3 rounded-xl text-xs font-semibold border items-center gap-1.5 cursor-pointer transition-colors hover:bg-black/[0.02]"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border2)',
                    color: 'var(--text)',
                  }}
                >
                  <PenTool className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                  Luyện Viết
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                title="Cài đặt Cô My"
                aria-label="Cài đặt Cô My"
                className="w-10 h-10 sm:w-9 sm:h-9 min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl border inline-flex items-center justify-center cursor-pointer transition-colors hover:bg-black/[0.02] shrink-0"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <Settings2 className="w-4 h-4" />
              </button>
            </div>
          }
        >
          {/* ═══ CLEAN 3-TAB UNDERLINE NAVIGATION (Roadmap lives in its dedicated Sidebar page) ═══ */}
          <PageTabs
            ariaLabel="Chế độ luyện đề"
            mobileLayout="grid-mobile"
            activeId={shelfMode === 'roadmap' ? 'library' : shelfMode}
            onSelect={(id) => handleSelectShelfMode(id)}
            tabs={[
              {
                id: 'library',
                label: 'Đề TOEIC chuẩn',
                shortLabel: 'Đề chuẩn',
                badge: allBookCards.length > 0 ? String(allBookCards.length) : undefined,
                icon: Library,
                testId: 'shelf-tab-library',
              },
              {
                id: 'builder',
                label: 'Luyện theo chủ đề',
                shortLabel: 'Chủ đề',
                icon: ShoppingBasket,
                testId: 'shelf-tab-builder',
              },
              {
                id: 'history',
                label: 'Sổ lỗi & Lịch sử',
                shortLabel: 'Sổ lỗi',
                badge: historyBadgeCount > 0 ? String(historyBadgeCount) : undefined,
                icon: History,
                testId: 'shelf-tab-history',
              },
            ]}
          />
        </PageHeader>
      </div>

      {/* Unfinished Exam Draft Quick-Resume Banner (Đợt 11) */}
      {(() => {
        const resumable = savedDrafts
          .map((d) => ({ draft: d, exam: allExams.find((e) => e.id === d.examId) }))
          .find((item): item is { draft: ExamDraftRecord; exam: ExamPaper } => Boolean(item.exam));
        if (!resumable) return null;
        const { draft, exam: draftExam } = resumable;
        const minsLeft = Math.max(1, Math.round(draft.remainingSec / 60));
        return (
          <div
            data-testid="exam-unfinished-draft-banner"
            className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--accent)' }}
          >
            <div className="space-y-0.5 min-w-0">
              <div className="text-[11px] font-bold" style={{ color: 'var(--accent-text)' }}>
                Bài thi đang làm dở (đã tự lưu nháp)
              </div>
              <p className="text-xs sm:text-sm font-semibold truncate">{draftExam.title}</p>
              <p className="text-xs" style={{ color: 'var(--text2)' }}>
                Đã chọn <strong>{draft.answeredCount}/{draft.totalQuestions} câu</strong> · còn khoảng{' '}
                <strong>{minsLeft} phút</strong>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="btn-banner-resume-draft"
                onClick={() => handleStartExam(draftExam, draft.mode)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                onClick={() => {
                  clearExamDraft(draft.examId);
                  clearReturnToDraftExam();
                  setSavedDrafts(listExamDrafts());
                  showToast('Đã xóa bản nháp bài thi.', 'default');
                }}
                className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-80"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text3)' }}
              >
                Xóa nháp
              </button>
            </div>
          </div>
        );
      })()}

      {/* ═══ TAB CONTENT ═══ */}
      {shelfMode === 'builder' ? (
        <CustomExamBuilderPanel
          onStartExam={(paper, mode) => handleStartExam(paper, mode)}
          onOpenWarmup={(paper) => setWarmupExam(paper)}
          onResumeDraftExam={handleResumeDraftExam}
        />
      ) : shelfMode === 'roadmap' ? (
        <div
          className="rounded-2xl border p-6 text-center space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <p className="font-serif-display text-lg font-semibold" style={{ color: 'var(--text)' }}>
            Hành trình 6 Chặng đã có không gian riêng
          </p>
          <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text2)' }}>
            Theo dõi chặng học, điểm XP và mở khóa từng mốc TOEIC tập trung tại mục Hành trình trên thanh bên.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('journey')}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <span>Mở trang Hành trình</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleSelectShelfMode('library')}
              className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              Về Kho đề TOEIC
            </button>
          </div>
        </div>
      ) : shelfMode === 'history' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Mistake Notebook */}
          <section
            className="rounded-2xl border p-5 space-y-4"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-serif-display font-semibold text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" style={{ color: 'var(--wood)' }} />
                  Sổ tay lỗi sai ({examMistakes.length})
                </h2>
                {examMistakes.length > 0 && (() => {
                  const resolvedCnt = examMistakes.filter((m) => Boolean(m.resolvedAt)).length;
                  return (
                    <span
                      data-testid="mistake-resolved-badge"
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: resolvedCnt > 0 ? 'var(--green-soft)' : 'var(--bg2)',
                        color: resolvedCnt > 0 ? 'var(--green-text)' : 'var(--text3)',
                      }}
                    >
                      Đã khắc phục {resolvedCnt}/{examMistakes.length}
                    </span>
                  );
                })()}
              </div>
              {examMistakes.length > 0 && (
                <button
                  type="button"
                  data-testid="btn-history-mistake-drill"
                  disabled={loadingMistakeDrill}
                  onClick={async () => {
                    if (loadingMistakeDrill) return;
                    setLoadingMistakeDrill(true);
                    try {
                      const unresolved = examMistakes.filter((m) => !m.resolvedAt);
                      const drillSource = unresolved.length > 0 ? unresolved : examMistakes;
                      const res = await fetch('/api/custom-exam/assemble', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify({
                          action: 'mistake_drill',
                          examMode: 'tutor',
                          mistakes: drillSource,
                          maxQuestions: 20,
                        }),
                      });
                      const data = await res.json().catch(() => null);
                      if (res.ok && data?.ok && data.paper) {
                        handleStartExam(data.paper, 'tutor');
                      } else {
                        showToast(data?.error || 'Không thể tạo đề ôn lỗi sai lúc này.', 'error');
                      }
                    } catch {
                      showToast('Không thể kết nối máy chủ để tạo bài ôn lỗi. Vui lòng thử lại.', 'error');
                    } finally {
                      setLoadingMistakeDrill(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {loadingMistakeDrill ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                  Luyện lại toàn bộ lỗi sai
                </button>
              )}
            </div>

            {examMistakes.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--text3)' }}>
                Chưa có lỗi sai nào được ghi nhận. Hoàn thành 1 đề để hệ thống tự gom các câu cần ôn lại cho bạn.
              </p>
            ) : (
              <div className={`space-y-2.5 ${showAllMistakes ? 'max-h-none' : 'max-h-[560px] overflow-y-auto'} pr-1`}>
                {(showAllMistakes ? examMistakes : examMistakes.slice(0, 8)).map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl border space-y-1.5 text-xs"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className="font-semibold line-clamp-1" style={{ color: 'var(--text)' }}>
                          Câu #{m.questionNumber} · {m.examTitle}
                        </span>
                        {m.resolvedAt ? (
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                            style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                          >
                            Đã khắc phục
                          </span>
                        ) : (m.resolvedCorrectCount || 0) > 0 ? (
                          <span
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                          >
                            Đúng {m.resolvedCorrectCount}/2 lần
                          </span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => clearExamMistake(m.id)}
                        aria-label="Đánh dấu đã hiểu lỗi này"
                        className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
                        style={{ color: 'var(--text3)' }}
                        title="Đánh dấu đã khắc phục"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p style={{ color: 'var(--text2)' }} className="line-clamp-2 leading-relaxed">
                      {m.explanationVi || 'Nâng cấp gói Tự Học (149k/năm) để xem lời giải chi tiết câu này.'}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1">
                        {m.skillTags.map((t) => (
                          <span
                            key={t}
                            className="text-[10.5px] font-medium px-2 py-0.5 rounded-md"
                            style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                          >
                            {SKILL_TAG_LABELS_VI[t] || t}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center gap-3 shrink-0 flex-wrap">
                        <button
                          type="button"
                          data-testid="btn-mistake-practice-similar"
                          onClick={() => {
                            savePendingBuilderPreset(
                              inferPracticePresetFromQuestion({
                                questionNumber: m.questionNumber,
                                partLabel: m.examTitle,
                                explanationVi: m.explanationVi,
                                skillTags: m.skillTags,
                                sourceLabel: `Khắc phục câu hay nhầm (Câu #${m.questionNumber})`,
                              })
                            );
                            handleSelectShelfMode('builder');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg border cursor-pointer hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border2)',
                            color: 'var(--text)',
                          }}
                        >
                          <span>Luyện thêm cùng dạng</span>
                        </button>
                        {(() => {
                          const targetExam = allExams.find((e) => e.id === m.examId);
                          if (!targetExam) return null;
                          return (
                            <button
                              type="button"
                              onClick={() => handleStartExam(targetExam, 'tutor', m.questionId)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline cursor-pointer shrink-0"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              <span>Ôn lại cùng Cô My</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                ))}
                {examMistakes.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAllMistakes((v) => !v)}
                    className="w-full py-2 text-xs font-semibold rounded-xl border cursor-pointer hover:bg-black/[0.02]"
                    style={{ borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                  >
                    {showAllMistakes ? 'Thu gọn' : `Xem tất cả ${examMistakes.length} lỗi sai`}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Recent Exam Attempts */}
          <section
            className="rounded-2xl border p-5 space-y-4"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <h2 className="font-serif-display font-semibold text-base flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Lịch sử luyện đề ({examHistory.length})
            </h2>
            {examHistory.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs" style={{ color: 'var(--text3)' }}>
                  Bạn chưa nộp bài thi nào. Chọn một Đề TOEIC chuẩn hoặc vào mục Luyện theo chủ đề để bắt đầu nhé.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const firstExam = allExams[0];
                    if (firstExam) {
                      handleStartExam(firstExam, 'tutor');
                    } else {
                      handleSelectShelfMode('builder');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Bắt đầu luyện đề
                </button>
              </div>
            ) : (
              <div className={`space-y-2.5 ${showAllHistory ? 'max-h-none' : 'max-h-[560px] overflow-y-auto'} pr-1`}>
                {(showAllHistory ? examHistory : examHistory.slice(0, 8)).map((att) => {
                  const matchedPaper = allExams.find((e) => e.id === att.examId);
                  return (
                    <div
                      key={att.id}
                      className="p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate" style={{ color: 'var(--text)' }}>
                          {att.examTitle}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                          {att.mode === 'mock' ? 'Thi thử' : 'Học kèm Cô My'} ·{' '}
                          {att.unkeyed || (att.numericScore === 0 && att.scoreLabel.startsWith('Đã hoàn thành'))
                            ? 'Chưa có đáp án tự chấm'
                            : `${att.correctCount}/${att.totalCount} câu đúng`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className="px-2.5 py-1 rounded-lg font-semibold text-[11px]"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                        >
                          {att.scoreLabel}
                        </span>
                        {matchedPaper && (
                          <button
                            type="button"
                            data-testid="btn-reopen-history-exam"
                            onClick={() => handleStartExam(matchedPaper, 'tutor')}
                            className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85"
                            style={{
                              backgroundColor: 'var(--card)',
                              borderColor: 'var(--border2)',
                              color: 'var(--text)',
                            }}
                          >
                            Mở lại đề
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {examHistory.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAllHistory((v) => !v)}
                    className="w-full py-2 text-xs font-semibold rounded-xl border cursor-pointer hover:bg-black/[0.02]"
                    style={{ borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                  >
                    {showAllHistory ? 'Thu gọn' : `Xem tất cả ${examHistory.length} lượt thi`}
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          {/* ═══ SINGLE CALM FILTER BAR (Mobile 1-row Search + Filter Toggle; Desktop 1-row inline) ═══ */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Desktop inline filters (>= sm) */}
              <div className="hidden sm:flex flex-wrap items-center gap-2">
                {SHOW_IELTS_TRACK && (
                  <div
                    className="inline-flex items-center p-0.5 rounded-xl border"
                    style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
                    role="group"
                    aria-label="Loại chứng chỉ"
                  >
                    {(
                      [
                        { id: 'all', label: 'Tất cả' },
                        { id: 'toeic_lr', label: 'TOEIC' },
                        { id: 'ielts_academic', label: 'IELTS' },
                      ] as const
                    ).map((tab) => {
                      const active = trackFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTrackFilter(tab.id)}
                          className="px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--card)' : 'transparent',
                            color: active ? 'var(--text)' : 'var(--text2)',
                            boxShadow: active ? 'var(--shadow-sm)' : 'none',
                          }}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {(!SHOW_EXTERNAL_COPYRIGHTED_EXAMS || originFilter === 'ai_generated') && (
                  <select
                    aria-label="Lọc theo trình độ"
                    value={aiLevelFilter}
                    onChange={(e) => setAiLevelFilter(e.target.value as 'all' | AiExamTargetLevel)}
                    className="h-9 px-3 rounded-xl border text-xs font-medium outline-none cursor-pointer"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: aiLevelFilter !== 'all' ? 'var(--accent)' : 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <option value="all">Mọi trình độ</option>
                    {AI_EXAM_LEVELS.map((lv) => (
                      <option key={lv.id} value={lv.id}>
                        {lv.shortLabel}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  aria-label="Lọc theo kỹ năng"
                  value={skillFilter}
                  onChange={(e) => setSkillFilter(e.target.value as 'all' | 'listening' | 'reading')}
                  className="h-9 px-3 rounded-xl border text-xs font-medium outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: skillFilter !== 'all' ? 'var(--accent)' : 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <option value="all">Nghe &amp; Đọc</option>
                  <option value="listening">Kỹ năng Nghe</option>
                  <option value="reading">Kỹ năng Đọc</option>
                </select>

                <button
                  type="button"
                  data-testid="shelf-tab-mine"
                  onClick={() => setOnlySaved((v) => !v)}
                  className="h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: onlySaved ? 'var(--accent-soft)' : 'var(--card)',
                    borderColor: onlySaved ? 'var(--accent)' : 'var(--border)',
                    color: onlySaved ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Đã lưu ({savedExamIds.length})</span>
                </button>

                {SHOW_EXTERNAL_COPYRIGHTED_EXAMS && (
                  <select
                    aria-label="Nguồn đề"
                    value={originFilter}
                    onChange={(e) => {
                      const next = e.target.value as 'all' | ExamOrigin;
                      setOriginFilter(next);
                      setGroupFilter('all');
                      if (next !== 'ai_generated') setAiLevelFilter('all');
                    }}
                    className="h-9 px-3 rounded-xl border text-xs font-medium outline-none cursor-pointer"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <option value="all">Tất cả nguồn ({allExams.length})</option>
                    <option value="official_book">Đề sách gốc ({officialBookCount})</option>
                    <option value="ai_generated">Đề WordNest ({aiGeneratedCount})</option>
                  </select>
                )}

                {SHOW_EXTERNAL_COPYRIGHTED_EXAMS && originFilter !== 'ai_generated' && sourceGroups.length > 0 && (
                  <select
                    aria-label="Nhà xuất bản"
                    value={groupFilter}
                    onChange={(e) => setGroupFilter(e.target.value)}
                    className="h-9 px-3 rounded-xl border text-xs font-medium outline-none cursor-pointer"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <option value="all">Mọi bộ sách</option>
                    {sourceGroups.map((grp) => (
                      <option key={grp} value={grp}>
                        {grp}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Search + Mobile Filter Trigger (1 compact row on Mobile so Card #1 appears above the fold!) */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search
                    className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--text3)' }}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên đề, trình độ..."
                    className="h-10 sm:h-9 w-full pl-9 pr-3 rounded-xl border text-xs outline-none transition-colors"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((v) => !v)}
                  aria-expanded={mobileFiltersOpen}
                  className="sm:hidden h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  style={{
                    backgroundColor:
                      mobileFiltersOpen || activeExamFilterCount > 0 ? 'var(--accent-soft)' : 'var(--card)',
                    borderColor:
                      mobileFiltersOpen || activeExamFilterCount > 0 ? 'var(--accent)' : 'var(--border)',
                    color:
                      mobileFiltersOpen || activeExamFilterCount > 0 ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Lọc{activeExamFilterCount > 0 ? ` (${activeExamFilterCount})` : ''}</span>
                </button>
              </div>
            </div>

            {/* Mobile Collapsible Filter & Extra Modes Drawer */}
            {mobileFiltersOpen && (
              <div
                className="sm:hidden rounded-2xl border p-3 space-y-2.5"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Lọc theo trình độ"
                    value={aiLevelFilter}
                    onChange={(e) => setAiLevelFilter(e.target.value as 'all' | AiExamTargetLevel)}
                    className="h-10 px-3 rounded-xl border text-xs font-medium outline-none"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: aiLevelFilter !== 'all' ? 'var(--accent)' : 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <option value="all">Mọi trình độ</option>
                    {AI_EXAM_LEVELS.map((lv) => (
                      <option key={lv.id} value={lv.id}>
                        {lv.shortLabel}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Lọc theo kỹ năng"
                    value={skillFilter}
                    onChange={(e) => setSkillFilter(e.target.value as 'all' | 'listening' | 'reading')}
                    className="h-10 px-3 rounded-xl border text-xs font-medium outline-none"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: skillFilter !== 'all' ? 'var(--accent)' : 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <option value="all">Nghe &amp; Đọc</option>
                    <option value="listening">Kỹ năng Nghe</option>
                    <option value="reading">Kỹ năng Đọc</option>
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlySaved((v) => !v)}
                    className="h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: onlySaved ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: onlySaved ? 'var(--accent)' : 'var(--border)',
                      color: onlySaved ? 'var(--accent-text)' : 'var(--text2)',
                    }}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>Đã lưu ({savedExamIds.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSwSkill('speaking')}
                    className="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border2)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Nói &amp; Viết</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiveEventOpen(true)}
                    className="h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text2)',
                    }}
                  >
                    <Timer className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                    <span>Thi thử CLB</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ═══ CLEAN BREATHING EXAM BOOK CARDS ═══ */}
          {bookCards.length === 0 ? (
            <div
              className="rounded-2xl border p-10 text-center space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <Bookmark className="w-7 h-7 mx-auto opacity-35" style={{ color: 'var(--accent-text)' }} />
              <div className="space-y-1">
                <h3 className="font-serif-display font-semibold text-base">
                  {onlySaved
                    ? 'Chưa có bộ đề nào được lưu'
                    : 'Chưa có bộ đề ở mức lọc này'}
                </h3>
                <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text3)' }}>
                  {onlySaved
                    ? 'Bấm biểu tượng Lưu ở góc trên thẻ đề để giữ lại những bộ đề bạn đang học.'
                    : 'Bạn có thể bỏ bộ lọc để xem các đề hiện có hoặc chuyển sang mục Luyện theo chủ đề để luyện đúng phần mình muốn.'}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setOnlySaved(false);
                    setAiLevelFilter('all');
                    setTrackFilter('all');
                    setSkillFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:bg-black/[0.02]"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                >
                  Xem tất cả đề hiện có
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectShelfMode('builder')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <ShoppingBasket className="w-3.5 h-3.5" />
                  Mở Luyện theo chủ đề
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {bookCards.slice(0, visibleCount).map(({ key, groupName, tests }) => {
                const selectedId = selectedTestByGroup[key];
                const paper = tests.find((t) => t.id === selectedId) || tests[0];
                const isMultiTestBook = tests.length > 1;
                const isSaved = savedExamSet.has(key);
                const bookLabel = groupName || paper.title;
                const lastAttempt = examHistory.find((h) => h.examId === paper.id);
                const hasKey = paper.questions.some(
                  (q) => q.hasAnswerKey !== false && Boolean(q.correctAnswer)
                );
                const levelText = paper.targetLevel
                  ? AI_EXAM_LEVEL_MAP[paper.targetLevel]?.shortLabel || paper.targetLevel
                  : 'Thực chiến';
                const isGoalRecommended = paper.targetLevel === recommendedTargetLevel;
                const examAccess = canAccessExam(activePlanTier, paper.id, {
                  isCustomExam: isCustomExamPaper(paper),
                });

                return (
                  <article
                    key={key}
                    data-testid="exam-card"
                    data-goal-recommended={isGoalRecommended ? 'true' : undefined}
                    onMouseEnter={() => {
                      if (examAccess.allowed && paper.latexUrl) {
                        preloadExamLatex(paper.latexUrl);
                      }
                    }}
                    onFocus={() => {
                      if (examAccess.allowed && paper.latexUrl) {
                        preloadExamLatex(paper.latexUrl);
                      }
                    }}
                    className="wn-card-virtual rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center gap-5 transition-all hover:shadow-md"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: isGoalRecommended ? 'var(--accent)' : 'var(--border)',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    {/* Cover + Clean Info */}
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      {paper.coverImageUrl ? (
                        <div
                          className="rounded-xl shrink-0 border overflow-hidden bg-white p-1 flex items-center justify-center"
                          style={{ borderColor: 'var(--border)', width: 84, height: 112 }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={resolveMediaUrl(paper.coverImageUrl) || paper.coverImageUrl}
                            alt={groupName || paper.title}
                            width={76}
                            height={104}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-contain"
                            style={{ maxWidth: 76, maxHeight: 104 }}
                          />
                        </div>
                      ) : (
                        <div
                          className="rounded-xl shrink-0 p-2.5 flex flex-col justify-between text-white select-none"
                          style={{ backgroundColor: 'var(--forest-dark)', width: 84, height: 112 }}
                        >
                          <span className="text-[10px] font-bold tracking-wider uppercase opacity-80">
                            WORDNEST
                          </span>
                          <div>
                            <div className="text-xs font-semibold leading-tight">
                              {paper.skill === 'listening' ? 'Listening' : 'Reading'}
                            </div>
                            <div className="text-[10px] opacity-75">{paper.questions.length} câu</div>
                          </div>
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-2">
                        {/* Quiet Eyebrow + Standard Exam Badge + Bookmark */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              data-testid="badge-wordnest-origin"
                              className="text-[11px] font-semibold tracking-wide"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              WordNest · {levelText}
                            </span>
                            <Badge tone="neutral">Đề chuẩn</Badge>
                            {isGoalRecommended && (
                              <Badge
                                tone="accent"
                                data-testid="badge-goal-recommended"
                                icon={<Star className="w-2.5 h-2.5 fill-current shrink-0" />}
                              >
                                Phù hợp mục tiêu
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              data-testid="btn-toggle-save-exam"
                              onClick={() => handleToggleSaveBook(key, bookLabel)}
                              className="min-h-[40px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer hover:bg-black/[0.03]"
                              style={{
                                color: isSaved ? 'var(--wood)' : 'var(--text3)',
                              }}
                              title={isSaved ? 'Bỏ lưu bộ đề này' : 'Lưu bộ đề này'}
                              aria-pressed={isSaved}
                            >
                              {isSaved ? (
                                <BookmarkCheck className="w-3.5 h-3.5" />
                              ) : (
                                <Bookmark className="w-3.5 h-3.5" />
                              )}
                              <span>{isSaved ? 'Đã lưu' : 'Lưu'}</span>
                            </button>
                            {paper.isCustomPdf && !paper.isLibraryDriveExam && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteCustomExam(paper)}
                                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                                style={{ color: 'var(--text3)' }}
                                title="Xóa đề này"
                                aria-label={`Xóa đề ${paper.title}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Clean Serif Title */}
                        <h3 className="font-serif-display font-semibold text-base sm:text-lg leading-snug line-clamp-2">
                          {groupName || paper.title}
                        </h3>

                        {/* Single Quiet Metadata Line (Zero rainbow pill soup!) */}
                        <div
                          className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs"
                          style={{ color: 'var(--text2)' }}
                        >
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" style={{ color: 'var(--text3)' }} />
                            {paper.durationMin} phút · {paper.questions.length} câu
                          </span>
                          {paper.audioUrl && <span>· Có audio 4 giọng</span>}
                          {hasKey && (
                            <span data-testid="badge-has-key">
                              {hasStaticExamExplanations(paper.id)
                                ? `· Đáp án & giải thích chi tiết ${paper.questions.length}/${paper.questions.length} câu`
                                : '· Có đáp án & giải thích'}
                            </span>
                          )}
                          {lastAttempt && (
                            <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                              · Gần nhất: {lastAttempt.scoreLabel}
                            </span>
                          )}
                        </div>

                        {/* Clean Neutral Part Switcher (LC / RC or Test 1..N) */}
                        {isMultiTestBook && (
                          <div className="pt-1">
                            <div
                              className="inline-flex items-center gap-1 p-0.5 rounded-xl border flex-wrap"
                              style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
                            >
                              {(() => {
                                const hasMixedSkills =
                                  tests.some((x) => x.skill === 'listening') &&
                                  tests.some((x) => x.skill === 'reading');
                                const sameTestNum =
                                  tests.length === 2 &&
                                  tests[0].testNumber === tests[1].testNumber;
                                return tests.map((t, idx) => {
                                  const active = t.id === paper.id;
                                  const label = hasMixedSkills
                                    ? sameTestNum
                                      ? t.skill === 'listening'
                                        ? 'Listening (LC)'
                                        : 'Reading (RC)'
                                      : `Test ${t.testNumber || idx + 1} · ${t.skill === 'listening' ? 'LC' : 'RC'}`
                                    : `Test ${t.testNumber || idx + 1}`;
                                  return (
                                    <button
                                      key={t.id}
                                      type="button"
                                      onClick={() =>
                                        setSelectedTestByGroup((prev) => ({ ...prev, [key]: t.id }))
                                      }
                                      className="min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1 rounded-[9px] text-xs font-semibold transition-all cursor-pointer"
                                      style={{
                                        backgroundColor: active ? 'var(--card)' : 'transparent',
                                        color: active ? 'var(--text)' : 'var(--text2)',
                                        boxShadow: active ? 'var(--shadow-sm)' : 'none',
                                      }}
                                    >
                                      {label}
                                    </button>
                                  );
                                });
                              })()}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right Action Area: 1 Clear Primary CTA + 2 Quiet Secondary Buttons */}
                    <div
                      className="flex flex-col gap-2 md:w-56 md:shrink-0 pt-3 md:pt-0 border-t md:border-t-0 md:border-l md:pl-5"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {examAccess.allowed ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartExam(paper, 'tutor')}
                            title="Làm bài từng câu, xem đáp án và hỏi Cô My ngay khi gặp câu khó"
                            className="w-full min-h-[44px] sm:min-h-0 py-2.5 px-4 rounded-xl text-xs sm:text-[13px] font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-92 shadow-xs whitespace-nowrap"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            <GraduationCap className="w-4 h-4 shrink-0" />
                            <span>Học kèm Cô My</span>
                          </button>

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              data-testid="btn-card-warmup"
                              onClick={() => setWarmupExam(paper)}
                              className="min-h-[44px] sm:min-h-0 py-2 px-2 rounded-xl text-[11.5px] font-medium border inline-flex items-center justify-center gap-1 cursor-pointer transition-colors hover:bg-black/[0.02] whitespace-nowrap"
                              style={{
                                backgroundColor: 'var(--bg)',
                                borderColor: 'var(--border)',
                                color: 'var(--text)',
                              }}
                              title="Ôn nhanh từ vựng & dạng câu trước khi vào làm bài"
                            >
                              <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                              <span>Ôn trước</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartExam(paper, 'mock')}
                              title="Thi bấm giờ như phòng thi thật, chấm điểm sau khi nộp bài"
                              className="min-h-[44px] sm:min-h-0 py-2 px-2 rounded-xl text-[11.5px] font-medium border inline-flex items-center justify-center gap-1 cursor-pointer transition-colors hover:bg-black/[0.02] whitespace-nowrap"
                              style={{
                                backgroundColor: 'var(--bg)',
                                borderColor: 'var(--border)',
                                color: 'var(--text)',
                              }}
                            >
                              <Timer className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text2)' }} />
                              <span>Thi thử</span>
                            </button>
                          </div>
                          <p
                            className="text-[10.5px] leading-snug text-center"
                            style={{ color: 'var(--text3)' }}
                          >
                            Học kèm: xem giải ngay · Thi thử: bấm giờ chuẩn
                          </p>
                        </>
                      ) : (
                        <div className="space-y-2" data-testid="exam-locked-cta">
                          <Link
                            href="/bang-gia"
                            className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-[13px] font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-92 shadow-xs whitespace-nowrap"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            <span>Mở khóa từ gói Tự Học</span>
                          </Link>
                          <p className="text-[11px] leading-snug text-center" style={{ color: 'var(--text3)' }}>
                            Chỉ 149k/năm mở đủ 14 Bộ Đề &amp; 200/200 lời giải
                          </p>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {bookCards.length > visibleCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + 12)}
                className="px-5 py-2 rounded-xl border text-xs font-semibold hover:bg-black/[0.02] transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                Xem thêm đầu sách (còn {bookCards.length - visibleCount} cuốn)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Live Mock Exam Event Modal for Clubs & Classrooms (UX-603) */}
      {liveEventOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.5)' }}
          onClick={() => setLiveEventOpen(false)}
        >
          <div
            ref={liveEventDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-mock-event-modal-title"
            data-testid="live-mock-event-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border p-5 sm:p-6 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-1">
              <span
                className="text-[10.5px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-block"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                Live Mock Exam Event · CLB 300–500 SV
              </span>
              <h3 id="live-mock-event-modal-title" className="font-serif-display text-lg font-bold">
                Thi Thử Đồng Loạt Theo Mã Sự Kiện
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                Đồng bộ cùng một bộ đề thi chuẩn và chế độ thi nghiêm túc (ẩn lời giải + bấm giờ thật) cho toàn bộ thành viên CLB tham dự sự kiện.
              </p>
            </div>
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--text2)' }}>
                  Mã sự kiện CLB (do BCN cung cấp)
                </span>
                <input
                  type="text"
                  data-testid="live-event-code-input"
                  value={liveEventCode}
                  onChange={(e) => setLiveEventCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 rounded-xl border font-mono text-xs uppercase"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--text2)' }}>
                  Chọn bộ đề thi sự kiện
                </span>
                <select
                  value={liveEventExamId}
                  onChange={(e) => setLiveEventExamId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  {allExams
                    .filter((ex) => ex.id.startsWith('toeic-ai-'))
                    .map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLiveEventOpen(false)}
                className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              >
                Đóng
              </button>
              <button
                type="button"
                data-testid="btn-start-live-mock-event"
                onClick={() => {
                  const chosen =
                    allExams.find((ex) => ex.id === liveEventExamId) ||
                    allExams.find((ex) => ex.id.startsWith('toeic-ai-'));
                  if (!chosen) return;
                  setLiveEventOpen(false);
                  showToast(
                    `Đã vào phòng Thi Thử Đồng Loạt [${liveEventCode || 'CLB'}] — Chúc bạn đạt điểm cao!`,
                    'success'
                  );
                  handleStartExam(chosen, 'mock');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Vào phòng thi đồng loạt →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {warmupExam && (
        <ExamWarmupModal
          exam={warmupExam}
          onClose={() => setWarmupExam(null)}
          onStartExam={(paper, mode) => handleStartExam(paper, mode)}
        />
      )}

      <TeacherControlPanel
        open={showSettingsModal}
        settings={teacherSettings}
        onChange={updateTeacherSettings}
        onClose={() => setShowSettingsModal(false)}
      />

      <AntigravityConnectionModal
        open={showConnectModal}
        settings={teacherSettings}
        geminiApiKey={geminiApiKey}
        status={connStatus}
        onStatusUpdate={setConnStatus}
        onChangeSettings={updateTeacherSettings}
        onClose={() => setShowConnectModal(false)}
      />

      {lockedExamPrompt && (
        <div
          data-testid="locked-exam-prompt"
          role="dialog"
          aria-modal="true"
          aria-labelledby="locked-exam-prompt-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={() => setLockedExamPrompt(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-text)',
                  }}
                >
                  Đề dành cho gói Tự Học &amp; Pro
                </div>
                <h3
                  id="locked-exam-prompt-title"
                  className="text-base sm:text-lg font-bold leading-snug"
                  style={{ color: 'var(--text)' }}
                >
                  {lockedExamPrompt.examTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLockedExamPrompt(null)}
                aria-label="Đóng thông báo mở khóa đề"
                className="p-1.5 rounded-xl hover:bg-black/5 cursor-pointer shrink-0"
                style={{ color: 'var(--text3)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
              {lockedExamPrompt.reason}
            </p>

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                data-testid="locked-exam-upgrade-btn"
                onClick={() => {
                  setLockedExamPrompt(null);
                  setShowUpgradeModal(true);
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Nâng cấp mở 14 bộ đề
              </button>
              <button
                type="button"
                data-testid="locked-exam-try-free-btn"
                onClick={() => {
                  setLockedExamPrompt(null);
                  const freeSample =
                    allExamsRef.current.find((e) => e.id === 'toeic-ai-450-t1-lc') ||
                    allExamsRef.current.find(
                      (e) =>
                        canAccessExam(activePlanTierRef.current, e.id, {
                          isCustomExam: isCustomExamPaper(e),
                        }).allowed
                    );
                  if (freeSample) {
                    setActiveSession({ exam: freeSample, mode: 'tutor' });
                    syncBrowserUrl({
                      tab: 'exam',
                      examShelf: shelfModeRef.current,
                      examPaperId: freeSample.id,
                      examMode: 'tutor',
                    });
                  } else {
                    showToast('Chưa tìm thấy Bộ 1 miễn phí trong kho đề.', 'error');
                  }
                }}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer transition-colors hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border2)',
                  color: 'var(--text)',
                }}
              >
                Hoặc làm thử Bộ 1 miễn phí trước
              </button>
            </div>
          </div>
        </div>
      )}

      {showUpgradeModal && (
        <BillingCheckoutModal
          open={showUpgradeModal}
          onClose={() => setShowUpgradeModal(false)}
          initialSku="self_study_year"
          initialTab="vietqr"
          onActivated={() => {
            setShowUpgradeModal(false);
            showToast('Đã mở khóa toàn bộ 14 Bộ Đề Thực Chiến WordNest!', 'success');
            void fetch('/api/auth/me', { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .then((d: { user?: { planTier?: 'free' | 'self_study' | 'pro' | 'club' } } | null) => {
                if (d?.user?.planTier) setActivePlanTier(d.user.planTier);
              })
              .catch(() => {});
          }}
        />
      )}
    </div>
  );
}
