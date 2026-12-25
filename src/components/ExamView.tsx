'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertTriangle,
  Award,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  BookOpenCheck,
  Clock,
  GitBranch,
  GraduationCap,
  Headphones,
  Library,
  Loader2,
  Mic,
  PenTool,
  Play,
  RefreshCw,
  Settings2,
  ShoppingBasket,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { AI_EXAM_LEVELS, AI_EXAM_LEVEL_MAP } from '@/lib/ai-generated-exams';
import { DRIVE_LIBRARY_EXAMS } from '@/lib/drive-exam-catalog';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '@/lib/exam-catalog-version';
import {
  SKILL_TAG_LABELS_VI,
  TEACHER_PERSONAS,
} from '@/lib/exam-catalog';
import {
  deleteCustomPdfExam,
  listCustomPdfExams,
} from '@/lib/pdf-exam-storage';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  AiExamTargetLevel,
  ExamOrigin,
  ExamPaper,
  ExamTrack,
  TutorConnectionStatus,
} from '@/types/exam';
import { EducatorPortraitSvg } from './exam/TeacherAvatar';

function StudioLoadingFallback() {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-2.5" style={{ color: 'var(--text3)' }}>
      <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-text)' }} />
      <span className="text-xs font-medium">Đang mở phòng học...</span>
    </div>
  );
}

const ExamStudio = dynamic(
  () => import('./exam/ExamStudio').then((m) => ({ default: m.ExamStudio })),
  { ssr: false, loading: () => <StudioLoadingFallback /> }
);
const SpeakingWritingStudio = dynamic(
  () => import('./exam/SpeakingWritingStudio').then((m) => ({ default: m.SpeakingWritingStudio })),
  { ssr: false, loading: () => <StudioLoadingFallback /> }
);
const AntigravityConnectionModal = dynamic(
  () => import('./exam/AntigravityConnectionModal').then((m) => ({ default: m.AntigravityConnectionModal })),
  { ssr: false }
);
const TeacherControlPanel = dynamic(
  () => import('./exam/TeacherControlPanel').then((m) => ({ default: m.TeacherControlPanel })),
  { ssr: false }
);
const ExamRoadmapMindMap = dynamic(
  () => import('./exam/ExamRoadmapMindMap').then((m) => ({ default: m.ExamRoadmapMindMap })),
  { ssr: false, loading: () => <StudioLoadingFallback /> }
);
const CustomExamBuilderPanel = dynamic(
  () => import('./exam/CustomExamBuilderPanel').then((m) => ({ default: m.CustomExamBuilderPanel })),
  { ssr: false, loading: () => <StudioLoadingFallback /> }
);
const ExamWarmupModal = dynamic(
  () => import('./exam/ExamWarmupModal').then((m) => ({ default: m.ExamWarmupModal })),
  { ssr: false }
);

/**
 * Hide third-party copyrighted publisher books (ETS / Hackers / YBM / Sinagong / Cambridge)
 * by default to guarantee 100% clean copyright compliance.
 */
const SHOW_EXTERNAL_COPYRIGHTED_EXAMS =
  process.env.NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS === 'true';

