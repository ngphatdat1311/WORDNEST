/**
 * Exclusive WordNest TOEIC Practice Exam Answer Keys (100% self-authored, copyright-clean).
 *
 * Kept strictly separated from `exam-answer-keys.ts` so client bundles never pull in
 * third-party publisher keys (ETS / Hackers / YBM / Sinagong).
 */

import { GENERATED_EXAM_REGISTRY } from './generated-exams-registry.ts';

export function expandAnswerKeyString(startNum: number, compact: string): Record<number, string> {
  const out: Record<number, string> = {};
  for (let i = 0; i < compact.length; i++) {
    out[startNum + i] = compact[i];
  }
  return out;
}

const GENERATED_EXPANDED_KEYS: Record<string, Record<number, string>> = {};
for (const spec of GENERATED_EXAM_REGISTRY.specs) {
  const compact = GENERATED_EXAM_REGISTRY.answerKeys[spec.id];
  if (compact) {
    GENERATED_EXPANDED_KEYS[spec.id] = expandAnswerKeyString(spec.qSpec.startNum, compact);
  }
}

export const AI_EXAM_ANSWER_KEYS: Record<string, Record<number, string>> = {
  'toeic-ai-450-t1-lc': expandAnswerKeyString(
    1,
    'BDACDBACBACBABCBACBACBACBACBABCADBCADBDACBDACBDACBDCADBCBDDACBCDACDCDBDACBDACADACBDBACDBABDBCADCBCAD'
  ),
  'toeic-ai-450-t1-rc': expandAnswerKeyString(
    101,
    'BACDBACDBACDABCDBADCBACDBACDBCACBDBDACCADBDBCABDACDBCAADBCADBDADBCAACBDCDABBDACDACDBADACBDCBADCADBCA'
  ),
  'toeic-ai-600-t1-lc': expandAnswerKeyString(
    1,
    'CADBADBACBACABCABCBACBACBACBACBBDACBDACBDACBADCBADACBDACBADCBACDBCADBACADBDACBADBCACDBADCABDBACBDACB'
  ),
  'toeic-ai-600-t1-rc': expandAnswerKeyString(
    101,
    'CADBACDBACDBACBDACBDACBDACBDACBDACCADBACBDCADBBDACDBCABDACBDACBDABCBDACACBDCADBACDABCBDACBDACBACBDAD'
  ),
  'toeic-ai-750-t1-lc': expandAnswerKeyString(
    1,
    'BDACBACBACBACBACBACBACBABCABCABCADBACDBACBDADBCADBACDBACADBCAACDBCDACBBDACADBCADBCADBCADBCADACBDACBD'
  ),
  'toeic-ai-750-t1-rc': expandAnswerKeyString(
    101,
    'BDACADBCADBCADBCADBCADBCADBCADCADBADCBBADCABDCCADBACBDCADBCADABCBADACBDBCADACBDCBDACBCBDACBADCADBACB'
  ),
  'toeic-ai-850-t1-lc': expandAnswerKeyString(
    1,
    'DACBCBBCABCABCABCABCABCABCABCABACDBDACBADBCACDBACDABCDABCADBCCADCBADBACADBDACADBCADBCADCBDACABCADBDA'
  ),
  'toeic-ai-850-t1-rc': expandAnswerKeyString(
    101,
    'CADBACDBACDBACDBACDBACDBACDBACBDACCADBADBCBCADBDACDBCABDACBDACDBADCBADCACBDACBDACDBACBDACBDACBDACBDA'
  ),
  'toeic-ai-600-t2-lc': expandAnswerKeyString(
    1,
    'BACDBDBACBCACBACABCBCABCABACBACDBCADCBCADCABDACBDADBCADBCADBCCDADBABCDBDCADCBCAADBDACBDACBDACDBDCACD'
  ),
  'toeic-ai-600-t2-rc': expandAnswerKeyString(
    101,
    'CABDCABDACDBCDBACBDACBADCBADCABDACACDBCABDDBACBCDABCDACBDCABDBCADBCADBCBCADDBACBCDBADBADCADCBADBDACC'
  ),
  ...GENERATED_EXPANDED_KEYS,
};
