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
  catalogVersion: '2026.12.26-4',
  updatedAt: '2026-12-26',
  totalExams: 69,
  totalMediaFiles: 1188,
  highlights: [
    'Phát hành trọn gói WordNest TOEIC 600–700 · Bộ 2 (200 câu mới hoàn toàn, 6 ảnh Part 1, Audio 4 giọng +0%, Transcript từng giây & 200/200 lời giải tĩnh tiếng Việt)',
    'Đạt mốc tròn 5 bộ TOEIC độc quyền WordNest (1.000/1.000 câu hỏi + 1.000 lời giải tĩnh 0đ API + 30 ảnh Part 1 + 5 bộ Audio 4 giọng)',
    'Tối ưu trải nghiệm tập trung 100% TOEIC cho đợt ra mắt đầu tiên (ẩn sạch bộ lọc IELTS rỗng, sẵn sàng mở lại Wave 2)',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
