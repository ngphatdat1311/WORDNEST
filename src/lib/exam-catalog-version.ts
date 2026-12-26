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
  catalogVersion: '2026.12.27-2',
  updatedAt: '2026-12-27',
  totalExams: 75,
  totalMediaFiles: 1268,
  highlights: [
    'Phát hành mới 3 Bộ Đề Thực Chiến TOEIC (600 câu, 100% nguyên bản đã qua Hội Đồng Thầy Cô Khảo Thí thẩm định mù độc lập): WordNest TOEIC 450–550 · Bộ 2, 750–850 · Bộ 2 và 850–990 · Bộ 2 (nâng tổng kho độc quyền lên 8 bộ · 1.600 câu)',
    'Mỗi bộ mới kèm trọn bộ 6 ảnh chụp thực tế Part 1, Audio MP3 4 giọng Mỹ·Anh·Úc·Canada liền mạch có Transcript mốc từng giây, 200 lời giải 4 lớp + bộ từ vựng Warmup khớp 100% mặt đề',
    'Kích hoạt dây chuyền sản xuất 2 Phiên độc lập (Xưởng Ra Đề ↔ Hội Đồng Thầy Cô) hướng tới mốc 50+ bộ đề thực chiến trước ngày ra mắt',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
