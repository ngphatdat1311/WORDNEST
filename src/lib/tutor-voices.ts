export interface TutorVoicePreset {
  id: string;
  name: string;
  shortLabel: string;
  gender: 'male' | 'female' | 'hybrid';
  styleTag: string;
  description: string;
  lang: string;
  /** 'gemini' uses Gemini 3.8 Flash Lite TTS (ultra-natural human voice) with silent Edge fallback */
  provider?: 'gemini' | 'edge';
  geminiVoiceName?: string;
  /** Optional dual-voice config: separate natural voice for Vietnamese & English with micro-pause */
  viVoiceId?: string;
  viPitchHz?: number;
  enVoiceId?: string;
  enRateOffset?: number;
  switchPauseMs?: number;
  recommended?: boolean;
  defaultRateOffset: number;
}

export const DEFAULT_TUTOR_VOICE_ID = 'gemini-aoede-co-my';

export const TUTOR_VOICE_PRESETS: TutorVoicePreset[] = [
  {
    id: 'gemini-aoede-co-my',
    name: 'Cô My · Aoede (Tự nhiên như người thật)',
    shortLabel: 'Cô My · Aoede (Như người thật)',
    gender: 'female',
    styleTag: 'Mặc định · Gemini 3.8 TTS · Tự nhiên nhất',
    description:
      'Giọng nữ trẻ trung, tự nhiên như cô giáo ngồi cạnh giảng bài; tiếng Việt tròn vành rõ chữ, tiếng Anh đọc chậm rãi và rõ âm hơn.',
    lang: 'vi-VN',
    provider: 'gemini',
    geminiVoiceName: 'Aoede',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    viPitchHz: 5,
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    recommended: true,
    defaultRateOffset: 14,
    enRateOffset: -10,
  },
  {
    id: 'gemini-sulafat-co-my',
    name: 'Cô My · Sulafat (Ấm áp · Truyền cảm)',
    shortLabel: 'Cô My · Sulafat (Ấm áp)',
    gender: 'female',
    styleTag: 'Gemini 3.8 TTS · Hội thoại tự nhiên',
    description:
      'Giọng nữ ấm áp, tự nhiên như nói chuyện đời thường, phát âm tiếng Anh chậm rõ.',
    lang: 'vi-VN',
    provider: 'gemini',
    geminiVoiceName: 'Sulafat',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    viPitchHz: 0,
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    defaultRateOffset: 12,
    enRateOffset: -10,
  },
  {
    id: 'gemini-kore-co-my',
    name: 'Cô My · Kore (Sắc nét · Dứt khoát)',
    shortLabel: 'Cô My · Kore (Sắc nét)',
    gender: 'female',
    styleTag: 'Gemini 3.8 TTS · Rõ chữ',
    description:
      'Giọng nữ trong trẻo, chắc nhịp, chốt ý rõ ràng, không dài dòng.',
    lang: 'vi-VN',
    provider: 'gemini',
    geminiVoiceName: 'Kore',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    viPitchHz: 5,
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    defaultRateOffset: 14,
    enRateOffset: -10,
  },
  {
    id: 'gemini-leda-co-my',
    name: 'Cô My · Leda (Trẻ trung · Thân thiện)',
    shortLabel: 'Cô My · Leda (Trẻ trung)',
    gender: 'female',
    styleTag: 'Gemini 3.8 TTS · Sáng giọng',
    description:
      'Giọng nữ tươi tắn, dễ nghe lâu, chuyển ngữ Việt ↔ Anh mượt mà.',
    lang: 'vi-VN',
    provider: 'gemini',
    geminiVoiceName: 'Leda',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    viPitchHz: 5,
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    defaultRateOffset: 14,
    enRateOffset: -10,
  },
  {
    id: 'gemini-despina-co-my',
    name: 'Cô My · Despina (Êm dịu · Chậm rãi)',
    shortLabel: 'Cô My · Despina (Êm dịu)',
    gender: 'female',
    styleTag: 'Gemini 3.8 TTS · Dịu tai',
    description:
      'Giọng nữ êm dịu, bình tĩnh, rất hợp không gian tự học yên tĩnh.',
    lang: 'vi-VN',
    provider: 'gemini',
    geminiVoiceName: 'Despina',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    viPitchHz: -5,
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    defaultRateOffset: 10,
    enRateOffset: -10,
  },
  {
    id: 'hybrid-hoaimy-bright-vi-ava-en',
    name: 'Hoài My Tươi Sáng (Việt) + Ava (Anh chậm)',
    shortLabel: 'Hoài My Tươi Sáng + Ava (0 token)',
    gender: 'hybrid',
    styleTag: 'Thuần Việt 100% · Miễn phí 0 token',
    description:
      'Giọng nữ thuần Việt 100% sáng rõ (+14%, +5Hz) ghép Ava Mỹ đọc chậm (-10%), không tốn token AI.',
    lang: 'vi-VN',
    provider: 'edge',
    viVoiceId: 'vi-VN-HoaiMyNeural',
    viPitchHz: 5,
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 85,
    defaultRateOffset: 14,
    enRateOffset: -10,
  },
  {
    id: 'hybrid-hoaimy-vi-ava-en',
    name: 'Hoài My Chuẩn (Thuần Việt) + Ava (Anh chậm)',
    shortLabel: 'Hoài My Chuẩn + Ava (0 token)',
    gender: 'hybrid',
    styleTag: 'Thuần Việt 100% · Tự nhiên',
    description:
      'Giọng nữ thuần Việt chuẩn 100% (Hoài My) ghép Ava Mỹ đọc chậm (-10%).',
    lang: 'vi-VN',
    provider: 'edge',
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
    shortLabel: 'Hoài My Trầm Ấm + Ava (0 token)',
    gender: 'hybrid',
    styleTag: 'Thuần Việt · Dịu êm tai',
    description:
      'Giọng nữ thuần Việt hạ tông trầm ấm (-5Hz) ghép Ava Mỹ đọc chậm (-10%).',
    lang: 'vi-VN',
    provider: 'edge',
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
      'Một giọng nữ duy nhất nói liền mạch Việt + Anh, tự hạ chậm tiếng Anh (-10%).',
    lang: 'vi-VN',
    provider: 'edge',
    viVoiceId: 'en-US-AvaMultilingualNeural',
    enVoiceId: 'en-US-AvaMultilingualNeural',
    switchPauseMs: 75,
    defaultRateOffset: 10,
    enRateOffset: -10,
  },
  {
    id: 'vi-VN-NamMinhNeural',
    name: 'Nam Minh',
    shortLabel: 'Nam Minh · Thuần Việt (Nam)',
    gender: 'male',
    styleTag: 'Ngữ điệu Việt 100%',
    description:
      'Giọng nam tiếng Việt chuẩn, mạch lạc.',
    lang: 'vi-VN',
    provider: 'edge',
    defaultRateOffset: 4,
  },
];

