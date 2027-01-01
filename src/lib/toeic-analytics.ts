import type { ExamAttemptSummary, ExamMistakeRecord } from '../types/exam.ts';
import type { PlacementProfile, StudyGoalTrack, WordItem } from '../types/wordnest.ts';
import { addDaysToDateKey, localDateKey } from './srs.ts';

export type ToeicPartId =
  | 'part1'
  | 'part2'
  | 'part3'
  | 'part4'
  | 'part5'
  | 'part6'
  | 'part7';

export interface ToeicPartMeta {
  id: ToeicPartId;
  skillTag: string;
  partNum: number;
  shortLabel: string;
  labelVi: string;
  section: 'listening' | 'reading';
  questionRange: string;
  practiceTarget: 'library' | 'builder';
  tipVi: string;
}

export const TOEIC_PARTS_META: readonly ToeicPartMeta[] = [
  {
    id: 'part1',
    skillTag: 'toeic_part1',
    partNum: 1,
    shortLabel: 'Part 1',
    labelVi: 'Mô tả tranh',
    section: 'listening',
    questionRange: 'Câu 1–6',
    practiceTarget: 'library',
    tipVi: 'Phân biệt nhanh tranh có người (is V-ing) và tranh không người (is/are V3).',
  },
  {
    id: 'part2',
    skillTag: 'toeic_part2',
    partNum: 2,
    shortLabel: 'Part 2',
    labelVi: 'Hỏi – Đáp',
    section: 'listening',
    questionRange: 'Câu 7–31',
    practiceTarget: 'builder',
    tipVi: 'Bắt chắc từ để hỏi 3 giây đầu (Who/When/Where) và cảnh giác bẫy lặp từ đồng âm.',
  },
  {
    id: 'part3',
    skillTag: 'toeic_part3',
    partNum: 3,
    shortLabel: 'Part 3',
    labelVi: 'Hội thoại ngắn',
    section: 'listening',
    questionRange: 'Câu 32–70',
    practiceTarget: 'library',
    tipVi: 'Đọc lướt 3 câu hỏi trước khi băng chạy và bám đúng câu có bảng/sơ đồ.',
  },
  {
    id: 'part4',
    skillTag: 'toeic_part4',
    partNum: 4,
    shortLabel: 'Part 4',
    labelVi: 'Bài nói ngắn',
    section: 'listening',
    questionRange: 'Câu 71–100',
    practiceTarget: 'library',
    tipVi: 'Nghe kỹ 2 câu đầu để chốt bối cảnh/người nói và 2 câu cuối cho hành động tiếp theo.',
  },
  {
    id: 'part5',
    skillTag: 'toeic_part5',
    partNum: 5,
    shortLabel: 'Part 5',
    labelVi: 'Điền câu (Ngữ pháp)',
    section: 'reading',
    questionRange: 'Câu 101–130',
    practiceTarget: 'builder',
    tipVi: 'Nhìn từ đứng trước và sau chỗ trống trước khi dịch — xử lý gọn trong 20 giây/câu.',
  },
  {
    id: 'part6',
    skillTag: 'toeic_part6',
    partNum: 6,
    shortLabel: 'Part 6',
    labelVi: 'Hoàn thành đoạn văn',
    section: 'reading',
    questionRange: 'Câu 131–146',
    practiceTarget: 'builder',
    tipVi: 'Đọc câu liền trước & liền sau chỗ trống để bắt mạch đại từ (this, they, however).',
  },
  {
    id: 'part7',
    skillTag: 'toeic_part7',
    partNum: 7,
    shortLabel: 'Part 7',
    labelVi: 'Đọc hiểu đoạn văn',
    section: 'reading',
    questionRange: 'Câu 147–200',
    practiceTarget: 'library',
    tipVi: 'Đọc câu hỏi trước rồi scan từ khóa tên riêng/ngày/giá tiền, đặc biệt ở bài 2–3 đoạn.',
  },
] as const;

