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
  catalogVersion: '2026.12.23-1',
  updatedAt: '2026-12-23',
  totalExams: 60,
  totalMediaFiles: 1140,
  highlights: [
    'Tách sạch 2 cột OCR cho toàn bộ 31 bộ đề TOEIC bị trộn (ETS 2026 RC/LC, ETS 2019–2024, YBM Vol 1–3, Hackers, Sinagong)',
    '100% (60/60) đề thi đạt chuẩn 0 trùng đáp án, 0 trộn câu hỏi, đủ 6/6 ảnh Part 1 thật',
    'Khôi phục 100% Gemini 3.5 AI thật (⚡ Flash ~1.7s / 🧠 Pro ~2.3s) hỗ trợ cả khóa AQ. và AIza...',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
