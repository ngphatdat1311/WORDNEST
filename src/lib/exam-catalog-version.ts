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
  catalogVersion: '2026.12.25-1',
  updatedAt: '2026-12-25',
  totalExams: 61,
  totalMediaFiles: 1148,
  highlights: [
    'Phát hành bộ đề đầu tiên mục "Đề AI biên soạn": WordNest AI TOEIC 450–550 · Bộ 1 (LC 100 câu 4 giọng US/UK/AU/CA tốc độ -4% + 6 ảnh Part 1 + Transcript mốc từng giây & RC 100 câu chuẩn form ETS)',
    'Cắt lại chuẩn 100% ảnh Part 1 (Q1–Q6) từ PDF gốc cho ETS TOEIC 2024 LC, YBM Vol 3 LC & YBM Vol 2 LC',
    'Nâng cấp Bảng Trắng Cô My AI & tối ưu Phòng Thi Mobile',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
