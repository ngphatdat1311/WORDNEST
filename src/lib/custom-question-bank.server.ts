/**
 * Server-only Custom Question Bank ("Đi chợ Tự lắp đề") — MR-02 / W2A-S3.
 * Zero-dependency runtime guard: throws immediately if executed in a browser bundle.
 */
import type {
  AiExamTargetLevel,
  ExamMistakeRecord,
  ExamPaper,
  ExamPassage,
  ExamPreStructure,
  ExamQuestion,
  ExamVocabItem,
} from '../types/exam.ts';
import { CORE_CUSTOM_QUESTION_BANK } from './bank-expansion/bank-core-48.ts';
import { BANK_FINANCE_AND_HEALTH_EXPANSION } from './bank-expansion/bank-finance-health.ts';
import { BANK_FOOD_AND_TECH_EXPANSION } from './bank-expansion/bank-food-tech.ts';
import { BANK_OFFICE_AND_TRAVEL_EXPANSION } from './bank-expansion/bank-office-travel.ts';
import {
  BANK_EXTRA_MINI_LISTENING,
  BANK_MINI_PART7_EXPANSION,
} from './bank-expansion/bank-part7-and-listening.ts';
import {
  extractMiniListeningAudioScript,
  type CustomQuestionFormat,
  type GrammarPatternId,
  type TaggedBankQuestion,
  type VocabTopicId,
} from './bank-expansion/types.ts';
import {
  CUSTOM_QUESTION_FORMATS,
  GRAMMAR_PATTERN_MAP,
  GRAMMAR_PATTERNS,
  VOCAB_TOPIC_MAP,
  VOCAB_TOPICS,
  type GrammarPatternMeta,
  type VocabTopicMeta,
} from './custom-question-bank-meta.ts';
import { resolveMediaUrl } from './media-url.ts';

function assertServerOnly(moduleName: string): void {
  if (typeof window !== 'undefined') {
    throw new Error(`[SECURITY] Server-only module "${moduleName}" cannot be executed in a browser environment.`);
  }
}

assertServerOnly('custom-question-bank.server.ts');

export type {
  CustomQuestionFormat,
  GrammarPatternId,
  GrammarPatternMeta,
  TaggedBankQuestion,
  VocabTopicId,
  VocabTopicMeta,
};
export {
  CUSTOM_QUESTION_FORMATS,
  GRAMMAR_PATTERN_MAP,
  GRAMMAR_PATTERNS,
  VOCAB_TOPIC_MAP,
  VOCAB_TOPICS,
};

/**
 * Full 373-question static TOEIC question bank (0đ token!):
 * 6 vocabulary topics · 5 grammar patterns · 4 TOEIC levels (450–990) ·
 * Part 5, 12 atomic 4-blank Part 6 passages (48 Qs), 36 Mini-Part 7 passages & 50 Mini-Listening Part 2 MP3s.
 */
const RAW_CUSTOM_QUESTION_BANK: readonly TaggedBankQuestion[] = [
  ...CORE_CUSTOM_QUESTION_BANK.map((q) => ({ ...q, format: q.format ?? ('part5' as const) })),
  ...BANK_FOOD_AND_TECH_EXPANSION,
  ...BANK_OFFICE_AND_TRAVEL_EXPANSION,
  ...BANK_FINANCE_AND_HEALTH_EXPANSION,
  ...BANK_MINI_PART7_EXPANSION,
  ...BANK_EXTRA_MINI_LISTENING,
];

export const CUSTOM_QUESTION_BANK: readonly TaggedBankQuestion[] = RAW_CUSTOM_QUESTION_BANK.map(
  (q) =>
    q.format === 'mini_listening'
      ? { ...q, audioUrl: q.audioUrl || `/audio/mini-lc-${q.id}.mp3` }
      : q
);

const BANK_BY_ID: ReadonlyMap<string, TaggedBankQuestion> = new Map(
  CUSTOM_QUESTION_BANK.map((q) => [q.id, q])
);

export interface CustomExamBuilderConfig {
  mode: 'market' | 'random';
  topics: VocabTopicId[];
  grammars: GrammarPatternId[];
  levelFilter: 'all' | AiExamTargetLevel;
  formatFilter?: 'all' | CustomQuestionFormat;
  questionCount: number;
  seed?: number;
  /** Recently practiced bank IDs pushed behind unseen questions so consecutive runs don't repeat. */
  excludeIds?: string[];
  /** Hard-excluded bank IDs strictly removed before bucketing/priority (e.g. paid mini_listening for Free tier). */
  hardExcludeIds?: string[];
  /** Previously missed bank IDs prioritized first for reinforcement. */
  priorityIds?: string[];
}

