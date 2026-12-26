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

const LETTERS_4: readonly ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
const LETTERS_PART2: readonly ('A' | 'B' | 'C')[] = ['A', 'B', 'C'];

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
    /\b(?:Wing\s+[A-D]|Zone\s+[A-D]|Site\s+[A-D]|Room\s+\d*[A-D]|Pillar\s+[A-D]|Terminal\s+[A-D]|A\.M\.|P\.M\.|Both\s+A\s+and\s+B|A\s+and\s+B|A\s+or\s+B|B1\+?|C1|Q&A|Q[1-4]|Level\s+3|ERP|LED|HR|IT|CFO|VIP|Wi-Fi)\b/g;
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
  s = s.replace(/__PROT_(\d+)__/g, (_, idx: string) => protectedTokens[Number(idx)]);
  return s;
}

export function expandBankTuples(rows: readonly CompactBankTuple[]): TaggedBankQuestion[] {
  let miniListeningCounter = 0;

  return rows.map((r, idx) => {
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

      if (oldIdx !== newIdx) {
        const tmp = threeOpts[oldIdx];
        threeOpts[oldIdx] = threeOpts[newIdx];
        threeOpts[newIdx] = tmp;
        nextTrap = remapOptionLetterRefs(nextTrap, effectiveOldLetter, targetAns);
        nextExp = remapOptionLetterRefs(nextExp, effectiveOldLetter, targetAns);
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
        socraticHintVi: r.hint,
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

    const targetAns = LETTERS_4[idx % 4];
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

    if (oldIdx !== newIdx) {
      const tmp = nextOpts[oldIdx];
      nextOpts[oldIdx] = nextOpts[newIdx];
      nextOpts[newIdx] = tmp;
      nextTrap = remapOptionLetterRefs(nextTrap, r.ans, targetAns);
      nextExp = remapOptionLetterRefs(nextExp, r.ans, targetAns);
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
      socraticHintVi: r.hint,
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
