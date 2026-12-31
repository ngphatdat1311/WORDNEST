import type {
  ExamAttemptSummary,
  ExamMistakeRecord,
  ExamPaper,
  ExamQuestion,
  PedagogyStyle,
  TeacherPersonaId,
  TeachingAction,
} from '../types/exam.ts';
import { resolveToeicPartId, TOEIC_PART_MAP } from './toeic-analytics.ts';

export {
  DEFAULT_TEACHER_SETTINGS,
  TEACHER_PERSONAS,
  type TeacherPersonaMeta,
} from './teacher-defaults.ts';

export function normalizeExamAnswer(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?]+$/g, '')
    .trim();
}

export function isQuestionAnswerCorrect(q: ExamQuestion, userAnswer: string): boolean {
  if (q.hasAnswerKey === false || !q.correctAnswer.trim()) return false;
  const cleanUser = normalizeExamAnswer(userAnswer);
  if (!cleanUser) return false;
  if (q.type === 'gap_fill') {
    const valid = q.acceptedAnswers?.length
      ? [q.correctAnswer, ...q.acceptedAnswers]
      : [q.correctAnswer];
    return valid.some((ans) => normalizeExamAnswer(ans) === cleanUser);
  }
  return normalizeExamAnswer(q.correctAnswer) === cleanUser;
}

export function convertRatioToIeltsBand(
  ratio: number,
  skill: 'reading' | 'listening' = 'reading'
): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  const eq40 = Math.round(clamped * 40);
  if (skill === 'listening') {
    // Official IELTS Listening 40-question band conversion
    if (eq40 >= 39) return 9.0;
    if (eq40 >= 37) return 8.5;
    if (eq40 >= 35) return 8.0;
    if (eq40 >= 32) return 7.5;
    if (eq40 >= 30) return 7.0;
    if (eq40 >= 26) return 6.5;
    if (eq40 >= 23) return 6.0;
    if (eq40 >= 18) return 5.5;
    if (eq40 >= 16) return 5.0;
    if (eq40 >= 13) return 4.5;
    if (eq40 >= 10) return 4.0;
    if (eq40 >= 6) return 3.5;
    if (eq40 >= 4) return 3.0;
    return eq40 > 0 ? 2.5 : 0;
  }
  // Standard IELTS Academic Reading band mapping (scaled from 40 questions)
  if (eq40 >= 39) return 9.0;
  if (eq40 >= 37) return 8.5;
  if (eq40 >= 35) return 8.0;
  if (eq40 >= 33) return 7.5;
  if (eq40 >= 30) return 7.0;
  if (eq40 >= 27) return 6.5;
  if (eq40 >= 23) return 6.0;
  if (eq40 >= 19) return 5.5;
  if (eq40 >= 15) return 5.0;
  if (eq40 >= 13) return 4.5;
  if (eq40 >= 10) return 4.0;
  if (eq40 >= 6) return 3.5;
  if (eq40 >= 4) return 3.0;
  return eq40 > 0 ? 2.5 : 0;
}

function interpolateEtsTable(raw100: number, anchors: ReadonlyArray<readonly [number, number]>): number {
  const x = Math.max(0, Math.min(100, raw100));
  for (let i = 0; i < anchors.length - 1; i++) {
    const [x0, y0] = anchors[i];
    const [x1, y1] = anchors[i + 1];
    if (x >= x0 && x <= x1) {
      const t = x1 === x0 ? 0 : (x - x0) / (x1 - x0);
      const val = y0 + t * (y1 - y0);
      return Math.max(5, Math.min(495, Math.round(val / 5) * 5));
    }
  }
  return 495;
}

// Non-linear ETS TOEIC 2020-2024 Listening & Reading calibration anchors (raw /100 -> scaled 5..495)
const ETS_LISTENING_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [0, 5], [7, 5], [15, 45], [25, 95], [35, 145], [45, 200],
  [55, 260], [65, 325], [75, 390], [85, 450], [93, 495], [100, 495],
];
const ETS_READING_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [0, 5], [10, 5], [20, 45], [30, 95], [40, 150], [50, 210],
  [60, 270], [70, 330], [80, 390], [90, 450], [97, 495], [100, 495],
];

export function convertRatioToToeicListeningScaled(ratio: number): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  return interpolateEtsTable(clamped * 100, ETS_LISTENING_ANCHORS);
}

export function convertRatioToToeicReadingScaled(ratio: number): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  return interpolateEtsTable(clamped * 100, ETS_READING_ANCHORS);
}

export function convertRatioToToeicScaled(ratio: number): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  return Math.max(
    10,
    Math.min(990, convertRatioToToeicListeningScaled(clamped) + convertRatioToToeicReadingScaled(clamped))
  );
}

/**
 * Identifies learner-assembled custom exams ("Đi chợ Tự lắp đề"),
 * mistake drills ("Ôn lỗi sai"), and local custom PDF exams.
 * Covers both canonical `wn-custom-` / `wn-mistake-` prefixes and legacy `custom-` / `mistake-`.
 */
export const MISTAKE_RESOLVE_TARGET_COUNT = 2;

export function extractCanonicalBankQuestionId(rawId: string): string | null {
  const trimmed = String(rawId || '').trim();
  if (!trimmed) return null;
  const sepIdx = trimmed.lastIndexOf('__');
  const candidate = sepIdx >= 0 ? trimmed.slice(sepIdx + 2) : trimmed;
  return /^(?:bank-|mini-lc-bank-)[a-z0-9-]+$/i.test(candidate) ? candidate : null;
}

/**
 * Updates Mistake Notebook progress when a learner answers previously missed questions correctly
 * during a follow-up exam retry, custom practice session, or mistake drill.
 * A mistake is marked `resolvedAt` once answered correctly >= MISTAKE_RESOLVE_TARGET_COUNT (2) times.
 */
