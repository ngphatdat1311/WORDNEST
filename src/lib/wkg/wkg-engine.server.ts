/**
 * WordNest Knowledge Graph (WKG) Runtime Remediation Engine — Server-Only.
 *
 * Loads `src/server-data/knowledge-graph/wkg-core.json` once into a RAM singleton
 * and executes deterministic wrong-answer diagnosis, L1 root-cause lookup,
 * isomorphic drill selection, FSRS v5 difficulty calibration, and Cô My prompt
 * briefing compression in < 5ms with 0 AI tokens.
 */

import fs from 'node:fs';
import path from 'node:path';
import type { TrapErrorCode } from '../exam-tutor/mistake-fingerprint.ts';
import {
  DETAILED_TRAP_CODES,
  getParentTrapCode,
  isDetailedTrapCode,
  WKG_TRAP_TAXONOMY,
  type DetailedTrapCode,
  type WkgL1Pattern,
} from './wkg-taxonomy.ts';

function assertServerOnly(moduleName: string): void {
  if (typeof window !== 'undefined') {
    throw new Error(
      `[SECURITY] Server-only module "${moduleName}" cannot be executed in a browser environment.`
    );
  }
}

assertServerOnly('wkg-engine.server.ts');

export type OptionLetter = 'A' | 'B' | 'C' | 'D';
export type WkgQuestionSource = 'full_exam' | 'custom_bank';

export interface WkgDistractorNode {
  reasonVi: string;
  trapCode: DetailedTrapCode;
}

export interface WkgQuestionNode {
  qKey: string;
  examId: string;
  qNum: number;
  bankId?: string;
  source: WkgQuestionSource;
  part: number;
  band: string;
  bandMidpoint: number;
  correctOption: OptionLetter;
  primaryTrap: DetailedTrapCode;
  theoryTitle: string;
  distractors: Partial<Record<OptionLetter, WkgDistractorNode>>;
  lexemeIds: string[];
  paraphraseIds: string[];
  collocationIds: string[];
}

export interface WkgLexemeNode {
  id: string;
  word: string;
  ipa: string;
  meaningVi: string;
  pos?: string;
  qCount: number;
}

export interface WkgParaphraseNode {
  id: string;
  fromPhrase: string;
  toPhrase: string;
  meaningVi: string;
  context: string;
  partBias: number[];
  freqWeight: number;
  trapCode: DetailedTrapCode;
}

export interface WkgCollocationNode {
  id: string;
  pattern: string;
  meaningVi: string;
  wrongViTransfer: string;
  context: string;
  trapCode: DetailedTrapCode;
  freqWeight: number;
}

export interface WkgMiniQuizNode {
  id: string;
  qKey: string;
  trapCode: DetailedTrapCode;
  bandMidpoint: number;
  prompt: string;
  options: [string, string];
  correctIdx: 0 | 1;
  microExplainVi: string;
}

export interface WkgTrapIndexNode {
  code: DetailedTrapCode;
  parentCode: TrapErrorCode;
  count: number;
  drillQKeys: string[];
  miniQuizIds: string[];
  paraphraseIds: string[];
  collocationIds: string[];
}

export interface WkgCoreGraphPayload {
  version: string;
  compiledAt: string;
  stats: {
    totalQuestions: number;
    fullExamQuestions: number;
    customBankQuestions: number;
    totalTrapCodes: number;
    coveredTrapCodes: number;
    totalLexemes: number;
    totalParaphrases: number;
    totalCollocations: number;
    totalMiniQuizzes: number;
    orphanNodes: number;
  };
  traps: Record<DetailedTrapCode, WkgTrapIndexNode>;
  lexemes: Record<string, WkgLexemeNode>;
  paraphrases: Record<string, WkgParaphraseNode>;
  collocations: Record<string, WkgCollocationNode>;
  miniQuizzes: Record<string, WkgMiniQuizNode>;
  miniQuizByQKey: Record<string, string>;
  questions: Record<string, WkgQuestionNode>;
}

export interface WkgRuntimeIndex {
  graph: WkgCoreGraphPayload;
  questionByKey: ReadonlyMap<string, WkgQuestionNode>;
  questionByExamAndNum: ReadonlyMap<string, WkgQuestionNode>;
  siblingTrapsByParent: Readonly<Record<TrapErrorCode, readonly DetailedTrapCode[]>>;
  topParaphrasesByPart: Readonly<Record<number, readonly WkgParaphraseNode[]>>;
  topCollocations: readonly WkgCollocationNode[];
  allMiniQuizIds: readonly string[];
}