export const TOEIC_PART_MAP: Record<ToeicPartId, ToeicPartMeta> = Object.fromEntries(
  TOEIC_PARTS_META.map((p) => [p.id, p])
) as Record<ToeicPartId, ToeicPartMeta>;

export interface ToeicPartStat {
  meta: ToeicPartMeta;
  correct: number;
  total: number;
  accuracyPct: number | null;
  status: 'strong' | 'average' | 'weak' | 'untested';
}

export interface ScoreTrendPoint {
  attemptId: string;
  label: string;
  dateShort: string;
  estimated990: number;
  rawLabel: string;
  section: 'listening' | 'reading' | 'full';
}

export interface ToeicAnalyticsReport {
  partStats: ToeicPartStat[];
  testedPartCount: number;
  weakestPart: ToeicPartStat | null;
  strongestPart: ToeicPartStat | null;
  predictedListening: number;
  predictedReading: number;
  predictedTotal: number;
  targetScore: number;
  gapToTarget: number;
  readinessPct: number;
  hasExamData: boolean;
  totalKeyedAttempts: number;
  trendPoints: ScoreTrendPoint[];
  /** Indicates whether the 990 forecast is anchored on Full/Section exams vs small drills (UX-305) */
  forecastBasis: 'full_exam' | 'drill_estimate' | 'placement' | 'none';
}

export function resolveToeicPartId(input: {
  number?: number;
  partLabel?: string;
  skillTags?: string[];
  examId?: string;
}): ToeicPartId | null {
  // 1) Explicit partLabel is the highest-accuracy signal (works on both full exams & custom Part 5/6/Mini-Listening)
  const label = String(input.partLabel || '').toLowerCase();
  if (/part\s*1\b/.test(label)) return 'part1';
  if (/part\s*2\b|mini-listening/.test(label)) return 'part2';
  if (/part\s*3\b/.test(label)) return 'part3';
  if (/part\s*4\b/.test(label)) return 'part4';
  if (/part\s*5\b/.test(label)) return 'part5';
  if (/part\s*6\b/.test(label)) return 'part6';
  if (/part\s*7\b/.test(label)) return 'part7';

  // 2) Explicit canonical part skillTags
  const tags = (input.skillTags || []).map((t) => String(t).toLowerCase());
  for (const meta of TOEIC_PARTS_META) {
    if (tags.includes(meta.skillTag) || tags.includes(meta.id)) {
      return meta.id;
    }
  }

  // 3) Custom bank questions default to Part 5 when label/tags don't override
  const examId = String(input.examId || '').toLowerCase();
  if (examId.startsWith('wn-custom') || examId.startsWith('wn-mistake-drill')) {
    return 'part5';
  }

  // 4) Full-exam official TOEIC numbering (1..200)
  const n = input.number;
  if (typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= 200) {
    if (n <= 6) return 'part1';
    if (n <= 31) return 'part2';
    if (n <= 70) return 'part3';
    if (n <= 100) return 'part4';
    if (n <= 130) return 'part5';
    if (n <= 146) return 'part6';
    return 'part7';
  }

  return null;
}

export function targetScoreForTrack(track: StudyGoalTrack): number {
  switch (track) {
    case 'foundation':
      return 450;
    case 'toeic_550':
      return 550;
    case 'toeic_750':
      return 750;
    case 'toeic_900':
      return 900;
    case 'ielts_65':
      return 750;
    default:
      return 650;
  }
}

function classifyAttemptSection(att: ExamAttemptSummary): 'listening' | 'reading' | 'full' {
  const lbl = (att.scoreLabel || '').toLowerCase();
  const id = (att.examId || '').toLowerCase();
  if (lbl.includes('listening') || id.endsWith('-lc') || id.includes('-lc-')) return 'listening';
  if (
    lbl.includes('reading') ||
    id.endsWith('-rc') ||
    id.includes('-rc-') ||
    id.startsWith('wn-custom') ||
    id.startsWith('wn-mistake-drill')
  ) {
    return 'reading';
  }
  return 'full';
}

