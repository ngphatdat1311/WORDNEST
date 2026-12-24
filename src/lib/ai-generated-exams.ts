import type {
  AiExamTargetLevel,
  ExamPaper,
  ExamQuestion,
  ExamSkill,
  ExamTrack,
} from '../types/exam.ts';
import { OFFICIAL_EXAM_ANSWER_KEYS } from './exam-answer-keys.ts';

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
    description: 'Chuẩn độ khó ETS mới nhất, paraphrase đa tầng, câu hỏi hàm ý (implied meaning) & biểu đồ kết hợp.',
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

export interface AiGeneratedExamSpec {
  id: string;
  track: ExamTrack;
  skill: ExamSkill;
  targetLevel: AiExamTargetLevel;
  bookGroup: string;
  testNumber: number;
  title: string;
  subtitle: string;
  badge: string;
  durationMin: number;
  description: string;
  latexUrl: string;
  coverImageUrl?: string;
  pdfUrl?: string;
  audioUrl?: string;
  audioTracks?: Array<{ id: string; title: string; url: string }>;
  transcriptSegmentsUrl?: string;
  qSpec: { startNum: number; count: number; track: ExamTrack; skill: ExamSkill };
}

/**
 * Approved AI-Generated TOEIC / IELTS Exams authored offline via Antigravity 5-Wave Playbook
 * (docs/AI_EXAM_GENERATION_PLAYBOOK.md) and reviewed by Admin in PDF/MP3 before publishing.
 *
 * Each TOEIC set is split into LC (100 Qs · 45 min) + RC (100 Qs · 75 min) sharing `bookGroup`.
 */
export const AI_GENERATED_EXAM_SPECS: AiGeneratedExamSpec[] = [];

export function buildAiGeneratedExams(
  buildQuestions: (
    examId: string,
    qSpec: { startNum: number; count: number; track: ExamTrack; skill: ExamSkill }
  ) => ExamQuestion[]
): ExamPaper[] {
  return AI_GENERATED_EXAM_SPECS.map((spec) => {
    const levelMeta = AI_EXAM_LEVEL_MAP[spec.targetLevel];
    const hasOfficialKeys = Boolean(OFFICIAL_EXAM_ANSWER_KEYS[spec.id]);
    return {
      id: spec.id,
      track: spec.track,
      skill: spec.skill,
      sourceGroup: 'WordNest AI',
      examOrigin: 'ai_generated',
      targetLevel: spec.targetLevel,
      bookGroup: spec.bookGroup,
      testNumber: spec.testNumber,
      isLibraryDriveExam: true,
      isCustomPdf: false,
      title: spec.title,
      subtitle: spec.subtitle,
      badge: spec.badge,
      durationMin: spec.durationMin,
      levelLabel: levelMeta ? levelMeta.label : `Level ${spec.targetLevel}`,
      description:
        spec.description +
        (hasOfficialKeys ? '' : ' (Đang chờ nạp đáp án chính thức)'),
      pdfUrl: spec.pdfUrl,
      coverImageUrl: spec.coverImageUrl,
      audioUrl: spec.audioUrl,
      audioTracks: spec.audioTracks,
      latexUrl: spec.latexUrl,
      transcriptSegmentsUrl: spec.transcriptSegmentsUrl,
      passages: [],
      questions: buildQuestions(spec.id, spec.qSpec),
      vocabHighlights: [],
    };
  });
}
