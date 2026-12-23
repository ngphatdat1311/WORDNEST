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
  catalogVersion: '2026.12.23-4',
  updatedAt: '2026-12-23',
  totalExams: 59,
  totalMediaFiles: 1140,
  highlights: [
    'Tích hợp 4.900 đáp án chính thức từ sách gốc cho 49/51 bộ đề TOEIC (ETS 2019–2024, Sinagong 850/950, Hackers 2023–2025 & Book 2/3, YBM Vol 1–3 & 550–750)',
    'Đủ 59/59 bộ đề LaTeX sạch lỗi 2 cột OCR + 26/26 đề Listening đủ 6/6 ảnh Part 1 thật',
    'Cổng quản trị WordNest Admin độc lập + Cloudflare D1 (5GB miễn phí) + Đăng nhập nội bộ giữ nguyên dữ liệu cũ',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