function roundToFive(score: number, min: number, max: number): number {
  const clamped = Math.max(min, Math.min(max, score));
  return Math.round(clamped / 5) * 5;
}

function ratioToSection495(ratio: number): number {
  const r = Math.max(0, Math.min(1, ratio));
  return roundToFive(5 + r * 490, 5, 495);
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--/--';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

export function buildToeicAnalyticsReport(params: {
  examHistory: readonly ExamAttemptSummary[];
  examMistakes: readonly ExamMistakeRecord[];
  studyGoalTrack: StudyGoalTrack;
  placementProfile?: PlacementProfile | null;
}): ToeicAnalyticsReport {
  const { examHistory, examMistakes, studyGoalTrack, placementProfile } = params;
  const targetScore = targetScoreForTrack(studyGoalTrack);

  const partAcc: Record<ToeicPartId, { correct: number; total: number }> = {
    part1: { correct: 0, total: 0 },
    part2: { correct: 0, total: 0 },
    part3: { correct: 0, total: 0 },
    part4: { correct: 0, total: 0 },
    part5: { correct: 0, total: 0 },
    part6: { correct: 0, total: 0 },
    part7: { correct: 0, total: 0 },
  };

  const toeicAttempts = examHistory.filter(
    (att) => att.track === 'toeic_lr' && !att.unkeyed && att.totalCount > 0
  );

  // 1) Aggregate exact per-Part counts from attempt.skillBreakdown
  let hasDirectPartBreakdown = false;
  for (const att of toeicAttempts) {
    const sb = att.skillBreakdown || {};
    let attemptHasPartKeys = false;
    for (const meta of TOEIC_PARTS_META) {
      const stat = sb[meta.skillTag] || sb[meta.id];
      if (stat && stat.total > 0) {
        partAcc[meta.id].correct += stat.correct;
        partAcc[meta.id].total += stat.total;
        attemptHasPartKeys = true;
        hasDirectPartBreakdown = true;
      }
    }

    // Legacy fallback: custom bank attempts map to Part 5 when explicit toeic_part5 wasn't stored
    if (!attemptHasPartKeys) {
      const idLow = (att.examId || '').toLowerCase();
      if (idLow.startsWith('wn-custom') || idLow.startsWith('wn-mistake-drill')) {
        partAcc.part5.correct += att.correctCount;
        partAcc.part5.total += att.totalCount;
        hasDirectPartBreakdown = true;
      }
    }
  }

  // 2) Legacy fallback for older full-exam attempts that only saved mistake records (no toeic_part1..7 in skillBreakdown)
  if (!hasDirectPartBreakdown && examMistakes.length > 0) {
    const mistakesByExam = new Map<string, ExamMistakeRecord[]>();
    for (const m of examMistakes) {
      if (m.track !== 'toeic_lr') continue;
      const list = mistakesByExam.get(m.examId) || [];
      list.push(m);
      mistakesByExam.set(m.examId, list);
    }

    for (const att of toeicAttempts) {
      const sec = classifyAttemptSection(att);
      const examMistakeList = mistakesByExam.get(att.examId) || [];
      if (att.totalCount === 100 && sec === 'listening') {
        const partTotals: Array<[ToeicPartId, number]> = [
          ['part1', 6],
          ['part2', 25],
          ['part3', 39],
          ['part4', 30],
        ];
        const missCounts: Record<string, number> = {};
        for (const m of examMistakeList) {
          const pid = resolveToeicPartId({ number: m.questionNumber, skillTags: m.skillTags, examId: m.examId });
          if (pid) missCounts[pid] = (missCounts[pid] || 0) + 1;
        }
        for (const [pid, tot] of partTotals) {
          const wrong = Math.min(tot, missCounts[pid] || 0);
          partAcc[pid].total += tot;
          partAcc[pid].correct += Math.max(0, tot - wrong);
        }
      } else if (att.totalCount === 100 && sec === 'reading') {
        const partTotals: Array<[ToeicPartId, number]> = [
          ['part5', 30],
          ['part6', 16],
          ['part7', 54],
        ];
        const missCounts: Record<string, number> = {};
        for (const m of examMistakeList) {
          const pid = resolveToeicPartId({ number: m.questionNumber, skillTags: m.skillTags, examId: m.examId });
          if (pid) missCounts[pid] = (missCounts[pid] || 0) + 1;
        }
        for (const [pid, tot] of partTotals) {
          const wrong = Math.min(tot, missCounts[pid] || 0);
          partAcc[pid].total += tot;
          partAcc[pid].correct += Math.max(0, tot - wrong);
        }
      }
    }
  }

  const partStats: ToeicPartStat[] = TOEIC_PARTS_META.map((meta) => {
    const { correct, total } = partAcc[meta.id];
    if (total === 0) {
      return { meta, correct: 0, total: 0, accuracyPct: null, status: 'untested' };
    }
    const accuracyPct = Math.round((correct / total) * 100);
    const status: ToeicPartStat['status'] =
      accuracyPct >= 80 ? 'strong' : accuracyPct >= 60 ? 'average' : 'weak';
    return { meta, correct, total, accuracyPct, status };
  });

  const testedParts = partStats.filter((p) => p.accuracyPct !== null);
  const sortedByAcc = [...testedParts].sort(
    (a, b) => (a.accuracyPct ?? 0) - (b.accuracyPct ?? 0)
  );
  const weakestPart = sortedByAcc.length > 0 ? sortedByAcc[0] : null;
  const strongestPart = sortedByAcc.length > 0 ? sortedByAcc[sortedByAcc.length - 1] : null;

  // 3) Predicted TOEIC 990 Score: prioritize authentic Full/Section exams (>= 30 Qs) over small drills (UX-305)
  const listeningScores: number[] = [];
  const readingScores: number[] = [];

  // examHistory is typically newest-first; sort chronologically for trend & take recent 3 for current prediction
  const chronologicalAll = [...toeicAttempts].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
  );
  const isSmallDrillAttempt = (att: ExamAttemptSummary) => {
    const idLow = (att.examId || '').toLowerCase();
    return (
      idLow.startsWith('wn-custom') ||
      idLow.startsWith('wn-mistake-drill') ||
      att.totalCount < 80
    );
  };
  const fullOrSectionAttempts = chronologicalAll.filter((att) => !isSmallDrillAttempt(att));
  const chronological =
    fullOrSectionAttempts.length > 0 ? fullOrSectionAttempts : chronologicalAll;
  const forecastBasis: ToeicAnalyticsReport['forecastBasis'] =
    fullOrSectionAttempts.length > 0
      ? 'full_exam'
      : chronologicalAll.length > 0
        ? 'drill_estimate'
        : placementProfile && placementProfile.total > 0
          ? 'placement'
          : 'none';

  for (const att of chronological) {
    const sec = classifyAttemptSection(att);
    const ratio = att.totalCount > 0 ? att.correctCount / att.totalCount : 0;
    if (sec === 'listening') {
      const scaled = att.numericScore > 0 && att.numericScore <= 495
        ? att.numericScore
        : ratioToSection495(ratio);
      listeningScores.push(scaled);
    } else if (sec === 'reading') {
      const scaled = att.numericScore > 0 && att.numericScore <= 495
        ? att.numericScore
        : ratioToSection495(ratio);
      readingScores.push(scaled);
    } else {
      const half = att.numericScore > 0
        ? roundToFive(att.numericScore / 2, 5, 495)
        : ratioToSection495(ratio);
      listeningScores.push(half);
      readingScores.push(half);
    }
  }

  const avgRecent = (arr: number[]): number | null => {
    if (arr.length === 0) return null;
    const recent = arr.slice(-3);
    const sum = recent.reduce((acc, v) => acc + v, 0);
    return roundToFive(sum / recent.length, 5, 495);
  };

  let predictedListening = avgRecent(listeningScores);
  let predictedReading = avgRecent(readingScores);

  if (predictedListening === null && predictedReading === null) {
    if (placementProfile && placementProfile.total > 0) {
      const baseRatio = placementProfile.score / placementProfile.total;
      const baseHalf = ratioToSection495(0.25 + baseRatio * 0.65);
      predictedListening = baseHalf;
      predictedReading = baseHalf;
    } else {
      predictedListening = 0;
      predictedReading = 0;
    }
  } else if (predictedListening === null && predictedReading !== null) {
    predictedListening = predictedReading;
  } else if (predictedReading === null && predictedListening !== null) {
    predictedReading = predictedListening;
  }

  const finalL = predictedListening ?? 0;
  const finalR = predictedReading ?? 0;
  const predictedTotal = roundToFive(finalL + finalR, 0, 990);
  const hasExamData = toeicAttempts.length > 0;
  const gapToTarget = Math.max(0, targetScore - predictedTotal);
  const readinessPct =
    targetScore > 0 ? Math.min(100, Math.round((predictedTotal / targetScore) * 100)) : 0;

  // 4) Build Chronological Score Trend (up to last 8 attempts, normalized to 990 scale)
  let runningL = finalL || 250;
  let runningR = finalR || 250;
  const trendPoints: ScoreTrendPoint[] = chronological.slice(-8).map((att, idx) => {
    const sec = classifyAttemptSection(att);
    const ratio = att.totalCount > 0 ? att.correctCount / att.totalCount : 0;
    let est990: number;
    if (sec === 'listening') {
      const sL = att.numericScore > 0 && att.numericScore <= 495 ? att.numericScore : ratioToSection495(ratio);
      runningL = sL;
      est990 = roundToFive(runningL + (readingScores.length > 0 ? runningR : sL), 10, 990);
    } else if (sec === 'reading') {
      const sR = att.numericScore > 0 && att.numericScore <= 495 ? att.numericScore : ratioToSection495(ratio);
      runningR = sR;
      est990 = roundToFive((listeningScores.length > 0 ? runningL : sR) + runningR, 10, 990);
    } else {
      est990 = att.numericScore > 0 ? roundToFive(att.numericScore, 10, 990) : roundToFive(ratioToSection495(ratio) * 2, 10, 990);
      runningL = roundToFive(est990 / 2, 5, 495);
      runningR = roundToFive(est990 / 2, 5, 495);
    }
    return {
      attemptId: att.id,
      label: `Lần ${idx + 1}`,
      dateShort: formatShortDate(att.completedAt),
      estimated990: est990,
      rawLabel: att.scoreLabel,
      section: sec,
    };
  });

  return {
    partStats,
    testedPartCount: testedParts.length,
    weakestPart,
    strongestPart,
    predictedListening: finalL,
    predictedReading: finalR,
    predictedTotal,
    targetScore,
    gapToTarget,
    readinessPct,
    hasExamData,
    totalKeyedAttempts: toeicAttempts.length,
    trendPoints,
    forecastBasis,
  };
}