export interface RemediateWrongAnswerParams {
  examId: string;
  qNum: number | string;
  chosenOption: string;
  estToeicScore?: number;
  seenQKeys?: ReadonlyArray<string>;
  seenMiniQuizIds?: ReadonlyArray<string>;
  trapCounts14d?: Readonly<Record<string, number>>;
}

export interface WkgDiagnosis {
  trapCode: DetailedTrapCode;
  parentCode: TrapErrorCode;
  trapNameVi: string;
  fixFormulaVi: string;
  distractorReasonVi: string;
  l1Cause: WkgL1Pattern;
}

export interface WkgIsomorphicDrill {
  qKey: string;
  examId: string;
  qNum: number;
  bankId?: string;
  source: WkgQuestionSource;
  part: number;
  band: string;
  bandMidpoint: number;
  trapCode: DetailedTrapCode;
  theoryTitle: string;
}

export interface WkgRelatedLexeme {
  id: string;
  word: string;
  ipa: string;
  meaningVi: string;
  pos?: string;
}

export interface WkgParaphraseItem {
  id: string;
  fromPhrase: string;
  toPhrase: string;
  meaningVi: string;
  context: string;
  partBias: number[];
  freqWeight: number;
  trapCode: DetailedTrapCode;
}

export interface WkgCollocationItem {
  id: string;
  pattern: string;
  meaningVi: string;
  wrongViTransfer: string;
  context: string;
  trapCode: DetailedTrapCode;
  freqWeight: number;
}

export interface WkgMiniQuiz10s {
  id: string;
  qKey: string;
  trapCode: DetailedTrapCode;
  bandMidpoint: number;
  prompt: string;
  options: [string, string];
  correctIdx: 0 | 1;
  microExplainVi: string;
}

export interface WkgFsrsRecommendation {
  /** Compatible with FSRS v5 difficulty scale in src/lib/srs.ts, bounded to [2.5, 9.5] */
  initialDifficulty: number;
  /** Compatible with FSRS v5 initial stability in days */
  initialStabilityDays: number;
  targetWords: string[];
}

export interface WkgRemediationResult {
  qKey: string;
  examId: string;
  qNum: number;
  part: number;
  band: string;
  correctOption: OptionLetter;
  chosenOption: OptionLetter;
  diagnosis: WkgDiagnosis;
  isomorphicDrills: WkgIsomorphicDrill[];
  relatedLexemes: WkgRelatedLexeme[];
  paraphrases: WkgParaphraseItem[];
  collocations: WkgCollocationItem[];
  miniQuiz10s: WkgMiniQuiz10s;
  fsrsRecommendation: WkgFsrsRecommendation;
  /** Ultra-compressed briefing (<= 380 chars / <= 120 tokens) ready for Cô My AI prompt */
  wkgBriefing: string;
  computeTimeMs: number;
}

const WKG_SINGLETON_SYMBOL = Symbol.for('wordnest.wkgRuntimeIndex.v2');
const globalForWkg = globalThis as unknown as Record<symbol, WkgRuntimeIndex | undefined>;

const MAX_BRIEFING_CHARS = 380;
const MAX_DRILLS = 3;
const MAX_LEXEMES = 5;
const MAX_PARAPHRASES = 3;
const MAX_COLLOCATIONS = 3;

function resolveWkgCorePath(): string {
  return path.resolve(process.cwd(), 'src', 'server-data', 'knowledge-graph', 'wkg-core.json');
}

/**
 * Loads `wkg-core.json` once into a RAM singleton and builds O(1) lookup indexes.
 */