export interface CustomExamPreview {
  exactMatchCount: number;
  partialMatchCount: number;
  unseenCount: number;
  mistakePriorityCount: number;
  totalSelected: number;
  vocabCount: number;
  structureCount: number;
  selectedQuestions: TaggedBankQuestion[];
  vocabHighlights: ExamVocabItem[];
  preExamStructures: ExamPreStructure[];
}

function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed >>> 0) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Resolves a stable atomic grouping key for passage-based questions (`part6_cloze` & `part7_mini`)
 * so multi-question passages are NEVER split during custom exam assembly.
 * Priority: explicit `passageId` → fallback normalized `passageParagraphs` text.
 */
function getAtomicPassageGroupKey(q: TaggedBankQuestion): string | null {
  if (q.format !== 'part6_cloze' && q.format !== 'part7_mini') {
    return null;
  }
  const passageId = typeof q.passageId === 'string' ? q.passageId.trim() : '';
  if (passageId) {
    return `${q.format}:id:${passageId}`;
  }
  if (Array.isArray(q.passageParagraphs) && q.passageParagraphs.length > 0) {
    const normalizedText = q.passageParagraphs
      .map((p) => String(p || '').trim())
      .filter(Boolean)
      .join('\n')
      .toLowerCase();
    if (normalizedText) {
      return `${q.format}:text:${normalizedText}`;
    }
  }
  return null;
}

/**
 * Groups `part6_cloze` and `part7_mini` items sharing the same passage (`passageId` or
 * identical `passageParagraphs` text) into atomic multi-question units (preserving exact
 * question order) so neither Part 6 nor Mini-Part 7 passages are EVER split.
 * Non-passage questions (`part5`, `mini_listening`) remain single-question units.
 */
export function buildAtomicSelectionUnits(
  pool: readonly TaggedBankQuestion[]
): TaggedBankQuestion[][] {
  const units: TaggedBankQuestion[][] = [];
  const passageMap = new Map<string, TaggedBankQuestion[]>();

  for (const q of pool) {
    const groupKey = getAtomicPassageGroupKey(q);
    if (groupKey) {
      let group = passageMap.get(groupKey);
      if (!group) {
        group = [];
        passageMap.set(groupKey, group);
        units.push(group);
      }
      group.push(q);
    } else {
      units.push([q]);
    }
  }
  return units;
}

function orderAtomicUnitsWithFreshness(
  units: readonly TaggedBankQuestion[][],
  seed: number,
  prioritySet: ReadonlySet<string>,
  excludeSet: ReadonlySet<string>
): TaggedBankQuestion[][] {
  const missed: TaggedBankQuestion[][] = [];
  const fresh: TaggedBankQuestion[][] = [];
  const seen: TaggedBankQuestion[][] = [];

  for (const u of units) {
    if (u.some((q) => prioritySet.has(q.id))) {
      missed.push(u);
    } else if (u.every((q) => !excludeSet.has(q.id))) {
      fresh.push(u);
    } else {
      seen.push(u);
    }
  }
  return [
    ...deterministicShuffle(missed, seed + 3),
    ...deterministicShuffle(fresh, seed),
    ...deterministicShuffle(seen, seed + 53),
  ];
}

/**
 * Selects and orders matching questions from the static bank (0đ token!).
 * - Smart anti-repeat: always pulls missed/unseen questions before ever touching seen IDs.
 * - Atomic Part 6 integrity: Part 6 multi-sentence passages (4 linked blanks [1]..[4]) are
 *   always selected atomically as complete 4-blank units and never split.
 * - In 'random' mode: shuffles balanced questions across all topics & grammars like a real exam.
 * - In 'market' ("Đi chợ") mode: prioritizes exact Topic+Grammar matches first, then partial matches,
 *   then clean backfill if user requested more questions than the intersection size.
 */
