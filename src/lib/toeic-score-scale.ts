/**
 * Pure TOEIC Listening & Reading raw-to-scaled score converter (10–990),
 * CEFR level mapper (A1–C1), Listening–Reading balance analyzer,
 * and WordNest exam band recommender (450–550 / 600–700 / 750–850 / 850–990).
 */

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export type WordNestExamBand = '450-550' | '600-700' | '750-850' | '850-990';

export type ToeicBalanceStatus = 'balanced' | 'listening_stronger' | 'reading_stronger';

export interface CefrDescriptor {
  level: CefrLevel;
  labelVi: string;
  rangeLabel: string;
  summaryVi: string;
}

export interface WordNestBandRecommendation {
  band: WordNestExamBand;
  titleVi: string;
  targetDescriptionVi: string;
  suggestedActionVi: string;
}

export interface ToeicScoreResult {
  listeningRaw: number;
  readingRaw: number;
  totalRaw: number;
  listeningScaled: number;
  readingScaled: number;
  totalScaled: number;
  cefr: CefrDescriptor;
  balanceStatus: ToeicBalanceStatus;
  scoreDiff: number; // listeningScaled - readingScaled
  balanceAdviceVi: string;
  recommendation: WordNestBandRecommendation;
}

/**
 * Standard ETS-aligned TOEIC Listening conversion table (index = raw correct 0..100, value = scaled 5..495).
 * Monotonically non-decreasing, multiples of 5.
 */
export const TOEIC_LISTENING_SCALE: readonly number[] = [
  5, 5, 5, 5, 5, 5, 5, 10, 15, 20,
  25, 30, 35, 40, 45, 50, 55, 60, 65, 70,
  75, 80, 85, 90, 95, 100, 105, 110, 115, 120,
  125, 130, 135, 140, 145, 155, 160, 165, 170, 180,
  185, 190, 200, 205, 210, 220, 225, 230, 240, 245,
  255, 260, 265, 275, 280, 285, 295, 300, 305, 315,
  320, 325, 330, 335, 340, 345, 350, 360, 365, 370,
  375, 380, 385, 390, 395, 400, 405, 410, 415, 420,
  425, 430, 435, 440, 445, 450, 455, 460, 465, 470,
  475, 480, 485, 490, 495, 495, 495, 495, 495, 495,
  495,
] as const;

/**
 * Standard ETS-aligned TOEIC Reading conversion table (index = raw correct 0..100, value = scaled 5..495).
 * Monotonically non-decreasing, multiples of 5.
 */
export const TOEIC_READING_SCALE: readonly number[] = [
  5, 5, 5, 5, 5, 5, 5, 5, 5, 5,
  10, 15, 20, 25, 30, 35, 40, 45, 50, 55,
  60, 65, 70, 75, 80, 85, 90, 95, 100, 105,
  110, 115, 120, 125, 130, 135, 140, 145, 150, 155,
  160, 165, 175, 180, 185, 190, 195, 205, 210, 215,
  225, 230, 235, 240, 245, 255, 260, 265, 270, 275,
  285, 290, 295, 300, 305, 310, 320, 325, 330, 335,
  340, 345, 350, 355, 360, 365, 370, 375, 380, 385,
  390, 395, 400, 405, 410, 415, 420, 425, 430, 435,
  440, 445, 450, 455, 460, 465, 470, 475, 480, 490,
  495,
] as const;

