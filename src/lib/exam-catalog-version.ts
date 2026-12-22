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
  catalogVersion: '2026.12.22-1',
  updatedAt: '2026-12-22',
  totalExams: 49,
  totalMediaFiles: 1140,
  highlights: [
    'Tích hợp trọn bộ ETS TOEIC 2019–2026 (LC + RC + Audio MP3 liên tục + Transcript)',
    'Bổ sung YBM Vol 1–3, YBM 550/650/750, Hackers 2023–2025, Hackers 1000 & Sinagong 850/950',
    'Bổ sung Complete IELTS 5.0–7.5 & Mindset for IELTS Foundation / 1 / 2 / 3 kèm Audio gốc',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
