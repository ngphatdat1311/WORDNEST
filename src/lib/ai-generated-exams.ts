import type {
  AiExamTargetLevel,
  ExamPaper,
  ExamQuestion,
  ExamSkill,
  ExamTrack,
} from '../types/exam.ts';
import { AI_EXAM_ANSWER_KEYS } from './ai-exam-answer-keys.ts';
import { resolveMediaUrl } from './media-url.ts';
import {
  TOEIC_450_T1_LC_WARMUP,
  TOEIC_450_T1_RC_WARMUP,
  TOEIC_600_T1_LC_WARMUP,
  TOEIC_600_T1_RC_WARMUP,
  TOEIC_600_T2_LC_WARMUP,
  TOEIC_600_T2_RC_WARMUP,
  TOEIC_750_T1_LC_WARMUP,
  TOEIC_750_T1_RC_WARMUP,
  TOEIC_850_T1_LC_WARMUP,
  TOEIC_850_T1_RC_WARMUP,
} from './exam-warmup-data.ts';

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
export const AI_GENERATED_EXAM_SPECS: AiGeneratedExamSpec[] = [
  {
    id: 'toeic-ai-450-t1-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '450-550',
    bookGroup: 'WordNest TOEIC 450–550 · Bộ 1',
    testNumber: 1,
    title: 'WordNest TOEIC 450–550 · Bộ 1 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 45 phút)',
    badge: 'WORDNEST · 450–550 LC',
    durationMin: 45,
    description:
      'Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc 4 Part Nghe cho mục tiêu 450–550 (A2+–B1): 6 ảnh chụp thực tế Part 1, 4 chất giọng Mỹ·Anh·Úc·Canada tốc độ -4% rõ chữ, bảng biểu Part 3–4 & Transcript mốc từng giây.',
    latexUrl: '/exams-latex/toeic-ai-450-t1-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-450-t1.jpg',
    audioUrl: '/exam-audio/toeic-ai-450-t1-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-450-t1-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-450-t1-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '450-550',
    bookGroup: 'WordNest TOEIC 450–550 · Bộ 1',
    testNumber: 1,
    title: 'WordNest TOEIC 450–550 · Bộ 1 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 75 phút)',
    badge: 'WORDNEST · 450–550 RC',
    durationMin: 75,
    description:
      'Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 450–550 (A2+–B1): từ vựng công sở cốt lõi, 4 đoạn văn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages Part 7 kèm bảng biểu trực quan.',
    latexUrl: '/exams-latex/toeic-ai-450-t1-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-450-t1.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-600-t1-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 1',
    testNumber: 1,
    title: 'WordNest TOEIC 600–700 · Bộ 1 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 45 phút)',
    badge: 'WORDNEST · 600–700 LC',
    durationMin: 45,
    description:
      'Bộ đề độc quyền WordNest cho mục tiêu 600–700 (B1–B1+): tốc độ chuẩn thi thật (+0%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, câu trả lời gián tiếp Part 2, hội thoại 3 người, câu hàm ý, 5 bảng biểu/sơ đồ Part 3–4 & 100/100 lời giải chi tiết.',
    latexUrl: '/exams-latex/toeic-ai-600-t1-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t1.jpg',
    audioUrl: '/exam-audio/toeic-ai-600-t1-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-600-t1-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-600-t1-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 1',
    testNumber: 1,
    title: 'WordNest TOEIC 600–700 · Bộ 1 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 75 phút)',
    badge: 'WORDNEST · 600–700 RC',
    durationMin: 75,
    description:
      'Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 600–700 (B1–B1+): 30 câu ngữ pháp trọng tâm có công thức ghi nhớ, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages tính toán đối chiếu chéo & 100/100 lời giải chi tiết.',
    latexUrl: '/exams-latex/toeic-ai-600-t1-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t1.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-600-t2-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 2',
    testNumber: 2,
    title: 'WordNest TOEIC 600–700 · Bộ 2 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 45 phút)',
    badge: 'WORDNEST · 600–700 LC',
    durationMin: 45,
    description:
      'Bộ đề số 2 độc quyền WordNest dành cho mục tiêu 600–700 (B1–B1+): 100 câu mới hoàn toàn, tốc độ chuẩn thi thật (+0%) với 4 giọng Mỹ·Anh·Úc·Canada, 6 ảnh chụp thực tế Part 1, bẫy đa nghĩa Part 2, 5 sơ đồ/bảng biểu Part 3–4 & 100/100 lời giải chi tiết.',
    latexUrl: '/exams-latex/toeic-ai-600-t2-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t2.jpg',
    audioUrl: '/exam-audio/toeic-ai-600-t2-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-600-t2-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-600-t2-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 2',
    testNumber: 2,
    title: 'WordNest TOEIC 600–700 · Bộ 2 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 75 phút)',
    badge: 'WORDNEST · 600–700 RC',
    durationMin: 75,
    description:
      'Bộ đề số 2 độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 600–700 (B1–B1+): 30 câu Part 5 kèm đủ 30 công thức ngữ pháp, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages tính toán chéo & 100/100 lời giải chi tiết.',
    latexUrl: '/exams-latex/toeic-ai-600-t2-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t2.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-750-t1-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '750-850',
    bookGroup: 'WordNest TOEIC 750–850 · Bộ 1',
    testNumber: 1,
    title: 'WordNest TOEIC 750–850 · Bộ 1 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 45 phút)',
    badge: 'WORDNEST · 750–850 LC',
    durationMin: 45,
    description:
      'Bộ đề độc quyền WordNest cho mục tiêu 750–850 (B2 Khá–Giỏi): tốc độ nhanh chuẩn phòng thi (+3%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, bẫy đa nghĩa & câu hỏi vặn Part 2, thành ngữ hàm ý Part 3–4, 5 đồ thị/sơ đồ đối chiếu & 100/100 lời giải chi tiết.',
    latexUrl: '/exams-latex/toeic-ai-750-t1-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-750-t1.jpg',
    audioUrl: '/exam-audio/toeic-ai-750-t1-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-750-t1-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-750-t1-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '750-850',
    bookGroup: 'WordNest TOEIC 750–850 · Bộ 1',
    testNumber: 1,
    title: 'WordNest TOEIC 750–850 · Bộ 1 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 75 phút)',
    badge: 'WORDNEST · 750–850 RC',
    durationMin: 75,
    description:
      'Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 750–850 (B2 Khá–Giỏi): đảo ngữ, giả định thức, giới từ pháp lý/doanh nghiệp, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages bẫy mức trần & tính SLA thực chiến + 100/100 lời giải chi tiết.',
    latexUrl: '/exams-latex/toeic-ai-750-t1-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-750-t1.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-850-t1-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '850-990',
    bookGroup: 'WordNest TOEIC 850–990 · Bộ 1',
    testNumber: 1,
    title: 'WordNest TOEIC 850–990 · Bộ 1 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 45 phút)',
    badge: 'WORDNEST · 850–990 LC',
    durationMin: 45,
    description:
      'Bộ đề đỉnh cao độc quyền WordNest cho mục tiêu 850–990 (Xuất sắc C1): tốc độ cao (+6%) với 4 giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, bẫy đa nghĩa 2 tầng Part 2, thành ngữ mỉa mai & M&A Part 3–4, 5 bảng lọc 2 tiêu chí & 100/100 lời giải chi tiết.',
    latexUrl: '/exams-latex/toeic-ai-850-t1-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-850-t1.jpg',
    audioUrl: '/exam-audio/toeic-ai-850-t1-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-850-t1-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-850-t1-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '850-990',
    bookGroup: 'WordNest TOEIC 850–990 · Bộ 1',
    testNumber: 1,
    title: 'WordNest TOEIC 850–990 · Bộ 1 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 75 phút)',
    badge: 'WORDNEST · 850–990 RC',
    durationMin: 75,
    description:
      'Bộ đề đỉnh cao độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 850–990 (Xuất sắc C1): 5 dạng đảo ngữ & thuật ngữ pháp lý–kiểm toán, 4 đoạn Part 6, 15 bộ Part 7 tính kiểm toán CAM, cước lưu bãi & tín chỉ carbon + 100/100 lời giải chi tiết.',
    latexUrl: '/exams-latex/toeic-ai-850-t1-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-850-t1.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
];

const WARMUP_BY_EXAM_ID = {
  'toeic-ai-450-t1-lc': TOEIC_450_T1_LC_WARMUP,
  'toeic-ai-450-t1-rc': TOEIC_450_T1_RC_WARMUP,
  'toeic-ai-600-t1-lc': TOEIC_600_T1_LC_WARMUP,
  'toeic-ai-600-t1-rc': TOEIC_600_T1_RC_WARMUP,
  'toeic-ai-600-t2-lc': TOEIC_600_T2_LC_WARMUP,
  'toeic-ai-600-t2-rc': TOEIC_600_T2_RC_WARMUP,
  'toeic-ai-750-t1-lc': TOEIC_750_T1_LC_WARMUP,
  'toeic-ai-750-t1-rc': TOEIC_750_T1_RC_WARMUP,
  'toeic-ai-850-t1-lc': TOEIC_850_T1_LC_WARMUP,
  'toeic-ai-850-t1-rc': TOEIC_850_T1_RC_WARMUP,
} as const;

export function buildAiExamQuestions(
  examId: string,
  spec: { startNum: number; count: number; track: ExamTrack; skill: ExamSkill }
): ExamQuestion[] {
  const out: ExamQuestion[] = [];
  for (let i = 0; i < spec.count; i++) {
    const num = spec.startNum + i;
    const isPart2 = spec.track === 'toeic_lr' && spec.skill === 'listening' && num >= 7 && num <= 31;
    const partLabel =
      spec.track === 'toeic_lr'
        ? spec.skill === 'listening'
          ? num <= 6
            ? 'Part 1 · Photographs'
            : num <= 31
              ? 'Part 2 · Question–Response'
              : num <= 70
                ? 'Part 3 · Conversations'
                : 'Part 4 · Talks'
          : num <= 130
            ? 'Part 5 · Incomplete Sentences'
            : num <= 146
              ? 'Part 6 · Text Completion'
              : 'Part 7 · Reading Comprehension'
        : spec.skill === 'listening'
          ? 'IELTS Listening'
          : 'IELTS Reading';

    const officialKey = AI_EXAM_ANSWER_KEYS[examId]?.[num] || '';
    out.push({
      id: `${examId}_q${num}`,
      number: num,
      partLabel,
      type: 'mcq',
      prompt: `Câu ${num} (Xem trực tiếp trên đề thi & hỏi Cô My bất kỳ lúc nào)`,
      options: isPart2
        ? [
            { id: 'A', label: 'A', text: 'A' },
            { id: 'B', label: 'B', text: 'B' },
            { id: 'C', label: 'C', text: 'C' },
          ]
        : [
            { id: 'A', label: 'A', text: 'A' },
            { id: 'B', label: 'B', text: 'B' },
            { id: 'C', label: 'C', text: 'C' },
            { id: 'D', label: 'D', text: 'D' },
          ],
      correctAnswer: officialKey,
      hasAnswerKey: Boolean(officialKey),
      skillTags: [
        spec.track === 'toeic_lr'
          ? spec.skill === 'listening'
            ? num <= 6
              ? 'toeic_part1'
              : num <= 31
                ? 'toeic_part2'
                : num <= 70
                  ? 'toeic_part3'
                  : 'toeic_part4'
            : num <= 130
              ? 'toeic_part5'
              : num <= 146
                ? 'toeic_part6'
                : 'toeic_part7'
          : 'ielts_mcq',
      ],
      socraticHintVi: `Hãy đọc kỹ nội dung Câu ${num} trên đề (hoặc bôi đen đoạn văn rồi bấm Hỏi Cô My) để Cô My phân tích chi tiết nhé!`,
      explanationVi: officialKey
        ? `Đáp án chính thức của câu ${num}: (${officialKey}). Bấm Hỏi Cô My hoặc bôi đen câu ${num} để Cô My giải thích chi tiết từng phương án & từ bẫy nhé!`
        : `Bôi đen câu ${num} trên đề hoặc gõ câu hỏi để Cô My giải thích chi tiết, dịch nghĩa và phân tích bẫy ngay tại đây.`,
    });
  }
  return out;
}

export function buildAiGeneratedExams(
  buildQuestions: (
    examId: string,
    qSpec: { startNum: number; count: number; track: ExamTrack; skill: ExamSkill }
  ) => ExamQuestion[] = buildAiExamQuestions
): ExamPaper[] {
  return AI_GENERATED_EXAM_SPECS.map((spec) => {
    const levelMeta = AI_EXAM_LEVEL_MAP[spec.targetLevel];
    const hasOfficialKeys = Boolean(AI_EXAM_ANSWER_KEYS[spec.id]);
    const warmup = WARMUP_BY_EXAM_ID[spec.id as keyof typeof WARMUP_BY_EXAM_ID] || null;
    return {
      id: spec.id,
      track: spec.track,
      skill: spec.skill,
      sourceGroup: 'WordNest',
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
      coverImageUrl: resolveMediaUrl(spec.coverImageUrl),
      audioUrl: resolveMediaUrl(spec.audioUrl),
      audioTracks: spec.audioTracks?.map((t) => ({
        ...t,
        url: resolveMediaUrl(t.url) || t.url,
      })),
      latexUrl: spec.latexUrl,
      transcriptSegmentsUrl: spec.transcriptSegmentsUrl,
      passages: [],
      questions: buildQuestions(spec.id, spec.qSpec),
      vocabHighlights: warmup?.vocabHighlights || [],
      topicTags: warmup?.topicTags,
      grammarTags: warmup?.grammarTags,
      preExamStructures: warmup?.preExamStructures,
    };
  });
}

export const AI_GENERATED_EXAMS: ExamPaper[] = buildAiGeneratedExams();

export function getExclusiveWordNestAssetSet(): ReadonlySet<string> {
  const allowed = new Set<string>();
  for (const spec of AI_GENERATED_EXAM_SPECS) {
    for (const u of [
      spec.latexUrl,
      spec.coverImageUrl,
      spec.audioUrl,
      spec.transcriptSegmentsUrl,
      spec.pdfUrl,
      `/exam-explanations/${spec.id}.json`,
    ]) {
      if (u && !u.startsWith('http://') && !u.startsWith('https://') && !u.startsWith('/api/')) {
        allowed.add(u.replace(/^\/+/, ''));
      }
    }
    if (spec.track === 'toeic_lr' && spec.skill === 'listening') {
      for (let q = 1; q <= 6; q++) {
        allowed.add(`exam-images/${spec.id}-q${q}.jpg`);
      }
    }
  }
  return allowed;
}
