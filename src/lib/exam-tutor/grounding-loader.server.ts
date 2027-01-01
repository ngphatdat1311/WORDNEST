/**
 * Server-only Trusted Grounding Loader for Cô My v2.
 *
 * Fixes P0 "blind answer key" bug where `buildAiGeneratedExamsMeta()` had
 * `correctAnswer: ''` and `hasAnswerKey: false` on exam-tutor turns.
 *
 * Security invariant:
 * - Server-only module: NEVER import from `'use client'` modules.
 * - `TrustedGroundingPacket` is for INTERNAL server prompting & verification ONLY;
 *   never leak `officialAnswer` directly to clients when `suppressAnswerReveal === true`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getServerExamAnswerKeys } from '../ai-exam-answer-keys.server.ts';
import { TtlLruCache } from '../server-cache.ts';
import type { ExamPaper, ExamQuestion } from '../../types/exam.ts';

if (typeof window !== 'undefined') {
  throw new Error(
    '[SECURITY] Server-only module "grounding-loader.server.ts" cannot be executed in a browser environment.'
  );
}

export interface StaticExplanationVocabItem {
  word: string;
  phonetic?: string;
  meaning: string;
  type?: string;
}

export interface StaticExplanationEntry {
  answer?: string;
  explanationVi?: string;
  translationVi?: string;
  distractorAnalysisVi?: string;
  evidenceQuote?: string;
  trapNoteVi?: string;
  theoryTitle?: string;
  theoryFormula?: string;
  vocabItems?: StaticExplanationVocabItem[];
}

interface ExplanationFileSchema {
  examId?: string;
  count?: number;
  questions?: Record<string, StaticExplanationEntry>;
}

export interface TrustedGroundingPacket {
  examId: string;
  questionNumber: number;
  officialAnswer: string;
  hasOfficialAnswer: boolean;
  source:
    | 'server_answer_key_and_explanation'
    | 'server_answer_key'
    | 'static_explanation'
    | 'question_meta';
  staticExplanation: StaticExplanationEntry | null;
}

const SAFE_EXAM_ID_RE = /^[a-z0-9][a-z0-9_-]{1,80}$/i;
const VALID_ANSWER_LETTER_RE = /^[A-D]$/i;

// RAM LRU cache for parsed static 4-layer explanation JSON files (0ms subsequent reads)
const explanationFileCache = new TtlLruCache<Record<string, StaticExplanationEntry> | null>(
  48,
  30 * 60 * 1000
);

function getExplanationsDir(): string {
  return path.join(process.cwd(), 'src', 'server-data', 'exam-explanations');
}

export function clearGroundingCacheForTests(): void {
  explanationFileCache.clear();
}

export function normalizeOfficialAnswerLetter(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().toUpperCase();
  if (VALID_ANSWER_LETTER_RE.test(trimmed)) return trimmed;
  const parenMatch = trimmed.match(/^\(([A-D])\)$/);
  if (parenMatch) return parenMatch[1];
  return '';
}

function sanitizeVocabItems(raw: unknown): StaticExplanationVocabItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: StaticExplanationVocabItem[] = [];
  for (const item of raw.slice(0, 12)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const word = typeof rec.word === 'string' ? rec.word.trim().slice(0, 64) : '';
    const meaning = typeof rec.meaning === 'string' ? rec.meaning.trim().slice(0, 160) : '';
    if (!word || !meaning) continue;
    out.push({
      word,
      meaning,
      ...(typeof rec.phonetic === 'string' && rec.phonetic.trim()
        ? { phonetic: rec.phonetic.trim().slice(0, 64) }
        : {}),
      ...(typeof rec.type === 'string' && rec.type.trim()
        ? { type: rec.type.trim().slice(0, 32) }
        : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeExplanationEntry(raw: unknown): StaticExplanationEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const entry: StaticExplanationEntry = {
    ...(typeof rec.answer === 'string' && rec.answer.trim()
      ? { answer: rec.answer.trim().toUpperCase().slice(0, 16) }
      : {}),
    ...(typeof rec.explanationVi === 'string' && rec.explanationVi.trim()
      ? { explanationVi: rec.explanationVi.trim().slice(0, 1200) }
      : {}),
    ...(typeof rec.translationVi === 'string' && rec.translationVi.trim()
      ? { translationVi: rec.translationVi.trim().slice(0, 1200) }
      : {}),
    ...(typeof rec.distractorAnalysisVi === 'string' && rec.distractorAnalysisVi.trim()
      ? { distractorAnalysisVi: rec.distractorAnalysisVi.trim().slice(0, 1200) }
      : {}),
    ...(typeof rec.evidenceQuote === 'string' && rec.evidenceQuote.trim()
      ? { evidenceQuote: rec.evidenceQuote.trim().slice(0, 400) }
      : {}),
    ...(typeof rec.trapNoteVi === 'string' && rec.trapNoteVi.trim()
      ? { trapNoteVi: rec.trapNoteVi.trim().slice(0, 600) }
      : {}),
    ...(typeof rec.theoryTitle === 'string' && rec.theoryTitle.trim()
      ? { theoryTitle: rec.theoryTitle.trim().slice(0, 160) }
      : {}),
    ...(typeof rec.theoryFormula === 'string' && rec.theoryFormula.trim()
      ? { theoryFormula: rec.theoryFormula.trim().slice(0, 260) }
      : {}),
  };
  const vocabItems = sanitizeVocabItems(rec.vocabItems);
  if (vocabItems) entry.vocabItems = vocabItems;

  if (
    !entry.answer &&
    !entry.explanationVi &&
    !entry.translationVi &&
    !entry.distractorAnalysisVi &&
    !entry.trapNoteVi
  ) {
    return null;
  }
  return entry;
}

export function loadExamStaticExplanationsMap(
  examId: string
): Record<string, StaticExplanationEntry> | null {
  const cleanId = String(examId || '').trim();
  if (!cleanId || !SAFE_EXAM_ID_RE.test(cleanId)) return null;

  const cached = explanationFileCache.get(cleanId);
  if (cached !== undefined) {
    return cached;
  }

  const baseDir = getExplanationsDir();
  const filePath = path.resolve(baseDir, `${cleanId}.json`);
  if (!filePath.startsWith(baseDir + path.sep)) {
    explanationFileCache.set(cleanId, null);
    return null;
  }

  try {
    if (!fs.existsSync(filePath)) {
      explanationFileCache.set(cleanId, null);
      return null;
    }
    const rawText = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(rawText) as ExplanationFileSchema;
    const rawQuestions =
      parsed && typeof parsed === 'object' && parsed.questions && typeof parsed.questions === 'object'
        ? parsed.questions
        : null;
    if (!rawQuestions) {
      explanationFileCache.set(cleanId, null);
      return null;
    }

    const sanitizedMap: Record<string, StaticExplanationEntry> = {};
    for (const [k, v] of Object.entries(rawQuestions)) {
      const cleanEntry = sanitizeExplanationEntry(v);
      if (cleanEntry) {
        sanitizedMap[k] = cleanEntry;
      }
    }
    explanationFileCache.set(cleanId, sanitizedMap);
    return sanitizedMap;
  } catch {
    explanationFileCache.set(cleanId, null);
    return null;
  }
}

/**
 * Loads the server-authoritative `TrustedGroundingPacket` for `(examId, questionNumber)`.
 * Combines `getServerExamAnswerKeys(examId)` + static 4-layer explanation JSON (cached in RAM LRU).
 */