export const TUTOR_VOICE_SAMPLE_SCRIPT =
  'Câu 101 nhìn trước chỗ trống có mạo từ the, ngay sau là danh từ <en>budget</en>, nên chỗ này cần một tính từ bổ nghĩa. Đáp án B, <en>revised</en>, mang nghĩa đã được chỉnh sửa, khớp sát ngữ cảnh kiểm tra ngân sách. Đi thi cứ thấy cụm <en>revised budget</en> là chọn luôn, không cần dịch hết câu.';

export function findTutorVoicePreset(voiceId?: string): TutorVoicePreset {
  const clean = String(voiceId || '').trim();
  return (
    TUTOR_VOICE_PRESETS.find((v) => v.id === clean) ||
    TUTOR_VOICE_PRESETS[0]
  );
}

/**
 * One-time deterministic voice migration (v2.13.6):
 * Upgrade every unmigrated profile once to `gemini-aoede-co-my` (Cô My · Aoede natural human voice).
 */
export function migrateTeacherSettingsVoice<
  T extends {
    tutorVoiceId?: string;
    voiceEnabled?: boolean;
    voicePresetV2113?: boolean;
    voicePresetV2135?: boolean;
    voicePresetV2136?: boolean;
  },
>(settings: T): T & { tutorVoiceId: string; voicePresetV2113: boolean; voicePresetV2135: boolean; voicePresetV2136: boolean } {
  if (!settings || typeof settings !== 'object') {
    return settings as T & {
      tutorVoiceId: string;
      voicePresetV2113: boolean;
      voicePresetV2135: boolean;
      voicePresetV2136: boolean;
    };
  }
  if (settings.voicePresetV2136) {
    return {
      ...settings,
      tutorVoiceId: settings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID,
      voicePresetV2113: true,
      voicePresetV2135: true,
      voicePresetV2136: true,
    };
  }
  return {
    ...settings,
    tutorVoiceId: DEFAULT_TUTOR_VOICE_ID,
    voiceEnabled: true,
    voicePresetV2113: true,
    voicePresetV2135: true,
    voicePresetV2136: true,
  };
}
