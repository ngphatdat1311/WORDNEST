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
  catalogVersion: '2026.12.24-2',
  updatedAt: '2026-12-24',
  totalExams: 59,
  totalMediaFiles: 1140,
  highlights: [
    'Cắt lại chuẩn 100% ảnh Part 1 (Q1–Q6) từ PDF gốc cho ETS TOEIC 2024 LC, YBM Vol 3 LC & YBM Vol 2 LC (sửa triệt để ảnh bìa/lệch)',
    'Dọn sạch 8 giáo trình IELTS (bỏ trang bản quyền & hộp trống), hỗ trợ lệnh \\url{} và sửa chuẩn câu Part 3/Part 5 trên ETS 2026 LC, ETS 2024 LC & RC Test 1',
    'Nâng cấp Bảng Trắng Thầy Tấn Tài AI (hỗ trợ bullet +, badge đáp án, trích dẫn nghiêng dễ đọc, bỏ khung lồng đôi) & tối ưu Phòng Thi Mobile',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
