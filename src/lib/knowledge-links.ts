import type {
  AiExamTargetLevel,
  ExamAttemptSummary,
} from '../types/exam.ts';
import type { StudyGoalTrack } from '../types/wordnest.ts';
import type {
  CustomQuestionFormat,
  GrammarPatternId,
  VocabTopicId,
} from './custom-question-bank-meta.ts';

export const PENDING_BUILDER_PRESET_KEY = 'wn_builder_preset_v1';
export const RETURN_TO_DRAFT_EXAM_KEY = 'wn_return_to_draft_exam_v1';
export const ACTIVE_JOURNEY_PRACTICE_STAGE_KEY = 'wn_active_journey_practice_stage_v1';
const RETURN_TO_DRAFT_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

export interface BuilderPracticePreset {
  reasonLabelVi: string;
  mode: 'market' | 'random';
  topics?: VocabTopicId[];
  grammars?: GrammarPatternId[];
  levelFilter?: 'all' | AiExamTargetLevel;
  formatFilter?: 'all' | CustomQuestionFormat;
  questionCount?: number;
  /** Optional link back to a 6-stage Game Journey node so completing the drill marks Node 3 done */
  journeyStageId?: string;
}

export interface ReturnToDraftExamContext {
  examId: string;
  examTitle: string;
  mode: 'tutor' | 'mock';
  questionId?: string;
  questionNumber?: number;
  savedAt: string;
}