export function applyMistakeResolution(
  mistakes: readonly ExamMistakeRecord[],
  correctQuestionIds: readonly string[],
  opts?: { examId?: string; isMistakeDrill?: boolean; nowIso?: string }
): {
  nextMistakes: ExamMistakeRecord[];
  newlyResolvedCount: number;
  progressedCount: number;
} {
  if (!mistakes.length || !correctQuestionIds.length) {
    return { nextMistakes: [...mistakes], newlyResolvedCount: 0, progressedCount: 0 };
  }
  const correctSet = new Set<string>();
  const correctBankSet = new Set<string>();
  for (const rawId of correctQuestionIds) {
    const clean = String(rawId || '').trim();
    if (!clean) continue;
    correctSet.add(clean);
    const canonical = extractCanonicalBankQuestionId(clean);
    if (canonical) correctBankSet.add(canonical);
  }
  if (correctSet.size === 0) {
    return { nextMistakes: [...mistakes], newlyResolvedCount: 0, progressedCount: 0 };
  }
  const nowIso = opts?.nowIso || new Date().toISOString();
  const examId = opts?.examId ? String(opts.examId).trim() : '';
  const isCustomContext = Boolean(opts?.isMistakeDrill || !examId || isCustomExamPaper({ id: examId }));

  let newlyResolvedCount = 0;
  let progressedCount = 0;

  const nextMistakes = mistakes.map((m) => {
    const directMatch = correctSet.has(m.questionId);
    const canonicalBankId = isCustomContext ? extractCanonicalBankQuestionId(m.questionId) : null;
    const bankMatch = Boolean(canonicalBankId && correctBankSet.has(canonicalBankId));
    if (!directMatch && !bankMatch) return m;
    if (!isCustomContext && m.examId !== examId) return m;

    const prevCount =
      typeof m.resolvedCorrectCount === 'number' && Number.isFinite(m.resolvedCorrectCount)
        ? Math.max(0, Math.round(m.resolvedCorrectCount))
        : 0;
    const nextCount = Math.min(99, prevCount + 1);
    const wasResolved = Boolean(m.resolvedAt);
    const nextResolvedAt =
      m.resolvedAt || (nextCount >= MISTAKE_RESOLVE_TARGET_COUNT ? nowIso : undefined);

    progressedCount++;
    if (!wasResolved && nextResolvedAt) {
      newlyResolvedCount++;
    }
    return {
      ...m,
      resolvedCorrectCount: nextCount,
      ...(nextResolvedAt ? { resolvedAt: nextResolvedAt } : {}),
    };
  });

  return { nextMistakes, newlyResolvedCount, progressedCount };
}

export function isCustomExamPaper(exam: { id: string; isCustomPdf?: boolean } | null | undefined): boolean {
  if (!exam) return false;
  const id = exam.id || '';
  return Boolean(
    exam.isCustomPdf ||
      id.startsWith('wn-custom-') ||
      id.startsWith('wn-mistake-') ||
      id.startsWith('custom-') ||
      id.startsWith('mistake-')
  );
}

export function gradeExamAttempt(params: {
  exam: ExamPaper;
  answers: Record<string, string>;
  mode: 'tutor' | 'mock';
  durationSec: number;
  /** Optional cap on how many leading questions may copy static `explanationVi` into `examMistakes` (e.g. 15 for Free tier). */
  maxExplanations?: number | null;
}): {
  summary: ExamAttemptSummary;
  mistakes: ExamMistakeRecord[];
  perQuestionCorrect: Record<string, boolean>;
} {
  const { exam, answers, mode, durationSec, maxExplanations } = params;
  let correctCount = 0;
  const skillBreakdown: Record<string, { correct: number; total: number }> = {};
  const mistakes: ExamMistakeRecord[] = [];
  const perQuestionCorrect: Record<string, boolean> = {};
  const nowIso = new Date().toISOString();
  const hasExplLimit = typeof maxExplanations === 'number' && Number.isFinite(maxExplanations);

  let keyedCount = 0;
  let answeredCount = 0;
  for (let idx = 0; idx < exam.questions.length; idx++) {
    const q = exam.questions[idx];
    const questionOrder = idx + 1;
    const hasKey = q.hasAnswerKey !== false && Boolean(q.correctAnswer.trim());
    const userAns = (answers[q.id] || '').trim();
    if (userAns.length > 0) {
      answeredCount++;
    }
    if (!hasKey) {
      continue;
    }
    keyedCount++;
    const ok = isQuestionAnswerCorrect(q, userAns);
    perQuestionCorrect[q.id] = ok;
    if (ok) {
      correctCount++;
    } else {
      const explLocked = hasExplLimit && questionOrder > (maxExplanations as number);
      mistakes.push({
        id: `m_${exam.id}_${q.id}_${Date.now().toString(36)}`,
        examId: exam.id,
        examTitle: exam.title,
        track: exam.track,
        questionId: q.id,
        questionNumber: q.number,
        prompt: q.prompt,
        userAnswer: userAns || '(Bỏ trống)',
        correctAnswer: q.correctAnswer,
        skillTags: q.skillTags,
        explanationVi: explLocked ? '' : q.explanationVi.replace(/<\/?en>/g, ''),
        createdAt: nowIso,
      });
    }

    for (const tag of q.skillTags) {
      if (!skillBreakdown[tag]) {
        skillBreakdown[tag] = { correct: 0, total: 0 };
      }
      skillBreakdown[tag].total += 1;
      if (ok) skillBreakdown[tag].correct += 1;
    }

    // Record exact TOEIC Part 1..7 accuracy for 7-Part weakness analytics (Đợt 18)
    if (exam.track === 'toeic_lr') {
      const partId = resolveToeicPartId({
        number: q.number,
        partLabel: q.partLabel,
        skillTags: q.skillTags,
        examId: exam.id,
      });
      if (partId) {
        const partTag = TOEIC_PART_MAP[partId].skillTag;
        if (!q.skillTags.includes(partTag)) {
          if (!skillBreakdown[partTag]) {
            skillBreakdown[partTag] = { correct: 0, total: 0 };
          }
          skillBreakdown[partTag].total += 1;
          if (ok) skillBreakdown[partTag].correct += 1;
        }
      }
    }
  }

  const unkeyed = keyedCount === 0;
  const totalCount = keyedCount > 0 ? keyedCount : exam.questions.length;
  const ratio = keyedCount > 0 ? correctCount / keyedCount : 0;
  const isToeicListeningOnly =
    exam.track === 'toeic_lr' &&
    (exam.skill === 'listening' ||
      exam.questions.every((q) => /part\s*[1-4]\b|listening/i.test(q.partLabel)));
  const isToeicReadingOnly =
    exam.track === 'toeic_lr' &&
    !isToeicListeningOnly &&
    (exam.skill === 'reading' ||
      exam.questions.every((q) => !/part\s*[1-4]\b|listening/i.test(q.partLabel)));
  const numericScore =
    unkeyed
      ? 0
      : exam.track === 'ielts_academic'
        ? convertRatioToIeltsBand(ratio, exam.skill === 'listening' ? 'listening' : 'reading')
        : isToeicListeningOnly
          ? convertRatioToToeicListeningScaled(ratio)
          : isToeicReadingOnly
            ? convertRatioToToeicReadingScaled(ratio)
            : convertRatioToToeicScaled(ratio);
  const scoreLabel =
    unkeyed
      ? `Đã hoàn thành ${answeredCount}/${exam.questions.length} câu (Chưa có key tự chấm)`
      : exam.track === 'ielts_academic'
        ? `Band ${numericScore.toFixed(1)}`
        : isToeicListeningOnly
          ? `TOEIC Listening ~${numericScore}/495`
          : isToeicReadingOnly
            ? `TOEIC Reading ~${numericScore}/495`
            : `TOEIC ~${numericScore}/990`;

  const summary: ExamAttemptSummary = {
    id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    examId: exam.id,
    examTitle: exam.title,
    track: exam.track,
    mode,
    correctCount,
    totalCount,
    answeredCount,
    unkeyed: unkeyed || undefined,
    scoreLabel,
    numericScore,
    durationSec: Math.max(1, Math.round(durationSec)),
    skillBreakdown,
    completedAt: nowIso,
  };

  return { summary, mistakes, perQuestionCorrect };
}

