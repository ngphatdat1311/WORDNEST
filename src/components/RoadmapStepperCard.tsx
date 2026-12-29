'use client';

import React, { useMemo, useState } from 'react';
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
  Loader2,
} from 'lucide-react';
import { STUDY_GOAL_TRACKS } from '@/lib/placement-test';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import {
  evaluateTrackMilestoneStatus,
  getRoadmapWeekKnowledgeLink,
  savePendingBuilderPreset,
} from '@/lib/knowledge-links';
import {
  getCurrentWeekNumber,
  getRoadmapForTrack,
  type RoadmapWeekPlan,
} from '@/lib/study-roadmaps';
import { getVocabDeckById, loadVocabDeckWords } from '@/lib/vocab-deck-catalog';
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
  const importCuratedDeck = useWordNestStore((s) => s.importCuratedDeck);
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const examHistory = useWordNestStore((s) => s.examHistory);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const showToast = useWordNestStore((s) => s.showToast);

  const roadmap = getRoadmapForTrack(studyGoalTrack);
  const currentWeekNum = getCurrentWeekNumber(studyGoalTrack, roadmapProgress);
  const completedWeeks = roadmapProgress.completedWeeksByTrack[studyGoalTrack] || [];
  const completedSet = new Set(completedWeeks);

  const milestoneStatus = useMemo(
    () => evaluateTrackMilestoneStatus(studyGoalTrack, examHistory, currentWeekNum),
    [studyGoalTrack, examHistory, currentWeekNum]
  );

  const [expandedWeek, setExpandedWeek] = useState<number>(currentWeekNum);
  const [showAllWeeks, setShowAllWeeks] = useState(!compact);
  const [loadingWeekVocab, setLoadingWeekVocab] = useState<number | null>(null);

  const folderWordCountByName = useMemo(() => {
    const idByName = new Map<string, string>();
    for (const f of folders) {
      idByName.set(f.name.trim().toLowerCase(), f.id);
    }
    const counts = new Map<string, number>();
    for (const [nameKey, fid] of idByName.entries()) {
      let c = 0;
      for (const w of words) {
        if (w.folderIds.includes(fid)) c++;
      }
      counts.set(nameKey, c);
    }
    return counts;
  }, [folders, words]);

  const completionPct = Math.round((completedSet.size / roadmap.totalWeeks) * 100);

  const visibleWeeks = showAllWeeks
    ? roadmap.weeks
    : roadmap.weeks.filter(
        (w) =>
          w.week === currentWeekNum ||
          w.week === currentWeekNum - 1 ||
          w.week === currentWeekNum + 1
      );

  const handleOpenWeekVocab = async (week: RoadmapWeekPlan) => {
    const deckMeta = getVocabDeckById(week.vocabPackId);
    if (deckMeta?.jsonUrl) {
      setLoadingWeekVocab(week.week);
      try {
        const items = await loadVocabDeckWords(deckMeta.id);
        const res = importCuratedDeck(
          { folderName: deckMeta.folderName, category: deckMeta.category },
          items,
          15
        );
        if (res.added > 0) {
          const rest = res.remaining > 0 ? ` (còn ${res.remaining} từ để nạp tiếp)` : ' — đã nạp trọn bộ!';
          showToast(
            `Đã nạp ${res.added} từ Tuần ${week.week} vào "${res.folderName}"${rest}`,
            'success'
          );
        } else {
          showToast(`Bộ từ Tuần ${week.week} đã có đủ trong sổ ôn của bạn!`, 'default');
        }
      } catch {
        showToast('Không tải được bộ từ tuần này, bạn có thể chọn trong Kho bộ từ sẵn.', 'error');
      } finally {
        setLoadingWeekVocab(null);
      }
      setActiveTab('flashcard');
      return;
    }

    const res = importStarterPack(week.vocabPackId);
    if (res.added > 0) {
      showToast(`Đã nạp ${res.added} từ mới cho Tuần ${week.week} vào sổ ôn!`, 'success');
    }
    setActiveTab('flashcard');
  };

  const handleOpenWeekExam = (week: RoadmapWeekPlan) => {
    const link = getRoadmapWeekKnowledgeLink(studyGoalTrack, week.week);
    if (typeof window !== 'undefined') {
      try {
        if (week.examActionMode === 'builder') {
          savePendingBuilderPreset(link.builderPreset);
          window.sessionStorage.setItem('wn_exam_initial_shelf', 'builder');
        } else {
          window.sessionStorage.setItem('wn_exam_initial_shelf', 'library');
          window.sessionStorage.setItem('wn_exam_jump_id', link.milestoneExamId);
        }
      } catch {
        // ignore
      }
    }
    setActiveTab('exam');
  };

  const handleOpenMilestoneExam = () => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('wn_exam_initial_shelf', 'library');
        window.sessionStorage.setItem('wn_exam_jump_id', milestoneStatus.milestoneExamId);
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
          {STUDY_GOAL_TRACKS.filter((t) => SHOW_IELTS_TRACK || t.id !== 'ielts_65' || t.id === studyGoalTrack).map((t) => (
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

      {/* Milestone Standard Exam Readiness Card (Keeps TOEIC Standard Exam independent) */}
      <div
        data-testid="roadmap-milestone-card"
        className="rounded-xl border p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        style={{
          backgroundColor: milestoneStatus.achieved ? 'var(--green-soft)' : 'var(--bg)',
          borderColor: milestoneStatus.achieved ? 'var(--green)' : 'var(--border)',
        }}
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: milestoneStatus.achieved ? 'var(--green)' : 'var(--accent-soft)',
                color: milestoneStatus.achieved ? '#fff' : 'var(--accent-text)',
              }}
            >
              {milestoneStatus.achieved
                ? `Đã vượt mốc ${milestoneStatus.targetScore}+`
                : `Đề mốc mục tiêu · ${milestoneStatus.targetScore}+`}
            </span>
            <span className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
              {milestoneStatus.milestoneExamLabel}
            </span>
          </div>
          <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text2)' }}>
            {milestoneStatus.adviceVi}
          </p>
        </div>
        <button
          type="button"
          data-testid="roadmap-milestone-exam-btn"
          onClick={handleOpenMilestoneExam}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border2)',
            color: 'var(--accent-text)',
          }}
        >
          <span>Thử Đề chuẩn ngay</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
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
                  <p className="text-[11px] font-medium" style={{ color: 'var(--accent-text)' }}>
                    ↳ Kỹ năng áp dụng: {getRoadmapWeekKnowledgeLink(studyGoalTrack, week.week).partHintVi}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(() => {
                      const deckMeta = getVocabDeckById(week.vocabPackId);
                      const haveInFolder = deckMeta
                        ? Math.min(
                            deckMeta.wordCount,
                            folderWordCountByName.get(deckMeta.folderName.trim().toLowerCase()) || 0
                          )
                        : 0;
                      const isVocabLoading = loadingWeekVocab === week.week;
                      return (
                        <button
                          type="button"
                          data-testid={`roadmap-week-${week.week}-vocab-btn`}
                          disabled={isVocabLoading}
                          onClick={() => void handleOpenWeekVocab(week)}
                          className="rounded-xl border p-2.5 text-left cursor-pointer hover:opacity-90 space-y-1 disabled:opacity-65"
                          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div
                              className="flex items-center gap-1.5 text-[11px] font-semibold"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              {isVocabLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <BookOpen className="w-3.5 h-3.5" />
                              )}
                              <span>1. Từ vựng</span>
                            </div>
                            {deckMeta && (
                              <span
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
                                style={{
                                  backgroundColor:
                                    haveInFolder > 0 ? 'var(--green-soft)' : 'var(--accent-soft)',
                                  color: haveInFolder > 0 ? 'var(--green-text)' : 'var(--accent-text)',
                                }}
                              >
                                {haveInFolder > 0
                                  ? `${haveInFolder}/${deckMeta.wordCount}`
                                  : '+15 từ'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] leading-snug" style={{ color: 'var(--text2)' }}>
                            {week.vocabFocusLabel}
                          </p>
                        </button>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={() => handleOpenWeekExam(week)}
                      className="rounded-xl border p-2.5 text-left cursor-pointer hover:opacity-90 space-y-1"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                        <GraduationCap className="w-3.5 h-3.5" />
                        <span>
                          {week.examActionMode === 'builder' ? '2. Bài luyện chặng' : '2. Đề TOEIC chuẩn'}
                        </span>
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
