import type {
  ActiveTheoryCard,
  AvatarEmotion,
  ExamPaper,
  ExamQuestion,
  PaperAnnotation,
  TeachingAction,
} from '@/types/exam';
import type { PdfTeacherFocus } from '../PdfExamViewer';

export const DEFAULT_STARTER_CHIPS = [
  'Soi dẫn chứng & bẫy',
  'Chốt đáp án chi tiết',
  'Từ vựng & công thức',
];

export function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Wall-clock deadline countdown calculation (T4-02): immune to background tab throttling & OS sleep.
 */
export function computeRemainingSecondsFromDeadline(
  deadlineMs: number,
  nowMs: number = Date.now()
): number {
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}

/**
 * Computes total elapsed exam duration (T4-14), accurately preserving prior elapsed time
 * when an attempt was resumed from an auto-saved draft.
 */
export function computeExamDurationSec(params: {
  priorElapsedSec: number;
  sessionElapsedSec: number;
}): number {
  const prior = Number.isFinite(params.priorElapsedSec) ? Math.max(0, Math.round(params.priorElapsedSec)) : 0;
  const session = Number.isFinite(params.sessionElapsedSec) ? Math.max(0, Math.round(params.sessionElapsedSec)) : 0;
  return Math.max(1, prior + session);
}

/**
 * Formats dropdown question labels cleanly for both 1..N exams and offset Reading exams (101..200)
 * so Reading never renders an absurd "Câu 101 / 100" label (T4-14).
 */
export function formatQuestionNavLabel(
  questionNumber: number,
  indexZeroBased: number,
  totalQuestions: number,
  lastQuestionNumber?: number
): string {
  const pos = indexZeroBased + 1;
  const maxNum = lastQuestionNumber ?? totalQuestions;
  if (maxNum > totalQuestions || questionNumber > totalQuestions) {
    return `Câu ${questionNumber} (${pos}/${totalQuestions})`;
  }
  return `Câu ${questionNumber} / ${totalQuestions}`;
}

/**
 * Strips answer keys & static explanations from question objects rendered while taking a Mock Exam (T4-13).
 */
export function sanitizeQuestionsForMockMode(questions: ExamQuestion[]): ExamQuestion[] {
  return questions.map((q) => ({
    ...q,
    correctAnswer: '',
    acceptedAnswers: undefined,
    hasAnswerKey: false,
    evidenceQuote: undefined,
    trapQuote: undefined,
    trapNoteVi: undefined,
    explanationVi: '',
    theoryTitle: undefined,
    theoryFormula: undefined,
    theoryExample: undefined,
  }));
}

/**
 * Finds the best matching index for a persisted WordPaperAnnotation in `flat` text (T4-12),
 * disambiguating repeated words via surrounding context snippets and nearest anchor offset.
 */
