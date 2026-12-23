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
  catalogVersion: '2026.12.23-3',
  updatedAt: '2026-12-23',
  totalExams: 60,
  totalMediaFiles: 1140,
  highlights: [
    'Tích hợp 4.900 đáp án chính thức từ sách gốc cho 49/51 bộ đề TOEIC (ETS 2019–2024 gồm đủ 10 đề ETS 2020 LC & 10 đề ETS 2024 RC, Sinagong 850/950, Hackers 2023–2025 & 1000 Book 2/3, YBM Vol 1–3 & 550–750)',
    'Hiển thị rõ huy hiệu trạng thái ngay trên danh sách đề: ✓ Đáp án sách / Chưa có đáp án / Chưa nạp LaTeX (tuyệt đối không dùng key AI đoán bừa)',
    'Vá rò rỉ thẻ XML <en> trong Speaking & Writing Studio và chặn đầu vào HTML/XSS tại /api/lookup',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
