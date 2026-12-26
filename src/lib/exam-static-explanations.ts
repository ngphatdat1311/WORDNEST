import type { ExamQuestion } from '../types/exam.ts';
import { GENERATED_EXAM_REGISTRY } from './generated-exams-registry.ts';

export interface StaticExplanationVocabItem {
  word: string;
  phonetic?: string;
  meaning: string;
  type?: string;
}

export interface StaticQuestionExplanation {
  explanationVi: string;
  translationVi?: string;
  distractorAnalysisVi?: string;
  evidenceQuote?: string;
  trapNoteVi?: string;
  theoryTitle?: string;
  theoryFormula?: string;
  vocabItems?: StaticExplanationVocabItem[];
  source: 'static_bank' | 'question_embedded';
}

export type StaticExplanationEntry = Omit<StaticQuestionExplanation, 'source'>;

interface StaticExplanationPayload {
  examId?: string;
  tier?: string;
  count?: number;
  truncatedAt?: number | null;
  totalAvailable?: number;
  locked?: boolean;
  questions?: Record<string, StaticExplanationEntry & { answer?: string }>;
}

/**
 * Exam IDs that ship a full static Vietnamese explanation bank under
 * server-only `src/server-data/exam-explanations/<examId>.json`,
 * served via entitlement-gated `GET /api/exam-explanations?examId=...`.
 * Expanded progressively across Đợt 12–16.
 */
export const EXAMS_WITH_STATIC_EXPLANATIONS: ReadonlySet<string> = new Set([
  'toeic-ai-450-t1-lc',
  'toeic-ai-450-t1-rc',
  'toeic-ai-600-t1-lc',
  'toeic-ai-600-t1-rc',
  'toeic-ai-750-t1-lc',
  'toeic-ai-750-t1-rc',
  'toeic-ai-850-t1-lc',
  'toeic-ai-850-t1-rc',
  'toeic-ai-600-t2-lc',
  'toeic-ai-600-t2-rc',
  ...GENERATED_EXAM_REGISTRY.specs.map((s) => s.id),
]);

/**
 * In-memory cache for zero-cost static Vietnamese explanations keyed by:
 * STATIC_EXAM_EXPLANATIONS[examId][questionNumber]
 */
export const STATIC_EXAM_EXPLANATIONS: Record<
  string,
  Record<number, StaticExplanationEntry>
> = {};

const loadedTierByExam: Record<string, string> = {};
const pendingLoads = new Map<string, Promise<boolean>>();

export function hasStaticExamExplanations(examId: string): boolean {
  return EXAMS_WITH_STATIC_EXPLANATIONS.has(examId) || Boolean(STATIC_EXAM_EXPLANATIONS[examId]);
}

export function clearStaticExamExplanationsCache(examId?: string): void {
  if (examId) {
    delete STATIC_EXAM_EXPLANATIONS[examId];
    delete loadedTierByExam[examId];
    for (const key of Array.from(pendingLoads.keys())) {
      if (key === examId || key.startsWith(`${examId}:`)) {
        pendingLoads.delete(key);
      }
    }
    return;
  }
  for (const key of Object.keys(STATIC_EXAM_EXPLANATIONS)) {
    delete STATIC_EXAM_EXPLANATIONS[key];
  }
  for (const key of Object.keys(loadedTierByExam)) {
    delete loadedTierByExam[key];
  }
  pendingLoads.clear();
}

export function registerStaticExamExplanations(
  examId: string,
  questions: Record<number, StaticExplanationEntry>
): void {
  STATIC_EXAM_EXPLANATIONS[examId] = {
    ...(STATIC_EXAM_EXPLANATIONS[examId] || {}),
    ...questions,
  };
}

/**
 * Lazily fetches entitlement-gated `/api/exam-explanations?examId=<examId>` in the browser
 * and populates `STATIC_EXAM_EXPLANATIONS[examId]`. Cache is partitioned by `planTier`
 * so upgrading/downgrading immediately refreshes the server response (15 Qs vs 100 Qs).
 */
