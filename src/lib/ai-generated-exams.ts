/**
 * Client-safe WordNest Exclusive Exam catalog facade (MR-02 / W2A-S3).
 * Delegates strictly to `ai-generated-exams-meta.ts` so ZERO answer keys or
 * server-only registries can ever be compiled into client bundles.
 */
export {
  AI_EXAM_LEVELS,
  AI_EXAM_LEVEL_MAP,
  AI_GENERATED_EXAM_SPECS,
  FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS,
  PAID_WORDNEST_EXAM_IDS,
  buildAiExamQuestionsMeta as buildAiExamQuestions,
  buildAiGeneratedExamsMeta as buildAiGeneratedExams,
  getExclusiveWordNestAssetSet,
  isFreeOperationalSampleExamId,
  isPaidWordNestExamId,
  type AiExamLevelMeta,
  type AiGeneratedExamSpec,
} from './ai-generated-exams-meta.ts';

import type { ExamPaper } from '../types/exam.ts';
import { buildAiGeneratedExamsMeta } from './ai-generated-exams-meta.ts';

export const AI_GENERATED_EXAMS: ExamPaper[] = buildAiGeneratedExamsMeta();
