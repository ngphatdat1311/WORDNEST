import type { AiGeneratedExamSpec } from './ai-generated-exams.ts';
import type { ExamWarmupBundle } from './exam-warmup-data.ts';

/**
 * Auto-managed registry of Teacher-Approved WordNest Exclusive TOEIC Exam Sets (Set #6 → #53+).
 *
 * Every entry here has passed BOTH independent sessions of the Dual-Session Exam Factory:
 * - Session 2 (`toeic-exam-author` + `image-generator` + `build-toeic-audio.mjs`)
 * - Session 1 (`toeic-master-reviewer` — Senior TOEIC Teacher Panel `APPROVED`)
 *
 * Managed atomically by `scripts/register-approved-exam.mjs`.
 */
export interface GeneratedExamRegistryData {
  specs: AiGeneratedExamSpec[];
  answerKeys: Record<string, string>;
  warmups: Record<string, ExamWarmupBundle>;
}

export const GENERATED_EXAM_REGISTRY: GeneratedExamRegistryData = {
  "specs": [
    {
      "id": "toeic-ai-750-t2-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "750-850",
      "bookGroup": "WordNest TOEIC 750–850 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 750–850 · Bộ 2 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 45 phút)",
      "badge": "WORDNEST · 750–850 LC",
      "durationMin": 45,
      "description": "Bộ đề độc quyền WordNest cho mục tiêu 750–850 (B2): tốc độ nhanh chuẩn đề khó (+3%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 bẫy tinh vi, 60%+ hồi đáp gián tiếp Part 2, hội thoại 3 người, 5 bảng biểu/sơ đồ Part 3–4 & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-750-t2-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-750-t2.jpg",
      "audioUrl": "/exam-audio/toeic-ai-750-t2-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-750-t2-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-750-t2-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "750-850",
      "bookGroup": "WordNest TOEIC 750–850 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 750–850 · Bộ 2 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 75 phút)",
      "badge": "WORDNEST · 750–850 RC",
      "durationMin": 75,
      "description": "Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 750–850 (B2): từ vựng công sở–hợp đồng nâng cao, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages tính toán 2 bước & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-750-t2-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-750-t2.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-450-t2-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "450-550",
      "bookGroup": "WordNest TOEIC 450–550 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 450–550 · Bộ 2 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 45 phút)",
      "badge": "WORDNEST · 450–550 LC",
      "durationMin": 45,
      "description": "Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc 4 Part Nghe cho mục tiêu 450–550 (A2+–B1): 6 ảnh chụp thực tế Part 1, 4 chất giọng Mỹ·Anh·Úc·Canada tốc độ -4% rõ chữ, bảng biểu Part 3–4, Transcript mốc từng giây & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-450-t2-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-450-t2.jpg",
      "audioUrl": "/exam-audio/toeic-ai-450-t2-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-450-t2-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-450-t2-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "450-550",
      "bookGroup": "WordNest TOEIC 450–550 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 450–550 · Bộ 2 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 75 phút)",
      "badge": "WORDNEST · 450–550 RC",
      "durationMin": 75,
      "description": "Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 450–550 (A2+–B1): từ vựng công sở cốt lõi, 4 đoạn văn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-450-t2-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-450-t2.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-850-t2-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "850-990",
      "bookGroup": "WordNest TOEIC 850–990 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 850–990 · Bộ 2 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 45 phút)",
      "badge": "WORDNEST · 850–990 LC",
      "durationMin": 45,
      "description": "Bộ đề đỉnh cao độc quyền WordNest cho mục tiêu 850–990 (B2+–C1): tốc độ cao (+6%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 phân biệt chính xác từng chi tiết, 75%+ hồi đáp gián tiếp Part 2, 3 hội thoại 3 người, 5 bảng biểu/sơ đồ & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-850-t2-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-850-t2.jpg",
      "audioUrl": "/exam-audio/toeic-ai-850-t2-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-850-t2-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-850-t2-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "850-990",
      "bookGroup": "WordNest TOEIC 850–990 · Bộ 2",
      "testNumber": 2,
      "title": "WordNest TOEIC 850–990 · Bộ 2 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 75 phút)",
      "badge": "WORDNEST · 850–990 RC",
      "durationMin": 75,
      "description": "Bộ đề đỉnh cao độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 850–990 (B2+–C1): đảo ngữ/giả định/thuật ngữ pháp lý–tài chính C1, 4 đoạn Part 6, 15 bộ Part 7 đối chiếu chéo 3 văn bản & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-850-t2-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-850-t2.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-600-t3-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "600-700",
      "bookGroup": "WordNest TOEIC 600–700 · Bộ 3",
      "testNumber": 3,
      "title": "WordNest TOEIC 600–700 · Bộ 3 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 45 phút)",
      "badge": "WORDNEST · 600–700 LC",
      "durationMin": 45,
      "description": "Bộ đề độc quyền WordNest cho mục tiêu 600–700 (B1–B1+): tốc độ chuẩn thi thật (+0%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, hồi đáp gián tiếp Part 2, hội thoại 3 người, bảng biểu Part 3–4 & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-600-t3-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-600-t3.jpg",
      "audioUrl": "/exam-audio/toeic-ai-600-t3-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-600-t3-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-600-t3-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "600-700",
      "bookGroup": "WordNest TOEIC 600–700 · Bộ 3",
      "testNumber": 3,
      "title": "WordNest TOEIC 600–700 · Bộ 3 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 75 phút)",
      "badge": "WORDNEST · 600–700 RC",
      "durationMin": 75,
      "description": "Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 600–700 (B1–B1+): 30 câu ngữ pháp trọng tâm, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages đối chiếu chéo & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-600-t3-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-600-t3.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-600-t4-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "600-700",
      "bookGroup": "WordNest TOEIC 600–700 · Bộ 4",
      "testNumber": 4,
      "title": "WordNest TOEIC 600–700 · Bộ 4 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 45 phút)",
      "badge": "WORDNEST · 600–700 LC",
      "durationMin": 45,
      "description": "Bộ đề độc quyền WordNest cho mục tiêu 600–700 (B1–B1+): tốc độ chuẩn thi thật (+0%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, hồi đáp gián tiếp Part 2, hội thoại 3 người, bảng biểu Part 3–4 & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-600-t4-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-600-t4.jpg",
      "audioUrl": "/exam-audio/toeic-ai-600-t4-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-600-t4-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-600-t4-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "600-700",
      "bookGroup": "WordNest TOEIC 600–700 · Bộ 4",
      "testNumber": 4,
      "title": "WordNest TOEIC 600–700 · Bộ 4 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 75 phút)",
      "badge": "WORDNEST · 600–700 RC",
      "durationMin": 75,
      "description": "Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 600–700 (B1–B1+): 30 câu ngữ pháp trọng tâm, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages đối chiếu chéo & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-600-t4-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-600-t4.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-750-t3-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "750-850",
      "bookGroup": "WordNest TOEIC 750–850 · Bộ 3",
      "testNumber": 3,
      "title": "WordNest TOEIC 750–850 · Bộ 3 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 45 phút)",
      "badge": "WORDNEST · 750–850 LC",
      "durationMin": 45,
      "description": "Bộ đề độc quyền WordNest cho mục tiêu 750–850 (B2): tốc độ nhanh chuẩn đề khó (+3%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 bẫy tinh vi, 60%+ hồi đáp gián tiếp Part 2, hội thoại 3 người, 5 bảng biểu/sơ đồ Part 3–4 & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-750-t3-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-750-t3.jpg",
      "audioUrl": "/exam-audio/toeic-ai-750-t3-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-750-t3-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-750-t3-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "750-850",
      "bookGroup": "WordNest TOEIC 750–850 · Bộ 3",
      "testNumber": 3,
      "title": "WordNest TOEIC 750–850 · Bộ 3 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 750–850 Khá–Giỏi (100 câu · 75 phút)",
      "badge": "WORDNEST · 750–850 RC",
      "durationMin": 75,
      "description": "Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 750–850 (B2): từ vựng công sở–hợp đồng nâng cao, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages tính toán 2 bước & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-750-t3-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-750-t3.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-850-t3-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "850-990",
      "bookGroup": "WordNest TOEIC 850–990 · Bộ 3",
      "testNumber": 3,
      "title": "WordNest TOEIC 850–990 · Bộ 3 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 45 phút)",
      "badge": "WORDNEST · 850–990 LC",
      "durationMin": 45,
      "description": "Bộ đề đỉnh cao độc quyền WordNest cho mục tiêu 850–990 (B2+–C1): tốc độ cao (+6%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1 phân biệt chính xác từng chi tiết, 75%+ hồi đáp gián tiếp Part 2, 3 hội thoại 3 người, 5 bảng biểu/sơ đồ & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-850-t3-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-850-t3.jpg",
      "audioUrl": "/exam-audio/toeic-ai-850-t3-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-850-t3-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-850-t3-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "850-990",
      "bookGroup": "WordNest TOEIC 850–990 · Bộ 3",
      "testNumber": 3,
      "title": "WordNest TOEIC 850–990 · Bộ 3 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 850–990 Xuất sắc C1 (100 câu · 75 phút)",
      "badge": "WORDNEST · 850–990 RC",
      "durationMin": 75,
      "description": "Bộ đề đỉnh cao độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 850–990 (B2+–C1): đảo ngữ/giả định/thuật ngữ pháp lý–tài chính C1, 4 đoạn Part 6, 15 bộ Part 7 đối chiếu chéo 3 văn bản & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-850-t3-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-850-t3.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-450-t3-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "450-550",
      "bookGroup": "WordNest TOEIC 450–550 · Bộ 3",
      "testNumber": 3,
      "title": "WordNest TOEIC 450–550 · Bộ 3 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 45 phút)",
      "badge": "WORDNEST · 450–550 LC",
      "durationMin": 45,
      "description": "Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc 4 Part Nghe cho mục tiêu 450–550 (A2+–B1): 6 ảnh chụp thực tế Part 1, 4 chất giọng Mỹ·Anh·Úc·Canada tốc độ -4% rõ chữ, bảng biểu Part 3–4, Transcript mốc từng giây & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-450-t3-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-450-t3.jpg",
      "audioUrl": "/exam-audio/toeic-ai-450-t3-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-450-t3-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-450-t3-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "450-550",
      "bookGroup": "WordNest TOEIC 450–550 · Bộ 3",
      "testNumber": 3,
      "title": "WordNest TOEIC 450–550 · Bộ 3 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 450–550 Nền tảng (100 câu · 75 phút)",
      "badge": "WORDNEST · 450–550 RC",
      "durationMin": 75,
      "description": "Bộ đề tự biên soạn độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 450–550 (A2+–B1): từ vựng công sở cốt lõi, 4 đoạn văn Part 6 có chèn câu, 10 Single + 2 Double + 3 Triple Passages & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-450-t3-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-450-t3.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    },
    {
      "id": "toeic-ai-600-t5-lc",
      "track": "toeic_lr",
      "skill": "listening",
      "targetLevel": "600-700",
      "bookGroup": "WordNest TOEIC 600–700 · Bộ 5",
      "testNumber": 5,
      "title": "WordNest TOEIC 600–700 · Bộ 5 — Listening (LC)",
      "subtitle": "Đề thực chiến TOEIC Listening chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 45 phút)",
      "badge": "WORDNEST · 600–700 LC",
      "durationMin": 45,
      "description": "Bộ đề độc quyền WordNest cho mục tiêu 600–700 (B1–B1+): tốc độ chuẩn thi thật (+0%) với 4 chất giọng Mỹ·Anh·Úc·Canada, 6 ảnh Part 1, hồi đáp gián tiếp Part 2, hội thoại 3 người, bảng biểu Part 3–4 & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-600-t5-lc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-600-t5.jpg",
      "audioUrl": "/exam-audio/toeic-ai-600-t5-lc.mp3",
      "transcriptSegmentsUrl": "/exams-transcripts/toeic-ai-600-t5-lc.json",
      "qSpec": {
        "startNum": 1,
        "count": 100,
        "track": "toeic_lr",
        "skill": "listening"
      }
    },
    {
      "id": "toeic-ai-600-t5-rc",
      "track": "toeic_lr",
      "skill": "reading",
      "targetLevel": "600-700",
      "bookGroup": "WordNest TOEIC 600–700 · Bộ 5",
      "testNumber": 5,
      "title": "WordNest TOEIC 600–700 · Bộ 5 — Reading (RC)",
      "subtitle": "Đề thực chiến TOEIC Reading chuẩn cấu trúc · Level 600–700 Trung cấp (100 câu · 75 phút)",
      "badge": "WORDNEST · 600–700 RC",
      "durationMin": 75,
      "description": "Bộ đề độc quyền WordNest chuẩn cấu trúc Part 5–7 cho mục tiêu 600–700 (B1–B1+): 30 câu ngữ pháp trọng tâm, 4 đoạn Part 6, 10 Single + 2 Double + 3 Triple Passages đối chiếu chéo & 100/100 lời giải 4 lớp đã qua Hội đồng Thầy Cô kiểm định độc lập.",
      "latexUrl": "/exams-latex/toeic-ai-600-t5-rc.tex",
      "coverImageUrl": "/exam-covers/toeic-ai-600-t5.jpg",
      "qSpec": {
        "startNum": 101,
        "count": 100,
        "track": "toeic_lr",
        "skill": "reading"
      }
    }
  ],
  "answerKeys": {
    "toeic-ai-750-t2-lc": "ABDCACBCAAACCCBBAACAACBABCCCBBAAACAAABCBBBDCACCDACDBBDDBBDCBBACCADCABCACDDCABBBDABCBCDDADBCDDCAABDBA",
    "toeic-ai-750-t2-rc": "CCADBBDBBDDBDBACCBABAAACBCBCBABDCADADAADBDDCCCBACDDABACDCCBDCAABCBBDDABDCDCDCDCBAAADDDABDBDBCCBCAAAB",
    "toeic-ai-450-t2-lc": "CADCBBCBBBCCCBBCAABBACCACAABCBACDCCDACBBCDADDCABBACAABDADAACADADBDCCBDAADACBBBDBDCBBCABDBCAACDADBDBD",
    "toeic-ai-450-t2-rc": "ADBAABDBACAADCBCCCABCAADDDCCABDADDABBABBACDBCBDDBADCDABBACACCCBDDACDBBDCBBCCADBDDCBABACCCBCCADBBAAAD",
    "toeic-ai-850-t2-lc": "DDCDADBBCCBCCABCABAAACBAACACBACCDBCACCBCDBABDDCAAADBBDACBAAABBBDADDCBDDCDCCCBCADACADCBBACBAACDABABCC",
    "toeic-ai-850-t2-rc": "BABCBCDADDCCCBCCBBDDCBCDACCAAABDCADDBDBAADBAAACDADBBDCBBBDCBCBCABAAABCDDAAACDDADCADCAADCDBBABCCBBCCA",
    "toeic-ai-600-t3-lc": "CACDDBCCBBBCCCBACAABCBCABBBAACABBBDCCBCAACADBCACBADBDCBADDCDBBCDADDACDCADCABDBABACAACDABCDDCBBAACBAC",
    "toeic-ai-600-t3-rc": "BDADCBBCABBCCDCDCBAADBABCBBDADADAADBDBDADBCDBCAABCBACDDADBADCDCADBCBCADACBBAADDBDCABBDDCCDCCABCABCCA",
    "toeic-ai-600-t4-lc": "ADBBABBCCCABAABABCACBBACCCBACAACCDDACCADDDCABCCBDDBDCCDCDBBABAADCCBADCBBDCABCACDBBAACDADBCACABDDBAAB",
    "toeic-ai-600-t4-rc": "BCDDCADACCDABABDDACCACBDDDCDBCCBACADDDCACDDBDCDADBCAACCCBABABCACBDBADBCBACBDCDCBACBDBAAABABDBAABBADB",
    "toeic-ai-750-t3-lc": "BDBCADACBCABBCCCBBCCBAABAABCABABACBACDBCCBDBBADDABCBDAAACADCBACBCCCDACDADBBCABBDCDCABAABDBCADACDBACD",
    "toeic-ai-750-t3-rc": "BCDDAACDCADDCABCCBABACDDBBDDAABDCBADBADAADBCBBBADCABCCDCABDBDDBACBBDBABACDCAAADCDCACADCCDCDCCABDCACB",
    "toeic-ai-850-t3-lc": "BAACDDACCBBCBAACACAABBCABCBCBBADACCDBDCDCBCCDBCBDAAADBDABCADBCBDDAADCDACADBBCDDAABABBBCBCBADADBAABCC",
    "toeic-ai-850-t3-rc": "ABDCAADCBDDBCDCDDBDBCACAAACBBDDACDAAABAADBDDADBDABCCBCDDBACDACBCDAACCCBDCCBBBABCBDDDABBAACCCADCBBABC",
    "toeic-ai-450-t3-lc": "BCDACDACCBABAABCCABACACACCBBCBBDBDBCBCABDCACCDDADDBBADAAABCDBABCDBCDACABBADABDCABBCDDBDCCABACDCACADD",
    "toeic-ai-450-t3-rc": "DDDABAABDDCCDCBCBBAABDABAACCCBDCAABCDBABDABCCDCBCDACAAABBDDCBABDCBCACDCBAABDDCDBAADDACBBCCBABCDDACCD",
    "toeic-ai-600-t5-lc": "ADCCBDACBBACACCACBCBAAABCCBBACBACDCDBBDDBBDBAADCABACAABBDCCDABABDDCCDCDADBCACABAADABAADBDBCDCCCDCBBD",
    "toeic-ai-600-t5-rc": "BCBAACCBDAABCACBDDDBACDDBABDACDACADBBDACBCDBCADADDCBADBDDCBCAADDACABDBBDCAAACDBCCADACCDBBCBBACDBABCC"
  },
  "warmups": {
    "toeic-ai-750-t2-lc": {
      "topicTags": [
        "Chuỗi Cung Ứng & Vận Tải Biển",
        "An Ninh Mạng & Công Nghệ Đám Mây",
        "Đàm Phán Hợp Đồng & Kiểm Toán ISO",
        "Sự Kiện Doanh Nghiệp & Dịch Vụ Y Tế"
      ],
      "grammarTags": [
        "Part 1: Phân biệt trạng thái không người (have been V3) vs. bị động tiếp diễn (being V3)",
        "Part 2: 52%+ Hồi đáp gián tiếp, Tag Questions & Negative Questions kèm đính chính Actually",
        "Part 3–4: Thành ngữ Ngụ ý (bursting at the seams), Hội thoại 3 người & Lọc chéo 5 bảng biểu"
      ],
      "vocabHighlights": [
        {
          "word": "sign off on",
          "phonetic": "/saɪn ɒf ɒn/",
          "meaning": "ký duyệt, phê chuẩn chính thức bản thảo/kế hoạch",
          "example": "The manual goes out right after the regional director signs off on the final draft.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            7
          ]
        },
        {
          "word": "reimbursement",
          "phonetic": "/ˌriːɪmˈbɜːrsmənt/",
          "meaning": "khoản hoàn trả công tác phí/chi phí đã ứng trước",
          "example": "Didn’t you submit the reimbursement claim for your Osaka trip?",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            14
          ]
        },
        {
          "word": "procurement",
          "phonetic": "/prəˈkjʊrmənt/",
          "meaning": "bộ phận hoặc hoạt động thu mua vật tư doanh nghiệp",
          "example": "Has the procurement team approved the vendor contract for the packaging film?",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            19,
            95,
            96,
            97
          ]
        },
        {
          "word": "compliance",
          "phonetic": "/kəmˈplaɪəns/",
          "meaning": "sự tuân thủ quy định pháp lý và tiêu chuẩn chất lượng",
          "example": "Isn’t the quarterly compliance audit supposed to start at nine tomorrow?",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            22
          ]
        },
        {
          "word": "held up",
          "phonetic": "/held ʌp/",
          "meaning": "bị trì hoãn, ách tắc tiến độ giao hàng/công việc",
          "example": "The container of semiconductor chips is held up because of an unexpected customs inspection.",
          "type": "phrase",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            32,
            33,
            34
          ]
        },
        {
          "word": "complimentary",
          "phonetic": "/ˌkɒmplɪˈmentri/",
          "meaning": "miễn phí, được tặng kèm ưu đãi cho khách hàng",
          "example": "Finance won’t approve the complimentary international roaming add-on.",
          "type": "adj",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            38,
            39,
            40,
            44,
            45,
            46,
            77,
            78,
            79,
            86,
            87,
            88
          ]
        },
        {
          "word": "bursting at the seams",
          "phonetic": "/ˈbɜːrstɪŋ æt ðə siːmz/",
          "meaning": "chật ních, không gian quá tải không còn chỗ chứa",
          "example": "Our team has grown to eighteen people, so we’re bursting at the seams during workshops.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            44,
            45,
            46
          ]
        },
        {
          "word": "hit a snag",
          "phonetic": "/hɪt ə snæɡ/",
          "meaning": "gặp trục trặc hay trở ngại bất ngờ trong quá trình triển khai",
          "example": "We hit a snag with the outdoor test-drive lane before Saturday’s opening.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            50,
            51,
            52
          ]
        },
        {
          "word": "biodegradable",
          "phonetic": "/ˌbaɪoʊdɪˈɡreɪdəbl/",
          "meaning": "có khả năng phân hủy sinh học, thân thiện môi trường",
          "example": "I finished testing the biodegradable shipping pouches from EcoWrap Solutions.",
          "type": "adj",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            53,
            54,
            55
          ]
        },
        {
          "word": "workaround",
          "phonetic": "/ˈwɜːrkəraʊnd/",
          "meaning": "giải pháp tạm thời, cách xử lý tình thế nhanh gọn",
          "example": "I have a board briefing in ten minutes—is there a quick workaround?",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            56,
            57,
            58
          ]
        },
        {
          "word": "underwritten",
          "phonetic": "/ˌʌndərˈrɪtn/",
          "meaning": "đã được thẩm định rủi ro và ký nhận bảo hiểm",
          "example": "Your updated warehouse liability policy has been underwritten.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            71,
            72,
            73
          ]
        },
        {
          "word": "proprietary",
          "phonetic": "/prəˈpraɪəteri/",
          "meaning": "thuộc sở hữu độc quyền, bí mật công nghệ nội bộ",
          "example": "Please keep photography off inside the clean-room zone to protect our proprietary cell designs.",
          "type": "adj",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            83,
            84,
            85
          ]
        },
        {
          "word": "discrepancy",
          "phonetic": "/dɪˈskrepənsi/",
          "meaning": "sự sai lệch, chênh lệch trong số liệu hoặc hóa đơn",
          "example": "Whenever a Premier client calls about a billing discrepancy, take single-point ownership.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            92,
            93,
            94
          ]
        },
        {
          "word": "waive",
          "phonetic": "/weɪv/",
          "meaning": "miễn trừ, bỏ qua một khoản phí hoặc yêu cầu thủ tục",
          "example": "If your committee approves by Friday, we’ll waive the initial onboarding inspection fee.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            95,
            96,
            97
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-750-t2-p2-indirect",
          "title": "Part 2 mức 750–850: Câu hỏi Đuôi, Phủ định & Hồi đáp Gián tiếp",
          "pattern": "Didn’t you...? / ..., hasn’t it? → \"Actually, they moved it up...\" / \"Only if you upgrade...\"",
          "trapVi": "Tuyệt đối né bẫy đa nghĩa & gần âm cực hiểm trong Bộ 2: circuit boards/board meeting, film/documentary film, log into/wooden logs, audit/auditorium, volume/speaker volume!",
          "example": "The demo was postponed until Thursday, wasn’t it? → Actually, they moved it up to Wednesday morning."
        },
        {
          "id": "toeic-750-t2-p34-implied",
          "title": "Part 3–4: Nhận diện Thành ngữ & Câu dẫn đối lập trong Implied Meaning",
          "pattern": "\"bursting at the seams\" (chật ních) · \"so let’s not wait for that\" (bản vá tới quá trễ) · \"people naturally worry...\" (dẫn vào lời trấn an)",
          "trapVi": "Không dịch theo nghĩa đen từng từ (seams ≠ đường khâu ghế). Luôn nghe câu ngay trước và sau câu trích dẫn để bắt đúng ý định giao tiếp.",
          "example": "\"We’re bursting at the seams during client workshops.\" → Their current office space has become too crowded."
        },
        {
          "id": "toeic-750-t2-p34-graphics",
          "title": "Part 3–4 Đồ họa: Lọc đa tiêu chí 3 cột & Đối chiếu khung giờ",
          "pattern": "Audio loại 1 phương án (\"don’t need over $5,000\") + chốt 2 điều kiện (\"Same-Day Loaner\", \"< half a day\") → Ra duy nhất 1 hàng",
          "trapVi": "Đề Bộ 2 cài bẫy chuyển đổi dữ kiện: \"forty-eight hours\" = 2 days, \"quarterly\" = 4 times a year, \"4:30 P.M., twenty minutes later\" → giờ gốc là 4:10 P.M.",
          "example": "Audio: \"afternoon shutdown starting right after noon + emergency lighting only\" → Bảng: Building C (12:30–2:30 P.M.)."
        }
      ]
    },
    "toeic-ai-750-t2-rc": {
      "topicTags": [
        "Logistics, Cảng biển & Vận tải Xanh",
        "Chuyển đổi Hệ thống ERP & Hạ tầng Cloud SLA",
        "Tài chính Doanh nghiệp, Kiểm toán & Phụ cấp Công tác",
        "Tuyển dụng Chuỗi cung ứng & Đào tạo Lãnh đạo"
      ],
      "grammarTags": [
        "Đảo ngữ điều kiện (Should / Were ... to V) & Quá khứ/Tương lai hoàn thành (By the time)",
        "Giới từ vs Liên từ nâng cao (Notwithstanding / Whereas / Provided that / Once) & Mệnh đề quan hệ (whose / in which)",
        "Part 6–7: Chèn câu bằng từ quy chiếu, Câu hỏi NOT, Closest in meaning & Toán đối chiếu 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "contingent",
          "phonetic": "/kənˈtɪn.dʒənt/",
          "meaning": "phụ thuộc vào điều kiện đi kèm (contingent upon)",
          "example": "Final approval of the overseas joint venture remains contingent upon environmental clearances.",
          "type": "adj",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            102
          ]
        },
        {
          "word": "expedite",
          "phonetic": "/ˈek.spə.daɪt/",
          "meaning": "đẩy nhanh, xúc tiến tiến độ thông quan hoặc giao hàng",
          "example": "Port authorities introduced a digital pre-filing lane to expedite customs clearance.",
          "type": "verb",
          "level": "hard",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            105
          ]
        },
        {
          "word": "allocate",
          "phonetic": "/ˈæl.ə.keɪt/",
          "meaning": "phân bổ nguồn vốn, ngân sách hoặc nhân lực",
          "example": "The board voted to allocate thirty percent of surplus capital toward robotics.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            108
          ]
        },
        {
          "word": "mitigate",
          "phonetic": "/ˈmɪt.ɪ.ɡeɪt/",
          "meaning": "giảm thiểu rủi ro, hạn chế tác động bất lợi",
          "example": "Redundant backup servers will significantly mitigate the risk of prolonged interruptions.",
          "type": "verb",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            111
          ]
        },
        {
          "word": "stipulate",
          "phonetic": "/ˈstɪp.jə.leɪt/",
          "meaning": "quy định rõ ràng trong điều khoản hợp đồng",
          "example": "Sections four and five of the master lease explicitly stipulate written consent.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            114
          ]
        },
        {
          "word": "consolidate",
          "phonetic": "/kənˈsɑː.lɪ.deɪt/",
          "meaning": "hợp nhất, gộp nhiều chi nhánh/văn phòng vào một đầu mối",
          "example": "Horizon Holdings plans to consolidate its three regional billing offices into a single hub.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            117
          ]
        },
        {
          "word": "reimburse",
          "phonetic": "/ˌriː.ɪmˈbɜːrs/",
          "meaning": "hoàn trả chi phí công tác đã ứng trước cho nhân viên",
          "example": "The accounting office will reimburse consultants for international rail fares.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            120
          ]
        },
        {
          "word": "discrepancy",
          "phonetic": "/dɪˈskrep.ən.si/",
          "meaning": "sự chênh lệch, sai khác số liệu giữa hai chứng từ",
          "example": "An internal reconciliation uncovered a discrepancy between the invoice and receiving log.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            101,
            126
          ]
        },
        {
          "word": "streamline",
          "phonetic": "/ˈstriːm.laɪn/",
          "meaning": "tinh gọn, tối ưu hóa quy trình vận hành",
          "example": "Automated bar-code scanning helps streamline outbound container processing.",
          "type": "verb",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            129
          ]
        },
        {
          "word": "notwithstanding",
          "phonetic": "/ˌnɑːt.wɪθˈstæn.dɪŋ/",
          "meaning": "bất chấp, mặc dù (giới từ nhượng bộ trang trọng)",
          "example": "Notwithstanding sharp fuel fluctuations, Meridian Maritime maintained fixed rates.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            110
          ]
        },
        {
          "word": "oversight",
          "phonetic": "/ˈoʊ.vər.saɪt/",
          "meaning": "sự sơ suất vô ý trong vận hành hoặc giao hàng",
          "example": "I sincerely apologize for the oversight at our regional dispatch warehouse.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            135
          ]
        },
        {
          "word": "retain",
          "phonetic": "/rɪˈteɪn/",
          "meaning": "giữ lại, lưu giữ chứng từ/hóa đơn để đối chiếu",
          "example": "Employees traveling abroad must retain original itemized receipts for six months.",
          "type": "verb",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            165
          ]
        },
        {
          "word": "demurrage",
          "phonetic": "/dɪˈmʌr.ɪdʒ/",
          "meaning": "phí lưu container quá hạn miễn phí tại bãi cảng biển",
          "example": "Review the Hai Phong Terminal container demurrage tariff carefully.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            196
          ]
        },
        {
          "word": "surcharge",
          "phonetic": "/ˈsɜːr.tʃɑːrdʒ/",
          "meaning": "khoản phụ phí thu thêm do tắc nghẽn hoặc nhiên liệu",
          "example": "Our Port Congestion Surcharge will adjust from $180 to $225 per container.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            110,
            147,
            153,
            154
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-750-t2-p5-inversion-tenses",
          "title": "Part 5 · Đảo ngữ Điều kiện & Cặp thì By the time",
          "pattern": "Should + S + V-bare | Were + S + to V | By the time + V-s/es -> will have V3 | By the time + V-ed -> had V3",
          "trapVi": "Kiểm tra dạng động từ sau chủ ngữ để chốt đảo ngữ trong 2 giây: V-bare chọn Should (Q101), to V chọn Were (Q116); đồng thời nhìn thì động từ sau By the time để phân biệt will have V3 (Q107) với had V3 (Q125).",
          "example": "Should any discrepancies emerge, supervisors must notify the auditor immediately."
        },
        {
          "id": "toeic-750-t2-p67-cohesion-insertion",
          "title": "Part 6 & Part 7 · Giải câu Chèn câu bằng Từ quy chiếu (Cohesion)",
          "pattern": "Câu trước giới thiệu đối tượng cụ thể -> Câu sau dùng \"that deadline / this specialized talent / Those charging stations / those replicas\"",
          "trapVi": "Ở mức 750–850, cả 3 phương án nhiễu của câu chèn đều nói đúng chủ đề bài đọc — đừng chọn cảm tính mà hãy ghép đúng cặp danh từ chỉ định (ví dụ: 12 fast-charging bays -> Those overnight charging stations ở Q171).",
          "example": "two extra read-replica servers -> Once those replicas finished syncing, load time dropped to 0.6s."
        },
        {
          "id": "toeic-750-t2-p7-crossdoc-math",
          "title": "Part 7 Đôi & Ba · Toán đối chiếu 2 bước & Bẫy Miễn trừ",
          "pattern": "Bước 1: Lọc hạng mục ĐƯỢC/KHÔNG ĐƯỢC áp ưu đãi hoặc miễn trừ -> Bước 2: Nhân đơn giá × số lượng/số ngày thực tính",
          "trapVi": "Soi kỹ 3 bẫy kinh điển của Bộ 2: giảm 10% chỉ cho phiên dịch chứ không cho dịch viết/tai nghe (Q182–183); bảo trì báo trước >72h bị loại khỏi SLA (Q187–188); và ngày miễn phí thứ 4 (Nov 5) không tính cước lưu bãi (Q198–199).",
          "example": "2 containers × 2 chargeable days (Nov 6–7) × $70/day (40-ft Standard) = $280."
        }
      ]
    },
    "toeic-ai-450-t2-lc": {
      "topicTags": [
        "Đời Sống Công Sở & Lịch Hẹn Hằng Ngày",
        "Mua Sắm, Giao Hàng & Bưu Điện",
        "Khách Sạn, Du Lịch Cuối Tuần & Nhà Hàng",
        "Phòng Gym, Sức Khỏe & Sửa Chữa Gia Dụng"
      ],
      "grammarTags": [
        "Part 1: Phân biệt tranh tả người (is/are + V-ing) và tranh không người (have been + V3)",
        "Part 2: Quy luật hỏi-đáp trực tiếp Who/Where/When/How much kết hợp gián tiếp nhẹ (Ask..., Actually...)",
        "Part 3–4: Paraphrase cơ bản (for free = at no extra cost), Ngụ ý đời thường & Dóng bảng 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "cutting board",
          "phonetic": "/ˈkʌtɪŋ bɔːrd/",
          "meaning": "cái thớt gỗ dùng để thái nguyên liệu trong bếp",
          "example": "A cutting board and a frying pan have been placed on a wooden table.",
          "type": "noun",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            2
          ]
        },
        {
          "word": "plastic container",
          "phonetic": "/ˈplæstɪk kənˈteɪnər/",
          "meaning": "hộp nhựa đựng đồ ăn mang đi",
          "example": "A worker is serving noodles into a plastic container.",
          "type": "noun",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            4
          ]
        },
        {
          "word": "front desk",
          "phonetic": "/frʌnt desk/",
          "meaning": "quầy lễ tân (khách sạn, phòng khám, văn phòng)",
          "example": "Who is managing the front desk this morning?",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            7,
            68,
            69,
            70,
            92,
            93,
            94
          ]
        },
        {
          "word": "receipt",
          "phonetic": "/rɪˈsiːt/",
          "meaning": "hóa đơn, biên lai mua hàng",
          "example": "I can't find the receipt for this winter coat.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            26,
            69
          ]
        },
        {
          "word": "customs form",
          "phonetic": "/ˈkʌstəmz fɔːrm/",
          "meaning": "tờ khai hải quan khi gửi bưu kiện quốc tế",
          "example": "Please fill out this short customs form with your name, her address, and what is inside the box.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            32,
            33,
            34
          ]
        },
        {
          "word": "technician",
          "phonetic": "/tekˈnɪʃn/",
          "meaning": "kỹ thuật viên, thợ sửa chữa thiết bị",
          "example": "A technician can visit your home tomorrow at nine A.M. or two P.M.",
          "type": "noun",
          "level": "easy",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            35,
            36,
            37
          ]
        },
        {
          "word": "complimentary",
          "phonetic": "/ˌkɒmplɪˈmentri/",
          "meaning": "miễn phí, tặng kèm cho khách lưu trú",
          "example": "Complimentary breakfast is served in the lobby dining area from six-thirty to nine-thirty A.M.",
          "type": "adj",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            47,
            48,
            49
          ]
        },
        {
          "word": "return label",
          "phonetic": "/rɪˈtɜːrn ˈleɪbl/",
          "meaning": "nhãn gửi trả hàng dán lên kiện bưu phẩm",
          "example": "I'll e-mail you a free return label so you can drop the wrong pair off at any post office.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            50,
            51,
            52
          ]
        },
        {
          "word": "upgrade",
          "phonetic": "/ˈʌpɡreɪd/",
          "meaning": "nâng cấp lên hạng dịch vụ hoặc dòng xe cao hơn",
          "example": "However, I can upgrade you to a larger SUV at no extra cost.",
          "type": "verb",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            59,
            60,
            61
          ]
        },
        {
          "word": "eye exam",
          "phonetic": "/aɪ ɪɡˈzæm/",
          "meaning": "buổi khám mắt, đo thị lực tại phòng khám",
          "example": "My eyes feel tired when I read, so I'd like to schedule an eye exam for new glasses.",
          "type": "noun",
          "level": "easy",
          "topicTag": "health_service",
          "appearsInQuestions": [
            62,
            63,
            64
          ]
        },
        {
          "word": "noon rush",
          "phonetic": "/nuːn rʌʃ/",
          "meaning": "giờ cao điểm đông khách vào buổi trưa",
          "example": "Let's leave the office early at eleven forty-five so we can get a table before the noon rush.",
          "type": "noun",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            65,
            66,
            67
          ]
        },
        {
          "word": "from scratch",
          "phonetic": "/frəm skrætʃ/",
          "meaning": "tự làm hoàn toàn từ nguyên liệu thô ban đầu",
          "example": "Tonight we are going to make fresh homemade pasta and a simple tomato sauce from scratch.",
          "type": "phrase",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            80,
            81,
            82
          ]
        },
        {
          "word": "platform",
          "phonetic": "/ˈplætfɔːrm/",
          "meaning": "sân ga nơi hành khách đứng chờ tàu hỏa",
          "example": "Passengers going to Lakeside should now wait at Platform Four instead of Platform Two.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            83,
            84,
            85
          ]
        },
        {
          "word": "shuttle bus",
          "phonetic": "/ˈʃʌtl bʌs/",
          "meaning": "xe buýt trung chuyển đưa đón khách sạn/sân bay",
          "example": "This is a quick update about our morning airport shuttle buses.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            30,
            83,
            84,
            85
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-450-t2-p1-state",
          "title": "Part 1 nền tảng: Bẫy tranh tả đồ vật không có người (0 người)",
          "pattern": "have been placed / is resting on / are displayed outdoors ≠ A chef is chopping / are being washed",
          "trapVi": "Khi nhìn thấy bức ảnh hoàn toàn không có bóng người (Q2, Q3, Q6), loại ngay mọi đáp án có chủ ngữ chỉ người (A chef, A woman, Some shoppers) và thì bị động tiếp diễn (are being washed).",
          "example": "Q2: A cutting board and a frying pan have been placed on a wooden table."
        },
        {
          "id": "toeic-450-t2-p2-direct-indirect",
          "title": "Part 2 mức 450–550: 16 câu Trực tiếp + 9 câu Gián tiếp nhẹ",
          "pattern": "Who → tên người | Where → giới từ nơi chốn | Didn't you...? → \"Actually, ...\" | Where...? → \"Ask Hannah...\"",
          "trapVi": "Cẩn thận bẫy lặp lại từ vựng (letter/stamps, printer, table, yoga, ten minutes/ten dollars) và tuyệt đối loại Yes/No cho câu hỏi Wh- hoặc câu hỏi lựa chọn (or)!",
          "example": "Didn't you book a table at the Italian restaurant? → Actually, Tom said he would call them."
        },
        {
          "id": "toeic-450-t2-p34-graphics",
          "title": "Part 3–4 Đồ họa & Đổi từ: Bắt đúng mốc đối chiếu",
          "pattern": "Audio nêu đặc điểm (fish / next to swimming pool / 7:30 A.M. + International / audio guide) → Dóng bảng ra đáp án",
          "trapVi": "Tránh chọn vội từ nghe trước (instead of Platform Two, main dining room is full) và nhớ 3 cặp đổi từ vàng: for free = at no extra cost, fill out = complete, ran out of = rented out.",
          "example": "Audio: \"seven-thirty A.M. bus to the international terminal\" → Bảng: Bus 12."
        }
      ]
    },
    "toeic-ai-450-t2-rc": {
      "topicTags": [
        "Đời sống Công sở, Bưu điện & Giao nhận Hàng hóa",
        "Khách sạn, Du lịch Cuối tuần & Đặt bàn Nhà hàng",
        "Phòng Gym, Lớp học Bơi & Nấu ăn Cuối tuần",
        "Dịch vụ Giặt là, Sửa chữa Gia dụng & Hội chợ Sách"
      ],
      "grammarTags": [
        "Part 5 · 12 câu Từ loại (Danh – Động – Tính – Trạng) & 10 câu Ngữ pháp nền tảng (Thì, Giới từ, Đại từ, Liên từ)",
        "Part 6 · Chèn câu bằng trình tự hành động, từ nối However và cụm quy chiếu (This offer)",
        "Part 7 · Đọc bảng giá, điều kiện miễn phí, câu hỏi NOT, Closest in meaning & Chèn câu [1]–[4]"
      ],
      "vocabHighlights": [
        {
          "word": "schedule",
          "phonetic": "/ˈskedʒ.uːl/",
          "meaning": "lịch trình, thời gian biểu; lên lịch hẹn",
          "example": "Could you check the training schedule to see what time the workshop begins?",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            103,
            162,
            163,
            164,
            172,
            173
          ]
        },
        {
          "word": "discount",
          "phonetic": "/ˈdɪs.kaʊnt/",
          "meaning": "mức giảm giá, chiết khấu khi mua hàng",
          "example": "Members of the book club receive a 15 percent discount on all hardcover novels.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            107,
            139,
            140,
            141,
            142,
            149
          ]
        },
        {
          "word": "repair",
          "phonetic": "/rɪˈper/",
          "meaning": "sửa chữa đồ gia dụng hoặc thiết bị hỏng",
          "example": "We called a local plumber to repair the leaking sink in the office kitchen.",
          "type": "verb",
          "level": "easy",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            112,
            168,
            169,
            170,
            171
          ]
        },
        {
          "word": "available",
          "phonetic": "/əˈveɪ.lə.bəl/",
          "meaning": "còn trống, có sẵn để đặt hoặc sử dụng",
          "example": "Only two window seats are still available for tonight's dinner cruise.",
          "type": "adj",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            115,
            157,
            168,
            169,
            170,
            171
          ]
        },
        {
          "word": "refund",
          "phonetic": "/ˈriː.fʌnd/",
          "meaning": "khoản tiền hoàn lại khi trả hàng lỗi",
          "example": "Shoppers may ask for a full refund if a damaged item is returned within seven days.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            118
          ]
        },
        {
          "word": "deliver",
          "phonetic": "/dɪˈlɪv.ər/",
          "meaning": "giao hàng, chuyển phát bưu kiện đến địa chỉ",
          "example": "The post office will deliver the parcel to your home address by Thursday.",
          "type": "verb",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            119,
            178,
            191,
            192,
            193,
            194
          ]
        },
        {
          "word": "confirm",
          "phonetic": "/kənˈfɜːrm/",
          "meaning": "xác nhận lịch hẹn, chỗ ngồi hoặc đơn đặt hàng",
          "example": "Please reply to this e-mail by Friday to confirm your seat at the company lunch.",
          "type": "verb",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            126,
            127,
            147,
            148,
            153,
            154
          ]
        },
        {
          "word": "reservation",
          "phonetic": "/ˌrez.ərˈveɪ.ʃən/",
          "meaning": "sự đặt phòng khách sạn hoặc đặt bàn nhà hàng trước",
          "example": "Thank you for making a reservation at Suncrest Inn from May 14 to May 16.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            131,
            153,
            154,
            155
          ]
        },
        {
          "word": "convenient",
          "phonetic": "/kənˈviː.ni.ənt/",
          "meaning": "tiện lợi, dễ sử dụng",
          "example": "Our new online booking form is very convenient for first-time visitors.",
          "type": "adj",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            114
          ]
        },
        {
          "word": "reliable",
          "phonetic": "/rɪˈlaɪ.ə.bəl/",
          "meaning": "đáng tin cậy, đúng giờ và ổn định",
          "example": "BrightLine Express is looking for a reliable driver for its morning route.",
          "type": "adj",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            121,
            172,
            173,
            174,
            175
          ]
        },
        {
          "word": "package",
          "phonetic": "/ˈpæk.ɪdʒ/",
          "meaning": "gói hàng, bưu kiện hoặc gói suất ăn trọn gói",
          "example": "The postal clerk weighed the package before printing the shipping label.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            122,
            130,
            172,
            173,
            174,
            175
          ]
        },
        {
          "word": "equipment",
          "phonetic": "/ɪˈkwɪp.mənt/",
          "meaning": "trang thiết bị, máy móc tập luyện hoặc làm việc",
          "example": "PeakFit Gym features modern treadmills, free weights, and stretching equipment.",
          "type": "noun",
          "level": "easy",
          "topicTag": "health_service",
          "appearsInQuestions": [
            156,
            157,
            158
          ]
        },
        {
          "word": "register",
          "phonetic": "/ˈredʒ.ɪ.stər/",
          "meaning": "đăng ký tham gia lớp học hoặc sự kiện",
          "example": "Space is limited, so please register on our website by Thursday evening.",
          "type": "verb",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            146,
            181,
            182,
            183,
            184,
            185
          ]
        },
        {
          "word": "invoice",
          "phonetic": "/ˈɪn.vɔɪs/",
          "meaning": "hóa đơn thanh toán ghi chi tiết khoản tiền phải trả",
          "example": "Please bring your printed invoice to Gate C for free vendor parking.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            107,
            186,
            187,
            188,
            189,
            190
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-450-t2-p5-wordform-prep",
          "title": "Part 5 · Nhận diện vị trí Từ loại & Giới từ thời gian",
          "pattern": "a/the + Adj + N | V + O + Adv (-ly) | be + (very) + Adj | at + giờ | for + khoảng thời gian",
          "trapVi": "Đừng dịch hết cả câu khi gặp câu Từ loại — hãy nhìn 2 từ sát trước và sau chỗ trống (ví dụ: sau \"look very\" luôn là tính từ attractive ở Q129; sau \"will\" luôn là động từ nguyên mẫu deliver ở Q119).",
          "example": "The new window display makes the flower shop look very attractive to passing shoppers."
        },
        {
          "id": "toeic-450-t2-p6-insertion",
          "title": "Part 6 · Mẹo chốt 4 câu Chèn câu (Q134, Q137, Q141, Q146)",
          "pattern": "Từ nối tương phản (However) | Cụm quy chiếu (a 10% code -> This offer) | Lời kêu gọi cuối quảng cáo",
          "trapVi": "Luôn đọc 1 câu TRƯỚC và 1 câu SAU ô trống: thấy \"However\" ở sau Q137 là biết câu cần chèn phải nêu giờ đóng cửa Chủ nhật; thấy \"a 10 percent discount code\" trước Q141 thì khớp ngay với \"This offer\".",
          "example": "Please note that the building will be closed on Sundays. However, the outdoor book drop box will stay open 24 hours a day."
        },
        {
          "id": "toeic-450-t2-p7-tables-free-rules",
          "title": "Part 7 · Soi Bảng giá, Điều kiện Miễn phí & Phép tính 2 bước",
          "pattern": "Bước 1: Cộng đúng số lượng mới nhất -> Bước 2: Kiểm tra ngưỡng miễn phí (Free >= $40 / trước 3 ngày / trước 24h)",
          "trapVi": "Đọc kỹ các điều kiện miễn phí để né bẫy cộng thừa: đơn giặt là của cô Sato đạt $44 (>= $40) nên phí giao $6 được miễn (Q179); đơn mì chay tăng từ 8 lên 10 suất nên tổng tiền mới là 10 × $13 = $130 (Q194).",
          "example": "3 dress shirts ($12) + 1 business suit ($18) + 1 bed sheet set ($14) = $44 (Free delivery!)."
        }
      ]
    },
    "toeic-ai-850-t2-lc": {
      "topicTags": [
        "Dược Phẩm & Thử Nghiệm Lâm Sàng",
        "Luật Hợp Đồng & Sở Hữu Trí Tuệ",
        "Chuỗi Cung Ứng Lạnh & Ngân Hàng Đầu Tư M&A",
        "Kiến Trúc Bền Vững & Xuất Bản Học Thuật"
      ],
      "grammarTags": [
        "Part 1: Phân biệt bị động trạng thái 0 người (have been V3) vs. bị động tiếp diễn (being V3) và đếm chuẩn số lượng người",
        "Part 2: 76% hồi đáp gián tiếp C1 (contingent on, not looped into, counter-questions), 4 Tag Q, 4 Negative Q, 4 Statements",
        "Part 3–4: 7 câu Ngụ ý thành ngữ C1, 3 hội thoại 3 người đa giọng US/UK/AU/CA & 5 bảng biểu/sơ đồ lọc đa điều kiện"
      ],
      "vocabHighlights": [
        {
          "word": "contingent on",
          "phonetic": "/kənˈtɪndʒənt ɒn/",
          "meaning": "tùy thuộc vào, có hiệu lực với điều kiện bắt buộc",
          "example": "Only contingent on an updated structural load report.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            11
          ]
        },
        {
          "word": "underwriting",
          "phonetic": "/ˈʌndərraɪtɪŋ/",
          "meaning": "nghiệp vụ bảo lãnh phát hành chứng khoán hoặc thẩm định rủi ro",
          "example": "Hasn't the syndicate finalized the underwriting fee for the green-bond launch?",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            15
          ]
        },
        {
          "word": "reallocate",
          "phonetic": "/ˌriːˈæləkeɪt/",
          "meaning": "phân bổ lại ngân sách hoặc nguồn lực giữa các hạng mục",
          "example": "Can we reallocate unused lab funds to expedite the clinical sample assays?",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            20
          ]
        },
        {
          "word": "divest",
          "phonetic": "/daɪˈvest/",
          "meaning": "thoái vốn, bán bớt mảng kinh doanh không cốt lõi",
          "example": "Wouldn't it be wiser to divest the non-core diagnostics unit before the audit?",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            27
          ]
        },
        {
          "word": "due diligence",
          "phonetic": "/ˌduː ˈdɪlɪdʒəns/",
          "meaning": "quy trình thẩm định chuyên sâu pháp lý và tài chính trước giao dịch",
          "example": "The sovereign wealth fund just asked for a forty-eight-hour extension on due diligence.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            31,
            92,
            93,
            94
          ]
        },
        {
          "word": "vetting",
          "phonetic": "/ˈvetɪŋ/",
          "meaning": "quá trình thẩm định, kiểm tra tiêu chuẩn khắt khe",
          "example": "Adding a brand-new site takes four months of ethics-board vetting.",
          "type": "noun",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            32,
            33,
            34
          ]
        },
        {
          "word": "litigation",
          "phonetic": "/ˌlɪtɪˈɡeɪʃn/",
          "meaning": "quá trình kiện tụng tranh chấp tại tòa án",
          "example": "Let's not cross our fingers on patent litigation.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            35,
            36,
            37
          ]
        },
        {
          "word": "covenant",
          "phonetic": "/ˈkʌvənənt/",
          "meaning": "điều khoản ràng buộc pháp lý trong hợp đồng vay vốn hoặc M&A",
          "example": "I noticed a change-of-control covenant on their eighty-million-euro syndicated loan.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            38,
            39,
            40
          ]
        },
        {
          "word": "potency",
          "phonetic": "/ˈpoʊtnsi/",
          "meaning": "hoạt lực, hiệu quả sinh học của dược phẩm hoặc vắc-xin",
          "example": "We have to know whether forty minutes at nine degrees compromises potency.",
          "type": "noun",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            41,
            42,
            43
          ]
        },
        {
          "word": "honorarium",
          "phonetic": "/ˌɒnəˈreriəm/",
          "meaning": "khoản thù lao danh dự trả cho diễn giả hoặc chuyên gia phản biện",
          "example": "Let's pull rapid-turnaround referees from our associate editorial board and offer them a modest honorarium.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            47,
            48,
            49
          ]
        },
        {
          "word": "scrutinize",
          "phonetic": "/ˈskruːtənaɪz/",
          "meaning": "soi xét, kiểm tra từng chi tiết báo cáo tài chính rất kỹ lưỡng",
          "example": "Pension funds scrutinize use-of-proceeds tables line by line.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            53,
            54,
            55
          ]
        },
        {
          "word": "indemnification",
          "phonetic": "/ɪnˌdemnɪfɪˈkeɪʃn/",
          "meaning": "nghĩa vụ bồi thường tổn thất pháp lý trong hợp đồng thương mại",
          "example": "Their general counsel pushed back hard on our recall indemnification clause last week.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            56,
            57,
            58
          ]
        },
        {
          "word": "jeopardize",
          "phonetic": "/ˈdʒepərdaɪz/",
          "meaning": "gây nguy hại, đe dọa đến hiệu lực pháp lý hoặc tiến độ",
          "example": "Otherwise, your public lecture could jeopardize novelty in several key markets.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            71,
            72,
            73
          ]
        },
        {
          "word": "boilerplate",
          "phonetic": "/ˈbɔɪlərpleɪt/",
          "meaning": "văn bản hoặc điều khoản hợp đồng soạn sẵn theo khuôn mẫu đại trà",
          "example": "Furthermore, never accept a vendor's standard boilerplate contract.",
          "type": "adj",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            92,
            93,
            94
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-850-t2-p2-indirect",
          "title": "Part 2 mức 850–990: Bẫy Đồng âm Học thuật/Pháp lý & Hồi đáp Gián tiếp C1",
          "pattern": "Tag Q / Negative Q / Statement -> \"Only contingent on...\" · \"Didn't [Name] circulate...?\" · \"Even if we wanted to...\"",
          "trapVi": "Cảnh giác tuyệt đối các cặp đồng âm và đa nghĩa hiểm trong Bộ 2: counsel/council, cite/site, divest/vests, backlog/logged into, redlined/red line, abstract (tóm tắt vs. trừu tượng), stock (cổ phiếu vs. hàng kho)!",
          "example": "Our patent counsel thinks the competitor's filing infringes on our cooling-valve claim. -> Then we'd better request an injunction before their product ships."
        },
        {
          "id": "toeic-850-t2-p34-idioms",
          "title": "Part 3–4: Giải mã Thành ngữ Ngụ ý C1 (7 câu Implied Meaning)",
          "pattern": "\"not cross our fingers\" (không đánh cược may rủi) · \"wouldn't hold my breath\" (khó kịp) · \"underwriters would have a field day\" (cấm tuyệt đối vì bảo hiểm)",
          "trapVi": "Tuyệt đối không dịch nghĩa đen từng từ (field day ≠ thích thú tham quan, hold my breath ≠ phòng thiếu khí). Luôn gắn câu trích dẫn với giải pháp ngay sau đó.",
          "example": "\"Let's just say our safety underwriters would have a field day with that.\" -> Entering the calibration bay is strictly forbidden for insurance and safety reasons."
        },
        {
          "id": "toeic-850-t2-p34-graphics",
          "title": "Part 3–4 Đồ họa: Lọc Loại trừ 3 Tiêu chí & Kiểm chứng Đơn vị số",
          "pattern": "Audio chỉ đọc thuộc tính cột B/C (\"August 5 + Singapore oversight\", \"no automatic failover + before 7:15 A.M.\") mà không đọc tên cột A -> Tra bảng ra duy nhất 1 hàng",
          "trapVi": "Soi kỹ bẫy đơn vị và mốc đầu tiên: 60,000 kWh bị đánh tráo thành $60,000 tax refund (Q96); Q3 (214,000) và Q4 (196,000) đều dưới 220,000 nhưng Q3 mới là quý ĐẦU TIÊN sau cuối tháng 6 (Q95)!",
          "example": "Audio: \"-20°C + cannot wait 2 weeks by sea + -70°C is overkill\" -> Bảng: CryoExpress Priority (-25°C to -15°C · 48 Hours)."
        }
      ]
    },
    "toeic-ai-850-t2-rc": {
      "topicTags": [
        "Dược phẩm, Thử nghiệm Lâm sàng & Chuỗi Cung ứng Lạnh",
        "Luật Hợp đồng, Sở hữu Trí tuệ & Tuân thủ Đa quốc gia",
        "Ngân hàng Đầu tư, Định giá M&A & Tài trợ Nghiên cứu",
        "Kiến trúc Bền vững Mass-Timber & Hội nghị Xuất bản Học thuật"
      ],
      "grammarTags": [
        "Đảo ngữ Điều kiện loại 2–3 (Had ... been / Were ... to) & Thức giả định (stipulate that S + V0 / lest S + V0)",
        "Mệnh đề quan hệ trang trọng (whereby / by whom / in light of which) & Liên từ C1 (Albeit / Inasmuch as / Notwithstanding)",
        "Part 6–7: Chèn câu bằng quy chiếu 2 chiều, Lọc điều kiện AND 3 tiêu chí, Hàm ý & Toán đối chiếu 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "stringent",
          "phonetic": "/ˈstrɪn.dʒənt/",
          "meaning": "nghiêm ngặt, khắt khe (tiêu chuẩn thẩm định, quy định dược phẩm)",
          "example": "Every cryo-container undergoes stringent thermal validation to meet European pharmacopoeia rules.",
          "type": "adj",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            102
          ]
        },
        {
          "word": "corroborate",
          "phonetic": "/kəˈrɑː.bə.reɪt/",
          "meaning": "chứng thực, củng cố nhận định bằng bằng chứng độc lập",
          "example": "Independent toxicology assays from three Geneva laboratories corroborate the lead researcher’s claim.",
          "type": "verb",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            105
          ]
        },
        {
          "word": "indemnify",
          "phonetic": "/ɪnˈdem.nə.faɪ/",
          "meaning": "bồi hoàn và bảo vệ đối tác khỏi khiếu kiện tổn thất bên thứ ba",
          "example": "The licensor agrees to indemnify the pharmaceutical distributor against third-party patent claims.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            108
          ]
        },
        {
          "word": "prohibitive",
          "phonetic": "/prəˈhɪb.ə.tɪv/",
          "meaning": "đắt đỏ đến mức ngăn cản không thể chi trả hoặc đầu tư",
          "example": "Because custom cryogenic storage vaults carry prohibitive construction costs, startups lease shared hubs.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            111
          ]
        },
        {
          "word": "circumvent",
          "phonetic": "/ˌsɜːr.kəmˈvent/",
          "meaning": "lách luật, né tránh quy định kiểm soát một cách khéo léo",
          "example": "Compliance officers installed screening filters to prevent brokers from attempting to circumvent export controls.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            113
          ]
        },
        {
          "word": "unequivocally",
          "phonetic": "/ˌʌn.ɪˈkwɪv.ə.kəl.i/",
          "meaning": "một cách dứt khoát, rành mạch không úp mở",
          "example": "The chief legal counsel unequivocally denied rumors that the lawsuit would delay the launch.",
          "type": "adv",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            116
          ]
        },
        {
          "word": "bolster",
          "phonetic": "/ˈboʊl.stər/",
          "meaning": "củng cố, gia tăng sức chống chịu hoặc vị thế chiến lược",
          "example": "Acquiring a specialty packaging subsidiary in Basel will bolster cold-chain resilience across Europe.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            119
          ]
        },
        {
          "word": "precedent",
          "phonetic": "/ˈpres.ɪ.dənt/",
          "meaning": "tiền lệ, án lệ pháp lý làm chuẩn cho các vụ việc về sau",
          "example": "Enforcing broad software exclusivity could set a troubling precedent for open-source repositories.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            122
          ]
        },
        {
          "word": "untenable",
          "phonetic": "/ʌnˈten.ə.bəl/",
          "meaning": "không thể duy trì hay trụ vững được nữa (về tài chính/pháp lý)",
          "example": "Maintaining fixed-price freight commitments became financially untenable once insurance premiums tripled.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            124
          ]
        },
        {
          "word": "disseminate",
          "phonetic": "/dɪˈsem.ə.neɪt/",
          "meaning": "phổ biến, công bố rộng rãi dữ liệu hoặc kết quả nghiên cứu",
          "example": "Participating institutes must disseminate peer-reviewed clinical outcomes within six months.",
          "type": "verb",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            126
          ]
        },
        {
          "word": "commensurate",
          "phonetic": "/kəˈmen.ʃər.ət/",
          "meaning": "tương xứng, tỷ lệ thuận với giá trị hoặc rủi ro (commensurate with)",
          "example": "Underwriters require backup generator capacity commensurate with the total value of stored reagents.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            128
          ]
        },
        {
          "word": "ramifications",
          "phonetic": "/ˌræm.ə.fəˈkeɪ.ʃənz/",
          "meaning": "những hệ lụy, tác động phức tạp kéo theo về sau",
          "example": "Merging two competing publishers could carry serious antitrust ramifications for library budgets.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            130
          ]
        },
        {
          "word": "quarantine",
          "phonetic": "/ˈkwɔːr.ən.tiːn/",
          "meaning": "cách ly, niêm phong lô hàng lỗi chờ thu hồi kiểm định",
          "example": "Distributors must quarantine affected inventory immediately and file a Return Merchandise Authorization.",
          "type": "verb",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            191,
            192,
            193,
            194,
            195
          ]
        },
        {
          "word": "escrow",
          "phonetic": "/ˈes.kroʊ/",
          "meaning": "tài khoản ký quỹ trung gian bảo đảm điều kiện giải ngân",
          "example": "Procurement proposes placing that balance into a dedicated contingency escrow account.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            104,
            196,
            197,
            198,
            199,
            200
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-850-t2-p5-inversion-subjunctive",
          "title": "Part 5 · Đảo ngữ C1, Thức giả định & Liên từ rút gọn",
          "pattern": "Had + S + been V3 | Were + S + to V | stipulate that S + V0 | lest + S + V0 | albeit + Prep Phrase",
          "trapVi": "Không bị nhiễu bởi thuật ngữ y sinh hay tài chính dài dòng: thấy \"been amended + would not have\" chốt Had (Q101), thấy \"to withdraw + would\" chốt Were (Q112), thấy động từ nguyên mẫu \"be / influence\" sau chủ ngữ số ít chốt ngay thức giả định (Q110, Q115) và nhớ \"albeit\" chỉ đi trước cụm rút gọn (Q107).",
          "example": "Editorial boards redact author identities during double-blind review lest institutional prestige unduly influence peer evaluations."
        },
        {
          "id": "toeic-850-t2-p67-cohesion-implied",
          "title": "Part 6 & Part 7 · Quy chiếu 2 chiều & Thành ngữ Hàm ý",
          "pattern": "Tiền ngữ bị khuyết (\"Those dual-signature thresholds\", \"That regulatory breakthrough\") | Đọc câu liền sau lời thoại Implied Meaning",
          "trapVi": "Ở mức 850–990, câu chèn luôn có cụm quy chiếu khóa chặt hai đầu (Q133, Q138, Q145, Q171). Riêng câu hỏi hàm ý thành ngữ như \"grandfathered into the printed proceedings\" (Q174), tuyệt đối tránh dịch nghĩa đen mà phải bám câu giải thích liền kề (\"Instead, those abstracts will appear exclusively in the mobile app\").",
          "example": "That regulatory breakthrough has already prompted six Nordic property funds to earmark over 900 million euros."
        },
        {
          "id": "toeic-850-t2-p7-crossdoc-logic",
          "title": "Part 7 Đôi & Ba · Toán 2 bước & Lọc 3–4 Tiêu chí Đồng thời",
          "pattern": "Bước 1: Xác định đúng mẫu số gốc / loại trừ hạng mục không áp ưu đãi -> Bước 2: Nhân đơn giá × số lượng chuẩn xác",
          "trapVi": "Soi kỹ 4 bẫy điểm 900+ của Bộ 2: trần 30% tính trên tổng xin tài trợ $360,000 chứ không phải $400,000 (Q178); lỗi hồ sơ chủ hàng chỉ miễn 12 giờ kho lạnh chứ không phải 24 giờ (Q183); giảm giá nhóm 10% loại trừ vé tour địa nhiệt EUR 110 (Q187, Q189); và lọc đủ 3 điều kiện AND thu hồi cảm biến (Q192, Q194).",
          "example": "4 NAC 3-Day (EUR 2,880) + 1 NAC Single-Day (EUR 300) = EUR 3,180 × 0.9 = EUR 2,862 + 3 Site Tours (EUR 330) = EUR 3,192."
        }
      ]
    },
    "toeic-ai-600-t3-lc": {
      "topicTags": [
        "Vận Tải Đường Sắt & Đô Thị",
        "Thiết Kế Nội Thất & Cải Tạo Văn Phòng",
        "Thương Mại Điện Tử & Chăm Sóc Khách Hàng",
        "Hội Thảo Doanh Nghiệp & Đào Tạo Nhân Sự"
      ],
      "grammarTags": [
        "Part 1: Phân biệt tranh 0 người (is resting / is stopped / are arranged) vs. bẫy có người & being V3",
        "Part 2: 12/25 Hồi đáp gián tiếp (48%) + 3 Tag Questions + 3 Negative Questions + bẫy từ đa nghĩa/gần âm",
        "Part 3–4: 2 Hội thoại 3 người, 5 câu Ngụ ý (Implied Meaning) & 5 Bảng biểu/Sơ đồ đối chiếu 2–3 cột"
      ],
      "vocabHighlights": [
        {
          "word": "commuter",
          "phonetic": "/kəˈmjuːtər/",
          "meaning": "người đi làm hằng ngày bằng tàu hoặc phương tiện công cộng",
          "example": "How much does the annual commuter rail pass cost this year?",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            17,
            27,
            41,
            42,
            43,
            62,
            63,
            64,
            80,
            81,
            82,
            83,
            84,
            85,
            89,
            90,
            91
          ]
        },
        {
          "word": "timetable",
          "phonetic": "/ˈtaɪmteɪbl/",
          "meaning": "bảng giờ tàu/xe chạy, lịch trình khởi hành",
          "example": "Let me check the timetable on my phone.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            8,
            64
          ]
        },
        {
          "word": "renovation",
          "phonetic": "/ˌrenəˈveɪʃn/",
          "meaning": "việc cải tạo, tu sửa không gian văn phòng/công trình",
          "example": "What color carpeting did the renovation committee pick for the lobby?",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            13,
            15,
            36,
            37,
            77,
            78,
            79
          ]
        },
        {
          "word": "quote",
          "phonetic": "/kwoʊt/",
          "meaning": "bảng báo giá thi công hoặc dịch vụ",
          "example": "Did you have a chance to review the remodeling quote from Oakridge Builders?",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            35,
            36,
            37
          ]
        },
        {
          "word": "reception",
          "phonetic": "/rɪˈsepʃn/",
          "meaning": "tín hiệu thu sóng âm thanh/điện thoại (nghĩa khác: quầy lễ tân)",
          "example": "The signal reception kept cutting out near the back of the room.",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            38,
            39,
            40
          ]
        },
        {
          "word": "onboarding",
          "phonetic": "/ˈɒnbɔːrdɪŋ/",
          "meaning": "quy trình định hướng hội nhập dành cho nhân viên mới",
          "example": "When will the new employee onboarding portal go live?",
          "type": "noun",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            19,
            92,
            93,
            94
          ]
        },
        {
          "word": "restock",
          "phonetic": "/ˌriːˈstɒk/",
          "meaning": "nhập hàng bổ sung vào kho dự trữ",
          "example": "Sam already placed a restock order this morning.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            25,
            53,
            54,
            55
          ]
        },
        {
          "word": "reservation",
          "phonetic": "/ˌrezərˈveɪʃn/",
          "meaning": "việc đặt vé tàu, đặt phòng hội nghị trước",
          "example": "I’ll have to switch my reservation to the one-thirty departure.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            47,
            48,
            49,
            65,
            66,
            67
          ]
        },
        {
          "word": "acoustic",
          "phonetic": "/əˈkuːstɪk/",
          "meaning": "thuộc về âm học, có chức năng tiêu âm/cách âm",
          "example": "I definitely prefer the felt acoustic panels for our café workspace.",
          "type": "adj",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            56,
            57,
            58,
            77,
            78,
            79
          ]
        },
        {
          "word": "complimentary",
          "phonetic": "/ˌkɒmplɪˈmentri/",
          "meaning": "miễn phí, được tặng kèm ưu đãi cho khách hàng",
          "example": "Take a printed catalog and a complimentary coffee voucher for our lounge.",
          "type": "adj",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            49,
            68,
            69,
            70,
            72,
            74,
            75,
            76,
            98,
            99,
            100
          ]
        },
        {
          "word": "voucher",
          "phonetic": "/ˈvaʊtʃər/",
          "meaning": "phiếu ưu đãi đổi đồ uống hoặc dịch vụ miễn phí",
          "example": "Passengers delayed more than fifteen minutes may pick up a complimentary hot beverage voucher.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            33,
            49,
            68,
            69,
            70,
            74,
            75,
            76,
            97
          ]
        },
        {
          "word": "reschedule",
          "phonetic": "/ˌriːˈskedʒuːl/",
          "meaning": "dời lịch hẹn, sắp xếp lại khung giờ mới",
          "example": "If you need to reschedule your delivery window, please call our dispatch line before six P.M.",
          "type": "verb",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            71,
            72,
            73
          ]
        },
        {
          "word": "dispatcher",
          "phonetic": "/dɪˈspætʃər/",
          "meaning": "nhân viên điều độ, điều phối vận tải đường sắt/giao vận",
          "example": "Our dispatchers need a quiet environment to maintain clear radio contact with train operators.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            83,
            84,
            85
          ]
        },
        {
          "word": "perk",
          "phonetic": "/pɜːrk/",
          "meaning": "quyền lợi ưu đãi cộng thêm dành cho thành viên/nhân viên",
          "example": "We’ve also added an exciting new perk this month across all paid membership tiers.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            95,
            96,
            97
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-600-t3-p2-indirect",
          "title": "Part 2 mức 600–700: Hồi đáp gián tiếp & Bẫy từ đa nghĩa",
          "pattern": "Tag/Negative Q (didn’t you? / Isn’t...?) → \"Actually, accounting handles...\" · \"He swapped time slots...\"",
          "trapVi": "Tuyệt đối tránh bẫy lặp âm và từ đa nghĩa rất tinh vi trong Bộ 3: invoice/voice, train/training, ship (gửi hàng)/cargo ship, parking permit/city park, floor plan/second floor, walk someone through/five-minute walk.",
          "example": "Isn’t Lucas presenting the warehouse safety review at three? → He swapped time slots with Naomi because of a client call."
        },
        {
          "id": "toeic-600-t3-p34-implied",
          "title": "Part 3–4: Giải mã 5 câu Ngụ ý (Implied Meaning) qua câu liền kề",
          "pattern": "\"double what we set aside\" (vượt ngân sách) · \"sell out fast\" (đặt vé ngay) · \"not a single seat is empty\" (bài nói cực hút khách)",
          "trapVi": "Không suy đoán rời rạc theo nghĩa đen của câu trích dẫn. Luôn nghe câu dẫn ngay trước hoặc câu đáp ngay sau để thấy mục đích giao tiếp thực sự.",
          "example": "\"You’d better open the rail app now—seats on the afternoon express sell out fast.\" → The man should book the later train right away."
        },
        {
          "id": "toeic-600-t3-p34-graphics",
          "title": "Part 3–4 Đồ họa: Đối chiếu 2 trục thông tin không đọc thẳng đáp án",
          "pattern": "Audio đọc đặc điểm cột A + cột B (\"airport express before 8:00\" / \"65 guests + full-day\") → Tra ngang ra cột đáp án (Platform 4 / $860)",
          "trapVi": "Ở câu Q68 và Q98, audio sẽ paraphrase tên sản phẩm (\"sound-absorbing wall dividers\" = Acoustic Partitions) hoặc đọc chủ đề (\"Inventory Barcode Tools\" = Logistics) chứ không đọc thẳng số gian hàng/tên phòng ban.",
          "example": "Audio: \"removes minimum order + unlimited express + without paying nearly $100\" → Bảng: Gold ($59)."
        }
      ]
    },
    "toeic-ai-600-t3-rc": {
      "topicTags": [
        "Vận tải Đường sắt, Tàu cao tốc & Giao thông Đô thị",
        "Thiết kế Nội thất, Cải tạo Văn phòng & Bảo trì Hạ tầng",
        "Thương mại Điện tử, Đổi trả Bảo hành & Chăm sóc Khách hàng",
        "Tổ chức Hội thảo Doanh nghiệp, Tuyển dụng & Đào tạo Nhân sự"
      ],
      "grammarTags": [
        "Từ loại (Word Form) & Phân từ chủ động/bị động (-ing / -ed) chuẩn B1–B1+",
        "Thì Hoàn thành (Since / By the time), Bị động, Liên từ vs Giới từ (Despite / Unless / While) & So...that / Enough",
        "Part 6–7: Chèn câu bằng từ quy chiếu, Implied Meaning tin nhắn, Câu NOT & Toán đối chiếu 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "commute",
          "phonetic": "/kəˈmjuːt/",
          "meaning": "đi làm hằng ngày giữa nhà và nơi làm việc",
          "example": "Many suburban employees commute to the downtown office by light rail each morning.",
          "type": "verb",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            103,
            107,
            111,
            118,
            131,
            132
          ]
        },
        {
          "word": "renovate",
          "phonetic": "/ˈren.ə.veɪt/",
          "meaning": "cải tạo, tu sửa nâng cấp văn phòng hoặc nhà ga",
          "example": "The municipal transit authority plans to renovate three historic subway stations next spring.",
          "type": "verb",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            106,
            139,
            140,
            141,
            142,
            149
          ]
        },
        {
          "word": "complimentary",
          "phonetic": "/ˌkɑːm.pləˈmen.tər.i/",
          "meaning": "miễn phí, được tặng kèm (bữa ăn, thẻ gửi xe, giao hàng)",
          "example": "All registered conference attendees will receive a complimentary lunch voucher at check-in.",
          "type": "adj",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            109,
            139,
            140,
            141,
            142,
            151
          ]
        },
        {
          "word": "itinerary",
          "phonetic": "/aɪˈtɪn.ə.rer.i/",
          "meaning": "lịch trình chuyến đi, lộ trình công tác chi tiết",
          "example": "Please review your updated travel itinerary carefully before departing for Osaka.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            112,
            115
          ]
        },
        {
          "word": "warranty",
          "phonetic": "/ˈwɔːr.ən.ti/",
          "meaning": "chế độ bảo hành thiết bị hoặc linh kiện",
          "example": "Every commercial espresso machine sold by BrewTech includes a two-year parts and labor warranty.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            115,
            191,
            192,
            193,
            194,
            195
          ]
        },
        {
          "word": "eligible",
          "phonetic": "/ˈel.ɪ.dʒə.bəl/",
          "meaning": "đủ điều kiện, hợp lệ để hưởng chính sách ưu đãi",
          "example": "Full-time employees who have completed six months of service are eligible for the transit subsidy.",
          "type": "adj",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            118,
            143,
            144,
            145,
            146,
            191
          ]
        },
        {
          "word": "submit",
          "phonetic": "/səbˈmɪt/",
          "meaning": "nộp, đệ trình (ngân sách, đơn xin phép, yêu cầu sửa chữa)",
          "example": "Department managers must submit their quarterly maintenance budgets through the internal portal.",
          "type": "verb",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            121,
            135,
            136,
            137,
            138,
            159
          ]
        },
        {
          "word": "inventory",
          "phonetic": "/ˈɪn.vən.tɔːr.i/",
          "meaning": "hàng tồn kho, danh mục hàng hóa lưu kho",
          "example": "Warehouse clerks will verify the entire lighting inventory to prevent unexpected stockouts.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            112,
            124,
            138,
            145
          ]
        },
        {
          "word": "accommodate",
          "phonetic": "/əˈkɑː.mə.deɪt/",
          "meaning": "chứa được, đáp ứng đủ sức chứa hoặc nhu cầu của khách",
          "example": "The newly expanded conference hall can comfortably accommodate up to 400 participants.",
          "type": "verb",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            128
          ]
        },
        {
          "word": "maintenance",
          "phonetic": "/ˈmeɪn.tən.əns/",
          "meaning": "sự bảo trì, bảo dưỡng cơ sở hạ tầng và thiết bị",
          "example": "During the five-day maintenance period, shuttle vans will operate every twenty minutes.",
          "type": "noun",
          "level": "easy",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            117,
            121,
            131,
            132,
            133,
            134
          ]
        },
        {
          "word": "reimburse",
          "phonetic": "/ˌriː.ɪmˈbɜːrs/",
          "meaning": "hoàn trả chi phí đào tạo hoặc công tác đã ứng trước",
          "example": "All full-time employees with one year of service are eligible for training reimbursement.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            159,
            160,
            161
          ]
        },
        {
          "word": "ergonomic",
          "phonetic": "/ˌɜːr.ɡəˈnɑː.mɪk/",
          "meaning": "công thái học, thiết kế bàn ghế bảo vệ sức khỏe người ngồi",
          "example": "The complete set of ergonomic chairs ordered for the training center is expected Tuesday.",
          "type": "adj",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            120,
            149,
            150,
            151,
            152,
            186
          ]
        },
        {
          "word": "defective",
          "phonetic": "/dɪˈfek.tɪv/",
          "meaning": "bị lỗi phần cứng, hư hỏng cần đổi trả",
          "example": "Defective items qualify for a free return shipping label and a free replacement.",
          "type": "adj",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            191,
            192,
            193,
            194,
            195
          ]
        },
        {
          "word": "refund",
          "phonetic": "/ˈriː.fʌnd/",
          "meaning": "hoàn tiền, khoản tiền trả lại cho khách hàng",
          "example": "If you prefer to cancel the backordered trays for a full refund, reply before April 10.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            153,
            154,
            155,
            156,
            157,
            158
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-600-t3-p5-conj-prep-tenses",
          "title": "Part 5 · Phân biệt Giới từ vs Liên từ & Cặp cấu trúc So...that / Enough",
          "pattern": "Despite / During + Noun Phrase | Although / Unless / While + S + V | so + Adj + that + S + V | Adj + enough + to V",
          "trapVi": "Kiểm tra ngay sau chỗ trống có động từ chia thì hay không: đi với cụm danh từ chọn giới từ (Despite, During), đi với mệnh đề S + V chọn liên từ (Unless, While, Although). Với cấu trúc mức độ, luôn nhớ \"enough\" đứng SAU tính từ/trạng từ (strong enough to carry) nhưng đứng TRƯỚC danh từ (enough space).",
          "example": "Despite the brief morning shower, all regional shuttle vans departed on time, and the new waiting room was large enough to hold sixty commuters."
        },
        {
          "id": "toeic-600-t3-p67-cohesion-insertion",
          "title": "Part 6 & Part 7 · Giải câu Chèn câu bằng Từ chỉ định & Danh từ tóm tắt",
          "pattern": "Câu trước giới thiệu đối tượng/danh sách cụ thể -> Câu cần chèn hoặc câu ngay sau nối bằng \"That + N / This + N / These + N\"",
          "trapVi": "Khi gặp câu chèn ở Part 6 hoặc vị trí [1]–[4] ở Part 7, đừng dịch rời rạc từng câu: hãy gạch chân cụm từ quy chiếu (như \"that temporary stop\", \"this review process\", \"these interior improvements\") để ghép liền kề với đúng câu vừa nhắc tới đối tượng đó.",
          "example": "Engineers proposed a new riverfront cycling lane. Public feedback on that proposed lane will be collected throughout October."
        },
        {
          "id": "toeic-600-t3-p7-crossdoc-math",
          "title": "Part 7 Đôi & Ba · Toán đối chiếu 2 bước & Điều khoản loại trừ phí",
          "pattern": "Bước 1: Lọc hạng mục ĐƯỢC/KHÔNG ĐƯỢC áp ưu đãi hoặc miễn phí (đọc kỹ chú thích trong ngoặc) -> Bước 2: Nhân đơn giá × số lượng/ngày rồi trừ chiết khấu hoặc phí xử lý",
          "trapVi": "Bẫy phổ biến nhất ở mức 600–700 là áp dụng giảm giá nhầm cho cả phí nhân công/dịch vụ phụ vốn bị loại trừ, quên kiểm tra hạn chót đặt sớm theo ngày gửi email, hoặc quên trừ đồng thời cả phí nhập kho (%) lẫn cước vận chuyển hoàn hàng ($).",
          "example": "Thuê 2 thiết bị ($100 + $80)/ngày × 3 ngày = $540, giảm 10% thiết bị còn $486 + $150 phí nhân công không giảm = $636."
        }
      ]
    },
    "toeic-ai-600-t4-lc": {
      "topicTags": [
        "Dự Án Xây Dựng & Đấu Thầu Công Trình",
        "Xuất Bản Sách & Thư Viện Số",
        "Thiết Bị Công Nghệ Văn Phòng",
        "Chuỗi Quán Cà Phê & Nhượng Quyền",
        "Nhân Sự & Phúc Lợi Sức Khỏe Nhân Viên"
      ],
      "grammarTags": [
        "Part 1: Phân biệt tranh 0 người (sit/rest/have been V3) và bẫy bị động tiếp diễn (is/are being V3)",
        "Part 2: 52% Hồi đáp gián tiếp, 3 Câu hỏi Đuôi, 3 Câu hỏi Phủ định & bẫy đa nghĩa (monitor, service, press)",
        "Part 3–4: 2 Hội thoại 3 người, 5 Câu Hàm ý (Implied Meaning) & 5 Bảng biểu/Sơ đồ tra chéo dữ kiện"
      ],
      "vocabHighlights": [
        {
          "word": "inspection",
          "phonetic": "/ɪnˈspekʃn/",
          "meaning": "cuộc kiểm tra an toàn, công tác thanh tra kỹ thuật",
          "example": "When will the safety inspection for the bridge expansion begin?",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            7,
            62,
            63,
            64
          ]
        },
        {
          "word": "franchise",
          "phonetic": "/ˈfræntʃaɪz/",
          "meaning": "chuỗi nhượng quyền thương hiệu, cửa hàng nhượng quyền",
          "example": "We’re only ten days away from opening our twelfth BeanCraft Coffee franchise on Maple Avenue.",
          "type": "noun",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            11,
            16,
            38,
            39,
            40,
            83,
            84,
            85
          ]
        },
        {
          "word": "blueprint",
          "phonetic": "/ˈbluːprɪnt/",
          "meaning": "bản vẽ thiết kế mặt bằng hoặc kết cấu công trình",
          "example": "Didn’t you send the revised floor blueprint to the structural engineer?",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            14,
            32,
            82
          ]
        },
        {
          "word": "enroll",
          "phonetic": "/ɪnˈroʊl/",
          "meaning": "đăng ký tham gia gói bảo hiểm, phúc lợi hoặc khóa học",
          "example": "How can new employees enroll in the company’s dental insurance plan?",
          "type": "verb",
          "level": "medium",
          "topicTag": "health_service",
          "appearsInQuestions": [
            18,
            98,
            99,
            100
          ]
        },
        {
          "word": "renovation",
          "phonetic": "/ˌrenəˈveɪʃn/",
          "meaning": "dự án cải tạo, sửa sang nâng cấp công trình",
          "example": "Where are the sealed bid envelopes for the municipal park renovation?",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            21,
            32,
            33,
            34
          ]
        },
        {
          "word": "reschedule",
          "phonetic": "/ˌriːˈskedʒuːl/",
          "meaning": "dời lịch sang thời điểm hoặc ngày khác",
          "example": "Sure, I’ll call the newspaper’s ad desk before noon to reschedule it.",
          "type": "verb",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            22,
            38,
            39,
            40,
            44,
            63,
            76
          ]
        },
        {
          "word": "distributor",
          "phonetic": "/dɪˈstrɪbjətər/",
          "meaning": "nhà phân phối hàng hóa, văn phòng phẩm hoặc vật tư",
          "example": "Why haven’t we received the monthly invoice from our office-supply distributor yet?",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            24
          ]
        },
        {
          "word": "ergonomic",
          "phonetic": "/ˌɜːrɡəˈnɒmɪk/",
          "meaning": "công thái học, thiết kế hỗ trợ tư thế và sức khỏe khi làm việc",
          "example": "Which ergonomic chair model did the wellness committee select for the headquarters?",
          "type": "adj",
          "level": "medium",
          "topicTag": "health_service",
          "appearsInQuestions": [
            26,
            59,
            60,
            61
          ]
        },
        {
          "word": "proofread",
          "phonetic": "/ˈpruːfriːd/",
          "meaning": "đọc rà soát lỗi chính tả và nội dung trước khi nộp hoặc in",
          "example": "Could you help me proofread the tender proposal before I upload it?",
          "type": "verb",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            30
          ]
        },
        {
          "word": "procurement",
          "phonetic": "/prəˈkjʊrmənt/",
          "meaning": "bộ phận hoặc hoạt động thu mua, tiếp nhận hồ sơ thầu",
          "example": "The city procurement office requires all sealed bids by four P.M. on Thursday.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            32,
            33,
            34
          ]
        },
        {
          "word": "inventory",
          "phonetic": "/ˈɪnvəntɔːri/",
          "meaning": "hàng tồn kho, số lượng sách hoặc vật tư sẵn có",
          "example": "With pre-orders already above our inventory, bookstores will run out in days.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            35,
            36,
            37
          ]
        },
        {
          "word": "waive",
          "phonetic": "/weɪv/",
          "meaning": "miễn trừ, không thu một khoản phí giao hàng hoặc phí thủ tục",
          "example": "I can deliver a comparable replacement lift on Thursday evening and waive the delivery fee.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            50,
            51,
            52
          ]
        },
        {
          "word": "stipend",
          "phonetic": "/ˈstaɪpend/",
          "meaning": "khoản trợ cấp hoặc phụ cấp chi phí cố định cho nhân viên",
          "example": "I have a question about the four-hundred-dollar home-office equipment stipend.",
          "type": "noun",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            59,
            60,
            61
          ]
        },
        {
          "word": "complimentary",
          "phonetic": "/ˌkɒmplɪˈmentri/",
          "meaning": "miễn phí, được tặng kèm ưu đãi cho khách hàng hoặc nhân viên",
          "example": "Employees who enroll before Friday will receive a complimentary fitness wristband.",
          "type": "adj",
          "level": "medium",
          "topicTag": "health_service",
          "appearsInQuestions": [
            77,
            78,
            79,
            86,
            87,
            88,
            95,
            96,
            97,
            98,
            99,
            100
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-600-t4-p1-noperson",
          "title": "Part 1: Tranh 0 người (Q1, Q3, Q5) — Chọn Trạng thái, Loại \"being V3\"",
          "pattern": "S (vật) + are sitting / are lined up / rest on / have been left ≠ S + is/are being + V3",
          "trapVi": "Trong Bộ 4 có tới 3 tranh hoàn toàn không có người (bàn làm việc, giá sách cổ, bàn ghế trống). Bất cứ câu nào nghe thấy being unplugged, being packed hay being pushed đều là bẫy loại ngay!",
          "example": "A ceramic mug and a wireless keyboard are sitting on a wooden desk. (Q1) · Hardcover books are lined up upright on a shelf. (Q3)"
        },
        {
          "id": "toeic-600-t4-p2-indirect",
          "title": "Part 2 mức 600–700: 52% Hồi đáp Gián tiếp & Bẫy Đa nghĩa kinh điển",
          "pattern": "Câu hỏi Đuôi / Phủ định → \"Actually, they asked for...\" · \"Only if...\" · \"Check the email...\"",
          "trapVi": "Đề Bộ 4 cài loạt bẫy đa nghĩa và gần âm cực sát thi thật: monitor (màn hình/theo dõi), jam (kẹt giấy/tắc đường), service (bảo dưỡng máy/chăm sóc khách hàng), go to press (đưa in/họp báo), screening (khám tầm soát/màn chiếu).",
          "example": "The paperback edition goes to press on Monday, doesn’t it? → Only if the designer finishes correcting the recipe index tonight. (Q27)"
        },
        {
          "id": "toeic-600-t4-p34-graphics",
          "title": "Part 3–4 Đồ họa & Hàm ý: Đọc câu hỏi trước 5 giây, nối từ đồng nghĩa sang bảng",
          "pattern": "Audio không đọc thẳng tên đáp án trên bảng mà nêu đặc điểm nhận diện (crane & rigging → 10:00 A.M.; 42 staff → Business Plus; 2 personal training sessions → $42)",
          "trapVi": "Với 5 câu Implied Meaning (Q36, Q48, Q60, Q78, Q87), đừng dịch nghĩa đen từng từ (grayed out, won’t get past accounting, absorbing 100% of the extra cost) mà luôn nghe câu đứng ngay trước và sau câu trích dẫn.",
          "example": "Audio: \"choose the tier that includes two personal training sessions\" → Bảng: Total Wellness → $42/tháng. (Q98)"
        }
      ]
    },
    "toeic-ai-600-t4-rc": {
      "topicTags": [
        "Quản lý Dự án Xây dựng, Cải tạo & Đấu thầu Công trình",
        "Xuất bản Sách, Thư viện Số & Sách nói",
        "Thiết bị Công nghệ Văn phòng & Không gian Làm việc Chung",
        "Chuỗi Cà phê Nhượng quyền & Cung ứng Nguyên liệu Sỉ",
        "Nhân sự, Phúc lợi & Tầm soát Sức khỏe Nhân viên"
      ],
      "grammarTags": [
        "Từ loại trọng tâm B1–B1+ (Adv + V-ed + N, remain + Adv + Adj, timely + N, help + O + V-bare)",
        "Thì, Bị động Tương lai, Hòa hợp Chủ vị (Each of), Điều kiện Loại 1–2 & Liên từ vs Giới từ (Although / Despite)",
        "Part 6–7: Chèn câu theo Từ quy chiếu, Câu hỏi NOT, Closest in Meaning, Implied Meaning & Toán đối chiếu 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "blueprint",
          "phonetic": "/ˈbluː.prɪnt/",
          "meaning": "bản vẽ thiết kế kỹ thuật công trình",
          "example": "The engineering team updated the revised blueprint before ordering steel beams for the warehouse.",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            101,
            165,
            166,
            167
          ]
        },
        {
          "word": "franchise",
          "phonetic": "/ˈfræn.tʃaɪz/",
          "meaning": "cửa hàng nhượng quyền, mô hình nhượng quyền thương hiệu",
          "example": "Opening a regional franchise requires following the parent brand’s training and quality guidelines.",
          "type": "noun",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            104,
            129,
            147,
            148,
            159,
            160,
            161,
            181,
            182,
            183,
            184,
            185
          ]
        },
        {
          "word": "subscriber",
          "phonetic": "/səbˈskraɪ.bər/",
          "meaning": "người đăng ký gói thuê bao, hội viên dịch vụ số",
          "example": "Every monthly subscriber receives an e-mail digest highlighting newly added business podcasts.",
          "type": "noun",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            107,
            168,
            169,
            170,
            171
          ]
        },
        {
          "word": "reimburse",
          "phonetic": "/ˌriː.ɪmˈbɜːrs/",
          "meaning": "hoàn trả chi phí công tác hoặc phúc lợi đã ứng trước",
          "example": "The accounting office will reimburse travelers for approved train tickets within ten business days.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            110,
            156,
            157,
            158
          ]
        },
        {
          "word": "maintenance",
          "phonetic": "/ˈmeɪn.tən.əns/",
          "meaning": "sự bảo trì, bảo dưỡng thiết bị và tòa nhà",
          "example": "Routine elevator maintenance is scheduled on Sunday mornings to minimize disruption for office tenants.",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            113,
            186,
            187,
            188,
            189,
            190
          ]
        },
        {
          "word": "prohibit",
          "phonetic": "/prəˈhɪb.ɪt/",
          "meaning": "cấm, nghiêm cấm theo quy định",
          "example": "Park regulations strictly prohibit leaving commercial delivery vans overnight in visitor spaces.",
          "type": "verb",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            116
          ]
        },
        {
          "word": "deadline",
          "phonetic": "/ˈded.laɪn/",
          "meaning": "hạn chót nộp hồ sơ hoặc hoàn thành công việc",
          "example": "Applicants who miss the Wednesday submission deadline will be considered during the next hiring cycle.",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            119,
            186,
            187,
            188,
            189,
            190
          ]
        },
        {
          "word": "candidate",
          "phonetic": "/ˈkæn.dɪ.dət/",
          "meaning": "ứng viên tham gia ứng tuyển việc làm",
          "example": "The hiring panel praised each finalist before choosing the candidate with the strongest retail background.",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            123
          ]
        },
        {
          "word": "durable",
          "phonetic": "/ˈdʊr.ə.bəl/",
          "meaning": "bền bỉ, chịu lực và thời tiết tốt",
          "example": "Warehouse supervisors ordered durable plastic crates that can withstand repeated shipping trips.",
          "type": "adj",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            127
          ]
        },
        {
          "word": "ergonomic",
          "phonetic": "/ˌɜːr.ɡəˈnɑː.mɪk/",
          "meaning": "công thái học, hỗ trợ tư thế ngồi làm việc lành mạnh",
          "example": "Upgrading to an ergonomic keyboard helped reduce wrist fatigue for our customer support specialists.",
          "type": "adj",
          "level": "medium",
          "topicTag": "health_service",
          "appearsInQuestions": [
            109,
            125,
            156,
            157,
            158
          ]
        },
        {
          "word": "renovation",
          "phonetic": "/ˌren.əˈveɪ.ʃən/",
          "meaning": "sự cải tạo, trùng tu và hiện đại hóa công trình",
          "example": "The downtown hotel scheduled its lobby renovation during the quietest month of the winter season.",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            101,
            162,
            163,
            164,
            165,
            166,
            167
          ]
        },
        {
          "word": "stipend",
          "phonetic": "/ˈstaɪ.pend/",
          "meaning": "khoản trợ cấp cố định cho sức khỏe hoặc công tác",
          "example": "New remote hires receive a one-time equipment stipend to set up a comfortable home workspace.",
          "type": "noun",
          "level": "medium",
          "topicTag": "health_service",
          "appearsInQuestions": [
            156,
            157,
            158
          ]
        },
        {
          "word": "proposal",
          "phonetic": "/prəˈpoʊ.zəl/",
          "meaning": "bản đề xuất dự án, hồ sơ dự thầu",
          "example": "Management will review each vendor’s written proposal before awarding the annual cleaning contract.",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            128,
            186,
            187,
            188,
            189,
            190
          ]
        },
        {
          "word": "complimentary",
          "phonetic": "/ˌkɑːm.pləˈmen.tər.i/",
          "meaning": "miễn phí, được tặng kèm trong gói dịch vụ",
          "example": "Conference attendees who register before Friday will receive complimentary parking at the convention center.",
          "type": "adj",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            142,
            151,
            152,
            172,
            173,
            174,
            175,
            196,
            197,
            198,
            199,
            200
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-600-t4-p5-wordform-grammar",
          "title": "Part 5 · Từ loại Cốt lõi & Điều kiện / Liên từ vs Giới từ",
          "pattern": "Adv + V-ed + N | Each of + N số nhiều + V số ít | Although + S + V ≠ Despite + N | If + V(s/es), will V | If + were, would V",
          "trapVi": "Nhìn kỹ thành phần đứng ngay sau chỗ trống trước khi chọn đáp án: nếu là mệnh đề đủ chủ ngữ và động từ chia thì chọn liên từ (Although / Unless), nếu chỉ là cụm danh từ chọn giới từ (Despite / During); với cấu trúc \"Each of + danh từ số nhiều\", chủ ngữ chính là \"Each\" số ít nên động từ phải chia số ít.",
          "example": "Although the supplier shipped the spare parts late, the assembly team met its weekly target. / Despite rising fuel prices, delivery rates stayed flat."
        },
        {
          "id": "toeic-600-t4-p67-cohesion",
          "title": "Part 6 & Part 7 · Giải câu Chèn câu bằng Từ quy chiếu (Cohesion)",
          "pattern": "Câu chèn giới thiệu khái niệm hoặc quy định mới -> Câu liền sau gọi lại bằng từ chỉ định (this / that / these / such + N) hoặc đại từ quy chiếu",
          "trapVi": "Cả 3 phương án nhiễu ở câu chèn câu thường bám sát chủ đề đoạn văn. Bí quyết chính xác là đọc kỹ câu NGAY SAU chỗ trống để bắt cụm từ chỉ định (ví dụ: \"that courier\", \"this policy\", \"such upgrades\") rồi chọn câu giới thiệu trực tiếp đối tượng đó.",
          "example": "A free evening courier will transport lab samples between both clinics. Technicians using that courier must seal every container before 5:00 P.M."
        },
        {
          "id": "toeic-600-t4-p7-crossdoc-math",
          "title": "Part 7 Đôi & Ba · Toán Đối chiếu 2 Bước & Ngưỡng Miễn trừ",
          "pattern": "Bước 1: Áp đúng khung giá theo số lượng hoặc tính lại tổng tiền hàng sau khi chỉnh đơn -> Bước 2: Kiểm tra điều kiện loại trừ chiết khấu, ngưỡng miễn phí giao hàng hoặc phụ phí khách ngoài",
          "trapVi": "Đừng dừng lại sau bước 1: luôn đối chiếu ghi chú nhỏ ở tài liệu bảng giá để kiểm tra xem chiết khấu có loại trừ phí làm gấp không, đơn hàng sau khi giảm số lượng có tụt xuống dưới ngưỡng miễn phí vận chuyển không, và khách không phải hội viên có phải trả thêm phí thiết bị thuê kèm không.",
          "example": "Đơn gốc $900 giảm 2 hộp ($80/hộp) còn $740 (< ngưỡng miễn ship $800) -> cộng $45 phí giao hàng = $785."
        }
      ]
    },
    "toeic-ai-750-t3-lc": {
      "topicTags": [
        "Sản Xuất Âm Thanh & Phòng Thu Media",
        "Vận Tải Đường Bộ & Hạ Tầng Cầu Đường Đô Thị",
        "Xuất Bản & Chuỗi Nhà Sách Độc Lập",
        "Du Lịch Sinh Thái Ven Hồ & Chuỗi Cà Phê Đặc Sản"
      ],
      "grammarTags": [
        "Part 1: Phân biệt tranh tả người cận cảnh (chủ động V-ing / trạng thái ngồi) vs. 4 tranh không người (trạng thái bị động / động từ vị trí)",
        "Part 2: 64% Hồi đáp gián tiếp (16/25 câu), 3 Tag Q, 3 Negative Q & 3 Statement",
        "Part 3–4: 5 câu Ngụ ý (Implied Meaning), 2 Hội thoại 3 người & 5 Bảng biểu / Sơ đồ đối chiếu chéo"
      ],
      "vocabHighlights": [
        {
          "word": "wrap up",
          "phonetic": "/ræp ʌp/",
          "meaning": "hoàn tất, kết thúc một công đoạn hoặc cuộc họp",
          "example": "The editorial team expects to wrap up the final layout checks before five o’clock.",
          "type": "phrase",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            7,
            30,
            98,
            99,
            100
          ]
        },
        {
          "word": "dispatch",
          "phonetic": "/dɪˈspætʃ/",
          "meaning": "điều phối, cho xuất bến xe giao hàng hoặc nhân sự",
          "example": "Please verify the delivery addresses before we dispatch the morning courier vans.",
          "type": "verb",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            8
          ]
        },
        {
          "word": "resurfacing",
          "phonetic": "/ˌriːˈsɜːrfɪsɪŋ/",
          "meaning": "việc trải lại bề mặt nhựa đường, sửa chữa mặt cầu đường",
          "example": "Overnight resurfacing along the ring road will continue through the end of the month.",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            22
          ]
        },
        {
          "word": "roster",
          "phonetic": "/ˈrɑːstər/",
          "meaning": "bảng phân công ca làm việc của nhân sự các chi nhánh",
          "example": "Store supervisors must submit next month’s staffing roster by Thursday afternoon.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            19,
            40
          ]
        },
        {
          "word": "retrofit",
          "phonetic": "/ˈretroʊfɪt/",
          "meaning": "dự án gia cố, nâng cấp kết cấu hạ tầng sẵn có",
          "example": "The engineering firm completed the seismic retrofit of the historic station on budget.",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            31
          ]
        },
        {
          "word": "misrouted",
          "phonetic": "/ˌmɪsˈraʊtɪd/",
          "meaning": "bị chuyển nhầm tuyến đường vận chuyển sang địa phương khác",
          "example": "A barcode error misrouted two crates of studio monitors to the wrong regional depot.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            35,
            36,
            37
          ]
        },
        {
          "word": "short-handed",
          "phonetic": "/ˌʃɔːrt ˈhændɪd/",
          "meaning": "thiếu nhân lực, không đủ người đứng ca vào giờ cao điểm",
          "example": "Several neighborhood cafes were short-handed during the long holiday weekend.",
          "type": "adj",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            38,
            39,
            40
          ]
        },
        {
          "word": "elbow-to-elbow",
          "phonetic": "/ˌelboʊ tu ˈelboʊ/",
          "meaning": "chen chúc sát nhau, chật kín không còn không gian trống",
          "example": "The conference lobby is usually elbow-to-elbow right before the opening keynote.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            44,
            45,
            46
          ]
        },
        {
          "word": "stagger",
          "phonetic": "/ˈstæɡər/",
          "meaning": "giãn cách thời gian, sắp xếp lệch khung giờ để tránh ùn ứ",
          "example": "Let’s stagger team lunch breaks by twenty minutes so the reception desk stays covered.",
          "type": "verb",
          "level": "hard",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            44,
            45,
            46
          ]
        },
        {
          "word": "compostable",
          "phonetic": "/kəmˈpoʊstəbl/",
          "meaning": "có thể phân hủy sinh học thành phân hữu cơ thân thiện môi trường",
          "example": "The roastery switched to compostable cups and lids across all suburban locations.",
          "type": "adj",
          "level": "hard",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            53,
            54,
            55
          ]
        },
        {
          "word": "subsidy",
          "phonetic": "/ˈsʌbsədi/",
          "meaning": "khoản trợ cấp tài chính hỗ trợ chi phí đi lại hoặc phúc lợi",
          "example": "Full-time employees can apply for a monthly childcare subsidy through the HR portal.",
          "type": "noun",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            56,
            57,
            58
          ]
        },
        {
          "word": "detour",
          "phonetic": "/ˈdiːtʊr/",
          "meaning": "tuyến đường vòng phân luồng tạm thời khi cầu đường bảo trì",
          "example": "Commuters should follow the posted detour signs while crews inspect the north ramp.",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            62,
            63,
            64
          ]
        },
        {
          "word": "bottleneck",
          "phonetic": "/ˈbɑːtlnek/",
          "meaning": "điểm thắt cổ chai gây ùn tắc giao thông hoặc nghẽn quy trình",
          "example": "Adding a second barcode scanner eliminated the shipping bottleneck at Gate Three.",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            74,
            75,
            76
          ]
        },
        {
          "word": "underperforming",
          "phonetic": "/ˌʌndərpərˈfɔːrmɪŋ/",
          "meaning": "đạt hiệu suất thấp hơn chỉ tiêu đề ra",
          "example": "Regional directors reviewed marketing plans to support two underperforming outlets.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            98,
            99,
            100
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-750-t3-p2-indirect",
          "title": "Part 2 mức 750–850: 64% Hồi đáp Gián tiếp, Câu hỏi Đuôi & Phủ định",
          "pattern": "Didn’t you...? / ..., didn’t it? → \"Actually, ...\" / \"Only for...\" / Hỏi ngược bằng \"Didn’t [Name] already...?\"",
          "trapVi": "Tránh bẫy từ đa nghĩa và từ gần âm trong ngữ cảnh công sở – kỹ thuật (như panel thiết bị vs. hội thảo, pass thẻ vs. chuyển tài liệu, sleeves bọc ly vs. tay áo). Câu trả lời đúng thường bỏ qua Yes/No để đính chính trực tiếp hoặc nêu điều kiện kèm theo.",
          "example": "The studio soundcheck finished on schedule, didn’t it? → Actually, the technician needed twenty extra minutes to test the cables."
        },
        {
          "id": "toeic-750-t3-p34-implied",
          "title": "Part 3–4: Giải mã Thành ngữ Công sở & Câu dẫn Đối lập (Implied Meaning)",
          "pattern": "Thành ngữ diễn tả sự quá tải không gian hoặc giấy tờ · Mệnh đề nhượng bộ kết hợp \"yet / however / so\" mở đầu cho lời trấn an",
          "trapVi": "Tuyệt đối không dịch nghĩa đen từng từ trong thành ngữ hay câu ẩn ý. Luôn nghe liền mạch câu ngay trước câu trích dẫn và phương án giải quyết ngay sau đó để chốt đúng ý định giao tiếp của người nói.",
          "example": "\"Our warehouse shelves are packed to the rafters this week.\" → There is no room left to store another large shipment right now."
        },
        {
          "id": "toeic-750-t3-p34-graphics",
          "title": "Part 3–4 Đồ họa: Đối chiếu Chéo Bảng biểu, Sơ đồ 4 Góc & Số liệu Chỉ tiêu",
          "pattern": "Audio chỉ nhắc dữ kiện ở cột phụ (loại công việc, sức chứa kèm thiết bị, góc phương hướng, khung giờ hoặc chênh lệch chỉ tiêu) → Dóng sang cột cần hỏi",
          "trapVi": "Cảnh giác bẫy hai dòng có cùng khoảng chênh lệch số liệu nhưng ngược chiều nhau (vượt chỉ tiêu vs. hụt chỉ tiêu) và bẫy trộn sự cố của hai khung giờ khác nhau. Đọc trước tên cột và 4 phương án trước khi audio bắt đầu.",
          "example": "Audio: \"the afternoon route serving the north harbor has been paused for a routine check\" → Dóng cột tuyến đường và khung giờ trên bảng để chọn đúng tên tàu."
        }
      ]
    },
    "toeic-ai-750-t3-rc": {
      "topicTags": [
        "Sản xuất Âm thanh & Phòng thu Media",
        "Vận tải Đường bộ & Hạ tầng Cầu đường Đô thị",
        "Xuất bản & Chuỗi Nhà sách Độc lập",
        "Du lịch Sinh thái Ven hồ & Chuỗi Cà phê Đặc sản"
      ],
      "grammarTags": [
        "Đảo ngữ điều kiện (Should / Had) & Cặp thì By the time (Quá khứ/Tương lai hoàn thành)",
        "Giới từ vs Liên từ nâng cao (Notwithstanding / Provided that / Whereas / Once) & Mệnh đề quan hệ có giới từ (in which / by whom)",
        "Part 6–7: Chèn câu bằng từ quy chiếu, Câu hỏi NOT, Closest in meaning & Toán đối chiếu 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "acoustics",
          "phonetic": "/əˈkuː.stɪks/",
          "meaning": "đặc tính âm học, chất lượng truyền âm của một không gian",
          "example": "Architects redesigned the ceiling panels to enhance the concert hall’s natural acoustics.",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            102
          ]
        },
        {
          "word": "meticulously",
          "phonetic": "/məˈtɪk.jə.ləs.li/",
          "meaning": "một cách tỉ mỉ, kỹ lưỡng đến từng chi tiết nhỏ",
          "example": "Every antique violin in the museum collection is meticulously inspected once a year.",
          "type": "adv",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            103
          ]
        },
        {
          "word": "detour",
          "phonetic": "/ˈdiː.tʊr/",
          "meaning": "tuyến đường vòng tạm thời khi đường chính đang thi công hoặc bị chắn",
          "example": "Commuters had to take a ten-minute detour while crews repaired the water main.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            105,
            131,
            181,
            185
          ]
        },
        {
          "word": "patronage",
          "phonetic": "/ˈpeɪ.trə.nɪdʒ/",
          "meaning": "sự ủng hộ thường xuyên của khách hàng đối với cửa hàng hoặc dịch vụ",
          "example": "The family-owned bakery offered free pastries to thank neighbors for twenty years of patronage.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            108
          ]
        },
        {
          "word": "notwithstanding",
          "phonetic": "/ˌnɑːt.wɪθˈstæn.dɪŋ/",
          "meaning": "bất chấp, mặc dù (giới từ nhượng bộ trang trọng đứng trước cụm danh từ)",
          "example": "Notwithstanding heavy snowstorms along the coast, ferry crews completed all scheduled morning crossings.",
          "type": "phrase",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            110
          ]
        },
        {
          "word": "procurement",
          "phonetic": "/prəˈkjʊr.mənt/",
          "meaning": "quy trình thu mua vật tư, trang thiết bị cho doanh nghiệp",
          "example": "The hospital updated its medical procurement guidelines to speed up equipment renewals.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            111
          ]
        },
        {
          "word": "consolidate",
          "phonetic": "/kənˈsɑː.lɪ.deɪt/",
          "meaning": "hợp nhất, gom nhiều cơ sở hoặc đầu mối vận hành về một nơi",
          "example": "Management chose to consolidate two small shipping centers to reduce overhead expenses.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            114
          ]
        },
        {
          "word": "stipend",
          "phonetic": "/ˈstaɪ.pend/",
          "meaning": "khoản trợ cấp định kỳ dành cho đi lại, đào tạo hoặc công tác",
          "example": "Graduate interns receive a monthly housing stipend in addition to their base salary.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            116,
            143,
            156,
            158
          ]
        },
        {
          "word": "stringent",
          "phonetic": "/ˈstrɪn.dʒənt/",
          "meaning": "nghiêm ngặt, khắt khe (về tiêu chuẩn an toàn hoặc kiểm định)",
          "example": "Food exporters must comply with stringent cold-storage standards throughout overseas transit.",
          "type": "adj",
          "level": "hard",
          "topicTag": "health_service",
          "appearsInQuestions": [
            117
          ]
        },
        {
          "word": "unanimous",
          "phonetic": "/juːˈnæn.ə.məs/",
          "meaning": "nhất trí hoàn toàn, đồng thuận 100% trong biểu quyết",
          "example": "Board members reached a unanimous decision to expand the apprenticeship program.",
          "type": "adj",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            120
          ]
        },
        {
          "word": "retroactive",
          "phonetic": "/ˌret.roʊˈæk.tɪv/",
          "meaning": "có hiệu lực hồi tố, áp dụng ngược về mốc thời gian trước đó",
          "example": "The new salary adjustment is retroactive to January, so staff will receive an arrears payment.",
          "type": "adj",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            123
          ]
        },
        {
          "word": "subsidize",
          "phonetic": "/ˈsʌb.sə.daɪz/",
          "meaning": "trợ giá, hỗ trợ một phần chi phí cho nhân viên hoặc người dùng",
          "example": "Several urban employers subsidize bicycle-share memberships to ease rush-hour traffic.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            126
          ]
        },
        {
          "word": "reconcile",
          "phonetic": "/ˈrek.ən.saɪl/",
          "meaning": "đối chiếu, kiểm khớp số liệu giữa hai sổ sách hoặc chứng từ",
          "example": "Bookkeepers reconcile credit-card receipts with monthly bank statements every Friday.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            129
          ]
        },
        {
          "word": "threshold",
          "phonetic": "/ˈθreʃ.hoʊld/",
          "meaning": "ngưỡng tối thiểu hoặc mức trần để đủ điều kiện hưởng ưu đãi hoặc chính sách",
          "example": "Wholesale orders that meet the minimum weight threshold qualify for complimentary freight.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            191,
            192
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-750-t3-p5-inversion-relatives",
          "title": "Part 5 · Đảo ngữ Điều kiện & Mệnh đề Quan hệ có Giới từ",
          "pattern": "Should + S + V-bare | Had + S + V3, S + would have V3 | Noun + in which / by whom + Clause",
          "trapVi": "Nhìn dạng động từ phía sau chủ ngữ để nhận diện đảo ngữ trong 2 giây: gặp V-bare chọn Should (loại 1), gặp V3 đi cùng would have V3 chọn Had (loại 3). Với mệnh đề quan hệ, luôn kiểm tra xem động từ bị động hoặc danh từ chỉ quy trình có đòi hỏi giới từ đi kèm (by whom / in which) hay không.",
          "example": "Had the supplier shipped the valves earlier, technicians would have finished testing yesterday."
        },
        {
          "id": "toeic-750-t3-p67-cohesion-insertion",
          "title": "Part 6 & Part 7 · Giải câu Chèn câu bằng Từ quy chiếu & Quan hệ Nhân quả",
          "pattern": "Câu trước giới thiệu biện pháp/kết quả cụ thể -> Câu sau nối bằng đại từ chỉ định (Those precautions / That voucher model / That joint schedule)",
          "trapVi": "Ở mức 750–850, cả ba phương án nhiễu của câu chèn đều khớp chủ đề bài đọc. Đừng đọc lướt cảm tính mà hãy khoanh tròn cụm từ chỉ định ở câu chèn hoặc câu đứng ngay sau chỗ trống, rồi ghép chính xác với danh từ gốc đã xuất hiện ngay trước đó.",
          "example": "Engineers ran a two-day noise trial -> Those test readings confirmed the room met studio standards."
        },
        {
          "id": "toeic-750-t3-p7-crossdoc-rules",
          "title": "Part 7 Đôi & Ba · Lọc điều kiện Miễn trừ & Toán đối chiếu 2 bước",
          "pattern": "Bước 1: Kiểm tra từng hạng mục theo ngưỡng điều kiện (số giờ, tỷ lệ phần trăm, sức chứa, ngân sách trần) -> Bước 2: Chỉ cộng hoặc giảm giá đúng hạng mục hợp lệ",
          "trapVi": "Các bài đọc nhiều văn bản thường cài bẫy giảm giá chỉ áp dụng cho một hạng mục nhất định (không áp dụng cho dịch vụ cộng thêm) hoặc bẫy ngưỡng tối thiểu loại trực tiếp (đủ tổng điểm nhưng thiếu điểm thành phần, hoặc chênh lệch dưới ngưỡng phần trăm miễn tính). Hãy gạch chân từng điều kiện loại trừ trước khi nhân chia.",
          "example": "Room rental discounted 10% (4 hrs × $80 × 0.9 = $288) + full-price technician fee ($150) = $438."
        }
      ]
    },
    "toeic-ai-850-t3-lc": {
      "topicTags": [
        "Bất Động Sản Thương Mại & Cải Tạo Mặt Dựng Kính",
        "Công Nghệ Phát Thanh & Sản Xuất Podcast Doanh Nghiệp",
        "Vận Tải Đường Sắt Liên Vùng & Hạ Tầng Hầm Chui",
        "Thiết Kế Văn Phòng Loft, Kiểm Toán Rủi Ro & Đầu Tư ESG"
      ],
      "grammarTags": [
        "Part 1: Phân biệt trạng thái tĩnh 0 người (are reflected / have been set up) vs. 1 người đang đứng, loại bẫy bị động tiếp diễn (is being V3)",
        "Part 2: 76% hồi đáp gián tiếp C1 (19/25 câu), gồm 4 Tag Questions, 4 Negative Questions và 4 Statements, tuyệt đối không lặp bẫy đồng âm",
        "Part 3–4: 7 câu Ngụ ý thành ngữ C1, 3 hội thoại 3 người đa giọng US/UK/AU/CA & 5 bảng biểu/sơ đồ tra chéo đa điều kiện"
      ],
      "vocabHighlights": [
        {
          "word": "facade",
          "phonetic": "/fəˈsɑːd/",
          "meaning": "mặt tiền, mặt dựng bên ngoài của tòa nhà thương mại",
          "example": "Architects reinforced the exterior facade with laminated safety glass before winter.",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            1,
            13,
            18,
            41,
            42,
            43,
            62,
            63,
            64,
            98,
            99,
            100
          ]
        },
        {
          "word": "ratify",
          "phonetic": "/ˈrætɪfaɪ/",
          "meaning": "phê chuẩn, thông qua chính thức một lịch trình hoặc thỏa thuận",
          "example": "The regional board expects to ratify the updated transit charter next month.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            9
          ]
        },
        {
          "word": "discrepancy",
          "phonetic": "/dɪˈskrepənsi/",
          "meaning": "sự chênh lệch, sai khác giữa hai nguồn số liệu kiểm toán",
          "example": "Auditors traced the inventory discrepancy to a duplicate warehouse entry.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            11
          ]
        },
        {
          "word": "retrofit",
          "phonetic": "/ˈretroʊfɪt/",
          "meaning": "cải tạo, nâng cấp hệ thống kỹ thuật cho công trình đã có sẵn",
          "example": "A lighting retrofit across our older warehouses cut energy bills by twenty percent.",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            13,
            21,
            59,
            60,
            61,
            71,
            72,
            73,
            98,
            99,
            100
          ]
        },
        {
          "word": "reallocate",
          "phonetic": "/ˌriːˈæləkeɪt/",
          "meaning": "phân bổ lại ngân sách hoặc nguồn lực giữa các hạng mục",
          "example": "Finance agreed to reallocate surplus travel funds to cybersecurity upgrades.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            16
          ]
        },
        {
          "word": "syndicated",
          "phonetic": "/ˈsɪndɪkeɪtɪd/",
          "meaning": "được phân phối phát hành đồng thời trên nhiều nền tảng truyền thông",
          "example": "Their weekly market commentary is now syndicated across twelve audio networks.",
          "type": "adj",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            19
          ]
        },
        {
          "word": "telemetry",
          "phonetic": "/təˈlemətri/",
          "meaning": "dữ liệu đo đạc kỹ thuật được truyền tự động từ xa về trung tâm",
          "example": "Engineers monitor real-time telemetry from every wind turbine on the ridge.",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            38,
            39,
            40,
            95,
            96,
            97
          ]
        },
        {
          "word": "reverberation",
          "phonetic": "/rɪˌvɜːrbəˈreɪʃn/",
          "meaning": "hiện tượng âm thanh vang dội kéo dài trong không gian mở",
          "example": "Hanging heavy felt drapes reduced acoustic reverberation in the lecture hall.",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            41,
            42,
            43
          ]
        },
        {
          "word": "extrapolate",
          "phonetic": "/ɪkˈstræpəleɪt/",
          "meaning": "ngoại suy, ước tính số liệu hiện tại dựa trên dữ liệu quá khứ",
          "example": "Analysts should avoid trying to extrapolate annual demand from one holiday week.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            44,
            45,
            46
          ]
        },
        {
          "word": "abatement",
          "phonetic": "/əˈbeɪtmənt/",
          "meaning": "chính sách miễn hoặc giảm tiền thuê nhà theo thỏa thuận hợp đồng",
          "example": "The landlord granted two months of rent abatement to offset renovation delays.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            12,
            50,
            51,
            52
          ]
        },
        {
          "word": "obscure",
          "phonetic": "/əbˈskjʊr/",
          "meaning": "che khuất, làm cản trở tầm nhìn biển báo hoặc màn hình",
          "example": "Overgrown branches near the entrance can obscure directional highway signs.",
          "type": "verb",
          "level": "hard",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            53,
            54,
            55
          ]
        },
        {
          "word": "verbatim",
          "phonetic": "/vɜːrˈbeɪtɪm/",
          "meaning": "nguyên văn, chính xác từng từ một không lược bỏ",
          "example": "Court stenographers must maintain a verbatim record of every witness statement.",
          "type": "adj",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            65,
            66,
            67
          ]
        },
        {
          "word": "ring-fenced",
          "phonetic": "/ˈrɪŋ fenst/",
          "meaning": "được khoanh vùng bảo vệ, chỉ được chi đúng một mục đích cố định",
          "example": "Disaster relief reserves are ring-fenced so departments cannot tap them routinely.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            89,
            90,
            91
          ]
        },
        {
          "word": "earmarked",
          "phonetic": "/ˈɪrmɑːrkt/",
          "meaning": "được chỉ định phân bổ hoặc ấn định mốc triển khai từ trước",
          "example": "Several million euros were earmarked for upgrading coastal ferry terminals.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            95,
            96,
            97
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-850-t3-p2-indirect",
          "title": "Part 2 mức 850–990: Phá Bẫy Đa nghĩa Chuyên ngành & Hồi đáp Gián tiếp C1",
          "pattern": "Negative Q / Tag Q / Statement → Chuyển thẩm quyền · Điều kiện phê duyệt · Câu hỏi chẩn đoán ngược",
          "trapVi": "Tuyệt đối không chọn đáp án lặp từ nghe quen tai vì đề C1 gài rất nhiều từ đa nghĩa công sở (như file hồ sơ vs. nộp đơn, draft bản nháp vs. luồng gió lùa, cover trang bìa vs. chi trả chi phí, charge cước phí vs. sạc thiết bị).",
          "example": "Did the compliance review clear our revised privacy charter? → Legal asked us to tighten the retention wording in annex two."
        },
        {
          "id": "toeic-850-t3-p34-idioms",
          "title": "Part 3–4: Giải mã Thành ngữ Ngụ ý Thương mại & Kiểm toán (Implied Meaning)",
          "pattern": "Câu trích dẫn ẩn dụ/thành ngữ + Câu hành động hoặc lý giải ngay liền sau → Suy ra thái độ thực sự",
          "trapVi": "Không dịch sát nghĩa đen từng danh từ hoặc động từ trong ngoặc kép. Luôn bám sát câu nói ngay trước và ngay sau câu trích để xác định diễn giả đang từ chối, cảnh báo rủi ro hay nhấn mạnh nhu cầu thị trường.",
          "example": "Shipping an untested prototype would backfire with our flagship accounts. → Releasing unfinished hardware risks damaging key client relationships."
        },
        {
          "id": "toeic-850-t3-p34-graphics",
          "title": "Part 3–4 Đồ họa: Tra chéo Thuộc tính Ẩn & Phân biệt Cột Dữ liệu Dễ Nhầm",
          "pattern": "Audio KHÔNG đọc tên cột khóa (tên gói/phân khu/tuyến hầm) → Đọc thuộc tính phụ (số người, chu kỳ, mức cao nhất) để tra ra đúng một hàng",
          "trapVi": "Với bảng có nhiều cột số liệu (ví dụ tỷ trọng ngân sách và chỉ số tác động, hoặc số người và thời gian bàn giao), hãy đọc kỹ câu hỏi trước khi audio chạy để tránh nhìn nhầm sang cột đứng đầu nhưng sai tiêu chí.",
          "example": "Audio: \"We have five panelists and need turnaround within two days.\" → Tra bảng theo đồng thời sức chứa và thời hạn để chốt đúng gói dịch vụ."
        }
      ]
    },
    "toeic-ai-850-t3-rc": {
      "topicTags": [
        "Bất động sản Thương mại, Mặt dựng Kính & Cải tạo Loft Sáng tạo",
        "Phát thanh Doanh nghiệp, Phòng thu Podcast & Bản quyền Âm thanh",
        "Vận tải Đường sắt Liên vùng, Hạ tầng Hầm chui & Chuỗi Lạnh",
        "Kiểm toán Rủi ro Vận hành, Trái phiếu Xanh & Đầu tư ESG"
      ],
      "grammarTags": [
        "Đảo ngữ Điều kiện loại 1–2–3 & Thức giả định (mệnh đề quy định bắt buộc & liên từ phòng ngừa rủi ro)",
        "Mệnh đề quan hệ trang trọng có giới từ & Liên từ / Giới từ nhượng bộ – nguyên nhân bậc C1",
        "Part 6–7: Chèn câu khóa quy chiếu hai chiều, Từ đa nghĩa chuyên ngành, Hàm ý thành ngữ, Lọc 4 điều kiện AND & Toán đối chiếu 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "unequivocally",
          "phonetic": "/ˌʌn.ɪˈkwɪv.ə.kəl.i/",
          "meaning": "một cách dứt khoát, rành mạch không úp mở",
          "example": "The airline board unequivocally dismissed speculation about suspending its northern cargo route.",
          "type": "adv",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            102
          ]
        },
        {
          "word": "substantiate",
          "phonetic": "/səbˈstæn.ʃi.eɪt/",
          "meaning": "chứng minh, củng cố tuyên bố bằng chứng từ xác thực",
          "example": "Suppliers must submit laboratory certificates to substantiate claims of recycled aluminum content.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            105
          ]
        },
        {
          "word": "preclude",
          "phonetic": "/prɪˈkluːd/",
          "meaning": "ngăn cản, loại trừ khả năng thực hiện (preclude someone from V-ing)",
          "example": "Coastal height restrictions preclude developers from constructing hotels taller than eight floors.",
          "type": "verb",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            108
          ]
        },
        {
          "word": "amortize",
          "phonetic": "/ˈæm.ər.taɪz/",
          "meaning": "phân bổ khấu hao dần chi phí vốn hoặc khoản vay theo kỳ hạn",
          "example": "Most utilities amortize the expense of smart-grid transformers across a twenty-year schedule.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            111,
            154
          ]
        },
        {
          "word": "unprecedented",
          "phonetic": "/ʌnˈpres.ə.den.tɪd/",
          "meaning": "chưa từng có tiền lệ trong lịch sử vận hành",
          "example": "Rapid urban expansion generated an unprecedented wave of commercial warehouse conversions.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            114
          ]
        },
        {
          "word": "contingent",
          "phonetic": "/kənˈtɪn.dʒənt/",
          "meaning": "phụ thuộc vào điều kiện tiên quyết kèm theo (contingent upon)",
          "example": "Release of the second construction tranche remains contingent upon passing municipal fire drills.",
          "type": "adj",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            117
          ]
        },
        {
          "word": "ameliorate",
          "phonetic": "/əˈmiːl.jə.reɪt/",
          "meaning": "làm dịu bớt, cải thiện tình trạng bất lợi hoặc rủi ro kỹ thuật",
          "example": "Planting dense acoustic hedgerows along highway ramps can ameliorate late-night traffic noise.",
          "type": "verb",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            119
          ]
        },
        {
          "word": "ratify",
          "phonetic": "/ˈræt.ə.faɪ/",
          "meaning": "chính thức phê chuẩn, thông qua bằng biểu quyết cấp cao",
          "example": "Union delegates will meet next Friday to ratify the updated overnight shift agreement.",
          "type": "verb",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            122
          ]
        },
        {
          "word": "discrepancy",
          "phonetic": "/dɪˈskrep.ən.si/",
          "meaning": "sự sai lệch, chênh lệch số liệu giữa hai chứng từ đối chiếu",
          "example": "Accountants flagged a minor discrepancy between customs declarations and warehouse pallet counts.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            123
          ]
        },
        {
          "word": "expeditious",
          "phonetic": "/ˌek.spəˈdɪʃ.əs/",
          "meaning": "nhanh chóng, mau lẹ và hiệu quả trong xử lý thủ tục",
          "example": "Exporters credited the digital manifest system for expeditious border inspections during winter storms.",
          "type": "adj",
          "level": "hard",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            126
          ]
        },
        {
          "word": "recoup",
          "phonetic": "/rɪˈkuːp/",
          "meaning": "thu hồi lại khoản vốn hoặc chi phí đầu tư ban đầu",
          "example": "By hosting weekend trade workshops, the conference center expects to recoup remodeling costs swiftly.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            127,
            173
          ]
        },
        {
          "word": "imperative",
          "phonetic": "/ɪmˈper.ə.tɪv/",
          "meaning": "tối quan trọng, cấp thiết bắt buộc phải thực hiện",
          "example": "Regularly calibrating bridge load sensors is imperative before heavy autumn freight traffic peaks.",
          "type": "adj",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            130
          ]
        },
        {
          "word": "scrutinize",
          "phonetic": "/ˈskruː.tə.naɪz/",
          "meaning": "soi xét, thẩm định kỹ lưỡng từng chi tiết hồ sơ",
          "example": "Underwriters routinely scrutinize subcontractor safety logs before pricing commercial insurance policies.",
          "type": "verb",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            140
          ]
        },
        {
          "word": "covenant",
          "phonetic": "/ˈkʌv.ə.nənt/",
          "meaning": "điều khoản cam kết ràng buộc về tài chính hoặc ESG trong hợp đồng vay",
          "example": "Borrowers must maintain a minimum cash-reserve ratio under the syndicate's long-term debt covenant.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            196,
            197,
            198,
            199,
            200
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-850-t3-p5-inversion-subjunctive",
          "title": "Part 5 · Đảo ngữ Điều kiện, Thức Giả định & Liên từ Nâng cao",
          "pattern": "Đảo ngữ điều kiện loại 1–2–3 (trợ động từ đảo trước chủ ngữ) | Thức giả định (động từ nguyên mẫu V0 / be V3 sau chủ ngữ số ít) | Liên từ rút gọn trước cụm giới từ hoặc tính từ",
          "trapVi": "Ở dải điểm 850–990, đừng dịch từng thuật ngữ kỹ thuật dài mà hãy quan sát trực tiếp dạng động từ ngay sau chủ ngữ: thấy động từ nguyên mẫu không 'to' hoặc 'be + V3' sau chủ ngữ số ít thì nghĩ ngay đến thức giả định (sau động từ quy định bắt buộc hoặc liên từ phòng ngừa rủi ro) hoặc đảo ngữ điều kiện loại 1; thấy 'to V' kết hợp 'would' chốt đảo ngữ loại 2; thấy 'been V3' kết hợp 'would have V3' chốt đảo ngữ loại 3; đồng thời phân biệt rõ giới từ/liên từ rút gọn (đứng trước cụm từ) với liên từ đầy đủ (đứng trước mệnh đề S + V).",
          "example": "Were the port authority to close Berth Four unexpectedly, shipping agents would transfer containers to an alternate pier."
        },
        {
          "id": "toeic-850-t3-p67-cohesion-polysemy",
          "title": "Part 6 & Part 7 Đơn · Khóa Quy chiếu Hai chiều, Từ Đa nghĩa & Hàm ý",
          "pattern": "Tiền ngữ câu trước -> Câu chèn khớp đại từ chỉ định hai đầu -> Câu hệ quả liền sau | Từ đa nghĩa công sở (xét theo tân ngữ kỹ thuật) | Thành ngữ hàm ý trong trích dẫn",
          "trapVi": "Với câu chèn Part 6 và dạng [1]–[4] Part 7, cả ba phương án nhiễu thường mượn cùng nhóm từ vựng chuyên ngành; cách lọc nhanh nhất là khoanh tròn đại từ chỉ định hoặc mốc thời gian chuyển tiếp ở cả câu chèn lẫn câu đứng ngay sau chỗ trống để khóa mạch nhân quả hai chiều. Với câu từ đồng nghĩa trong ngữ cảnh và câu hỏi hàm ý thành ngữ, tuyệt đối không chọn nghĩa đen đời thường mà phải đối chiếu trực tiếp với tân ngữ kỹ thuật và câu giải thích đứng liền kề.",
          "example": "The safety panel imposed a strict inspection cutoff -> Those quarterly deadlines reduced equipment defects by thirty percent."
        },
        {
          "id": "toeic-850-t3-p7-crossdoc-math-filter",
          "title": "Part 7 Đôi & Ba · Lọc Đồng thời 3–4 Tiêu chí & Toán Đối chiếu 2 Bước",
          "pattern": "Bước 1: Lập bảng kiểm tra từng điều kiện loại trừ (giới hạn tải trọng, trần giá, lãi suất cố định, hạng mục không giảm giá) -> Bước 2: Chỉ áp chiết khấu hoặc đơn giá lên đúng nhóm hợp lệ",
          "trapVi": "Các cụm bài Đôi – Ba bậc C1 luôn gài hai bẫy chí mạng: (1) bẫy giảm giá chỉ áp dụng cho giá phòng hoặc vé chính nhưng loại trừ dịch vụ cộng thêm/tour tham quan; (2) bẫy bộ lọc AND nơi mỗi ứng viên sai đúng một điều kiện ẩn (vượt trần ngân sách, dùng lãi suất thả nổi, hoặc thiếu cổng kết nối chuẩn). Hãy tách riêng phần được giảm giá với phần nguyên giá trước khi cộng tổng.",
          "example": "Base passes discounted 10% (4 × EUR 500 × 0.90 = EUR 1,800) + 2 non-discounted workshop tickets (2 × EUR 90 = EUR 180) = EUR 1,980."
        }
      ]
    },
    "toeic-ai-450-t3-lc": {
      "topicTags": [
        "Lớp Học Mỹ Thuật & Dụng Cụ Vẽ",
        "Du Lịch Dã Ngoại & Bến Du Thuyền",
        "Tiệm Cà Phê & Nhà Hàng Gia Đình",
        "Xe Đạp Đô Thị, Giao Nhận & Trung Tâm Cộng Đồng"
      ],
      "grammarTags": [
        "Part 1: Phân biệt tranh tĩnh vật không có người (trạng thái, vị trí đồ vật) và tranh có người đang thực hiện hành động",
        "Part 2: Tỷ lệ 64% trực tiếp (16/25 câu) kết hợp 36% gián tiếp nhẹ (9/25 câu), gồm 2 câu hỏi đuôi, 2 câu hỏi phủ định và 2 câu trần thuật",
        "Part 3–4: Paraphrase nền tảng (register = sign up, at no extra cost = free), 3 câu ngụ ý đời thường và 5 bảng biểu đối chiếu 2 bước"
      ],
      "vocabHighlights": [
        {
          "word": "sketchbook",
          "phonetic": "/ˈsketʃbʊk/",
          "meaning": "cuốn sổ vẽ phác thảo",
          "example": "Nora carries a small spiral sketchbook whenever she travels by train.",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            1,
            16,
            72
          ]
        },
        {
          "word": "paintbrush",
          "phonetic": "/ˈpeɪntbrʌʃ/",
          "meaning": "cây cọ vẽ dùng trong hội họa",
          "example": "Remember to wash each paintbrush in warm water after class ends.",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            1,
            23,
            71,
            72,
            73
          ]
        },
        {
          "word": "hiker",
          "phonetic": "/ˈhaɪkər/",
          "meaning": "người đi bộ đường dài khám phá thiên nhiên",
          "example": "Every hiker should carry extra drinking water on sunny mountain paths.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            2,
            77
          ]
        },
        {
          "word": "marina",
          "phonetic": "/məˈriːnə/",
          "meaning": "bến du thuyền, bến neo đậu thuyền nhỏ",
          "example": "Small sailboats are lined up neatly along the calm harbor marina.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            3,
            13,
            35,
            56,
            68,
            69,
            70,
            83,
            84,
            85
          ]
        },
        {
          "word": "bicycle",
          "phonetic": "/ˈbaɪsɪkl/",
          "meaning": "xe đạp di chuyển trong thành phố",
          "example": "Commuting by bicycle saves time during busy morning traffic hours.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            4,
            10,
            25,
            38,
            39,
            40,
            50,
            51,
            52,
            74,
            83,
            86,
            87,
            88,
            95,
            96,
            97
          ]
        },
        {
          "word": "tablecloth",
          "phonetic": "/ˈteɪbəlklɔːθ/",
          "meaning": "khăn trải bàn ăn",
          "example": "The server spread a clean linen tablecloth across the round dining table.",
          "type": "noun",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            5
          ]
        },
        {
          "word": "saucer",
          "phonetic": "/ˈsɔːsər/",
          "meaning": "chiếc đĩa nhỏ lót dưới tách trà hoặc cà phê",
          "example": "Please place a metal spoon on the saucer beside each warm teacup.",
          "type": "noun",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            6
          ]
        },
        {
          "word": "watercolor",
          "phonetic": "/ˈwɔːtərkʌlər/",
          "meaning": "màu nước vẽ tranh",
          "example": "Many beginners enjoy painting bright garden flowers with simple watercolor sets.",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            7,
            32,
            33,
            34,
            65,
            66,
            67,
            72,
            92,
            93,
            94
          ]
        },
        {
          "word": "ferry",
          "phonetic": "/ˈferi/",
          "meaning": "phà chở hành khách qua sông hoặc ra đảo",
          "example": "Passengers lined up early at the pier to board the evening island ferry.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            9,
            68,
            69,
            70
          ]
        },
        {
          "word": "courier",
          "phonetic": "/ˈkʊriər/",
          "meaning": "nhân viên hoặc dịch vụ giao nhận bưu kiện nhanh",
          "example": "Our office hired a local courier to deliver signed contracts across town.",
          "type": "noun",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            17,
            38,
            39,
            40,
            86,
            87,
            88
          ]
        },
        {
          "word": "apron",
          "phonetic": "/ˈeɪprən/",
          "meaning": "tạp dề đeo khi nấu ăn hoặc vẽ tranh",
          "example": "Chefs and pottery students both wear an apron to keep their shirts clean.",
          "type": "noun",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            32,
            33,
            34
          ]
        },
        {
          "word": "vendor",
          "phonetic": "/ˈvendər/",
          "meaning": "người bán hàng, chủ gian hàng tại chợ phiên",
          "example": "Each local vendor arranged handmade soaps and candles on a small booth.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            44,
            45,
            46
          ]
        },
        {
          "word": "overlook",
          "phonetic": "/ˈoʊvərlʊk/",
          "meaning": "điểm ngắm cảnh trên cao; nhìn bao quát xuống dưới",
          "example": "Tourists paused at the stone overlook to photograph the quiet valley below.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            2,
            77,
            78,
            79,
            98,
            99,
            100
          ]
        },
        {
          "word": "helmet",
          "phonetic": "/ˈhelmɪt/",
          "meaning": "mũ bảo hiểm khi đi xe đạp hoặc làm việc",
          "example": "Wearing a properly fitted helmet protects riders on busy city bike lanes.",
          "type": "noun",
          "level": "easy",
          "topicTag": "health_service",
          "appearsInQuestions": [
            10,
            95,
            96,
            97
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-450-t3-p1-no-people",
          "title": "Part 1 nền tảng: Bẫy tranh tĩnh vật không có bóng người",
          "pattern": "Đồ vật + động từ chỉ vị trí tĩnh / bị động trạng thái ≠ Người + is/are V-ing / Vật + is/are being V3",
          "trapVi": "Khi bức ảnh hoàn toàn không có con người, loại ngay các phương án nhắc chủ ngữ chỉ người đang thao tác và cấu trúc bị động tiếp diễn (vốn diễn tả hành động đang do ai đó thực hiện, không phải trạng thái tĩnh). Tập trung nghe đúng vị trí và tư thế đặt của đồ vật.",
          "example": "A closed folder and a pair of glasses sit neatly beside a lamp."
        },
        {
          "id": "toeic-450-t3-p2-balanced",
          "title": "Part 2 mức 450–550: 64% Trực tiếp + 36% Gián tiếp nhẹ",
          "pattern": "Wh-question → Trả lời thẳng hoặc gợi ý hướng kiểm tra | Statement → Phản hồi hoặc giải pháp lịch sự",
          "trapVi": "Đừng chọn vội đáp án chỉ vì lặp lại từ vựng trong câu hỏi, và loại ngay Yes/No khi nghe câu hỏi Wh- hoặc câu hỏi lựa chọn có liên từ or. Với câu hỏi phủ định hoặc câu hỏi đuôi, chú ý từ nối Actually mở đầu cho lời đính chính lịch sự.",
          "example": "Didn't you email the updated schedule? → Actually, Sam sent it before lunch."
        },
        {
          "id": "toeic-450-t3-p34-graphics",
          "title": "Part 3–4 Đồ họa & Đổi từ: Bắt đúng mốc đối chiếu sang bảng",
          "pattern": "Audio nêu thời gian, vị trí lân cận hoặc thời lượng → Dóng hàng tương ứng trên bảng biểu để chọn tên mục hoặc giá tiền",
          "trapVi": "Trong các cụm có bảng biểu, người nói thường không đọc nguyên tên phương án đáp án mà nêu một thông tin phụ ở cột khác (như khung giờ, số giờ thuê hoặc công trình nằm ngay bên cạnh). Đọc lướt tiêu đề cột trước khi audio phát để dóng hàng thật nhanh.",
          "example": "Audio nhắc mốc thời gian 3:00 P.M. → Dóng cột giờ sang cột tên phòng hoặc điểm dừng tương ứng trên bảng."
        }
      ]
    },
    "toeic-ai-450-t3-rc": {
      "topicTags": [
        "Lớp học Mỹ thuật, Xưởng Gốm & Chợ phiên Thủ công",
        "Du lịch Dã ngoại, Công viên & Bến du thuyền",
        "Quán Cà phê, Nhà hàng Gia đình & Tiệc Văn phòng",
        "Xe đạp Đô thị, Giao nhận Địa phương & Trung tâm Cộng đồng"
      ],
      "grammarTags": [
        "Part 5 · 12 câu Từ loại (Danh – Động – Tính – Trạng) & 10 câu Ngữ pháp nền tảng (Thì, Giới từ, Đại từ, Liên từ, So sánh)",
        "Part 6 · Chèn câu theo mạch điều kiện kết quả, từ nối tương phản và cụm quy chiếu (This + danh từ)",
        "Part 7 · Đọc biên nhận, bảng giá, điều kiện miễn phí, câu NOT, Closest in meaning, Hàm ý & Chèn câu [1]–[4]"
      ],
      "vocabHighlights": [
        {
          "word": "reserve",
          "phonetic": "/rɪˈzɜːrv/",
          "meaning": "đặt trước chỗ ngồi, bàn ăn hoặc thuyền thuê",
          "example": "You should reserve a quiet study room online before the afternoon rush.",
          "type": "verb",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            103,
            176,
            177,
            178,
            179,
            180
          ]
        },
        {
          "word": "invoice",
          "phonetic": "/ˈɪn.vɔɪs/",
          "meaning": "hóa đơn thanh toán ghi rõ khoản tiền phải trả",
          "example": "Our office manager reviews every supplier invoice on Friday afternoon.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            107
          ]
        },
        {
          "word": "package",
          "phonetic": "/ˈpæk.ɪdʒ/",
          "meaning": "bưu kiện giao nhận hoặc gói dịch vụ trọn gói",
          "example": "The receptionist signed for a heavy package delivered by the morning courier.",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            112,
            176,
            177,
            178,
            179,
            180
          ]
        },
        {
          "word": "visitor",
          "phonetic": "/ˈvɪz.ɪ.tər/",
          "meaning": "khách tham quan công viên, triển lãm hoặc trung tâm",
          "example": "Every museum visitor receives an audio guide at the lobby counter.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            115,
            143,
            144,
            145,
            146,
            151
          ]
        },
        {
          "word": "ticket",
          "phonetic": "/ˈtɪk.ɪt/",
          "meaning": "vé đi phà, tàu xe hoặc vé vào cửa tham quan",
          "example": "Please show your paper or digital ticket before boarding the harbor boat.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            118,
            127,
            135,
            136,
            137,
            138
          ]
        },
        {
          "word": "deposit",
          "phonetic": "/dɪˈpɑː.zɪt/",
          "meaning": "khoản tiền đặt cọc giữ chỗ trước ngày sự kiện",
          "example": "The community hall requires a small deposit to hold a Saturday date.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            122
          ]
        },
        {
          "word": "brochure",
          "phonetic": "/broʊˈʃʊr/",
          "meaning": "tờ gấp quảng cáo liệt kê lịch trình và mức giá dịch vụ",
          "example": "Pick up a colorful brochure near the entrance to see all weekend tours.",
          "type": "noun",
          "level": "easy",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            127,
            162,
            163,
            164
          ]
        },
        {
          "word": "repair",
          "phonetic": "/rɪˈper/",
          "meaning": "sửa chữa thiết bị, xe cộ hoặc công trình hư hỏng",
          "example": "A neighborhood mechanic can repair a loose bicycle chain in ten minutes.",
          "type": "verb",
          "level": "easy",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            130,
            151,
            152,
            165,
            166,
            167
          ]
        },
        {
          "word": "inspect",
          "phonetic": "/ɪnˈspekt/",
          "meaning": "kiểm tra kỹ lưỡng thiết bị hoặc vật dụng an toàn",
          "example": "Park rangers inspect every wooden lookout tower before the spring season begins.",
          "type": "verb",
          "level": "easy",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            140,
            165,
            166,
            167
          ]
        },
        {
          "word": "discount",
          "phonetic": "/ˈdɪs.kaʊnt/",
          "meaning": "mức giảm giá, chiết khấu khi đặt sớm hoặc mua số lượng lớn",
          "example": "Students with a valid card get a ten percent discount at the campus cafe.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            139,
            140,
            141,
            142,
            149,
            150
          ]
        },
        {
          "word": "receipt",
          "phonetic": "/rɪˈsiːt/",
          "meaning": "biên nhận bán hàng sau khi thanh toán",
          "example": "Hold onto your store receipt in case you need to exchange an item later.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            149,
            150,
            190
          ]
        },
        {
          "word": "schedule",
          "phonetic": "/ˈskedʒ.uːl/",
          "meaning": "lịch hoạt động, thời gian biểu lớp học hoặc chuyến tàu",
          "example": "The swimming center posted its updated autumn schedule on the main door.",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            135,
            136,
            137,
            138,
            143,
            144
          ]
        },
        {
          "word": "deliver",
          "phonetic": "/dɪˈlɪv.ər/",
          "meaning": "giao hàng, chuyển thực phẩm hoặc bưu phẩm tận nơi",
          "example": "Local florists deliver fresh bouquets across the neighborhood before noon.",
          "type": "verb",
          "level": "easy",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            119,
            159,
            160,
            172,
            173,
            174
          ]
        },
        {
          "word": "confirmation",
          "phonetic": "/ˌkɑːn.fərˈmeɪ.ʃən/",
          "meaning": "thư hoặc giấy xác nhận đặt chỗ và thanh toán",
          "example": "Check your e-mail inbox for a booking confirmation right after submitting the form.",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            126,
            131,
            186,
            187,
            188,
            189
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-450-t3-p5-wordform-grammar",
          "title": "Part 5 · Chốt nhanh Từ loại & Giới từ thời gian trong 10 giây",
          "pattern": "a/the + Adj + N | V + O + Adv (-ly) | be/look + very + Adj | will + V-bare | at + giờ | during + cụm N | for + khoảng thời gian",
          "trapVi": "Với câu Từ loại, chỉ cần nhìn hai từ sát trước và sau chỗ trống để xác định loại từ, tránh dịch dài dòng gây mất giờ. Nhớ phân biệt cặp bẫy quen thuộc: during đi với cụm danh từ sự kiện, còn while đi với mệnh đề có động từ.",
          "example": "The instructor demonstrated every folding step patiently during the afternoon workshop."
        },
        {
          "id": "toeic-450-t3-p6-cohesion-signals",
          "title": "Part 6 · Ba tín hiệu khóa mạch cho câu Chèn câu",
          "pattern": "Điều kiện → kết quả xử lý (nếu đổi kế hoạch → hỗ trợ điều chỉnh) | Tương phản (However + ý trái chiều) | Quy chiếu (this/these + danh từ đã nêu)",
          "trapVi": "Đừng chọn câu chèn chỉ vì thấy có từ cùng chủ đề bài đọc. Luôn đọc liền một câu phía trước và một câu phía sau chỗ trống để bắt từ nối tương phản hoặc đại từ chỉ định nhằm chốt phương án khớp chặt mạch cả hai đầu.",
          "example": "The parcel counter shuts at 4:00 P.M. However, the self-service locker room remains accessible all night."
        },
        {
          "id": "toeic-450-t3-p7-insertion-implied",
          "title": "Part 7 Đơn · Mẹo giải câu Hàm ý Tin nhắn & Chèn câu [1]–[4]",
          "pattern": "Câu hàm ý tin nhắn: Nối tình huống câu trước + lời đáp câu trích dẫn | Câu chèn [1]–[4]: Bắt từ khóa lặp hoặc đại từ quy chiếu với câu liền trước",
          "trapVi": "Ở câu hỏi hàm ý trong chuỗi tin nhắn, nghĩa thật của câu nói ngắn luôn phụ thuộc vào tình huống mà người gửi vừa nêu ở tin nhắn liền trước. Với câu chèn [1]–[4], tuyệt đối không đặt câu chứa đại từ quy chiếu đứng trước câu giới thiệu khái niệm đó.",
          "example": "The hallway projector stopped working right before the briefing. -> \"No worries, I will bring the spare unit from Room 4.\""
        },
        {
          "id": "toeic-450-t3-p7-tables-waiver-math",
          "title": "Part 7 Đôi & Ba · Cộng tổng 2 bước & Kiểm tra Ngưỡng Miễn phí",
          "pattern": "Bước 1: Cập nhật số lượng mới nhất từ văn bản cuối -> Bước 2: Cộng giá các mục -> Bước 3: Kiểm tra ngưỡng miễn phí hoặc giảm giá đặt sớm",
          "trapVi": "Đề nhiều văn bản rất hay gài hai bẫy toán nhẹ: bẫy số lượng cũ chưa cập nhật ở văn bản giữa, và bẫy quên trừ ưu đãi nhóm hoặc quên miễn phí giao hàng khi tổng đơn vừa vượt ngưỡng quy định. Hãy kiểm tra dòng ghi chú cuối bảng giá trước khi chốt số tiền.",
          "example": "10 binders ($30) + 5 extra binders ($15) = 15 binders -> qualifies for free courier shipping ($0 fee)."
        }
      ]
    },
    "toeic-ai-600-t5-lc": {
      "topicTags": [
        "Tiệm Bánh Thủ Công & Chuỗi Giao Sỉ",
        "Nhà Sách Di Sản & Sự Kiện Văn Hóa",
        "Sân Hiên Nhà Hàng Ven Biển & Mái Che",
        "Không Gian Làm Việc Linh Hoạt & Thiết Kế Studio"
      ],
      "grammarTags": [
        "Part 1: Phân biệt cảnh tĩnh không người/ít người (cấu trúc trạng thái are piled / sit under) với hành động đang diễn ra (is V-ing / are being V3)",
        "Part 2: Cân bằng 56% trực tiếp (14/25) và 44% gián tiếp (11/25), gồm 3 câu hỏi đuôi, 2 câu phủ định và 3 câu trần thuật",
        "Part 3–4: Đối chiếu 5 bảng biểu/sơ đồ phương hướng Bắc–Nam–Đông–Tây, 2 hội thoại 3 người và 5 câu hỏi hàm ý theo ngữ cảnh"
      ],
      "vocabHighlights": [
        {
          "word": "sourdough",
          "phonetic": "/ˈsaʊ.ər.doʊ/",
          "meaning": "bánh mì men chua lên men tự nhiên",
          "example": "Many local cafes prefer sourdough bread for their toasted lunch sandwiches.",
          "type": "noun",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            7,
            28,
            32,
            33,
            34
          ]
        },
        {
          "word": "handrail",
          "phonetic": "/ˈhænd.reɪl/",
          "meaning": "tay vịn cầu thang an toàn",
          "example": "Please hold the metal handrail when walking down wet outdoor stairs.",
          "type": "noun",
          "level": "easy",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            4,
            59,
            60,
            61,
            80,
            81,
            82
          ]
        },
        {
          "word": "awning",
          "phonetic": "/ˈɔː.nɪŋ/",
          "meaning": "mái che bằng vải bạt trước hiên",
          "example": "Shop owners lowered the striped awning to block the bright midday sun.",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            6,
            9,
            44,
            45,
            46,
            56,
            57,
            58,
            77,
            78,
            79,
            95,
            96,
            97
          ]
        },
        {
          "word": "retractable",
          "phonetic": "/rɪˈtræk.tə.bəl/",
          "meaning": "có thể kéo ra hoặc thu gọn vào được",
          "example": "The stadium installed a retractable roof so concerts continue in the rain.",
          "type": "adj",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            56,
            57,
            58,
            77,
            78,
            79,
            95,
            96,
            97
          ]
        },
        {
          "word": "deposit",
          "phonetic": "/dɪˈpɑː.zɪt/",
          "meaning": "khoản tiền đặt cọc trước khi giao dịch",
          "example": "Customers must pay a small deposit to hold a private dining room.",
          "type": "noun",
          "level": "easy",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            32,
            33,
            34,
            44,
            45,
            46,
            92,
            93,
            94
          ]
        },
        {
          "word": "consignment",
          "phonetic": "/kənˈsaɪn.mənt/",
          "meaning": "lô hàng giao gửi theo hợp đồng",
          "example": "The morning consignment of coffee beans arrived carefully sealed in boxes.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            50,
            51,
            52
          ]
        },
        {
          "word": "invoice",
          "phonetic": "/ˈɪn.vɔɪs/",
          "meaning": "hóa đơn thanh toán thương mại",
          "example": "Accounting sent a revised invoice after correcting the shipping fee.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            1,
            14,
            50,
            51,
            52,
            65,
            66,
            67,
            83,
            84,
            85
          ]
        },
        {
          "word": "complimentary",
          "phonetic": "/ˌkɑːm.pləˈmen.tər.i/",
          "meaning": "miễn phí, được tặng kèm",
          "example": "Hotel guests receive a complimentary map of downtown walking routes.",
          "type": "adj",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            53,
            54,
            55,
            74,
            75,
            76,
            83,
            84,
            85,
            89,
            90,
            91,
            95,
            96,
            97
          ]
        },
        {
          "word": "sturdy",
          "phonetic": "/ˈstɜːr.di/",
          "meaning": "chắc chắn, bền bỉ khi sử dụng",
          "example": "We chose sturdy wooden crates to transport heavy ceramic tableware.",
          "type": "adj",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            19,
            74,
            75,
            76
          ]
        },
        {
          "word": "renovation",
          "phonetic": "/ˌren.əˈveɪ.ʃən/",
          "meaning": "công trình cải tạo, nâng cấp tòa nhà",
          "example": "The museum remained partly open during its six-month roof renovation.",
          "type": "noun",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            59,
            60,
            61,
            74,
            75,
            76
          ]
        },
        {
          "word": "inspector",
          "phonetic": "/ɪnˈspek.tər/",
          "meaning": "thanh tra viên kiểm định chất lượng và an toàn",
          "example": "A safety inspector checked every emergency exit before the grand opening.",
          "type": "noun",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            59,
            60,
            61
          ]
        },
        {
          "word": "workstation",
          "phonetic": "/ˈwɜːrk.steɪ.ʃən/",
          "meaning": "bàn hoặc vị trí làm việc có đủ thiết bị",
          "example": "Each shared workstation offers power outlets and an adjustable desk lamp.",
          "type": "noun",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            86,
            87,
            88
          ]
        },
        {
          "word": "calibration",
          "phonetic": "/ˌkæl.ɪˈbreɪ.ʃən/",
          "meaning": "quá trình hiệu chuẩn độ chính xác của máy móc",
          "example": "Regular calibration keeps commercial kitchen ovens at accurate temperatures.",
          "type": "noun",
          "level": "hard",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            98,
            99,
            100
          ]
        },
        {
          "word": "keycard",
          "phonetic": "/ˈkiː.kɑːrd/",
          "meaning": "thẻ từ ra vào tòa nhà hoặc phòng họp",
          "example": "Please tap your keycard against the reader beside the main glass door.",
          "type": "noun",
          "level": "easy",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            83,
            84,
            85
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-600-t5-p1-passive-state",
          "title": "Part 1 trung cấp: Phân biệt bị động trạng thái và bị động tiếp diễn",
          "pattern": "Vật + are piled / stand / sit / are fitted with ≠ Vật + is/are being V3",
          "trapVi": "Cấu trúc is/are being V3 mô tả một hành động ĐANG do ai đó trực tiếp thực hiện ngay lúc chụp ảnh (KHÔNG phải trạng thái tĩnh). Khi không thấy người thao tác vào đồ vật, hãy loại ngay dạng being V3 và ưu tiên động từ chỉ vị trí hoặc bị động trạng thái như are piled, sit under hay are fitted with.",
          "example": "Boxes of supplies are stacked neatly beside a glass storage door."
        },
        {
          "id": "toeic-600-t5-p2-indirect",
          "title": "Part 2 mức 600–700: Bắt tín hiệu trả lời gián tiếp lịch sự",
          "pattern": "Yes/No hoặc Tag Q → Bằng chứng / Chưa kiểm tra / Nhờ người khác | Choice (or) → Lý do loại 1 vế",
          "trapVi": "Ở mức trung cấp, nhiều câu trả lời đúng không bắt đầu bằng Yes/No mà nêu tiến độ (chưa kiểm tra hộp thư, đã để lại tin nhắn thoại), chỉ sang người phụ trách hoặc đính chính nhẹ bằng Actually. Cũng cần cảnh giác với các bẫy lặp từ và sai từ để hỏi (Who ≠ thời gian, Where ≠ số lượng).",
          "example": "Did the vendor confirm Friday's drop-off? → I just left them a voicemail."
        },
        {
          "id": "toeic-600-t5-p34-multi-filter",
          "title": "Part 3–4 Đồ họa & Hàm ý: Ghép 2 điều kiện và đọc câu liền kề",
          "pattern": "Audio nêu sức chứa/mức phí/tên phụ trách/phương hướng → Dóng bảng | Câu hỏi hàm ý → Đọc câu trước + câu đáp ngay sau",
          "trapVi": "Trong bài có sơ đồ hoặc bảng giá, hãy đọc lướt tiêu đề cột và hướng Bắc–Nam–Đông–Tây trước khi audio phát để khoanh nhanh đúng hàng bằng 2 dữ kiện (như số người + thiết bị, hoặc mức phí + khung giờ). Với câu hỏi ngụ ý, đáp án luôn nằm ở logic giữa câu ngay trước và phản ứng ngay sau câu trích dẫn.",
          "example": "Audio nêu ngân sách theo mức phí → Quét cột Fee để dóng sang khung giờ hoặc tên gói tương ứng."
        }
      ]
    },
    "toeic-ai-600-t5-rc": {
      "topicTags": [
        "Tiệm bánh Thủ công, Giao nhận Bán sỉ & Hóa đơn Ngũ cốc",
        "Nhà sách Di sản, Thư viện & Sự kiện Ra mắt Sách",
        "Nhà hàng Sân hiên Ven biển, Hội chợ Ẩm thực & Khách hàng Thân thiết",
        "Thiết kế Nội thất Studio, Văn phòng Linh hoạt & Chính sách Công tác"
      ],
      "grammarTags": [
        "Part 5 · 10 câu Từ loại + 10 câu Ngữ pháp B1+ (whereas, provided that, despite, Only after đảo ngữ, mệnh đề rút gọn, whose, consider + V-ing) + 10 Từ vựng thương mại",
        "Part 6 · Chèn câu hoàn chỉnh theo mạch thử mẫu, từ khóa quy chiếu, phương án thay thế và quy định đồ thất lạc",
        "Part 7 · Đối chiếu bảng giá và ngoại lệ giảm giá, ngưỡng miễn phí giao hàng, câu NOT, Đồng nghĩa ngữ cảnh, Ý định người viết, Suy luận & Chèn câu [1]–[4]"
      ],
      "vocabHighlights": [
        {
          "word": "itinerary",
          "phonetic": "/aɪˈtɪn.ə.rer.i/",
          "meaning": "lịch trình chi tiết chuyến đi hoặc sự kiện",
          "example": "Our travel agent sent a revised itinerary showing updated train departure times.",
          "type": "noun",
          "level": "medium",
          "topicTag": "travel_hotel",
          "appearsInQuestions": [
            109
          ]
        },
        {
          "word": "patron",
          "phonetic": "/ˈpeɪ.trən/",
          "meaning": "khách hàng quen, thực khách hoặc độc giả ghé thường xuyên",
          "example": "Every regular patron receives an invitation to the gallery preview night.",
          "type": "noun",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            112,
            196,
            197,
            198,
            199,
            200
          ]
        },
        {
          "word": "delegate",
          "phonetic": "/ˈdel.ə.ɡeɪt/",
          "meaning": "giao phó, phân công nhiệm vụ cho cộng sự",
          "example": "Strong supervisors delegate routine billing checks to trained junior staff.",
          "type": "verb",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            121
          ]
        },
        {
          "word": "reimburse",
          "phonetic": "/ˌriː.ɪmˈbɜːrs/",
          "meaning": "hoàn trả lại chi phí nhân viên đã chi hợp lệ",
          "example": "The finance office will reimburse approved parking receipts within ten business days.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            124,
            172,
            173,
            174,
            175
          ]
        },
        {
          "word": "eligible",
          "phonetic": "/ˈel.ɪ.dʒə.bəl/",
          "meaning": "đủ điều kiện hưởng ưu đãi hoặc quyền lợi",
          "example": "Part-time staff working twenty hours weekly are eligible for paid holiday leave.",
          "type": "adj",
          "level": "medium",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            127,
            153,
            154,
            155,
            176,
            177,
            178,
            179,
            180,
            196,
            197,
            198,
            199,
            200
          ]
        },
        {
          "word": "wholesale",
          "phonetic": "/ˈhoʊl.seɪl/",
          "meaning": "bán sỉ, bán buôn số lượng lớn cho đối tác",
          "example": "Local coffee roasters offer lower wholesale prices to cafés ordering weekly.",
          "type": "adj",
          "level": "medium",
          "topicTag": "dining_food",
          "appearsInQuestions": [
            131,
            132,
            133,
            134,
            149,
            150,
            159,
            160,
            161,
            181,
            182,
            183,
            184,
            185
          ]
        },
        {
          "word": "surcharge",
          "phonetic": "/ˈsɜːr.tʃɑːrdʒ/",
          "meaning": "khoản phụ phí thu thêm ngoài giá chuẩn",
          "example": "Same-day courier pickups carry a small evening surcharge after five o'clock.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            181,
            182,
            183,
            184,
            185
          ]
        },
        {
          "word": "backorder",
          "phonetic": "/ˈbækˌɔːr.dər/",
          "meaning": "tình trạng tạm hết hàng chờ nhập bổ sung",
          "example": "Because the ceramic lamp is on backorder, our supplier proposed a similar bronze model.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            191,
            192,
            193,
            194,
            195
          ]
        },
        {
          "word": "waive",
          "phonetic": "/weɪv/",
          "meaning": "miễn giảm một khoản phí hoặc điều kiện quy định",
          "example": "Banks often waive the monthly maintenance fee when accounts keep a minimum balance.",
          "type": "verb",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            181,
            182,
            183,
            184,
            185,
            191,
            192,
            193,
            194,
            195
          ]
        },
        {
          "word": "archivist",
          "phonetic": "/ˈɑːr.kə.vɪst/",
          "meaning": "nhân viên lưu trữ, bảo quản tài liệu và bản đồ cổ",
          "example": "The museum hired a trained archivist to catalog hundreds of fragile coastal maps.",
          "type": "noun",
          "level": "hard",
          "topicTag": "office_hr",
          "appearsInQuestions": [
            107
          ]
        },
        {
          "word": "stipend",
          "phonetic": "/ˈstaɪ.pend/",
          "meaning": "khoản trợ cấp chi phí cố định theo định kỳ",
          "example": "New remote engineers receive an annual stipend to upgrade their home lighting and chairs.",
          "type": "noun",
          "level": "hard",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            127
          ]
        },
        {
          "word": "acoustic",
          "phonetic": "/əˈkuː.stɪk/",
          "meaning": "thuộc về âm học, có khả năng tiêu âm hoặc cách âm",
          "example": "Soft acoustic panels along the hallway wall keep meeting conversations noticeably quieter.",
          "type": "adj",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            126,
            141,
            165,
            166,
            167,
            168,
            169,
            170,
            171,
            191,
            192,
            193,
            194,
            195
          ]
        },
        {
          "word": "modular",
          "phonetic": "/ˈmɑː.dʒə.lər/",
          "meaning": "dạng mô-đun có thể tháo lắp và sắp xếp linh hoạt",
          "example": "Our studio prefers modular shelving units that expand easily whenever new staff arrive.",
          "type": "adj",
          "level": "medium",
          "topicTag": "construction_tech",
          "appearsInQuestions": [
            128
          ]
        },
        {
          "word": "warranty",
          "phonetic": "/ˈwɔːr.ən.ti/",
          "meaning": "chế độ hoặc giấy bảo hành sửa chữa sản phẩm",
          "example": "Every commercial espresso machine sold by our dealer includes a three-year warranty.",
          "type": "noun",
          "level": "medium",
          "topicTag": "finance_shopping",
          "appearsInQuestions": [
            105
          ]
        }
      ],
      "preExamStructures": [
        {
          "id": "toeic-600-t5-p5-signals",
          "title": "Part 5 · Phân biệt cặp bẫy Liên từ/Giới từ & Đảo ngữ nhẹ",
          "pattern": "whereas / provided that + Clause | despite + Noun Phrase | Only after + ... + did + S + V-bare | N1 of N2 -> chia theo N1",
          "trapVi": "Kiểm tra ngay thành phần đứng sau chỗ trống có động từ chia thì hay chỉ là cụm danh từ để chốt cặp although/despite hoặc whereas/because of. Với câu đảo ngữ nhẹ bắt đầu bằng Only after, nhìn động từ sau chủ ngữ ở dạng nguyên mẫu hay phân từ hai để chọn đúng trợ động từ.",
          "example": "Only after reviewing the revised draft did the editor approve the print run."
        },
        {
          "id": "toeic-600-t5-p6-insertion",
          "title": "Part 6 · Nối mạch hai chiều cho câu Chèn câu hoàn chỉnh",
          "pattern": "Câu trước (hành động/tình huống) -> Câu chèn (cầu nối/quy chiếu/hệ quả) -> Câu sau (bước kế tiếp)",
          "trapVi": "Tránh bẫy chọn câu dài nhất hoặc câu có từ vựng nghe quen nhưng lệch mạch chủ đề. Hãy gạch chân đại từ chỉ định hoặc danh từ quy chiếu (instead, during the signing, unclaimed items) để khóa chặt cả hai đầu.",
          "example": "Morning deliveries include sample loaves. Please send your thoughts to your rep before finalizing next week's order."
        },
        {
          "id": "toeic-600-t5-p7-intent-insert",
          "title": "Part 7 Đơn · Giải mã câu Ý định người viết & Chèn câu [1]–[4]",
          "pattern": "Câu ý định: Nối câu trích dẫn với dòng tin nhắn liền trước | Câu chèn [1]–[4]: Tuyệt đối đặt cụm quy chiếu SAU câu giới thiệu khái niệm",
          "trapVi": "Những câu nói ngắn trong nhóm chat luôn mang nghĩa ẩn dựa trên vấn đề vừa nêu ở lượt nhắn trước đó. Khi gặp từ nối như Those funds hoặc each uploaded image, chỉ chọn vị trí ngay sau câu đã giới thiệu đúng khái niệm đó.",
          "example": "The spare key is finally back at the front desk. -> \"Great, let me know when it hits my inbox.\""
        },
        {
          "id": "toeic-600-t5-p7-crossdoc-math",
          "title": "Part 7 Đôi & Ba · Bẫy giảm giá giới hạn & Số liệu lệch giữa các tài liệu",
          "pattern": "Bước 1: Cập nhật số lượng mới -> Bước 2: Áp giảm giá ĐÚNG hạng mục được phép -> Bước 3: Kiểm tra lại ngưỡng miễn phí ship",
          "trapVi": "Rất hay có hai bẫy tinh vi trong đề nhiều văn bản: giảm giá chỉ áp dụng trên phí cơ bản chứ không giảm trên dịch vụ phụ, và khách hàng trong bài đánh giá nhớ sai mức quyền lợi so với bảng chính sách chính thức. Luôn tin bảng chính sách gốc thay vì lời kể cảm tính của khách.",
          "example": "Base fee ($300 with 10% weekday discount = $270) + extra lamp ($40, no discount) = $310."
        }
      ]
    }
  }
};