/**
 * Extracts a quoted or English target word/phrase that the learner is asking about
 * (e.g., "Từ soaring land prices nghĩa là gì?" -> "soaring land prices").
 */
const VI_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const VI_UNACCENTED_STOPWORDS = new Set([
  'tu', 'cum', 'cau', 'chu', 'nghia', 'la', 'gi', 'vay', 'thay', 'oi', 'nha', 'nhe',
  'dich', 'giup', 'em', 'minh', 'voi', 'cho', 'hoi', 'xem', 'giai', 'thich', 'sang',
  'tieng', 'viet', 'dap', 'an', 'dung', 'sai', 'noi', 'thang', 'ra', 'di', 'sao',
  'khong', 'ko', 'duoc', 'dc', 'nay', 'kia', 'day', 'tai', 'vi', 'ban', 'chot', 'luon',
  'what', 'does', 'mean', 'meaning', 'of', 'the', 'is', 'in', 'vietnamese',
]);

export function extractQueriedEnglishTerm(studentMessage?: string): string | null {
  if (!studentMessage) return null;
  const quoted = studentMessage.match(/["'“”‘’`]([^"'“”‘’`]{2,80})["'“”‘’`]/);
  if (quoted && /[A-Za-z]{2,}/.test(quoted[1]) && !VI_DIACRITIC_RE.test(quoted[1])) {
    return quoted[1].trim();
  }
  // Tokenize BEFORE filtering so Vietnamese words with diacritics are dropped whole,
  // never shredded into consonant gibberish like "p n ng l g N i th ng ra i"!
  const rawTokens = studentMessage
    .replace(/[?!.,;:()[\]{}]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const englishTokens: string[] = [];
  for (const tok of rawTokens) {
    if (VI_DIACRITIC_RE.test(tok)) continue;
    if (!/^[A-Za-z][A-Za-z'\-]{1,}$/.test(tok)) continue;
    const low = tok.toLowerCase();
    if (VI_UNACCENTED_STOPWORDS.has(low)) continue;
    // Must contain at least one English vowel
    if (!/[aeiouy]/i.test(low)) continue;
    englishTokens.push(tok);
  }
  if (englishTokens.length === 0) return null;
  const joined = englishTokens.join(' ').trim();
  return joined.length >= 2 ? joined.slice(0, 70) : null;
}

/**
 * Deterministic Offline Smart Coach that produces rich on-paper teaching actions
 * and context-aware conversational replies (greetings, vocabulary lookup, translation,
 * grammar/theory, trap analysis, progressive non-repeating hints, and full explanations)
 * with zero repetitive canned loops even before Gemini / Antigravity Local is connected.
 */
export function buildOfflineTeachingActions(params: {
  question: ExamQuestion;
  pedagogy: PedagogyStyle;
  trigger: 'proactive_enter' | 'proactive_stuck' | 'after_answer' | 'student_ask' | 'review';
  userAnswer?: string;
  studentMessage?: string;
  personaId?: TeacherPersonaId;
  chatHistory?: Array<{ role: string; text: string }>;
  vocabHighlights?: ExamPaper['vocabHighlights'];
  translatedTerm?: { term: string; vi: string };
  translatedPromptVi?: string;
  translatedEvidenceVi?: string;
  examMeta?: {
    title?: string;
    track?: ExamPaper['track'];
    skill?: ExamPaper['skill'] | 'full';
    durationMin?: number;
    totalQuestions?: number;
  };
}): { actions: TeachingAction[]; summaryText: string; replyChips: string[] } {
  const {
    question,
    pedagogy,
    trigger,
    userAnswer,
    studentMessage,
    chatHistory = [],
    vocabHighlights = [],
    translatedTerm,
    translatedPromptVi,
    translatedEvidenceVi,
    examMeta,
  } = params;
  const actions: TeachingAction[] = [];

  const qAnchor = `q_${question.id}`;
  const evAnchor = question.evidenceAnchorId;
  const msg = (studentMessage || '').trim();
  const msgLower = msg.toLowerCase();

  if (trigger === 'proactive_enter') {
    if (question.partTipVi) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
      if (question.trapQuote) {
        actions.push({
          type: 'underline',
          anchorId: qAnchor,
          quote: question.trapQuote,
          style: 'wavy',
          color: 'accent',
        });
      }
      const huyTip = `Rồi sang dạng mới nè bạn! ${question.partTipVi} Bạn thử liếc nhanh câu ${question.number} xem thấy cụm nào đáng ngờ chưa?`;
      actions.push({ type: 'speak', text: huyTip });
      return {
        actions,
        summaryText: huyTip,
        replyChips: ['Cô chỉ mình vùng dẫn chứng đi', 'Câu này có bẫy gì không cô?', 'Để mình tự làm thử'],
      };
    }
    if (question.trapQuote) {
      const tip = `Ê khoan nha, câu ${question.number} mình gạch nhẹ cụm "${question.trapQuote}" đó — bạn đọc kỹ chỗ này coi đề có đang gài mình không ha?`;
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
      actions.push({
        type: 'underline',
        anchorId: qAnchor,
        quote: question.trapQuote,
        style: 'wavy',
        color: 'accent',
      });
      actions.push({ type: 'speak', text: tip });
      return {
        actions,
        summaryText: tip,
        replyChips: ['Gài chỗ nào vậy cô?', 'À mình thấy rồi!', 'Chữa kỹ câu này đi'],
      };
    }
    return { actions: [], summaryText: '', replyChips: [] };
  }

  if (trigger === 'proactive_stuck') {
    if (evAnchor) {
      actions.push({ type: 'scroll_to', anchorId: evAnchor });
      actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'encouraging' });
      if (question.evidenceQuote) {
        actions.push({
          type: 'highlight',
          anchorId: evAnchor,
          quote: question.evidenceQuote,
          color: 'gold',
          label: `Soi chỗ này (Câu ${question.number})`,
        });
      }
    } else {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
    }
    const text = `Ủa thấy bạn hơi khựng ở câu ${question.number} đúng không? Đừng dịch hết cả đoạn cho rối nha — nhìn đúng chỗ mình vừa tô kìa: ${question.socraticHintVi}`;
    actions.push({ type: 'speak', text });
    return {
      actions,
      summaryText: text,
      replyChips: ['À mình hiểu hướng rồi!', 'Vẫn hơi cấn, giải thích thêm đi cô', 'Chốt đáp án luôn đi'],
    };
  }

  if (trigger === 'after_answer' && userAnswer) {
    // Custom PDF questions without an answer key must NEVER be falsely marked wrong!
    if (question.hasAnswerKey === false || !question.correctAnswer.trim()) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'thinking' });
      const discuss = `Ok mình thấy bạn chọn ${userAnswer} ở câu ${question.number} rồi nè! Đề PDF này chưa nhập đáp án chuẩn — bạn muốn mình đọc trang đề bên trái rồi phân tích xem chọn ${userAnswer} có chắc kèo không?`;
      actions.push({ type: 'speak', text: discuss });
      return {
        actions,
        summaryText: discuss,
        replyChips: ['Cô đọc đề phân tích giúp mình!', 'Mình chỉ đang phân vân thôi'],
      };
    }

    const ok = isQuestionAnswerCorrect(question, userAnswer);
    if (ok) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'celebrating' });
      actions.push({
        type: 'circle',
        anchorId: question.type === 'gap_fill' ? qAnchor : `${qAnchor}_opt_${question.correctAnswer}`,
        color: 'green',
      });
      const praise = `Ừa chuẩn bài luôn câu ${question.number}! Bạn chọn ${userAnswer} là bắt trúng mạch rồi đó — sang tiếp câu sau không hay muốn mình nói kỹ hơn lý do?`;
      actions.push({ type: 'speak', text: praise });
      return {
        actions,
        summaryText: praise,
        replyChips: ['Nói kỹ hơn lý do đi cô', 'Ok chốt, qua câu tiếp!'],
      };
    }

    if (pedagogy === 'socratic') {
      if (evAnchor) {
        actions.push({ type: 'scroll_to', anchorId: evAnchor });
        actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'thinking' });
        if (question.evidenceQuote) {
          actions.push({
            type: 'highlight',
            anchorId: evAnchor,
            quote: question.evidenceQuote,
            color: 'gold',
            label: 'Nhìn lại chỗ này',
          });
        }
      } else {
        actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'thinking' });
      }
      if (question.type !== 'gap_fill') {
        actions.push({ type: 'strikethrough', anchorId: `${qAnchor}_opt_${userAnswer}` });
      }
      const nudge = `Khoan khoan, bình tĩnh nha bạn! Chọn ${userAnswer} là dính bẫy nhẹ ở câu ${question.number} rồi. ${question.socraticHintVi}`;
      actions.push({ type: 'speak', text: nudge });
      return {
        actions,
        summaryText: nudge,
        replyChips: ['À mình thấy bẫy rồi, để chọn lại!', 'Ủa sao lại sai vậy cô?', 'Cô chốt đáp án luôn đi'],
      };
    }
  }

  // ── Smart Intent Routing for student_ask (never repeats the same canned line!) ──
  if (trigger === 'student_ask') {
    const prevTeacherTexts = chatHistory
      .filter((m) => m.role === 'teacher')
      .map((m) => m.text);
    const alreadySpokeHint = prevTeacherTexts.some(
      (t) => t.includes(question.socraticHintVi.slice(0, 28)) || t.includes('khoanh vùng trên đề')
    );
    const alreadySpokeTheory = prevTeacherTexts.some(
      (t) =>
        (question.theoryTitle && t.includes(question.theoryTitle)) ||
        t.includes('Công thức nhớ nhanh')
    );
    const alreadySpokeFull = prevTeacherTexts.some((t) =>
      t.includes(question.explanationVi.slice(0, 28))
    );

    const asksHintOnly =
      /gợi ý|đừng nói đáp án|không lộ|không nói đáp án|hint|hướng làm/i.test(msgLower);
    const asksDirectAnswer =
      !asksHintOnly && /chốt|đáp án|chữa|kết quả|nói thẳng|giải thích kỹ/i.test(msgLower);

    // 1. Greeting / acknowledgement / social chat
    const isPureGreeting =
      Boolean(msg) &&
      /^(chào|hello|hi|hey|alo|cô ơi|cô my ơi|thầy ơi|ê cô|ê thầy|cảm ơn|cam on|thanks|thank you|ok|oke|okay|được rồi|hiểu rồi|rõ rồi|tuyệt|hay quá|sang câu sau|qua câu tiếp)\b/i.test(
        msgLower
      ) && msg.length <= 45;
    if (isPureGreeting) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
      const isThanksOrDone = /cảm ơn|cam on|thanks|hiểu rồi|rõ rồi|sang câu|qua câu|tuyệt|hay quá/i.test(
        msgLower
      );
      const reply = isThanksOrDone
        ? `Quá ngon luôn! Chốt xong câu ${question.number} rồi thì bạn bấm chuyển qua câu tiếp theo đi, đụng câu nào khó lại gọi mình nha.`
        : `Chào bạn nha! Mình đang ngồi ngay cạnh ở câu ${question.number} đây. Bạn muốn mình dịch câu hỏi, tra nghĩa từ khó, chỉ mẹo làm hay gợi ý vùng dẫn chứng nào?`;
      actions.push({ type: 'speak', text: reply });
      return {
        actions,
        summaryText: reply,
        replyChips: [
          'Dịch câu này giúp mình',
          'Chỉ mình vùng dẫn chứng đi',
          'Cho mình công thức câu này',
        ],
      };
    }

    // 1.5. Exam overview / structure / time allocation / strategy ("giới thiệu đề thi, các phần và phân bổ thời gian")
    const asksExamOverview =
      /giới thiệu|cấu trúc|các phần|phân bổ|thời gian|chiến thuật|mẹo làm bài|cách làm đề|bao nhiêu câu|bao nhiêu phút|trước khi làm/i.test(
        msgLower
      );
    if (asksExamOverview) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
      const title = examMeta?.title || 'bộ đề luyện thi này';
      const totalQ = examMeta?.totalQuestions || 100;
      const dur = examMeta?.durationMin || (examMeta?.skill === 'listening' ? 45 : 75);
      const isListening =
        examMeta?.skill === 'listening' || /part\s*[1-4]\b|listening/i.test(question.partLabel || '');
      const isIelts = examMeta?.track === 'ielts_academic';

      const overviewReply = isIelts
        ? [
            `📋 **Giới thiệu nhanh ${title}** (${totalQ} câu · ${dur} phút):`,
            `• **Passage 1 (Câu 1–13 · ~15 phút):** Dễ nhất, tập trung ăn trọn điểm bằng Scanning từ khóa (tên riêng, năm, con số).`,
            `• **Passage 2 (Câu 14–26 · ~20 phút):** Độ khó trung bình — ưu tiên làm Gap Fill / MCQ trước, Matching Headings làm sau khi đã đọc lướt.`,
            `• **Passage 3 (Câu 27–40 · ~25 phút):** Học thuật sâu nhất — chú ý bẫy cực đoan (\`all\`, \`only\`, \`never\`) ở câu TFNG / YNNG.`,
            `💡 *Mẹo:* Không kẹt quá 90 giây ở 1 câu; cắm cờ 🚩 rồi quay lại sau. *(Nâng cấp gói Gia Sư Pro hoặc gắn Khóa Gemini cá nhân ở gói Tự Học để trao đổi chi tiết cùng Cô My nhé!)*`,
          ].join('\n\n')
        : isListening
          ? [
              `🎧 **Giới thiệu nhanh ${title}** (${totalQ} câu · ${dur} phút — Audio chạy liên tục):`,
              `• **Part 1 (Câu 1–6 · ~3 phút):** Mô tả tranh — nghe kỹ động từ chính (\`V-ing\` / \`be + V3\`), loại bẫy tranh không người.`,
              `• **Part 2 (Câu 7–31 · ~9 phút):** Hỏi–Đáp 3 lựa chọn (A/B/C) — bắt ngay từ để hỏi đầu câu (\`Who/Where/When/Why/How\`), cẩn thận bẫy lặp từ đồng âm.`,
              `• **Part 3 (Câu 32–70 · ~17 phút):** 13 đoạn hội thoại (3 câu/đoạn) — **tận dụng thời gian đọc Directions & khoảng nghỉ 8 giây để đọc trước 3 câu hỏi tiếp theo!**`,
              `• **Part 4 (Câu 71–100 · ~16 phút):** 10 bài nói ngắn (3 câu/bài) — áp dụng y hệt kỹ thuật đọc trước câu hỏi và bắt từ paraphrase.`,
              `💡 *Lưu ý âm thanh:* Một số bộ đề Listening tách thành từng track ngắn nối tiếp (VD: 54 track cho 100 câu) — trình phát sẽ **tự động chuyển tiếp** sang track kế tiếp khi hết track. *(Nâng cấp gói Gia Sư Pro hoặc gắn Khóa Gemini cá nhân ở gói Tự Học để trao đổi chi tiết cùng Cô My nhé!)*`,
            ].join('\n\n')
          : [
              `📖 **Giới thiệu nhanh ${title}** (${totalQ} câu · ${dur} phút):`,
              `• **Part 5 (Câu 101–130 · 10–12 phút):** 30 câu Ngữ pháp & Từ vựng — trung bình ~20 giây/câu; câu từ loại nhìn 4 đáp án chốt trong 5 giây.`,
              `• **Part 6 (Câu 131–146 · 8–10 phút):** 4 bài điền đoạn văn — đọc cả câu trước & sau chỗ trống, đặc biệt là 4 câu điền cả câu.`,
              `• **Part 7 (Câu 147–200 · 53–55 phút):** 54 câu Đọc hiểu (đoạn đơn → đoạn đôi → đoạn ba) — trung bình ~1 phút/câu; đọc câu hỏi trước rồi Scan từ khóa trong bài.`,
              `💡 *Mẹo phân bổ:* Không vượt quá mốc **22 phút** khi xong Part 5–6 để giữ đủ sức cho bài đôi/ba cuối Part 7. *(Nâng cấp gói Gia Sư Pro hoặc gắn Khóa Gemini cá nhân ở gói Tự Học để trao đổi chi tiết cùng Cô My nhé!)*`,
            ].join('\n\n');

      actions.push({ type: 'speak', text: overviewReply });
      return {
        actions,
        summaryText: overviewReply,
        replyChips: [
          'Mẹo ăn điểm nhanh Part 1–2',
          'Bắt đầu làm câu 1 luôn cô!',
          'Dịch câu hỏi giúp mình',
        ],
      };
    }

    // 2. Vocabulary meaning lookup ("Từ X nghĩa là gì?", "X là gì?")
    const asksVocab = /nghĩa là gì|là gì|meaning|từ này|cụm này|giải thích từ|giải thích lại từ/i.test(
      msgLower
    );
    if (asksVocab) {
      actions.push({ type: 'move_avatar', anchorId: evAnchor || qAnchor, emotion: 'explaining' });
      const queriedTerm = translatedTerm?.term || extractQueriedEnglishTerm(msg);
      const vocabHit = queriedTerm
        ? vocabHighlights.find(
            (v) =>
              v.word.toLowerCase() === queriedTerm.toLowerCase() ||
              v.word.toLowerCase().includes(queriedTerm.toLowerCase()) ||
              queriedTerm.toLowerCase().includes(v.word.toLowerCase())
          )
        : vocabHighlights[0];

      if (vocabHit) {
        const reply = `Từ <en>${vocabHit.word}</en> đọc là ${vocabHit.phonetic || ''}, nghĩa tiếng Việt là ${vocabHit.meaning}. Ví dụ trong ngữ cảnh: <en>${vocabHit.example}</en>. Bạn thấy áp vào câu ${question.number} dễ hiểu hơn chưa?`;
        actions.push({ type: 'speak', text: reply });
        return {
          actions,
          summaryText: reply,
          replyChips: ['À hiểu nghĩa rồi!', 'Dịch luôn cả câu hỏi đi cô', 'Chốt đáp án câu này'],
        };
      }
      if (translatedTerm?.term && translatedTerm.vi) {
        const reply = `Cụm <en>${translatedTerm.term}</en> nghĩa tiếng Việt là "${translatedTerm.vi}" nha bạn! Áp nghĩa này vào câu ${question.number}${question.evidenceQuote ? `, đối chiếu với đoạn <en>${question.evidenceQuote}</en>` : ''} là thấy rõ ý tác giả ngay đó.`;
        actions.push({ type: 'speak', text: reply });
        return {
          actions,
          summaryText: reply,
          replyChips: ['Dịch cả câu dẫn chứng đi cô', 'Chốt đáp án luôn đi'],
        };
      }
      const fallbackVocab = question.trapQuote || question.evidenceQuote;
      const reply = fallbackVocab
        ? `Ở câu ${question.number}, cụm từ khóa quan trọng nhất là <en>${fallbackVocab}</en>. ${question.socraticHintVi}`
        : `Bạn gõ rõ từ tiếng Anh muốn hỏi (ví dụ: "Từ resilience nghĩa là gì?") hoặc bôi đen thẳng chữ đó trên đề để mình dịch ngay cho bạn nhé!`;
      actions.push({ type: 'speak', text: reply });
      return {
        actions,
        summaryText: reply,
        replyChips: ['Dịch câu này giúp mình', 'Chốt đáp án luôn đi'],
      };
    }

    // 3. Translation request ("Dịch câu này", "Dịch đoạn này")
    const asksTranslate = /\bdịch\b|translate|tiếng việt/i.test(msgLower);
    if (asksTranslate) {
      if (evAnchor) {
        actions.push({ type: 'scroll_to', anchorId: evAnchor });
        actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'explaining' });
        if (question.evidenceQuote) {
          actions.push({
            type: 'highlight',
            anchorId: evAnchor,
            quote: question.evidenceQuote,
            color: 'gold',
            label: `Câu dẫn chứng (Câu ${question.number})`,
          });
        }
      } else {
        actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
      }
      const parts: string[] = [];
      if (translatedPromptVi) {
        parts.push(`Câu hỏi số ${question.number} dịch thoáng là: "${translatedPromptVi}".`);
      }
      if (translatedEvidenceVi && question.evidenceQuote) {
        parts.push(
          `Còn câu dẫn chứng trong bài có ý là: "${translatedEvidenceVi}".`
        );
      }
      const reply =
        parts.length > 0
          ? `${parts.join(' ')} Nghe qua bản dịch là bạn thấy khớp hay lệch với đáp án nào chưa?`
          : `Ý chính của câu ${question.number} nằm ở chỗ này nè: ${question.socraticHintVi}`;
      actions.push({ type: 'speak', text: reply });
      return {
        actions,
        summaryText: reply,
        replyChips: ['À mình thấy rồi!', 'Chỉ rõ bẫy câu này đi cô', 'Chốt đáp án luôn đi'],
      };
    }

    // 4. Grammar / Theory / Formula / Strategy question
    const asksTheory = /công thức|ngữ pháp|lý thuyết|mẹo|cách làm|dạng bài|quy tắc|phân biệt/i.test(
      msgLower
    );
    if (asksTheory) {
      actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
      if (question.theoryTitle && question.theoryFormula) {
        actions.push({
          type: 'theory_card',
          anchorId: qAnchor,
          title: question.theoryTitle,
          formula: question.theoryFormula,
          example: question.theoryExample,
        });
        const reply = `Công thức nhớ nhanh cho câu ${question.number} là ${question.theoryTitle}: ${question.theoryFormula}${question.theoryExample ? ` Ví dụ: ${question.theoryExample}.` : ''} Mình vừa ghim bảng công thức lên đề cho bạn xem lại rồi đó!`;
        actions.push({ type: 'speak', text: reply });
        return {
          actions,
          summaryText: reply,
          replyChips: ['Dễ hiểu ghê! Giờ chốt câu này đi', 'Dịch câu dẫn chứng giúp mình'],
        };
      }
      if (question.partTipVi) {
        const reply = `Mẹo thực chiến cho dạng này nè bạn: ${question.partTipVi} Áp thẳng vào câu ${question.number} là lọc đáp án siêu nhanh luôn!`;
        actions.push({ type: 'speak', text: reply });
        return {
          actions,
          summaryText: reply,
          replyChips: ['Thử áp vào câu này đi cô', 'Chốt đáp án luôn cho mình'],
        };
      }
    }

    // 5. Trap / Why wrong / Specific option inquiry ("bẫy chỗ nào", "tại sao sai", "gài chỗ nào")
    const asksTrap = /bẫy|gài|tại sao|vì sao|sai chỗ|sao lại|khác gì|phân vân/i.test(msgLower);

    if (asksTrap && !asksDirectAnswer && question.trapQuote && !alreadySpokeTheory) {
      actions.push({ type: 'move_avatar', anchorId: evAnchor || qAnchor, emotion: 'thinking' });
      actions.push({
        type: 'underline',
        anchorId: qAnchor,
        quote: question.trapQuote,
        style: 'wavy',
        color: 'red',
      });
      if (evAnchor && question.evidenceQuote) {
        actions.push({
          type: 'highlight',
          anchorId: evAnchor,
          quote: question.evidenceQuote,
          color: 'gold',
          label: `Đối chiếu bẫy câu ${question.number}`,
        });
      }
      const trapReply = [
        `📍 **Vị trí bẫy Câu ${question.number} (đã gạch sóng đỏ trên đề):** "${question.trapQuote}"`,
        question.evidenceQuote
          ? `🟡 **Đối chiếu dẫn chứng trong bài (đã tô vàng):** "${question.evidenceQuote}"`
          : `🔍 **Gợi ý soi bài:** ${question.socraticHintVi}`,
        question.theoryTitle && question.theoryFormula
          ? `💡 **Mở rộng quy tắc (${question.theoryTitle}):** ${question.theoryFormula}${question.theoryExample ? `\n• Ví dụ nhớ nhanh: ${question.theoryExample}` : ''}`
          : '',
        `👉 Bạn so hai cụm mình vừa đánh dấu trên đề xem nghĩa khớp hoàn toàn, trái ngược, hay không hề nhắc tới nhé?`,
      ]
        .filter(Boolean)
        .join('\n\n');
      actions.push({ type: 'speak', text: trapReply });
      return {
        actions,
        summaryText: trapReply,
        replyChips: ['Chốt đáp án & giải thích chi tiết', 'Dịch câu dẫn chứng giúp mình', 'Công thức mở rộng câu này'],
      };
    }

    // 6. Anti-repeat progressive escalation when learner keeps asking on the same question
    if (!asksDirectAnswer && pedagogy === 'socratic') {
      if (!alreadySpokeHint) {
        if (evAnchor) {
          actions.push({ type: 'scroll_to', anchorId: evAnchor });
          actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'explaining' });
          if (question.evidenceQuote) {
            actions.push({
              type: 'highlight',
              anchorId: evAnchor,
              quote: question.evidenceQuote,
              color: 'gold',
              label: `Manh mối câu ${question.number}`,
            });
          }
        } else {
          actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
        }
        if (question.trapQuote) {
          actions.push({
            type: 'underline',
            anchorId: qAnchor,
            quote: question.trapQuote,
            style: 'wavy',
            color: 'red',
          });
        }
        const hasRealMarks = Boolean(question.evidenceQuote || question.trapQuote);
        const hint = hasRealMarks
          ? [
              `📍 **Hướng dẫn soi Câu ${question.number} (đã đánh dấu trực tiếp trên đề):**`,
              `🔍 ${question.socraticHintVi}`,
              question.evidenceQuote ? `🟡 **Vùng dẫn chứng tô vàng:** "${question.evidenceQuote}"` : '',
              question.trapQuote ? `🔴 **Cụm dễ dính bẫy gạch đỏ:** "${question.trapQuote}"` : '',
              `👉 Bạn đọc kỹ vị trí cô vừa gạch trên đề rồi thử chọn đáp án xem nhé!`,
            ]
              .filter(Boolean)
              .join('\n\n')
          : [
              `📍 **Gợi ý nhanh Câu ${question.number}** *(đang ở chế độ Offline)*:`,
              `🔍 ${question.socraticHintVi}`,
              `💡 Hiện Cô My đang chạy chế độ **Offline** (chưa kết nối AI) nên chỉ hỗ trợ giới thiệu cấu trúc đề, phân bổ thời gian, tra từ & dịch câu cơ bản. Bạn hãy nâng cấp gói **Gia Sư Pro** hoặc bấm nút **🟠 Offline** ở góc trên phải để gắn **Khóa Gemini cá nhân** (từ gói Tự Học trở lên) để trao đổi chi tiết cùng Cô My nhé!`,
            ].join('\n\n');
        actions.push({ type: 'speak', text: hint });
        return {
          actions,
          summaryText: hint,
          replyChips: hasRealMarks
            ? ['Giải thích bẫy chi tiết hơn', 'Công thức & mẹo mở rộng', 'Chốt đáp án & giải thích đầy đủ']
            : ['Giới thiệu đề & phân bổ thời gian', 'Dịch câu này giúp mình', 'Mẹo làm phần này'],
        };
      }

      if (!alreadySpokeTheory && question.theoryTitle && question.theoryFormula) {
        actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
        actions.push({
          type: 'theory_card',
          anchorId: qAnchor,
          title: question.theoryTitle,
          formula: question.theoryFormula,
          example: question.theoryExample,
        });
        const step2 = `Mình gỡ thêm một nấc nữa cho dễ thấy nha! Câu ${question.number} đang kiểm tra phần ${question.theoryTitle}: ${question.theoryFormula}. Bạn nhìn lại đề một lần nữa xem loại được phương án nào chưa?`;
        actions.push({ type: 'speak', text: step2 });
        return {
          actions,
          summaryText: step2,
          replyChips: ['Hiểu rồi để mình chọn!', 'Chốt luôn đáp án giúp mình'],
        };
      }

      if (alreadySpokeFull) {
        actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'encouraging' });
        const followUp = `Câu ${question.number} mình đã chốt đáp án ${question.correctAnswer} rồi đó bạn! Nếu muốn hỏi sâu thêm câu hỏi mở, bạn có thể nâng cấp gói Gia Sư Pro hoặc gắn Khóa Gemini cá nhân ở gói Tự Học trong mục Cài đặt AI nhé!`;
        actions.push({ type: 'speak', text: followUp });
        return {
          actions,
          summaryText: followUp,
          replyChips: ['Dịch câu dẫn chứng giúp mình', 'Công thức câu này là gì?'],
        };
      }
    }
  }

  // Guard: never emit an empty "✅ Chốt đáp án" or strike all options when offline on an unkeyed library exam!
  if (question.hasAnswerKey === false || !question.correctAnswer.trim()) {
    actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'thinking' });
    const unkeyedOffline = [
      `⚠️ **Cô My đang ở chế độ Offline (chưa kết nối AI)** và bộ đề này chưa có đáp án tĩnh cho Câu ${question.number}.`,
      `🔑 Để Cô My đọc trực tiếp đề thi / đoạn bạn vừa bôi đen rồi giải thích, dịch nghĩa và phân tích đáp án chính xác:`,
      `• **Bước 1:** Bấm vào nút **🟠 Offline** ở góc trên bên phải khung chat này.`,
      `• **Bước 2:** Nâng cấp gói **Gia Sư Pro** hoặc gắn **Khóa Gemini cá nhân** (từ gói Tự Học trở lên) trong mục Cài đặt AI để trao đổi chi tiết cùng Cô My nhé!`,
    ].join('\n\n');
    actions.push({ type: 'speak', text: unkeyedOffline });
    return {
      actions,
      summaryText: unkeyedOffline,
      replyChips: ['Giới thiệu đề & phân bổ thời gian', 'Mẹo làm phần này'],
    };
  }

  // Full conversational walkthrough (still natural spoken mentor style, never dry Google definition)
  if (evAnchor) {
    actions.push({ type: 'scroll_to', anchorId: evAnchor });
    actions.push({ type: 'move_avatar', anchorId: evAnchor, emotion: 'explaining' });
    if (question.evidenceQuote) {
      actions.push({
        type: 'highlight',
        anchorId: evAnchor,
        quote: question.evidenceQuote,
        color: 'gold',
        label: `Chốt câu ${question.number}`,
      });
    }
  } else {
    actions.push({ type: 'move_avatar', anchorId: qAnchor, emotion: 'explaining' });
  }

  if (question.trapQuote) {
    actions.push({
      type: 'underline',
      anchorId: qAnchor,
      quote: question.trapQuote,
      style: 'wavy',
      color: 'red',
    });
  }

  if (question.options) {
    for (const opt of question.options) {
      if (opt.id !== question.correctAnswer) {
        actions.push({ type: 'strikethrough', anchorId: `${qAnchor}_opt_${opt.id}` });
      }
    }
    actions.push({
      type: 'circle',
      anchorId: `${qAnchor}_opt_${question.correctAnswer}`,
      color: 'green',
    });
  }

  if (question.theoryTitle && question.theoryFormula) {
    actions.push({
      type: 'theory_card',
      anchorId: qAnchor,
      title: question.theoryTitle,
      formula: question.theoryFormula,
      example: question.theoryExample,
    });
  }

  const wrongOptionsNote =
    question.options && question.options.length > 2 && question.type === 'mcq'
      ? `❌ **Loại phương án nhiễu:** Các lựa chọn còn lại (${question.options
          .filter((o) => o.id !== question.correctAnswer)
          .map((o) => o.label)
          .join(', ')}) đều sai lệch chi tiết hoặc không khớp trực tiếp với đoạn dẫn chứng vừa tô vàng.`
      : '';

  const finalSpeak = [
    `✅ **Chốt đáp án Câu ${question.number}: ${question.correctAnswer}**`,
    `🔍 **Phân tích chi tiết:** ${question.explanationVi}`,
    question.evidenceQuote ? `🟡 **Dẫn chứng đã tô vàng trên đề:** "${question.evidenceQuote}"` : '',
    question.trapQuote ? `🔴 **Điểm bẫy đã gạch sóng đỏ:** "${question.trapQuote}"` : '',
    wrongOptionsNote,
    question.theoryTitle && question.theoryFormula
      ? `💡 **Mở rộng & Mẹo áp dụng (${question.theoryTitle}):**\n• Công thức: ${question.theoryFormula}${
          question.theoryExample ? `\n• Ghi nhớ: ${question.theoryExample}` : ''
        }`
      : question.partTipVi
        ? `💡 **Mẹo làm bài mở rộng:** ${question.partTipVi}`
        : '',
  ]
    .filter(Boolean)
    .join('\n\n');
  actions.push({ type: 'speak', text: finalSpeak });
  return {
    actions,
    summaryText: finalSpeak,
    replyChips: ['Dịch câu dẫn chứng giúp mình', 'Hỏi thêm từ vựng trong câu này', 'Giải thích công thức mở rộng'],
  };
}

