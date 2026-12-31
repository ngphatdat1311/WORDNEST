import type { PreferredStudyMode, PrioritySkillFocus, WordType } from '@/types/wordnest';

/** Full Vietnamese labels for PreferredStudyMode (OnboardingWizard, AccountProfileModal) */
export const PREFERRED_STUDY_MODE_LABELS: Record<PreferredStudyMode, string> = {
  guided_journey: 'Học theo Hành trình từng bước',
  direct_exam: 'Vào luyện đề TOEIC trực tiếp',
  balanced: 'Kết hợp linh hoạt',
};

/** Compact Vietnamese labels for PreferredStudyMode (HomeView status pills) */
export const PREFERRED_STUDY_MODE_SHORT_LABELS: Record<PreferredStudyMode, string> = {
  guided_journey: 'Học theo Hành trình',
  direct_exam: 'Luyện đề trực tiếp',
  balanced: 'Kết hợp',
};

export function getPreferredStudyModeShortLabel(mode?: PreferredStudyMode): string {
  if (!mode) return PREFERRED_STUDY_MODE_SHORT_LABELS.balanced;
  return PREFERRED_STUDY_MODE_SHORT_LABELS[mode] ?? PREFERRED_STUDY_MODE_SHORT_LABELS.balanced;
}

/** Vietnamese labels for PrioritySkillFocus */
export const PRIORITY_SKILL_FOCUS_LABELS: Record<PrioritySkillFocus, string> = {
  all_round: 'Tổng hợp đều',
  listening: 'Nghe hiểu',
  vocab: 'Từ vựng',
  grammar_reading: 'Ngữ pháp & Đọc',
};

/** Vietnamese labels for WordType (part of speech) */
export const WORD_TYPE_VI: Record<WordType, string> = {
  noun: 'Danh từ',
  verb: 'Động từ',
  adj: 'Tính từ',
  adv: 'Trạng từ',
  phrase: 'Cụm từ',
  other: 'Khác',
};