interface SessionStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getSessionStorage(custom?: SessionStorageLike): SessionStorageLike | null {
  if (custom) return custom;
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export interface RoadmapWeekKnowledgeLink {
  partHintVi: string;
  milestoneExamId: string;
  milestoneExamLabel: string;
  targetScore: number;
  builderPreset: BuilderPracticePreset;
}

export interface TrackMilestoneStatus {
  targetScore: number;
  milestoneExamId: string;
  milestoneExamLabel: string;
  attemptsCount: number;
  bestEstimated990: number | null;
  achieved: boolean;
  adviceVi: string;
}

export function savePendingBuilderPreset(
  preset: BuilderPracticePreset,
  storage?: SessionStorageLike
): void {
  const s = getSessionStorage(storage);
  if (!s) return;
  try {
    s.setItem(PENDING_BUILDER_PRESET_KEY, JSON.stringify(preset));
  } catch {
    // ignore storage restrictions
  }
}

export function peekPendingBuilderPreset(storage?: SessionStorageLike): BuilderPracticePreset | null {
  const s = getSessionStorage(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(PENDING_BUILDER_PRESET_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BuilderPracticePreset>;
    if (!parsed || typeof parsed.reasonLabelVi !== 'string') return null;
    return {
      reasonLabelVi: parsed.reasonLabelVi,
      mode: parsed.mode === 'random' ? 'random' : 'market',
      topics: Array.isArray(parsed.topics) ? parsed.topics : undefined,
      grammars: Array.isArray(parsed.grammars) ? parsed.grammars : undefined,
      levelFilter: parsed.levelFilter || 'all',
      formatFilter: parsed.formatFilter || 'all',
      questionCount:
        typeof parsed.questionCount === 'number' && parsed.questionCount >= 10
          ? parsed.questionCount
          : 15,
      ...(typeof parsed.journeyStageId === 'string' && parsed.journeyStageId.trim()
        ? { journeyStageId: parsed.journeyStageId.trim() }
        : {}),
    };
  } catch {
    return null;
  }
}

export function clearPendingBuilderPreset(storage?: SessionStorageLike): void {
  const s = getSessionStorage(storage);
  if (!s) return;
  try {
    s.removeItem(PENDING_BUILDER_PRESET_KEY);
  } catch {
    // ignore storage restrictions
  }
}

export function consumePendingBuilderPreset(
  storage?: SessionStorageLike
): BuilderPracticePreset | null {
  const preset = peekPendingBuilderPreset(storage);
  if (preset) clearPendingBuilderPreset(storage);
  return preset;
}

export function saveReturnToDraftExam(
  ctx: Omit<ReturnToDraftExamContext, 'savedAt'> & { savedAt?: string },
  storage?: SessionStorageLike
): void {
  const s = getSessionStorage(storage);
  if (!s || !ctx.examId || isNonStandardExamId(ctx.examId)) return;
  try {
    const payload: ReturnToDraftExamContext = {
      examId: ctx.examId,
      examTitle: ctx.examTitle,
      mode: ctx.mode === 'mock' ? 'mock' : 'tutor',
      ...(ctx.questionId ? { questionId: ctx.questionId } : {}),
      ...(typeof ctx.questionNumber === 'number' && Number.isFinite(ctx.questionNumber)
        ? { questionNumber: ctx.questionNumber }
        : {}),
      savedAt: ctx.savedAt || new Date().toISOString(),
    };
    s.setItem(RETURN_TO_DRAFT_EXAM_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage restrictions
  }
}

export function loadReturnToDraftExam(
  storage?: SessionStorageLike
): ReturnToDraftExamContext | null {
  const s = getSessionStorage(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(RETURN_TO_DRAFT_EXAM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ReturnToDraftExamContext>;
    if (!parsed || typeof parsed.examId !== 'string' || !parsed.examId.trim()) return null;
    if (isNonStandardExamId(parsed.examId)) return null;
    const ts = Date.parse(parsed.savedAt || '');
    if (Number.isFinite(ts) && Date.now() - ts > RETURN_TO_DRAFT_TTL_MS) {
      s.removeItem(RETURN_TO_DRAFT_EXAM_KEY);
      return null;
    }
    return {
      examId: parsed.examId,
      examTitle: typeof parsed.examTitle === 'string' && parsed.examTitle ? parsed.examTitle : parsed.examId,
      mode: parsed.mode === 'mock' ? 'mock' : 'tutor',
      ...(typeof parsed.questionId === 'string' && parsed.questionId ? { questionId: parsed.questionId } : {}),
      ...(typeof parsed.questionNumber === 'number' && Number.isFinite(parsed.questionNumber)
        ? { questionNumber: parsed.questionNumber }
        : {}),
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function clearReturnToDraftExam(storage?: SessionStorageLike): void {
  const s = getSessionStorage(storage);
  if (!s) return;
  try {
    s.removeItem(RETURN_TO_DRAFT_EXAM_KEY);
  } catch {
    // ignore storage restrictions
  }
}

export function isNonStandardExamId(examId: string): boolean {
  const id = String(examId || '').trim().toLowerCase();
  if (!id) return true;
  return (
    id.startsWith('custom-') ||
    id.startsWith('toeic-custom-') ||
    id.startsWith('wn-custom-') ||
    id.startsWith('wn-mistake-') ||
    id.startsWith('mistake-') ||
    id.startsWith('boss-') ||
    id.startsWith('journey-')
  );
}

export function getTrackMilestoneTarget(track: StudyGoalTrack, weekNum = 1): {
  targetScore: number;
  milestoneExamId: string;
  milestoneExamLabel: string;
  targetLevel: AiExamTargetLevel;
} {
  switch (track) {
    case 'foundation':
      return {
        targetScore: 450,
        milestoneExamId: 'toeic-ai-450-t1-lc',
        milestoneExamLabel: 'Đề chuẩn TOEIC 450–550 · Bộ 1 (Nghe)',
        targetLevel: '450-550',
      };
    case 'toeic_550':
      return {
        targetScore: 550,
        milestoneExamId: weekNum <= 3 ? 'toeic-ai-450-t1-lc' : 'toeic-ai-450-t1-rc',
        milestoneExamLabel:
          weekNum <= 3
            ? 'Đề chuẩn TOEIC 450–550 · Bộ 1 (Nghe)'
            : 'Đề chuẩn TOEIC 450–550 · Bộ 1 (Đọc)',
        targetLevel: '450-550',
      };
    case 'toeic_750':
      return {
        targetScore: 750,
        milestoneExamId: weekNum >= 8 ? 'toeic-ai-750-t1-rc' : 'toeic-ai-600-t1-rc',
        milestoneExamLabel:
          weekNum >= 8
            ? 'Đề chuẩn TOEIC 750–850 · Bộ 1 (Đọc)'
            : 'Đề chuẩn TOEIC 600–700 · Bộ 1 (Đọc)',
        targetLevel: weekNum >= 8 ? '750-850' : '600-700',
      };
    case 'toeic_900':
      return {
        targetScore: 900,
        milestoneExamId: weekNum <= 4 ? 'toeic-ai-750-t1-rc' : 'toeic-ai-850-t1-rc',
        milestoneExamLabel:
          weekNum <= 4
            ? 'Đề chuẩn TOEIC 750–850 · Bộ 1 (Đọc)'
            : 'Đề chuẩn TOEIC 850–990 · Bộ 1 (Đọc)',
        targetLevel: weekNum <= 4 ? '750-850' : '850-990',
      };
    default:
      return {
        targetScore: 550,
        milestoneExamId: 'toeic-ai-450-t1-rc',
        milestoneExamLabel: 'Đề chuẩn TOEIC 450–550 · Bộ 1 (Đọc)',
        targetLevel: '450-550',
      };
  }
}

export function getRoadmapWeekKnowledgeLink(
  track: StudyGoalTrack,
  weekNum: number
): RoadmapWeekKnowledgeLink {
  const milestone = getTrackMilestoneTarget(track, weekNum);

  if (track === 'foundation') {
    const configs: Record<number, { partHintVi: string; preset: BuilderPracticePreset }> = {
      1: {
        partHintVi: 'Nền tảng phát âm & Thì cơ bản (Part 1 · Part 5)',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 1 · Thì động từ cơ bản & Đời sống',
          mode: 'market',
          topics: ['dining_food', 'office_hr'],
          grammars: ['tenses'],
          levelFilter: '450-550',
          formatFilter: 'part5',
          questionCount: 10,
        },
      },
      2: {
        partHintVi: 'Cấu trúc câu & Từ loại (Part 5)',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 2 · Từ loại & Giới từ cơ bản',
          mode: 'market',
          topics: ['dining_food', 'travel_hotel'],
          grammars: ['word_form', 'prepositions_conj'],
          levelFilter: '450-550',
          formatFilter: 'part5',
          questionCount: 10,
        },
      },
      3: {
        partHintVi: 'Nghe phản xạ hội thoại ngắn (Part 1–2)',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 3 · Nghe phản xạ câu hỏi ngắn',
          mode: 'random',
          levelFilter: '450-550',
          formatFilter: 'mini_listening',
          questionCount: 10,
        },
      },
      4: {
        partHintVi: 'Tổng ôn nền tảng trước khi thử đề chuẩn 450–550',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 4 · Tổng ôn nền tảng',
          mode: 'random',
          levelFilter: '450-550',
          formatFilter: 'all',
          questionCount: 15,
        },
      },
    };
    const picked = configs[weekNum] || configs[1];
    return {
      partHintVi: picked.partHintVi,
      milestoneExamId: milestone.milestoneExamId,
      milestoneExamLabel: milestone.milestoneExamLabel,
      targetScore: milestone.targetScore,
      builderPreset: picked.preset,
    };
  }

  if (track === 'toeic_550') {
    const configs: Record<number, { partHintVi: string; preset: BuilderPracticePreset }> = {
      1: {
        partHintVi: 'Trọng tâm Part 1 (Tranh) & Thì cơ bản Part 5',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 1 · Văn phòng & Các thì cơ bản',
          mode: 'market',
          topics: ['office_hr', 'health_service'],
          grammars: ['tenses'],
          levelFilter: '450-550',
          formatFilter: 'part5',
          questionCount: 15,
        },
      },
      2: {
        partHintVi: 'Trọng tâm Part 2 (Câu hỏi Wh-) & Từ loại Part 5',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 2 · Bẫy Từ loại (Word Form)',
          mode: 'market',
          topics: ['office_hr', 'finance_shopping'],
          grammars: ['word_form'],
          levelFilter: '450-550',
          formatFilter: 'part5',
          questionCount: 15,
        },
      },
      3: {
        partHintVi: 'Trọng tâm Part 3 & Giới từ / Liên từ Part 5',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 3 · Giới từ & Liên từ hay bẫy',
          mode: 'market',
          topics: ['office_hr', 'travel_hotel'],
          grammars: ['prepositions_conj'],
          levelFilter: '450-550',
          formatFilter: 'part5',
          questionCount: 15,
        },
      },
      4: {
        partHintVi: 'Trọng tâm Part 4 & Đoạn điền khuyết Part 6',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 4 · Điền đoạn văn Part 6',
          mode: 'market',
          topics: ['office_hr', 'health_service'],
          grammars: ['tenses', 'prepositions_conj'],
          levelFilter: '450-550',
          formatFilter: 'part6_cloze',
          questionCount: 15,
        },
      },
      5: {
        partHintVi: 'Trọng tâm Đọc hiểu đoạn đơn Part 7',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 5 · Đọc hiểu ngắn Part 7',
          mode: 'market',
          topics: ['health_service', 'finance_shopping'],
          grammars: ['word_form', 'prepositions_conj'],
          levelFilter: '450-550',
          formatFilter: 'part7_mini',
          questionCount: 15,
        },
      },
      6: {
        partHintVi: 'Chốt đích bằng Đề chuẩn TOEIC 450–550',
        preset: {
          reasonLabelVi: 'Bài luyện Tuần 6 · Tổng hợp trước khi thi đề chuẩn',
          mode: 'random',
          levelFilter: '450-550',
          formatFilter: 'all',
          questionCount: 20,
        },
      },
    };
    const picked = configs[weekNum] || configs[1];
    return {
      partHintVi: picked.partHintVi,
      milestoneExamId: milestone.milestoneExamId,
      milestoneExamLabel: milestone.milestoneExamLabel,
      targetScore: milestone.targetScore,
      builderPreset: picked.preset,
    };
  }

  if (track === 'toeic_750') {
    const isListeningWeek = weekNum === 1 || weekNum === 3;
    const isPart6Week = weekNum === 4;
    const isPart7Week = weekNum === 5 || weekNum === 6;
    const grammars: GrammarPatternId[] =
      weekNum === 2
        ? ['relative_clauses', 'conditionals_passive']
        : weekNum === 4
          ? ['prepositions_conj', 'tenses']
          : ['word_form', 'relative_clauses'];
    const topics: VocabTopicId[] =
      weekNum === 1
        ? ['finance_shopping', 'office_hr']
        : weekNum === 4
          ? ['travel_hotel', 'construction_tech']
          : ['finance_shopping', 'construction_tech', 'office_hr'];

    return {
      partHintVi: isListeningWeek
        ? 'Trọng tâm Nghe Part 2–3–4 (Bẫy đồng âm & Biểu đồ)'
        : isPart6Week
          ? 'Trọng tâm Part 6 (Chèn câu & Paraphrase)'
          : isPart7Week
            ? 'Trọng tâm Part 7 (Đọc kép & Câu hỏi NOT/TRUE)'
            : 'Trọng tâm Ngữ pháp nâng cao & Đề chuẩn 600–700',
      milestoneExamId: milestone.milestoneExamId,
      milestoneExamLabel: milestone.milestoneExamLabel,
      targetScore: milestone.targetScore,
      builderPreset: {
        reasonLabelVi: `Bài luyện Tuần ${weekNum} · Lộ trình TOEIC 750+`,
        mode: weekNum >= 6 ? 'random' : 'market',
        topics,
        grammars,
        levelFilter: milestone.targetLevel,
        formatFilter: isListeningWeek
          ? 'mini_listening'
          : isPart6Week
            ? 'part6_cloze'
            : isPart7Week
              ? 'part7_mini'
              : 'part5',
        questionCount: 15,
      },
    };
  }

  // toeic_900 (or fallback)
  return {
    partHintVi:
      weekNum <= 4
        ? 'Tối ưu tốc độ Part 5–6 & Hàm ý Part 3–4 (Mức 750–850)'
        : 'Suy luận chéo Triple Passages & Đề chuẩn 850–990',
    milestoneExamId: milestone.milestoneExamId,
    milestoneExamLabel: milestone.milestoneExamLabel,
    targetScore: milestone.targetScore,
    builderPreset: {
      reasonLabelVi: `Bài luyện Tuần ${weekNum} · Bứt phá ${milestone.targetLevel}`,
      mode: weekNum % 2 === 0 ? 'random' : 'market',
      topics: ['finance_shopping', 'construction_tech', 'office_hr'],
      grammars: ['conditionals_passive', 'relative_clauses', 'prepositions_conj'],
      levelFilter: milestone.targetLevel,
      formatFilter: weekNum === 2 || weekNum === 3 ? 'mini_listening' : weekNum >= 5 ? 'part7_mini' : 'all',
      questionCount: 20,
    },
  };
}