export function previewCustomExam(config: CustomExamBuilderConfig): CustomExamPreview {
  const seed = config.seed ?? 20270130;
  const rawCount =
    typeof config.questionCount === 'number' && Number.isFinite(config.questionCount)
      ? Math.floor(config.questionCount)
      : 15;
  const count = Math.max(0, Math.min(rawCount, CUSTOM_QUESTION_BANK.length));
  const excludeSet = new Set(config.excludeIds || []);
  const hardExcludeSet = new Set(config.hardExcludeIds || []);
  const prioritySet = new Set(
    (config.priorityIds || []).filter((id) => !hardExcludeSet.has(id))
  );
  const fmtFilter = config.formatFilter || 'all';

  const allowedBank =
    hardExcludeSet.size > 0
      ? CUSTOM_QUESTION_BANK.filter((q) => !hardExcludeSet.has(q.id))
      : CUSTOM_QUESTION_BANK;

  const formatPool =
    fmtFilter === 'all'
      ? allowedBank
      : allowedBank.filter((q) => (q.format || 'part5') === fmtFilter);

  const isPart6Only = fmtFilter === 'part6_cloze';
  const isPart7MiniOnly = fmtFilter === 'part7_mini';
  const isAtomicPassageOnly = isPart6Only || isPart7MiniOnly;
  const baseFormatPool =
    isAtomicPassageOnly && formatPool.length > 0
      ? formatPool
      : formatPool.length >= count
        ? formatPool
        : allowedBank;

  const levelPool =
    config.levelFilter === 'all'
      ? baseFormatPool
      : baseFormatPool.filter((q) => q.level === config.levelFilter);

  // Never exceed the caller's requested questionCount (respects entitlement caps & atomic passage units)
  const effectiveCount = isPart6Only
    ? Math.min(baseFormatPool.length, Math.floor(count / 4) * 4)
    : isPart7MiniOnly
      ? Math.min(baseFormatPool.length, count)
      : count;

  // For level-filtered pools: keep strictly within levelPool whenever it can satisfy the request;
  // for atomic passage requests (Part 6 / Part 7 mini) exceeding one level's supply, prioritize levelPool first before backfill.
  const primaryPool =
    levelPool.length >= effectiveCount
      ? levelPool
      : isAtomicPassageOnly && levelPool.length > 0
        ? levelPool
        : baseFormatPool;
  const backfillPool =
    isAtomicPassageOnly && levelPool.length > 0 && levelPool.length < effectiveCount
      ? baseFormatPool.filter((q) => q.level !== config.levelFilter)
      : [];

  const chosen: TaggedBankQuestion[] = [];
  let exactMatchCount = 0;
  let partialMatchCount = 0;

  const appendUnitsFromPool = (
    pool: readonly TaggedBankQuestion[],
    bucketSeedOffset: number
  ) => {
    const units = buildAtomicSelectionUnits(pool);
    const tryAppendUnit = (unit: TaggedBankQuestion[], matchKind: 'exact' | 'partial' | 'rest') => {
      if (chosen.length >= effectiveCount) return;
      if (chosen.length + unit.length > effectiveCount) return;
      for (const q of unit) {
        chosen.push(q);
        if (matchKind === 'exact') exactMatchCount++;
        else if (matchKind === 'partial') partialMatchCount++;
      }
    };

    const topicsList = Array.isArray(config.topics) ? config.topics : [];
    const grammarsList = Array.isArray(config.grammars) ? config.grammars : [];
    if (config.mode === 'random' || (topicsList.length === 0 && grammarsList.length === 0)) {
      const ordered = orderAtomicUnitsWithFreshness(
        units,
        seed + bucketSeedOffset,
        prioritySet,
        excludeSet
      );
      for (const u of ordered) {
        if (chosen.length >= effectiveCount) break;
        tryAppendUnit(u, 'exact');
      }
      return;
    }

    const topicSet = new Set(topicsList);
    const grammarSet = new Set(grammarsList);
    const hasTopics = topicSet.size > 0;
    const hasGrammars = grammarSet.size > 0;

    const exact: TaggedBankQuestion[][] = [];
    const partial: TaggedBankQuestion[][] = [];
    const rest: TaggedBankQuestion[][] = [];

    for (const u of units) {
      const tMatch = !hasTopics || u.some((q) => topicSet.has(q.topic));
      const gMatch = !hasGrammars || u.some((q) => grammarSet.has(q.grammar));
      if (tMatch && gMatch) {
        exact.push(u);
      } else if (
        (hasTopics && u.some((q) => topicSet.has(q.topic))) ||
        (hasGrammars && u.some((q) => grammarSet.has(q.grammar)))
      ) {
        partial.push(u);
      } else {
        rest.push(u);
      }
    }

    const sExact = orderAtomicUnitsWithFreshness(
      exact,
      seed + bucketSeedOffset,
      prioritySet,
      excludeSet
    );
    const sPartial = orderAtomicUnitsWithFreshness(
      partial,
      seed + bucketSeedOffset + 17,
      prioritySet,
      excludeSet
    );
    const sRest = orderAtomicUnitsWithFreshness(
      rest,
      seed + bucketSeedOffset + 31,
      prioritySet,
      excludeSet
    );

    for (const u of sExact) {
      if (chosen.length >= effectiveCount) break;
      tryAppendUnit(u, 'exact');
    }
    for (const u of sPartial) {
      if (chosen.length >= effectiveCount) break;
      tryAppendUnit(u, 'partial');
    }
    for (const u of sRest) {
      if (chosen.length >= effectiveCount) break;
      tryAppendUnit(u, 'rest');
    }
  };

  appendUnitsFromPool(primaryPool, 0);
  if (chosen.length < effectiveCount && backfillPool.length > 0) {
    appendUnitsFromPool(backfillPool, 97);
  }

  let unseenCount = 0;
  let mistakePriorityCount = 0;
  for (const q of chosen) {
    if (prioritySet.has(q.id)) mistakePriorityCount++;
    if (!excludeSet.has(q.id)) unseenCount++;
  }

  // Deduplicate vocabulary highlights tied to selected questions
  const vocabMap = new Map<string, ExamVocabItem>();
  for (const q of chosen) {
    for (const v of q.vocabItems) {
      const k = v.word.trim().toLowerCase();
      if (!vocabMap.has(k)) vocabMap.set(k, v);
    }
  }
  const vocabHighlights = Array.from(vocabMap.values());

  // Build deduplicated Pre-Exam Structures for the grammar patterns present in this assembled set
  const grammarIds = Array.from(new Set(chosen.map((q) => q.grammar)));
  const preExamStructures: ExamPreStructure[] = grammarIds.map((gid) => {
    const meta = GRAMMAR_PATTERN_MAP[gid];
    const sampleQ = chosen.find((q) => q.grammar === gid);
    return {
      id: `struct-${gid}`,
      title: meta.label,
      pattern: meta.formula,
      trapVi: meta.trapSummaryVi,
      example: sampleQ
        ? `${sampleQ.theoryTitle}: ${sampleQ.theoryFormula}`
        : meta.formula,
    };
  });

  return {
    exactMatchCount,
    partialMatchCount,
    unseenCount,
    mistakePriorityCount,
    totalSelected: chosen.length,
    vocabCount: vocabHighlights.length,
    structureCount: preExamStructures.length,
    selectedQuestions: chosen,
    vocabHighlights,
    preExamStructures,
  };
}

