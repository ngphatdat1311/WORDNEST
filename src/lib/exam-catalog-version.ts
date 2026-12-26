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
  catalogVersion: '2026.12.26-1',
  updatedAt: '2026-12-26',
  totalExams: 63,
  totalMediaFiles: 1158,
  highlights: [
    'Ra mắt bộ đề thực chiến độc quyền thứ 2: WordNest TOEIC 600–700 · Bộ 1 (LC 100 câu 4 giọng chuẩn tốc độ +0% + 6 ảnh Part 1 + Transcript từng giây & RC 100 câu + 200/200 lời giải tiếng Việt chi tiết)',
    'Nạp trọn bộ 200/200 lời giải tĩnh tiếng Việt (0đ API) kèm công thức ngữ pháp & cảnh báo bẫy cho WordNest TOEIC 450–550 · Bộ 1',
    'Nâng cấp Phòng Thi tự lưu nháp chống mất bài, tối ưu Audio di động & nút Báo lỗi câu hỏi',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