export function getWkgIndex(): WkgRuntimeIndex {
  const cached = globalForWkg[WKG_SINGLETON_SYMBOL];
  if (cached) return cached;

  const filePath = resolveWkgCorePath();
  const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8');
  const graph = JSON.parse(raw) as WkgCoreGraphPayload;

  const questionByKey = new Map<string, WkgQuestionNode>();
  const questionByExamAndNum = new Map<string, WkgQuestionNode>();

  for (const [qKey, node] of Object.entries(graph.questions)) {
    questionByKey.set(qKey, node);
    questionByExamAndNum.set(`${node.examId}#${node.qNum}`, node);
    if (node.bankId) {
      questionByKey.set(`custom-bank#${node.bankId}`, node);
    }
  }

  const siblingTrapsByParent: Record<TrapErrorCode, DetailedTrapCode[]> = {
    E1: [],
    E2: [],
    E3: [],
    E4: [],
    E5: [],
    E6: [],
    E7: [],
    E8: [],
    E9: [],
  };
  for (const code of DETAILED_TRAP_CODES) {
    siblingTrapsByParent[getParentTrapCode(code)].push(code);
  }

  const allParaphrases = Object.values(graph.paraphrases || {}).sort((a, b) =>
    b.freqWeight !== a.freqWeight ? b.freqWeight - a.freqWeight : a.id.localeCompare(b.id)
  );
  const topParaphrasesByPart: Record<number, WkgParaphraseNode[]> = {};
  for (let p = 1; p <= 7; p++) {
    const biased = allParaphrases.filter((item) => Array.isArray(item.partBias) && item.partBias.includes(p));
    topParaphrasesByPart[p] = (biased.length >= MAX_PARAPHRASES ? biased : allParaphrases).slice(0, 12);
  }

  const topCollocations = Object.values(graph.collocations || {})
    .sort((a, b) => (b.freqWeight !== a.freqWeight ? b.freqWeight - a.freqWeight : a.id.localeCompare(b.id)))
    .slice(0, 16);

  const allMiniQuizIds = Object.keys(graph.miniQuizzes || {});

  const index: WkgRuntimeIndex = {
    graph,
    questionByKey,
    questionByExamAndNum,
    siblingTrapsByParent,
    topParaphrasesByPart,
    topCollocations,
    allMiniQuizIds,
  };

  globalForWkg[WKG_SINGLETON_SYMBOL] = index;
  return index;
}

function normalizeOption(raw: string): OptionLetter {
  const upper = String(raw || '').trim().toUpperCase();
  if (upper === 'A' || upper === 'B' || upper === 'C' || upper === 'D') {
    return upper;
  }
  return 'A';
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function resolveQuestionNode(
  index: WkgRuntimeIndex,
  examId: string,
  qNum: number | string
): WkgQuestionNode | undefined {
  const cleanExamId = String(examId || '').trim();
  const qNumStr = String(qNum ?? '').trim();
  if (!cleanExamId || !qNumStr) return undefined;

  const directKey = `${cleanExamId}#${qNumStr}`;
  return index.questionByKey.get(directKey) || index.questionByExamAndNum.get(directKey);
}

function selectIsomorphicDrills(
  index: WkgRuntimeIndex,
  currentNode: WkgQuestionNode,
  trapCode: DetailedTrapCode,
  targetScore: number,
  seenSet: ReadonlySet<string>
): WkgIsomorphicDrill[] {
  const { graph, questionByKey, siblingTrapsByParent } = index;
  const parentCode = getParentTrapCode(trapCode);

  const candidateCodes: DetailedTrapCode[] = [
    trapCode,
    ...siblingTrapsByParent[parentCode].filter((c) => c !== trapCode),
  ];

  const pickedKeys = new Set<string>();
  const scored: Array<{ node: WkgQuestionNode; score: number }> = [];

  for (let codeIdx = 0; codeIdx < candidateCodes.length; codeIdx++) {
    const code = candidateCodes[codeIdx];
    const bucket = graph.traps[code]?.drillQKeys;
    if (!bucket || bucket.length === 0) continue;

    // Exact trapCode gets priority over sibling fallback codes
    const siblingPenalty = codeIdx === 0 ? 0 : 400;

    for (let i = 0; i < bucket.length; i++) {
      const qKey = bucket[i];
      if (qKey === currentNode.qKey || seenSet.has(qKey) || pickedKeys.has(qKey)) continue;
      const cand = questionByKey.get(qKey);
      if (!cand) continue;

      pickedKeys.add(qKey);

      const bandDiff = Math.abs(cand.bandMidpoint - targetScore);
      const customBankBonus = cand.source === 'custom_bank' ? -140 : 0;
      const samePartBonus = cand.part === currentNode.part ? -95 : 0;
      const sameExamPenalty = cand.examId === currentNode.examId ? 65 : 0;
      const rankScore = bandDiff + siblingPenalty + customBankBonus + samePartBonus + sameExamPenalty;

      scored.push({ node: cand, score: rankScore });
    }

    // Stop scanning sibling buckets once we already have plenty of exact-trap candidates
    if (codeIdx === 0 && scored.length >= MAX_DRILLS) {
      break;
    }
  }

  scored.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    return a.node.qKey.localeCompare(b.node.qKey);
  });

  return scored.slice(0, MAX_DRILLS).map(({ node }) => ({
    qKey: node.qKey,
    examId: node.examId,
    qNum: node.qNum,
    ...(node.bankId ? { bankId: node.bankId } : {}),
    source: node.source,
    part: node.part,
    band: node.band,
    bandMidpoint: node.bandMidpoint,
    trapCode: node.primaryTrap,
    theoryTitle: node.theoryTitle,
  }));
}