export interface FsrsForecastDay {
  dayOffset: number;
  dateKey: string;
  label: string;
  shortDate: string;
  count: number;
}

export interface Fsrs7DayForecast {
  days: FsrsForecastDay[];
  todayCount: number;
  overdueCount: number;
  total7Days: number;
  peakDayCount: number;
  activeWordCount: number;
  loadLevel: 'empty' | 'light' | 'moderate' | 'heavy';
  pacingAdviceVi: string;
}

function parseYmdUtcMs(rawKey?: string): number | null {
  if (typeof rawKey !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawKey.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const ms = Date.UTC(y, m - 1, d);
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return ms;
}

function formatDateKeyShort(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}`;
}

/**
 * Pure FSRS v5 7-day review load forecast (`Hôm nay`, `Ngày mai`, `T+2`..`T+6`).
 * Suspended cards are excluded; overdue cards (`srsDue < today`) are tallied in both
 * `overdueCount` and `days[0].count` (due today), and unscheduled cards (`!srsDue`) count toward today.
 */
export function buildFsrs7DayForecast(
  vocabList: readonly Pick<WordItem, 'srsDue' | 'suspended'>[],
  nowMs?: number
): Fsrs7DayForecast {
  const refDate =
    typeof nowMs === 'number' && Number.isFinite(nowMs) ? new Date(nowMs) : new Date();
  const todayKey = localDateKey(refDate);
  const todayUtcMs = parseYmdUtcMs(todayKey) ?? Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate());

  const labels = ['Hôm nay', 'Ngày mai', 'T+2', 'T+3', 'T+4', 'T+5', 'T+6'] as const;
  const days: FsrsForecastDay[] = labels.map((label, dayOffset) => {
    const dateKey = addDaysToDateKey(todayKey, dayOffset);
    return {
      dayOffset,
      dateKey,
      label,
      shortDate: formatDateKeyShort(dateKey),
      count: 0,
    };
  });

  let overdueCount = 0;
  let activeWordCount = 0;

  for (const item of vocabList) {
    if (!item || item.suspended) continue;
    activeWordCount += 1;

    if (!item.srsDue) {
      days[0].count += 1;
      continue;
    }

    const dueUtcMs = parseYmdUtcMs(item.srsDue);
    if (dueUtcMs === null) {
      days[0].count += 1;
      continue;
    }

    const diffDays = Math.round((dueUtcMs - todayUtcMs) / 86400000);
    if (diffDays < 0) {
      overdueCount += 1;
      days[0].count += 1;
    } else if (diffDays <= 6) {
      days[diffDays].count += 1;
    }
  }

  const todayCount = days[0].count;
  const total7Days = days.reduce((sum, d) => sum + d.count, 0);
  const peakDayCount = days.reduce((max, d) => (d.count > max ? d.count : max), 0);

  let loadLevel: Fsrs7DayForecast['loadLevel'] = 'light';
  let pacingAdviceVi =
    'Nhịp ôn 7 ngày tới rất nhẹ nhàng (chỉ khoảng 3–5 phút/ngày). Duy trì đều đặn mỗi ngày để khóa chặt trí nhớ dài hạn nhé!';

  if (activeWordCount === 0) {
    loadLevel = 'empty';
    pacingAdviceVi =
      'Chưa có từ nào trong Sổ từ FSRS v5. Lưu vài từ mới khi luyện đề hoặc nghe chép để hệ thống tự lên lịch ôn giúp bạn nhé.';
  } else if (total7Days === 0) {
    loadLevel = 'light';
    pacingAdviceVi =
      '7 ngày tới bạn chưa có thẻ nào đến hạn ôn — trí nhớ đang rất vững! Bạn có thể nạp thêm 5–10 từ mới mỗi ngày.';
  } else if (overdueCount >= 25 || todayCount >= 40) {
    loadLevel = 'heavy';
    pacingAdviceVi =
      'Hôm nay có nhiều thẻ dồn lại — đừng áp lực ôn hết một lúc nhé! Chia nhỏ 15–20 thẻ mỗi phiên (5–7 phút) để giữ nhịp nhẹ nhàng mà không bị ngợp.';
  } else if (total7Days >= 70 || peakDayCount >= 20) {
    loadLevel = 'moderate';
    pacingAdviceVi =
      'Khối lượng ôn 7 ngày tới ở mức vừa phải. Giữ nhịp 10–15 phút mỗi ngày sẽ giúp bạn quét gọn thẻ đến hạn mà vẫn nhẹ đầu.';
  }

  return {
    days,
    todayCount,
    overdueCount,
    total7Days,
    peakDayCount,
    activeWordCount,
    loadLevel,
    pacingAdviceVi,
  };
}

