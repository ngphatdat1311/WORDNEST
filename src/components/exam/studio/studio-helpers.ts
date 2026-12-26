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
