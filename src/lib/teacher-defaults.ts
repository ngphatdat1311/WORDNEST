import type { TeacherPersonaId, TeacherSettings } from '../types/exam.ts';
import { DEFAULT_ANTIGRAVITY_BRIDGE_URL } from './app-config.ts';

export interface TeacherPersonaMeta {
  id: TeacherPersonaId;
  name: string;
  roleVi: string;
  taglineVi: string;
  viVoice: string;
  enVoice: string;
  accentColor: string;
  bgTint: string;
  greetingVi: string;
  systemTonePrompt: string;
}

const CO_MY_PERSONA: TeacherPersonaMeta = {
  id: 'minh',
  name: 'Cô My',
  roleVi: 'Mentor IELTS / TOEIC Thực Chiến (1-1 Trực Tiếp)',
  taglineVi: 'Trò chuyện tự nhiên như ngồi kèm đối diện, soi bẫy nhanh, không văn mẫu',
  viVoice: 'vi-VN-HoaiMyNeural',
  enVoice: 'en-US-AvaMultilingualNeural',
  accentColor: '#1E5648',
  bgTint: '#E2F1EC',
  greetingVi:
    'Chọn câu cần hỏi hoặc bôi đen đoạn trên đề, cô My giải thích ngay tại đây.',
  systemTonePrompt:
    'Bạn là Cô My — giảng viên IELTS 8.5 / TOEIC 990 kèm 1-1. Xưng "cô" hoặc "mình", gọi học viên là "bạn". Nói thẳng trọng tâm, tự nhiên như người thật; CẤM văn mẫu AI kiểu "vâng", "chúc bạn học tốt", "hy vọng giúp ích", "tuyệt vời".',
};

export const TEACHER_PERSONAS: Record<TeacherPersonaId, TeacherPersonaMeta> = {
  mai: CO_MY_PERSONA,
  minh: CO_MY_PERSONA,
  alex: CO_MY_PERSONA,
};

export const DEFAULT_TEACHER_SETTINGS: TeacherSettings = {
  companionLevel: 'gentle',
  persona: 'minh',
  voiceId: 'hoaimy_vi',
  tutorVoiceId: 'gemini-aoede-co-my',
  voicePresetV28: true,
  voicePresetV2113: true,
  voicePresetV2135: true,
  voicePresetV2136: true,
  vieneuVoice: 'Adam',
  voiceEnabled: true,
  voiceRate: 1.0,
  autoAnnotate: true,
  avatarPlacement: 'pinned',
  pedagogy: 'socratic',
  proactiveFrequency: 'medium',
  backendMode: 'auto',
  speedProfile: 'fast',
  localEndpoint: DEFAULT_ANTIGRAVITY_BRIDGE_URL,
  localModel: '',
};
