'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Gamepad2,
  GraduationCap,
  Headphones,
  Layers,
  PenLine,
  Play,
  Plus,
  Shield,
  ShoppingBasket,
  Target,
  Volume2,
  X,
} from 'lucide-react';
import { CURATED_LESSONS_META } from '@/lib/curated-lessons-meta';
import { listExamDrafts } from '@/lib/exam-draft-storage';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { getLessonSegmentCount } from '@/lib/lesson-loader';
import { STUDY_GOAL_TRACK_MAP } from '@/lib/placement-test';
import { getEffectiveStreakCount, isSrsDue, localDateKey } from '@/lib/srs';
import { buildDailyMissions } from '@/lib/study-roadmaps';
import { speakEnglish } from '@/lib/speech';
import { useWordNestStore } from '@/store/useWordNestStore';
import { StarterChecklistCard } from './StarterChecklistCard';

const RoadmapStepperCard = dynamic(
  () => import('./RoadmapStepperCard').then((m) => ({ default: m.RoadmapStepperCard })),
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
  const [showStreakPopover, setShowStreakPopover] = useState(false);
  const [classAssignments, setClassAssignments] = useState<
    Array<{
      classId: string;
      className: string;
      clubName: string;
      ownerName: string;
      assignmentId: string;
      title: string;
      examId: string;
      targetLabel: string;
      dueAt: string;
      createdAt: string;
    }>
  >([]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/learner/assignments', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.memberships)) return;
        const flat: Array<{
          classId: string;
          className: string;
          clubName: string;
          ownerName: string;
          assignmentId: string;
          title: string;
          examId: string;
          targetLabel: string;
          dueAt: string;
          createdAt: string;
        }> = [];
        for (const m of data.memberships) {
          for (const a of Array.isArray(m.assignments) ? m.assignments : []) {
            flat.push({
              classId: String(m.classId || ''),
              className: String(m.className || ''),
              clubName: String(m.clubName || ''),
              ownerName: String(m.ownerName || ''),
              assignmentId: String(a.id || ''),
              title: String(a.title || ''),
              examId: String(a.examId || ''),
              targetLabel: String(a.targetLabel || ''),
              dueAt: String(a.dueAt || ''),
              createdAt: String(a.createdAt || ''),
            });
          }
        }
        setClassAssignments(flat.slice(0, 6));
      })
      .catch(() => {
        // Silent fallback when offline or unauthenticated
      });
    return () => {
      cancelled = true;
    };
  }, []);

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

  const openMarketBuilder = () => {
    try {
      window.sessionStorage.setItem('wn_exam_initial_shelf', 'builder');
    } catch {
      // ignore storage restrictions
    }
    setActiveTab('exam');
  };

  return (
    <div className="space-y-6" data-testid="home-editorial-desk">
      {/* ═══ EDITORIAL HEADER BAR (Calm typography + inline daily goal progress) ═══ */}
      <header
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="space-y-1">
          <p className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
            {dateLabel}
          </p>
          <h1 className="font-serif-display text-2xl sm:text-[32px] font-semibold tracking-tight leading-tight">
            {greeting}
          </h1>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('progress')}
            className="rounded-xl border px-3.5 py-2 flex items-center gap-3 cursor-pointer transition-colors hover:opacity-90 text-left"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-1 min-w-[144px]">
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

          <div className="relative">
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

      {/* ═══ PINNED QUICK-START STRIP (Resume Draft + 2 1-Tap Thumb Buttons — UX-202) ═══ */}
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

        <div className="grid grid-cols-2 gap-2.5 sm:hidden">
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
            className="min-h-[48px] px-3 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)', color: 'var(--text)' }}
          >
            <Layers className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <span className="truncate">{dueCount > 0 ? `Ôn ${dueCount} thẻ` : 'Ôn thẻ ngay'}</span>
          </button>
          <button
            type="button"
            data-testid="home-mobile-quick-market"
            onClick={openMarketBuilder}
            className="min-h-[48px] px-3 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)', color: 'var(--text)' }}
          >
            <ShoppingBasket className="w-4 h-4 shrink-0" style={{ color: 'var(--wood)' }} />
            <span className="truncate">Đi chợ 10 câu</span>
          </button>
        </div>
      </div>

      {/* ═══ PLACEMENT TEST INVITE OR ASSESSED LEVEL STRIP ═══ */}
      {!placementProfile ? (
        <section
          data-testid="home-placement-banner"
          className="rounded-2xl border px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border2)',
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border)',
                color: 'var(--accent-text)',
              }}
            >
              <Target className="w-4.5 h-4.5" />
            </div>
            <div className="space-y-0.5">
              <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text)' }}>
                Chưa biết mình đang ở mức nào? Làm bài kiểm tra đầu vào 3 phút
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                10 câu Nghe – Từ vựng – Ngữ pháp để WordNest xếp đúng lộ trình và gợi ý bộ từ vừa sức nhất.
              </p>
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
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 hover:opacity-92"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <span>Làm test 3 phút</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      ) : (
        <section
          data-testid="home-placement-summary"
          className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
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

      {/* ═══ MAIN 2-COLUMN ASYMMETRIC STUDY DESK ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT MAIN COLUMN (8 cols): Daily Missions + Newcomer Checklist + Exam Focus + Roadmap */}
        <div className="lg:col-span-8 space-y-6">
          {/* ═══ DAILY MISSION DESK (3 Guided Steps for Today) ═══ */}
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
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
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
                {dailyPlan.missions.map((mission) => (
                  <div
                    key={mission.key}
                    data-testid={`daily-mission-${mission.key}`}
                    className="rounded-xl border px-3 py-2.5 sm:px-3.5 sm:py-3 min-h-[56px] flex items-center justify-between gap-2.5 sm:gap-3 transition-colors"
                    style={{
                      backgroundColor: mission.done ? 'var(--bg)' : 'var(--card)',
                      borderColor: mission.done ? 'var(--border)' : 'var(--border2)',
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
                            backgroundColor: mission.done ? 'var(--green)' : 'var(--bg)',
                            borderColor: mission.done ? 'var(--green)' : 'var(--border2)',
                            color: mission.done ? '#fff' : 'var(--text3)',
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
                          openMarketBuilder();
                        } else {
                          setActiveTab(mission.targetTab);
                        }
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold shrink-0 inline-flex items-center gap-1 cursor-pointer transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: mission.done ? 'var(--bg2)' : 'var(--accent)',
                        color: mission.done ? 'var(--text2)' : '#fff',
                      }}
                    >
                      <span>{mission.done ? 'Làm thêm' : mission.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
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
              <div className="p-5 sm:p-6 space-y-3.5">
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
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              window.sessionStorage.setItem('wn_exam_resume_id', asg.examId);
                            } catch {
                              // ignore
                            }
                            setActiveTab('exam');
                          }}
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-opacity hover:opacity-90"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          <span>{matchedAttempt ? 'Làm lại' : 'Làm bài ngay'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* 5-Step Newcomer Checklist (auto-checks real progress, dismissible anytime) */}
          <StarterChecklistCard />

          {/* Staircase Study Roadmap (Compact view with 1-click expand all weeks) */}
          <RoadmapStepperCard compact />

          {/* Primary Focus: Exam Room & Custom Builder */}
          <section
            className="rounded-2xl border overflow-hidden"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div className="h-1 w-full" style={{ backgroundColor: 'var(--accent)' }} />
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Phòng luyện đề thực chiến</span>
                  </div>
                  <h2 className="font-serif-display text-xl sm:text-2xl font-semibold leading-snug">
                    Luyện sát cấu trúc đề thi &amp; ôn từ vựng ngay trước khi làm bài
                  </h2>
                  <p className="text-xs sm:text-[13px] leading-relaxed max-w-xl" style={{ color: 'var(--text2)' }}>
                    Chọn làm đề trọn bộ như thi thật, hoặc tự lắp đề theo chủ đề từ vựng và cấu trúc ngữ pháp bạn đang yếu. Có sẵn giải thích chi tiết từng câu và Cô My đồng hành khi cần.
                  </p>
                </div>
              </div>

              {lastExam && (
                <div
                  className="rounded-xl px-3.5 py-2.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <span className="truncate" style={{ color: 'var(--text2)' }}>
                    Bài gần nhất: <strong style={{ color: 'var(--text)' }}>{lastExam.examTitle}</strong>
                  </span>
                  <span className="font-semibold shrink-0 text-[11px] sm:text-xs" style={{ color: 'var(--accent-text)' }}>
                    {lastExam.scoreLabel}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="home-cta-exam"
                  onClick={() => setActiveTab('exam')}
                  className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-92 shadow-xs"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span>Mở kho đề thi</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="home-cta-market"
                  onClick={openMarketBuilder}
                  className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-2 cursor-pointer transition-colors hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border2)',
                    color: 'var(--text)',
                  }}
                >
                  <ShoppingBasket className="w-4 h-4" style={{ color: 'var(--wood)' }} />
                  <span>Đi chợ tự lắp đề</span>
                </button>
              </div>
            </div>
          </section>

          {/* Secondary Daily Tasks (2 balanced quiet editorial cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              className="rounded-2xl border p-5 text-left flex flex-col justify-between gap-4 cursor-pointer transition-all hover:shadow-sm group"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                    <Layers className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                    {words.length === 0 ? 'Bắt đầu sổ từ vựng' : 'Ôn thẻ từ hôm nay'}
                  </span>
                  <ChevronRight
                    className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                    style={{ color: 'var(--text3)' }}
                  />
                </div>
                {words.length === 0 ? (
                  <div className="space-y-1">
                    <h3 className="font-serif-display text-base font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                      Chọn bộ từ khởi đầu theo trình độ
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                      {SHOW_IELTS_TRACK
                        ? 'Sổ từ đang sạch. Bấm để nạp bộ Giao tiếp, TOEIC hoặc IELTS chỉ trong 1 chạm.'
                        : 'Sổ từ đang sạch. Bấm để nạp bộ Giao tiếp hoặc TOEIC chỉ trong 1 chạm.'}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-2">
                    <span className="font-serif-display text-3xl font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                      {dueCount}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--text3)' }}>
                      từ đến lịch ôn lại
                    </span>
                  </div>
                )}
              </div>

              {words.length === 0 ? (
                <div
                  className="inline-flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <span>Chọn bộ từ ngay</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              ) : (
                <div className="space-y-1.5 w-full">
                  <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
                    <span>Đã nhớ vững</span>
                    <span className="font-medium tabular-nums">
                      {masteredCount}/{words.length} từ ({masteryPct}%)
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
              className="rounded-2xl border p-5 text-left flex flex-col justify-between gap-4 cursor-pointer transition-all hover:shadow-sm group"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                    <Headphones className="w-4 h-4" style={{ color: 'var(--teal-text)' }} />
                    Nghe chép từ video
                  </span>
                  <ChevronRight
                    className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                    style={{ color: 'var(--text3)' }}
                  />
                </div>
                <h3 className="font-serif-display text-base font-semibold leading-snug line-clamp-2" style={{ color: 'var(--text)' }}>
                  {featuredLesson.title}
                </h3>
                <p className="text-xs truncate" style={{ color: 'var(--text3)' }}>
                  {featuredLesson.channel} · {getLessonSegmentCount(featuredLesson)} câu ngắn
                </p>
              </div>

              <div
                className="inline-flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: 'var(--teal-text)' }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Tiếp tục nghe bài này</span>
              </div>
            </button>
          </div>

          {/* Quick Practice Strip (Clean typographic rows, zero rainbow boxes) */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider px-0.5" style={{ color: 'var(--text3)' }}>
              Luyện tập ngắn 5 phút
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { tab: 'quiz' as const, label: 'Trắc nghiệm', sub: 'Chọn nghĩa nhanh', icon: CheckCircle2 },
                { tab: 'spelling' as const, label: 'Chính tả', sub: 'Nghe & gõ lại từ', icon: PenLine },
                { tab: 'game' as const, label: 'Trò chơi từ vựng', sub: '6 game giải trí', icon: Gamepad2 },
                { tab: 'add' as const, label: 'Thêm từ mới', sub: 'Lưu vào sổ từ', icon: Plus },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => setActiveTab(item.tab)}
                    className="rounded-xl border px-3.5 py-3 text-left transition-colors hover:shadow-xs cursor-pointer space-y-1"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                      <span className="text-xs font-semibold truncate">{item.label}</span>
                    </div>
                    <p className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                      {item.sub}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Recent Words Desk Notebook */}
          {recentWords.length > 0 && (
            <section
              className="rounded-2xl border overflow-hidden"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div
                className="px-5 py-3.5 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--border)' }}
              >
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  Sổ từ gần đây
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('wordlist')}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Mở toàn bộ sổ từ →
                </button>
              </div>
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {recentWords.map((w) => (
                  <div
                    key={w.id}
                    className="px-5 py-2.5 flex items-center justify-between gap-3 hover:bg-black/[0.015] transition-colors"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0 flex items-baseline gap-2.5 flex-wrap">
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
                  onClick={openMarketBuilder}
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
                    onClick={openMarketBuilder}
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