/**
 * Infers a targeted practice drill preset directly from a question or mistake
 * so learners can go: Wrong Question -> Explanation -> Practice 10 similar Qs -> Back to Standard Exam.
 */
export function inferPracticePresetFromQuestion(params: {
  questionNumber?: number;
  partLabel?: string;
  theoryTitle?: string;
  explanationVi?: string;
  skillTags?: string[];
  targetLevel?: AiExamTargetLevel;
  sourceLabel?: string;
}): BuilderPracticePreset {
  const hay = `${params.theoryTitle || ''} ${params.explanationVi || ''} ${params.partLabel || ''}`.toLowerCase();
  const tags = new Set(params.skillTags || []);
  const qNum = params.questionNumber || 0;

  const isListening =
    tags.has('toeic_part1') ||
    tags.has('toeic_part2') ||
    tags.has('toeic_part3') ||
    tags.has('toeic_part4') ||
    /part\s*[1-4]|listening|photograph|question-response|conversation|talk/i.test(params.partLabel || '');

  if (isListening) {
    return {
      reasonLabelVi: params.sourceLabel || `Củng cố Nghe phản xạ (từ Câu #${qNum || 'Nghe'})`,
      mode: 'random',
      levelFilter: params.targetLevel || 'all',
      formatFilter: 'mini_listening',
      questionCount: 10,
    };
  }

  let grammar: GrammarPatternId | null = null;
  let grammarLabel = '';

  if (/từ loại|word form|danh từ|tính từ|trạng từ|hậu tố|suffix/i.test(hay)) {
    grammar = 'word_form';
    grammarLabel = 'Từ loại (Word Form)';
  } else if (/giới từ|liên từ|despite|although|because|preposition|conjunction|từ nối/i.test(hay)) {
    grammar = 'prepositions_conj';
    grammarLabel = 'Giới từ & Liên từ';
  } else if (/mệnh đề quan hệ|relative|rút gọn|which|whom|whose/i.test(hay)) {
    grammar = 'relative_clauses';
    grammarLabel = 'Mệnh đề quan hệ';
  } else if (/bị động|điều kiện|đảo ngữ|passive|conditional|subjunctive|giả định/i.test(hay)) {
    grammar = 'conditionals_passive';
    grammarLabel = 'Bị động & Điều kiện';
  } else if (/thì|tense|quá khứ|tương lai|hiện tại hoàn thành|chia động từ|hòa hợp chủ/i.test(hay)) {
    grammar = 'tenses';
    grammarLabel = 'Các thì động từ';
  }

  const isPart6 = tags.has('toeic_part6') || (qNum >= 131 && qNum <= 146) || /part\s*6/i.test(params.partLabel || '');
  const isPart7 = tags.has('toeic_part7') || qNum >= 147 || /part\s*7/i.test(params.partLabel || '');

  if (grammar) {
    return {
      reasonLabelVi: `Luyện thêm 10 câu dạng ${grammarLabel}`,
      mode: 'market',
      topics: [],
      grammars: [grammar],
      levelFilter: params.targetLevel || 'all',
      formatFilter: isPart6 ? 'part6_cloze' : 'part5',
      questionCount: 10,
    };
  }

  if (isPart7) {
    return {
      reasonLabelVi: `Luyện thêm 10 câu Đọc hiểu ngắn Part 7`,
      mode: 'random',
      levelFilter: params.targetLevel || 'all',
      formatFilter: 'part7_mini',
      questionCount: 10,
    };
  }

  if (isPart6) {
    return {
      reasonLabelVi: `Luyện thêm 10 câu Điền đoạn văn Part 6`,
      mode: 'random',
      levelFilter: params.targetLevel || 'all',
      formatFilter: 'part6_cloze',
      questionCount: 10,
    };
  }

  return {
    reasonLabelVi: `Luyện củng cố 10 câu Part 5 cùng trình độ`,
    mode: 'random',
    levelFilter: params.targetLevel || 'all',
    formatFilter: 'part5',
    questionCount: 10,
  };
}

