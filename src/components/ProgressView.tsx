'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  GraduationCap,
  Headphones,
  Loader2,
  RotateCcw,
  Settings2,
  Share2,
  Target,
  TrendingUp,
  Trophy,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  ShareableResultCardModal,
  type ShareableCertificateData,
} from '@/components/ShareableResultCardModal';
import { Button, PageHeader } from '@/components/ui';
import { RoadmapStepperCard } from '@/components/RoadmapStepperCard';
import { STUDY_GOAL_TRACK_MAP } from '@/lib/placement-test';
import { getPlanEntitlements } from '@/lib/plan-entitlements';
import { addDaysToDateKey, getEffectiveStreakCount, localDateKey } from '@/lib/srs';
import { speakEnglish } from '@/lib/speech';
import {
  buildFsrs7DayForecast,
  buildToeicAnalyticsReport,
  type ToeicPartStat,
} from '@/lib/toeic-analytics';
import { WORD_TYPE_VI as POS_LABELS } from '@/lib/ui-labels-vi';
import { useWordNestStore } from '@/store/useWordNestStore';
import { WordType } from '@/types/wordnest';
import { PersonalGeminiKeyWizard } from './PersonalGeminiKeyWizard';

export function ProgressView() {
  const words = useWordNestStore((s) => s.words);
  const streak = useWordNestStore((s) => s.streak);
  const dailyGoal = useWordNestStore((s) => s.dailyGoal);
  const setDailyGoal = useWordNestStore((s) => s.setDailyGoal);
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const placementProfile = useWordNestStore((s) => s.placementProfile);
  const quizStats = useWordNestStore((s) => s.quizStats);
  const examHistory = useWordNestStore((s) => s.examHistory);
  const examMistakes = useWordNestStore((s) => s.examMistakes);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const activePlanTier = useWordNestStore((s) => s.activePlanTier);
  const canUsePersonalGeminiKey = getPlanEntitlements(activePlanTier).canUsePersonalGeminiKey;
  const bulkUpdateWords = useWordNestStore((s) => s.bulkUpdateWords);
  const resetLearningProgress = useWordNestStore((s) => s.resetLearningProgress);
  const showToast = useWordNestStore((s) => s.showToast);

  const [confirmReset, setConfirmReset] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showVocabBreakdown, setShowVocabBreakdown] = useState(false);
  const [showStudySettings, setShowStudySettings] = useState(false);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
  const [activeTrendIdx, setActiveTrendIdx] = useState<number | null>(null);
  const [selectedHeatmapDay, setSelectedHeatmapDay] = useState<{
    key: string;
    count: number;
    frozen: boolean;
  } | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const batchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      batchAbortRef.current?.abort();
    };
  }, []);

  const masteredCount = useMemo(() => words.filter((w) => w.mastery >= 3).length, [words]);
  const resolvedMistakeCount = useMemo(
    () => examMistakes.filter((m) => Boolean(m.resolvedAt)).length,
    [examMistakes]
  );
  const missingPhoneticWords = useMemo(
    () => words.filter((w) => !w.phonetic || !w.phonetic.trim()),
    [words]
  );

  const totalDictationSentences = useMemo(
    () =>
      Object.values(dictationProgress).reduce(
        (sum, p) => sum + p.completedSegmentIds.length,
        0
      ),
    [dictationProgress]
  );

  const difficultWords = useMemo(
    () =>
      words
        .filter((w) => !w.suspended && (w.seen || 0) >= 2 && w.mastery < 2)
        .sort((a, b) => (b.seen - b.known) - (a.seen - a.known))
        .slice(0, 6),
    [words]
  );

  const levelStats = useMemo(() => {
    const counts = { easy: 0, medium: 0, hard: 0 };
    words.forEach((w) => {
      counts[w.level] = (counts[w.level] || 0) + 1;
    });
    return counts;
  }, [words]);

  const posStats = useMemo(() => {
    const counts: Record<WordType, number> = {
      noun: 0,
      verb: 0,
      adj: 0,
      adv: 0,
      phrase: 0,
      other: 0,
    };
    words.forEach((w) => {
      counts[w.type] = (counts[w.type] || 0) + 1;
    });
    return counts;
  }, [words]);

  const todayKey = localDateKey();
  const todayCount = streak.history[todayKey] || 0;
  const goalPct = Math.min(100, Math.round((todayCount / Math.max(1, dailyGoal)) * 100));

  const effectiveStreakCount = useMemo(
    () => getEffectiveStreakCount(streak, todayKey),
    [streak, todayKey]
  );

  const toeicAnalytics = useMemo(
    () =>
      buildToeicAnalyticsReport({
        examHistory,
        examMistakes,
        studyGoalTrack,
        placementProfile,
      }),
    [examHistory, examMistakes, studyGoalTrack, placementProfile]
  );

  const fsrsForecast = useMemo(() => buildFsrs7DayForecast(words), [words]);

  const shareCertificateData = useMemo<ShareableCertificateData>(() => {
    const scoreBig =
      toeicAnalytics.predictedTotal > 0 ? `~${toeicAnalytics.predictedTotal}` : 'Đang khởi động';
    return {
      badgeText: `Lộ trình ${STUDY_GOAL_TRACK_MAP[studyGoalTrack]?.shortTitle || 'TOEIC'}`,
      headline: toeicAnalytics.hasExamData
        ? 'ĐIỂM TOEIC ƯỚC TÍNH HIỆN TẠI'
        : 'HÀNH TRÌNH CHINH PHỤC TOEIC',
      scoreBig,
      scoreUnit:
        toeicAnalytics.predictedTotal > 0
          ? `/ 990 · Nghe ~${toeicAnalytics.predictedListening} · Đọc ~${toeicAnalytics.predictedReading}`
          : `Mục tiêu: ${toeicAnalytics.targetScore}+ TOEIC`,
      subtitle:
        toeicAnalytics.gapToTarget === 0 && toeicAnalytics.predictedTotal > 0
          ? `Đã chạm vững mục tiêu ${toeicAnalytics.targetScore}+ TOEIC!`
          : `Đạt ${toeicAnalytics.readinessPct}% tiến độ hướng tới mốc ${toeicAnalytics.targetScore}+ TOEIC`,
      metrics: [
        { label: 'Đề đã luyện', value: String(examHistory.length) },
        { label: 'Từ nhớ vững', value: String(masteredCount) },
        { label: 'Chuỗi ngày học', value: `${effectiveStreakCount} ngày` },
      ],
      defaultLearnerName: 'Học viên WordNest',
    };
  }, [
    toeicAnalytics,
    studyGoalTrack,
    examHistory.length,
    masteredCount,
    effectiveStreakCount,
  ]);

  const handlePracticePart = (part: ToeicPartStat) => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('wn_exam_initial_shelf', 'library');
        window.sessionStorage.setItem('wn_exam_target_part', String(part.meta.partNum));
        window.sessionStorage.setItem('wn_exam_target_section', part.meta.section);
      } catch {
        // ignore
      }
    }
    setActiveTab('exam');
    showToast(
      `Đang mở thẳng ${part.meta.shortLabel} (${part.meta.labelVi}) để bạn luyện tập ngay!`,
      'success'
    );
  };

  const heatmapDays = useMemo(() => {
    const frozenSet = new Set(streak.frozenDates || []);
    const now = new Date();
    const todayDow = (now.getDay() + 6) % 7;
    const totalDays = 19 * 7 + (todayDow + 1);
    const days: Array<{ key: string; count: number; frozen: boolean }> = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      const k = addDaysToDateKey(todayKey, -i);
      days.push({ key: k, count: streak.history[k] || 0, frozen: frozenSet.has(k) });
    }
    return days;
  }, [streak.history, streak.frozenDates, todayKey]);

  const handleBatchAutoPhonetic = async () => {
    if (!missingPhoneticWords.length || batchProgress) return;
    batchAbortRef.current?.abort();
    const controller = new AbortController();
    batchAbortRef.current = controller;

    const targets = missingPhoneticWords.slice(0, 25);
    setBatchProgress({ done: 0, total: targets.length });
    const collectedPatches: Array<{ id: string; patch: { phonetic: string; type: WordType } }> = [];

    try {
      for (let i = 0; i < targets.length; i++) {
        if (controller.signal.aborted) break;
        const w = targets[i];
        try {
          const res = await fetch(`/api/lookup?word=${encodeURIComponent(w.word)}`, {
            signal: controller.signal,
          });
          if (res.ok) {
            const data = await res.json();
            if (!controller.signal.aborted && data.phonetic) {
              collectedPatches.push({
                id: w.id,
                patch: {
                  phonetic: data.phonetic,
                  type: w.type === 'other' && data.type ? data.type : w.type,
                },
              });
            }
          }
        } catch (err) {
          if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
            break;
          }
        }
        if (!controller.signal.aborted) {
          setBatchProgress({ done: i + 1, total: targets.length });
        }
      }
      if (collectedPatches.length > 0) {
        bulkUpdateWords(collectedPatches);
      }
    } finally {
      const filled = collectedPatches.length;
      if (batchAbortRef.current === controller) {
        batchAbortRef.current = null;
      }
      setBatchProgress(null);
      if (!controller.signal.aborted) {
        showToast(`Đã tự động bổ sung phiên âm cho ${filled}/${targets.length} từ!`, 'success');
      }
    }
  };

  return (
    <div className="space-y-5" data-testid="progress-clean-view">
      <PageHeader
        bottomBorder
        title="Kết quả học"
        subtitle="Toàn bộ tiến độ, dự báo điểm TOEIC và lịch sử luyện tập của bạn."
        actions={
          <Button
            variant="soft"
            size="md"
            data-testid="btn-open-share-card"
            onClick={() => setShowShareModal(true)}
            leftIcon={<Share2 className="w-3.5 h-3.5" />}
          >
            Tạo thẻ thành tích
          </Button>
        }
      />

      {/* 4 Clean Summary KPI Cards — Unified Oxford Forest & Neutral Hierarchy */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-warm-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span className="font-medium">Sổ từ vựng</span>
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <BookOpen className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="font-serif-display text-2xl font-semibold tabular-nums">{words.length}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            {masteredCount} từ đã nhớ vững
          </div>
        </div>

        <div className="bg-warm-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span className="font-medium">Đề đã luyện</span>
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <GraduationCap className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="font-serif-display text-2xl font-semibold tabular-nums">{examHistory.length}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            {quizStats.totalQuestions
              ? `Trắc nghiệm đúng ${Math.round((quizStats.totalCorrect / quizStats.totalQuestions) * 100)}%`
              : 'Chưa có bài trắc nghiệm'}
          </div>
        </div>

        <div className="bg-warm-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span className="font-medium">Nghe chép video</span>
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue-text)' }}
            >
              <Headphones className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="font-serif-display text-2xl font-semibold tabular-nums">{totalDictationSentences}</div>
          <div className="text-xs" style={{ color: 'var(--text3)' }}>
            câu đã hoàn thành
          </div>
        </div>

        <div className="bg-warm-card rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text3)' }}>
            <span className="font-medium">Chuỗi ngày học</span>
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' }}
            >
              <Flame className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="font-serif-display text-2xl font-semibold tabular-nums">
            {effectiveStreakCount} ngày
          </div>
          <div className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--text3)' }}>
            <Trophy className="w-3 h-3" style={{ color: 'var(--gold)' }} />
            Bảo vệ chuỗi: {streak.freezes ?? 1} ngày
          </div>
        </div>
      </div>

      {/* ═══ ĐỢT 18: TOEIC 990 SCORE FORECAST + 7-PART WEAKNESS BREAKDOWN ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Card 1: Score Forecast & Trend Chart */}
        <section
          data-testid="toeic-score-forecast-card"
          className="bg-warm-card rounded-2xl p-5 flex flex-col justify-between gap-4"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="space-y-0.5">
                <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  Dự báo điểm TOEIC &amp; Tiến bộ
                </h2>
                <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
                  Ước tính từ các lần luyện đề gần nhất so với mục tiêu {toeicAnalytics.targetScore}+
                </p>
              </div>
            </div>

            <div className="flex items-end justify-between gap-3 flex-wrap pt-1">
              <div className="space-y-1">
                <div className="flex items-baseline gap-1.5">
                  <span
                    data-testid="predicted-toeic-total"
                    className="font-serif-display text-3xl sm:text-4xl font-bold tabular-nums"
                    style={{ color: 'var(--text)' }}
                  >
                    {toeicAnalytics.predictedTotal > 0 ? `~${toeicAnalytics.predictedTotal}` : '--'}
                  </span>
                  <span className="text-xs font-semibold" style={{ color: 'var(--text3)' }}>
                    / 990 điểm
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--text2)' }}>
                  <span>
                    Nghe: <strong>{toeicAnalytics.predictedListening > 0 ? `~${toeicAnalytics.predictedListening}/495` : '--'}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    Đọc: <strong>{toeicAnalytics.predictedReading > 0 ? `~${toeicAnalytics.predictedReading}/495` : '--'}</strong>
                  </span>
                </div>
              </div>

              <div className="text-right space-y-0.5">
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor:
                      toeicAnalytics.gapToTarget === 0 && toeicAnalytics.predictedTotal > 0
                        ? 'var(--green-soft)'
                        : 'var(--bg2)',
                    color:
                      toeicAnalytics.gapToTarget === 0 && toeicAnalytics.predictedTotal > 0
                        ? 'var(--green-text)'
                        : 'var(--text2)',
                  }}
                >
                  <Award className="w-3 h-3" />
                  {toeicAnalytics.predictedTotal === 0
                    ? `Mục tiêu: ${toeicAnalytics.targetScore}+`
                    : toeicAnalytics.gapToTarget === 0
                      ? `Đạt mốc ${toeicAnalytics.targetScore}+!`
                      : `Còn ${toeicAnalytics.gapToTarget} điểm tới ${toeicAnalytics.targetScore}+`}
                </span>
                <div className="text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
                  Độ sẵn sàng: {toeicAnalytics.readinessPct}%
                </div>
              </div>
            </div>

            {/* Readiness Progress Bar */}
            <div className="h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(4, toeicAnalytics.readinessPct)}%`,
                  backgroundColor: toeicAnalytics.readinessPct >= 100 ? 'var(--green)' : 'var(--accent)',
                }}
              />
            </div>

            {/* Responsive SVG Score Trend Chart with Soft Area Gradient & Interactive Point Readout */}
            {toeicAnalytics.trendPoints.length > 0 ? (
              <div
                className="rounded-xl border p-3 space-y-2"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                {(() => {
                  const pts = toeicAnalytics.trendPoints;
                  const inspectedIdx =
                    activeTrendIdx !== null && activeTrendIdx < pts.length
                      ? activeTrendIdx
                      : pts.length - 1;
                  const inspectedPt = pts[inspectedIdx];
                  const W = 420;
                  const H = 136;
                  const padL = 34;
                  const padR = 14;
                  const padT = 14;
                  const padB = 24;
                  const plotW = W - padL - padR;
                  const plotH = H - padT - padB;
                  const baselineY = padT + plotH;
                  const yFor = (score: number) =>
                    padT + plotH - (Math.max(0, Math.min(990, score)) / 990) * plotH;
                  const xFor = (i: number) =>
                    pts.length === 1 ? padL + plotW / 2 : padL + (i / (pts.length - 1)) * plotW;
                  const targetY = yFor(toeicAnalytics.targetScore);
                  const polyPoints = pts
                    .map((p, i) => `${xFor(i).toFixed(1)},${yFor(p.estimated990).toFixed(1)}`)
                    .join(' ');
                  const areaPath =
                    pts.length > 1
                      ? `M ${xFor(0).toFixed(1)} ${baselineY.toFixed(1)} ` +
                        pts
                          .map((p, i) => `L ${xFor(i).toFixed(1)} ${yFor(p.estimated990).toFixed(1)}`)
                          .join(' ') +
                        ` L ${xFor(pts.length - 1).toFixed(1)} ${baselineY.toFixed(1)} Z`
                      : '';
                  return (
                    <>
                      {inspectedPt && (
                        <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap">
                          <span className="font-semibold" style={{ color: 'var(--text2)' }}>
                            {inspectedPt.dateShort} ·{' '}
                            <strong style={{ color: 'var(--accent-text)' }}>
                              ~{inspectedPt.estimated990}/990
                            </strong>
                          </span>
                          <span className="truncate max-w-[220px]" style={{ color: 'var(--text3)' }}>
                            {inspectedPt.rawLabel}
                          </span>
                        </div>
                      )}
                      <svg
                        viewBox={`0 0 ${W} ${H}`}
                        className="w-full h-32 overflow-visible"
                        role="img"
                        aria-label="Biểu đồ dự báo điểm TOEIC qua các lần thi"
                      >
                        <defs>
                          <linearGradient id="wnToeicTrendArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.24" />
                            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>

                        {[300, 600, 900].map((tick) => {
                          const y = yFor(tick);
                          return (
                            <g key={tick}>
                              <line
                                x1={padL}
                                x2={W - padR}
                                y1={y}
                                y2={y}
                                stroke="var(--border)"
                                strokeWidth="1"
                              />
                              <text
                                x={padL - 6}
                                y={y + 3}
                                textAnchor="end"
                                fontSize="9"
                                fill="var(--text3)"
                              >
                                {tick}
                              </text>
                            </g>
                          );
                        })}

                        {/* Target score dashed line */}
                        <line
                          x1={padL}
                          x2={W - padR}
                          y1={targetY}
                          y2={targetY}
                          stroke="var(--green)"
                          strokeWidth="1.25"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={W - padR}
                          y={Math.max(10, targetY - 4)}
                          textAnchor="end"
                          fontSize="9"
                          fontWeight="600"
                          fill="var(--green-text)"
                        >
                          Mục tiêu {toeicAnalytics.targetScore}
                        </text>

                        {/* Soft Area Gradient Fill */}
                        {areaPath && <path d={areaPath} fill="url(#wnToeicTrendArea)" />}

                        {/* Trend polyline */}
                        {pts.length > 1 && (
                          <polyline
                            fill="none"
                            stroke="var(--accent)"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={polyPoints}
                          />
                        )}

                        {/* Interactive Data points (hover or tap) */}
                        {pts.map((p, i) => {
                          const cx = xFor(i);
                          const cy = yFor(p.estimated990);
                          const isSelectedPt = i === inspectedIdx;
                          return (
                            <g
                              key={p.attemptId}
                              className="cursor-pointer"
                              onMouseEnter={() => setActiveTrendIdx(i)}
                              onClick={() => setActiveTrendIdx(i)}
                            >
                              {isSelectedPt && (
                                <circle
                                  cx={cx}
                                  cy={cy}
                                  r="8"
                                  fill="var(--accent)"
                                  fillOpacity="0.18"
                                />
                              )}
                              <circle
                                cx={cx}
                                cy={cy}
                                r={isSelectedPt ? 5 : 4}
                                fill="var(--accent)"
                                stroke="var(--card)"
                                strokeWidth="1.8"
                              >
                                <title>{`${p.dateShort}: ~${p.estimated990}/990 (${p.rawLabel})`}</title>
                              </circle>
                              <text
                                x={cx}
                                y={H - 6}
                                textAnchor="middle"
                                fontSize="9"
                                fontWeight={isSelectedPt ? '700' : '400'}
                                fill={isSelectedPt ? 'var(--accent-text)' : 'var(--text3)'}
                              >
                                {p.dateShort}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </>
                  );
                })()}
              </div>
            ) : (
              <div
                className="rounded-xl border px-3.5 py-4 text-center space-y-2"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <p className="text-xs" style={{ color: 'var(--text2)' }}>
                  Hoàn thành ít nhất 1 bài luyện đề TOEIC để hệ thống vẽ biểu đồ tiến bộ và dự báo điểm 990 chính xác cho bạn.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('exam')}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Làm bài đầu tiên ngay
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Card 2: 7-Part TOEIC Weakness Breakdown */}
        <section
          data-testid="toeic-7part-breakdown-card"
          className="bg-warm-card rounded-2xl p-5 flex flex-col justify-between gap-4"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  Phân tích điểm yếu 7 Part TOEIC
                </h2>
                <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
                  Tỷ lệ làm đúng từng phần (Part 1–4 Nghe · Part 5–7 Đọc) để ưu tiên kéo điểm nhanh nhất
                </p>
              </div>
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
              >
                {toeicAnalytics.testedPartCount}/7 Part
              </span>
            </div>

            <div className="space-y-2">
              {toeicAnalytics.partStats.map((stat) => {
                const isWeakest =
                  toeicAnalytics.weakestPart?.meta.id === stat.meta.id && stat.accuracyPct !== null;
                  const barColor =
                    stat.status === 'strong'
                      ? 'var(--green)'
                      : stat.status === 'average'
                        ? 'var(--gold)'
                        : stat.status === 'weak'
                          ? 'var(--red)'
                          : 'var(--bg3)';
                  return (
                    <div key={stat.meta.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold shrink-0" style={{ color: 'var(--text)' }}>
                            {stat.meta.shortLabel}
                          </span>
                          <span className="truncate text-[11.5px]" style={{ color: 'var(--text2)' }}>
                            {stat.meta.labelVi}
                          </span>
                          {isWeakest && (
                            <span
                              className="text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0"
                              style={{ backgroundColor: 'var(--red-soft)', color: 'var(--red-text)' }}
                            >
                              Cần kéo điểm
                            </span>
                          )}
                        </div>
                      <span className="text-[11.5px] font-semibold tabular-nums shrink-0" style={{ color: 'var(--text2)' }}>
                        {stat.accuracyPct !== null
                          ? `${stat.accuracyPct}% (${stat.correct}/${stat.total})`
                          : 'Chưa luyện'}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${stat.accuracyPct !== null ? Math.max(4, stat.accuracyPct) : 0}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weakest Part Action Callout */}
          {toeicAnalytics.weakestPart ? (
            <div
              className="rounded-xl border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              style={{
                backgroundColor: 'var(--amber-soft)',
                borderColor: 'var(--amber-border)',
              }}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                  Ưu tiên cải thiện: {toeicAnalytics.weakestPart.meta.shortLabel} —{' '}
                  {toeicAnalytics.weakestPart.meta.labelVi} ({toeicAnalytics.weakestPart.accuracyPct}%)
                </div>
                <p className="text-[11px] leading-snug" style={{ color: 'var(--text2)' }}>
                  {toeicAnalytics.weakestPart.meta.tipVi}
                </p>
              </div>
              <button
                type="button"
                data-testid="btn-practice-weakest-part"
                onClick={() => handlePracticePart(toeicAnalytics.weakestPart!)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <span>Luyện ngay Part này</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div
              className="rounded-xl border px-3.5 py-3 flex items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <p className="text-xs" style={{ color: 'var(--text2)' }}>
                Làm 1 Đề TOEIC chuẩn hoặc 15 câu Luyện theo chủ đề để mở khóa bản đồ điểm yếu 7 Part.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('exam')}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border shrink-0 cursor-pointer hover:opacity-85"
                style={{ borderColor: 'var(--accent)', color: 'var(--accent-text)', backgroundColor: 'var(--card)' }}
              >
                Vào Luyện đề
              </button>
            </div>
          )}
        </section>
      </div>

      {/* FSRS v5 7-Day Review Load Forecast */}
      <section
        data-testid="fsrs-7day-forecast-card"
        className="bg-warm-card rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Dự báo tải ôn từ vựng 7 ngày tới (FSRS v5)
            </h2>
            <p className="text-[11.5px]" style={{ color: 'var(--text3)' }}>
              Số thẻ dự kiến đến hạn từng ngày để bạn chủ động chia nhịp ôn nhẹ nhàng
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <span
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full tabular-nums"
              style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
            >
              7 ngày tới: {fsrsForecast.total7Days} thẻ
            </span>
            {fsrsForecast.overdueCount > 0 && (
              <span
                data-testid="fsrs-overdue-badge"
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums"
                style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' }}
              >
                Quá hạn: {fsrsForecast.overdueCount} thẻ
              </span>
            )}
          </div>
        </div>

        {/* 7-Day Bar Chart */}
        <div
          className="rounded-xl border px-3 pt-4 pb-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <div
            className="grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-32"
            role="img"
            aria-label={`Biểu đồ dự báo ${fsrsForecast.total7Days} thẻ từ vựng đến hạn trong 7 ngày tới`}
          >
            {fsrsForecast.days.map((day) => {
              const maxVal = Math.max(1, fsrsForecast.peakDayCount);
              const heightPct = day.count > 0 ? Math.max(12, Math.round((day.count / maxVal) * 100)) : 5;
              const isToday = day.dayOffset === 0;
              const barColor = isToday
                ? fsrsForecast.loadLevel === 'heavy'
                  ? 'var(--gold)'
                  : 'var(--accent)'
                : day.count > 0
                  ? 'color-mix(in srgb, var(--accent) 55%, var(--bg3))'
                  : 'var(--bg3)';
              return (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center justify-end h-full gap-1 min-w-0"
                  title={`${day.label} (${day.shortDate}): ${day.count} thẻ đến hạn`}
                >
                  <span
                    className="text-[11px] font-bold tabular-nums leading-none"
                    style={{
                      color: isToday
                        ? 'var(--accent-text)'
                        : day.count > 0
                          ? 'var(--text2)'
                          : 'var(--text3)',
                    }}
                  >
                    {day.count}
                  </span>
                  <div className="w-full max-w-[38px] flex-1 flex items-end">
                    <div
                      className="w-full rounded-t-md transition-all duration-300"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                  <div className="text-center leading-tight pt-0.5">
                    <div
                      className="text-[10px] sm:text-[11px] font-semibold truncate"
                      style={{ color: isToday ? 'var(--text)' : 'var(--text2)' }}
                    >
                      {day.label}
                    </div>
                    <div className="text-[9.5px] tabular-nums" style={{ color: 'var(--text3)' }}>
                      {day.shortDate}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Gentle Pacing Advice + Quick Action */}
        <div
          className="rounded-xl border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          style={{
            backgroundColor:
              fsrsForecast.loadLevel === 'heavy' ? 'var(--amber-soft)' : 'var(--bg)',
            borderColor:
              fsrsForecast.loadLevel === 'heavy' ? 'var(--amber-border, var(--border))' : 'var(--border)',
          }}
        >
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            {fsrsForecast.pacingAdviceVi}
          </p>
          <button
            type="button"
            onClick={() => setActiveTab(fsrsForecast.todayCount > 0 ? 'flashcard' : 'wordlist')}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <span>
              {fsrsForecast.todayCount > 0
                ? `Ôn ngay (${fsrsForecast.todayCount} thẻ)`
                : 'Mở Sổ từ vựng'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Mistake Notebook Progress & Weekly Study Schedule (moved from HomeView for a cleaner Home) */}
      {examMistakes.length > 0 && (
        <section
          data-testid="mistake-resolution-card"
          className="bg-warm-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--green-text)' }} />
                Tiến độ khắc phục Sổ lỗi sai
              </h2>
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums"
                style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
              >
                Đã khắc phục {resolvedMistakeCount}/{examMistakes.length} câu
              </span>
            </div>
            <p className="text-xs" style={{ color: 'var(--text2)' }}>
              Làm đúng lại mỗi câu sai 2 lần trong bài luyện để tự động đánh dấu Đã khắc phục.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                try {
                  window.sessionStorage.setItem('wn_exam_initial_shelf', 'history');
                } catch {
                  // ignore
                }
              }
              setActiveTab('exam');
            }}
            className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <span>Mở Sổ lỗi &amp; luyện lại</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      <section data-testid="progress-weekly-schedule-section" className="space-y-2">
        <RoadmapStepperCard />
      </section>

      {/* Activity Heatmap — 5-Step Emerald Scale + Mobile Tap-to-Inspect Date Pill */}
      <div className="bg-warm-card rounded-2xl p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-semibold text-sm">Lịch học 20 tuần gần nhất</h2>
            {selectedHeatmapDay && (
              <span
                data-testid="heatmap-inspected-pill"
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border tabular-nums"
                style={{
                  backgroundColor: 'var(--zone-tint)',
                  borderColor: 'var(--zone-border)',
                  color: 'var(--accent-text)',
                }}
              >
                {selectedHeatmapDay.key}:{' '}
                {selectedHeatmapDay.frozen && selectedHeatmapDay.count === 0
                  ? 'Đã được giữ chuỗi'
                  : `${selectedHeatmapDay.count} lượt học`}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text3)' }}>
            <span>Ít</span>
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--bg3)' }} title="0 lượt" />
            <span
              className="w-3 h-3 rounded-[3px]"
              style={{ backgroundColor: 'color-mix(in srgb, var(--green) 26%, var(--bg3))' }}
              title="1–2 lượt"
            />
            <span
              className="w-3 h-3 rounded-[3px]"
              style={{ backgroundColor: 'color-mix(in srgb, var(--green) 52%, var(--bg3))' }}
              title="3–5 lượt"
            />
            <span
              className="w-3 h-3 rounded-[3px]"
              style={{ backgroundColor: 'color-mix(in srgb, var(--green) 78%, var(--bg3))' }}
              title="6–9 lượt"
            />
            <span className="w-3 h-3 rounded-[3px]" style={{ backgroundColor: 'var(--green)' }} title="10+ lượt" />
            <span>Nhiều</span>
          </div>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex items-start gap-2 min-w-max">
            <div
              className="grid grid-rows-7 gap-1 sm:gap-1.5 text-[10px] leading-none pt-0.5 select-none"
              style={{ color: 'var(--text3)' }}
              aria-hidden="true"
            >
              <span className="h-3.5 sm:h-4 lg:h-5 flex items-center">T2</span>
              <span className="h-3.5 sm:h-4 lg:h-5" />
              <span className="h-3.5 sm:h-4 lg:h-5 flex items-center">T4</span>
              <span className="h-3.5 sm:h-4 lg:h-5" />
              <span className="h-3.5 sm:h-4 lg:h-5 flex items-center">T6</span>
              <span className="h-3.5 sm:h-4 lg:h-5" />
              <span className="h-3.5 sm:h-4 lg:h-5 flex items-center">CN</span>
            </div>
            <div
              className="grid grid-flow-col grid-rows-7 gap-1 sm:gap-1.5 w-max"
              role="group"
              aria-label="Lịch học 20 tuần gần nhất"
            >
              {heatmapDays.map((d) => {
                let bg = 'var(--bg3)';
                if (d.count >= 10) bg = 'var(--green)';
                else if (d.count >= 6) bg = 'color-mix(in srgb, var(--green) 78%, var(--bg3))';
                else if (d.count >= 3) bg = 'color-mix(in srgb, var(--green) 52%, var(--bg3))';
                else if (d.count >= 1) bg = 'color-mix(in srgb, var(--green) 26%, var(--bg3))';
                else if (d.frozen) bg = 'var(--blue)';
                const isSelectedDay = selectedHeatmapDay?.key === d.key;
                const label =
                  d.frozen && d.count === 0
                    ? `${d.key}: Đã được giữ chuỗi`
                    : `${d.key}: ${d.count} lượt học`;
                return (
                  <button
                    key={d.key}
                    type="button"
                    title={label}
                    aria-label={label}
                    onClick={() => setSelectedHeatmapDay(d)}
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 rounded-[4px] transition-transform hover:scale-125 cursor-pointer ${
                      isSelectedDay ? 'ring-2 ring-offset-1 ring-[var(--accent)] scale-110' : ''
                    }`}
                    style={{ backgroundColor: bg }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Difficult Words (Actionable list) */}
      {difficultWords.length > 0 && (
        <div className="bg-warm-card rounded-2xl p-5 space-y-3">
          <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" style={{ color: 'var(--red-text)' }} />
            Từ hay quên cần ôn thêm ({difficultWords.length})
          </h2>
          <div className="divide-y" style={{ borderColor: 'var(--bg3)' }}>
            {difficultWords.map((w) => (
              <div
                key={w.id}
                className="py-2.5 flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--bg3)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-serif-display font-semibold text-sm">{w.word}</span>
                    {w.phonetic && (
                      <span className="text-xs italic" style={{ color: 'var(--text3)' }}>
                        {w.phonetic}
                      </span>
                    )}
                  </div>
                  <p className="text-xs truncate" style={{ color: 'var(--text2)' }}>
                    {w.meaning}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
                    Gặp {w.seen} lần
                  </span>
                  <button
                    type="button"
                    onClick={() => speakEnglish(w.word)}
                    aria-label={`Nghe phát âm ${w.word}`}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Secondary Analytics: Level & Part of Speech */}
      <div className="bg-warm-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowVocabBreakdown((v) => !v)}
          aria-expanded={showVocabBreakdown}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-black/[0.015] transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <span className="font-semibold text-sm truncate">
              Phân bổ sổ từ theo mức độ &amp; loại từ
            </span>
            <span className="text-xs tabular-nums shrink-0" style={{ color: 'var(--text3)' }}>
              ({words.length} từ)
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold shrink-0" style={{ color: 'var(--accent-text)' }}>
            <span>{showVocabBreakdown ? 'Thu gọn' : 'Xem chi tiết'}</span>
            {showVocabBreakdown ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showVocabBreakdown && (
          <div className="px-5 pb-5 pt-2 border-t grid grid-cols-1 md:grid-cols-2 gap-5" style={{ borderColor: 'var(--border)' }}>
            <div className="space-y-3">
              <h3 className="font-semibold text-xs uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
                Theo mức độ
              </h3>
              {(
                [
                  { key: 'easy', label: 'Cơ bản', color: 'var(--green-text)' },
                  { key: 'medium', label: 'Trung cấp', color: 'var(--gold)' },
                  { key: 'hard', label: 'Nâng cao', color: 'var(--red-text)' },
                ] as const
              ).map((row) => {
                const val = levelStats[row.key];
                const pct = words.length ? Math.round((val / words.length) * 100) : 0;
                return (
                  <div key={row.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span style={{ color: 'var(--text2)' }}>{row.label}</span>
                      <span className="tabular-nums" style={{ color: 'var(--text3)' }}>
                        {val} từ ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: row.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <h3 className="font-semibold text-xs uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
                Theo loại từ
              </h3>
              {(Object.keys(POS_LABELS) as WordType[]).map((pos) => {
                const val = posStats[pos];
                const pct = words.length ? Math.round((val / words.length) * 100) : 0;
                return (
                  <div key={pos} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span style={{ color: 'var(--text2)' }}>{POS_LABELS[pos]}</span>
                      <span className="tabular-nums" style={{ color: 'var(--text3)' }}>
                        {val} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Unified Study Settings Card (Collapsed by default so Analytics stays front-and-center) */}
      <section className="bg-warm-card rounded-2xl overflow-hidden">
        <button
          type="button"
          data-testid="toggle-study-settings-btn"
          onClick={() => setShowStudySettings((v) => !v)}
          aria-expanded={showStudySettings}
          className="w-full min-h-[48px] px-5 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-black/[0.015] transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Target className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <span className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>
              Cài đặt học tập (Trình độ · Mục tiêu {dailyGoal} lượt/ngày · Phiên âm)
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold shrink-0" style={{ color: 'var(--accent-text)' }}>
            <span>{showStudySettings ? 'Thu gọn' : 'Tùy chỉnh'}</span>
            {showStudySettings ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showStudySettings && (
          <div className="border-t divide-y" style={{ borderColor: 'var(--border)' }}>
            {/* Placement Profile Row */}
            <div
              data-testid="progress-placement-card"
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Target className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  <h2 className="text-sm font-semibold">Trình độ đầu vào &amp; Mục tiêu</h2>
                  {placementProfile && (
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      {placementProfile.estimatedCefr} · {placementProfile.score}/{placementProfile.total}
                    </span>
                  )}
                </div>
                {placementProfile ? (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {placementProfile.estimatedBandLabel} · Lộ trình:{' '}
                    <strong style={{ color: 'var(--text)' }}>
                      {STUDY_GOAL_TRACK_MAP[studyGoalTrack]?.title || 'TOEIC 550+'}
                    </strong>
                  </p>
                ) : (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                    Làm nhanh 10 câu (3 phút) để đo đúng năng lực Nghe – Từ vựng – Ngữ pháp.
                  </p>
                )}
              </div>
              <button
                type="button"
                data-testid="progress-retake-placement-btn"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(
                      new CustomEvent('wordnest:open-onboarding', { detail: { startAtTest: true } })
                    );
                  }
                }}
                className="self-start sm:self-auto px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer shrink-0 hover:opacity-90"
                style={{
                  backgroundColor: placementProfile ? 'var(--bg)' : 'var(--accent-soft)',
                  borderColor: placementProfile ? 'var(--border2)' : 'var(--accent)',
                  color: placementProfile ? 'var(--text)' : 'var(--accent-text)',
                }}
              >
                {placementProfile ? 'Đo lại trình độ (3p)' : 'Làm bài test 3 phút'}
              </button>
            </div>

            {/* Daily Goal Row */}
            <div
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="space-y-0.5">
                <h2 className="font-semibold text-sm">
                  Mục tiêu mỗi ngày ({todayCount}/{dailyGoal} lượt · {goalPct}%)
                </h2>
                <p className="text-xs" style={{ color: 'var(--text3)' }}>
                  Mỗi câu nghe chép, thẻ từ hoặc câu trắc nghiệm đều tính vào mục tiêu ngày.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                {[10, 15, 25, 40].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setDailyGoal(g)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: dailyGoal === g ? 'var(--accent)' : 'var(--bg)',
                      borderColor: dailyGoal === g ? 'var(--accent)' : 'var(--border)',
                      color: dailyGoal === g ? '#fff' : 'var(--text2)',
                    }}
                  >
                    {g} lượt
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Auto-Fill Phonetics Row */}
            {missingPhoneticWords.length > 0 && (
              <div
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <div>
                  <h2 className="font-semibold text-sm inline-flex items-center gap-1.5">
                    <Wand2 className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                    Bổ sung phiên âm còn thiếu ({missingPhoneticWords.length} từ)
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                    Tự động tra và điền phiên âm IPA cho các từ chưa có cách đọc.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(batchProgress)}
                  onClick={handleBatchAutoPhonetic}
                  className="self-start sm:self-auto px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0"
                  style={{ borderColor: 'var(--border2)', color: 'var(--accent-text)', backgroundColor: 'var(--bg)' }}
                >
                  {batchProgress ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Đang điền {batchProgress.done}/{batchProgress.total}...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3.5 h-3.5" />
                      Điền tự động
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Onboarding Setup Row */}
            <div
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <div>
                <h3 className="font-semibold text-sm">Lộ trình học khởi đầu</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                  Chọn lại mục tiêu ngày và bộ từ vựng gợi ý ban đầu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('wordnest:open-onboarding'))}
                className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer shrink-0 hover:opacity-85"
                style={{ borderColor: 'var(--border2)', color: 'var(--text)', backgroundColor: 'var(--bg)' }}
              >
                Thiết lập lại
              </button>
            </div>

            {/* Nested Advanced / Technical & Destructive Settings (Collapsed by default inside Study Settings) */}
            <div style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => setShowAdvancedSettings((v) => !v)}
                aria-expanded={showAdvancedSettings}
                className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-black/[0.015] transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Settings2 className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                  <span className="font-semibold text-xs sm:text-sm truncate" style={{ color: 'var(--text2)' }}>
                    Tùy chọn nâng cao (Khóa Gemini cá nhân · Đặt lại tiến độ)
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold shrink-0" style={{ color: 'var(--text3)' }}>
                  <span>{showAdvancedSettings ? 'Thu gọn' : 'Mở'}</span>
                  {showAdvancedSettings ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </button>

              {showAdvancedSettings && (
                <div className="px-4 sm:px-5 pb-5 pt-3 border-t space-y-5" style={{ borderColor: 'var(--border)' }}>
                  <div data-testid="gemini-key-card">
                    <PersonalGeminiKeyWizard canUsePersonalKey={canUsePersonalGeminiKey} />
                  </div>

                  <div className="pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
                    <div>
                      <h3 className="font-semibold text-sm">Đặt lại tiến độ học</h3>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                        Xóa điểm số và chuỗi ngày, vẫn giữ nguyên sổ từ của bạn.
                      </p>
                    </div>
                    {confirmReset ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            resetLearningProgress();
                            setConfirmReset(false);
                          }}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--red)' }}
                        >
                          Xác nhận
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        style={{ borderColor: 'var(--red)', color: 'var(--red-text)' }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Đặt lại
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <ShareableResultCardModal
        open={showShareModal}
        data={shareCertificateData}
        onClose={() => setShowShareModal(false)}
        onToast={showToast}
      />
    </div>
  );
}
