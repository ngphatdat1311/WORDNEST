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
  catalogVersion: '2026.12.23-2',
  updatedAt: '2026-12-23',
  totalExams: 60,
  totalMediaFiles: 1140,
  highlights: [
    'Tích hợp 2.300 đáp án chính thức từ sách gốc cho 23 bộ đề (ETS 2024 LC & RC T1–T10, ETS 2021, ETS 2020 RC, ETS 2019, Hackers 2023–2025, YBM Vol 3 & 550–750)',
    'Tách sạch 2 cột OCR cho toàn bộ 31 bộ đề TOEIC bị trộn — 60/60 đề sạch 100%',
    'Khôi phục 100% Gemini 3.5 AI thật (⚡ Flash ~1.7s / 🧠 Pro ~2.3s) hỗ trợ cả khóa AQ. và AIza...',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
