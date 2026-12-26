import type { AiExamTargetLevel } from '../types/exam.ts';

export interface AiExamLevelMeta {
  id: AiExamTargetLevel;
  label: string;
  shortLabel: string;
  cefr: string;
  description: string;
  speechRateHint: string;
}

export const AI_EXAM_LEVELS: readonly AiExamLevelMeta[] = [
  {
    id: '450-550',
    label: 'Level 450–550 (Nền tảng)',
    shortLabel: '450–550 · Nền tảng',
    cefr: 'A2+ – B1',
    description: 'Từ vựng văn phòng cốt lõi, câu ngắn rõ ý, tốc độ đọc vừa phải (-4%), ít bẫy paraphrase sâu.',
    speechRateHint: '-4%',
  },
  {
    id: '600-700',
    label: 'Level 600–700 (Trung cấp)',
    shortLabel: '600–700 · Trung cấp',
    cefr: 'B1 – B1+',
    description: 'Chuẩn đề thi thật mức phổ thông, bắt đầu có bẫy đồng âm Part 2 và liên kết 2 đoạn văn Part 7.',
    speechRateHint: '+0%',
  },
  {
    id: '750-850',
    label: 'Level 750–850 (Khá–Giỏi)',
    shortLabel: '750–850 · Khá–Giỏi',
    cefr: 'B2',
    description: 'Chuẩn độ khó đề thi thực chiến nâng cao, paraphrase đa tầng, câu hỏi hàm ý (implied meaning) & biểu đồ kết hợp.',
    speechRateHint: '+3%',
  },
  {
    id: '850-990',
    label: 'Level 850–990 (Chuyên sâu)',
    shortLabel: '850–990 · Chuyên sâu',
    cefr: 'C1',
    description: 'Độ khó cao cho mục tiêu 900+: từ vựng học thuật/thương mại nâng cao, bẫy suy luận chéo 3 đoạn văn & giọng đọc tự nhiên nhanh (+6%).',
    speechRateHint: '+6%',
  },
] as const;

export const AI_EXAM_LEVEL_MAP: Record<AiExamTargetLevel, AiExamLevelMeta> = Object.fromEntries(
  AI_EXAM_LEVELS.map((lv) => [lv.id, lv])
) as Record<AiExamTargetLevel, AiExamLevelMeta>;
