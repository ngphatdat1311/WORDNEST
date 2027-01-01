import type { WordLevel, WordType } from '../types/wordnest.ts';

export interface SwBandVocabItem {
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
  type: WordType;
  level: WordLevel;
}

export type SpeakingPartType = 'part1' | 'part2' | 'part3';
export type WritingTaskType = 'task1' | 'task2_opinion' | 'task2_discussion' | 'task2_adv_disadv' | 'task2_problem_solution';

export interface SpeakingPromptItem {
  id: string;
  partType: SpeakingPartType;
  partLabel: string;
  topic: string;
  question: string;
  cuePoints?: string[];
  imageUrl?: string;
  imageAltVi?: string;
  targetSec: number;
  outlineVi: string[];
  bandVocab: SwBandVocabItem[];
  sampleAnswer: string;
}

export interface WritingPromptItem {
  id: string;
  taskType: WritingTaskType;
  taskGroup: 'task1' | 'task2';
  taskLabel: string;
  topic: string;
  prompt: string;
  imageUrl?: string;
  imageAltVi?: string;
  targetWords: number;
  outlineVi: string[];
  bandVocab: SwBandVocabItem[];
  sampleAnswer: string;
}
