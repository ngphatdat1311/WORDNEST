import type { AiExamTargetLevel, ExamVocabItem } from '../../types/exam.ts';

export type VocabTopicId =
  | 'dining_food'
  | 'construction_tech'
  | 'office_hr'
  | 'travel_hotel'
  | 'finance_shopping'
  | 'health_service';

export type GrammarPatternId =
  | 'tenses'
  | 'word_form'
  | 'prepositions_conj'
  | 'relative_clauses'
  | 'conditionals_passive';

export type CustomQuestionFormat = 'part5' | 'part6_cloze' | 'part7_mini' | 'mini_listening';

export interface TaggedBankQuestion {
  id: string;
  topic: VocabTopicId;
  grammar: GrammarPatternId;
  level: AiExamTargetLevel;
  format?: CustomQuestionFormat;
  prompt: string;
  audioScript?: string;
  audioUrl?: string;
  passageId?: string;
  passageTitle?: string;
  passageSubtitle?: string;
  passageParagraphs?: string[];
  evidenceQuote?: string;
  options: Array<{ id: 'A' | 'B' | 'C' | 'D'; label: 'A' | 'B' | 'C' | 'D'; text: string }>;
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  trapNoteVi: string;
  explanationVi: string;
  socraticHintVi: string;
  theoryTitle: string;
  theoryFormula: string;
  vocabItems: ExamVocabItem[];
}

export interface CompactBankTuple {
  id: string;
  topic: VocabTopicId;
  grammar: GrammarPatternId;
  level: AiExamTargetLevel;
  format?: CustomQuestionFormat;
  prompt: string;
  audioScript?: string;
  opts: [string, string, string] | [string, string, string, string];
  ans: 'A' | 'B' | 'C' | 'D';
  trap: string;
  exp: string;
  hint: string;
  title: string;
  formula: string;
  vocab: [string, string, string, string, ExamVocabItem['type']];
}

export interface Part6PassageBlankSpec {
  id: string;
  blankNumber: 1 | 2 | 3 | 4;
  grammar: GrammarPatternId;
  prompt: string;
  opts: [string, string, string, string];
  ans: 'A' | 'B' | 'C' | 'D';
  evidenceQuote: string;
  trap: string;
  exp: string;
  hint: string;
  title: string;
  formula: string;
  vocab: [string, string, string, string, ExamVocabItem['type']];
}

export interface Part6PassageSpec {
  passageId: string;
  topic: VocabTopicId;
  level: AiExamTargetLevel;
  title: string;
  subtitle: string;
  paragraphs: string[];
  blanks: [
    Part6PassageBlankSpec,
    Part6PassageBlankSpec,
    Part6PassageBlankSpec,
    Part6PassageBlankSpec,
  ];
}

const LETTERS_4: readonly ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
const LETTERS_PART2: readonly ('A' | 'B' | 'C')[] = ['A', 'B', 'C'];
const PART6_PASSAGE_ANSWER_PERMUTATIONS: readonly (readonly ('A' | 'B' | 'C' | 'D')[])[] = [
  ['B', 'D', 'A', 'C'],
  ['C', 'A', 'D', 'B'],
  ['A', 'C', 'B', 'D'],
  ['D', 'B', 'C', 'A'],
];

export function extractMiniListeningAudioScript(prompt: string): string {
  const quoted = prompt.match(/[""“]([^""”]+)[""”]/);
  if (quoted && quoted[1].trim().length > 0 && !/^_+$/.test(quoted[1].trim())) {
    return quoted[1].trim();
  }
  return prompt
    .replace(/^\[[^\]]+\]\s*/g, '')
    .replace(/\s*[—–-]\s*[""“]?_{2,}[""”]?\s*$/g, '')
    .trim();
}

