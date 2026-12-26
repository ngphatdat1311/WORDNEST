import { resolveToeicPartId, type ToeicPartId } from './toeic-analytics.ts';

export interface QuickPromptContext {
  questionNumber?: number;
  partLabel?: string;
  skillTags?: string[];
  examId?: string;
  hasAnswered?: boolean;
  isReviewMode?: boolean;
}

const PART_QUICK_PROMPTS: Record<ToeicPartId, readonly [string, string, string]> = {
  part1: [
    'Soi hành động chính trong tranh',
    'Bẫy tranh không người?',
    'Dịch nhanh 4 câu A–D',
  ],
  part2: [
    'Soi bẫy đồng âm câu này',
    'Vì sao đáp án gián tiếp đúng?',
    'Dịch câu hỏi & 3 đáp án',
  ],
  part3: [
    'Chỉ câu chứng cứ hội thoại',
    'Bẫy paraphrase câu này?',
    'Tóm tắt nhanh hội thoại',
  ],
  part4: [
    'Tóm tắt ý chính bài nói',
    'Chỉ câu chứa đáp án bài nói',
    'Vì sao 3 phương án kia sai?',
  ],
  part5: [
    'Nhắc công thức ngữ pháp',
    'Soi bẫy từ loại / giới từ',
    'Phân tích 4 đáp án A–D',
  ],
  part6: [
    'Mạch liên kết câu trước–sau',
    'Dịch đoạn chứa chỗ trống',
    'Soi bẫy từ nối / chèn câu',
  ],
  part7: [
    'Dịch đoạn chứng cứ',
    'Cách đối chiếu thông tin chéo',
    'Vì sao 3 đáp án kia sai?',
  ],
};

const GENERIC_FALLBACK_PROMPTS: readonly [string, string, string] = [
  'Soi dẫn chứng & bẫy câu này',
  'Chốt đáp án chi tiết giúp em',
  'Tóm tắt từ vựng & công thức cần nhớ',
];

/**
 * Returns 3 tailored, natural Vietnamese quick-ask suggestions for Cô My
 * matching the exact TOEIC Part (Part 1..7) the learner is currently viewing.
 */
export function getContextualQuickPrompts(ctx: QuickPromptContext): string[] {
  const partId = resolveToeicPartId({
    number: ctx.questionNumber,
    partLabel: ctx.partLabel,
    skillTags: ctx.skillTags,
    examId: ctx.examId,
  });

  const base = partId ? [...PART_QUICK_PROMPTS[partId]] : [...GENERIC_FALLBACK_PROMPTS];

  // If learner already answered or is in review mode, prioritize deep-dive "why" / translation prompts
  if (ctx.isReviewMode && base.length >= 3) {
    return [base[0], base[2], base[1]];
  }
  return base;
}