function clampRaw(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function mapToeicTotalToCefr(totalScaled: number): CefrDescriptor {
  const score = Number.isFinite(totalScaled) ? totalScaled : 10;
  if (score >= 945) {
    return {
      level: 'C1',
      labelVi: 'Cao cấp (C1)',
      rangeLabel: '945 – 990 điểm',
      summaryVi: 'Sử dụng tiếng Anh linh hoạt, chính xác trong hầu hết bối cảnh công việc chuyên sâu và đàm phán quốc tế.',
    };
  }
  if (score >= 785) {
    return {
      level: 'B2',
      labelVi: 'Trung cao cấp (B2)',
      rangeLabel: '785 – 940 điểm',
      summaryVi: 'Tự tin làm việc trong môi trường doanh nghiệp đa quốc gia, xử lý tốt email, báo cáo và hội thoại nhanh.',
    };
  }
  if (score >= 550) {
    return {
      level: 'B1',
      labelVi: 'Trung cấp (B1)',
      rangeLabel: '550 – 780 điểm',
      summaryVi: 'Đạt chuẩn đầu ra của đa số trường đại học và đáp ứng tốt yêu cầu tuyển dụng văn phòng cơ bản.',
    };
  }
  if (score >= 225) {
    return {
      level: 'A2',
      labelVi: 'Cơ bản (A2)',
      rangeLabel: '225 – 545 điểm',
      summaryVi: 'Hiểu được các tình huống giao tiếp quen thuộc; cần củng cố từ vựng cốt lõi và nhịp nghe Part 1–2–5.',
    };
  }
  return {
    level: 'A1',
    labelVi: 'Sơ cấp (A1)',
    rangeLabel: '10 – 220 điểm',
    summaryVi: 'Giai đoạn xây nền phát âm, từ vựng nền tảng và cấu trúc câu đơn giản trước khi tăng tốc luyện đề.',
  };
}

export function recommendWordNestBand(totalScaled: number): WordNestBandRecommendation {
  if (totalScaled >= 850) {
    return {
      band: '850-990',
      titleVi: 'WordNest TOEIC 850–990',
      targetDescriptionVi: 'Tối ưu tốc độ Part 7 đa đoạn, bẫy suy luận Part 3–4 và từ vựng học thuật – doanh nghiệp nâng cao.',
      suggestedActionVi: 'Luyện bộ đề 850–990 kết hợp Sổ lỗi sai để khóa chặt mốc 900+.',
    };
  }
  if (totalScaled >= 700) {
    return {
      band: '750-850',
      titleVi: 'WordNest TOEIC 750–850',
      targetDescriptionVi: 'Bứt phá từ ngưỡng 700 lên 800+: rèn bắt ý chính Part 3–4 và tăng tốc đọc hiểu Part 7 dưới áp lực thời gian.',
      suggestedActionVi: 'Làm luân phiên LC & RC mốc 750–850 và ôn FSRS v5 mỗi ngày 15 phút.',
    };
  }
  if (totalScaled >= 550) {
    return {
      band: '600-700',
      titleVi: 'WordNest TOEIC 600–700',
      targetDescriptionVi: 'Vững chuẩn đầu ra 600–700+: gỡ sạch bẫy từ loại Part 5–6 và nâng độ chính xác nghe hội thoại ngắn.',
      suggestedActionVi: 'Bắt đầu với Đề Thực Chiến WordNest 600–700 và hỏi Cô My ngay ở các câu dễ nhầm.',
    };
  }
  return {
    band: '450-550',
    titleVi: 'WordNest TOEIC 450–550',
    targetDescriptionVi: 'Xây chắc điểm ăn chắc ở Part 1–2–5 và nạp 600 từ vựng TOEIC cốt lõi theo lịch nhắc FSRS v5.',
    suggestedActionVi: 'Làm thử miễn phí Bộ 1 (450–550) để đo điểm yếu từng Part và nhận lộ trình cá nhân.',
  };
}

export function convertToeicRawToScaled(
  listeningRawInput: number,
  readingRawInput: number
): ToeicScoreResult {
  const listeningRaw = clampRaw(listeningRawInput);
  const readingRaw = clampRaw(readingRawInput);
  const listeningScaled = TOEIC_LISTENING_SCALE[listeningRaw];
  const readingScaled = TOEIC_READING_SCALE[readingRaw];
  const totalScaled = listeningScaled + readingScaled;
  const scoreDiff = listeningScaled - readingScaled;

  let balanceStatus: ToeicBalanceStatus = 'balanced';
  let balanceAdviceVi =
    'Hai kỹ năng Nghe và Đọc đang khá cân bằng. Bạn có thể giữ nhịp luyện đều cả LC & RC để tăng tổng điểm ổn định.';

  if (scoreDiff > 35) {
    balanceStatus = 'listening_stronger';
    balanceAdviceVi = `Điểm Nghe đang cao hơn Đọc ${scoreDiff} điểm. Để tăng tổng điểm nhanh nhất, hãy ưu tiên ngữ pháp Part 5–6 và rèn kỹ thuật scan từ khóa Part 7.`;
  } else if (scoreDiff < -35) {
    balanceStatus = 'reading_stronger';
    balanceAdviceVi = `Điểm Đọc đang cao hơn Nghe ${Math.abs(scoreDiff)} điểm. Hãy bổ sung 10–15 phút nghe chép mỗi ngày và luyện bắt từ để hỏi Part 2–3–4 để kéo nhanh điểm Nghe.`;
  }

  return {
    listeningRaw,
    readingRaw,
    totalRaw: listeningRaw + readingRaw,
    listeningScaled,
    readingScaled,
    totalScaled,
    cefr: mapToeicTotalToCefr(totalScaled),
    balanceStatus,
    scoreDiff,
    balanceAdviceVi,
    recommendation: recommendWordNestBand(totalScaled),
  };
}

export interface ToeicReferenceRow {
  rawCorrect: number;
  listeningScaled: number;
  readingScaled: number;
  combinedIfEqual: number;
}

export const TOEIC_REFERENCE_MILESTONES: readonly ToeicReferenceRow[] = [
  10, 20, 30, 40, 50, 60, 65, 70, 75, 80, 85, 90, 95, 100,
].map((rawCorrect) => ({
  rawCorrect,
  listeningScaled: TOEIC_LISTENING_SCALE[rawCorrect],
  readingScaled: TOEIC_READING_SCALE[rawCorrect],
  combinedIfEqual: TOEIC_LISTENING_SCALE[rawCorrect] + TOEIC_READING_SCALE[rawCorrect],
}));