function remapOptionLetterRefs(str: string, oldL: string, newL: string): string {
  if (!str || oldL === newL) return str;
  const protectedTokens: string[] = [];
  const protectRe =
    /(?<![A-Za-zÀ-ỹ0-9_])(?:A\.M\.|P\.M\.)|(?:[Nn]hà\s+ga|[Cc]ổng|[Kk]hu|[Pp]hòng|[Tt]òa|[Ss]ảnh|[Ll]ối|[Tt]uyến|[Bb]ến)\s+[A-D](?![A-Za-zÀ-ỹ0-9_])|\b(?:Wing\s+[A-D]|Zone\s+[A-D]|Site\s+[A-D]|Room\s+\d*[A-D]|Pillar\s+[A-D]|Terminal\s+[A-D]|Both\s+A\s+and\s+B|A\s+and\s+B|A\s+or\s+B|B1\+?|C1|Q&A|Q[1-4]|Level\s+3|ERP|LED|HR|IT|CFO|VIP|Wi-Fi)\b/g;
  let s = str.replace(protectRe, (m) => {
    const idx = protectedTokens.length;
    protectedTokens.push(m);
    return `__PROT_${idx}__`;
  });
  s = s.replace(/(?<![A-Za-zÀ-ỹ0-9_])([A-D])(?![A-Za-zÀ-ỹ0-9_])/g, (_, ch: string) => {
    if (ch === oldL) return newL;
    if (ch === newL) return oldL;
    return ch;
  });
  // Keep 3-distractor elimination lists (e.g., "Loại B, C, D") sorted alphabetically after swap
  s = s.replace(/\b(Loại\s+)([A-D]),\s*([A-D]),\s*([A-D])\b/g, (_, prefix: string, a: string, b: string, c: string) => {
    const sorted = [a, b, c].sort().join(', ');
    return `${prefix}${sorted}`;
  });
  s = s.replace(/__PROT_(\d+)__/g, (_, idx: string) => protectedTokens[Number(idx)]);
  return s;
}

export function expandBankTuples(rows: readonly CompactBankTuple[]): TaggedBankQuestion[] {
  let miniListeningCounter = 0;
  let fourOptCounter = 0;

  return rows.map((r) => {
    const isPart2MiniListening = r.format === 'mini_listening';

    if (isPart2MiniListening) {
      const targetAns = LETTERS_PART2[miniListeningCounter % 3];
      miniListeningCounter += 1;

      const rawOpts = [...r.opts];
      const rawAnsIdx = Math.max(0, LETTERS_4.indexOf(r.ans));
      // Guarantee TOEIC Part 2 strictly uses 3 options (A, B, C) and preserves the correct option
      const threeOpts: [string, string, string] =
        rawOpts.length <= 3
          ? [rawOpts[0], rawOpts[1], rawOpts[2]]
          : rawAnsIdx === 3
            ? [rawOpts[0], rawOpts[1], rawOpts[3]]
            : [rawOpts[0], rawOpts[1], rawOpts[2]];

      const effectiveOldLetter: 'A' | 'B' | 'C' =
        rawAnsIdx === 3 ? 'C' : (LETTERS_PART2[rawAnsIdx] ?? 'A');
      const oldIdx = LETTERS_PART2.indexOf(effectiveOldLetter);
      const newIdx = LETTERS_PART2.indexOf(targetAns);

      let nextTrap = r.trap;
      let nextExp = r.exp;
      let nextHint = r.hint;

      if (oldIdx !== newIdx) {
        const tmp = threeOpts[oldIdx];
        threeOpts[oldIdx] = threeOpts[newIdx];
        threeOpts[newIdx] = tmp;
        nextTrap = remapOptionLetterRefs(nextTrap, effectiveOldLetter, targetAns);
        nextExp = remapOptionLetterRefs(nextExp, effectiveOldLetter, targetAns);
        nextHint = remapOptionLetterRefs(nextHint, effectiveOldLetter, targetAns);
      }

      const audioScript = (r.audioScript ?? extractMiniListeningAudioScript(r.prompt)).trim();

      return {
        id: r.id,
        topic: r.topic,
        grammar: r.grammar,
        level: r.level,
        format: 'mini_listening',
        prompt: r.prompt,
        audioScript,
        options: [
          { id: 'A', label: 'A', text: threeOpts[0] },
          { id: 'B', label: 'B', text: threeOpts[1] },
          { id: 'C', label: 'C', text: threeOpts[2] },
        ],
        correctAnswer: targetAns,
        trapNoteVi: nextTrap,
        explanationVi: nextExp,
        socraticHintVi: nextHint,
        theoryTitle: r.title,
        theoryFormula: r.formula,
        vocabItems: [
          {
            word: r.vocab[0],
            phonetic: r.vocab[1],
            meaning: r.vocab[2],
            example: r.vocab[3],
            type: r.vocab[4],
            level: r.level === '450-550' ? 'easy' : r.level === '600-700' ? 'medium' : 'hard',
            topicTag: r.topic,
          },
        ],
      };
    }

    const targetAns = LETTERS_4[fourOptCounter % 4];
    fourOptCounter += 1;
    const oldIdx = LETTERS_4.indexOf(r.ans);
    const newIdx = LETTERS_4.indexOf(targetAns);
    const nextOpts: [string, string, string, string] = [
      r.opts[0],
      r.opts[1],
      r.opts[2],
      r.opts[3] ?? '',
    ];
    let nextTrap = r.trap;
    let nextExp = r.exp;
    let nextHint = r.hint;

    if (oldIdx !== newIdx) {
      const tmp = nextOpts[oldIdx];
      nextOpts[oldIdx] = nextOpts[newIdx];
      nextOpts[newIdx] = tmp;
      nextTrap = remapOptionLetterRefs(nextTrap, r.ans, targetAns);
      nextExp = remapOptionLetterRefs(nextExp, r.ans, targetAns);
      nextHint = remapOptionLetterRefs(nextHint, r.ans, targetAns);
    }

    return {
      id: r.id,
      topic: r.topic,
      grammar: r.grammar,
      level: r.level,
      format: r.format ?? 'part5',
      prompt: r.prompt,
      ...(r.audioScript ? { audioScript: r.audioScript.trim() } : {}),
      options: [
        { id: 'A', label: 'A', text: nextOpts[0] },
        { id: 'B', label: 'B', text: nextOpts[1] },
        { id: 'C', label: 'C', text: nextOpts[2] },
        { id: 'D', label: 'D', text: nextOpts[3] },
      ],
      correctAnswer: targetAns,
      trapNoteVi: nextTrap,
      explanationVi: nextExp,
      socraticHintVi: nextHint,
      theoryTitle: r.title,
      theoryFormula: r.formula,
      vocabItems: [
        {
          word: r.vocab[0],
          phonetic: r.vocab[1],
          meaning: r.vocab[2],
          example: r.vocab[3],
          type: r.vocab[4],
          level: r.level === '450-550' ? 'easy' : r.level === '600-700' ? 'medium' : 'hard',
          topicTag: r.topic,
        },
      ],
    };
  });
}

