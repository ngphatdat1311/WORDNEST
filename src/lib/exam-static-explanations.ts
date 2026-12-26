import type { ExamQuestion } from '../types/exam.ts';

export interface StaticQuestionExplanation {
  explanationVi: string;
  evidenceQuote?: string;
  trapNoteVi?: string;
  theoryTitle?: string;
  theoryFormula?: string;
  source: 'static_bank' | 'question_embedded';
}

/**
 * Registry for zero-cost static Vietnamese explanations keyed by:
 * STATIC_EXAM_EXPLANATIONS[examId][questionNumber]
 * Populated progressively across Đợt 12–16 (200/200 per full TOEIC set & IELTS Academic).
 */
export const STATIC_EXAM_EXPLANATIONS: Record<
  string,
  Record<number, Omit<StaticQuestionExplanation, 'source'>>
> = {};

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