export function loadTrustedGroundingPacket(params: {
  examId: string;
  questionNumber: number;
  fallbackQuestion?: Pick<
    ExamQuestion,
    'correctAnswer' | 'hasAnswerKey' | 'explanationVi' | 'evidenceQuote' | 'trapNoteVi' | 'theoryFormula'
  >;
}): TrustedGroundingPacket | null {
  const cleanId = String(params.examId || '').trim();
  const qNum = Number.isFinite(params.questionNumber) ? Math.round(params.questionNumber) : 0;
  if (!cleanId || qNum <= 0) return null;

  const answerKeys = getServerExamAnswerKeys(cleanId);
  const keyAnswer = normalizeOfficialAnswerLetter(answerKeys?.[qNum]);
  const explanationsMap = loadExamStaticExplanationsMap(cleanId);
  const staticExplanation = explanationsMap?.[String(qNum)] ?? null;
  const explanationAnswer = normalizeOfficialAnswerLetter(staticExplanation?.answer);
  const fallbackAnswer =
    params.fallbackQuestion && params.fallbackQuestion.hasAnswerKey !== false
      ? normalizeOfficialAnswerLetter(params.fallbackQuestion.correctAnswer)
      : '';

  // Server answer key is authoritative; fallback to static explanation answer, then question metadata.
  const officialAnswer = keyAnswer || explanationAnswer || fallbackAnswer;
  const hasOfficialAnswer = Boolean(officialAnswer);

  if (!hasOfficialAnswer && !staticExplanation) {
    return null;
  }

  let source: TrustedGroundingPacket['source'] = 'question_meta';
  if (keyAnswer && staticExplanation) {
    source = 'server_answer_key_and_explanation';
  } else if (keyAnswer) {
    source = 'server_answer_key';
  } else if (staticExplanation) {
    source = 'static_explanation';
  }

  return {
    examId: cleanId,
    questionNumber: qNum,
    officialAnswer,
    hasOfficialAnswer,
    source,
    staticExplanation,
  };
}