/**
 * Expands atomic 4-blank Part 6 workplace passages into linked `TaggedBankQuestion` items
 * sharing `passageId`, `passageTitle`, `passageSubtitle`, and `passageParagraphs`.
 * Rotates options deterministically across balanced non-sequential passage permutations
 * (`12 A / 12 B / 12 C / 12 D` across 12 passages) and remaps all option-letter references
 * inside `trapNoteVi`, `explanationVi`, and `socraticHintVi`.
 */
export function expandPart6Passages(
  passages: readonly Part6PassageSpec[]
): TaggedBankQuestion[] {
  const out: TaggedBankQuestion[] = [];
  for (let pIdx = 0; pIdx < passages.length; pIdx++) {
    const p = passages[pIdx];
    const perm =
      PART6_PASSAGE_ANSWER_PERMUTATIONS[pIdx % PART6_PASSAGE_ANSWER_PERMUTATIONS.length];
    for (let bIdx = 0; bIdx < p.blanks.length; bIdx++) {
      const b = p.blanks[bIdx];
      const targetAns = perm[bIdx % 4];
      const oldIdx = LETTERS_4.indexOf(b.ans);
      const newIdx = LETTERS_4.indexOf(targetAns);
      const nextOpts: [string, string, string, string] = [
        b.opts[0],
        b.opts[1],
        b.opts[2],
        b.opts[3],
      ];
      let nextTrap = b.trap;
      let nextExp = b.exp;
      let nextHint = b.hint;

      if (oldIdx !== newIdx) {
        const tmp = nextOpts[oldIdx];
        nextOpts[oldIdx] = nextOpts[newIdx];
        nextOpts[newIdx] = tmp;
        nextTrap = remapOptionLetterRefs(nextTrap, b.ans, targetAns);
        nextExp = remapOptionLetterRefs(nextExp, b.ans, targetAns);
        nextHint = remapOptionLetterRefs(nextHint, b.ans, targetAns);
      }

      out.push({
        id: b.id,
        topic: p.topic,
        grammar: b.grammar,
        level: p.level,
        format: 'part6_cloze',
        prompt: b.prompt,
        passageId: p.passageId,
        passageTitle: p.title,
        passageSubtitle: p.subtitle,
        passageParagraphs: p.paragraphs,
        evidenceQuote: b.evidenceQuote,
        options: [
          { id: 'A', label: 'A', text: nextOpts[0] },
          { id: 'B', label: 'B', text: nextOpts[1] },
          { id: 'C', label: 'C', text: nextOpts[2] },
          { id: 'D', label: 'D', text: nextOpts[3] },
        ],
        correctAnswer: targetAns,
        trapNoteVi: nextTrap,
        explanationVi: nextExp,
        socraticHintVi: nextHint,
        theoryTitle: b.title,
        theoryFormula: b.formula,
        vocabItems: [
          {
            word: b.vocab[0],
            phonetic: b.vocab[1],
            meaning: b.vocab[2],
            example: b.vocab[3],
            type: b.vocab[4],
            level: p.level === '450-550' ? 'easy' : p.level === '600-700' ? 'medium' : 'hard',
            topicTag: p.topic,
          },
        ],
      });
    }
  }
  return out;
}
