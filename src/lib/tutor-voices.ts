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
  viPitchHz?: number;
  enVoiceId?: string;
  enRateOffset?: number;
  switchPauseMs?: number;
  recommended?: boolean;
  defaultRateOffset: number;
}

export const DEFAULT_TUTOR_VOICE_ID = 'hybrid-hoaimy-bright-vi-ava-en';

export const TUTOR_VOICE_PRESETS: TutorVoicePreset[] = [
  {
    id: 'hybrid-hoaimy-bright-vi-ava-en',
    name: 'Cô My · Hoài My Tươi Sáng (Việt) + Ava (Anh chậm)',
    shortLabel: 'Cô My · Hoài My Tươi Sáng + Ava (Anh chậm)',
    gender: 'hybrid',
    styleTag: 'Mặc định · Thuần Việt 100% sáng rõ · Anh chậm rõ',
    description:
      'Giọng nữ thuần Việt 100% tươi sáng, tròn vành rõ chữ (+14%, +5Hz) khi giảng tiếng Việt và giọng nữ chuẩn Mỹ (Ava) đọc chậm hơn (-10%) để dễ nghe từng âm tiếng Anh.',
    lang: 'vi-VN',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    viPitchHz: 5,
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    recommended: true,
    defaultRateOffset: 14,
    enRateOffset: -10,
  },
  {
    id: 'hybrid-hoaimy-vi-ava-en',
    name: 'Hoài My Chuẩn (Thuần Việt) + Ava (Anh chậm)',
    shortLabel: 'Hoài My Chuẩn + Ava (Anh chậm)',
    gender: 'hybrid',
    styleTag: 'Thuần Việt 100% · Tự nhiên',
    description:
      'Giọng nữ thuần Việt chuẩn 100% (Hoài My) giảng giải tự nhiên, rõ dấu tiếng Việt, tự chuyển sang giọng nữ bản xứ Mỹ (Ava) đọc chậm rõ (-10%) khi đọc tiếng Anh.',
    lang: 'vi-VN',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    viPitchHz: 0,
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    defaultRateOffset: 12,
    enRateOffset: -10,
  },
  {
    id: 'hybrid-hoaimy-warm-vi-ava-en',
    name: 'Hoài My Trầm Ấm (Thuần Việt) + Ava (Anh chậm)',
    shortLabel: 'Hoài My Trầm Ấm + Ava (Anh chậm)',
    gender: 'hybrid',
    styleTag: 'Thuần Việt · Dịu êm tai',
    description:
      'Giọng nữ thuần Việt hạ tông trầm ấm (-5Hz) nghe dịu nhẹ khi ôn thi lâu, ghép giọng Mỹ Ava đọc chậm rõ (-10%).',
    lang: 'vi-VN',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    viPitchHz: -5,
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    defaultRateOffset: 10,
    enRateOffset: -10,
  },
  {
    id: 'en-US-AvaMultilingualNeural',
    name: 'Ava · 1 giọng song ngữ (Nữ)',
    shortLabel: 'Ava · 1 giọng song ngữ (Nữ)',
    gender: 'female',
    styleTag: '1 giọng liền mạch · Ấm áp',
    description:
      'Một giọng nữ truyền cảm duy nhất nói liền mạch Việt + Anh, tự hạ chậm tiếng Anh (-10%) để dễ nghe phát âm.',
    lang: 'vi-VN',
    viVoiceId: 'en-US-AvaMultilingualNeural',
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 75,
    defaultRateOffset: 10,
    enRateOffset: -10,
  },
  {
    id: 'hybrid-vivienne-vi-ava-en',
    name: 'Vivienne (Việt) + Ava (Anh chậm)',
    shortLabel: 'Vivienne (Nữ mềm mại) + Ava (Anh chậm)',
    gender: 'hybrid',
    styleTag: 'Nữ đa ngữ · Mềm mại',
    description:
      'Giọng nữ đa ngữ Vivienne mềm mại khi giảng tiếng Việt, tự chuyển sang giọng Mỹ Ava đọc chậm rõ (-10%) cho tiếng Anh.',
    lang: 'vi-VN',
    viVoiceId: 'fr-FR-VivienneMultilingualNeural',
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    defaultRateOffset: 10,
    enRateOffset: -10,
  },
  {
    id: 'hybrid-seraphina-vi-ava-en',
    name: 'Seraphina (Việt) + Ava (Anh chậm)',
    shortLabel: 'Seraphina (Nữ đĩnh đạc) + Ava (Anh chậm)',
    gender: 'hybrid',
    styleTag: 'Nữ đa ngữ · Đĩnh đạc',
    description:
      'Giọng nữ đa ngữ Seraphina đĩnh đạc, chững chạc khi giảng tiếng Việt, kết hợp Ava đọc chậm rõ (-10%) cho tiếng Anh.',
    lang: 'vi-VN',
    viVoiceId: 'de-DE-SeraphinaMultilingualNeural',
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    defaultRateOffset: 10,
    enRateOffset: -10,
  },
  {
    id: 'hybrid-emma-vi-ava-en',
    name: 'Emma (Nữ · Việt) + Ava (Anh chậm)',
    shortLabel: 'Emma (Việt) + Ava (Anh chậm)',
    gender: 'hybrid',
    styleTag: '2 giọng nữ · Đa ngữ',
    description:
      'Kết hợp giọng nữ đa ngữ Emma khi giảng tiếng Việt và giọng nữ chuẩn Mỹ Ava đọc chậm rõ (-10%) khi đọc tiếng Anh.',
    lang: 'vi-VN',
    viVoiceId: 'en-US-EmmaMultilingualNeural',
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 80,
    defaultRateOffset: 12,
    enRateOffset: -10,
  },
  {
    id: 'hybrid-brian-vi-ava-en',
    name: 'Brian (Nam · Việt) + Ava (Anh chậm)',
    shortLabel: 'Brian (Nam Việt) + Ava (Anh chậm)',
    gender: 'hybrid',
    styleTag: 'Nam trầm Việt · Nữ chuẩn Mỹ',
    description:
      'Kết hợp giọng nam trầm rõ (Brian) khi giảng tiếng Việt và giọng nữ phát âm chuẩn Mỹ (Ava) đọc chậm rõ (-10%) khi đọc tiếng Anh.',
    lang: 'vi-VN',
    viVoiceId: 'en-US-BrianMultilingualNeural',
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 80,
    defaultRateOffset: 12,
    enRateOffset: -10,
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
  'Rồi mình nhìn nhanh câu một trăm linh một nha bạn. Trước chỗ trống là mạo từ the, ngay sau là danh từ <en>budget</en>, nên mình cần một tính từ bổ nghĩa. Đáp án B <en>revised</en> mang nghĩa đã được chỉnh sửa, khớp chuẩn với ngữ cảnh kiểm tra ngân sách. Đi thi cứ thấy cụm <en>revised budget</en> là chốt gọn trong năm giây nha!';

export function findTutorVoicePreset(voiceId?: string): TutorVoicePreset {
  const clean = String(voiceId || '').trim();
  return (
    TUTOR_VOICE_PRESETS.find((v) => v.id === clean) ||
    TUTOR_VOICE_PRESETS[0]
  );
}

/**
 * One-time deterministic voice migration (v2.13.5):
 * Existing accounts persisted from earlier versions still held `hybrid-emma-vi-ava-en`
 * or `hybrid-brian-vi-ava-en`. Upgrade every unmigrated profile once to
 * `hybrid-hoaimy-bright-vi-ava-en` (Cô My · Hoài My Tươi Sáng +5Hz VI + Ava -10% EN).
 */
export function migrateTeacherSettingsVoice<
  T extends {
    tutorVoiceId?: string;
    voiceEnabled?: boolean;
    voicePresetV2113?: boolean;
    voicePresetV2135?: boolean;
  },
>(settings: T): T & { tutorVoiceId: string; voicePresetV2113: boolean; voicePresetV2135: boolean } {
  if (!settings || typeof settings !== 'object') {
    return settings as T & { tutorVoiceId: string; voicePresetV2113: boolean; voicePresetV2135: boolean };
  }
  if (settings.voicePresetV2135) {
    return {
      ...settings,
      tutorVoiceId: settings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID,
      voicePresetV2113: true,
      voicePresetV2135: true,
    };
  }
  return {
    ...settings,
    tutorVoiceId: DEFAULT_TUTOR_VOICE_ID,
    voiceEnabled: true,
    voicePresetV2113: true,
    voicePresetV2135: true,
  };
}