/**
 * Hydrates an `ExamPaper` and target question with server-side official answer key
 * and 4-layer static explanation without mutating shared catalog objects.
 *
 * Directly resolves the P0 bug where `buildAiGeneratedExamsMeta()` produces
 * `correctAnswer: ''` and `hasAnswerKey: false` on server-side tutor turns.
 */
export function hydrateExamWithOfficialGrounding(
  exam: ExamPaper,
  examId: string,
  questionNumber: number
): {
  exam: ExamPaper;
  question?: ExamQuestion;
  grounding: TrustedGroundingPacket | null;
} {
  const targetIndex = exam.questions.findIndex((q) => q.number === questionNumber);
  const targetQuestion = targetIndex >= 0 ? exam.questions[targetIndex] : undefined;

  const grounding = loadTrustedGroundingPacket({
    examId: examId || exam.id,
    questionNumber,
    fallbackQuestion: targetQuestion,
  });

  if (!targetQuestion || !grounding) {
    return { exam, question: targetQuestion, grounding };
  }

  const stat = grounding.staticExplanation;
  const hydratedQuestion: ExamQuestion = {
    ...targetQuestion,
    ...(grounding.hasOfficialAnswer
      ? {
          correctAnswer: grounding.officialAnswer,
          hasAnswerKey: true,
        }
      : {}),
    ...(stat?.explanationVi && (!targetQuestion.explanationVi || targetQuestion.explanationVi.length < 30)
      ? { explanationVi: stat.explanationVi }
      : {}),
    ...(stat?.evidenceQuote && !targetQuestion.evidenceQuote
      ? { evidenceQuote: stat.evidenceQuote }
      : {}),
    ...(stat?.trapNoteVi && !targetQuestion.trapNoteVi ? { trapNoteVi: stat.trapNoteVi } : {}),
    ...(stat?.theoryTitle && !targetQuestion.theoryTitle ? { theoryTitle: stat.theoryTitle } : {}),
    ...(stat?.theoryFormula && !targetQuestion.theoryFormula
      ? { theoryFormula: stat.theoryFormula }
      : {}),
  };

  const nextQuestions = exam.questions.slice();
  nextQuestions[targetIndex] = hydratedQuestion;

  return {
    exam: {
      ...exam,
      questions: nextQuestions,
    },
    question: hydratedQuestion,
    grounding,
  };
}

/**
 * Matches a queried English word/phrase against `grounding.staticExplanation.vocabItems`
 * (case-insensitive exact match or simple singular/plural normalization).
 */
export function findStaticVocabItem(
  grounding: TrustedGroundingPacket | null | undefined,
  queriedTerm: string
): StaticExplanationVocabItem | null {
  const items = grounding?.staticExplanation?.vocabItems;
  if (!items || items.length === 0) return null;
  const normalized = queriedTerm.trim().toLowerCase().replace(/^["'`]+|["'`]+$/g, '');
  if (!normalized || normalized.length > 48) return null;

  for (const item of items) {
    const w = item.word.trim().toLowerCase();
    if (w === normalized) return item;
    if (w.endsWith('s') && w.slice(0, -1) === normalized) return item;
    if (normalized.endsWith('s') && normalized.slice(0, -1) === w) return item;
    if (w.endsWith('ed') && w.slice(0, -2) === normalized) return item;
    if (normalized.endsWith('ed') && normalized.slice(0, -2) === w) return item;
  }
  return null;
}
