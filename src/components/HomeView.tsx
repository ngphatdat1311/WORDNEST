'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Flag,
  Flame,
  GraduationCap,
  Headphones,
  Layers,
  MessageCircle,
  Play,
  Shield,
  ShoppingBasket,
  Target,
  Volume2,
  X,
} from 'lucide-react';
import { PENDING_CHAT_CLASS_ID_STORAGE_KEY } from '@/lib/chat-types';
import { CURATED_LESSONS_META } from '@/lib/curated-lessons-meta';
import { listExamDrafts } from '@/lib/exam-draft-storage';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { computeJourneySummary } from '@/lib/game-journey';
import {
  evaluateTrackMilestoneStatus,
  getRoadmapWeekKnowledgeLink,
  inferPracticePresetFromQuestion,
  savePendingBuilderPreset,
} from '@/lib/knowledge-links';
import { getLessonSegmentCount } from '@/lib/lesson-loader';
import { STUDY_GOAL_TRACK_MAP } from '@/lib/placement-test';
import { getEffectiveStreakCount, isSrsDue, localDateKey } from '@/lib/srs';
import { buildDailyMissions } from '@/lib/study-roadmaps';
import { speakEnglish } from '@/lib/speech';
import { useWordNestStore } from '@/store/useWordNestStore';
import { setPendingExamAntiTabSwitch } from './exam/studio/useAntiTabSwitchGuard';
import { StarterChecklistCard } from './StarterChecklistCard';

const JourneyMapCard = dynamic(
  () => import('./journey/JourneyMapCard').then((m) => ({ default: m.JourneyMapCard })),
  { ssr: false }
);

function formatVietnameseDate(d: Date): string {
  const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return `${days[d.getDay()]}, ngày ${d.getDate()} tháng ${d.getMonth() + 1}`;
}

function getLast7Days(history: Record<string, number>): Array<{ key: string; label: string; count: number; isToday: boolean }> {
  const shortDays = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const out: Array<{ key: string; label: string; count: number; isToday: boolean }> = [];
  const now = new Date();
  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(now);
    dt.setDate(now.getDate() - offset);
    const key = localDateKey(dt);
    out.push({
      key,
      label: shortDays[dt.getDay()],
      count: history[key] || 0,
      isToday: offset === 0,
    });
  }
  return out;
}