export function findBestAnnotationOffset(
  flat: string,
  needle: string,
  meta?: {
    anchorOffset?: number;
    contextBefore?: string;
    contextAfter?: string;
  }
): number {
  if (!flat || !needle) return -1;

  const collectIndices = (haystack: string, sub: string): number[] => {
    const hits: number[] = [];
    let pos = haystack.indexOf(sub, 0);
    while (pos !== -1) {
      hits.push(pos);
      pos = haystack.indexOf(sub, pos + 1);
    }
    return hits;
  };

  let candidates = collectIndices(flat, needle);
  if (candidates.length === 0) {
    candidates = collectIndices(flat.toLowerCase(), needle.toLowerCase());
  }
  if (candidates.length === 0) return -1;
  if (candidates.length === 1) return candidates[0];

  const wantBefore = (meta?.contextBefore || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const wantAfter = (meta?.contextAfter || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const hasAnchor = typeof meta?.anchorOffset === 'number' && Number.isFinite(meta.anchorOffset);
  const anchorOffset = hasAnchor ? (meta!.anchorOffset as number) : -1;

  let bestIdx = candidates[0];
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const idx of candidates) {
    let score = 0;
    if (wantBefore) {
      const actualBefore = flat
        .slice(Math.max(0, idx - Math.max(wantBefore.length + 12, 36)), idx)
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
      if (actualBefore.endsWith(wantBefore)) {
        score += 1000 + wantBefore.length;
      } else {
        // Partial suffix overlap score
        const maxLen = Math.min(actualBefore.length, wantBefore.length);
        let overlap = 0;
        while (
          overlap < maxLen &&
          actualBefore[actualBefore.length - 1 - overlap] ===
            wantBefore[wantBefore.length - 1 - overlap]
        ) {
          overlap++;
        }
        score += overlap * 5;
      }
    }
    if (wantAfter) {
      const actualAfter = flat
        .slice(idx + needle.length, idx + needle.length + Math.max(wantAfter.length + 12, 36))
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
      if (actualAfter.startsWith(wantAfter)) {
        score += 1000 + wantAfter.length;
      } else {
        const maxLen = Math.min(actualAfter.length, wantAfter.length);
        let overlap = 0;
        while (overlap < maxLen && actualAfter[overlap] === wantAfter[overlap]) {
          overlap++;
        }
        score += overlap * 5;
      }
    }
    if (hasAnchor) {
      score -= Math.abs(idx - anchorOffset) * 0.01;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return bestIdx;
}

export interface RoadmapBookCardRef {
  groupName?: string;
  tests: Array<{
    id?: string;
    title?: string;
    track?: ExamPaper['track'];
    targetLevel?: ExamPaper['targetLevel'];
  }>;
}

/**
 * Classifies a book group into its TOEIC (1..4) or IELTS (1..3) roadmap tier (T4-14).
 * Prioritizes explicit `targetLevel` so Stage 4 (`850-990` / `toeic-ai-850-*`) is never swallowed into Stage 3.
 */
export function classifyBookTier(book: RoadmapBookCardRef): string {
  const sample = book.tests[0];
  const id = (sample?.id || '').toLowerCase();
  const title = `${book.groupName || ''} ${sample?.title || ''}`.toLowerCase();

  if (sample?.track === 'ielts_academic') {
    if (id.includes('foundation')) return 'ielts-1';
    if (id.includes('65-75') || id.includes('mindset-3')) return 'ielts-3';
    return 'ielts-2';
  }

  if (sample?.targetLevel === '450-550') return 'toeic-1';
  if (sample?.targetLevel === '600-700') return 'toeic-2';
  if (sample?.targetLevel === '750-850') return 'toeic-3';
  if (sample?.targetLevel === '850-990') return 'toeic-4';

  if (id.includes('450') || id.includes('550') || id.includes('2019') || id.includes('2020')) {
    return 'toeic-1';
  }
  if (
    id.includes('600') ||
    id.includes('650') ||
    id.includes('2021') ||
    id.includes('2022') ||
    id.includes('vol1') ||
    id.includes('vol2')
  ) {
    return 'toeic-2';
  }
  if (
    id.includes('850-990') ||
    (id.includes('850') && !id.includes('750')) ||
    id.includes('900') ||
    id.includes('2026') ||
    id.includes('950') ||
    id.includes('vol3') ||
    title.includes('950') ||
    title.includes('850–990') ||
    title.includes('850-990')
  ) {
    return 'toeic-4';
  }
  if (id.includes('750') || id.includes('2024') || id.includes('1000-2')) {
    return 'toeic-3';
  }
  return 'toeic-1';
}

export function normalizeOverlap(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function phrasesOverlap(selected: string, target?: string): boolean {
  if (!selected || !target) return false;
  const a = normalizeOverlap(selected);
  const b = normalizeOverlap(target);
  if (a.length < 4 || b.length < 4) return false;
  if (a.includes(b) || b.includes(a)) return true;
  const aWords = new Set(a.split(' ').filter((w) => w.length >= 4));
  const bWords = b.split(' ').filter((w) => w.length >= 4);
  if (aWords.size === 0 || bWords.length === 0) return false;
  let hits = 0;
  for (const w of bWords) {
    if (aWords.has(w)) hits++;
  }
  return hits >= Math.min(2, bWords.length) && hits / Math.min(aWords.size, bWords.length) >= 0.45;
}

export function extractTeachingStateUpdate(
  actions: TeachingAction[],
  autoAnnotate: boolean,
  question?: ExamQuestion
) {
  const nextAnns: PaperAnnotation[] = [];
  let nextTheory: ActiveTheoryCard | null = null;
  const speechChunks: string[] = [];
  let movedAnchor: string | null = null;
  let nextEmotion: AvatarEmotion | null = null;
  const focusMarks: PdfTeacherFocus[] = [];
  const seenFocusKeys = new Set<string>();

  const pushFocusMark = (mark: PdfTeacherFocus) => {
    const cleanQuote = (mark.quote || '').trim();
    if (!cleanQuote) return;
    const dedupeKey = `${mark.kind || 'highlight'}:${cleanQuote.toLowerCase().replace(/\s+/g, ' ')}`;
    if (seenFocusKeys.has(dedupeKey)) return;
    seenFocusKeys.add(dedupeKey);
    focusMarks.push(mark);
  };

  const parseFocusQuestionNumber = (anchorId?: string, label?: string): number | undefined => {
    const aMatch = String(anchorId || '').match(/_q(\d{1,3})(?:_|$)/i);
    if (aMatch) return parseInt(aMatch[1], 10);
    const lMatch = String(label || '').match(/(?:câu|cau|question|q\.?)\s*#?\s*(\d{1,3})\b/i);
    if (lMatch) return parseInt(lMatch[1], 10);
    return question?.number;
  };

  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    if (a.type === 'move_avatar') {
      movedAnchor = a.anchorId;
      if (a.emotion) nextEmotion = a.emotion;
    } else if (a.type === 'highlight' && autoAnnotate) {
      nextAnns.push({
        id: `ann_h_${i}_${Date.now()}`,
        kind: 'highlight',
        anchorId: a.anchorId,
        quote: a.quote,
        color: a.color,
        label: a.label,
      });
      if (a.quote) {
        pushFocusMark({
          id: `tf_hl_${Date.now()}_${i}`,
          page: question?.evidencePage,
          quote: a.quote,
          color: a.color,
          kind: 'highlight',
          label: a.label || 'Cô My · Dẫn chứng',
          anchorId: a.anchorId,
          questionNumber: parseFocusQuestionNumber(a.anchorId, a.label),
        });
      }
      if (!movedAnchor) movedAnchor = a.anchorId;
    } else if (a.type === 'underline' && autoAnnotate) {
      nextAnns.push({
        id: `ann_u_${i}_${Date.now()}`,
        kind: 'underline',
        anchorId: a.anchorId,
        quote: a.quote,
        style: a.style || 'wavy',
        color: a.color || 'red',
      });
      if (a.quote) {
        pushFocusMark({
          id: `tf_ul_${Date.now()}_${i}`,
          page: question?.questionPage || question?.evidencePage,
          quote: a.quote,
          color: a.color === 'blue' ? 'blue' : 'red',
          kind: 'underline',
          label: 'Cô My · Chú ý bẫy',
          anchorId: a.anchorId,
          questionNumber: parseFocusQuestionNumber(a.anchorId),
        });
      }
      if (!movedAnchor) movedAnchor = a.anchorId;
    } else if (a.type === 'circle' && autoAnnotate) {
      nextAnns.push({
        id: `ann_c_${i}_${Date.now()}`,
        kind: 'circle',
        anchorId: a.anchorId,
        color: a.color || 'green',
      });
    } else if (a.type === 'strikethrough' && autoAnnotate) {
      nextAnns.push({
        id: `ann_s_${i}_${Date.now()}`,
        kind: 'strikethrough',
        anchorId: a.anchorId,
        color: 'red',
      });
    } else if (a.type === 'theory_card') {
      nextTheory = {
        id: `tc_${Date.now()}`,
        anchorId: a.anchorId,
        title: a.title,
        formula: a.formula,
        example: a.example,
      };
    } else if (a.type === 'speak') {
      speechChunks.push(a.text);
    }
  }

  return {
    nextAnns,
    nextTheory,
    movedAnchor,
    nextEmotion,
    focusMarks: focusMarks.slice(0, 6),
    fullSpeech: speechChunks.join(' ').trim(),
  };
}

export interface TimedTranscriptSegment {
  qStart?: number;
  qEnd?: number;
  startSec?: number;
  endSec?: number;
}

export function buildQuestionAudioMap(
  timedSegments: TimedTranscriptSegment[],
  exam: ExamPaper,
  audioDurationHintSec: number
): Record<number, { startSec: number; endSec: number; estimated?: boolean }> {
  const map: Record<number, { startSec: number; endSec: number; span: number; estimated?: boolean }> = {};
  for (const seg of timedSegments) {
    const qStart = Number(seg.qStart);
    const qEnd = Number(seg.qEnd);
    const startSec = Number(seg.startSec);
    const endSec = Number(seg.endSec);
    if (
      !Number.isFinite(qStart) ||
      !Number.isFinite(qEnd) ||
      !Number.isFinite(startSec) ||
      !Number.isFinite(endSec) ||
      qEnd < qStart
    ) {
      continue;
    }
    const span = qEnd - qStart;
    // Skip broad Part Directions blocks (span >= 5) when mapping individual questions
    if (span >= 5) continue;
    for (let q = qStart; q <= qEnd; q++) {
      if (!map[q] || span < map[q].span) {
        map[q] = { startSec, endSec, span, estimated: false };
      }
    }
  }

  const clean: Record<number, { startSec: number; endSec: number; estimated?: boolean }> = {};
  for (const [k, v] of Object.entries(map)) {
    clean[Number(k)] = { startSec: v.startSec, endSec: v.endSec, estimated: false };
  }

  // Fill fallback estimates for Listening exams without preloaded timed transcript JSON
  const hasAudio = Boolean(exam.audioUrl || (exam.audioTracks && exam.audioTracks.length > 0));
  if (exam.skill === 'listening' && hasAudio && exam.questions.length > 0) {
    const totalDur = Math.max(60, audioDurationHintSec || 2700);
    const scale = totalDur / 2700;
    const isToeic = exam.track === 'toeic_lr';

    for (let idx = 0; idx < exam.questions.length; idx++) {
      const qNum = exam.questions[idx].number;
      if (clean[qNum]) continue;

      if (isToeic && qNum >= 1 && qNum <= 100) {
        let baseStart = 0;
        let baseEnd = 30;
        if (qNum <= 6) {
          // Part 1 (Q1-6): ~35s..245s (~35s/question)
          baseStart = 35 + (qNum - 1) * 35;
          baseEnd = baseStart + 35;
        } else if (qNum <= 31) {
          // Part 2 (Q7-31): ~275s..875s (~24s/question)
          baseStart = 275 + (qNum - 7) * 24;
          baseEnd = baseStart + 24;
        } else if (qNum <= 70) {
          // Part 3 (Q32-70, 13 conversations x 3): ~905s..1945s (~80s/group)
          const grp = Math.floor((qNum - 32) / 3);
          baseStart = 905 + grp * 80;
          baseEnd = baseStart + 80;
        } else {
          // Part 4 (Q71-100, 10 talks x 3): ~1975s..2700s (~72s/group)
          const grp = Math.floor((qNum - 71) / 3);
          baseStart = 1975 + grp * 72;
          baseEnd = Math.min(2700, baseStart + 72);
        }
        clean[qNum] = {
          startSec: Math.round(baseStart * scale),
          endSec: Math.round(baseEnd * scale),
          estimated: true,
        };
      } else {
        // IELTS or general Listening: evenly distribute across audio duration
        const perQ = totalDur / exam.questions.length;
        clean[qNum] = {
          startSec: Math.round(idx * perQ),
          endSec: Math.round((idx + 1) * perQ),
          estimated: true,
        };
      }
    }
  }

  return clean;
}

export interface TutorFallbackNotice {
  reason: string;
  message: string;
  tone: 'warning' | 'info';
}

/**
 * Formats a clear learner-facing banner whenever Cô My falls back to Offline Coach
 * or encounters a BYOK/AI connectivity issue (T5-07), so fallback is never silent.
 */
export function formatTutorFallbackNotice(
  provider?: string,
  fallbackReason?: string
): TutorFallbackNotice | null {
  const cleanProvider = String(provider || '').trim().toLowerCase();
  const cleanReason = String(fallbackReason || '').trim();

  if (cleanProvider.startsWith('byok-auth-error') || cleanReason.startsWith('byok-auth-')) {
    return {
      reason: cleanReason || 'byok-auth-error',
      message:
        'Khóa Gemini API cá nhân không hợp lệ hoặc đã bị thu hồi — hãy kiểm tra trong Hồ sơ & Cài đặt (hoặc xóa khóa để dùng AI chung).',
      tone: 'warning',
    };
  }

  const isOfflineFallback = cleanProvider === 'offline-coach' || Boolean(cleanReason);
  if (!isOfflineFallback) return null;

  if (cleanReason === 'no-provider-configured') {
    return {
      reason: cleanReason,
      message:
        'Cô My đang chạy ở chế độ Trợ giảng Offline (chưa kết nối Gemini AI). Bạn vẫn nhận được gợi ý dẫn chứng & bẫy chuẩn.',
      tone: 'info',
    };
  }
  if (cleanReason.includes('429')) {
    return {
      reason: cleanReason,
      message:
        'Hệ thống AI đang quá tải tạm thời — Cô My đã chuyển sang Trợ giảng Offline để bạn không bị gián đoạn. Thử hỏi lại sau vài giây nhé.',
      tone: 'warning',
    };
  }
  if (cleanReason.startsWith('gemini-auth-')) {
    return {
      reason: cleanReason,
      message:
        'Kết nối AI đám mây đang tạm bảo trì — Cô My đang hỗ trợ bạn bằng chế độ Trợ giảng Offline.',
      tone: 'warning',
    };
  }
  if (
    cleanReason.includes('timeout') ||
    cleanReason.includes('network') ||
    cleanReason.includes('error') ||
    cleanReason.includes('failed') ||
    cleanReason.includes('http-5')
  ) {
    return {
      reason: cleanReason || 'offline-coach',
      message:
        'Kết nối tới máy chủ AI tạm gián đoạn — Cô My đang tạm hỗ trợ bằng Trợ giảng Offline.',
      tone: 'warning',
    };
  }

  return {
    reason: cleanReason || 'offline-coach',
    message:
      'Cô My đang tạm chuyển sang chế độ Trợ giảng Offline do kết nối AI chưa sẵn sàng.',
    tone: 'info',
  };
}

