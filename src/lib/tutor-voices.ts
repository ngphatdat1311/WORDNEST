export interface TutorVoicePreset {
  id: string;
  name: string;
  shortLabel: string;
  gender: 'male' | 'female';
  styleTag: string;
  description: string;
  lang: string;
  recommended?: boolean;
  defaultRateOffset: number;
}

export const DEFAULT_TUTOR_VOICE_ID = 'en-US-AndrewMultilingualNeural';

export const TUTOR_VOICE_PRESETS: TutorVoicePreset[] = [
  {
    id: 'en-US-AndrewMultilingualNeural',
    name: 'Andrew Multilingual',
    shortLabel: 'Andrew · Nam song ngữ',
    gender: 'male',
    styleTag: 'Khuyên dùng #1 · 1 giọng Việt + Anh',
    description:
      'Giọng nam ấm áp, điềm đạm chuẩn phong cách gia sư 1-1. Một giọng duy nhất nói mượt cả tiếng Việt lẫn phát âm tiếng Anh Mỹ chuẩn xác, không bị chuyển giọng đột ngột.',
    lang: 'en-US',
    recommended: true,
    defaultRateOffset: 2,
  },
  {
    id: 'en-US-AvaMultilingualNeural',
    name: 'Ava Multilingual',
    shortLabel: 'Ava · Nữ song ngữ ấm áp',
    gender: 'female',
    styleTag: 'Phổ biến nhất trên app AI Tutor',
    description:
      'Giọng nữ truyền cảm, thân thiện, nhịp nói tự nhiên như cô giáo kèm trực tiếp. Rất dễ nghe lâu không mệt tai, phát âm tiếng Anh cực mượt.',
    lang: 'en-US',
    defaultRateOffset: 2,
  },
  {
    id: 'en-US-BrianMultilingualNeural',
    name: 'Brian Multilingual',
    shortLabel: 'Brian · Nam trầm chững chạc',
    gender: 'male',
    styleTag: 'Trầm ấm · Rõ chữ',
    description:
      'Giọng nam trầm rõ, phong thái giảng viên đại học, tốc độ vừa phải giúp tập trung cao độ khi chữa đề Reading và Listening.',
    lang: 'en-US',
    defaultRateOffset: 0,
  },
  {
    id: 'en-US-EmmaMultilingualNeural',
    name: 'Emma Multilingual',
    shortLabel: 'Emma · Nữ sáng rõ',
    gender: 'female',
    styleTag: 'Sáng rõ · Mạch lạc',
    description:
      'Giọng nữ tươi sáng, ngắt nghỉ gọn gàng, đọc các cụm từ khóa tiếng Anh rõ từng âm cuối.',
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
      'Giọng nam tiếng Việt chuẩn, mạch lạc, phù hợp nếu bạn thích nghe giải thích hoàn toàn theo ngữ điệu Việt quen thuộc.',
    lang: 'vi-VN',
    defaultRateOffset: 4,
  },
  {
    id: 'vi-VN-HoaiMyNeural',
    name: 'Hoài My',
    shortLabel: 'Hoài My · Thuần Việt (Nữ)',
    gender: 'female',
    styleTag: 'Ngữ điệu Việt 100%',
    description:
      'Giọng nữ tiếng Việt nhẹ nhàng, rõ ràng, dễ chịu khi nghe chữa bài hàng ngày.',
    lang: 'vi-VN',
    defaultRateOffset: 4,
  },
];

export const TUTOR_VOICE_SAMPLE_SCRIPT =
  'Chào bạn! Với câu này, bạn nghe kỹ cụm "have all the new windows been installed" nhé. Người nói hỏi cửa sổ mới đã lắp xong chưa, nên đáp án B "The construction crew is almost finished" là chuẩn xác nhất. Bạn cứ nhớ tránh bẫy từ đồng chủ đề là ăn trọn điểm phần này!';

export function findTutorVoicePreset(voiceId?: string): TutorVoicePreset {
  const clean = String(voiceId || '').trim();
  return (
    TUTOR_VOICE_PRESETS.find((v) => v.id === clean) ||
    TUTOR_VOICE_PRESETS[0]
  );
}
