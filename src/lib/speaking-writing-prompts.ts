export type {
  SpeakingPartType,
  SpeakingPromptItem,
  SwBandVocabItem,
  WritingPromptItem,
  WritingTaskType,
} from './sw-prompt-types.ts';

export { SPEAKING_PROMPTS } from './sw-speaking-prompts.ts';
export { WRITING_PROMPTS } from './sw-writing-prompts.ts';
export {
  convertBandToToeicSwScore,
  getToeicSwProficiencyLevel,
  TOEIC_SPEAKING_FILTERS,
  TOEIC_SPEAKING_PROMPTS,
  TOEIC_SW_SCALE_MAX,
  TOEIC_WRITING_FILTERS,
  TOEIC_WRITING_PROMPTS,
} from './toeic-sw-prompts.ts';

export const SPEAKING_PART_FILTERS = [
  { id: 'all', label: 'Tất cả (12)' },
  { id: 'part1', label: 'Part 1 (4)' },
  { id: 'part2', label: 'Part 2 Cue Card (4)' },
  { id: 'part3', label: 'Part 3 Thảo luận (4)' },
] as const;

export const WRITING_TASK_FILTERS = [
  { id: 'all', label: 'Tất cả (12)' },
  { id: 'task1', label: 'Task 1 Biểu đồ / Quy trình (4)' },
  { id: 'task2', label: 'Task 2 Luận 4 dạng (8)' },
] as const;
