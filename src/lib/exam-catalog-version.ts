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
  catalogVersion: '2026.12.27-4',
  updatedAt: '2026-12-27',
  totalExams: 83,
  totalMediaFiles: 1308,
  highlights: [
    'Chính thức chạm mốc 12 Bộ Đề Thực Chiến TOEIC Độc Quyền (24 đề · 2.400 câu hỏi, 100% nguyên bản đã qua Hội Đồng Thầy Cô Khảo Thí thẩm định mù độc lập): vừa bổ sung mới 2 bộ nâng cao 750–850 Bộ 3 và 850–990 Bộ 3',
    'Toàn bộ 2.400/2.400 lời giải tĩnh chuẩn 4 lớp (dịch ngữ cảnh, lý do + dẫn chứng soi trực tiếp trên đề, loại trừ 3 đáp án nhiễu, công thức Part 1–7 + nút lưu 1 chạm FSRS v5), 72 ảnh thực tế Part 1 & 12 file Audio MP3 4 giọng Mỹ·Anh·Úc·Canada liền mạch có Transcript mốc từng giây',
    'WordNest v3.2.0 tích hợp đầy đủ Cổng Giáo Viên/CLB, phòng TOEIC Speaking & Writing, Ngân hàng Đi chợ 367 câu có Mini-Part 7 & 50 Mini-Listening MP3',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
