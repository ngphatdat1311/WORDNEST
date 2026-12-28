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
    'ABCCACBAAACCCBABCABCBBCBCCAABABDCBCAABBAADABADCBBADAADDDCBBABDBBDBADBCCCADCBCADBCBCDBDCDCBAACDCDCADA'
  ),
  'toeic-ai-450-t1-rc': expandAnswerKeyString(
    101,
    'CDADCDCADADBAADDDBDDCDCBCADBDCBCDBBAAACCDACBAABDCCCABBBCAAABBAADBABBACDACDCCBBCDABBACDABCBBABBCDADCD'
  ),
  'toeic-ai-600-t1-lc': expandAnswerKeyString(
    1,
    'ADBDAACCBBAABBCCAACCAACABBCABACADBABCDDDACCBCAACDCBBDABDABCBCAACDDBBACBDADBDCBACDABBDDCBCDAACCADBCDB'
  ),
  'toeic-ai-600-t1-rc': expandAnswerKeyString(
    101,
    'DBADBBDDBCBDDBDBBAAADBCABCCCBDCACBCCCDADBBDDABAAADCDCDDDBCBDABBAACCCBACAAABCCCDCCDDBBDAADBBCADABCACD'
  ),
  'toeic-ai-750-t1-lc': expandAnswerKeyString(
    1,
    'DBDCCABBBCBCACCABABAACCCBABABCADACDACDBBBCDDADCACCCABCABBBCAABDADBBCABBDDBDBCBAACDBACADBCBCCDCBDAADD'
  ),
  'toeic-ai-750-t1-rc': expandAnswerKeyString(
    101,
    'DBDBBCDBAADCBCCACCBCADADABBACCCADBCBDCCDBDABCBABACDACBCBDDCAACBBADDACADBBCDBBADBAACDCDAADADBBDDDBCCA'
  ),
  'toeic-ai-850-t1-lc': expandAnswerKeyString(
    1,
    'DDBCDABCACCACAABBACACABCBABBBACCAADCCAABCBDBDADDCDCDCBDBCBDABCACCADDBBBABCCCADBDACDABDAAADDBAAABCBCC'
  ),
  'toeic-ai-850-t1-rc': expandAnswerKeyString(
    101,
    'CCDBDADCDDAAABDCDDABCBCCBBDDDBBDBBDACCBABAABACACCBCABCCCBDABCBDDBCAABACDAADDDACACCABDCDBAADCBCADBBCB'
  ),
  'toeic-ai-600-t2-lc': expandAnswerKeyString(
    1,
    'ACACDCABCBCBCBCABBAAABACCBACCCBDAADACDCDCACDCCDCBBADADDBBBCADADDBABBCBCDABBCDBBCAACDDAABBCBBACABDACA'
  ),
  'toeic-ai-600-t2-rc': expandAnswerKeyString(
    101,
    'DAACDACCCDDBDCBADCADAABBDDCBADBDDDADDBAABCCBABABAABDBBDACDDCCACBBDBCABCCCDCCADBBCCDBABBCDAABBDAAACDA'
  ),
  ...GENERATED_EXPANDED_KEYS,
};
