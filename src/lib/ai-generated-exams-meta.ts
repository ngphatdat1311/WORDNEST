import type {
  AiExamTargetLevel,
  ExamPaper,
  ExamQuestion,
  ExamSkill,
  ExamTrack,
} from '../types/exam.ts';
import {
  AI_EXAM_LEVELS,
  AI_EXAM_LEVEL_MAP,
  type AiExamLevelMeta,
} from './ai-exam-levels.ts';
import { resolveMediaUrl } from './media-url.ts';

export { AI_EXAM_LEVELS, AI_EXAM_LEVEL_MAP, type AiExamLevelMeta };

/**
 * Operational free sample exam IDs whose complete assets exist on disk and ship
 * in the free Desktop installer (Owner Ruling C-3: strictly the 2 TOEIC 450 Bộ 1 samples).
 */
export const FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS: ReadonlySet<string> = new Set([
  'toeic-ai-450-t1-lc',
  'toeic-ai-450-t1-rc',
]);

export function isFreeOperationalSampleExamId(examId: string): boolean {
  return FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(String(examId || '').trim());
}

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
 * Client-safe metadata catalog for all 28 WordNest exclusive TOEIC exams.
 * Contains ZERO answer keys, ZERO explanation banks, and ZERO server-only imports.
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
  {
    id: 'toeic-ai-750-t2-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '750-850',
    bookGroup: 'WordNest TOEIC 750–850 · Bộ 2',
    testNumber: 2,
    title: 'WordNest TOEIC 750–850 · Bộ 2 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 45 phút)',
    badge: 'WORDNEST · 750–850 LC',
    durationMin: 45,
    description:
      'Bộ đề độc quyền WordNest cho mục tiêu 750–850 (B2): tốc độ nhanh chuẩn đề khó (+3%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 bẫy tinh vi, 60%+ hồi đáp gián tiếp Part 2, hội thoại 3 người, 5 bảng biểu/sơ đồ Part 3–4 & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-750-t2-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-750-t2.jpg',
    audioUrl: '/exam-audio/toeic-ai-750-t2-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-750-t2-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-750-t2-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '750-850',
    bookGroup: 'WordNest TOEIC 750–850 · Bộ 2',
    testNumber: 2,
    title: 'WordNest TOEIC 750–850 · Bộ 2 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 75 phút)',
    badge: 'WORDNEST · 750–850 RC',
    durationMin: 75,
    description:
      'Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 750–850 (B2): từ vựng công sở–hợp đồng nâng cao, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages tính toán 2 bước & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-750-t2-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-750-t2.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-450-t2-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '450-550',
    bookGroup: 'WordNest TOEIC 450–550 · Bộ 2',
    testNumber: 2,
    title: 'WordNest TOEIC 450–550 · Bộ 2 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 45 phút)',
    badge: 'WORDNEST · 450–550 LC',
    durationMin: 45,
    description:
      'Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc 4 Part Nghe cho mục tiêu 450–550 (A2+–B1): 6 ảnh chụp thực tế Part 1, 4 chất giọng Mỹ·Anh·Úc·Canada tốc độ -4% rõ chữ, bảng biểu Part 3–4, Transcript mốc từng giây & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-450-t2-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-450-t2.jpg',
    audioUrl: '/exam-audio/toeic-ai-450-t2-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-450-t2-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-450-t2-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '450-550',
    bookGroup: 'WordNest TOEIC 450–550 · Bộ 2',
    testNumber: 2,
    title: 'WordNest TOEIC 450–550 · Bộ 2 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 75 phút)',
    badge: 'WORDNEST · 450–550 RC',
    durationMin: 75,
    description:
      'Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 450–550 (A2+–B1): từ vựng công sở cốt lõi, 4 đoạn văn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-450-t2-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-450-t2.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-850-t2-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '850-990',
    bookGroup: 'WordNest TOEIC 850–990 · Bộ 2',
    testNumber: 2,
    title: 'WordNest TOEIC 850–990 · Bộ 2 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 45 phút)',
    badge: 'WORDNEST · 850–990 LC',
    durationMin: 45,
    description:
      'Bộ đề đỉnh cao độc quyền WordNest cho mục tiêu 850–990 (B2+–C1): tốc độ cao (+6%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 phân biệt chính xác từng chi tiết, 75%+ hồi đáp gián tiếp Part 2, 3 hội thoại 3 người, 5 bảng biểu/sơ đồ & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-850-t2-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-850-t2.jpg',
    audioUrl: '/exam-audio/toeic-ai-850-t2-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-850-t2-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-850-t2-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '850-990',
    bookGroup: 'WordNest TOEIC 850–990 · Bộ 2',
    testNumber: 2,
    title: 'WordNest TOEIC 850–990 · Bộ 2 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 75 phút)',
    badge: 'WORDNEST · 850–990 RC',
    durationMin: 75,
    description:
      'Bộ đề đỉnh cao độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 850–990 (B2+–C1): đảo ngữ/giả định/thuật ngữ pháp lý–tài chính C1, 4 đoạn Part 6, 15 bộ Part 7 đối chiếu chéo 3 văn bản & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-850-t2-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-850-t2.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-600-t3-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 3',
    testNumber: 3,
    title: 'WordNest TOEIC 600–700 · Bộ 3 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 45 phút)',
    badge: 'WORDNEST · 600–700 LC',
    durationMin: 45,
    description:
      'Bộ đề độc quyền WordNest cho mục tiêu 600–700 (B1–B1+): tốc độ chuẩn thi thật (+0%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, hồi đáp gián tiếp Part 2, hội thoại 3 người, bảng biểu Part 3–4 & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-600-t3-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t3.jpg',
    audioUrl: '/exam-audio/toeic-ai-600-t3-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-600-t3-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-600-t3-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 3',
    testNumber: 3,
    title: 'WordNest TOEIC 600–700 · Bộ 3 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 75 phút)',
    badge: 'WORDNEST · 600–700 RC',
    durationMin: 75,
    description:
      'Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 600–700 (B1–B1+): 30 câu ngữ pháp trọng tâm, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages đối chiếu chéo & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-600-t3-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t3.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-600-t4-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 4',
    testNumber: 4,
    title: 'WordNest TOEIC 600–700 · Bộ 4 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 45 phút)',
    badge: 'WORDNEST · 600–700 LC',
    durationMin: 45,
    description:
      'Bộ đề độc quyền WordNest cho mục tiêu 600–700 (B1–B1+): tốc độ chuẩn thi thật (+0%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, hồi đáp gián tiếp Part 2, hội thoại 3 người, bảng biểu Part 3–4 & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-600-t4-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t4.jpg',
    audioUrl: '/exam-audio/toeic-ai-600-t4-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-600-t4-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-600-t4-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 4',
    testNumber: 4,
    title: 'WordNest TOEIC 600–700 · Bộ 4 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 75 phút)',
    badge: 'WORDNEST · 600–700 RC',
    durationMin: 75,
    description:
      'Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 600–700 (B1–B1+): 30 câu ngữ pháp trọng tâm, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages đối chiếu chéo & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-600-t4-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t4.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-750-t3-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '750-850',
    bookGroup: 'WordNest TOEIC 750–850 · Bộ 3',
    testNumber: 3,
    title: 'WordNest TOEIC 750–850 · Bộ 3 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 45 phút)',
    badge: 'WORDNEST · 750–850 LC',
    durationMin: 45,
    description:
      'Bộ đề độc quyền WordNest cho mục tiêu 750–850 (B2): tốc độ nhanh chuẩn đề khó (+3%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 bẫy tinh vi, 60%+ hồi đáp gián tiếp Part 2, hội thoại 3 người, 5 bảng biểu/sơ đồ Part 3–4 & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-750-t3-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-750-t3.jpg',
    audioUrl: '/exam-audio/toeic-ai-750-t3-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-750-t3-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-750-t3-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '750-850',
    bookGroup: 'WordNest TOEIC 750–850 · Bộ 3',
    testNumber: 3,
    title: 'WordNest TOEIC 750–850 · Bộ 3 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 75 phút)',
    badge: 'WORDNEST · 750–850 RC',
    durationMin: 75,
    description:
      'Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 750–850 (B2): từ vựng công sở–hợp đồng nâng cao, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages tính toán 2 bước & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-750-t3-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-750-t3.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-850-t3-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '850-990',
    bookGroup: 'WordNest TOEIC 850–990 · Bộ 3',
    testNumber: 3,
    title: 'WordNest TOEIC 850–990 · Bộ 3 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 45 phút)',
    badge: 'WORDNEST · 850–990 LC',
    durationMin: 45,
    description:
      'Bộ đề đỉnh cao độc quyền WordNest cho mục tiêu 850–990 (B2+–C1): tốc độ cao (+6%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 phân biệt chính xác từng chi tiết, 75%+ hồi đáp gián tiếp Part 2, 3 hội thoại 3 người, 5 bảng biểu/sơ đồ & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-850-t3-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-850-t3.jpg',
    audioUrl: '/exam-audio/toeic-ai-850-t3-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-850-t3-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-850-t3-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '850-990',
    bookGroup: 'WordNest TOEIC 850–990 · Bộ 3',
    testNumber: 3,
    title: 'WordNest TOEIC 850–990 · Bộ 3 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 75 phút)',
    badge: 'WORDNEST · 850–990 RC',
    durationMin: 75,
    description:
      'Bộ đề đỉnh cao độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 850–990 (B2+–C1): đảo ngữ/giả định/thuật ngữ pháp lý–tài chính C1, 4 đoạn Part 6, 15 bộ Part 7 đối chiếu chéo 3 văn bản & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-850-t3-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-850-t3.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-450-t3-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '450-550',
    bookGroup: 'WordNest TOEIC 450–550 · Bộ 3',
    testNumber: 3,
    title: 'WordNest TOEIC 450–550 · Bộ 3 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 45 phút)',
    badge: 'WORDNEST · 450–550 LC',
    durationMin: 45,
    description:
      'Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc 4 Part Nghe cho mục tiêu 450–550 (A2+–B1): 6 ảnh chụp thực tế Part 1, 4 chất giọng Mỹ·Anh·Úc·Canada tốc độ -4% rõ chữ, bảng biểu Part 3–4, Transcript mốc từng giây & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-450-t3-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-450-t3.jpg',
    audioUrl: '/exam-audio/toeic-ai-450-t3-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-450-t3-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-450-t3-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '450-550',
    bookGroup: 'WordNest TOEIC 450–550 · Bộ 3',
    testNumber: 3,
    title: 'WordNest TOEIC 450–550 · Bộ 3 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 75 phút)',
    badge: 'WORDNEST · 450–550 RC',
    durationMin: 75,
    description:
      'Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 450–550 (A2+–B1): từ vựng công sở cốt lõi, 4 đoạn văn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-450-t3-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-450-t3.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
  {
    id: 'toeic-ai-600-t5-lc',
    track: 'toeic_lr',
    skill: 'listening',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 5',
    testNumber: 5,
    title: 'WordNest TOEIC 600–700 · Bộ 5 — Listening (LC)',
    subtitle: 'Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 45 phút)',
    badge: 'WORDNEST · 600–700 LC',
    durationMin: 45,
    description:
      'Bộ đề độc quyền WordNest cho mục tiêu 600–700 (B1–B1+): tốc độ chuẩn thi thật (+0%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, hồi đáp gián tiếp Part 2, hội thoại 3 người, bảng biểu Part 3–4 & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-600-t5-lc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t5.jpg',
    audioUrl: '/exam-audio/toeic-ai-600-t5-lc.mp3',
    transcriptSegmentsUrl: '/exams-transcripts/toeic-ai-600-t5-lc.json',
    qSpec: { startNum: 1, count: 100, track: 'toeic_lr', skill: 'listening' },
  },
  {
    id: 'toeic-ai-600-t5-rc',
    track: 'toeic_lr',
    skill: 'reading',
    targetLevel: '600-700',
    bookGroup: 'WordNest TOEIC 600–700 · Bộ 5',
    testNumber: 5,
    title: 'WordNest TOEIC 600–700 · Bộ 5 — Reading (RC)',
    subtitle: 'Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 75 phút)',
    badge: 'WORDNEST · 600–700 RC',
    durationMin: 75,
    description:
      'Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 600–700 (B1–B1+): 30 câu ngữ pháp trọng tâm, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages đối chiếu chéo & 100/100 lời giải 4 lớp đã qua quy trình kiểm định đa lớp độc lập.',
    latexUrl: '/exams-latex/toeic-ai-600-t5-rc.tex',
    coverImageUrl: '/exam-covers/toeic-ai-600-t5.jpg',
    qSpec: { startNum: 101, count: 100, track: 'toeic_lr', skill: 'reading' },
  },
];

