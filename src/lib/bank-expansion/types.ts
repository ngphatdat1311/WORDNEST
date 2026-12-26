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

export type CustomQuestionFormat = 'part5' | 'part6_cloze' | 'mini_listening';

export interface TaggedBankQuestion {
  id: string;
  topic: VocabTopicId;
  grammar: GrammarPatternId;
  level: AiExamTargetLevel;
  format?: CustomQuestionFormat;
  prompt: string;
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
  opts: [string, string, string, string];
  ans: 'A' | 'B' | 'C' | 'D';
  trap: string;
  exp: string;
  hint: string;
  title: string;
  formula: string;
  vocab: [string, string, string, string, ExamVocabItem['type']];
}

const LETTERS: readonly ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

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
  return rows.map((r, idx) => {
    const targetAns = LETTERS[idx % 4];
    const oldIdx = LETTERS.indexOf(r.ans);
    const newIdx = LETTERS.indexOf(targetAns);
    const nextOpts: [string, string, string, string] = [...r.opts];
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
