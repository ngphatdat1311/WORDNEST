'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  GraduationCap,
  Headphones,
  Lightbulb,
  Loader2,
  Lock,
  RotateCcw,
  ShoppingBasket,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import {
  computeJourneySummary,
  GAME_JOURNEY_STAGES,
  getJourneyStageStatus,
  getNextNodeForStage,
  getRecommendedStartStageId,
  getStageCompletedNodesCount,
  getStageRecord,
  isJourneyStageUnlocked,
  JOURNEY_MINI_CHECK_PASS_COUNT,
  JOURNEY_STAGE_STATUS_LABELS_VI,
  type GameJourneyStage,
} from '@/lib/game-journey';
import { savePendingBuilderPreset } from '@/lib/knowledge-links';
import { STUDY_GOAL_TRACKS } from '@/lib/placement-test';
import { getVocabDeckById, loadVocabDeckWords } from '@/lib/vocab-deck-catalog';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { StudyGoalTrack } from '@/types/wordnest';
import { JourneyBossModal } from './JourneyBossModal';

interface JourneyMapCardProps {
  compact?: boolean;
  embeddedInPage?: boolean;
}

const VISITED_NODES_STORAGE_KEY = 'wn_journey_visited_nodes_v1';

function parseVisitedNodesRaw(raw: string | null): Record<string, true> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, true> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v) out[k] = true;
    }
    return out;
  } catch {
    return {};
  }
}