function buildFsrsRecommendation(
  node: WkgQuestionNode,
  trapCode: DetailedTrapCode,
  parentCode: TrapErrorCode,
  l1Cause: WkgL1Pattern,
  lexemes: ReadonlyArray<WkgRelatedLexeme>,
  trapCounts14d?: Readonly<Record<string, number>>
): WkgFsrsRecommendation {
  const exactRepeats =
    trapCounts14d && typeof trapCounts14d[trapCode] === 'number' && Number.isFinite(trapCounts14d[trapCode])
      ? Math.max(0, trapCounts14d[trapCode])
      : 0;
  const parentRepeats =
    trapCounts14d && typeof trapCounts14d[parentCode] === 'number' && Number.isFinite(trapCounts14d[parentCode])
      ? Math.max(0, trapCounts14d[parentCode])
      : 0;
  const effectiveRepeats = Math.max(exactRepeats, Math.floor(parentRepeats * 0.6));

  let bandAdjust = 0;
  if (node.bandMidpoint <= 520) bandAdjust = -0.35;
  else if (node.bandMidpoint >= 880) bandAdjust = 0.75;
  else if (node.bandMidpoint >= 760) bandAdjust = 0.35;

  const repeatPenalty = Math.min(1.8, effectiveRepeats * 0.35);
  const rawDifficulty = 5.0 + l1Cause.difficultyBoost + bandAdjust + repeatPenalty;
  const initialDifficulty = Number(clamp(rawDifficulty, 2.5, 9.5).toFixed(2));

  // Higher difficulty / repeated trap -> shorter initial stability (matches FSRS_W[0..2] scale in srs.ts)
  const rawStability = 1.6 - (initialDifficulty - 5.0) * 0.22 - Math.min(0.5, effectiveRepeats * 0.12);
  const initialStabilityDays = Number(clamp(rawStability, 0.4, 3.0).toFixed(2));

  return {
    initialDifficulty,
    initialStabilityDays,
    targetWords: lexemes.map((l) => l.word),
  };
}

function buildCompactWkgBriefing(params: {
  trapCode: DetailedTrapCode;
  trapNameVi: string;
  chosenOption: OptionLetter;
  correctOption: OptionLetter;
  distractorReasonVi: string;
  l1Cause: WkgL1Pattern;
  fixFormulaVi: string;
}): string {
  const { trapCode, trapNameVi, chosenOption, correctOption, distractorReasonVi, l1Cause, fixFormulaVi } = params;
  const header = `[WKG ${trapCode}] ${truncateText(trapNameVi, 62)}`;
  const wrongPart = `Chọn (${chosenOption}≠${correctOption}): ${truncateText(distractorReasonVi, 88)}`;
  const l1Part = `L1: ${truncateText(l1Cause.contrastPair, 64)}`;
  const fixPart = `Mẹo: ${truncateText(fixFormulaVi, 108)}`;

  const combined = `${header} | ${wrongPart} | ${l1Part} | ${fixPart}`;
  if (combined.length <= MAX_BRIEFING_CHARS) return combined;
  return truncateText(combined, MAX_BRIEFING_CHARS);
}