export function ExamView() {
  const examHistory = useWordNestStore((s) => s.examHistory);
  const examMistakes = useWordNestStore((s) => s.examMistakes);
  const savedExamIds = useWordNestStore((s) => s.savedExamIds);
  const toggleSavedExam = useWordNestStore((s) => s.toggleSavedExam);
  const clearExamMistake = useWordNestStore((s) => s.clearExamMistake);
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);
  const updateTeacherSettings = useWordNestStore((s) => s.updateTeacherSettings);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);

  const [shelfMode, setShelfMode] = useState<'library' | 'builder' | 'mine' | 'roadmap'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const pending = window.sessionStorage.getItem('wn_exam_initial_shelf');
        if (pending === 'builder' || pending === 'mine' || pending === 'roadmap' || pending === 'library') {
          return pending;
        }
      } catch {
        // ignore
      }
    }
    return 'library';
  });

  useEffect(() => {
    try {
      window.sessionStorage.removeItem('wn_exam_initial_shelf');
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
  const [warmupExam, setWarmupExam] = useState<ExamPaper | null>(null);
  const filterKey = `${shelfMode}|${originFilter}|${aiLevelFilter}|${trackFilter}|${skillFilter}|${groupFilter}|${searchQuery}`;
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
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [customExams, setCustomExams] = useState<ExamPaper[]>([]);
  const [activeSession, setActiveSession] = useState<{
    exam: ExamPaper;
    mode: 'tutor' | 'mock';
    questionId?: string;
  } | null>(null);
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
  const showToast = useWordNestStore((s) => s.showToast);

  // Load saved custom PDF / scanned PDF exams from IndexedDB
  useEffect(() => {
    let active = true;
    listCustomPdfExams()
      .then((items) => {
        if (active) setCustomExams(items);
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
      if (data.hasExamUpdate) {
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
    const otaById = new Map(otaExams.map((e) => [e.id, e]));
    const mergedLibrary = DRIVE_LIBRARY_EXAMS.map((e) => otaById.get(e.id) || e);
    const libraryIds = new Set(DRIVE_LIBRARY_EXAMS.map((e) => e.id));
    for (const e of otaExams) {
      if (!libraryIds.has(e.id)) mergedLibrary.push(e);
    }
    const visibleLibrary = SHOW_EXTERNAL_COPYRIGHTED_EXAMS
      ? mergedLibrary
      : mergedLibrary.filter((e) => e.examOrigin === 'ai_generated');
    return [...visibleLibrary, ...customExams];
  }, [otaExams, customExams]);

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
    const list = order.map((key) => ({
      key,
      groupName: grouped.get(key)![0].bookGroup,
      tests: grouped.get(key)!,
    }));
    if (shelfMode === 'mine') {
      return list.filter((card) => savedExamSet.has(card.key));
    }
    return list;
  }, [filteredExams, shelfMode, savedExamSet]);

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

  const persona = TEACHER_PERSONAS[teacherSettings.persona] || TEACHER_PERSONAS.mai;

  if (activeSession) {
    return (
      <ExamStudio
        exam={activeSession.exam}
        initialMode={activeSession.mode}
        initialQuestionId={activeSession.questionId}
        onBack={() => setActiveSession(null)}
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

  return (
    <div className="space-y-4">
      {/* ═══ COMPACT CLEAN HEADER BAR ═══ */}
      <div
        data-exam-update-bar="true"
        className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <EducatorPortraitSvg
            persona={teacherSettings.persona}
            emotion="encouraging"
            mouthLevel={0}
            size={44}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-serif-display text-lg font-bold leading-tight">
                Luyện Đề
              </h1>
              {examUpdateInfo?.hasExamUpdate ? (
                <button
                  type="button"
                  disabled={syncingExamOta}
                  onClick={() => void handleSyncExamOta()}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-60"
                  style={{ backgroundColor: '#16A34A' }}
                >
                  {syncingExamOta
                    ? 'Đang tải đề mới...'
                    : `Có đề mới v${examUpdateInfo.latestVersion} · Tải ngay`}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={checkingExamUpdates}
                  onClick={() => void handleCheckExamUpdates()}
                  title={`Kho đề v${examUpdateInfo?.localVersion || LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion} — Bấm để kiểm tra đề mới`}
                  aria-label="Kiểm tra cập nhật kho đề"
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-black/5 disabled:opacity-50 cursor-pointer shrink-0"
                  style={{ color: 'var(--text3)' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingExamUpdates ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>
            <p className="text-[11px] font-medium mt-0.5 truncate" style={{ color: 'var(--text3)' }}>
              {allBookCards.length} bộ sách · {allExams.length} đề
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveSwSkill('speaking')}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: '#1E5648' }}
          >
            <Mic className="w-3.5 h-3.5" />
            Speaking
          </button>
          <button
            type="button"
            onClick={() => setActiveSwSkill('writing')}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <PenTool className="w-3.5 h-3.5" style={{ color: 'var(--teal-text)' }} />
            Writing
          </button>
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            title="Cài đặt Cô My"
            aria-label="Cài đặt Cô My"
            className="p-1.5 sm:p-2 rounded-xl border cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ═══ 4-WAY SHELF SWITCHER: ĐỀ THỰC CHIẾN · ĐI CHỢ TỰ LẮP ĐỀ · CỦA TÔI · LỘ TRÌNH ═══ */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-2xl border"
        style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
        role="tablist"
        aria-label="Chế độ thư viện đề"
      >
        {(
          [
            {
              id: 'library' as const,
              shortLabel: `Đề Thực Chiến (${allBookCards.length})`,
              fullLabel: `Đề Thực Chiến (${allBookCards.length} bộ)`,
              icon: Library,
              testId: 'shelf-tab-library',
            },
            {
              id: 'builder' as const,
              shortLabel: 'Đi chợ lắp đề',
              fullLabel: 'Đi chợ Tự lắp đề',
              icon: ShoppingBasket,
              testId: 'shelf-tab-builder',
            },
            {
              id: 'mine' as const,
              shortLabel: `Của tôi (${savedExamIds.length})`,
              fullLabel: `Của tôi (${savedExamIds.length})`,
              icon: BookmarkCheck,
              testId: 'shelf-tab-mine',
            },
            {
              id: 'roadmap' as const,
              shortLabel: 'Lộ trình',
              fullLabel: 'Lộ trình Mind Map',
              icon: GitBranch,
              testId: 'shelf-tab-roadmap',
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = shelfMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={tab.testId}
              onClick={() => setShelfMode(tab.id)}
              className="px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: active ? 'var(--card)' : 'transparent',
                color: active ? 'var(--accent-text)' : 'var(--text3)',
                boxShadow: active ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.fullLabel}</span>
            </button>
          );
        })}
      </div>

      {/* ═══ CUSTOM EXAM BUILDER ("ĐI CHỢ TỰ LẮP ĐỀ & TRỘN NGẪU NHIÊN") ═══ */}
      {shelfMode === 'builder' ? (
        <CustomExamBuilderPanel
          onStartExam={(paper, mode) => setActiveSession({ exam: paper, mode })}
          onOpenWarmup={(paper) => setWarmupExam(paper)}
        />
      ) : shelfMode === 'roadmap' ? (
        <ExamRoadmapMindMap
          bookCards={allBookCards}
          savedExamIds={savedExamIds}
          examHistory={examHistory}
          onToggleSave={handleToggleSaveBook}
          onStartExam={(paper, mode) => setActiveSession({ exam: paper, mode })}
          onToast={showToast}
        />
      ) : (
        <>
      {/* ═══ CLEAN FILTER BAR (WORDNEST ĐỀ THỰC CHIẾN) ═══ */}
      <div className="space-y-2.5">
        {/* Origin Category Switcher (Only visible if external publisher books are explicitly enabled) */}
        {SHOW_EXTERNAL_COPYRIGHTED_EXAMS && (
        <div
          className="flex items-center gap-1.5 flex-wrap"
          role="group"
          aria-label="Phân loại nguồn đề thi"
        >
          {(
            [
              {
                id: 'all' as const,
                label: `Tất cả nguồn (${allExams.length})`,
                icon: Library,
                testId: 'origin-filter-all',
              },
              {
                id: 'official_book' as const,
                label: `Đề sách gốc (${officialBookCount})`,
                icon: BookOpenCheck,
                testId: 'origin-filter-official',
              },
              {
                id: 'ai_generated' as const,
                label: `Đề Thực Chiến WordNest (${aiGeneratedCount})`,
                icon: Sparkles,
                testId: 'origin-filter-ai',
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = originFilter === item.id;
            const isAiTab = item.id === 'ai_generated';
            return (
              <button
                key={item.id}
                type="button"
                data-testid={item.testId}
                onClick={() => {
                  setOriginFilter(item.id);
                  setGroupFilter('all');
                  if (item.id !== 'ai_generated') setAiLevelFilter('all');
                }}
                className="px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-all cursor-pointer"
                style={{
                  backgroundColor: active
                    ? isAiTab
                      ? 'var(--amber-soft)'
                      : 'var(--accent-soft)'
                    : 'var(--card)',
                  borderColor: active
                    ? isAiTab
                      ? '#D97706'
                      : 'var(--accent)'
                    : 'var(--border)',
                  color: active
                    ? isAiTab
                      ? 'var(--amber-text)'
                      : 'var(--accent-text)'
                    : 'var(--text2)',
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>
        )}

        {/* Quick Banner inviting the 2 Exam Modes (Random Full vs Đi chợ) */}
        <div
          className="rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="text-xs leading-snug" style={{ color: 'var(--text2)' }}>
            <strong style={{ color: 'var(--text)' }}>Đề Thực Chiến WordNest</strong> (sạch 100% bản quyền): Chọn đề chuẩn bên dưới hoặc bấm{' '}
            <strong style={{ color: 'var(--accent-text)' }}>Đi chợ Tự lắp đề</strong> để tick chủ đề từ vựng &amp; cấu trúc câu muốn ôn!
          </div>
          <button
            type="button"
            data-testid="btn-open-market-builder"
            onClick={() => setShelfMode('builder')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <ShoppingBasket className="w-3.5 h-3.5" />
            Đi chợ Tự lắp đề
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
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
                  className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? '#fff' : 'var(--text2)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}

            <span className="h-4 w-px mx-0.5" style={{ backgroundColor: 'var(--border)' }} />

            {(
              [
                { id: 'all', label: 'Tất cả kỹ năng', icon: null },
                { id: 'listening', label: 'Nghe', icon: Headphones },
                { id: 'reading', label: 'Đọc', icon: BookOpen },
              ] as const
            ).map((s) => {
              const active = skillFilter === s.id;
              const SkillIcon = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSkillFilter(s.id)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--card)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent)' : 'var(--text2)',
                  }}
                >
                  {SkillIcon && <SkillIcon className="w-3.5 h-3.5 shrink-0" />}
                  {s.label}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm đề WordNest (450–550, Nghe, Đọc...)"
            className="h-8 w-full sm:w-60 px-3 rounded-xl border text-xs outline-none"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
        </div>

        {/* 4-Level WordNest Filter Bar (or Publisher Chips if external books enabled) */}
        {!SHOW_EXTERNAL_COPYRIGHTED_EXAMS || originFilter === 'ai_generated' ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setAiLevelFilter('all')}
              className="px-2.5 py-1.5 min-h-[32px] rounded-lg text-[11px] font-semibold border cursor-pointer"
              style={{
                backgroundColor: aiLevelFilter === 'all' ? 'var(--amber-soft)' : 'transparent',
                borderColor: aiLevelFilter === 'all' ? '#D97706' : 'var(--border)',
                color: aiLevelFilter === 'all' ? 'var(--amber-text)' : 'var(--text3)',
              }}
            >
              Tất cả Level ({filteredExams.length})
            </button>
            {AI_EXAM_LEVELS.map((lv) => {
              const active = aiLevelFilter === lv.id;
              return (
                <button
                  key={lv.id}
                  type="button"
                  onClick={() => setAiLevelFilter(lv.id)}
                  title={lv.description}
                  className="px-2.5 py-1.5 min-h-[32px] rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--amber-soft)' : 'transparent',
                    borderColor: active ? '#D97706' : 'var(--border)',
                    color: active ? 'var(--amber-text)' : 'var(--text2)',
                  }}
                >
                  {lv.shortLabel}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setGroupFilter('all')}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
              style={{
                backgroundColor: groupFilter === 'all' ? 'var(--accent-soft)' : 'transparent',
                borderColor: groupFilter === 'all' ? 'var(--accent)' : 'var(--border)',
                color: groupFilter === 'all' ? 'var(--accent)' : 'var(--text3)',
              }}
            >
              Tất cả ({filteredExams.length})
            </button>
            {sourceGroups.map((grp) => {
              const active = groupFilter === grp;
              return (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setGroupFilter(grp)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent)' : 'var(--text2)',
                  }}
                >
                  {grp}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ═══ PROFESSIONAL BOOK-LIST LAYOUT (LARGE COVERS, ZERO UNEVEN GAPS) ═══ */}
      {bookCards.length === 0 ? (
        <div
          className="rounded-2xl border p-8 sm:p-10 text-center space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {originFilter === 'ai_generated' ? (
            <Sparkles className="w-8 h-8 mx-auto opacity-65" style={{ color: 'var(--amber-text)' }} />
          ) : (
            <Bookmark className="w-8 h-8 mx-auto opacity-35" style={{ color: 'var(--accent-text)' }} />
          )}
          <div className="space-y-1">
            <h3 className="font-serif-display font-semibold text-base">
              {shelfMode === 'mine'
                ? 'Kệ đề Của tôi đang trống'
                : !SHOW_EXTERNAL_COPYRIGHTED_EXAMS || originFilter === 'ai_generated'
                  ? 'Chưa có Đề Thực Chiến ở mức độ này'
                  : 'Không tìm thấy đầu sách phù hợp'}
            </h3>
            <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text3)' }}>
              {shelfMode === 'mine'
                ? 'Hãy bấm nút "Lưu" trên các bộ đề trong mục Đề Thực Chiến hoặc chọn theo Lộ trình Mind Map để kéo về kệ riêng của bạn.'
                : !SHOW_EXTERNAL_COPYRIGHTED_EXAMS || originFilter === 'ai_generated'
                  ? 'Các bộ Đề Thực Chiến WordNest chuẩn cấu trúc theo 4 mức Level (450–550, 600–700, 750–850, 850–990) đang được mở rộng dần. Trong lúc đó bạn có thể dùng ngay "Đi chợ Tự lắp đề" để luyện mọi chủ đề!'
                  : 'Thử xóa từ khóa tìm kiếm hoặc chọn bộ lọc khác.'}
            </p>
          </div>
          {(!SHOW_EXTERNAL_COPYRIGHTED_EXAMS || originFilter === 'ai_generated') && shelfMode !== 'mine' && (
            <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setAiLevelFilter('all');
                  setTrackFilter('all');
                  setSkillFilter('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                Xem tất cả đề hiện có
              </button>
              <button
                type="button"
                onClick={() => setShelfMode('builder')}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <ShoppingBasket className="w-3.5 h-3.5" />
                Mở Đi chợ Tự lắp đề
              </button>
            </div>
          )}
          {shelfMode === 'mine' && (
            <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
              <button
                type="button"
                onClick={() => setShelfMode('library')}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Library className="w-3.5 h-3.5" />
                Mở Thư viện chung
              </button>
              <button
                type="button"
                onClick={() => setShelfMode('roadmap')}
                className="px-4 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <GitBranch className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                Xem Lộ trình Mind Map
              </button>
            </div>
          )}
        </div>
      ) : (
      <div className="flex flex-col gap-3">
        {bookCards.slice(0, visibleCount).map(({ key, groupName, tests }) => {
          const selectedId = selectedTestByGroup[key];
          const paper = tests.find((t) => t.id === selectedId) || tests[0];
          const isMultiTestBook = tests.length > 1;
          const isSaved = savedExamSet.has(key);
          const bookLabel = groupName || paper.title;
          const lastAttempt = examHistory.find((h) => h.examId === paper.id);
          const coverPalette =
            paper.examOrigin === 'ai_generated'
              ? { from: '#134E4A', to: '#0F766E', tag: 'WORDNEST' }
              : paper.sourceGroup === 'ETS'
                ? { from: '#1E3A8A', to: '#1D4ED8', tag: 'ETS' }
                : paper.sourceGroup === 'YBM'
                  ? { from: '#581C87', to: '#7E22CE', tag: 'YBM' }
                  : paper.sourceGroup === 'Hackers'
                    ? { from: '#9A3412', to: '#EA580C', tag: 'HACKERS' }
                    : paper.sourceGroup === 'Sinagong'
                      ? { from: '#0F766E', to: '#0D9488', tag: 'SINAGONG' }
                      : { from: '#881337', to: '#BE123C', tag: 'IELTS' };
          return (
            <article
              key={key}
              data-testid="exam-card"
              className="rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4 transition-all hover:shadow-md"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              {/* Crisp, Uncropped Book Cover */}
              <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                {paper.coverImageUrl ? (
                  <div
                    className="w-[82px] h-[112px] sm:w-[92px] sm:h-[126px] rounded-xl shrink-0 border shadow-sm overflow-hidden bg-white p-1 flex items-center justify-center"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={paper.coverImageUrl}
                      alt={groupName || paper.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div
                    className="w-[82px] h-[112px] sm:w-[92px] sm:h-[126px] rounded-xl shrink-0 p-2.5 flex flex-col justify-between text-white shadow-sm select-none"
                    style={{
                      background: `linear-gradient(145deg, ${coverPalette.from}, ${coverPalette.to})`,
                    }}
                  >
                    <span className="text-[10px] font-black tracking-wider opacity-90 uppercase">
                      {coverPalette.tag}
                    </span>
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold leading-tight">
                        {paper.skill === 'listening' ? 'Listening' : 'Reading'}
                      </div>
                      <div className="text-[10px] opacity-80">
                        {paper.questions.length} câu
                      </div>
                    </div>
                  </div>
                )}

                {/* Structured Center Info */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {paper.examOrigin === 'ai_generated' ? (
                      <span
                        data-testid="badge-wordnest-origin"
                        className="text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                      >
                        <BookOpenCheck className="w-2.5 h-2.5" />
                        WordNest · {paper.targetLevel ? AI_EXAM_LEVEL_MAP[paper.targetLevel]?.shortLabel || paper.targetLevel : 'Thực chiến'}
                      </span>
                    ) : (
                      <span
                        className="text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor:
                            paper.track === 'ielts_academic'
                              ? 'var(--accent-soft)'
                              : 'var(--green-soft)',
                          color:
                            paper.track === 'ielts_academic'
                              ? 'var(--accent)'
                              : 'var(--green)',
                        }}
                      >
                        {paper.badge}
                      </span>
                    )}
                    {paper.audioUrl && (
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue-text)' }}
                      >
                        Audio
                      </span>
                    )}
                    {paper.questions.some((q) => q.hasAnswerKey !== false && Boolean(q.correctAnswer)) ? (
                      <span
                        data-testid="badge-has-key"
                        className="text-[11px] font-medium"
                        style={{ color: 'var(--green-text)' }}
                      >
                        · Có đáp án
                      </span>
                    ) : (
                      <span
                        data-testid="badge-no-key"
                        className="text-[11px] font-medium"
                        style={{ color: 'var(--text3)' }}
                      >
                        · Chưa có đáp án
                      </span>
                    )}
                    {!paper.latexUrl && !paper.isCustomPdf && (
                      <span
                        data-testid="badge-no-latex"
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                      >
                        Chưa nạp LaTeX
                      </span>
                    )}
                    <span className="text-[11px] inline-flex items-center gap-1" style={{ color: 'var(--text3)' }}>
                      <Clock className="w-3 h-3" />
                      {paper.durationMin} phút · {paper.questions.length} câu
                    </span>
                    {lastAttempt && (
                      <span
                        className="text-[11px] inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--bg2)', color: 'var(--accent-text)' }}
                      >
                        <Award className="w-3 h-3" />
                        {lastAttempt.scoreLabel}
                      </span>
                    )}
                    <button
                      type="button"
                      data-testid="btn-toggle-save-exam"
                      onClick={() => handleToggleSaveBook(key, bookLabel)}
                      className="ml-auto px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isSaved ? 'var(--gold-soft)' : 'var(--bg)',
                        borderColor: isSaved ? 'var(--gold)' : 'var(--border)',
                        color: isSaved ? 'var(--gold)' : 'var(--text2)',
                      }}
                      title={isSaved ? 'Gỡ khỏi mục Của tôi' : 'Lưu bộ đề này vào mục Của tôi'}
                      aria-pressed={isSaved}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="w-3.5 h-3.5" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                      {isSaved ? 'Đã lưu' : 'Lưu'}
                    </button>
                    {paper.isCustomPdf && !paper.isLibraryDriveExam && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustomExam(paper)}
                        className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                        style={{ color: 'var(--text3)' }}
                        title="Xóa đề PDF này"
                        aria-label={`Xóa đề ${paper.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <h3 className="font-semibold text-[15px] sm:text-base leading-snug line-clamp-2">
                    {groupName || paper.title}
                  </h3>

                  {isMultiTestBook && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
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
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer"
                              style={{
                                backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                                borderColor: active ? 'var(--accent)' : 'var(--border)',
                                color: active ? '#fff' : 'var(--text2)',
                              }}
                            >
                              {label}
                            </button>
                          );
                        });
                      })()}
                    </div>
                  )}
                </div>
              </div>

              {/* Right-Aligned Action Column */}
              <div
                className="grid grid-cols-3 sm:flex sm:flex-col gap-1.5 sm:w-40 sm:shrink-0 pt-2.5 sm:pt-0 border-t sm:border-t-0 sm:border-l sm:pl-4"
                style={{ borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  data-testid="btn-card-warmup"
                  onClick={() => setWarmupExam(paper)}
                  className="py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                  title="Ôn nhanh từ vựng & dạng câu trước khi vào làm bài"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Ôn trước</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSession({ exam: paper, mode: 'tutor' })}
                  className="py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Học kèm Cô My</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSession({ exam: paper, mode: 'mock' })}
                  className="py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <Timer className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Thi thử</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
      )}

      {bookCards.length > visibleCount && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + 12)}
            className="px-5 py-2 rounded-xl border text-xs font-bold hover:opacity-85 transition-opacity cursor-pointer"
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
        </>
      )}

      {/* ═══ MISTAKE NOTEBOOK & RECENT HISTORY ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Mistake Notebook */}
        <div
          className="rounded-2xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif-display font-semibold text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" style={{ color: 'var(--gold)' }} />
              Sổ tay lỗi sai ({examMistakes.length})
            </h3>
          </div>
          {examMistakes.length === 0 ? (
            <p className="text-xs py-4 text-center" style={{ color: 'var(--text3)' }}>
              Chưa có lỗi sai nào được ghi nhận. Hoàn thành 1 đề mẫu để hệ thống tự phân loại lỗ hổng kỹ năng cho bạn!
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {(showAllMistakes ? examMistakes : examMistakes.slice(0, 8)).map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-2xl border space-y-1 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold line-clamp-1">
                      Câu #{m.questionNumber} · {m.examTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => clearExamMistake(m.id)}
                      aria-label="Đã hiểu lỗi này"
                      className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
                      style={{ color: 'var(--text3)' }}
                      title="Đánh dấu đã khắc phục"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p style={{ color: 'var(--text2)' }} className="line-clamp-2">
                    {m.explanationVi}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {m.skillTags.map((t) => (
                        <span
                          key={t}
                          className="text-[10px] px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                        >
                          {SKILL_TAG_LABELS_VI[t] || t}
                        </span>
                      ))}
                    </div>
                    {(() => {
                      const targetExam = allExams.find((e) => e.id === m.examId);
                      if (!targetExam) return null;
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveSession({
                              exam: targetExam,
                              mode: 'tutor',
                              questionId: m.questionId,
                            })
                          }
                          className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full text-white hover:opacity-90 cursor-pointer shrink-0"
                          style={{ backgroundColor: persona.accentColor }}
                        >
                          <GraduationCap className="w-2.5 h-2.5" />
                          Ôn lại cùng Cô My
                        </button>
                      );
                    })()}
                  </div>
                </div>
              ))}
              {examMistakes.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllMistakes((v) => !v)}
                  className="w-full py-1.5 text-[11px] font-semibold rounded-xl border cursor-pointer hover:opacity-80"
                  style={{ borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                >
                  {showAllMistakes ? 'Thu gọn' : `Xem tất cả ${examMistakes.length} lỗi sai`}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Recent Exam Attempts */}
        <div
          className="rounded-2xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <h3 className="font-serif-display font-semibold text-base flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Lịch sử luyện đề gần đây ({examHistory.length})
          </h3>
          {examHistory.length === 0 ? (
            <div className="py-4 text-center space-y-2">
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                Chọn 1 bộ Đề Thực Chiến hoặc vào mục Đi chợ Tự lắp đề để bắt đầu luyện cùng {persona.name}!
              </p>
              <button
                type="button"
                onClick={() => {
                  const firstExam = allExams[0];
                  if (firstExam) {
                    setActiveSession({ exam: firstExam, mode: 'tutor' });
                  } else {
                    setShelfMode('builder');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Bắt đầu luyện đề ngay
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {(showAllHistory ? examHistory : examHistory.slice(0, 8)).map((att) => (
                <div
                  key={att.id}
                  className="p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{att.examTitle}</div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                      {att.mode === 'mock' ? 'Thi thử' : 'Học kèm Cô My'} ·{' '}
                      {att.unkeyed || (att.numericScore === 0 && att.scoreLabel.startsWith('Đã hoàn thành'))
                        ? 'Chưa có key tự chấm'
                        : `${att.correctCount}/${att.totalCount} câu đúng`}
                    </div>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-full font-bold shrink-0"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    {att.scoreLabel}
                  </span>
                </div>
              ))}
              {examHistory.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllHistory((v) => !v)}
                  className="w-full py-1.5 text-[11px] font-semibold rounded-xl border cursor-pointer hover:opacity-80"
                  style={{ borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                >
                  {showAllHistory ? 'Thu gọn' : `Xem tất cả ${examHistory.length} lượt thi`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {warmupExam && (
        <ExamWarmupModal
          exam={warmupExam}
          onClose={() => setWarmupExam(null)}
          onStartExam={(paper, mode) => setActiveSession({ exam: paper, mode })}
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
    </div>
  );
}
