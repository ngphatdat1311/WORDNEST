export interface TutorVoicePreset {
  id: string;
  name: string;
  shortLabel: string;
  gender: 'male' | 'female' | 'hybrid';
  styleTag: string;
  description: string;
  lang: string;
  /** Optional dual-voice config: separate natural voice for Vietnamese & English with micro-pause */
  viVoiceId?: string;
  enVoiceId?: string;
  enRateOffset?: number;
  switchPauseMs?: number;
  recommended?: boolean;
  defaultRateOffset: number;
}

export const DEFAULT_TUTOR_VOICE_ID = 'hybrid-emma-vi-ava-en';

export const TUTOR_VOICE_PRESETS: TutorVoicePreset[] = [
  {
    id: 'hybrid-emma-vi-ava-en',
    name: 'Emma (Nữ #4 · Việt) + Ava (Nữ #2 · Anh)',
    shortLabel: 'Emma (#4 Việt) + Ava (#2 Anh)',
    gender: 'hybrid',
    styleTag: 'Mặc định · 2 giọng nữ · Nhịp nhanh tự nhiên',
    description:
      'Kết hợp giọng nữ sáng rõ mạch lạc (Emma #4) khi giảng tiếng Việt và giọng nữ chuẩn Mỹ ấm áp (Ava #2) khi đọc tiếng Anh — tự cắt khoảng lặng thừa, chuyển ngữ mượt và nhanh gọn như gia sư thật.',
    lang: 'vi-VN',
    viVoiceId: 'en-US-EmmaMultilingualNeural',
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 72,
    recommended: true,
    defaultRateOffset: 16,
    enRateOffset: 10,
  },
  {
    id: 'hybrid-hoaimy-vi-ava-en',
    name: 'Hoài My (Thuần Việt) + Ava (Nữ #2 · Anh)',
    shortLabel: 'Hoài My (Việt 100%) + Ava (Anh)',
    gender: 'hybrid',
    styleTag: 'Nữ thuần Việt 100% · Nữ chuẩn Mỹ',
    description:
      'Giọng nữ thuần Việt chuẩn 100% (Hoài My) giảng giải tự nhiên không chút lơ lớ, tự chuyển sang giọng nữ bản xứ Mỹ (Ava #2) khi đọc tiếng Anh.',
    lang: 'vi-VN',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 72,
    defaultRateOffset: 16,
    enRateOffset: 10,
  },
  {
    id: 'hybrid-brian-vi-ava-en',
    name: 'Brian (Việt) + Ava (Anh)',
    shortLabel: 'Brian (#3 Nam Việt) + Ava (#2 Anh)',
    gender: 'hybrid',
    styleTag: 'Nam trầm Việt · Nữ chuẩn Mỹ',
    description:
      'Kết hợp giọng nam trầm rõ (Brian) khi giảng tiếng Việt và giọng nữ phát âm chuẩn Mỹ (Ava) khi đọc tiếng Anh.',
    lang: 'vi-VN',
    viVoiceId: 'en-US-BrianMultilingualNeural',
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 72,
    defaultRateOffset: 14,
    enRateOffset: 10,
  },
  {
    id: 'en-US-AndrewMultilingualNeural',
    name: 'Andrew Multilingual',
    shortLabel: 'Andrew · 1 giọng song ngữ (Nam)',
    gender: 'male',
    styleTag: '1 giọng Việt + Anh',
    description:
      'Một giọng nam ấm áp, điềm đạm duy nhất nói liền mạch cả tiếng Việt lẫn tiếng Anh Mỹ chuẩn xác.',
    lang: 'en-US',
    defaultRateOffset: 2,
  },
  {
    id: 'en-US-AvaMultilingualNeural',
    name: 'Ava Multilingual',
    shortLabel: 'Ava · 1 giọng song ngữ (Nữ)',
    gender: 'female',
    styleTag: 'Ấm áp · Truyền cảm',
    description:
      'Giọng nữ truyền cảm, thân thiện, nhịp nói tự nhiên và phát âm tiếng Anh chuẩn bản xứ.',
    lang: 'en-US',
    defaultRateOffset: 2,
  },
  {
    id: 'en-US-EmmaMultilingualNeural',
    name: 'Emma Multilingual',
    shortLabel: 'Emma · Nữ sáng rõ',
    gender: 'female',
    styleTag: 'Sáng rõ · Mạch lạc',
    description:
      'Giọng nữ tươi sáng, ngắt nghỉ gọn gàng, đọc rõ từng âm cuối.',
    lang: 'en-US',
    defaultRateOffset: 0,
  },
  {
    id: 'vi-VN-NamMinhNeural',
    name: 'Nam Minh',
    shortLabel: 'Nam Minh · Thuần Việt (Nam)',
    gender: 'male',
    styleTag: 'Ngữ điệu Việt 100%',
    description:
      'Giọng nam tiếng Việt chuẩn, mạch lạc, phù hợp nếu thích ngữ điệu thuần Việt.',
    lang: 'vi-VN',
    defaultRateOffset: 4,
  },
];

export const TUTOR_VOICE_SAMPLE_SCRIPT =
  'Nhìn kỹ câu này nhé, bạn bắt ngay cụm <en>have all the new windows been installed</en> trong câu hỏi. Người nói hỏi cửa sổ mới lắp xong chưa, nên mình chốt luôn đáp án B <en>The construction crew is almost finished</en>. Đi thi Part 2 nhớ tránh bẫy từ đồng chủ đề kiểu cửa sổ với rèm cửa là ăn trọn điểm!';

export function findTutorVoicePreset(voiceId?: string): TutorVoicePreset {
  const clean = String(voiceId || '').trim();
  return (
    TUTOR_VOICE_PRESETS.find((v) => v.id === clean) ||
    TUTOR_VOICE_PRESETS[0]
  );
}

/**
 * One-time deterministic voice migration (v2.11.3):
 * Existing accounts persisted from v2.11.1 (localStorage or Cloudflare D1) still held
 * `hybrid-brian-vi-ava-en` (Brian #3 male for VI). Upgrade every unmigrated profile
 * once to `hybrid-emma-vi-ava-en` (Emma #4 female VI + 150ms pause + Ava #2 female EN).
 */
export function migrateTeacherSettingsVoice<
  T extends {
    tutorVoiceId?: string;
    voiceEnabled?: boolean;
    voicePresetV2113?: boolean;
  },
>(settings: T): T & { tutorVoiceId: string; voicePresetV2113: boolean } {
  if (!settings || typeof settings !== 'object') {
    return settings as T & { tutorVoiceId: string; voicePresetV2113: boolean };
  }
  if (settings.voicePresetV2113) {
    return {
      ...settings,
      tutorVoiceId: settings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID,
      voicePresetV2113: true,
    };
  }
  return {
    ...settings,
    tutorVoiceId: DEFAULT_TUTOR_VOICE_ID,
    voiceEnabled: true,
    voicePresetV2113: true,
  };
}