export function HomeView() {
  const words = useWordNestStore((s) => s.words);
  const streak = useWordNestStore((s) => s.streak);
  const dailyGoal = useWordNestStore((s) => s.dailyGoal);
  const dailyMinutes = useWordNestStore((s) => s.dailyMinutes);
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const placementProfile = useWordNestStore((s) => s.placementProfile);
  const roadmapProgress = useWordNestStore((s) => s.roadmapProgress);
  const toggleDailyMission = useWordNestStore((s) => s.toggleDailyMission);
  const quizStats = useWordNestStore((s) => s.quizStats);
  const customLessons = useWordNestStore((s) => s.customLessons);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const examHistory = useWordNestStore((s) => s.examHistory);
  const examMistakes = useWordNestStore((s) => s.examMistakes);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const openDictationLesson = useWordNestStore((s) => s.openDictationLesson);
  const showToast = useWordNestStore((s) => s.showToast);
  const [showStreakPopover, setShowStreakPopover] = useState(false);
  const streakPopoverWrapRef = useRef<HTMLDivElement | null>(null);
  const [showRoadmapOnHome, setShowRoadmapOnHome] = useState(false);

  useEffect(() => {
    if (!showStreakPopover) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowStreakPopover(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        streakPopoverWrapRef.current &&
        e.target instanceof Node &&
        !streakPopoverWrapRef.current.contains(e.target)
      ) {
        setShowStreakPopover(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [showStreakPopover]);
  const roadmapSectionRef = useRef<HTMLDivElement | null>(null);
  const [confirmingClassId, setConfirmingClassId] = useState<string | null>(null);
  const [classAssignments, setClassAssignments] = useState<
    Array<{
      classId: string;
      className: string;
      clubName: string;
      ownerName: string;
      joinCode: string;
      membershipConfirmed: boolean;
      assignmentId: string;
      title: string;
      examId: string;
      targetLabel: string;
      dueAt: string;
      antiTabSwitch: boolean;
      createdAt: string;
    }>
  >([]);

  const fetchClassAssignmentsList = React.useCallback(async () => {
    try {
      const res = await fetch('/api/learner/assignments', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (!data || !Array.isArray(data.memberships)) return null;
      const flat: Array<{
        classId: string;
        className: string;
        clubName: string;
        ownerName: string;
        joinCode: string;
        membershipConfirmed: boolean;
        assignmentId: string;
        title: string;
        examId: string;
        targetLabel: string;
        dueAt: string;
        antiTabSwitch: boolean;
        createdAt: string;
      }> = [];
      for (const m of data.memberships) {
        for (const a of Array.isArray(m.assignments) ? m.assignments : []) {
          flat.push({
            classId: String(m.classId || ''),
            className: String(m.className || ''),
            clubName: String(m.clubName || ''),
            ownerName: String(m.ownerName || ''),
            joinCode: String(m.joinCode || ''),
            membershipConfirmed: m.membershipConfirmed !== false,
            assignmentId: String(a.id || ''),
            title: String(a.title || ''),
            examId: String(a.examId || ''),
            targetLabel: String(a.targetLabel || ''),
            dueAt: String(a.dueAt || ''),
            antiTabSwitch: Boolean(a.antiTabSwitch),
            createdAt: String(a.createdAt || ''),
          });
        }
      }
      return flat.slice(0, 6);
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchClassAssignmentsList().then((items) => {
      if (!cancelled && items) setClassAssignments(items);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchClassAssignmentsList]);

  const handleConfirmClassMembership = async (classId: string, joinCode: string) => {
    if (!joinCode || confirmingClassId) return;
    setConfirmingClassId(classId);
    try {
      const res = await fetch('/api/teacher/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'join', joinCode }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        showToast(data?.error || 'Không thể xác nhận vào lớp lúc này.', 'error');
        return;
      }
      const nextItems = await fetchClassAssignmentsList();
      if (nextItems) setClassAssignments(nextItems);
      showToast('Đã xác nhận vào lớp! Phòng Chat lớp học đã mở khóa.', 'success');
    } catch {
      showToast('Mất kết nối mạng khi xác nhận vào lớp. Vui lòng thử lại.', 'error');
    } finally {
      setConfirmingClassId(null);
    }
  };

  const handleOpenClassChat = (classId: string) => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(PENDING_CHAT_CLASS_ID_STORAGE_KEY, classId);
      } catch {
        // ignore
      }
    }
    setActiveTab('messages');
  };

  const latestDraft = useMemo(() => {
    void examHistory.length;
    return typeof window === 'undefined' ? null : listExamDrafts()[0] || null;
  }, [examHistory.length]);

  const activeWords = useMemo(() => words.filter((w) => !w.suspended), [words]);
  const masteredCount = useMemo(() => words.filter((w) => w.mastery >= 3).length, [words]);
  const dueCount = useMemo(() => activeWords.filter(isSrsDue).length, [activeWords]);

  const totalDictationDone = useMemo(
    () =>
      Object.values(dictationProgress).reduce(
        (acc, p) => acc + p.completedSegmentIds.length,
        0
      ),
    [dictationProgress]
  );

  const featuredLesson = useMemo(() => {
    const all = [...customLessons, ...CURATED_LESSONS_META];
    const sorted = Object.values(dictationProgress).sort((a, b) =>
      (b.lastPracticedAt || '').localeCompare(a.lastPracticedAt || '')
    );
    for (const prog of sorted) {
      const found = all.find((l) => l.id === prog.lessonId);
      if (found) return found;
    }
    return CURATED_LESSONS_META[0];
  }, [customLessons, dictationProgress]);

  const recentWords = useMemo(
    () =>
      words
        .slice()
        .sort((a, b) => {
          const recA = a.updatedAt || a.addedAt || '';
          const recB = b.updatedAt || b.addedAt || '';
          if (recB !== recA) return recB.localeCompare(recA);
          return (b.seen || 0) - (a.seen || 0);
        })
        .slice(0, 6),
    [words]
  );

  const { greeting, dateLabel, last7Days } = useMemo(() => {
    const now = new Date();
    const h = now.getHours();
    const greet = h < 12 ? 'Chào buổi sáng' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    return {
      greeting: greet,
      dateLabel: formatVietnameseDate(now),
      last7Days: getLast7Days(streak.history),
    };
  }, [streak.history]);

  const todayKey = localDateKey();
  const todayDone = streak.history[todayKey] || 0;
  const effectiveStreak = getEffectiveStreakCount(streak);
  const streakFreezes = streak.freezes ?? 1;
  const goalPct = Math.min(100, Math.round((todayDone / Math.max(1, dailyGoal)) * 100));
  const masteryPct = words.length > 0 ? Math.round((masteredCount / words.length) * 100) : 0;
  const lastExam = examHistory[0] || null;

  const dailyPlan = useMemo(
    () =>
      buildDailyMissions({
        track: studyGoalTrack,
        dailyMinutes,
        progress: roadmapProgress,
        todayKey,
        wordsCount: words.length,
        dueCount,
      }),
    [studyGoalTrack, dailyMinutes, roadmapProgress, todayKey, words.length, dueCount]
  );

  const dailyMissionPct = Math.round((dailyPlan.completedCount / dailyPlan.missions.length) * 100);
  const firstPendingMissionKey = dailyPlan.missions.find((m) => !m.done)?.key || null;

  const weekKnowledgeLink = useMemo(
    () => getRoadmapWeekKnowledgeLink(studyGoalTrack, dailyPlan.currentWeek.week),
    [studyGoalTrack, dailyPlan.currentWeek.week]
  );

  const trackMilestone = useMemo(
    () => evaluateTrackMilestoneStatus(studyGoalTrack, examHistory, dailyPlan.currentWeek.week),
    [studyGoalTrack, examHistory, dailyPlan.currentWeek.week]
  );

  const journeySummary = useMemo(
    () => computeJourneySummary(roadmapProgress.journey, studyGoalTrack, placementProfile),
    [roadmapProgress.journey, studyGoalTrack, placementProfile]
  );

  const openMarketBuilder = (withWeekPreset = false) => {
    try {
      if (withWeekPreset) {
        savePendingBuilderPreset(weekKnowledgeLink.builderPreset);
      }
      window.sessionStorage.setItem('wn_exam_initial_shelf', 'builder');
    } catch {
      // ignore storage restrictions
    }
    setActiveTab('exam');
  };

  const openStandardExamById = (examId?: string) => {
    try {
      window.sessionStorage.setItem('wn_exam_initial_shelf', 'library');
      if (examId) {
        window.sessionStorage.setItem('wn_exam_jump_id', examId);
      }
    } catch {
      // ignore storage restrictions
    }
    setActiveTab('exam');
  };

  return (
    <div className="space-y-5" data-testid="home-editorial-desk">
      {/* ═══ EDITORIAL HEADER BAR (Calm typography + inline daily goal progress) ═══ */}
      <header
        className="pb-4 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-3.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="space-y-0.5">
          <p className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
            {dateLabel}
          </p>
          <h1 className="font-serif-display text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight">
            {greeting}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('progress')}
            className="rounded-xl border px-3 py-2 flex items-center gap-2.5 cursor-pointer transition-colors hover:opacity-90 text-left"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-1 min-w-[136px]">
              <div className="flex items-center justify-between gap-3 text-[11px]">
                <span style={{ color: 'var(--text3)' }}>Mục tiêu hôm nay</span>
                <span className="font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                  {todayDone}/{dailyGoal}
                </span>
              </div>
              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg3)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${goalPct}%`,
                    backgroundColor: goalPct >= 100 ? 'var(--green)' : 'var(--accent)',
                  }}
                />
              </div>
            </div>
          </button>

          <div className="relative" ref={streakPopoverWrapRef}>
            <button
              type="button"
              data-testid="streak-freeze-btn"
              onClick={() => setShowStreakPopover((v) => !v)}
              aria-expanded={showStreakPopover}
              className="min-h-[44px] sm:min-h-0 rounded-xl border px-3 py-2 inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: showStreakPopover ? 'var(--accent)' : 'var(--border)',
                color: 'var(--text)',
              }}
              title={`Chuỗi ${effectiveStreak} ngày học liên tiếp · Có ${streakFreezes} khiên bảo vệ chuỗi`}
            >
              <Flame className="w-4 h-4" style={{ color: 'var(--gold)' }} />
              <span>{effectiveStreak} ngày</span>
              {streakFreezes > 0 && (
                <span
                  className="ml-1 pl-1.5 border-l inline-flex items-center gap-0.5 text-[11px] font-medium"
                  style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                >
                  <Shield className="w-3 h-3" style={{ color: 'var(--accent-text)' }} />
                  {streakFreezes}
                </span>
              )}
            </button>

            {showStreakPopover && (
              <div
                data-testid="streak-freeze-popover"
                role="dialog"
                aria-label="Thông tin chuỗi ngày học & Khiên bảo vệ"
                className="absolute right-0 top-full mt-2 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border p-3.5 shadow-lg space-y-2 text-xs"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                    <Shield className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                    Khiên bảo vệ chuỗi ({streakFreezes})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowStreakPopover(false)}
                    aria-label="Đóng giải thích khiên chuỗi"
                    className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                    style={{ color: 'var(--text3)' }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="leading-relaxed" style={{ color: 'var(--text2)' }}>
                  Nếu hôm nào bạn bận thi hoặc đi làm không kịp học, <strong>1 Khiên bảo vệ</strong> sẽ tự động giữ nguyên chuỗi <strong>{effectiveStreak} ngày</strong> mà không bị về 0.
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Học đều 7 ngày liên tiếp bạn sẽ nhận thêm khiên mới.
                </p>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ═══ PINNED QUICK-START STRIP (Resume Draft + 2 Mobile 1-Tap Thumb Buttons) ═══ */}
      {(latestDraft || true) && (
        <div className="space-y-2.5" data-testid="home-quick-start-strip">
          {latestDraft && (
            <div
              data-testid="home-resume-draft-banner"
              className="rounded-2xl border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border2)' }}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--accent-text)' }}>
                  Tiếp tục bài làm dở ({latestDraft.answeredCount}/{latestDraft.totalQuestions} câu)
                </div>
                <div className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
                  {latestDraft.examTitle}
                </div>
              </div>
              <button
                type="button"
                data-testid="home-resume-draft-btn"
                onClick={() => {
                  try {
                    window.sessionStorage.setItem('wn_exam_resume_id', latestDraft.examId);
                  } catch {
                    // ignore storage restrictions
                  }
                  setActiveTab('exam');
                }}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Làm tiếp ngay</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:hidden">
            <button
              type="button"
              data-testid="home-mobile-quick-vocab"
              onClick={() => {
                if (words.length === 0 && typeof window !== 'undefined') {
                  try {
                    window.sessionStorage.setItem('wn_vocab_initial_section', 'decks');
                  } catch {
                    // ignore
                  }
                  window.dispatchEvent(new CustomEvent('wordnest:open-vocab-decks'));
                }
                setActiveTab('flashcard');
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)', color: 'var(--text)' }}
            >
              <Layers className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
              <span className="truncate">{dueCount > 0 ? `Ôn ${dueCount} thẻ` : 'Ôn thẻ ngay'}</span>
            </button>
            <button
              type="button"
              data-testid="home-mobile-quick-market"
              onClick={() => openMarketBuilder(true)}
              className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)', color: 'var(--text)' }}
            >
              <ShoppingBasket className="w-4 h-4 shrink-0" style={{ color: 'var(--wood)' }} />
              <span className="truncate">Luyện nhanh 10 câu</span>
            </button>
          </div>
        </div>
      )}

      {/* ═══ 2-PATH LEARNING ENTRY (Học theo Hành trình từng bước ↔ Luyện đề TOEIC chuẩn) ═══ */}
      <section
        data-testid="home-two-paths-entry"
        aria-label="Chọn cách học phù hợp"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <button
          type="button"
          data-testid="home-path-journey"
          onClick={() => {
            setShowRoadmapOnHome(true);
            if (typeof window !== 'undefined') {
              window.requestAnimationFrame(() => {
                roadmapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              });
            }
          }}
          className="rounded-2xl border p-3.5 sm:p-4 text-left flex items-center justify-between gap-3 cursor-pointer transition-all hover:shadow-xs"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
          }}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Flag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text)' }}>
                  1. Học theo Hành trình
                </span>
                <span
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--card)', color: 'var(--accent-text)' }}
                >
                  {journeySummary.activeStage.shortName}/{journeySummary.totalStages} · {journeySummary.xp} XP
                </span>
              </div>
              <p className="text-[11.5px] mt-0.5 line-clamp-1" style={{ color: 'var(--text2)' }}>
                Đi qua 6 chặng &amp; Ải Boss 10 câu để sẵn sàng chinh phục Đề chuẩn {trackMilestone.targetScore}+.
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
        </button>

        <button
          type="button"
          data-testid="home-path-direct-exam"
          onClick={() => openStandardExamById()}
          className="rounded-2xl border p-3.5 sm:p-4 text-left flex items-center justify-between gap-3 cursor-pointer transition-all hover:shadow-xs"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border2)',
          }}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--accent-text)',
              }}
            >
              <GraduationCap className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text)' }}>
                  2. Luyện đề TOEIC chuẩn ngay
                </span>
                <span
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                >
                  12 Bộ · 450–990
                </span>
              </div>
              <p className="text-[11.5px] mt-0.5 line-clamp-1" style={{ color: 'var(--text2)' }}>
                Vào thẳng phòng thi chuẩn bấm giờ hoặc chọn luyện riêng từng Part 1–7.
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
        </button>
      </section>

      {/* ═══ MAIN 2-COLUMN ASYMMETRIC STUDY DESK ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT MAIN COLUMN (8 cols): Primary Daily Missions -> Placement/Checklist -> Compact Shortcuts -> Collapsible Roadmap */}
        <div className="lg:col-span-8 space-y-5">
          {/* ═══ TIER 1 HERO: DAILY MISSION DESK (3 Guided Steps, 1 Clear Primary CTA) ═══ */}
          <section
            data-testid="daily-missions-card"
            className="rounded-2xl border overflow-hidden"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div
              className="h-1 w-full"
              style={{
                backgroundColor:
                  dailyPlan.completedCount === dailyPlan.missions.length
                    ? 'var(--green)'
                    : 'var(--accent)',
              }}
            />
            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                      style={{
                        backgroundColor:
                          dailyPlan.completedCount === 3 ? 'var(--green-soft)' : 'var(--accent-soft)',
                        color:
                          dailyPlan.completedCount === 3 ? 'var(--green-text)' : 'var(--accent-text)',
                      }}
                    >
                      Nhiệm vụ hôm nay · {dailyPlan.completedCount}/{dailyPlan.missions.length}
                    </span>
                    <span className="text-xs font-medium inline-flex items-center gap-1" style={{ color: 'var(--text3)' }}>
                      <Clock className="w-3.5 h-3.5" />
                      ~{dailyMinutes} phút
                    </span>
                  </div>
                  <h2 className="font-serif-display text-lg sm:text-xl font-semibold leading-snug">
                    Tuần {dailyPlan.currentWeek.week}/{dailyPlan.roadmap.totalWeeks}: {dailyPlan.currentWeek.title}
                  </h2>
                </div>
                <span
                  className="text-xs font-semibold tabular-nums px-2.5 py-1 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: dailyMissionPct === 100 ? 'var(--green-text)' : 'var(--accent-text)',
                  }}
                >
                  {dailyMissionPct}% hôm nay
                </span>
              </div>

              <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                <div
                  className="h-full rounded-full transition-all duration-400"
                  style={{
                    width: `${dailyMissionPct}%`,
                    backgroundColor: dailyMissionPct === 100 ? 'var(--green)' : 'var(--accent)',
                  }}
                />
              </div>

              <div className="space-y-2">
                {dailyPlan.missions.map((mission) => {
                  const isNextPrimary = !mission.done && mission.key === firstPendingMissionKey;
                  return (
                    <div
                      key={mission.key}
                      data-testid={`daily-mission-${mission.key}`}
                      className="rounded-xl border px-3 py-2.5 sm:px-3.5 sm:py-3 min-h-[56px] flex items-center justify-between gap-2.5 sm:gap-3 transition-colors"
                      style={{
                        backgroundColor: isNextPrimary
                          ? 'var(--card-hover)'
                          : mission.done
                            ? 'var(--bg)'
                            : 'var(--card)',
                        borderColor: isNextPrimary
                          ? 'var(--accent)'
                          : mission.done
                            ? 'var(--border)'
                            : 'var(--border)',
                      }}
                    >
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <button
                          type="button"
                          data-testid={`daily-mission-toggle-${mission.key}`}
                          onClick={() => toggleDailyMission(mission.key, todayKey)}
                          aria-label={`Đánh dấu hoàn thành ${mission.title}`}
                          className="min-w-[44px] min-h-[44px] -ml-2 -my-1.5 inline-flex items-center justify-center shrink-0 cursor-pointer rounded-xl hover:bg-black/[0.03] transition-colors"
                        >
                          <span
                            className="w-6 h-6 rounded-full border flex items-center justify-center transition-colors"
                            style={{
                              backgroundColor: mission.done
                                ? 'var(--green)'
                                : isNextPrimary
                                  ? 'var(--accent-soft)'
                                  : 'var(--bg)',
                              borderColor: mission.done
                                ? 'var(--green)'
                                : isNextPrimary
                                  ? 'var(--accent)'
                                  : 'var(--border2)',
                              color: mission.done
                                ? '#fff'
                                : isNextPrimary
                                  ? 'var(--accent-text)'
                                  : 'var(--text3)',
                            }}
                          >
                            {mission.done ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <span className="text-[11px] font-bold">{mission.order}</span>
                            )}
                          </span>
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-xs sm:text-sm font-semibold ${mission.done ? 'line-through opacity-70' : ''}`}
                              style={{ color: mission.done ? 'var(--text3)' : 'var(--text)' }}
                            >
                              {mission.title}
                            </span>
                            <span className="text-[10.5px] font-medium" style={{ color: 'var(--text3)' }}>
                              · {mission.minutesLabel}
                            </span>
                          </div>
                          <p className="text-[11.5px] truncate mt-0.5" style={{ color: 'var(--text2)' }}>
                            {mission.subtitle}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`daily-mission-go-${mission.key}`}
                        onClick={() => {
                          if (mission.openVocabDecks && typeof window !== 'undefined') {
                            try {
                              window.sessionStorage.setItem('wn_vocab_initial_section', 'decks');
                            } catch {
                              // ignore
                            }
                            window.dispatchEvent(new CustomEvent('wordnest:open-vocab-decks'));
                          }
                          if (mission.openExamBuilder) {
                            openMarketBuilder(true);
                          } else {
                            setActiveTab(mission.targetTab);
                          }
                        }}
                        className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold shrink-0 inline-flex items-center gap-1 cursor-pointer transition-opacity hover:opacity-90 border"
                        style={{
                          backgroundColor: isNextPrimary
                            ? 'var(--accent)'
                            : mission.done
                              ? 'var(--bg2)'
                              : 'var(--bg)',
                          borderColor: isNextPrimary
                            ? 'var(--accent)'
                            : mission.done
                              ? 'var(--border)'
                              : 'var(--border2)',
                          color: isNextPrimary
                            ? '#fff'
                            : mission.done
                              ? 'var(--text2)'
                              : 'var(--text)',
                        }}
                      >
                        <span>{mission.done ? 'Làm thêm' : mission.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Milestone Connection Bar: Bridges Game-like Journey -> Standard TOEIC Exam */}
              <div
                data-testid="home-milestone-bar"
                className="rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                style={{
                  backgroundColor: trackMilestone.achieved ? 'var(--green-soft)' : 'var(--bg)',
                  borderColor: trackMilestone.achieved ? 'var(--green)' : 'var(--border)',
                }}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: trackMilestone.achieved ? 'var(--green)' : 'var(--accent-soft)',
                        color: trackMilestone.achieved ? '#fff' : 'var(--accent-text)',
                      }}
                    >
                      {trackMilestone.achieved
                        ? `Đạt mốc ${trackMilestone.targetScore}+`
                        : `Mốc Đề chuẩn · ${trackMilestone.targetScore}+`}
                    </span>
                    <span className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                      {trackMilestone.milestoneExamLabel}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--text2)' }}>
                    {trackMilestone.adviceVi}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="home-milestone-exam-btn"
                  onClick={() => openStandardExamById(trackMilestone.milestoneExamId)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border2)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <span>Thử Đề chuẩn</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>

          {/* Classroom Homework Feed (shown only when learner has active teacher assignments) */}
          {classAssignments.length > 0 && (
            <section
              data-testid="home-class-assignments"
              className="rounded-2xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div className="h-1 w-full" style={{ backgroundColor: 'var(--wood)' }} />
              <div className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                      style={{ backgroundColor: 'var(--wood-soft)', color: 'var(--wood)' }}
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      Bài tập từ lớp học · {classAssignments.length}
                    </span>
                    <h2 className="font-serif-display text-lg font-semibold leading-snug">
                      Đề thi giáo viên giao cho lớp của bạn
                    </h2>
                  </div>
                </div>

                <div className="space-y-2">
                  {classAssignments.map((asg) => {
                    const matchedAttempt = examHistory.find((h) => h.examId === asg.examId);
                    const dueLabel = asg.dueAt
                      ? new Date(asg.dueAt).toLocaleDateString('vi-VN')
                      : 'Không giới hạn';
                    return (
                      <div
                        key={`${asg.classId}-${asg.assignmentId}`}
                        className="rounded-xl border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
                              {asg.title}
                            </span>
                            {matchedAttempt ? (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                                style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Đã nộp · {matchedAttempt.scoreLabel}
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                              >
                                Cần làm
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] truncate" style={{ color: 'var(--text2)' }}>
                            {asg.className} ({asg.clubName}) · {asg.targetLabel} · Hạn {dueLabel}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          {!asg.membershipConfirmed && asg.joinCode ? (
                            <button
                              type="button"
                              data-testid="btn-confirm-class-membership"
                              disabled={confirmingClassId === asg.classId}
                              onClick={() => void handleConfirmClassMembership(asg.classId, asg.joinCode)}
                              className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90 disabled:opacity-60"
                              style={{
                                backgroundColor: 'var(--green-soft)',
                                borderColor: 'var(--green)',
                                color: 'var(--green-text)',
                              }}
                              title="Xác nhận tham gia lớp để mở khóa phòng Chat lớp học"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {confirmingClassId === asg.classId ? 'Đang xác nhận...' : 'Xác nhận vào lớp'}
                              </span>
                            </button>
                          ) : asg.classId ? (
                            <button
                              type="button"
                              data-testid="btn-open-class-chat-home"
                              onClick={() => handleOpenClassChat(asg.classId)}
                              className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--card)',
                                borderColor: 'var(--border2)',
                                color: 'var(--text)',
                              }}
                            >
                              <MessageCircle className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                              <span>Chat lớp</span>
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                window.sessionStorage.setItem('wn_exam_resume_id', asg.examId);
                              } catch {
                                // ignore
                              }
                              setPendingExamAntiTabSwitch(asg.examId, Boolean(asg.antiTabSwitch));
                              setActiveTab('exam');
                            }}
                            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-opacity hover:opacity-90"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            <span>{matchedAttempt ? 'Làm lại' : 'Làm bài ngay'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* ═══ TIER 2: COMPACT WORKSPACE LAUNCHER (Zero verbose marketing copy) ═══ */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider px-0.5" style={{ color: 'var(--text3)' }}>
              Tiếp tục học nhanh
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Exam & Custom Market Card */}
              <div
                className="rounded-2xl border p-4 flex flex-col justify-between gap-3.5"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                    <GraduationCap className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                    Luyện đề TOEIC
                  </div>
                  {lastExam ? (
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold line-clamp-2 leading-snug" style={{ color: 'var(--text)' }}>
                        {lastExam.examTitle}
                      </p>
                      <p className="text-[11px] font-medium" style={{ color: 'var(--accent-text)' }}>
                        Gần nhất: {lastExam.scoreLabel}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                      Làm đề TOEIC chuẩn 200 câu hoặc luyện nhanh theo chủ đề đang yếu.
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="home-cta-exam"
                    onClick={() => setActiveTab('exam')}
                    className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border2)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <span>Kho đề</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    data-testid="home-cta-market"
                    onClick={() => openMarketBuilder(false)}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text2)',
                    }}
                    title="Luyện nhanh theo chủ đề & cấu trúc ngữ pháp"
                  >
                    <ShoppingBasket className="w-3.5 h-3.5" style={{ color: 'var(--wood)' }} />
                    <span>Chủ đề</span>
                  </button>
                </div>
              </div>

              {/* Daily Vocab Review */}
              <button
                type="button"
                data-testid="home-card-review"
                onClick={() => {
                  if (words.length === 0 && typeof window !== 'undefined') {
                    try {
                      window.sessionStorage.setItem('wn_vocab_initial_section', 'decks');
                    } catch {
                      // ignore
                    }
                    window.dispatchEvent(new CustomEvent('wordnest:open-vocab-decks'));
                  }
                  setActiveTab('flashcard');
                }}
                className="rounded-2xl border p-4 text-left flex flex-col justify-between gap-3 cursor-pointer transition-all hover:shadow-sm group"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                      <Layers className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                      {words.length === 0 ? 'Bắt đầu sổ từ' : 'Ôn thẻ thông minh'}
                    </span>
                    <ChevronRight
                      className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                      style={{ color: 'var(--text3)' }}
                    />
                  </div>
                  {words.length === 0 ? (
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                      {SHOW_IELTS_TRACK
                        ? 'Nạp bộ Giao tiếp, TOEIC hoặc IELTS trong 1 chạm.'
                        : 'Nạp bộ Giao tiếp hoặc TOEIC trong 1 chạm.'}
                    </p>
                  ) : (
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-serif-display text-2xl font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                        {dueCount}
                      </span>
                      <span className="text-xs" style={{ color: 'var(--text3)' }}>
                        thẻ đến hạn
                      </span>
                    </div>
                  )}
                </div>

                {words.length === 0 ? (
                  <div
                    className="inline-flex items-center gap-1 text-xs font-semibold"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    <span>Chọn bộ từ ngay</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                ) : (
                  <div className="space-y-1 w-full">
                    <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
                      <span>Nhớ vững</span>
                      <span className="font-medium tabular-nums">
                        {masteredCount}/{words.length} ({masteryPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${masteryPct}%`, backgroundColor: 'var(--green)' }}
                      />
                    </div>
                  </div>
                )}
              </button>

              {/* Video Listening Practice */}
              <button
                type="button"
                data-testid="home-card-video"
                onClick={() => openDictationLesson(featuredLesson.id)}
                className="rounded-2xl border p-4 text-left flex flex-col justify-between gap-3 cursor-pointer transition-all hover:shadow-sm group"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                      <Headphones className="w-4 h-4" style={{ color: 'var(--teal-text)' }} />
                      Nghe chép video
                    </span>
                    <ChevronRight
                      className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                      style={{ color: 'var(--text3)' }}
                    />
                  </div>
                  <h3 className="font-serif-display text-sm font-semibold leading-snug line-clamp-2" style={{ color: 'var(--text)' }}>
                    {featuredLesson.title}
                  </h3>
                  <p className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                    {featuredLesson.channel} · {getLessonSegmentCount(featuredLesson)} câu
                  </p>
                </div>

                <div
                  className="inline-flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--teal-text)' }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Tiếp tục nghe</span>
                </div>
              </button>
            </div>
          </section>

          {/* ═══ TIER 3: QUIET SECONDARY ITEMS (Placement + Starter Checklist + Collapsible Roadmap) ═══ */}
          <div className="space-y-3">
            {/* Compact Placement Test / Assessed Level Row (Calm secondary styling — never fights Hero CTA) */}
            {!placementProfile ? (
              <section
                data-testid="home-placement-banner"
                className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <Target className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                      Chưa đo đầu vào? Làm nhanh 10 câu (3 phút) để xếp đúng lộ trình
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="home-start-placement-btn"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(
                        new CustomEvent('wordnest:open-onboarding', { detail: { startAtTest: true } })
                      );
                    }
                  }}
                  className="min-h-[40px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border2)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <span>Làm test 3 phút</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </section>
            ) : (
              <section
                data-testid="home-placement-summary"
                className="rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="px-2.5 py-0.5 rounded-full font-semibold"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    {placementProfile.estimatedCefr}
                  </span>
                  <span style={{ color: 'var(--text2)' }}>
                    Đầu vào: <strong style={{ color: 'var(--text)' }}>{placementProfile.score}/{placementProfile.total}</strong> · Mục tiêu:{' '}
                    <strong style={{ color: 'var(--text)' }}>
                      {STUDY_GOAL_TRACK_MAP[studyGoalTrack]?.shortTitle || 'TOEIC 550+'}
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(
                        new CustomEvent('wordnest:open-onboarding', { detail: { startAtTest: false } })
                      );
                    }
                  }}
                  className="font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Đổi mục tiêu / Đo lại
                </button>
              </section>
            )}

            {/* 5-Step Newcomer Checklist (collapsible 1-row, dismissible anytime) */}
            <StarterChecklistCard />

            {/* Collapsible Study Roadmap Summary (avoids duplicating Week 1 already shown in Daily Missions) */}
            <div
              ref={roadmapSectionRef}
              className="rounded-2xl border overflow-hidden scroll-mt-4"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                data-testid="home-toggle-roadmap-btn"
                aria-expanded={showRoadmapOnHome}
                onClick={() => setShowRoadmapOnHome((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-black/[0.015] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    <Flag className="w-3 h-3" />
                    Hành trình 6 Chặng · {journeySummary.clearedCount}/6
                  </span>
                  <span className="text-xs font-medium truncate" style={{ color: 'var(--text2)' }}>
                    {journeySummary.activeStage.shortName}: {journeySummary.activeStage.title}
                  </span>
                </div>
                <span
                  className="text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <span className="hidden sm:inline">{showRoadmapOnHome ? 'Thu gọn' : 'Mở bản đồ'}</span>
                  {showRoadmapOnHome ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </button>
              {showRoadmapOnHome && (
                <div className="p-3 sm:p-4 pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border)' }}>
                  <JourneyMapCard compact />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setActiveTab('progress')}
                      className="text-xs font-semibold hover:underline cursor-pointer inline-flex items-center gap-1"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      <span>Xem lịch học theo tuần ({dailyPlan.roadmap.totalWeeks} tuần) tại Kết quả học</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Compact Recent Words Desk Notebook (Top 4 to keep Home crisp) */}
          {recentWords.length > 0 && (
            <section
              className="rounded-2xl border overflow-hidden"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div
                className="px-4 py-3 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--border)' }}
              >
                <h2 className="text-xs sm:text-sm font-semibold flex items-center gap-2">
                  <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  Sổ từ gần đây
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('wordlist')}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Xem toàn bộ ({words.length}) →
                </button>
              </div>
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {recentWords.slice(0, 4).map((w) => (
                  <div
                    key={w.id}
                    className="px-4 py-2 flex items-center justify-between gap-3 hover:bg-black/[0.015] transition-colors"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0 flex items-baseline gap-2 flex-wrap">
                      <span className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
                        {w.word}
                      </span>
                      {w.phonetic && (
                        <span className="text-[11px] font-mono hidden sm:inline" style={{ color: 'var(--text3)' }}>
                          {w.phonetic}
                        </span>
                      )}
                      <span className="text-xs truncate" style={{ color: 'var(--text2)' }}>
                        — {w.meaning}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglish(w.word)}
                      aria-label={`Nghe phát âm ${w.word}`}
                      title={`Nghe phát âm ${w.word}`}
                      className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT RAIL (4 cols): Calm 7-Day Ledger + Mistakes to Revisit */}
        <aside className="lg:col-span-4 space-y-4">
          {/* 7-Day Activity & Clean Progress Ledger */}
          <div
            className="rounded-2xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Nhịp học 7 ngày qua</h2>
              <button
                type="button"
                onClick={() => setActiveTab('progress')}
                className="text-[11px] font-semibold hover:underline cursor-pointer"
                style={{ color: 'var(--accent-text)' }}
              >
                Chi tiết
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {last7Days.map((day) => {
                const active = day.count > 0;
                return (
                  <div key={day.key} className="flex flex-col items-center gap-1.5">
                    <div
                      className="w-full aspect-square rounded-lg border flex items-center justify-center text-[11px] font-semibold tabular-nums"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                        borderColor: day.isToday
                          ? 'var(--accent)'
                          : active
                            ? 'var(--border2)'
                            : 'var(--border)',
                        color: active ? 'var(--accent-text)' : 'var(--text3)',
                      }}
                      title={`${day.key}: ${day.count} lượt học`}
                    >
                      {day.count > 0 ? day.count : '·'}
                    </div>
                    <span
                      className="text-[10px] font-medium"
                      style={{ color: day.isToday ? 'var(--text)' : 'var(--text3)' }}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t space-y-2.5 text-xs" style={{ borderColor: 'var(--border)' }}>
              {[
                { label: 'Tổng từ trong sổ', value: `${words.length} từ` },
                { label: 'Đề đã làm', value: `${examHistory.length} bài` },
                { label: 'Câu đã nghe chép', value: `${totalDictationDone} câu` },
                {
                  label: 'Điểm trắc nghiệm cao nhất',
                  value: quizStats.totalGames > 0 ? `${quizStats.bestScore}%` : 'Chưa làm',
                },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--text2)' }}>{row.label}</span>
                  <span className="font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Mistakes to Revisit */}
          <div
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-1.5">
                <BookMarked className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                Câu hay nhầm ({examMistakes.length})
              </h2>
              {examMistakes.length > 0 && (
                <button
                  type="button"
                  data-testid="home-open-mistakes-btn"
                  onClick={() => openMarketBuilder(false)}
                  className="text-[11px] font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Luyện lại lỗi sai
                </button>
              )}
            </div>

            {examMistakes.length === 0 ? (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                Chưa có câu sai nào được ghi lại. Khi bạn làm bài trong phòng luyện đề, những câu dễ nhầm sẽ tự gom vào đây để ôn lại trước ngày thi.
              </p>
            ) : (
              <div className="space-y-2">
                {examMistakes.slice(0, 3).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      savePendingBuilderPreset(
                        inferPracticePresetFromQuestion({
                          questionNumber: m.questionNumber,
                          partLabel: m.examTitle,
                          explanationVi: m.explanationVi,
                          skillTags: m.skillTags,
                          sourceLabel: `Luyện lại dạng câu hay nhầm (Câu ${m.questionNumber})`,
                        })
                      );
                      openMarketBuilder(false);
                    }}
                    className="w-full rounded-xl border p-3 text-left space-y-1 cursor-pointer hover:opacity-90"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                      Câu {m.questionNumber} · {m.examTitle}
                    </div>
                    <p className="text-[11px] line-clamp-2 leading-relaxed" style={{ color: 'var(--text2)' }}>
                      {m.explanationVi}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