const MINI_LISTENING_PART2_HIDDEN_PROMPT =
  '[Mini-Listening · Part 2] Bấm nút "Nghe câu hỏi" bên dưới để nghe lời thoại và chọn phản hồi phù hợp nhất (A, B hoặc C).';

function buildPartLabelForBankQuestion(q: TaggedBankQuestion): string {
  const topicLabel = VOCAB_TOPIC_MAP[q.topic].shortLabel;
  if (q.format === 'part6_cloze') return `Part 6 · Đoạn ngắn · ${topicLabel}`;
  if (q.format === 'part7_mini') return `Part 7 · Đọc hiểu ngắn · ${topicLabel}`;
  if (q.format === 'mini_listening') return `Mini-Listening · Part 2 · ${topicLabel}`;
  return `Part 5 · ${topicLabel}`;
}

function buildPassagesFromBankQuestions(selected: readonly TaggedBankQuestion[]): ExamPassage[] {
  const seen = new Map<string, ExamPassage>();
  let idx = 1;
  for (const q of selected) {
    if (!q.passageId || !q.passageParagraphs?.length || seen.has(q.passageId)) continue;
    const partLabel = q.format === 'part6_cloze' ? 'Part 6' : 'Part 7';
    seen.set(q.passageId, {
      id: q.passageId,
      label: `Đoạn ${idx} · ${partLabel}`,
      title: q.passageTitle || `Workplace Passage ${idx}`,
      subtitle: q.passageSubtitle,
      paragraphs: [
        {
          id: `${q.passageId}-p1`,
          heading: q.passageTitle,
          sentences: q.passageParagraphs.map((text, sIdx) => ({
            anchorId: `${q.passageId}-s${sIdx + 1}`,
            text,
          })),
        },
      ],
    });
    idx += 1;
  }
  return Array.from(seen.values());
}

const OPTION_LABELS_4 = ['A', 'B', 'C', 'D'] as const;
const OPTION_LABELS_3 = ['A', 'B', 'C'] as const;

/**
 * Remaps standalone option-letter references (A/B/C/D) inside Vietnamese explanation text
 * after deterministic option shuffling, while preserving quoted English grammar templates
 * such as `"Both A and B"` or `"Whether + S + V + A or B"`.
 */
