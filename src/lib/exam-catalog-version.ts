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
  catalogVersion: '2026.12.26-3',
  updatedAt: '2026-12-26',
  totalExams: 67,
  totalMediaFiles: 1178,
  highlights: [
    'Hoàn tất trọn bộ 4 cấp độ TOEIC độc quyền với WordNest TOEIC 850–990 · Bộ 1 (Xuất sắc C1 · tốc độ nghe +6%, 6 ảnh Part 1, Audio 4 giọng + Transcript từng giây & 200/200 lời giải tĩnh tiếng Việt)',
    'Phủ đủ 4 bậc lộ trình TOEIC 450–550 → 600–700 → 750–850 → 850–990 (800/800 câu kèm giải thích 0đ API & bộ Ôn trước khi thi)',
    'Nâng cấp Phòng Thi tự lưu nháp chống mất bài, tối ưu Audio di động & nút Báo lỗi câu hỏi',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
