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
  catalogVersion: '2026.12.22-3',
  updatedAt: '2026-12-22',
  totalExams: 60,
  totalMediaFiles: 1140,
  highlights: [
    '100% (60/60) đề thi trong thư viện đều đã có sẵn bản LaTeX chuẩn tĩnh — vào là làm bài ngay, không cần mở Drive',
    'Xóa hoàn toàn khu vực link Mở Drive ngoài; toàn bộ sách hiển thị bằng ảnh bìa thật & nút chọn Test 1–10',
    'Nạp sẵn Transcript Listening theo mốc thời gian cho Thầy Tấn Tài',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