function readVisitedJourneyNodes(): Record<string, true> {
  if (typeof window === 'undefined') return {};
  let fromLocal: Record<string, true> = {};
  let fromSession: Record<string, true> = {};
  try {
    fromLocal = parseVisitedNodesRaw(window.localStorage.getItem(VISITED_NODES_STORAGE_KEY));
  } catch {
    // ignore storage restrictions
  }
  try {
    fromSession = parseVisitedNodesRaw(window.sessionStorage.getItem(VISITED_NODES_STORAGE_KEY));
  } catch {
    // ignore storage restrictions
  }
  const merged: Record<string, true> = { ...fromSession, ...fromLocal };
  if (Object.keys(fromSession).length > 0 && Object.keys(merged).length > Object.keys(fromLocal).length) {
    try {
      window.localStorage.setItem(VISITED_NODES_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage restrictions
    }
  }
  return merged;
}

function markVisitedJourneyNode(stageId: string, node: 'listening' | 'practice'): Record<string, true> {
  const next = { ...readVisitedJourneyNodes(), [`${stageId}:${node}`]: true as const };
  if (typeof window !== 'undefined') {
    const serialized = JSON.stringify(next);
    try {
      window.localStorage.setItem(VISITED_NODES_STORAGE_KEY, serialized);
    } catch {
      try {
        window.sessionStorage.setItem(VISITED_NODES_STORAGE_KEY, serialized);
      } catch {
        // ignore storage restrictions
      }
    }
  }
  return next;
}

export function JourneyMapCard({ compact = false, embeddedInPage = false }: JourneyMapCardProps) {
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const setStudyGoalTrack = useWordNestStore((s) => s.setStudyGoalTrack);
  const placementProfile = useWordNestStore((s) => s.placementProfile);
  const roadmapProgress = useWordNestStore((s) => s.roadmapProgress);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const setActiveJourneyStage = useWordNestStore((s) => s.setActiveJourneyStage);
  const completeJourneyNode = useWordNestStore((s) => s.completeJourneyNode);
  const importCuratedDeck = useWordNestStore((s) => s.importCuratedDeck);
  const openDictationLesson = useWordNestStore((s) => s.openDictationLesson);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const showToast = useWordNestStore((s) => s.showToast);

  const journey = roadmapProgress.journey;
  const summary = useMemo(
    () => computeJourneySummary(journey, studyGoalTrack, placementProfile),
    [journey, studyGoalTrack, placementProfile]
  );

  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [lockNoticeVi, setLockNoticeVi] = useState<string | null>(null);
  const [lessonExpanded, setLessonExpanded] = useState<boolean>(
    () => !getStageRecord(journey, summary.activeStage.id).lessonDone
  );
  const [loadingVocab, setLoadingVocab] = useState<boolean>(false);
  const [bossStage, setBossStage] = useState<GameJourneyStage | null>(null);
  const [visitedNodes, setVisitedNodes] = useState<Record<string, true>>(() =>
    readVisitedJourneyNodes()
  );
  const [miniCheckAnswersByStage, setMiniCheckAnswersByStage] = useState<
    Record<string, Record<string, number>>
  >({});

  const activeStage = useMemo(() => {
    if (
      selectedStageId &&
      isJourneyStageUnlocked(selectedStageId, journey, studyGoalTrack, placementProfile)
    ) {
      const found = GAME_JOURNEY_STAGES.find((s) => s.id === selectedStageId);
      if (found) return found;
    }
    return summary.activeStage;
  }, [selectedStageId, journey, studyGoalTrack, placementProfile, summary.activeStage]);

  const activeStageStatus = getJourneyStageStatus(
    activeStage.id,
    journey,
    studyGoalTrack,
    placementProfile
  );

  const activeDictProg = dictationProgress[activeStage.dictationLessonId];
  const activeDictCompletedCount = activeDictProg?.completedSegmentIds.length || 0;
  const activeStageRawRecord = getStageRecord(journey, activeStage.id);
  const autoListeningQualified = Boolean(
    activeDictProg && (activeDictProg.completedSegmentIds.length >= 2 || activeDictProg.attempts >= 2)
  );

  // Sync real Dictation completion into Journey store so Node 2 awards real XP & feedback on return
  useEffect(() => {
    if (autoListeningQualified && !activeStageRawRecord.listeningDone) {
      completeJourneyNode(activeStage.id, 'listening');
      showToast(`Hoàn thành Ải 2 (${activeStage.shortName}) +20 XP!`, 'success');
    }
  }, [
    autoListeningQualified,
    activeStageRawRecord.listeningDone,
    activeStage.id,
    activeStage.shortName,
    completeJourneyNode,
    showToast,
  ]);

  const activeRecord = useMemo(() => {
    return {
      ...activeStageRawRecord,
      listeningDone: Boolean(activeStageRawRecord.listeningDone || autoListeningQualified),
    };
  }, [activeStageRawRecord, autoListeningQualified]);

  const hasVisitedListening = Boolean(visitedNodes[`${activeStage.id}:listening`]) || activeDictCompletedCount > 0;
  const hasVisitedPractice = Boolean(visitedNodes[`${activeStage.id}:practice`]);

  const nextNode = getNextNodeForStage(activeRecord);
  const completedNodes = getStageCompletedNodesCount(activeRecord);

  const stageMiniAnswers = miniCheckAnswersByStage[activeStage.id] || {};
  const miniChecks = activeStage.miniChecks;
  const miniAnsweredCount = miniChecks.filter((q) => stageMiniAnswers[q.id] !== undefined).length;
  const miniCorrectCount = miniChecks.filter(
    (q) => stageMiniAnswers[q.id] === q.correctIndex
  ).length;
  const miniCheckPassed = miniCorrectCount >= JOURNEY_MINI_CHECK_PASS_COUNT;

  const handleAnswerMiniCheck = (questionId: string, optionIndex: number) => {
    setMiniCheckAnswersByStage((prev) => {
      const stageMap = prev[activeStage.id] || {};
      if (stageMap[questionId] !== undefined) return prev;
      return {
        ...prev,
        [activeStage.id]: {
          ...stageMap,
          [questionId]: optionIndex,
        },
      };
    });
  };

  const handleResetMiniCheck = () => {
    setMiniCheckAnswersByStage((prev) => ({
      ...prev,
      [activeStage.id]: {},
    }));
  };

  const activeDeckMeta = getVocabDeckById(activeStage.vocabDeckId);
  const haveWordsInDeckFolder = useMemo(() => {
    if (!activeDeckMeta) return 0;
    const folder = folders.find(
      (f) => f.name.trim().toLowerCase() === activeDeckMeta.folderName.trim().toLowerCase()
    );
    if (!folder) return 0;
    return words.filter((w) => w.folderIds.includes(folder.id)).length;
  }, [activeDeckMeta, folders, words]);

  const handleSelectStage = (stage: GameJourneyStage) => {
    const unlocked = isJourneyStageUnlocked(stage.id, journey, studyGoalTrack, placementProfile);
    if (!unlocked) {
      const msg = `Cần vượt Boss Chặng ${stage.order - 1} (≥ 70%) để mở ${stage.shortName}. Nếu bạn đã có nền tảng cao hơn, hãy bấm "Đánh giá trình độ 3p" hoặc chọn mục tiêu tương ứng ở thanh phía trên.`;
      setLockNoticeVi(msg);
      showToast(`Vượt Boss Chặng ${stage.order - 1} để mở ${stage.shortName} nhé!`, 'default');
      return;
    }
    setLockNoticeVi(null);
    setSelectedStageId(stage.id);
    setActiveJourneyStage(stage.id);
    setLessonExpanded(!getStageRecord(journey, stage.id).lessonDone);
  };

  const handleGoalChange = (nextTrack: StudyGoalTrack) => {
    setStudyGoalTrack(nextTrack);
    const nextStartId = getRecommendedStartStageId(nextTrack);
    setSelectedStageId(nextStartId);
    setLockNoticeVi(null);
    setLessonExpanded(!getStageRecord(journey, nextStartId).lessonDone);
  };

  const handleOpenPlacementTest = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('wordnest:open-onboarding', { detail: { startAtTest: true } })
      );
    }
  };

  const handleImportStageVocab = async () => {
    if (!activeDeckMeta || loadingVocab) return;
    setLoadingVocab(true);
    try {
      const items = await loadVocabDeckWords(activeDeckMeta.id);
      const res = importCuratedDeck(
        { folderName: activeDeckMeta.folderName, category: activeDeckMeta.category },
        items,
        15
      );
      if (res.added > 0) {
        if (!res.blockedByPlanLimit) {
          showToast(
            `Đã nạp ${res.added} từ ${activeStage.shortName} vào "${res.folderName}"!`,
            'success'
          );
        }
      } else if (!res.blockedByPlanLimit) {
        showToast(`Bộ từ ${activeStage.shortName} đã có sẵn trong sổ ôn của bạn!`, 'default');
      }
    } catch {
      showToast('Không tải được bộ từ lúc này, bạn thử lại sau nhé!', 'error');
    } finally {
      setLoadingVocab(false);
    }
  };

  const handleOpenStageDictation = () => {
    setVisitedNodes(markVisitedJourneyNode(activeStage.id, 'listening'));
    openDictationLesson(activeStage.dictationLessonId);
  };

  const handleOpenStagePractice = () => {
    setVisitedNodes(markVisitedJourneyNode(activeStage.id, 'practice'));
    savePendingBuilderPreset({
      ...activeStage.practicePreset,
      journeyStageId: activeStage.id,
    });
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('wn_exam_initial_shelf', 'builder');
      } catch {
        // ignore
      }
    }
    setActiveTab('exam');
  };

  const handleOpenStandardExam = (examId: string) => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('wn_exam_initial_shelf', 'library');
        window.sessionStorage.setItem('wn_exam_jump_id', examId);
      } catch {
        // ignore
      }
    }
    setActiveTab('exam');
  };

  return (
    <section
      data-testid="journey-map-card"
      className="rounded-2xl border overflow-hidden"
      style={{
        backgroundColor: 'var(--card)',
        borderColor: 'var(--border)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      {/* Top Journey HUD (compact single bar when embedded inside JourneyView to avoid repeating page header) */}
      <div
        className="px-4 py-3 sm:px-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        style={{ backgroundColor: 'var(--zone-tint)', borderColor: 'var(--zone-border)' }}
      >
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Compass className="w-3.5 h-3.5" />
              {embeddedInPage
                ? `Hạng: ${summary.rankTitleVi}`
                : `Hành trình 6 Chặng · ${summary.rankTitleVi}`}
            </span>
            <span className="text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
              {summary.entryOrder > 1
                ? `Xuất phát Chặng ${summary.entryOrder} · Đã vượt ${summary.clearedCount}/${summary.totalStages} chặng`
                : 'Dẫn tới 4 mức Đề TOEIC chuẩn (450–990)'}
            </span>
          </div>
          {!compact && !embeddedInPage && (
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold leading-snug">
              Học từng chặng, vượt Boss 10 câu rồi chinh phục Đề chuẩn
            </h2>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
          <span
            data-testid="journey-hud-cleared"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-semibold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Trophy className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
            Đã qua {summary.clearedCount}/{summary.totalStages}
          </span>
          <span
            data-testid="journey-hud-stars"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-semibold tabular-nums"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--amber-text)' }}
          >
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
            {summary.totalStars}/{summary.maxStars}
          </span>
          <span
            data-testid="journey-hud-xp"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-bold tabular-nums"
            style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border2)', color: 'var(--accent-text)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {summary.xp} XP
          </span>
        </div>
      </div>

      <div className="p-3.5 sm:p-5 space-y-3.5">
        {/* Entry & Placement Bar: Lets advanced learners jump cleanly without faking earlier stages */}
        <div
          data-testid="journey-entry-bar"
          className="rounded-xl border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div className="min-w-0 space-y-0.5">
            <div className="font-semibold" style={{ color: 'var(--text)' }}>
              Xuất phát từ Chặng {summary.entryOrder} · Vượt Boss (≥ 70%) để mở chặng tiếp theo
            </div>
            <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
              {summary.entryOrder > 1
                ? 'Các chặng trước giữ nguyên "Chưa học" để bạn tự chọn ôn lại bất cứ lúc nào.'
                : 'Đã có nền tảng 600–900+? Làm test đầu vào 3 phút hoặc chọn mục tiêu để nhảy tới đúng chặng.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {!embeddedInPage && (
              <select
                aria-label="Chọn mục tiêu điểm xuất phát hành trình"
                data-testid="journey-goal-select"
                value={studyGoalTrack}
                onChange={(e) => handleGoalChange(e.target.value as StudyGoalTrack)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border2)',
                  color: 'var(--text)',
                }}
              >
                {STUDY_GOAL_TRACKS.filter(
                  (t) => SHOW_IELTS_TRACK || t.id !== 'ielts_65' || t.id === studyGoalTrack
                ).map((t) => (
                  <option key={t.id} value={t.id}>
                    Mục tiêu: {t.shortTitle}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              data-testid="btn-journey-placement-test"
              onClick={handleOpenPlacementTest}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--zone-border)',
                color: 'var(--accent-text)',
              }}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Test đầu vào 3 phút</span>
            </button>
          </div>
        </div>

        {/* Inline Lock Notice (when learner taps a locked stage) */}
        {lockNoticeVi && (
          <div
            role="status"
            aria-live="polite"
            data-testid="journey-lock-notice"
            className="rounded-xl border px-3.5 py-2.5 flex items-start justify-between gap-2.5 text-xs"
            style={{
              backgroundColor: 'var(--amber-soft)',
              borderColor: 'var(--amber-border)',
              color: 'var(--text)',
            }}
          >
            <div className="flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--amber-text)' }} />
              <span className="leading-relaxed">{lockNoticeVi}</span>
            </div>
            <button
              type="button"
              onClick={() => setLockNoticeVi(null)}
              className="text-[11px] font-semibold underline shrink-0 cursor-pointer"
              style={{ color: 'var(--text2)' }}
            >
              Đóng
            </button>
          </div>
        )}

        {/* Visual 6-Stage Expedition Progression Trail */}
        <div className="relative">
          {/* Connecting progress track behind milestone cards on desktop */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute left-8 right-8 top-6 h-1 rounded-full overflow-hidden pointer-events-none"
            style={{ backgroundColor: 'var(--bg3)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.round((summary.clearedCount / Math.max(1, summary.totalStages - 1)) * 100))}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>

          <div
            data-testid="journey-stage-map"
            className="relative grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
          >
            {GAME_JOURNEY_STAGES.map((stage) => {
              const rec = getStageRecord(journey, stage.id);
              const status = getJourneyStageStatus(stage.id, journey, studyGoalTrack, placementProfile);
              const isSelected = stage.id === activeStage.id;
              const isCleared = status === 'cleared';
              const isLocked = status === 'locked';
              const isSkipped = status === 'skipped_entry';
              const stars = rec.bossStars || 0;
              const statusBadgeLabel = isCleared
                ? JOURNEY_STAGE_STATUS_LABELS_VI.cleared
                : isLocked
                  ? JOURNEY_STAGE_STATUS_LABELS_VI.locked
                  : isSelected
                    ? 'Đang học'
                    : isSkipped
                      ? JOURNEY_STAGE_STATUS_LABELS_VI.skipped_entry
                      : JOURNEY_STAGE_STATUS_LABELS_VI.unlocked;
              return (
                <button
                  key={stage.id}
                  type="button"
                  data-testid={`journey-stage-node-${stage.order}`}
                  data-stage-status={status}
                  aria-current={isSelected ? 'step' : undefined}
                  aria-label={
                    isLocked
                      ? `${stage.shortName}: ${stage.title} (${JOURNEY_STAGE_STATUS_LABELS_VI.locked} — vượt Boss Chặng ${stage.order - 1} để mở)`
                      : `${stage.shortName}: ${stage.title} (${statusBadgeLabel})`
                  }
                  onClick={() => handleSelectStage(stage)}
                  className={`relative min-h-[96px] rounded-2xl border p-2.5 text-left flex flex-col justify-between gap-2 transition-all cursor-pointer ${
                    isLocked
                      ? 'border-dashed opacity-70 hover:opacity-85'
                      : isSelected
                        ? 'shadow-sm -translate-y-0.5'
                        : 'hover:shadow-xs'
                  }`}
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--zone-tint)'
                      : isCleared
                        ? 'var(--green-soft)'
                        : isLocked
                          ? 'var(--locked-bg)'
                          : 'var(--card)',
                    borderColor: isSelected
                      ? 'var(--accent)'
                      : isCleared
                        ? 'var(--green-border)'
                        : isLocked
                          ? 'var(--locked-border)'
                          : 'var(--border)',
                    boxShadow: isSelected
                      ? '0 0 0 1px var(--accent), var(--shadow-sm)'
                      : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 shadow-2xs"
                      style={{
                        backgroundColor: isCleared
                          ? 'var(--green)'
                          : isSelected
                            ? 'var(--accent)'
                            : isLocked
                              ? 'var(--bg2)'
                              : 'var(--accent-soft)',
                        color:
                          isCleared || isSelected
                            ? '#fff'
                            : isLocked
                              ? 'var(--locked-text)'
                              : 'var(--accent-text)',
                        border: isCleared || isSelected ? 'none' : '1px solid var(--border2)',
                      }}
                    >
                      {isCleared ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : isLocked ? (
                        <Lock className="w-3 h-3" />
                      ) : (
                        stage.order
                      )}
                    </span>
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums border"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        color: isSelected ? 'var(--accent-text)' : 'var(--text2)',
                      }}
                    >
                      {stage.targetExamLevel}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold truncate" style={{ color: 'var(--text)' }}>
                      {stage.shortName}
                    </div>
                    <div className="text-[10.5px] line-clamp-1" style={{ color: 'var(--text2)' }}>
                      {stage.title}
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 pt-0.5">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className="w-3 h-3"
                        style={{
                          color: n <= stars ? 'var(--amber)' : 'var(--border2)',
                          fill: n <= stars ? 'var(--gold)' : 'transparent',
                        }}
                      />
                    ))}
                    <span
                      className="ml-auto text-[10px] font-semibold"
                      style={{
                        color: isSelected
                          ? 'var(--accent-text)'
                          : isCleared
                            ? 'var(--green-text)'
                            : 'var(--text3)',
                      }}
                    >
                      {statusBadgeLabel}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Stage Detail Panel (4 Clear Sequential Nodes) */}
        <div
          data-testid="journey-active-stage-panel"
          className="rounded-2xl border p-4 space-y-3.5"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
                >
                  {activeStage.shortName} / 6
                </span>
                <span className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                  {activeStage.targetExamRoleVi}
                </span>
                {activeStageStatus === 'skipped_entry' && (
                  <span
                    data-testid="journey-skipped-stage-badge"
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full border"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)', color: 'var(--text2)' }}
                  >
                    Chặng trước điểm xuất phát · Chưa học
                  </span>
                )}
              </div>
              <h3 className="font-serif-display text-base sm:text-lg font-bold leading-snug">
                {activeStage.title}
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                {activeStage.goalSummaryVi}
              </p>
            </div>
            <span
              className="text-xs font-semibold tabular-nums px-2.5 py-1 rounded-xl border shrink-0 self-start"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: completedNodes === 4 ? 'var(--green-text)' : 'var(--text2)',
              }}
            >
              {completedNodes}/4 ải chặng
            </span>
          </div>

          {/* 4 Nodes Step-Rail (reduces nested heavy boxes) */}
          <div
            className="space-y-2.5 pl-3 border-l-2"
            style={{ borderColor: 'var(--zone-border)' }}
          >
            {/* NODE 1: Micro-lesson + Vocab Pack */}
            <div
              data-testid="journey-node-lesson"
              className="rounded-xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: nextNode === 'lesson' ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: activeRecord.lessonDone ? 'var(--green)' : 'var(--accent-soft)',
                      color: activeRecord.lessonDone ? '#fff' : 'var(--accent-text)',
                    }}
                  >
                    {activeRecord.lessonDone ? <Check className="w-4 h-4" /> : <Lightbulb className="w-4 h-4" />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text)' }}>
                      Ải 1 · Bài học ngắn &amp; Từ vựng cốt lõi
                    </div>
                    <p className="text-[11px] truncate" style={{ color: 'var(--text2)' }}>
                      2 công thức hay bẫy + Bộ từ {activeStage.vocabDeckLabel}
                      {activeDeckMeta ? ` (đã có ${Math.min(haveWordsInDeckFolder, activeDeckMeta.wordCount)}/${activeDeckMeta.wordCount} từ)` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="btn-toggle-stage-lesson"
                  aria-expanded={lessonExpanded}
                  onClick={() => setLessonExpanded((v) => !v)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: !lessonExpanded && nextNode === 'lesson' ? 'var(--accent)' : 'var(--bg)',
                    borderColor: !lessonExpanded && nextNode === 'lesson' ? 'var(--accent)' : 'var(--border2)',
                    color: !lessonExpanded && nextNode === 'lesson' ? '#fff' : 'var(--text2)',
                  }}
                >
                  {lessonExpanded ? 'Thu gọn' : activeRecord.lessonDone ? 'Xem lại' : 'Học ngay'}
                </button>
              </div>

              {lessonExpanded && (
                <div
                  data-testid="journey-micro-lesson-body"
                  className="px-3 pb-3 pt-2 border-t space-y-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeStage.lessonPoints.map((pt) => (
                      <div
                        key={pt.title}
                        className="rounded-xl border p-3 space-y-1.5 text-xs"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="font-bold" style={{ color: 'var(--text)' }}>
                          {pt.title}
                        </div>
                        <div
                          className="font-mono text-[11px] px-2 py-1 rounded-md"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                        >
                          {pt.formula}
                        </div>
                        <div className="space-y-1 text-[11px] leading-relaxed">
                          <div className="flex items-start gap-1.5" style={{ color: 'var(--green-text)' }}>
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>
                              <strong>Đúng:</strong> {pt.exampleCorrectEn}
                            </span>
                          </div>
                          <div className="flex items-start gap-1.5" style={{ color: 'var(--red-text)' }}>
                            <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span className="line-through opacity-90">{pt.exampleWrongEn}</span>
                          </div>
                          <p style={{ color: 'var(--text2)' }}>
                            <strong>Vì sao:</strong> {pt.whyVi}
                          </p>
                          <p style={{ color: 'var(--text2)' }}>
                            <strong>Tránh bẫy:</strong> {pt.trapVi}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Mini 3-question comprehension check before marking Node 1 done */}
                  <div
                    data-testid="journey-mini-check"
                    className="rounded-xl border p-3 space-y-2.5"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                        Kiểm tra hiểu bài nhanh ({miniChecks.length} câu)
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          data-testid="journey-mini-check-score"
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums"
                          style={{
                            backgroundColor: miniCheckPassed ? 'var(--green-soft)' : 'var(--accent-soft)',
                            color: miniCheckPassed ? 'var(--green-text)' : 'var(--accent-text)',
                          }}
                        >
                          Đúng {miniCorrectCount}/{miniChecks.length} · Cần ≥ {JOURNEY_MINI_CHECK_PASS_COUNT}/{miniChecks.length}
                        </span>
                        {miniAnsweredCount === miniChecks.length && !miniCheckPassed && (
                          <button
                            type="button"
                            data-testid="btn-journey-mini-check-retry"
                            onClick={handleResetMiniCheck}
                            className="min-h-[28px] px-2 py-0.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                            style={{
                              backgroundColor: 'var(--card)',
                              borderColor: 'var(--border2)',
                              color: 'var(--text)',
                            }}
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Làm lại 3 câu</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      {miniChecks.map((q, qIdx) => {
                        const chosen = stageMiniAnswers[q.id];
                        const isAnswered = chosen !== undefined;
                        const isRight = chosen === q.correctIndex;
                        return (
                          <div
                            key={q.id}
                            data-testid={`journey-mini-check-q-${qIdx}`}
                            className="rounded-lg border p-2.5 space-y-1.5 text-xs"
                            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          >
                            <div className="font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                              Câu {qIdx + 1}: {q.prompt}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                              {q.options.map((opt, optIdx) => {
                                const isChosenOpt = chosen === optIdx;
                                const isCorrectOpt = optIdx === q.correctIndex;
                                let bg = 'var(--bg)';
                                let bd = 'var(--border)';
                                let col = 'var(--text)';
                                if (isAnswered && isCorrectOpt) {
                                  bg = 'var(--green-soft)';
                                  bd = 'var(--green)';
                                  col = 'var(--green-text)';
                                } else if (isAnswered && isChosenOpt && !isCorrectOpt) {
                                  bg = 'var(--red-soft)';
                                  bd = 'var(--red)';
                                  col = 'var(--red-text)';
                                }
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    data-testid={`journey-mini-check-q-${qIdx}-opt-${optIdx}`}
                                    disabled={isAnswered}
                                    onClick={() => handleAnswerMiniCheck(q.id, optIdx)}
                                    className="min-h-[34px] px-2.5 py-1 rounded-lg border text-left text-[11.5px] font-medium transition-colors cursor-pointer disabled:cursor-default"
                                    style={{ backgroundColor: bg, borderColor: bd, color: col }}
                                  >
                                    <span className="font-bold mr-1">
                                      {String.fromCharCode(65 + optIdx)}.
                                    </span>
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {isAnswered && (
                              <p
                                className="text-[11px] leading-relaxed pt-0.5"
                                style={{ color: isRight ? 'var(--green-text)' : 'var(--text2)' }}
                              >
                                {isRight ? 'Chính xác! ' : 'Chưa đúng: '}
                                {q.explanationVi}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      data-testid="btn-stage-import-vocab"
                      disabled={loadingVocab}
                      onClick={() => void handleImportStageVocab()}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-60"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--border2)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {loadingVocab ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <BookOpen className="w-3.5 h-3.5" />
                      )}
                      <span>Nạp +15 từ vào sổ ôn</span>
                    </button>
                    {!activeRecord.lessonDone && (
                      <button
                        type="button"
                        data-testid="btn-stage-complete-lesson"
                        disabled={!miniCheckPassed}
                        onClick={() => {
                          if (!miniCheckPassed) return;
                          completeJourneyNode(activeStage.id, 'lesson');
                          setLessonExpanded(false);
                          showToast(`Hoàn thành Ải 1 (${activeStage.shortName}) +20 XP!`, 'success');
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: miniCheckPassed ? 'var(--accent)' : 'var(--locked-bg)',
                          borderColor: miniCheckPassed ? 'var(--accent)' : 'var(--locked-border)',
                          color: miniCheckPassed ? '#FFFFFF' : 'var(--locked-text)',
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {miniCheckPassed
                            ? 'Hoàn thành Ải 1 (+20 XP)'
                            : `Trả lời đúng ≥ ${JOURNEY_MINI_CHECK_PASS_COUNT}/3 câu để hoàn thành`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* NODE 2: Pure-Audio TOEIC Dictation */}
            <div
              data-testid="journey-node-listening"
              className="rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: nextNode === 'listening' ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: activeRecord.listeningDone ? 'var(--green)' : 'var(--bg2)',
                    color: activeRecord.listeningDone ? '#fff' : 'var(--teal-text)',
                  }}
                >
                  {activeRecord.listeningDone ? <Check className="w-4 h-4" /> : <Headphones className="w-4 h-4" />}
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    Ải 2 · Nghe phản xạ công sở (~25 giây)
                  </div>
                  <p className="text-[11px] truncate" style={{ color: 'var(--text2)' }}>
                    {activeStage.dictationLessonLabel}
                    {activeDictCompletedCount > 0 ? ` · Đã chép ${activeDictCompletedCount}/5 câu` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {!activeRecord.listeningDone && hasVisitedListening && (
                  <button
                    type="button"
                    data-testid="btn-stage-confirm-listening"
                    onClick={() => {
                      completeJourneyNode(activeStage.id, 'listening');
                      showToast(`Hoàn thành Ải 2 (${activeStage.shortName}) +20 XP!`, 'success');
                    }}
                    className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--green-soft)',
                      borderColor: 'var(--green)',
                      color: 'var(--green-text)',
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Đã nghe xong (+20 XP)</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="btn-stage-open-listening"
                  onClick={handleOpenStageDictation}
                  className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: nextNode === 'listening' ? 'var(--accent)' : 'var(--bg)',
                    borderColor: nextNode === 'listening' ? 'var(--accent)' : 'var(--border2)',
                    color: nextNode === 'listening' ? '#fff' : 'var(--text)',
                  }}
                >
                  <span>{activeRecord.listeningDone ? 'Nghe lại' : hasVisitedListening ? 'Nghe tiếp' : 'Nghe ngay'}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* NODE 3: Contextual 10-question Practice */}
            <div
              data-testid="journey-node-practice"
              className="rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: nextNode === 'practice' ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: activeRecord.practiceDone ? 'var(--green)' : 'var(--bg2)',
                    color: activeRecord.practiceDone ? '#fff' : 'var(--wood)',
                  }}
                >
                  {activeRecord.practiceDone ? <Check className="w-4 h-4" /> : <ShoppingBasket className="w-4 h-4" />}
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    Ải 3 · Luyện thực hành 10 câu cùng dạng
                  </div>
                  <p className="text-[11px] truncate" style={{ color: 'var(--text2)' }}>
                    {activeStage.practicePreset.reasonLabelVi}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {!activeRecord.practiceDone && hasVisitedPractice && (
                  <button
                    type="button"
                    data-testid="btn-stage-confirm-practice"
                    onClick={() => {
                      completeJourneyNode(activeStage.id, 'practice');
                      showToast(`Hoàn thành Ải 3 (${activeStage.shortName}) +30 XP!`, 'success');
                    }}
                    className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--green-soft)',
                      borderColor: 'var(--green)',
                      color: 'var(--green-text)',
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Đã luyện xong (+30 XP)</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="btn-stage-open-practice"
                  onClick={handleOpenStagePractice}
                  className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: nextNode === 'practice' ? 'var(--accent)' : 'var(--bg)',
                    borderColor: nextNode === 'practice' ? 'var(--accent)' : 'var(--border2)',
                    color: nextNode === 'practice' ? '#fff' : 'var(--text)',
                  }}
                >
                  <span>{activeRecord.practiceDone ? 'Luyện thêm' : 'Luyện 10 câu'}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* NODE 4: End-of-Stage Boss Challenge */}
            <div
              data-testid="journey-node-boss"
              className="rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              style={{
                backgroundColor: activeRecord.bossCleared ? 'var(--green-soft)' : 'var(--card)',
                borderColor: activeRecord.bossCleared
                  ? 'var(--green)'
                  : nextNode === 'boss'
                    ? 'var(--accent)'
                    : 'var(--border2)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: activeRecord.bossCleared ? 'var(--green)' : 'var(--accent)',
                    color: '#fff',
                  }}
                >
                  {activeRecord.bossCleared ? <Trophy className="w-4 h-4" /> : <Swords className="w-4 h-4" />}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text)' }}>
                      Ải 4 · {activeStage.boss.bossNameVi}
                    </span>
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full border"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
                    >
                      Ải game · Khác Đề chuẩn
                    </span>
                  </div>
                  <p className="text-[11px]" style={{ color: 'var(--text2)' }}>
                    {activeRecord.bossCleared
                      ? `Đã vượt (${activeRecord.bossBestPct || 70}% · ${activeRecord.bossStars || 1}★) · Có thể đấu lại để săn 3 sao`
                      : `${activeStage.boss.bossTitleVi} · Đạt ≥ ${activeStage.boss.passPercent}% để vượt chặng (+${activeStage.xpReward} XP)`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="btn-open-stage-boss"
                onClick={() => {
                  if (!isJourneyStageUnlocked(activeStage.id, journey, studyGoalTrack, placementProfile)) {
                    showToast(`Cần vượt Boss Chặng ${activeStage.order - 1} trước nhé!`, 'default');
                    return;
                  }
                  setBossStage(activeStage);
                }}
                className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-92"
                style={{ backgroundColor: activeRecord.bossCleared ? 'var(--green)' : 'var(--accent)' }}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>{activeRecord.bossCleared ? 'Đấu lại săn 3★' : `Đấu Boss ${activeStage.shortName}`}</span>
              </button>
            </div>
          </div>

          {/* Standard TOEIC Exam Independent Milestone Bridge (hidden when JourneyView already shows top-level CTA) */}
          {!embeddedInPage && (
            <div
              data-testid="journey-standard-exam-bridge"
              className="rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className="text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--bg2)', color: 'var(--text)' }}
                  >
                    Đề TOEIC chuẩn · Mức {activeStage.targetExamLevel}
                  </span>
                  <span className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                    {activeStage.standardExamLabel}
                  </span>
                </div>
                <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Đề chuẩn giữ nguyên cấu trúc &amp; độ khó thi thật (độc lập với Ải Boss) để bạn tự kiểm tra năng lực bất cứ lúc nào.
                </p>
              </div>
              <button
                type="button"
                data-testid="btn-stage-open-standard-exam"
                onClick={() => handleOpenStandardExam(activeStage.standardExamId)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border2)',
                  color: 'var(--accent-text)',
                }}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Làm Đề chuẩn ngay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Boss Challenge Modal */}
      {bossStage && (
        <JourneyBossModal
          stage={bossStage}
          onClose={() => {
            setBossStage(null);
            setSelectedStageId(null);
          }}
          onReviewStageLesson={() => setLessonExpanded(true)}
          onOpenStandardExam={(examId) => handleOpenStandardExam(examId)}
        />
      )}
    </section>
  );
}