export async function loadStaticExamExplanations(
  examId: string,
  options?: { planTier?: string; forceReload?: boolean }
): Promise<boolean> {
  if (!examId) return false;
  const tierKey = options?.planTier || 'default';
  const alreadyLoaded =
    STATIC_EXAM_EXPLANATIONS[examId] && Object.keys(STATIC_EXAM_EXPLANATIONS[examId]).length > 0;
  if (alreadyLoaded && !options?.forceReload && loadedTierByExam[examId] === tierKey) {
    return true;
  }
  if (!EXAMS_WITH_STATIC_EXPLANATIONS.has(examId)) {
    return false;
  }
  if (typeof fetch !== 'function') {
    return false;
  }

  const pendingKey = `${examId}:${tierKey}`;
  const existing = pendingLoads.get(pendingKey);
  if (existing) return existing;

  const task = (async () => {
    try {
      const res = await fetch(`/api/exam-explanations?examId=${encodeURIComponent(examId)}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          delete STATIC_EXAM_EXPLANATIONS[examId];
          delete loadedTierByExam[examId];
        }
        return false;
      }
      const payload = (await res.json()) as StaticExplanationPayload;
      if (!payload?.questions || typeof payload.questions !== 'object') return false;

      const parsed: Record<number, StaticExplanationEntry> = {};
      for (const [k, entry] of Object.entries(payload.questions)) {
        const qNum = Number(k);
        if (!Number.isFinite(qNum) || !entry || typeof entry.explanationVi !== 'string') continue;
        parsed[qNum] = {
          explanationVi: entry.explanationVi,
          translationVi: entry.translationVi,
          distractorAnalysisVi: entry.distractorAnalysisVi,
          evidenceQuote: entry.evidenceQuote,
          trapNoteVi: entry.trapNoteVi,
          theoryTitle: entry.theoryTitle,
          theoryFormula: entry.theoryFormula,
          vocabItems: Array.isArray(entry.vocabItems) ? entry.vocabItems : undefined,
        };
      }

      if (Object.keys(parsed).length === 0) return false;
      // Replace atomically so downgrading tier never retains previously cached Q16..100 entries.
      STATIC_EXAM_EXPLANATIONS[examId] = parsed;
      loadedTierByExam[examId] = options?.planTier || payload.tier || 'default';
      return true;
    } catch {
      return false;
    } finally {
      pendingLoads.delete(pendingKey);
    }
  })();

  pendingLoads.set(pendingKey, task);
  return task;
}

/**
 * Resolves Tier-1 instant (0đ API) Vietnamese explanation for any exam question.
 * Checks static exam bank first, then falls back to embedded question fields
 * (e.g. Custom Exam Builder questions & curated sample exams).
 */
export function getStaticQuestionExplanation(
  examId: string,
  question: ExamQuestion | undefined | null
): StaticQuestionExplanation | null {
  if (!question) return null;

  const banked = STATIC_EXAM_EXPLANATIONS[examId]?.[question.number];
  if (banked?.explanationVi?.trim()) {
    return {
      ...banked,
      source: 'static_bank',
    };
  }

  const embeddedExpl = (question.explanationVi || '').trim();
  const embeddedTrap = (question.trapNoteVi || question.trapQuote || '').trim();
  const embeddedEvidence = (question.evidenceQuote || '').trim();
  const embeddedFormula = (question.theoryFormula || '').trim();

  if (embeddedExpl || embeddedTrap || embeddedEvidence) {
    return {
      explanationVi:
        embeddedExpl ||
        (embeddedEvidence
          ? `Căn cứ trực tiếp trong đề: "${embeddedEvidence}".`
          : `Chú ý bẫy hay gặp ở câu ${question.number}: ${embeddedTrap}`),
      evidenceQuote: embeddedEvidence || undefined,
      trapNoteVi: embeddedTrap || undefined,
      theoryTitle: question.theoryTitle || undefined,
      theoryFormula: embeddedFormula || undefined,
      source: 'question_embedded',
    };
  }

  return null;
}