export function remapOptionLettersInText(
  text: string | undefined,
  oldToNew: ReadonlyMap<string, string>
): string | undefined {
  if (!text || oldToNew.size === 0) return text;
  // Preserve double-quoted English snippets untouched
  const parts = text.split(/("[^"]*")/g);
  return parts
    .map((segment, i) => {
      if (i % 2 === 1) return segment;
      return segment.replace(
        /(?<![\p{L}\p{N}])([A-D])(?![\p{L}\p{N}])/gu,
        (match, letter: string, offset: number, full: string) => {
          const before = full.slice(Math.max(0, offset - 20), offset);
          const after = full.slice(offset + match.length, offset + match.length + 12);
          // Skip non-option English/grade constructs like "Part A", "level B", "A or B", "A and B"
          if (/(?:Part|Section|Grade|Level|Class|nhóm|mức|loại hình)\s+$/i.test(before)) {
            return match;
          }
          if (/^\s+(?:and|or|nor|to)\s+[A-D](?![\p{L}\p{N}])/iu.test(after)) {
            return match;
          }
          if (/(?:and|or|nor|to)\s+$/i.test(before)) {
            return match;
          }
          return oldToNew.get(letter) ?? match;
        }
      );
    })
    .join('');
}

/**
 * Generates a block-balanced sequence of target correct-answer slots (0..slotCount-1)
 * so every assembled custom paper or mistake drill achieves near-exact 25% A/B/C/D balance
 * (or 33% A/B/C for 3-option Mini-Listening) without predictable cycling.
 */
function buildBalancedCorrectSlotPlan(
  count: number,
  slotCount: number,
  seed: number
): number[] {
  const plan: number[] = [];
  const baseBlock = Array.from({ length: slotCount }, (_, i) => i);
  let blockIdx = 0;
  while (plan.length < count) {
    const shuffledBlock = deterministicShuffle(
      baseBlock,
      (seed ^ Math.imul(blockIdx + 1, 2654435761)) >>> 0
    );
    for (const slot of shuffledBlock) {
      if (plan.length < count) plan.push(slot);
    }
    blockIdx += 1;
  }
  return plan;
}

function buildExamQuestionFromBank(
  q: TaggedBankQuestion,
  paperId: string,
  idx: number,
  options?: { seed?: number; targetCorrectSlot?: number }
): ExamQuestion {
  const isMiniListening = q.format === 'mini_listening';
  const audioScript = isMiniListening
    ? (q.audioScript?.trim() || extractMiniListeningAudioScript(q.prompt))
    : q.audioScript?.trim() || undefined;
  const rawOptions = isMiniListening ? q.options.slice(0, 3) : q.options.slice(0, 4);
  const labels = isMiniListening ? OPTION_LABELS_3 : OPTION_LABELS_4;
  const rawCorrectLetter =
    isMiniListening && !(['A', 'B', 'C'] as const).includes(q.correctAnswer as 'A' | 'B' | 'C')
      ? 'A'
      : q.correctAnswer;

  const qSeed = ((options?.seed ?? 20270130) ^ Math.imul(idx + 17, 2246822519)) >>> 0;
  const correctOpt =
    rawOptions.find((o) => o.label === rawCorrectLetter || o.id === rawCorrectLetter) ??
    rawOptions[0];
  const distractors = deterministicShuffle(
    rawOptions.filter((o) => o !== correctOpt),
    qSeed + 19
  );
  const slotCount = rawOptions.length;
  const desiredSlot =
    typeof options?.targetCorrectSlot === 'number' &&
    options.targetCorrectSlot >= 0 &&
    options.targetCorrectSlot < slotCount
      ? options.targetCorrectSlot
      : qSeed % slotCount;

  const arrangedRaw = [...distractors];
  arrangedRaw.splice(desiredSlot, 0, correctOpt);

  const oldToNew = new Map<string, string>();
  const shuffledOptions = arrangedRaw.map((opt, pos) => {
    const newLabel = labels[pos] ?? opt.label;
    oldToNew.set(opt.label, newLabel);
    return {
      ...opt,
      id: newLabel,
      label: newLabel,
    };
  });
  const correctAnswer = labels[desiredSlot] ?? rawCorrectLetter;

  return {
    id: `${paperId}__${q.id}`,
    number: idx + 1,
    partLabel: buildPartLabelForBankQuestion(q),
    ...(q.passageId ? { passageId: q.passageId } : {}),
    type: 'mcq',
    prompt: isMiniListening ? MINI_LISTENING_PART2_HIDDEN_PROMPT : q.prompt,
    ...(audioScript ? { audioScript } : {}),
    ...(q.audioUrl ? { audioUrl: resolveMediaUrl(q.audioUrl) || q.audioUrl } : {}),
    ...(q.evidenceQuote ? { evidenceQuote: q.evidenceQuote } : {}),
    options: shuffledOptions,
    correctAnswer,
    hasAnswerKey: true,
    skillTags: [q.grammar, q.topic],
    topicTag: VOCAB_TOPIC_MAP[q.topic].shortLabel,
    grammarTag: GRAMMAR_PATTERN_MAP[q.grammar].shortLabel,
    vocabTags: q.vocabItems.map((v) => v.word),
    trapNoteVi: remapOptionLettersInText(q.trapNoteVi, oldToNew) ?? q.trapNoteVi,
    socraticHintVi: remapOptionLettersInText(q.socraticHintVi, oldToNew) ?? q.socraticHintVi,
    explanationVi: remapOptionLettersInText(q.explanationVi, oldToNew) ?? q.explanationVi,
    theoryTitle: q.theoryTitle,
    theoryFormula: q.theoryFormula,
    partTipVi: remapOptionLettersInText(q.trapNoteVi, oldToNew) ?? q.trapNoteVi,
  };
}

export function extractBankQuestionId(questionId: string): string | null {
  if (!questionId) return null;
  if (BANK_BY_ID.has(questionId)) return questionId;
  const sep = questionId.indexOf('__');
  if (sep >= 0) {
    const candidate = questionId.slice(sep + 2);
    if (BANK_BY_ID.has(candidate)) return candidate;
  }
  return null;
}

/**
 * Maps a learner's Mistake Notebook records to concrete bank IDs (direct matches first)
 * plus weak topic/grammar tags from full TOEIC exams.
 */
export function resolveMistakeBankMatches(mistakes: readonly ExamMistakeRecord[]): {
  directBankIds: string[];
  weakTopics: VocabTopicId[];
  weakGrammars: GrammarPatternId[];
} {
  const directSet = new Set<string>();
  const topicSet = new Set<VocabTopicId>();
  const grammarSet = new Set<GrammarPatternId>();
  const promptIndex = new Map(
    CUSTOM_QUESTION_BANK.map((q) => [q.prompt.trim().toLowerCase(), q.id])
  );

  for (const m of mistakes) {
    const byId = extractBankQuestionId(m.questionId);
    if (byId) {
      directSet.add(byId);
    } else if (m.prompt) {
      const byPrompt = promptIndex.get(m.prompt.trim().toLowerCase());
      if (byPrompt) directSet.add(byPrompt);
    }

    for (const rawTag of m.skillTags || []) {
      const tag = String(rawTag || '').toLowerCase();
      if (tag in VOCAB_TOPIC_MAP) topicSet.add(tag as VocabTopicId);
      if (tag in GRAMMAR_PATTERN_MAP) grammarSet.add(tag as GrammarPatternId);
      // Map full-exam TOEIC skill tags to reinforcement grammars
      if (tag.includes('word_form') || tag.includes('part5') || tag.includes('vocab')) {
        grammarSet.add('word_form');
      }
      if (tag.includes('tense') || tag.includes('verb')) grammarSet.add('tenses');
      if (tag.includes('prep') || tag.includes('conj') || tag.includes('part6')) {
        grammarSet.add('prepositions_conj');
      }
      if (tag.includes('relative') || tag.includes('clause')) grammarSet.add('relative_clauses');
      if (tag.includes('passive') || tag.includes('cond')) grammarSet.add('conditionals_passive');
    }
  }

  return {
    directBankIds: Array.from(directSet),
    weakTopics: Array.from(topicSet),
    weakGrammars: Array.from(grammarSet),
  };
}

/**
 * Builds a personalized 1-click "Luyện lại đúng câu hay sai của tôi" drill paper
 * directly from the learner's Mistake Notebook (`examMistakes`).
 * - Includes all directly matched bank mistakes first.
 * - Supplements with targeted reinforcement questions matching the learner's weak skills
 *   so even mistakes logged from 200-Q full TOEIC tests produce an actionable drill!
 */
export function assembleMistakeDrillPaper(
  mistakes: readonly ExamMistakeRecord[],
  options?: { maxQuestions?: number; seed?: number; excludeIds?: readonly string[] }
): ExamPaper | null {
  if (!mistakes || mistakes.length === 0) return null;

  const maxQ = Math.max(5, Math.min(options?.maxQuestions ?? 20, 30));
  const seed = options?.seed ?? 20270217;
  const blockedIds = new Set(options?.excludeIds || []);
  const { directBankIds, weakTopics, weakGrammars } = resolveMistakeBankMatches(mistakes);

  const chosen: TaggedBankQuestion[] = [];
  const chosenIds = new Set<string>();

  for (const id of directBankIds) {
    if (chosen.length >= maxQ) break;
    if (blockedIds.has(id)) continue;
    const item = BANK_BY_ID.get(id);
    if (!item || chosenIds.has(item.id)) continue;
    if ((item.format === 'part6_cloze' || item.format === 'part7_mini') && item.passageId) {
      const siblings = CUSTOM_QUESTION_BANK.filter(
        (q) => q.passageId === item.passageId && !blockedIds.has(q.id)
      );
      if (chosen.length + siblings.length <= maxQ) {
        for (const sib of siblings) {
          if (!chosenIds.has(sib.id)) {
            chosen.push(sib);
            chosenIds.add(sib.id);
          }
        }
      }
      continue;
    }
    chosen.push(item);
    chosenIds.add(item.id);
  }

  // Target at least min(maxQ, max(mistakes.length, 10)) questions by pulling targeted weak-skill reinforcement
  const targetCount = Math.min(maxQ, Math.max(chosen.length, Math.min(mistakes.length, 15), 10));
  if (chosen.length < targetCount) {
    const supplement = previewCustomExam({
      mode: weakTopics.length > 0 || weakGrammars.length > 0 ? 'market' : 'random',
      topics: weakTopics,
      grammars: weakGrammars,
      levelFilter: 'all',
      questionCount: targetCount - chosen.length,
      seed,
      excludeIds: Array.from(chosenIds),
      ...(blockedIds.size > 0 ? { hardExcludeIds: Array.from(blockedIds) } : {}),
    });
    const supplementUnits = buildAtomicSelectionUnits(supplement.selectedQuestions);
    for (const unit of supplementUnits) {
      if (chosen.length >= targetCount) break;
      if (unit.some((q) => chosenIds.has(q.id))) continue;
      if (chosen.length + unit.length > targetCount) continue;
      for (const q of unit) {
        chosen.push(q);
        chosenIds.add(q.id);
      }
    }
  }

  const nowId = `wn-mistake-drill-${Date.now().toString(36)}`;
  const vocabMap = new Map<string, ExamVocabItem>();
  for (const q of chosen) {
    for (const v of q.vocabItems) {
      const k = v.word.trim().toLowerCase();
      if (!vocabMap.has(k)) vocabMap.set(k, v);
    }
  }
  const grammarIds = Array.from(new Set(chosen.map((q) => q.grammar)));
  const preExamStructures: ExamPreStructure[] = grammarIds.map((gid) => {
    const meta = GRAMMAR_PATTERN_MAP[gid];
    const sampleQ = chosen.find((q) => q.grammar === gid);
    return {
      id: `struct-${gid}`,
      title: meta.label,
      pattern: meta.formula,
      trapVi: meta.trapSummaryVi,
      example: sampleQ ? `${sampleQ.theoryTitle}: ${sampleQ.theoryFormula}` : meta.formula,
    };
  });

  const passages = buildPassagesFromBankQuestions(chosen);
  const orderedChosen = [
    ...chosen.filter((q) => !q.passageId),
    ...passages.flatMap((p) => chosen.filter((q) => q.passageId === p.id)),
  ];

  const fourOptSlotPlan = buildBalancedCorrectSlotPlan(orderedChosen.length, 4, seed + 101);
  const threeOptSlotPlan = buildBalancedCorrectSlotPlan(orderedChosen.length, 3, seed + 211);
  let fourIdx = 0;
  let threeIdx = 0;
  const questions: ExamQuestion[] = orderedChosen.map((q, idx) => {
    const targetCorrectSlot =
      q.format === 'mini_listening'
        ? threeOptSlotPlan[threeIdx++]
        : fourOptSlotPlan[fourIdx++];
    return buildExamQuestionFromBank(q, nowId, idx, { seed, targetCorrectSlot });
  });

  const directLabel =
    directBankIds.length > 0
      ? `${Math.min(directBankIds.length, chosen.length)} câu từng làm sai + ${Math.max(0, chosen.length - directBankIds.length)} câu củng cố cùng dạng`
      : `${chosen.length} câu củng cố đúng các dạng hay sai trong Sổ lỗi (${mistakes.length} lỗi)`;

  return {
    id: nowId,
    track: 'toeic_lr',
    skill: 'reading',
    sourceGroup: 'WordNest',
    examOrigin: 'ai_generated',
    targetLevel: '600-700',
    isLibraryDriveExam: false,
    isCustomPdf: false,
    title: `Ôn Tập Lỗi Sai Cá Nhân · ${chosen.length} câu`,
    subtitle: directLabel,
    badge: 'ÔN LỖI SAI · CÁ NHÂN HÓA',
    durationMin: Math.max(8, Math.round(chosen.length * 0.85)),
    levelLabel: 'Cá nhân hóa theo Sổ lỗi',
    description: directLabel,
    passages,
    questions,
    vocabHighlights: Array.from(vocabMap.values()),
    topicTags: Array.from(new Set(chosen.map((q) => VOCAB_TOPIC_MAP[q.topic].shortLabel))),
    grammarTags: grammarIds.map((gid) => GRAMMAR_PATTERN_MAP[gid].shortLabel),
    preExamStructures,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Assembles a complete, ready-to-launch ExamPaper (with valid answers, Tier-1 explanations,
 * trap warnings, and Pre-Exam Warm-up vocab + structures) from the 300-question static bank (0đ token!).
 */
export function assembleCustomExamPaper(config: CustomExamBuilderConfig): ExamPaper {
  const preview = previewCustomExam(config);
  const nowId = `wn-custom-${config.mode}-${Date.now().toString(36)}`;

  const topicLabels =
    config.mode === 'market' && config.topics.length > 0
      ? config.topics.map((id) => VOCAB_TOPIC_MAP[id].shortLabel)
      : ['Trộn tổng hợp 6 chủ đề'];

  const grammarLabels =
    config.mode === 'market' && config.grammars.length > 0
      ? config.grammars.map((id) => GRAMMAR_PATTERN_MAP[id].shortLabel)
      : ['Đủ 5 dạng ngữ pháp & bẫy đề thật'];

  const title =
    config.mode === 'random'
      ? `Đề Thực Chiến Ngẫu Nhiên · ${preview.totalSelected} câu`
      : `Đề Tự Lắp: ${topicLabels.slice(0, 2).join(' + ')}${topicLabels.length > 2 ? ` (+${topicLabels.length - 2})` : ''}`;

  const subtitle =
    config.mode === 'random'
      ? `Trộn ngẫu nhiên như đề thi thật (${preview.totalSelected} câu · ${preview.vocabCount} từ vựng lõi)`
      : `Chủ đề: ${topicLabels.join(', ')} · Cấu trúc: ${grammarLabels.join(', ')}`;

  const paperSeed = config.seed ?? 20270130;
  const passages = buildPassagesFromBankQuestions(preview.selectedQuestions);
  const orderedSelected = [
    ...preview.selectedQuestions.filter((q) => !q.passageId),
    ...passages.flatMap((p) => preview.selectedQuestions.filter((q) => q.passageId === p.id)),
  ];
  const fourOptSlotPlan = buildBalancedCorrectSlotPlan(
    orderedSelected.length,
    4,
    paperSeed + 101
  );
  const threeOptSlotPlan = buildBalancedCorrectSlotPlan(
    orderedSelected.length,
    3,
    paperSeed + 211
  );
  let fourIdx = 0;
  let threeIdx = 0;
  const questions: ExamQuestion[] = orderedSelected.map((q, idx) => {
    const targetCorrectSlot =
      q.format === 'mini_listening'
        ? threeOptSlotPlan[threeIdx++]
        : fourOptSlotPlan[fourIdx++];
    return buildExamQuestionFromBank(q, nowId, idx, {
      seed: paperSeed,
      targetCorrectSlot,
    });
  });

  const durationMin = Math.max(8, Math.round(preview.totalSelected * 0.8));

  return {
    id: nowId,
    track: 'toeic_lr',
    skill: 'reading',
    sourceGroup: 'WordNest',
    examOrigin: 'ai_generated',
    targetLevel: config.levelFilter === 'all' ? '600-700' : config.levelFilter,
    isLibraryDriveExam: false,
    isCustomPdf: false,
    title,
    subtitle,
    badge: config.mode === 'random' ? 'NGẪU NHIÊN · THI THẬT' : 'ĐI CHỢ · TỰ LẮP ĐỀ',
    durationMin,
    levelLabel:
      config.levelFilter === 'all'
        ? 'Trộn nhiều mức (450–990)'
        : `Level ${config.levelFilter}`,
    description: subtitle,
    passages,
    questions,
    vocabHighlights: preview.vocabHighlights,
    topicTags: topicLabels,
    grammarTags: grammarLabels,
    preExamStructures: preview.preExamStructures,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Strips all answer keys, explanations, hints, and trap notes from an assembled
 * custom exam paper before returning it for authentic Mock Test mode (`MR-02`).
 */
export function stripCustomExamAnswersForMock(paper: ExamPaper): ExamPaper {
  return {
    ...paper,
    questions: paper.questions.map((q) => ({
      ...q,
      correctAnswer: '',
      hasAnswerKey: false,
      explanationVi: '',
      trapNoteVi: undefined,
      socraticHintVi: '',
      theoryTitle: undefined,
      theoryFormula: undefined,
      partTipVi: undefined,
      evidenceQuote: undefined,
    })),
  };
}

/**
 * Looks up a server-side bank item by its bank ID (e.g. `bank-food-01`) or full
 * assembled question ID (e.g. `wn-custom-market-xyz__bank-food-01`).
 */
export function getServerBankQuestionById(questionId: string): TaggedBankQuestion | null {
  const bankId = extractBankQuestionId(questionId);
  if (!bankId) return null;
  return BANK_BY_ID.get(bankId) || null;
}