/**
 * Plain-Vietnamese explanation of how a topic vocabulary deck helps in actual TOEIC parts.
 */
export function getVocabDeckExamBenefitVi(deckId: string, shelf: string): string {
  if (deckId.startsWith('toeic-01-')) return 'Giúp làm chắc Part 1–2 & câu nền Part 5 (mốc 450–550)';
  if (deckId.startsWith('toeic-02-')) return 'Giúp xử lý bẫy nghe Part 2–3 & Part 5–6 (mốc 600–700)';
  if (deckId.startsWith('toeic-03-')) return 'Giúp tăng tốc đọc hiểu & câu hàm ý (mốc 750–850)';
  if (deckId.startsWith('toeic-04-')) return 'Giúp chinh phục từ vựng thương mại C1 (mốc 850–990)';
  if (deckId.includes('preposition')) return 'Trực tiếp gỡ bẫy Giới từ & Liên từ ở Part 5–6';
  if (deckId.includes('collocation')) return 'Nhìn cụm là chọn nhanh đáp án Part 5–6 dưới 15 giây';
  if (deckId.includes('office') || deckId.includes('hr')) return 'Xuất hiện dày đặc trong email & thông báo Part 3–4–7';
  if (deckId.includes('finance') || deckId.includes('contract')) return 'Gặp nhiều trong hóa đơn, hợp đồng Part 7 (đọc kép/ba)';
  if (deckId.includes('logistics') || deckId.includes('manufacturing')) return 'Cốt lõi cho bảng biểu lịch giao hàng Part 3–4–7';
  if (deckId.includes('customer') || deckId.includes('hospitality') || deckId.includes('meetings')) {
    return 'Hỗ trợ trực tiếp hội thoại dịch vụ & đặt lịch Part 2–3–7';
  }
  if (shelf === 'phrasal') return 'Giúp bắt nghĩa tự nhiên trong hội thoại Part 2–3 & Part 5';
  if (shelf === 'daily') return 'Xây nền từ vựng đời sống trước khi vào đề TOEIC 450+';
  return 'Bổ trợ trực tiếp cho bài nghe & đọc hiểu TOEIC';
}

