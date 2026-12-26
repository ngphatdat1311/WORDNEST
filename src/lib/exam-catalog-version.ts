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
  catalogVersion: '2026.12.27-1',
  updatedAt: '2026-12-27',
  totalExams: 69,
  totalMediaFiles: 1238,
  highlights: [
    'Nâng cấp toàn bộ 1.000/1.000 lời giải tĩnh TOEIC lên chuẩn 4 lớp (ngữ cảnh, lý do & dẫn chứng soi trực tiếp trên đề, loại trừ đáp án nhiễu, công thức 100% Part 1–7 + nút lưu 1 chạm FSRS)',
    'Chuẩn hóa độ dài Part 7 bộ 600–700 Bộ 2, làm sạch 100% LaTeX escape & đồng bộ nhãn speaker [speaker1/2/3] và khớp 100% từ vựng Ôn nhanh Warmup kèm Mini-Quiz 60 giây',
    'Mở rộng Ngân hàng Đi chợ Tự lắp đề lên 367 câu (bổ sung 36 câu Mini-Part 7 + 50 câu Mini-Listening phát MP3 giọng người thật US/UK/AU/CA)',
  ],
};

export function compareCatalogVersions(remote: string, local: string): number {
  const a = String(remote || '').trim();
  const b = String(local || '').trim();
  if (!a || !b || a === b) return 0;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