export const SKILL_TAG_LABELS_VI: Record<string, string> = {
  ielts_tfng: 'IELTS True / False / Not Given',
  ielts_mcq: 'IELTS Đọc hiểu trắc nghiệm',
  ielts_gap_fill: 'IELTS Điền từ tóm tắt',
  paraphrasing: 'Paraphrase đồng nghĩa',
  contrast_trap: 'Bẫy đối lập (However / Yet)',
  not_given_comparison: 'Bẫy so sánh (Not Given)',
  extreme_modifier: 'Từ cực đoan (fully / never)',
  detail_comprehension: 'Đọc chi tiết',
  inference_detail: 'Suy luận ngữ cảnh',
  contrast_clause: 'Mệnh đề nhượng bộ',
  word_limit: 'Giới hạn số từ',
  collocation: 'Cụm từ cố định (Collocation)',
  toeic_part1: 'TOEIC Part 1 — Mô tả tranh',
  toeic_part2: 'TOEIC Part 2 — Hỏi – Đáp',
  toeic_part3: 'TOEIC Part 3 — Hội thoại ngắn',
  toeic_part4: 'TOEIC Part 4 — Bài nói ngắn',
  toeic_part5: 'TOEIC Part 5 — Ngữ pháp câu',
  toeic_part6: 'TOEIC Part 6 — Điền đoạn văn',
  toeic_part7: 'TOEIC Part 7 — Đọc hiểu đôi',
  word_forms: 'Từ loại (Word Forms)',
  preposition_vs_conjunction: 'Giới từ vs. Liên từ',
  inversion: 'Đảo ngữ câu điều kiện',
  sv_agreement: 'Hòa hợp Chủ ngữ – Động từ',
  vocabulary_context: 'Từ vựng ngữ cảnh',
  transitions: 'Trạng từ nối mạch văn',
  sentence_insertion: 'Chèn câu đoạn văn',
  cross_passage: 'Tổng hợp 2 văn bản',
};
