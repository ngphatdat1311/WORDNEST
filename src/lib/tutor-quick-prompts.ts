import { resolveToeicPartId, type ToeicPartId } from './toeic-analytics.ts';

export interface QuickPromptContext {
  questionNumber?: number;
  partLabel?: string;
  skillTags?: string[];
  examId?: string;
  hasAnswered?: boolean;
  isReviewMode?: boolean;
  userChoice?: string;
  correctAnswer?: string;
  isCorrectChoice?: boolean;
}

const PART_QUICK_PROMPTS: Record<ToeicPartId, readonly [string, string, string]> = {
  part1: [
    'Soi hành động chính trong tranh',
    'Bẫy tranh không người?',
    'Cho 1 câu tương tự thử lại',
  ],
  part2: [
    'Soi bẫy đồng âm câu này',
    'Vì sao đáp án gián tiếp đúng?',
    'Ví dụ đời thường dễ nhớ',
  ],
  part3: [
    'Chỉ câu chứng cứ hội thoại',
    'Bẫy paraphrase câu này?',
    'Từ đồng nghĩa hay ra thi',
  ],
  part4: [
    'Tóm tắt ý chính bài nói',
    'Chỉ câu chứa đáp án bài nói',
    'Bẫy dễ mất điểm bài nói này?',
  ],
  part5: [
    'Nhắc công thức ngữ pháp',
    'Soi bẫy từ loại / giới từ',
    'Cho 1 câu tương tự thử lại',
  ],
  part6: [
    'Mạch liên kết câu trước–sau',
    'Soi bẫy từ nối / chèn câu',
    'Ví dụ đời thường dễ nhớ',
  ],
  part7: [
    'Dịch đoạn chứng cứ',
    'Cách đối chiếu thông tin chéo',
    'Từ đồng nghĩa hay ra thi',
  ],
};

const GENERIC_FALLBACK_PROMPTS: readonly [string, string, string] = [
  'Soi dẫn chứng & bẫy câu này',
  'Ví dụ đời thường dễ nhớ',
  'Cho 1 câu tương tự thử lại',
];

/**
 * Returns 3 tailored, natural Vietnamese quick-ask suggestions for Cô My
 * matching the exact TOEIC Part (Part 1..7) and learner answer state
 * without duplicating Tier-1 static explanations.
 */
export function getContextualQuickPrompts(ctx: QuickPromptContext): string[] {
  const partId = resolveToeicPartId({
    number: ctx.questionNumber,
    partLabel: ctx.partLabel,
    skillTags: ctx.skillTags,
    examId: ctx.examId,
  });

  const base = partId ? [...PART_QUICK_PROMPTS[partId]] : [...GENERIC_FALLBACK_PROMPTS];

  const picked = (ctx.userChoice || '').trim().toUpperCase();
  if (ctx.hasAnswered && ctx.isCorrectChoice === false && picked) {
    return [
      `Sao (${picked}) mình chọn lại sai?`,
      'Cho ví dụ đời thường dễ nhớ',
      '⚡ Cho 1 câu tương tự thử lại',
    ];
  }

  if (ctx.hasAnswered && ctx.isCorrectChoice === true) {
    return [
      'Soi bẫy dễ mất điểm câu này',
      'Từ đồng nghĩa hay ra thi',
      '⚡ Thử 1 câu khó hơn',
    ];
  }

  // If learner is in review mode without explicit choice state, prioritize deep-dive prompts
  if (ctx.isReviewMode && base.length >= 3) {
    return [base[0], base[2], base[1]];
  }
  return base;
}