function selectRelatedParaphrases(
  index: WkgRuntimeIndex,
  node: WkgQuestionNode,
  trapCode: DetailedTrapCode,
  parentCode: TrapErrorCode
): WkgParaphraseItem[] {
  const { graph, siblingTrapsByParent, topParaphrasesByPart } = index;
  const result: WkgParaphraseItem[] = [];
  const picked = new Set<string>();

  const pushById = (id: string): void => {
    if (result.length >= MAX_PARAPHRASES || picked.has(id)) return;
    const item = graph.paraphrases?.[id];
    if (!item) return;
    picked.add(id);
    result.push(item);
  };

  // 1. Direct question-matched paraphrases
  if (Array.isArray(node.paraphraseIds)) {
    for (const id of node.paraphraseIds) pushById(id);
  }
  // 2. Exact trapCode paraphrases
  if (result.length < MAX_PARAPHRASES) {
    for (const id of graph.traps[trapCode]?.paraphraseIds || []) {
      pushById(id);
      if (result.length >= MAX_PARAPHRASES) break;
    }
  }
  // 3. Sibling traps under same parent
  if (result.length < MAX_PARAPHRASES) {
    for (const sib of siblingTrapsByParent[parentCode]) {
      if (sib === trapCode) continue;
      for (const id of graph.traps[sib]?.paraphraseIds || []) {
        pushById(id);
        if (result.length >= MAX_PARAPHRASES) break;
      }
      if (result.length >= MAX_PARAPHRASES) break;
    }
  }
  // 4. Part-biased high-frequency fallback (O(1) pre-sorted slice)
  if (result.length < MAX_PARAPHRASES) {
    const partPool = topParaphrasesByPart[node.part] || topParaphrasesByPart[7] || [];
    for (const item of partPool) {
      pushById(item.id);
      if (result.length >= MAX_PARAPHRASES) break;
    }
  }

  return result;
}

function selectRelatedCollocations(
  index: WkgRuntimeIndex,
  node: WkgQuestionNode,
  trapCode: DetailedTrapCode,
  parentCode: TrapErrorCode
): WkgCollocationItem[] {
  const { graph, siblingTrapsByParent, topCollocations } = index;
  const result: WkgCollocationItem[] = [];
  const picked = new Set<string>();

  const pushById = (id: string): void => {
    if (result.length >= MAX_COLLOCATIONS || picked.has(id)) return;
    const item = graph.collocations?.[id];
    if (!item) return;
    picked.add(id);
    result.push(item);
  };

  // 1. Direct question-matched collocations
  if (Array.isArray(node.collocationIds)) {
    for (const id of node.collocationIds) pushById(id);
  }
  // 2. Exact trapCode collocations
  if (result.length < MAX_COLLOCATIONS) {
    for (const id of graph.traps[trapCode]?.collocationIds || []) {
      pushById(id);
      if (result.length >= MAX_COLLOCATIONS) break;
    }
  }
  // 3. Sibling traps under same parent
  if (result.length < MAX_COLLOCATIONS) {
    for (const sib of siblingTrapsByParent[parentCode]) {
      if (sib === trapCode) continue;
      for (const id of graph.traps[sib]?.collocationIds || []) {
        pushById(id);
        if (result.length >= MAX_COLLOCATIONS) break;
      }
      if (result.length >= MAX_COLLOCATIONS) break;
    }
  }
  // 4. High-frequency workplace L1 collocation fallback (O(1))
  if (result.length < MAX_COLLOCATIONS) {
    for (const item of topCollocations) {
      pushById(item.id);
      if (result.length >= MAX_COLLOCATIONS) break;
    }
  }

  return result;
}

function selectMiniQuiz10s(
  index: WkgRuntimeIndex,
  node: WkgQuestionNode,
  trapCode: DetailedTrapCode,
  parentCode: TrapErrorCode,
  targetScore: number,
  seenQuizSet: ReadonlySet<string>
): WkgMiniQuiz10s {
  const { graph, siblingTrapsByParent, allMiniQuizIds } = index;

  // 1. Exact 1-1 mini-quiz for this question's qKey (O(1))
  const exactId = graph.miniQuizByQKey?.[node.qKey];
  if (exactId && !seenQuizSet.has(exactId)) {
    const exactQuiz = graph.miniQuizzes?.[exactId];
    if (exactQuiz) return exactQuiz;
  }

  // 2. Same trapCode (or sibling traps), closest bandMidpoint, unseen
  const candidateCodes: DetailedTrapCode[] = [
    trapCode,
    ...siblingTrapsByParent[parentCode].filter((c) => c !== trapCode),
  ];

  for (const code of candidateCodes) {
    const ids = graph.traps[code]?.miniQuizIds;
    if (!ids || ids.length === 0) continue;
    let bestQuiz: WkgMiniQuizNode | null = null;
    let bestDiff = Infinity;
    // Scan at most 40 entries to keep O(1) bounded latency (< 0.05ms)
    const step = ids.length > 40 ? Math.floor(ids.length / 40) : 1;
    for (let i = 0; i < ids.length; i += step) {
      const id = ids[i];
      if (seenQuizSet.has(id)) continue;
      const cand = graph.miniQuizzes?.[id];
      if (!cand) continue;
      const diff = Math.abs(cand.bandMidpoint - targetScore);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestQuiz = cand;
        if (diff === 0) return cand;
      }
    }
    if (bestQuiz) return bestQuiz;
  }

  // 3. Fallback: exact quiz even if seen, or first available quiz in bank
  if (exactId && graph.miniQuizzes?.[exactId]) {
    return graph.miniQuizzes[exactId];
  }
  const fallbackId = allMiniQuizIds[0];
  return graph.miniQuizzes[fallbackId];
}

