'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  Clock,
  Cpu,
  GraduationCap,
  Loader2,
  Mic,
  PenTool,
  Play,
  RefreshCw,
  Settings2,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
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
import type { ExamPaper, ExamTrack, TutorConnectionStatus } from '@/types/exam';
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

export function ExamView() {
  const examHistory = useWordNestStore((s) => s.examHistory);
  const examMistakes = useWordNestStore((s) => s.examMistakes);
  const clearExamMistake = useWordNestStore((s) => s.clearExamMistake);
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);
  const updateTeacherSettings = useWordNestStore((s) => s.updateTeacherSettings);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);

  const [trackFilter, setTrackFilter] = useState<'all' | ExamTrack>('all');
  const [skillFilter, setSkillFilter] = useState<'all' | 'listening' | 'reading'>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const filterKey = `${trackFilter}|${skillFilter}|${groupFilter}|${searchQuery}`;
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

  const handleCheckExamUpdates = async () => {
    setCheckingExamUpdates(true);
    try {
      const res = await fetch('/api/exam-updates?force=1');
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      setExamUpdateInfo(data);
      if (data.hasExamUpdate) {
        showToast(
          `Admin vừa cập nhật bộ đề mới v${data.latestVersion} (${data.latestTotalExams} bộ đề)!`,
          'success'
        );
      } else {
        showToast(
          `Kho đề đã ở phiên bản mới nhất (v${data.localVersion} · ${data.localTotalExams} bộ đề)!`,
          'default'
        );
      }
    } catch {
      showToast('Không kiểm tra được cập nhật bộ đề lúc này.', 'error');
    } finally {
      setCheckingExamUpdates(false);
    }
  };

  const allExams = useMemo(() => [...DRIVE_LIBRARY_EXAMS, ...customExams], [customExams]);

  const sourceGroups = useMemo(() => {
    const set = new Set<string>();
    for (const e of allExams) {
      if (e.sourceGroup) set.add(e.sourceGroup);
    }
    return Array.from(set);
  }, [allExams]);

  const [selectedTestByGroup, setSelectedTestByGroup] = useState<Record<string, string>>({});

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allExams.filter((e) => {
      if (trackFilter !== 'all' && e.track !== trackFilter) return false;
      if (skillFilter !== 'all' && (e.skill || 'reading') !== skillFilter) return false;
      if (groupFilter !== 'all' && e.sourceGroup !== groupFilter) return false;
      if (q) {
        const hay = `${e.title} ${e.subtitle} ${e.badge} ${e.sourceGroup || ''} ${e.bookGroup || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trackFilter, skillFilter, groupFilter, searchQuery, allExams]);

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
    return order.map((key) => ({
      key,
      groupName: grouped.get(key)![0].bookGroup,
      tests: grouped.get(key)!,
    }));
  }, [filteredExams]);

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

  return (
    <div className="space-y-6">
      {/* ═══ HERO HEADER WITH LIVE TEACHER PREVIEW & ANTIGRAVITY STATUS ═══ */}
      <div
        className="rounded-3xl border p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-start gap-4">
          <EducatorPortraitSvg
            persona={teacherSettings.persona}
            emotion="encouraging"
            mouthLevel={0}
            size={76}
          />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <Sparkles className="w-3 h-3" />
                Phòng Luyện Đề AI Trực Tiếp
              </span>
              <span
                className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
              >
                Giáo viên: {persona.name}
              </span>
            </div>
            <h1 className="font-serif-display text-xl sm:text-2xl font-bold">
              Luyện Đề IELTS &amp; TOEIC kèm Gia sư AI 1-1
            </h1>
            <p className="text-xs sm:text-sm max-w-xl leading-relaxed" style={{ color: 'var(--text2)' }}>
              {persona.name} trực tiếp đồng hành trên đề thi: gạch chân từ bẫy, tô sáng dẫn chứng, nói song ngữ Việt–Anh tự nhiên và giải thích lý thuyết ngay khi bạn cần.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setActiveSwSkill('speaking')}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: '#1E5648' }}
          >
            <Mic className="w-3.5 h-3.5" />
            Luyện Speaking 1-1
          </button>
          <button
            type="button"
            onClick={() => setActiveSwSkill('writing')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <PenTool className="w-3.5 h-3.5" style={{ color: 'var(--teal-text)' }} />
            Chấm Writing 1-1
          </button>
          <button
            type="button"
            onClick={() => setShowConnectModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: connStatus?.antigravityBridgeReachable
                ? 'var(--green-soft)'
                : 'var(--bg)',
              borderColor: connStatus?.antigravityBridgeReachable
                ? 'var(--green)'
                : 'var(--border)',
              color: connStatus?.antigravityBridgeReachable ? 'var(--green)' : 'var(--text)',
            }}
          >
            <Cpu className="w-4 h-4" />
            {connStatus?.antigravityBridgeReachable
              ? 'Antigravity Local ✓'
              : 'Kết nối Antigravity'}
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Settings2 className="w-4 h-4" />
            Cài đặt Giáo viên
          </button>
        </div>
      </div>

      {/* ═══ SEPARATE EXAM CATALOG UPDATE BANNER (ADMIN-ONLY UPDATES, INDEPENDENT FROM APP UPDATES) ═══ */}
      <div
        data-exam-update-bar="true"
        className="rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        style={{
          borderColor: examUpdateInfo?.hasExamUpdate
            ? 'rgba(22, 163, 74, 0.45)'
            : 'var(--border)',
          backgroundColor: examUpdateInfo?.hasExamUpdate
            ? 'rgba(22, 163, 74, 0.08)'
            : 'var(--card)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
          <span
            className="text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0"
            style={{
              backgroundColor: examUpdateInfo?.hasExamUpdate
                ? '#16A34A'
                : 'var(--accent-soft)',
              color: examUpdateInfo?.hasExamUpdate ? '#fff' : 'var(--accent)',
            }}
          >
            {examUpdateInfo?.hasExamUpdate
              ? `Có Bộ Đề Mới v${examUpdateInfo.latestVersion}`
              : `Kho Đề v${examUpdateInfo?.localVersion || LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion}`}
          </span>
          <span className="text-xs" style={{ color: 'var(--text2)' }}>
            {examUpdateInfo?.hasExamUpdate
              ? `Admin vừa cập nhật ${examUpdateInfo.latestTotalExams} bộ đề mới (${examUpdateInfo.updatedAt}) — bấm Đồng bộ để nhận ngay!`
              : `${LOCAL_EXAM_CATALOG_MANIFEST.totalExams} bộ đề chuẩn ETS / YBM / Hackers / Sinagong / IELTS · Cập nhật độc lập với phiên bản App`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {examUpdateInfo?.hasExamUpdate && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90"
              style={{ backgroundColor: '#16A34A' }}
            >
              Đồng bộ đề mới
            </button>
          )}
          <button
            type="button"
            disabled={checkingExamUpdates}
            onClick={() => void handleCheckExamUpdates()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold hover:opacity-85 disabled:opacity-50 cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg)',
              color: 'var(--text2)',
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingExamUpdates ? 'animate-spin' : ''}`} />
            {checkingExamUpdates ? 'Đang kiểm tra...' : 'Kiểm tra cập nhật đề'}
          </button>
        </div>
      </div>

      {/* ═══ TRACK + SKILL + BOOK GROUP FILTER BAR ═══ */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `Tất cả (${allExams.length})` },
                { id: 'toeic_lr', label: 'TOEIC LR' },
                { id: 'ielts_academic', label: 'IELTS Academic' },
              ] as const
            ).map((tab) => {
              const active = trackFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrackFilter(tab.id)}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer"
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

            <span className="h-4 w-px mx-1" style={{ backgroundColor: 'var(--border)' }} />

            {(
              [
                { id: 'all', label: 'Mọi kỹ năng' },
                { id: 'listening', label: '🎧 Listening (Audio)' },
                { id: 'reading', label: '📖 Reading' },
              ] as const
            ).map((s) => {
              const active = skillFilter === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSkillFilter(s.id)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--card)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent)' : 'var(--text2)',
                  }}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm nhanh ETS 2026, YBM, Hackers, Mindset..."
            className="h-9 w-full sm:w-64 px-3 rounded-xl border text-xs outline-none"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
        </div>

        {/* Book Publisher Group Chips */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
            style={{
              backgroundColor: groupFilter === 'all' ? 'var(--accent-soft)' : 'var(--bg)',
              borderColor: groupFilter === 'all' ? 'var(--accent)' : 'var(--border)',
              color: groupFilter === 'all' ? 'var(--accent)' : 'var(--text3)',
            }}
          >
            Tất cả bộ sách ({filteredExams.length})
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
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent)' : 'var(--text2)',
                }}
              >
                {grp}
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══ LIBRARY BOOK CARDS WITH REAL PDF COVERS & SPLIT TEST PICKER (Windowed 12 at a time) ═══ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bookCards.slice(0, visibleCount).map(({ key, groupName, tests }) => {
          const selectedId = selectedTestByGroup[key];
          const paper = tests.find((t) => t.id === selectedId) || tests[0];
          const isMultiTestBook = tests.length > 1;
          const lastAttempt = examHistory.find((h) => h.examId === paper.id);
          const coverPalette =
            paper.sourceGroup === 'ETS'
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
              className="rounded-3xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-shadow hover:shadow-md"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-start gap-3.5">
                {/* Real PDF Book Cover (with styled academic fallback) */}
                {paper.coverImageUrl ? (
                  <div
                    className="w-18 h-24 rounded-xl shrink-0 border shadow-sm overflow-hidden bg-white"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={paper.coverImageUrl}
                      alt={groupName || paper.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="w-18 h-24 rounded-xl shrink-0 p-2 flex flex-col justify-between text-white shadow-sm select-none relative overflow-hidden"
                    style={{
                      background: `linear-gradient(145deg, ${coverPalette.from}, ${coverPalette.to})`,
                    }}
                  >
                    <span className="text-[9px] font-black tracking-wider opacity-90 uppercase">
                      {coverPalette.tag}
                    </span>
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-bold leading-tight line-clamp-2">
                        {paper.skill === 'listening' ? 'LC Audio' : 'RC Exam'}
                      </div>
                      <div className="text-[8px] font-mono opacity-80">
                        {paper.latexUrl ? 'LaTeX' : 'PDF'}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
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
                      {paper.latexUrl && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#15803D' }}
                        >
                          LaTeX Chuẩn
                        </span>
                      )}
                      {paper.audioUrl && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'rgba(37,99,235,0.12)', color: '#1D4ED8' }}
                        >
                          🎧 Audio
                        </span>
                      )}
                      {paper.transcriptSegmentsUrl && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'rgba(147,51,234,0.12)', color: '#7E22CE' }}
                        >
                          Transcript AI
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
                      {paper.levelLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-semibold text-sm sm:text-base leading-snug line-clamp-2">
                      {groupName || paper.title}
                    </h3>
                    <p className="text-[11px] mt-0.5 line-clamp-1" style={{ color: 'var(--text3)' }}>
                      {isMultiTestBook
                        ? `Gồm ${tests.length} đề tách riêng · Đang chọn Test ${paper.testNumber || 1}`
                        : paper.subtitle}
                    </p>
                  </div>
                </div>
              </div>

              {isMultiTestBook && (
                <div
                  className="rounded-2xl border p-2.5 space-y-1.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
                    Chọn đề trong sách ({tests.length} đề LaTeX tách riêng):
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {tests.map((t, idx) => {
                      const active = t.id === paper.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            setSelectedTestByGroup((prev) => ({ ...prev, [key]: t.id }))
                          }
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                            borderColor: active ? 'var(--accent)' : 'var(--border)',
                            color: active ? '#fff' : 'var(--text2)',
                          }}
                        >
                          Test {t.testNumber || idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className="text-xs inline-flex items-center gap-1"
                    style={{ color: 'var(--text3)' }}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {paper.durationMin} phút · {paper.questions.length} câu
                  </span>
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

                <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--text2)' }}>
                  {paper.description}
                </p>

                {lastAttempt && (
                  <div
                    className="rounded-xl px-3 py-2 border flex items-center justify-between text-xs"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Award className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                      Lần gần nhất: <strong>{lastAttempt.scoreLabel}</strong>
                    </span>
                    <span style={{ color: 'var(--text3)' }}>
                      {lastAttempt.unkeyed ||
                      (lastAttempt.numericScore === 0 &&
                        lastAttempt.scoreLabel.startsWith('Đã hoàn thành'))
                        ? 'Chưa có key tự chấm'
                        : `${lastAttempt.correctCount}/${lastAttempt.totalCount} đúng`}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => setActiveSession({ exam: paper, mode: 'tutor' })}
                  className="py-2.5 px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <GraduationCap className="w-4 h-4" />
                  Học kèm AI
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSession({ exam: paper, mode: 'mock' })}
                  className="py-2.5 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <Timer className="w-4 h-4" />
                  Thi thử chuẩn
                </button>
              </div>
            </article>
          );
        })}
      </div>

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

      {/* ═══ MISTAKE NOTEBOOK & RECENT HISTORY ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Mistake Notebook */}
        <div
          className="rounded-3xl border p-5 space-y-3"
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
                          <Sparkles className="w-2.5 h-2.5" />
                          Ôn lại cùng Thầy Tấn Tài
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
          className="rounded-3xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <h3 className="font-serif-display font-semibold text-base flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            Lịch sử luyện đề gần đây ({examHistory.length})
          </h3>
          {examHistory.length === 0 ? (
            <div className="py-4 text-center space-y-2">
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                Chọn đề mẫu IELTS hoặc TOEIC ở trên để bắt đầu buổi luyện cùng {persona.name}!
              </p>
              <button
                type="button"
                onClick={() => {
                  const ieltsExam =
                    DRIVE_LIBRARY_EXAMS.find((e) => e.track === 'ielts_academic') ||
                    DRIVE_LIBRARY_EXAMS[0];
                  setActiveSession({ exam: ieltsExam, mode: 'tutor' });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Thử ngay đề IELTS mẫu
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
                      {att.mode === 'mock' ? 'Thi thử' : 'Học kèm AI'} ·{' '}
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