/**
 * Evaluates a learner's real readiness against the standard TOEIC exam milestone
 * without ever lowering exam difficulty.
 */
export function evaluateTrackMilestoneStatus(
  track: StudyGoalTrack,
  examHistory: ExamAttemptSummary[],
  weekNum = 1
): TrackMilestoneStatus {
  const target = getTrackMilestoneTarget(track, weekNum);
  const standardAttempts = examHistory.filter(
    (h) => !isNonStandardExamId(h.examId) && h.totalCount >= 20
  );

  let bestEstimated990: number | null = null;
  for (const att of standardAttempts) {
    const ratio = att.totalCount > 0 ? att.correctCount / att.totalCount : 0;
    const est = Math.min(990, Math.max(10, Math.round((ratio * 990) / 5) * 5));
    if (bestEstimated990 === null || est > bestEstimated990) {
      bestEstimated990 = est;
    }
  }

  const achieved = bestEstimated990 !== null && bestEstimated990 >= target.targetScore;

  let adviceVi: string;
  if (bestEstimated990 === null) {
    adviceVi = `Học xong các bước của chặng, bấm vào ${target.milestoneExamLabel} để kiểm tra sức thật ở độ khó chuẩn.`;
  } else if (achieved) {
    adviceVi = `Bạn đã đạt ước tính ~${bestEstimated990}/990 trên đề chuẩn — vượt mốc ${target.targetScore}+! Có thể chuyển sang chặng hoặc mức đề cao hơn.`;
  } else {
    const gap = Math.max(5, target.targetScore - bestEstimated990);
    adviceVi = `Đề chuẩn gần nhất đạt ~${bestEstimated990}/990 (còn cách mốc ${target.targetScore}+ khoảng ${gap} điểm). Hãy ôn lại từ đã lưu và luyện thêm phần hay sai rồi quay lại chinh phục đề chuẩn này.`;
  }

  return {
    targetScore: target.targetScore,
    milestoneExamId: target.milestoneExamId,
    milestoneExamLabel: target.milestoneExamLabel,
    attemptsCount: standardAttempts.length,
    bestEstimated990,
    achieved,
    adviceVi,
  };
}
