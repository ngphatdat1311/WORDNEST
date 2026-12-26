export interface ExamCatalogManifest {
  catalogVersion: string;
  updatedAt: string;
  totalExams: number;
  totalMediaFiles: number;
  highlights: string[];
}

/**
 * Current bundled Exam Catalog version compiled into this build.
 * Bump both this constant and public/exams-manifest.json whenever Admin adds new exams!
 */
export const LOCAL_EXAM_CATALOG_MANIFEST: ExamCatalogManifest = {
  catalogVersion: '2026.12.27-3',
  updatedAt: '2026-12-27',
  totalExams: 79,
  totalMediaFiles: 1290,
  highlights: [
    'Chính thức chạm mốc 10 Bộ Đề Thực Chiến TOEIC Độc Quyền (20 đề · 2.000 câu hỏi, 100% nguyên bản đã qua Hội Đồng Thầy Cô Khảo Thí thẩm định mù độc lập): bổ sung mới 5 bộ 450–550 Bộ 2, 600–700 Bộ 3, 600–700 Bộ 4, 750–850 Bộ 2 và 850–990 Bộ 2',
    'Toàn bộ 2.000/2.000 lời giải tĩnh chuẩn 4 lớp (dịch ngữ cảnh, lý do + dẫn chứng soi trực tiếp trên đề, loại trừ 3 đáp án nhiễu, công thức Part 1–7 + nút lưu 1 chạm FSRS v5), 60 ảnh thực tế Part 1 & 10 file Audio MP3 4 giọng Mỹ·Anh·Úc·Canada liền mạch có Transcript mốc từng giây',
    'Phát hành WordNest v3.2.0 trọn bộ 6 đợt nâng cấp từ Chiến dịch Thực nghiệm 300 Người Dùng (Cổng Giáo Viên/CLB, phòng TOEIC Speaking & Writing, Ngân hàng Đi chợ 367 câu có Mini-Part 7 & 50 Mini-Listening MP3)',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
