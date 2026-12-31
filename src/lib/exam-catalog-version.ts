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
  catalogVersion: '2026.12.31-2',
  updatedAt: '2026-12-31',
  totalExams: 87,
  totalMediaFiles: 1326,
  highlights: [
    'Bổ sung Bộ #14 Đề Thực Chiến độc quyền WordNest TOEIC 600–700 · Bộ 5 (LC + RC · 200 câu mới đã qua kiểm định độc lập): nâng tổng kho độc quyền lên 14 Bộ Đề Thực Chiến TOEIC (28 đề · 2.800 câu)',
    'Toàn bộ 2.800/2.800 lời giải tĩnh chuẩn 4 lớp (dịch ngữ cảnh, lý do + dẫn chứng nguyên văn tiếng Anh soi trực tiếp trên đề, loại trừ 3 đáp án nhiễu, công thức Part 1–7 + nút lưu 1 chạm FSRS v5), 84 ảnh thực tế Part 1 & 14 file Audio MP3 4 giọng chuẩn thời lượng <= 44 phút kèm Transcript mốc từng giây',
    'Phân bố đáp án A/B/C/D tự nhiên 0/28 cảnh báo (chuẩn cấu trúc đề thi thực tế), tích hợp cùng Ngân hàng Đi chợ 373 câu có Mini-Part 7 & 50 Mini-Listening MP3',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
