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
  catalogVersion: '2026.12.22-2',
  updatedAt: '2026-12-22',
  totalExams: 60,
  totalMediaFiles: 1140,
  highlights: [
    'Tách riêng từng Test LaTeX chuẩn (ETS 2024 RC Test 1–10, ETS 2020 LC Test 1–10, Hackers 1000 Vol 3 Test 1–3, ETS 2022 RC, YBM 550/650/750)',
    'Hiển thị ảnh bìa sách thật (31 bìa PDF gốc) & gom nhóm theo cuốn sách có nút chọn Test 1–10',
    'Nạp sẵn Transcript Listening theo mốc thời gian (13 bộ JSON timecode) để Thầy Tấn Tài biết chính xác khúc audio đang phát',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
