/**
 * Client-safe metadata for the "Đi chợ Tự lắp đề" Custom Question Bank (MR-02 / W2A-S3).
 * Contains ONLY static labels, formulas, precomputed counts, and config types —
 * ZERO question prompts, ZERO options, ZERO answer keys, and ZERO bank-expansion imports.
 */
import type {
  AiExamTargetLevel,
  ExamMistakeRecord,
  ExamPreStructure,
  ExamVocabItem,
} from '../types/exam.ts';
import type {
  CustomQuestionFormat,
  GrammarPatternId,
  VocabTopicId,
} from './bank-expansion/types.ts';

export type { CustomQuestionFormat, GrammarPatternId, VocabTopicId };

export const FREE_CUSTOM_BUILDER_MAX_QUESTIONS = 15;

export const CUSTOM_QUESTION_FORMATS: ReadonlyArray<{
  id: 'all' | CustomQuestionFormat;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'Tất cả dạng bài', shortLabel: 'Tất cả dạng' },
  { id: 'part5', label: 'Part 5 · Câu lẻ', shortLabel: 'Part 5' },
  { id: 'part6_cloze', label: 'Part 6 · Đoạn văn ngắn', shortLabel: 'Part 6' },
  { id: 'part7_mini', label: 'Part 7 · Đọc hiểu ngắn', shortLabel: 'Mini-Part 7' },
  { id: 'mini_listening', label: 'Mini-Listening · Phản xạ (MP3)', shortLabel: 'Mini-Listening' },
] as const;

export interface VocabTopicMeta {
  id: VocabTopicId;
  label: string;
  shortLabel: string;
  description: string;
  sampleWords: string[];
}

export interface GrammarPatternMeta {
  id: GrammarPatternId;
  label: string;
  shortLabel: string;
  formula: string;
  trapSummaryVi: string;
}

export const VOCAB_TOPICS: readonly VocabTopicMeta[] = [
  {
    id: 'dining_food',
    label: 'Ăn uống & Nấu ăn',
    shortLabel: 'Ăn uống · Nấu ăn',
    description: 'Nhà hàng, thực đơn, nguyên liệu, chế biến & tiệc sự kiện',
    sampleWords: ['ingredient', 'catering', 'beverage', 'reservation'],
  },
  {
    id: 'construction_tech',
    label: 'Xây dựng & Kỹ thuật',
    shortLabel: 'Xây dựng · Kỹ thuật',
    description: 'Công trình, bảo trì, thiết bị, an toàn lao động & cải tạo',
    sampleWords: ['renovation', 'inspect', 'blueprint', 'maintenance'],
  },
  {
    id: 'office_hr',
    label: 'Nghề nghiệp & Văn phòng',
    shortLabel: 'Nghề nghiệp · Văn phòng',
    description: 'Tuyển dụng, nhân sự, lịch họp, thăng chức & nội quy công ty',
    sampleWords: ['applicant', 'eligible', 'supervise', 'reschedule'],
  },
  {
    id: 'travel_hotel',
    label: 'Du lịch & Khách sạn',
    shortLabel: 'Du lịch · Khách sạn',
    description: 'Chuyến bay, đặt phòng, lịch trình công tác & tiện ích lưu trú',
    sampleWords: ['itinerary', 'complimentary', 'accommodate', 'departure'],
  },
  {
    id: 'finance_shopping',
    label: 'Tài chính & Mua sắm',
    shortLabel: 'Tài chính · Mua sắm',
    description: 'Hóa đơn, ngân sách, bảo hành, hoàn tiền & đơn đặt hàng',
    sampleWords: ['reimburse', 'warranty', 'invoice', 'shipment'],
  },
  {
    id: 'health_service',
    label: 'Y tế & Dịch vụ Khách hàng',
    shortLabel: 'Y tế · Dịch vụ',
    description: 'Phòng khám, lịch hẹn, chăm sóc khách hàng & phản hồi dịch vụ',
    sampleWords: ['promptly', 'consultation', 'prescription', 'inquiry'],
  },
] as const;

