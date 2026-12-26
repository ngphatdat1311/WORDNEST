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
    'Soi hành động chính trong tranh giúp em',
    'Câu này có bẫy tranh không người không Cô?',
    'Dịch nhanh 4 câu mô tả A–D',
  ],
  part2: [
    'Câu này có bẫy đồng âm gì không Cô?',
    'Vì sao đáp án trả lời gián tiếp lại đúng?',
    'Dịch nhanh câu hỏi & 3 phương án giúp em',
  ],
  part3: [
    'Chỉ câu chứng cứ trong đoạn hội thoại',
    'Bẫy paraphrase ở câu này là gì Cô?',
    'Tóm tắt nhanh ngữ cảnh hội thoại này',
  ],
  part4: [
    'Tóm tắt ý chính bài nói này giúp em',
    'Chỉ đúng câu chứa đáp án trong bài nói',
    'Vì sao các phương án còn lại bị loại?',
  ],
  part5: [
    'Nhắc công thức ngữ pháp câu này',
    'Soi bẫy từ loại / giới từ câu này giúp em',
    'Phân tích nhanh cả 4 đáp án A–D',
  ],
  part6: [
    'Mạch liên kết câu trước–sau ở đây là gì?',
    'Dịch nhanh đoạn văn chứa chỗ trống này',
    'Phân tích bẫy từ nối / chèn câu',
  ],
  part7: [
    'Dịch nhanh đoạn chứng cứ giúp em',
    'Chỉ cách đối chiếu thông tin chéo câu này',
    'Vì sao 3 phương án còn lại sai chi tiết?',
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
