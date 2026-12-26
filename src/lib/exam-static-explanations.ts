import type { ExamQuestion } from '../types/exam.ts';

export interface StaticQuestionExplanation {
  explanationVi: string;
  evidenceQuote?: string;
  trapNoteVi?: string;
  theoryTitle?: string;
  theoryFormula?: string;
  source: 'static_bank' | 'question_embedded';
}

export type StaticExplanationEntry = Omit<StaticQuestionExplanation, 'source'>;

interface StaticExplanationPayload {
  examId?: string;
  count?: number;
  questions?: Record<string, StaticExplanationEntry & { answer?: string }>;
}

/**
 * Exam IDs that ship a full static Vietnamese explanation bank under
 * `public/exam-explanations/<examId>.json` (0đ API, instant review).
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
]);

/**
 * In-memory cache for zero-cost static Vietnamese explanations keyed by:
 * STATIC_EXAM_EXPLANATIONS[examId][questionNumber]
 */
export const STATIC_EXAM_EXPLANATIONS: Record<
  string,
  Record<number, StaticExplanationEntry>
> = {};

const pendingLoads = new Map<string, Promise<boolean>>();

export function hasStaticExamExplanations(examId: string): boolean {
  return EXAMS_WITH_STATIC_EXPLANATIONS.has(examId) || Boolean(STATIC_EXAM_EXPLANATIONS[examId]);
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
 * Lazily fetches `/exam-explanations/<examId>.json` in the browser and populates
 * `STATIC_EXAM_EXPLANATIONS[examId]`. Safe to call repeatedly — concurrent calls
 * share a single in-flight promise and already-loaded exams resolve immediately.
 */
export async function loadStaticExamExplanations(examId: string): Promise<boolean> {
  if (!examId) return false;
  if (STATIC_EXAM_EXPLANATIONS[examId] && Object.keys(STATIC_EXAM_EXPLANATIONS[examId]).length > 0) {
    return true;
  }
  if (!EXAMS_WITH_STATIC_EXPLANATIONS.has(examId)) {
    return false;
  }
  if (typeof fetch !== 'function') {
    return false;
  }

  const existing = pendingLoads.get(examId);
  if (existing) return existing;

  const task = (async () => {
    try {
      const res = await fetch(`/exam-explanations/${encodeURIComponent(examId)}.json`, {
        cache: 'force-cache',
      });
      if (!res.ok) return false;
      const payload = (await res.json()) as StaticExplanationPayload;
      if (!payload?.questions || typeof payload.questions !== 'object') return false;

      const parsed: Record<number, StaticExplanationEntry> = {};
      for (const [k, entry] of Object.entries(payload.questions)) {
        const qNum = Number(k);
        if (!Number.isFinite(qNum) || !entry || typeof entry.explanationVi !== 'string') continue;
        parsed[qNum] = {
          explanationVi: entry.explanationVi,
          evidenceQuote: entry.evidenceQuote,
          trapNoteVi: entry.trapNoteVi,
          theoryTitle: entry.theoryTitle,
          theoryFormula: entry.theoryFormula,
        };
      }

      if (Object.keys(parsed).length === 0) return false;
      registerStaticExamExplanations(examId, parsed);
      return true;
    } catch {
      return false;
    } finally {
      pendingLoads.delete(examId);
    }
  })();

  pendingLoads.set(examId, task);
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