export const GRAMMAR_PATTERNS: readonly GrammarPatternMeta[] = [
  {
    id: 'tenses',
    label: 'Các thì động từ (Tenses)',
    shortLabel: 'Các thì động từ',
    formula: 'by + mốc tương lai → will have V3 · since/for → have/has V3 · ago/yesterday → V2',
    trapSummaryVi:
      'Chú ý dấu hiệu thời gian cuối câu (by next Friday, since 2022, already) — bẫy hay trộn hiện tại hoàn thành với quá khứ đơn.',
  },
  {
    id: 'word_form',
    label: 'Từ loại (Danh · Động · Tính · Trạng)',
    shortLabel: 'Từ loại (Word Form)',
    formula: 'the/a/pos + (adv) + (adj) + NOUN  |  be/become + ADJ  |  V + ADV (-ly)',
    trapSummaryVi:
      'Đừng chỉ dịch nghĩa! Nhìn ngay từ đứng trước và sau chỗ trống — đặc biệt bẫy "be + ___ + V3/ADJ" luôn điền Trạng từ.',
  },
  {
    id: 'prepositions_conj',
    label: 'Giới từ & Liên từ',
    shortLabel: 'Giới từ & Liên từ',
    formula: 'Although / Because / While + S + V   ≠   Despite / Because of / During + N/V-ing',
    trapSummaryVi:
      'Bẫy kinh điển của đề thi thật: 2 cặp từ đồng nghĩa (Although vs Despite, Because vs Because of) chỉ khác nhau ở việc sau chỗ trống có Động từ chia thì hay không!',
  },
  {
    id: 'relative_clauses',
    label: 'Mệnh đề quan hệ & Rút gọn',
    shortLabel: 'Mệnh đề quan hệ',
    formula:
      'Người → who/whom · Vật → which · Sở hữu → whose + N · Rút gọn: V-ing (chủ động) / V3 (bị động)',
    trapSummaryVi:
      'Nếu thấy dấu phẩy trước chỗ trống → loại ngay "that". Nếu sau chỗ trống có danh từ không mạo từ → nghĩ ngay tới "whose".',
  },
  {
    id: 'conditionals_passive',
    label: 'Câu bị động & Điều kiện',
    shortLabel: 'Bị động & Điều kiện',
    formula: 'Bị động: be + V3 (+ by/for/to) · Đảo ngữ ĐK loại 1: Should + S + V0, S + will/please...',
    trapSummaryVi:
      'Đề hay giấu "If" bằng cách đảo "Should + S + V0" lên đầu câu, hoặc bẫy V-ing vs V3 khi không có tân ngữ phía sau.',
  },
] as const;

export const VOCAB_TOPIC_MAP: Record<VocabTopicId, VocabTopicMeta> = Object.fromEntries(
  VOCAB_TOPICS.map((t) => [t.id, t])
) as Record<VocabTopicId, VocabTopicMeta>;

export const GRAMMAR_PATTERN_MAP: Record<GrammarPatternId, GrammarPatternMeta> = Object.fromEntries(
  GRAMMAR_PATTERNS.map((g) => [g.id, g])
) as Record<GrammarPatternId, GrammarPatternMeta>;

/**
 * Precomputed static counts matching the server-side Custom Question Bank
 * so the client builder UI renders accurate badges without bundling question data.
 */
export const CUSTOM_BANK_STATS = {
  total: 373,
  topicCounts: {
    dining_food: 62,
    construction_tech: 62,
    office_hr: 63,
    travel_hotel: 62,
    finance_shopping: 62,
    health_service: 62,
  } as Record<VocabTopicId, number>,
  grammarCounts: {
    word_form: 74,
    tenses: 74,
    prepositions_conj: 83,
    conditionals_passive: 77,
    relative_clauses: 65,
  } as Record<GrammarPatternId, number>,
  formatCounts: {
    all: 373,
    part5: 239,
    part6_cloze: 48,
    part7_mini: 36,
    mini_listening: 50,
  } as Record<'all' | CustomQuestionFormat, number>,
} as const;

export interface CustomExamBuilderConfig {
  mode: 'market' | 'random';
  topics: VocabTopicId[];
  grammars: GrammarPatternId[];
  levelFilter: 'all' | AiExamTargetLevel;
  formatFilter?: 'all' | CustomQuestionFormat;
  questionCount: number;
  seed?: number;
  excludeIds?: string[];
  hardExcludeIds?: string[];
  priorityIds?: string[];
}

export interface CustomExamPreviewSummary {
  exactMatchCount: number;
  partialMatchCount: number;
  unseenCount: number;
  mistakePriorityCount: number;
  totalSelected: number;
  vocabCount: number;
  structureCount: number;
  vocabHighlights: ExamVocabItem[];
  preExamStructures: ExamPreStructure[];
}

/**
 * Client-safe mistake tag analyzer (uses only questionId suffix & skillTags — never imports bank items).
 */
export function resolveMistakeBankMeta(mistakes: readonly ExamMistakeRecord[]): {
  directBankIds: string[];
  weakTopics: VocabTopicId[];
  weakGrammars: GrammarPatternId[];
} {
  const directSet = new Set<string>();
  const topicSet = new Set<VocabTopicId>();
  const grammarSet = new Set<GrammarPatternId>();

  for (const m of mistakes) {
    const qid = String(m.questionId || '').trim();
    const sep = qid.indexOf('__');
    const candidate = sep >= 0 ? qid.slice(sep + 2) : qid;
    if (/^(?:bank-|mini-lc-bank-)[a-z0-9-]+$/i.test(candidate)) {
      directSet.add(candidate);
    }
    for (const rawTag of m.skillTags || []) {
      const tag = String(rawTag || '').toLowerCase();
      if (tag in VOCAB_TOPIC_MAP) topicSet.add(tag as VocabTopicId);
      if (tag in GRAMMAR_PATTERN_MAP) grammarSet.add(tag as GrammarPatternId);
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