const ALL_WORDNEST_EXAM_IDS = new Set(AI_GENERATED_EXAM_SPECS.map((s) => s.id));

export const PAID_WORDNEST_EXAM_IDS: ReadonlySet<string> = new Set(
  AI_GENERATED_EXAM_SPECS.map((s) => s.id).filter((id) => !FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(id))
);

export function isPaidWordNestExamId(examId: string): boolean {
  const clean = String(examId || '').trim();
  if (!clean) return false;
  if (FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(clean)) return false;
  return ALL_WORDNEST_EXAM_IDS.has(clean) || /^toeic-ai-|^wordnest-/i.test(clean);
}

/**
 * Builds client-safe question shells with ZERO answer keys (`correctAnswer: ''`).
 * Grading is performed exclusively server-side via `POST /api/exams/[id]/grade`.
 */
export function buildAiExamQuestionsMeta(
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
      correctAnswer: '',
      hasAnswerKey: false,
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
      explanationVi: `Bôi đen câu ${num} trên đề hoặc gõ câu hỏi để Cô My giải thích chi tiết, dịch nghĩa và phân tích bẫy ngay tại đây.`,
    });
  }
  return out;
}

export function buildAiGeneratedExamsMeta(
  buildQuestions: (
    examId: string,
    qSpec: { startNum: number; count: number; track: ExamTrack; skill: ExamSkill }
  ) => ExamQuestion[] = buildAiExamQuestionsMeta
): ExamPaper[] {
  return AI_GENERATED_EXAM_SPECS.map((spec) => {
    const levelMeta = AI_EXAM_LEVEL_MAP[spec.targetLevel];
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
      description: spec.description,
      pdfUrl: spec.pdfUrl,
      coverImageUrl: resolveMediaUrl(spec.coverImageUrl),
      audioUrl: resolveMediaUrl(spec.audioUrl),
      audioTracks: spec.audioTracks?.map((t) => ({
        ...t,
        url: resolveMediaUrl(t.url) || t.url,
      })),
      latexUrl: resolveMediaUrl(spec.latexUrl) || spec.latexUrl,
      transcriptSegmentsUrl: resolveMediaUrl(spec.transcriptSegmentsUrl),
      passages: [],
      questions: buildQuestions(spec.id, spec.qSpec),
      vocabHighlights: [],
    };
  });
}

export function getExclusiveWordNestAssetSet(): ReadonlySet<string> {
  const allowed = new Set<string>();
  for (const spec of AI_GENERATED_EXAM_SPECS) {
    for (const u of [
      spec.latexUrl,
      spec.coverImageUrl,
      spec.audioUrl,
      spec.transcriptSegmentsUrl,
      spec.pdfUrl,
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
