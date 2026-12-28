/**
 * Server-only WordNest Exam Answer Keys store (MR-02 / W2A-S3).
 * Zero-dependency runtime guard — MUST NEVER be imported from any `'use client'` module.
 */
import { AI_EXAM_ANSWER_KEYS, expandAnswerKeyString } from './ai-exam-answer-keys.ts';
import { OFFICIAL_EXAM_ANSWER_KEYS } from './exam-answer-keys.ts';
import { isExternalCopyrightedExamsEnabled } from './feature-flags.ts';

function assertServerOnly(moduleName: string): void {
  if (typeof window !== 'undefined') {
    throw new Error(`[SECURITY] Server-only module "${moduleName}" cannot be executed in a browser environment.`);
  }
}

assertServerOnly('ai-exam-answer-keys.server.ts');

export { AI_EXAM_ANSWER_KEYS, expandAnswerKeyString };

/**
 * Returns the authoritative server-side answer key map for an examId,
 * respecting `isExternalCopyrightedExamsEnabled()` for third-party books.
 */
export function getServerExamAnswerKeys(examId: string): Record<number, string> | null {
  const cleanId = String(examId || '').trim();
  if (!cleanId) return null;
  if (AI_EXAM_ANSWER_KEYS[cleanId]) {
    return AI_EXAM_ANSWER_KEYS[cleanId];
  }
  if (isExternalCopyrightedExamsEnabled() && OFFICIAL_EXAM_ANSWER_KEYS[cleanId]) {
    return OFFICIAL_EXAM_ANSWER_KEYS[cleanId];
  }
  return null;
}
