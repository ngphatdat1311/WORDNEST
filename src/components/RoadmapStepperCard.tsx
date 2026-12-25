'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  GraduationCap,
  Headphones,
} from 'lucide-react';
import { STUDY_GOAL_TRACKS } from '@/lib/placement-test';
import {
  getCurrentWeekNumber,
  getRoadmapForTrack,
  type RoadmapWeekPlan,
} from '@/lib/study-roadmaps';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { StudyGoalTrack } from '@/types/wordnest';

interface RoadmapStepperCardProps {
  compact?: boolean;
}

export function RoadmapStepperCard({ compact = false }: RoadmapStepperCardProps) {
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const setStudyGoalTrack = useWordNestStore((s) => s.setStudyGoalTrack);
  const roadmapProgress = useWordNestStore((s) => s.roadmapProgress);
  const setCurrentRoadmapWeek = useWordNestStore((s) => s.setCurrentRoadmapWeek);
  const completeRoadmapWeek = useWordNestStore((s) => s.completeRoadmapWeek);
  const importStarterPack = useWordNestStore((s) => s.importStarterPack);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const showToast = useWordNestStore((s) => s.showToast);

  const roadmap = getRoadmapForTrack(studyGoalTrack);
  const currentWeekNum = getCurrentWeekNumber(studyGoalTrack, roadmapProgress);
  const completedWeeks = roadmapProgress.completedWeeksByTrack[studyGoalTrack] || [];
  const completedSet = new Set(completedWeeks);

  const [expandedWeek, setExpandedWeek] = useState<number>(currentWeekNum);
  const [showAllWeeks, setShowAllWeeks] = useState(!compact);

  const completionPct = Math.round((completedSet.size / roadmap.totalWeeks) * 100);

  const visibleWeeks = showAllWeeks
    ? roadmap.weeks
    : roadmap.weeks.filter(
        (w) =>
          w.week === currentWeekNum ||
          w.week === currentWeekNum - 1 ||
          w.week === currentWeekNum + 1
      );

  const handleOpenWeekVocab = (week: RoadmapWeekPlan) => {
    const res = importStarterPack(week.vocabPackId);
    if (res.added > 0) {
      showToast(`Đã nạp ${res.added} từ mới cho Tuần ${week.week} vào sổ ôn!`, 'success');
    }
    setActiveTab('flashcard');
  };

  const handleOpenWeekExam = (week: RoadmapWeekPlan) => {
    if (week.examActionMode === 'builder' && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('wn_exam_initial_shelf', 'builder');
      } catch {
        // ignore
      }
    }
    setActiveTab('exam');
  };

  const handleMarkWeekComplete = (weekNum: number) => {
    completeRoadmapWeek(studyGoalTrack, weekNum);
    const nextW = Math.min(roadmap.totalWeeks, weekNum + 1);
    setExpandedWeek(nextW);
    showToast(
      weekNum < roadmap.totalWeeks
        ? `Hoàn thành Tuần ${weekNum}! Đã mở khóa chặng Tuần ${nextW}.`
        : `Chúc mừng bạn đã hoàn tất trọn vẹn lộ trình ${roadmap.title}!`,
      'success'
    );
  };

  return (
    <section
      data-testid="roadmap-stepper-card"
      className="rounded-2xl border p-4 sm:p-5 space-y-4"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      {/* Header + Track Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Flag className="w-3 h-3" />
              Lộ trình bậc thang · {roadmap.targetBadge}
            </span>
            <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text3)' }}>
              {completedSet.size}/{roadmap.totalWeeks} tuần ({completionPct}%)
            </span>
          </div>
          <h2 className="font-serif-display text-lg sm:text-xl font-semibold leading-snug">
            {roadmap.title}
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            {roadmap.subtitle}
          </p>
        </div>

        <select
          aria-label="Chọn lộ trình học"
          data-testid="roadmap-track-select"
          value={studyGoalTrack}
          onChange={(e) => {
            const next = e.target.value as StudyGoalTrack;
            setStudyGoalTrack(next);
            setExpandedWeek(getCurrentWeekNumber(next, roadmapProgress));
          }}
          className="px-3 py-2 rounded-xl border text-xs font-semibold outline-none cursor-pointer shrink-0 self-start"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--border2)',
            color: 'var(--text)',
          }}
        >
          {STUDY_GOAL_TRACKS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.shortTitle} ({t.durationLabel})
            </option>
          ))}
        </select>
      </div>

      {/* Overall Roadmap Progress Bar */}
      <div className="h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${Math.max(4, completionPct)}%`,
            backgroundColor: completionPct >= 100 ? 'var(--green)' : 'var(--accent)',
          }}
        />
      </div>

      {/* Staircase Week List */}
      <div className="space-y-2">
        {visibleWeeks.map((week) => {
          const isDone = completedSet.has(week.week);
          const isCurrent = week.week === currentWeekNum;
          const isOpen = expandedWeek === week.week;

          return (
            <div
              key={week.week}
              data-testid={`roadmap-week-${week.week}`}
              className="rounded-xl border transition-colors overflow-hidden"
              style={{
                backgroundColor: isCurrent ? 'var(--bg)' : 'var(--card)',
                borderColor: isCurrent ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <button
                type="button"
                onClick={() => setExpandedWeek(isOpen ? -1 : week.week)}
                className="w-full px-3.5 py-3 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: isDone
                        ? 'var(--green)'
                        : isCurrent
                          ? 'var(--accent)'
                          : 'var(--bg2)',
                      borderColor: isDone
                        ? 'var(--green)'
                        : isCurrent
                          ? 'var(--accent)'
                          : 'var(--border2)',
                      color: isDone || isCurrent ? '#fff' : 'var(--text3)',
                    }}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" /> : week.week}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-[10.5px] font-semibold uppercase tracking-wider"
                        style={{ color: isCurrent ? 'var(--accent-text)' : 'var(--text3)' }}
                      >
                        Tuần {week.week} · {week.stageLabel}
                      </span>
                      {isCurrent && !isDone && (
                        <span
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          Đang học
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm font-semibold truncate mt-0.5">
                      {week.title}
                    </div>
                  </div>
                </div>

                {isOpen ? (
                  <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                )}
              </button>

              {isOpen && (
                <div
                  className="px-3.5 pb-3.5 pt-2.5 border-t space-y-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {week.focusSummary}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenWeekVocab(week)}
                      className="rounded-xl border p-2.5 text-left cursor-pointer hover:opacity-90 space-y-1"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>1. Từ vựng</span>
                      </div>
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--text2)' }}>
                        {week.vocabFocusLabel}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenWeekExam(week)}
                      className="rounded-xl border p-2.5 text-left cursor-pointer hover:opacity-90 space-y-1"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                        <GraduationCap className="w-3.5 h-3.5" />
                        <span>2. Luyện đề</span>
                      </div>
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--text2)' }}>
                        {week.examFocusLabel}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('dictation')}
                      className="rounded-xl border p-2.5 text-left cursor-pointer hover:opacity-90 space-y-1"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                        <Headphones className="w-3.5 h-3.5" />
                        <span>3. Nghe video</span>
                      </div>
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--text2)' }}>
                        {week.dictationFocusLabel}
                      </p>
                    </button>
                  </div>

                  <div
                    className="rounded-xl px-3 py-2 text-[11.5px] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                  >
                    <span>
                      <strong style={{ color: 'var(--text)' }}>Mục tiêu tuần này:</strong> {week.milestoneVi}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {!isCurrent && (
                        <button
                          type="button"
                          onClick={() => setCurrentRoadmapWeek(studyGoalTrack, week.week)}
                          className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border2)',
                            color: 'var(--text)',
                          }}
                        >
                          Đặt làm tuần hiện tại
                        </button>
                      )}
                      {!isDone && (
                        <button
                          type="button"
                          data-testid={`roadmap-complete-week-${week.week}`}
                          onClick={() => handleMarkWeekComplete(week.week)}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer hover:opacity-92"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Xong Tuần {week.week}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {compact && roadmap.totalWeeks > visibleWeeks.length && (
        <button
          type="button"
          data-testid="roadmap-toggle-all-weeks-btn"
          onClick={() => setShowAllWeeks((v) => !v)}
          className="w-full py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--border)',
            color: 'var(--accent-text)',
          }}
        >
          <span>Xem toàn bộ {roadmap.totalWeeks} tuần của lộ trình</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </section>
  );
}