/**
 * Deterministic 0-token wrong-answer remediation engine (< 5ms).
 */
export function remediateWrongAnswer(
  params: RemediateWrongAnswerParams
): WkgRemediationResult | null {
  const t0 = performance.now();
  const index = getWkgIndex();
  const node = resolveQuestionNode(index, params.examId, params.qNum);
  if (!node) return null;

  const chosenOption = normalizeOption(params.chosenOption);
  const distractor = node.distractors[chosenOption];

  const trapCode: DetailedTrapCode =
    distractor && isDetailedTrapCode(distractor.trapCode)
      ? distractor.trapCode
      : node.primaryTrap;

  const trapDef = WKG_TRAP_TAXONOMY[trapCode];
  const parentCode = trapDef.parentCode;

  const distractorReasonVi =
    distractor?.reasonVi ||
    (chosenOption === node.correctOption
      ? `Phương án (${chosenOption}) là đáp án đúng.`
      : `Phương án (${chosenOption}) là bẫy nhiễu (đáp án đúng là ${node.correctOption}).`);

  const targetScore =
    typeof params.estToeicScore === 'number' && Number.isFinite(params.estToeicScore)
      ? clamp(params.estToeicScore, 200, 990)
      : node.bandMidpoint;

  const seenSet = new Set<string>(Array.isArray(params.seenQKeys) ? params.seenQKeys : []);
  const seenQuizSet = new Set<string>(Array.isArray(params.seenMiniQuizIds) ? params.seenMiniQuizIds : []);
  const isomorphicDrills = selectIsomorphicDrills(index, node, trapCode, targetScore, seenSet);

  const relatedLexemes: WkgRelatedLexeme[] = [];
  for (const lexId of node.lexemeIds) {
    if (relatedLexemes.length >= MAX_LEXEMES) break;
    const lex = index.graph.lexemes[lexId];
    if (!lex) continue;
    relatedLexemes.push({
      id: lex.id,
      word: lex.word,
      ipa: lex.ipa,
      meaningVi: lex.meaningVi,
      ...(lex.pos ? { pos: lex.pos } : {}),
    });
  }

  const paraphrases = selectRelatedParaphrases(index, node, trapCode, parentCode);
  const collocations = selectRelatedCollocations(index, node, trapCode, parentCode);
  const miniQuiz10s = selectMiniQuiz10s(index, node, trapCode, parentCode, targetScore, seenQuizSet);

  const fsrsRecommendation = buildFsrsRecommendation(
    node,
    trapCode,
    parentCode,
    trapDef.l1Pattern,
    relatedLexemes,
    params.trapCounts14d
  );

  const wkgBriefing = buildCompactWkgBriefing({
    trapCode,
    trapNameVi: trapDef.nameVi,
    chosenOption,
    correctOption: node.correctOption,
    distractorReasonVi,
    l1Cause: trapDef.l1Pattern,
    fixFormulaVi: trapDef.fixFormulaVi,
  });

  const computeTimeMs = Number((performance.now() - t0).toFixed(3));

  return {
    qKey: node.qKey,
    examId: node.examId,
    qNum: node.qNum,
    part: node.part,
    band: node.band,
    correctOption: node.correctOption,
    chosenOption,
    diagnosis: {
      trapCode,
      parentCode,
      trapNameVi: trapDef.nameVi,
      fixFormulaVi: trapDef.fixFormulaVi,
      distractorReasonVi,
      l1Cause: trapDef.l1Pattern,
    },
    isomorphicDrills,
    relatedLexemes,
    paraphrases,
    collocations,
    miniQuiz10s,
    fsrsRecommendation,
    wkgBriefing,
    computeTimeMs,
  };
}
