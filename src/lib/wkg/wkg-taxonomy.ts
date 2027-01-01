/**
 * WordNest Knowledge Graph (WKG) — 45-Code Detailed Trap Taxonomy & L1 Interference Matrix.
 * Pure TypeScript (safe for both client types and server runtime).
 * 100% backward-compatible with `TrapErrorCode` (E1–E9) in `mistake-fingerprint.ts`.
 */

import {
  classifyTrapErrorCode,
  type TrapErrorCode,
} from '../exam-tutor/mistake-fingerprint.ts';

export type DetailedTrapCode =
  | 'E1.1' | 'E1.2' | 'E1.3' | 'E1.4' | 'E1.5'
  | 'E2.1' | 'E2.2' | 'E2.3' | 'E2.4' | 'E2.5'
  | 'E3.1' | 'E3.2' | 'E3.3' | 'E3.4' | 'E3.5'
  | 'E4.1' | 'E4.2' | 'E4.3' | 'E4.4' | 'E4.5'
  | 'E5.1' | 'E5.2' | 'E5.3' | 'E5.4' | 'E5.5'
  | 'E6.1' | 'E6.2' | 'E6.3' | 'E6.4' | 'E6.5'
  | 'E7.1' | 'E7.2' | 'E7.3' | 'E7.4' | 'E7.5'
  | 'E8.1' | 'E8.2' | 'E8.3' | 'E8.4' | 'E8.5'
  | 'E9.1' | 'E9.2' | 'E9.3' | 'E9.4' | 'E9.5';

export interface WkgL1Pattern {
  id: string;
  /** Thói quen chuyển di tiêu cực từ tiếng Việt (L1 interference) */
  viHabitVi: string;
  /** Quy tắc chuẩn trong tiếng Anh */
  enRuleVi: string;
  /** Cặp đối chiếu ngắn gọn để học viên nhớ ngay */
  contrastPair: string;
  /** Hệ số cộng độ khó khởi tạo FSRS (0.2–1.8) */
  difficultyBoost: number;
}

export interface DetailedTrapDefinition {
  code: DetailedTrapCode;
  parentCode: TrapErrorCode;
  nameVi: string;
  fixFormulaVi: string;
  isListeningTrap: boolean;
  l1Pattern: WkgL1Pattern;
}

export const DETAILED_TRAP_CODES: readonly DetailedTrapCode[] = [
  'E1.1', 'E1.2', 'E1.3', 'E1.4', 'E1.5',
  'E2.1', 'E2.2', 'E2.3', 'E2.4', 'E2.5',
  'E3.1', 'E3.2', 'E3.3', 'E3.4', 'E3.5',
  'E4.1', 'E4.2', 'E4.3', 'E4.4', 'E4.5',
  'E5.1', 'E5.2', 'E5.3', 'E5.4', 'E5.5',
  'E6.1', 'E6.2', 'E6.3', 'E6.4', 'E6.5',
  'E7.1', 'E7.2', 'E7.3', 'E7.4', 'E7.5',
  'E8.1', 'E8.2', 'E8.3', 'E8.4', 'E8.5',
  'E9.1', 'E9.2', 'E9.3', 'E9.4', 'E9.5',
] as const;

const DETAILED_TRAP_CODE_SET = new Set<string>(DETAILED_TRAP_CODES);

export function isDetailedTrapCode(value: unknown): value is DetailedTrapCode {
  return typeof value === 'string' && DETAILED_TRAP_CODE_SET.has(value);
}

export function getParentTrapCode(code: DetailedTrapCode): TrapErrorCode {
  return code.slice(0, 2) as TrapErrorCode;
}

export const WKG_TRAP_TAXONOMY: Readonly<Record<DetailedTrapCode, DetailedTrapDefinition>> = {
  // =========================================================================
  // E1 — TỪ LOẠI (WORD FORM)
  // =========================================================================
  'E1.1': {
    code: 'E1.1',
    parentCode: 'E1',
    nameVi: 'Tính từ vs Trạng từ (-ly) bổ nghĩa Động từ/Tính từ',
    fixFormulaVi: 'Bổ nghĩa Danh từ/Linking Verb -> Tính từ; bổ nghĩa Động từ thường/Tính từ -> Trạng từ (-ly).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E1_1',
      viHabitVi: 'Tiếng Việt dùng chung một từ cho cả tính từ và trạng từ ("đọc cẩn thận", "làm nhanh"), nên hay chọn Adj thay vì Adv.',
      enRuleVi: 'Tiếng Anh tách bạch rõ: động từ thường và tính từ bắt buộc đi với trạng từ (-ly).',
      contrastPair: 'read carefully (Adv) ≠ read careful (Adj)',
      difficultyBoost: 0.7,
    },
  },
  'E1.2': {
    code: 'E1.2',
    parentCode: 'E1',
    nameVi: 'Danh từ chỉ người vs Danh từ chỉ vật/khái niệm',
    fixFormulaVi: 'Kiểm tra động từ hoặc mạo từ/số nhiều: chủ thể hành động dùng -er/-or/-ist/-ant; khái niệm dùng -tion/-ment/-ity.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E1_2',
      viHabitVi: 'Người Việt quen dịch theo nghĩa gốc tiếng Việt mà bỏ qua hậu tố chỉ người (-er/-ist) hay chỉ sự việc (-tion/-ment).',
      enRuleVi: 'Xác định danh từ đếm được chỉ người hay danh từ trừu tượng dựa trên động từ chính và ngữ cảnh.',
      contrastPair: 'applicant (người nộp đơn) ≠ application (đơn xin việc)',
      difficultyBoost: 0.9,
    },
  },
  'E1.3': {
    code: 'E1.3',
    parentCode: 'E1',
    nameVi: 'Đại từ nhân xưng, Sở hữu & Phản thân',
    fixFormulaVi: 'Trước Danh từ -> Tính từ sở hữu (our); đứng một mình -> Đại từ sở hữu (ours); chủ ngữ = tân ngữ -> -self/-selves.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E1_3',
      viHabitVi: 'Tiếng Việt dùng "của chúng tôi" cho mọi vị trí, không phân biệt có danh từ theo sau hay đứng độc lập.',
      enRuleVi: 'Tính từ sở hữu bắt buộc đứng trước danh từ; đại từ sở hữu thay thế cả cụm danh từ và không kèm danh từ.',
      contrastPair: 'our office (Adj sở hữu + N) ≠ ours (Đại từ sở hữu)',
      difficultyBoost: 0.6,
    },
  },
  'E1.4': {
    code: 'E1.4',
    parentCode: 'E1',
    nameVi: 'Tính từ phân từ chủ động (V-ing) vs bị động (V-ed)',
    fixFormulaVi: 'Tả bản chất/tác nhân gây ra -> V-ing; tả cảm xúc/trạng thái bị tác động -> V-ed.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E1_4',
      viHabitVi: 'Tiếng Việt dịch "thú vị" hay "hài lòng" không phân biệt chủ động hay bị tác động nên hay nhầm -ing/-ed.',
      enRuleVi: 'V-ing mô tả vật/sự việc gây tác động; V-ed mô tả người cảm nhận hoặc vật đã chịu tác động.',
      contrastPair: 'satisfied customers (V-ed) ≠ satisfying results (V-ing)',
      difficultyBoost: 1.0,
    },
  },
  'E1.5': {
    code: 'E1.5',
    parentCode: 'E1',
    nameVi: 'Danh từ ghép & Hậu tố từ loại nâng cao',
    fixFormulaVi: 'Kiểm tra cụm danh từ cố định (N1 + N2) và hậu tố tính từ (-ive/-able/-al) trước danh từ trung tâm.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E1_5',
      viHabitVi: 'Tiếng Việt đặt danh từ chính trước, từ bổ nghĩa sau ("bảo mật dữ liệu"), ngược trật tự tiếng Anh.',
      enRuleVi: 'Trong cụm danh từ tiếng Anh, danh từ chính luôn nằm cuối cùng; danh từ phụ đứng trước thường ở dạng số ít.',
      contrastPair: 'safety guidelines (N+N) ≠ safely guidelines (Adv+N)',
      difficultyBoost: 0.8,
    },
  },

  // =========================================================================
  // E2 — THÌ, BỊ ĐỘNG & HÒA HỢP CHỦ-VỊ
  // =========================================================================
  'E2.1': {
    code: 'E2.1',
    parentCode: 'E2',
    nameVi: 'Thì Quá khứ đơn vs Hiện tại hoàn thành',
    fixFormulaVi: 'Có mốc quá khứ cụ thể (last/ago/yesterday/in 2022) -> V-ed; có since/for/recently/so far -> have/has + V3.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E2_1',
      viHabitVi: 'Tiếng Việt đều dùng từ "đã" cho cả quá khứ chấm dứt lẫn việc kéo dài đến hiện tại.',
      enRuleVi: 'Quá khứ đơn dùng cho mốc đã khép lại; Hiện tại hoàn thành nối quá khứ với hiện tại.',
      contrastPair: 'opened last week (Past) ≠ has operated since 2020 (Perfect)',
      difficultyBoost: 0.9,
    },
  },
  'E2.2': {
    code: 'E2.2',
    parentCode: 'E2',
    nameVi: 'Thì Tương lai & Hiện tại đơn trong mệnh đề thời gian',
    fixFormulaVi: 'Trong mệnh đề when/before/after/as soon as/until nói về tương lai -> dùng Hiện tại đơn, KHÔNG dùng will.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E2_2',
      viHabitVi: 'Tiếng Việt nói "khi anh ấy sẽ đến", nên học viên hay chia "will" ngay sau when/before/until.',
      enRuleVi: 'Mệnh đề trạng ngữ chỉ thời gian và điều kiện loại 1 dùng Hiện tại đơn để diễn tả tương lai.',
      contrastPair: 'once the report arrives (Present) ≠ once it will arrive',
      difficultyBoost: 1.0,
    },
  },
  'E2.3': {
    code: 'E2.3',
    parentCode: 'E2',
    nameVi: 'Câu Bị động vs Chủ động & Phân từ rút gọn',
    fixFormulaVi: 'Kiểm tra sau chỗ trống có tân ngữ trực tiếp hay không: ngoại động từ thiếu tân ngữ -> Bị động (be + V3).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E2_3',
      viHabitVi: 'Tiếng Việt hay lược bỏ "được/bị" ("báo cáo nộp hôm nay"), dẫn đến quên cấu trúc be + V3 trong tiếng Anh.',
      enRuleVi: 'Chủ ngữ là vật chịu tác động với ngoại động từ không có tân ngữ theo sau bắt buộc dùng bị động.',
      contrastPair: 'The form must be submitted ≠ The form must submit',
      difficultyBoost: 1.1,
    },
  },
  'E2.4': {
    code: 'E2.4',
    parentCode: 'E2',
    nameVi: 'Hòa hợp Chủ ngữ – Động từ (Chủ ngữ phức)',
    fixFormulaVi: 'Gạch bỏ cụm giới từ/mệnh đề phụ xen giữa để tìm danh từ chủ ngữ thật; each/every + N số ít -> V số ít.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E2_4',
      viHabitVi: 'Tiếng Việt không chia động từ theo số ít/nhiều nên học viên dễ nhìn nhầm danh từ gần động từ nhất.',
      enRuleVi: 'Động từ luôn chia theo danh từ trung tâm của cụm chủ ngữ, không chia theo danh từ sau giới từ of/in/with.',
      contrastPair: 'The list of items IS ready ≠ The list of items ARE ready',
      difficultyBoost: 1.0,
    },
  },
  'E2.5': {
    code: 'E2.5',
    parentCode: 'E2',
    nameVi: 'Câu Điều kiện, Đảo ngữ & Giả định thức',
    fixFormulaVi: 'Đảo ngữ loại 1: Should + S + V; loại 2: Were + S; loại 3: Had + S + V3; suggest/require + that + S + V-inf.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E2_5',
      viHabitVi: 'Tiếng Việt không có đảo ngữ điều kiện và giả định thức, nên dễ nhầm Should/Had đầu câu thành câu hỏi.',
      enRuleVi: 'Should/Were/Had đứng đầu mệnh đề điều kiện thay cho If; động từ sau that-clause của recommend/insist luôn nguyên mẫu.',
      contrastPair: 'Should you need help (= If you need) ≠ If should you need',
      difficultyBoost: 1.5,
    },
  },

  // =========================================================================
  // E3 — GIỚI TỪ, LIÊN TỪ & MỆNH ĐỀ QUAN HỆ
  // =========================================================================
  'E3.1': {
    code: 'E3.1',
    parentCode: 'E3',
    nameVi: 'Giới từ chỉ thời gian & địa điểm (in/on/at/by/until)',
    fixFormulaVi: 'at + giờ; on + thứ/ngày/thứ+buổi; in + tháng/năm/buổi; by + hạn chót; until + kéo dài liên tục đến mốc.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E3_1',
      viHabitVi: 'Tiếng Việt dùng chung chữ "vào" ("vào sáng thứ Hai", "vào 9 giờ") nên rất dễ nhầm in/on/at và by/until.',
      enRuleVi: 'Hễ có tên thứ hoặc ngày cụ thể (Monday morning) phải dùng ON; hạn chót hành động đơn lẻ dùng BY.',
      contrastPair: 'on Monday morning ≠ in Monday morning | submit by Friday ≠ until Friday',
      difficultyBoost: 0.9,
    },
  },
  'E3.2': {
    code: 'E3.2',
    parentCode: 'E3',
    nameVi: 'Liên từ (+ S+V) vs Giới từ (+ Cụm Danh từ)',
    fixFormulaVi: 'Sau chỗ trống có S+V -> chọn Liên từ (although/because/while); chỉ có Cụm N/V-ing -> chọn Giới từ (despite/because of/during).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E3_2',
      viHabitVi: 'Tiếng Việt dịch "mặc dù" hay "vì" giống hệt nhau bất kể phía sau là cụm từ hay cả câu.',
      enRuleVi: 'Cấu trúc theo sau quyết định từ loại: Liên từ cần mệnh đề đầy đủ (S+V), Giới từ chỉ nhận cụm danh từ/V-ing.',
      contrastPair: 'despite the rain (Prep+N) ≠ although it rained (Conj+S+V)',
      difficultyBoost: 1.1,
    },
  },
  'E3.3': {
    code: 'E3.3',
    parentCode: 'E3',
    nameVi: 'Đại từ quan hệ & Trạng từ quan hệ (who/whose/which/where)',
    fixFormulaVi: 'Chỉ người làm S -> who; chỉ sở hữu + N -> whose; chỉ vật -> which; thay cho in/at which (mệnh đề sau đủ S+V+O) -> where.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E3_3',
      viHabitVi: 'Thấy danh từ chỉ địa điểm đứng trước là chọn ngay "where" mà quên kiểm tra mệnh đề sau có thiếu tân ngữ không.',
      enRuleVi: 'Nếu mệnh đề sau thiếu chủ ngữ hoặc tân ngữ cho động từ, phải dùng which/that kể cả khi danh từ trước là địa điểm.',
      contrastPair: 'the office which we renovated ≠ the office where we work',
      difficultyBoost: 1.2,
    },
  },
  'E3.4': {
    code: 'E3.4',
    parentCode: 'E3',
    nameVi: 'Liên từ tương quan & Chuyển tiếp logic',
    fixFormulaVi: 'Nhớ cặp cố định: both...and, either...or, neither...nor, not only...but also, whether...or; kiểm tra quan hệ tương phản/điều kiện.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E3_4',
      viHabitVi: 'Dịch từng từ rời rạc theo tiếng Việt ("cả... hoặc...", "không những... và...") làm sai cặp liên từ cố định.',
      enRuleVi: 'Liên từ tương quan đi theo cặp bất biến và hai vế nối nhau phải song song về từ loại.',
      contrastPair: 'either A or B / neither A nor B ≠ either A and B',
      difficultyBoost: 1.0,
    },
  },
  'E3.5': {
    code: 'E3.5',
    parentCode: 'E3',
    nameVi: 'Cụm giới từ cố định theo Động từ/Tính từ',
    fixFormulaVi: 'Học trọn cụm: comply with, responsible for, familiar with, eligible for, look forward to + V-ing, attend + N (không giới từ).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E3_5',
      viHabitVi: 'Ghép giới từ theo nghĩa tiếng Việt ("tham dự vào" -> attend to, "thảo luận về" -> discuss about).',
      enRuleVi: 'Ngoại động từ như attend, discuss, contact, mention đi trực tiếp với tân ngữ; cụm cố định tuân theo giới từ gốc.',
      contrastPair: 'attend the workshop (∅) ≠ attend to the workshop',
      difficultyBoost: 1.1,
    },
  },

  // =========================================================================
  // E4 — TỪ VỰNG & COLLOCATION DỄ NHẦM
  // =========================================================================
  'E4.1': {
    code: 'E4.1',
    parentCode: 'E4',
    nameVi: 'Collocation thương mại cố định',
    fixFormulaVi: 'Ghép đúng động từ/tính từ đi cặp chuẩn TOEIC: meet a deadline, routine maintenance, reach an agreement, file a complaint.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E4_1',
      viHabitVi: 'Dịch từng chữ từ tiếng Việt ("làm cuộc hẹn" -> do an appointment thay vì make an appointment).',
      enRuleVi: 'Collocation tiếng Anh là tổ hợp cố định theo thói quen bản xứ, không thể thay thế bằng từ đồng nghĩa bất kỳ.',
      contrastPair: 'meet a deadline / routine maintenance ≠ catch a deadline',
      difficultyBoost: 1.0,
    },
  },
  'E4.2': {
    code: 'E4.2',
    parentCode: 'E4',
    nameVi: 'Từ dễ nhầm nghĩa & gần mặt chữ (Confusable Words)',
    fixFormulaVi: 'Phân biệt cặp kinh điển: economic/economical, affect/effect, ensure/insure, complimentary/complementary, rise/raise.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E4_2',
      viHabitVi: 'Nhìn lướt mặt chữ giống nhau và gán chung một nghĩa tiếng Việt dẫn đến chọn nhầm từ cùng gốc.',
      enRuleVi: 'Kiểm tra cả sắc thái nghĩa lẫn ngoại/nội động từ của các cặp từ gần âm, gần chính tả.',
      contrastPair: 'complimentary (miễn phí) ≠ complementary (bổ sung)',
      difficultyBoost: 1.3,
    },
  },
  'E4.3': {
    code: 'E4.3',
    parentCode: 'E4',
    nameVi: 'Cụm động từ (Phrasal Verbs)',
    fixFormulaVi: 'Hiểu nghĩa nguyên cụm: put off (hoãn), turn down (từ chối), carry out (thực hiện), call off (hủy), look into (điều tra).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E4_3',
      viHabitVi: 'Tách nghĩa động từ và tiểu từ riêng lẻ để đoán nghĩa theo nghĩa đen thay vì học nghĩa thành ngữ của cụm.',
      enRuleVi: 'Phrasal verb mang nghĩa mới hoàn toàn khác nghĩa đen từng thành phần.',
      contrastPair: 'put off (hoãn lại) ≠ put on (mặc vào) ≠ call off (hủy bỏ)',
      difficultyBoost: 1.2,
    },
  },
  'E4.4': {
    code: 'E4.4',
    parentCode: 'E4',
    nameVi: 'Từ vựng đúng ngữ cảnh văn phòng & dịch vụ',
    fixFormulaVi: 'Đọc cả chủ ngữ và tân ngữ xung quanh chỗ trống để chọn từ khớp trường nghĩa nghiệp vụ (HR, tài chính, logistics).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E4_4',
      viHabitVi: 'Chỉ nhớ 1 nghĩa phổ thông nhất của từ và bỏ qua nghĩa chuyên ngành công sở trong TOEIC.',
      enRuleVi: 'Một từ tiếng Anh có nhiều nghĩa theo ngữ cảnh (address = giải quyết, board = lên tàu/ban giám đốc, reserve = đặt chỗ).',
      contrastPair: 'address a concern (giải quyết) ≠ address (địa chỉ)',
      difficultyBoost: 0.9,
    },
  },
  'E4.5': {
    code: 'E4.5',
    parentCode: 'E4',
    nameVi: 'Sắc thái từ vựng nâng cao & Văn phong trang trọng',
    fixFormulaVi: 'Phân biệt mức độ chắc chắn/trang trọng: tentative (tạm thời), mandatory (bắt buộc), comprehensive (toàn diện), adjacent (liền kề).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E4_5',
      viHabitVi: 'Nhầm lẫn các từ gần nghĩa khi dịch sang tiếng Việt cùng một cụm từ chung chung.',
      enRuleVi: 'Chọn từ khớp chính xác sắc thái logic của câu (ví dụ: tạm thời vs vĩnh viễn, bắt buộc vs tự nguyện).',
      contrastPair: 'tentative schedule (dự kiến) ≠ permanent schedule (cố định)',
      difficultyBoost: 1.4,
    },
  },

  // =========================================================================
  // E5 — BẪY ĐỒNG ÂM & LẶP TỪ (LISTENING PART 1–2)
  // =========================================================================
  'E5.1': {
    code: 'E5.1',
    parentCode: 'E5',
    nameVi: 'Part 1 — Bẫy đồ vật nền & Sai hành động thực tế',
    fixFormulaVi: 'Nghe thật kỹ Động từ chính (V-ing): đúng đồ vật xuất hiện trong ảnh nhưng sai động tác của tay/người -> LOẠI ngay.',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E5_1',
      viHabitVi: 'Nghe thấy tên đồ vật có thật trong ảnh (coffee cup, table) là vội chọn ngay mà bỏ qua động từ chính.',
      enRuleVi: 'Part 1 tả người luôn lấy động từ hành động thực tế (typing, wiping, inspecting) làm tiêu chí đúng/sai quyết định.',
      contrastPair: 'typing on laptop ≠ drinking from coffee cup (đồ vật nền)',
      difficultyBoost: 0.8,
    },
  },
  'E5.2': {
    code: 'E5.2',
    parentCode: 'E5',
    nameVi: 'Part 1 — Bẫy Bị động đang diễn ra (is being V3) vs Trạng thái',
    fixFormulaVi: 'Tranh không có người mà nghe "is/are being + V3" -> LOẠI ngay; tranh tĩnh dùng "is/are + V3" hoặc "has been + V3".',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E5_2',
      viHabitVi: 'Không nghe rõ âm yếu "being" nối giữa is/are và V3, nhầm giữa hành động đang diễn ra và trạng thái đã bày sẵn.',
      enRuleVi: 'be + being + V3 bắt buộc phải có người đang thực hiện hành động ngay trong bức ảnh.',
      contrastPair: 'Chairs are arranged (trạng thái) ≠ Chairs are being arranged (cần có người)',
      difficultyBoost: 1.3,
    },
  },
  'E5.3': {
    code: 'E5.3',
    parentCode: 'E5',
    nameVi: 'Part 2 — Bẫy đồng âm & Lặp từ khóa (Sound-alike / Repetition)',
    fixFormulaVi: 'Cảnh giác cao độ với đáp án lặp y nguyên 1 từ khóa trong câu hỏi hoặc chứa từ phát âm gần giống (copy/coffee, check/desk).',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E5_3',
      viHabitVi: 'Não người học có xu hướng bám vào từ quen tai vừa nghe được trong câu hỏi và chọn đáp án lặp lại từ đó.',
      enRuleVi: 'Trong Part 2, 85% đáp án lặp lại y hệt từ khóa hoặc chơi chữ đồng âm là bẫy nhiễu.',
      contrastPair: 'Room 3? -> "At three o\'clock" (BẪY lặp số 3) ≠ "Down the hall"',
      difficultyBoost: 1.1,
    },
  },
  'E5.4': {
    code: 'E5.4',
    parentCode: 'E5',
    nameVi: 'Part 2 — Nhầm từ để hỏi Wh- (Who/Where/When/Why/How)',
    fixFormulaVi: 'Khóa chặt 2 âm đầu tiên của câu hỏi: Who->người/phòng ban, Where->vị trí, When->thời gian, Why->lý do, How long->khoảng thời gian.',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E5_4',
      viHabitVi: 'Mất tập trung 0.5 giây đầu làm lỡ từ để hỏi (Where vs When, Who vs How) rồi đoán theo phần đuôi câu.',
      enRuleVi: 'Từ để hỏi đứng đầu câu quyết định loại thông tin bắt buộc của câu trả lời; câu hỏi Wh- không trả lời bằng Yes/No.',
      contrastPair: 'Where is the meeting? ≠ When is the meeting?',
      difficultyBoost: 0.8,
    },
  },
  'E5.5': {
    code: 'E5.5',
    parentCode: 'E5',
    nameVi: 'Part 2 — Câu trả lời gián tiếp, Câu hỏi đuôi & Trần thuật',
    fixFormulaVi: 'Đáp án đúng có thể né trả lời thẳng ("I haven\'t checked yet", "Ask Sarah"); dùng phương pháp loại trừ 2 đáp án sai rõ ràng.',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E5_5',
      viHabitVi: 'Mong đợi câu trả lời trực tiếp chuẩn sách giáo khoa (Where -> tên địa điểm), nên loại nhầm câu trả lời gián tiếp tự nhiên.',
      enRuleVi: 'TOEIC Part 2 hiện đại ưu tiên phản hồi giao tiếp thực tế: chuyển trách nhiệm, hỏi ngược lại hoặc báo chưa biết.',
      contrastPair: 'When does it start? -> "Let me check the agenda." (ĐÚNG gián tiếp)',
      difficultyBoost: 1.4,
    },
  },

  // =========================================================================
  // E6 — CHUYỂN Ý & SUY LUẬN HỘI THOẠI (LISTENING PART 3–4)
  // =========================================================================
  'E6.1': {
    code: 'E6.1',
    parentCode: 'E6',
    nameVi: 'Part 3–4 — Xác định mục đích, vai trò & bối cảnh mở đầu',
    fixFormulaVi: 'Đọc trước 3 câu hỏi; thông tin về nghề nghiệp, địa điểm, mục đích cuộc gọi gần như luôn nằm trong 2 lượt thoại đầu.',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E6_1',
      viHabitVi: 'Nghe từng từ rời rạc mà không ghép từ khóa bối cảnh ("front desk" -> receptionist, "receipt/exchange" -> retail store).',
      enRuleVi: 'Câu hỏi bối cảnh hiếm khi nói thẳng chức danh mà dùng từ vựng đặc trưng nghề nghiệp để suy ra vai trò.',
      contrastPair: 'front desk -> receptionist | boarding pass -> airport',
      difficultyBoost: 0.9,
    },
  },
  'E6.2': {
    code: 'E6.2',
    parentCode: 'E6',
    nameVi: 'Part 3–4 — Bẫy chuyển ý & Đổi kế hoạch phút chót',
    fixFormulaVi: 'Bật cảnh báo khi nghe "but, actually, however, instead, unfortunately" — đáp án đúng nằm ở thông tin SAU từ chuyển ý.',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E6_2',
      viHabitVi: 'Chốt ngay phương án vừa nghe thấy ở vế đầu mà không đợi người nói đính chính ở vế sau.',
      enRuleVi: 'Thông tin đầu thường là kế hoạch cũ bị hủy; quyết định cuối cùng xuất hiện ngay sau tín hiệu đối lập.',
      contrastPair: 'We planned for Tuesday, BUT we moved it to Thursday -> Thursday',
      difficultyBoost: 1.3,
    },
  },
  'E6.3': {
    code: 'E6.3',
    parentCode: 'E6',
    nameVi: 'Part 3–4 — Suy luận ý định câu trích dẫn (Speaker Intention)',
    fixFormulaVi: 'Đừng dịch nghĩa đen câu trong ngoặc kép — nghe 1 câu trước và 1 câu sau để hiểu mục đích (từ chối khéo, đồng ý, nhắc nhở, bất ngờ).',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E6_3',
      viHabitVi: 'Dịch sát nghĩa đen câu trích dẫn sang tiếng Việt nên rơi vào bẫy đáp án lặp nghĩa bề mặt.',
      enRuleVi: 'Câu hỏi "What does the speaker mean when he says..." luôn kiểm tra hàm ý giao tiếp đặt trong ngữ cảnh liền kề.',
      contrastPair: '"That\'s quite a drive" -> Ý chê đường xa / ngại đi (không phải hỏi đường)',
      difficultyBoost: 1.5,
    },
  },
  'E6.4': {
    code: 'E6.4',
    parentCode: 'E6',
    nameVi: 'Part 3–4 — Kết hợp bài nghe với Bảng biểu / Sơ đồ (Graphic)',
    fixFormulaVi: 'Soi cột/nhãn trên bảng trước khi nghe; nghe chi tiết gợi ý ở cột A để tra chéo sang cột B làm đáp án.',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E6_4',
      viHabitVi: 'Chỉ chờ nghe đúng chữ nằm trong đáp án (A–D) thay vì nghe thông tin ở cột bên cạnh để đối chiếu chéo.',
      enRuleVi: 'Bài nghe thường đọc tên cột 1 (ví dụ: ngày/tầng/giá), còn 4 đáp án A–D là dữ liệu tương ứng ở cột 2.',
      contrastPair: 'Nghe "the $45 package" -> Tra bảng ra "Standard Plan"',
      difficultyBoost: 1.3,
    },
  },
  'E6.5': {
    code: 'E6.5',
    parentCode: 'E6',
    nameVi: 'Part 3–4 — Hành động tiếp theo & Bẫy bắt từ khóa rời rạc',
    fixFormulaVi: 'Xác định rõ AI làm việc gì (người nam vs người nữ) và nghe các mẫu gợi ý: "I\'ll...", "Could you...", "Why don\'t we...".',
    isListeningTrap: true,
    l1Pattern: {
      id: 'L1_E6_5',
      viHabitVi: 'Nghe thấy hành động có nhắc trong bài nhưng nhầm lẫn giữa việc người nam làm và việc người nữ làm.',
      enRuleVi: 'Phân biệt rõ vai trò người nói (Man vs Woman) khi trả lời câu hỏi "What will the woman/man do next?".',
      contrastPair: 'Man: "I\'ll print it" ≠ Woman: "I\'ll email the client"',
      difficultyBoost: 1.1,
    },
  },

  // =========================================================================
  // E7 — MẠCH VĂN & ĐIỀN CÂU (PART 6)
  // =========================================================================
  'E7.1': {
    code: 'E7.1',
    parentCode: 'E7',
    nameVi: 'Part 6 — Điền câu liên kết mạch văn (Sentence Insertion)',
    fixFormulaVi: 'Đọc câu liền trước và liền sau chỗ trống; tìm từ nối, chủ thể lặp lại hoặc chuỗi nhân-quả khớp cả 2 đầu.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E7_1',
      viHabitVi: 'Chỉ đọc câu đứng trước chỗ trống để chọn câu có vẻ hợp lý, bỏ qua manh mối ràng buộc ở câu đứng sau.',
      enRuleVi: 'Câu chèn đúng phải đóng vai trò cầu nối liền mạch giữa ý trước và ý sau, đặc biệt khớp đại từ quy chiếu.',
      contrastPair: 'Câu trước: vấn đề -> Câu chèn: giải pháp -> Câu sau: kết quả của giải pháp đó',
      difficultyBoost: 1.4,
    },
  },
  'E7.2': {
    code: 'E7.2',
    parentCode: 'E7',
    nameVi: 'Part 6 — Trạng từ nối giữa hai câu (However / Therefore / Furthermore)',
    fixFormulaVi: 'Xác định quan hệ logic giữa 2 câu: tương phản (However), kết quả (Therefore/Consequently), bổ sung (Furthermore/Moreover).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E7_2',
      viHabitVi: 'Nhầm trạng từ nối đứng đầu câu có dấu phẩy (However, Therefore) với liên từ nối 2 mệnh đề (Although, Because).',
      enRuleVi: 'Trạng từ liên kết đứng sau dấu chấm hoặc chấm phẩy và đi kèm dấu phẩy để nối quan hệ logic giữa 2 câu độc lập.',
      contrastPair: 'However, S + V (sau dấu chấm) ≠ Although S + V, S + V',
      difficultyBoost: 1.1,
    },
  },
  'E7.3': {
    code: 'E7.3',
    parentCode: 'E7',
    nameVi: 'Part 6 — Đại từ quy chiếu xuyên câu (this / these / such / it)',
    fixFormulaVi: 'Kiểm tra danh từ ở câu trước là số ít hay số nhiều, chỉ người hay vật để chọn đúng đại từ/tính từ chỉ định.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E7_3',
      viHabitVi: 'Tiếng Việt dùng "điều này/họ" linh hoạt không ràng buộc số ít-nhiều chặt như tiếng Anh.',
      enRuleVi: 'Đại từ quy chiếu (it/they, this/these, such) bắt buộc khớp số lượng và đối tượng đã xuất hiện ở câu liền trước.',
      contrastPair: 'these updates (số nhiều) ≠ this updates',
      difficultyBoost: 1.0,
    },
  },
  'E7.4': {
    code: 'E7.4',
    parentCode: 'E7',
    nameVi: 'Part 6 — Nhất quán thì xuyên suốt văn bản',
    fixFormulaVi: 'Nhìn mốc thời gian ở đầu đoạn hoặc câu liền kề (thông báo sự kiện sắp tới vs báo cáo sự kiện đã xong) để chốt thì.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E7_4',
      viHabitVi: 'Chỉ đọc đúng 1 câu chứa chỗ trống (thiếu trạng từ thời gian) nên chia thì sai với bối cảnh cả email.',
      enRuleVi: 'Part 6 cố tình đặt dấu hiệu thời gian ở câu trước hoặc câu sau, buộc người làm phải đọc xuyên câu.',
      contrastPair: 'Câu 1: "Last month..." -> Câu 2 chia Quá khứ đơn dù không có mốc mới',
      difficultyBoost: 1.1,
    },
  },
  'E7.5': {
    code: 'E7.5',
    parentCode: 'E7',
    nameVi: 'Part 6 — Từ vựng ngữ cảnh theo văn phong Email/Thông báo',
    fixFormulaVi: 'Xác định loại văn bản (email nội bộ, thông báo bảo trì, thư cảm ơn) để chọn từ đúng sắc thái và collocation.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E7_5',
      viHabitVi: 'Chọn từ có nghĩa gần giống khi đứng riêng lẻ nhưng lệch hẳn khỏi ngữ cảnh văn bản hành chính/thương mại.',
      enRuleVi: 'Từ vựng Part 6 luôn gắn chặt với chủ đề toàn đoạn (bảo trì, tuyển dụng, giao hàng, hoàn tiền).',
      contrastPair: 'routine maintenance (thông báo tòa nhà) ≠ routine vacation',
      difficultyBoost: 0.9,
    },
  },

  // =========================================================================
  // E8 — PARAPHRASE & SUY LUẬN ĐỌC HIỂU (PART 7)
  // =========================================================================
  'E8.1': {
    code: 'E8.1',
    parentCode: 'E8',
    nameVi: 'Part 7 — Paraphrase diễn đạt tương đương',
    fixFormulaVi: 'Đừng tìm từ giống y hệt bài đọc — đối chiếu cụm đồng nghĩa/chuyển cấu trúc (ví dụ: repaint parking lines = repaint lines on pavement).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E8_1',
      viHabitVi: 'Quét mắt tìm đáp án có chữ giống hệt trong bài đọc (word-matching), dễ sập bẫy đáp án cóp nguyên từ nhưng sai ý.',
      enRuleVi: 'Đáp án đúng Part 7 hầu như luôn viết lại bằng từ đồng nghĩa hoặc đổi cấu trúc câu so với bài gốc.',
      contrastPair: 'complimentary meal = free food | annual = once a year',
      difficultyBoost: 1.0,
    },
  },
  'E8.2': {
    code: 'E8.2',
    parentCode: 'E8',
    nameVi: 'Part 7 — Mục đích văn bản & Ý chính (Main Idea / Purpose)',
    fixFormulaVi: 'Đọc tiêu đề (Subject/Title) + 2 câu mở đầu + lời kêu gọi cuối đoạn để nắm mục đích tổng thể, tránh chọn chi tiết phụ.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E8_2',
      viHabitVi: 'Chọn một chi tiết đúng nhưng chỉ xuất hiện ở 1 câu phụ thay vì mục đích chính bao trùm toàn bài.',
      enRuleVi: 'Mục đích chính nằm ở tiêu đề và đoạn mở đầu ("I am writing to...", "Please be advised that...").',
      contrastPair: 'Subject: Laptop Service Request -> Mục đích: đặt lịch sửa máy',
      difficultyBoost: 0.8,
    },
  },
  'E8.3': {
    code: 'E8.3',
    parentCode: 'E8',
    nameVi: 'Part 7 — Suy luận ngầm (Inference / Implied Meaning)',
    fixFormulaVi: 'Chỉ suy ra điều chắc chắn đúng 100% từ bằng chứng trực tiếp trong bài; loại ngay đáp án suy diễn thêm từ kiến thức ngoài.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E8_3',
      viHabitVi: 'Suy đoán theo cảm tính đời thực vượt quá dữ kiện có trong văn bản.',
      enRuleVi: 'Suy luận TOEIC chỉ cách câu gốc đúng 1 bước logic (ví dụ: "Customer ID: TC-4821" -> đã từng là khách hàng trước đây).',
      contrastPair: 'Bài: "renew your membership" -> Suy luận: hiện đang là thành viên',
      difficultyBoost: 1.4,
    },
  },
  'E8.4': {
    code: 'E8.4',
    parentCode: 'E8',
    nameVi: 'Part 7 — Liên kết thông tin chéo 2–3 đoạn văn (Cross-reference)',
    fixFormulaVi: 'Tìm điểm neo chung (tên người, mã đơn, ngày, tên gói dịch vụ) nối từ đoạn 1 sang bảng/email ở đoạn 2–3 để chốt đáp án.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E8_4',
      viHabitVi: 'Chỉ tìm câu trả lời trong 1 đoạn văn duy nhất mà quên đối chiếu tên/ngày/mã số sang đoạn văn thứ 2–3.',
      enRuleVi: 'Câu hỏi liên kết chéo luôn cần ghép ít nhất 2 mảnh thông tin từ 2 văn bản khác nhau.',
      contrastPair: 'Đoạn 1: chọn gói ngày 15/5 + Đoạn 2: lịch ngày 15/5 giảm 20%',
      difficultyBoost: 1.6,
    },
  },
  'E8.5': {
    code: 'E8.5',
    parentCode: 'E8',
    nameVi: 'Part 7 — Nghĩa của từ trong ngữ cảnh & Chèn câu [1]–[4]',
    fixFormulaVi: 'Thay thử từng phương án trực tiếp vào vị trí từ gốc; với câu chèn [1]–[4], bám đại từ/từ nối để khóa đúng vị trí.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E8_5',
      viHabitVi: 'Chọn nghĩa quen thuộc nhất của từ trong từ điển mà không lắp lại vào câu gốc để kiểm tra logic.',
      enRuleVi: 'Câu hỏi "The word X is closest in meaning to..." thường kiểm tra nghĩa thứ 2 hoặc nghĩa mở rộng trong ngữ cảnh.',
      contrastPair: '"cover the cost" -> cover = pay for (không phải "che phủ")',
      difficultyBoost: 1.3,
    },
  },

  // =========================================================================
  // E9 — BẪY SỐ LIỆU, THỜI GIAN & NGOẠI LỆ
  // =========================================================================
  'E9.1': {
    code: 'E9.1',
    parentCode: 'E9',
    nameVi: 'Câu hỏi phủ định & Ngoại lệ (NOT mentioned / EXCEPT)',
    fixFormulaVi: 'Khoanh tròn chữ NOT/EXCEPT; gạch chéo lần lượt 3 phương án CÓ xuất hiện trong bài -> phương án còn lại là đáp án.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E9_1',
      viHabitVi: 'Đọc lướt bỏ sót chữ NOT/EXCEPT nên chọn ngay phương án đầu tiên thấy đúng với bài đọc.',
      enRuleVi: 'Với câu hỏi phủ định, luôn dùng phương pháp loại trừ đủ 3 phương án có bằng chứng trong bài trước khi chốt.',
      contrastPair: 'What is NOT included? -> Loại 3 mục CÓ trong danh sách',
      difficultyBoost: 1.2,
    },
  },
  'E9.2': {
    code: 'E9.2',
    parentCode: 'E9',
    nameVi: 'Bẫy số liệu, giá cả, phần trăm & tính toán gộp',
    fixFormulaVi: 'Kiểm tra đơn vị tính (mỗi người vs tổng nhóm, trước vs sau giảm giá, thuế/phí vận chuyển) trước khi chốt con số.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E9_2',
      viHabitVi: 'Bắt đúng con số đầu tiên nhìn thấy/nghe thấy mà bỏ qua điều kiện giảm giá hoặc số lượng nhân lên.',
      enRuleVi: 'Số liệu cuối cùng thường là kết quả sau khi trừ chiết khấu, cộng phụ phí hoặc áp đúng hạng mục.',
      contrastPair: 'Giá gốc $100 - giảm 20% = $80 (không chọn $100 hay $20)',
      difficultyBoost: 1.3,
    },
  },
  'E9.3': {
    code: 'E9.3',
    parentCode: 'E9',
    nameVi: 'Bẫy ngày giờ, hạn chót & lịch trình thay đổi',
    fixFormulaVi: 'Phân biệt rõ ngày gửi thư, ngày sự kiện, hạn chót đăng ký và ngày đã dời lịch; cẩn thận mốc giờ A.M./P.M.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E9_3',
      viHabitVi: 'Nhầm lẫn giữa nhiều mốc ngày/giờ xuất hiện liền nhau trong cùng một thông báo hoặc email dời lịch.',
      enRuleVi: 'Gán nhãn rõ từng mốc thời gian (ngày gửi ≠ hạn chót ≠ ngày diễn ra ≠ ngày dời mới).',
      contrastPair: 'Hạn đăng ký (June 10) ≠ Ngày hội thảo (June 18)',
      difficultyBoost: 1.1,
    },
  },
  'E9.4': {
    code: 'E9.4',
    parentCode: 'E9',
    nameVi: 'Bẫy nhầm đối tượng, tên riêng & địa điểm',
    fixFormulaVi: 'Đối chiếu đúng tên người/phòng ban/địa điểm được hỏi — đề hay tráo đổi thông tin của nhân vật A sang nhân vật B.',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E9_4',
      viHabitVi: 'Nhớ mang máng chi tiết có xuất hiện trong bài nhưng gán nhầm cho người gửi thay vì người nhận (hoặc chi nhánh khác).',
      enRuleVi: 'Kiểm tra chính xác tên riêng và vai trò (From / To / CC / Branch) tương ứng với câu hỏi.',
      contrastPair: 'Người gửi email (From) ≠ Người phụ trách trực tiếp được nhắc trong bài',
      difficultyBoost: 1.1,
    },
  },
  'E9.5': {
    code: 'E9.5',
    parentCode: 'E9',
    nameVi: 'Bẫy suy diễn quá đà & Điều kiện ràng buộc (Only / Must / Always)',
    fixFormulaVi: 'Cảnh giác các từ tuyệt đối (all, only, never, always) hoặc thiếu điều kiện đi kèm (chỉ áp dụng cho thành viên/đơn trên $50).',
    isListeningTrap: false,
    l1Pattern: {
      id: 'L1_E9_5',
      viHabitVi: 'Bỏ qua mệnh đề điều kiện nhỏ ở cuối câu/chú thích (*valid for members only) nên tưởng áp dụng cho mọi đối tượng.',
      enRuleVi: 'Đáp án đúng tôn trọng đúng phạm vi điều kiện của bài gốc, tránh khái quát hóa quá mức.',
      contrastPair: 'Free shipping for orders over $50 ≠ Free shipping for ALL orders',
      difficultyBoost: 1.3,
    },
  },
};

export interface ClassifyDetailedTrapInput {
  part?: number;
  partLabel?: string;
  grammar?: string;
  topic?: string;
  theoryTitle?: string;
  theoryFormula?: string;
  trapNoteVi?: string;
  explanationVi?: string;
  distractorReasonVi?: string;
  prompt?: string;
  evidenceQuote?: string;
  skillTags?: string[];
  preferredParent?: TrapErrorCode | null;
}

interface SubTrapRule {
  code: DetailedTrapCode;
  strongRe: RegExp;
  weakRe?: RegExp;
}

const SUB_TRAP_RULES: Readonly<Record<TrapErrorCode, ReadonlyArray<SubTrapRule>>> = {
  E1: [
    {
      code: 'E1.3',
      strongRe: /đại\s*từ|tính\s*từ\s*sở\s*hữu|sở\s*hữu|phản\s*thân|\b(?:our|ours|their|theirs|your|yours|his|her|its|myself|yourself|themselves|ourselves|himself|herself|pronoun|possessive|reflexive)\b/gi,
    },
    {
      code: 'E1.4',
      strongRe: /phân\s*từ\s*(?:hiện\s*tại|quá\s*khứ)|tính\s*từ\s*(?:chủ\s*động|bị\s*động|đuôi\s*-?(?:ing|ed))|\b(?:interesting|interested|satisfied|satisfying|tired|tiring|excited|exciting|impressed|impressive|attached|enclosed|detailed|updated)\b/gi,
    },
    {
      code: 'E1.2',
      strongRe: /danh\s*từ\s*chỉ\s*người|chỉ\s*người|nghề\s*nghiệp|\b(?:applicant|employee|supervisor|manager|representative|consultant|technician|specialist|director|coordinator|participant|attendee)\b|-(?:er|or|ist|ant|ee)\b/gi,
      weakRe: /danh\s*từ|\bnoun\b|-(?:tion|ment|ness|ity|ance|ence)\b/gi,
    },
    {
      code: 'E1.1',
      strongRe: /trạng\s*từ|đuôi\s*-?ly\b|bổ\s*nghĩa\s*(?:cho\s*)?(?:động\s*từ|tính\s*từ)|\badverb\b|\b(?:carefully|quickly|efficiently|significantly|promptly|regularly|directly|clearly|properly|accurately)\b/gi,
      weakRe: /tính\s*từ|\badjective\b/gi,
    },
    {
      code: 'E1.5',
      strongRe: /danh\s*từ\s*ghép|cụm\s*danh\s*từ|hậu\s*tố|\bcompound\s*noun\b|-(?:ive|able|ible|ful|ous|al)\b/gi,
      weakRe: /word[_\s-]?form|từ\s*loại/gi,
    },
  ],
  E2: [
    {
      code: 'E2.5',
      strongRe: /điều\s*kiện|đảo\s*ngữ|giả\s*định|\b(?:conditionals?|inversion|subjunctive|should\s+you|were\s+to|had\s+we|unless|provided\s+that|suggest\s+that|recommend\s+that|insist\s+that)\b/gi,
    },
    {
      code: 'E2.3',
      strongRe: /bị\s*động|\bpassive\b|be\s*\+\s*v(?:3|ed|p2)|phân\s*từ\s*rút\s*gọn|chịu\s*tác\s*động/gi,
    },
    {
      code: 'E2.4',
      strongRe: /hòa\s*hợp\s*chủ|\bsva\b|subject[- ]verb|chủ\s*ngữ\s*(?:số\s*ít|số\s*nhiều|phức)|\b(?:each|every|neither|either|a\s+number\s+of|the\s+number\s+of)\b/gi,
    },
    {
      code: 'E2.2',
      strongRe: /tương\s*lai|mệnh\s*đề\s*thời\s*gian|\b(?:will|future|next\s+(?:week|month|year)|tomorrow|soon|once|as\s+soon\s+as|until|before|by\s+the\s+time)\b/gi,
    },
    {
      code: 'E2.1',
      strongRe: /quá\s*khứ\s*đơn|hiện\s*tại\s*hoàn\s*thành|quá\s*khứ\s*hoàn\s*thành|\b(?:past\s*simple|present\s*perfect|last\s+(?:week|month|year)|yesterday|ago|since|for\s+\d+|recently|already|so\s+far)\b/gi,
      weakRe: /\btenses?\b|chia\s*động\s*từ|thì/gi,
    },
  ],
  E3: [
    {
      code: 'E3.3',
      strongRe: /mệnh\s*đề\s*quan\s*hệ|đại\s*từ\s*quan\s*hệ|\brelative[_\s-]?clauses?\b|\b(?:who|whom|whose|which|where|that)\b/gi,
    },
    {
      code: 'E3.2',
      strongRe: /liên\s*từ.*giới\s*từ|giới\s*từ.*liên\s*từ|mệnh\s*đề.*cụm\s*danh\s*từ|\b(?:although|though|even\s+though|despite|in\s+spite\s+of|because\s+of|due\s+to|owing\s+to|while|during|whereas)\b/gi,
    },
    {
      code: 'E3.4',
      strongRe: /tương\s*quan|cặp\s*liên\s*từ|\b(?:both\s+.*\s+and|either\s+.*\s+or|neither\s+.*\s+nor|not\s+only|whether\s+.*\s+or|as\s+well\s+as)\b/gi,
    },
    {
      code: 'E3.5',
      strongRe: /cụm\s*giới\s*từ\s*cố\s*định|đi\s*(?:kèm|với)\s*giới\s*từ|không\s*(?:thêm|cần)\s*giới\s*từ|\b(?:comply\s+with|responsible\s+for|eligible\s+for|familiar\s+with|look\s+forward\s+to|prior\s+to|according\s+to|in\s+charge\s+of|depend\s+on|focus\s+on)\b/gi,
    },
    {
      code: 'E3.1',
      strongRe: /giới\s*từ\s*(?:chỉ\s*)?(?:thời\s*gian|địa\s*điểm|nơi\s*chốn)|\b(?:in|on|at|by|until|within|between|among|across|through|throughout)\b/gi,
      weakRe: /giới\s*từ|liên\s*từ|prepositions?_?conj/gi,
    },
  ],
  E4: [
    {
      code: 'E4.3',
      strongRe: /cụm\s*động\s*từ|\bphrasal\s*verbs?\b|\b(?:put\s+off|turn\s+down|carry\s+out|call\s+off|look\s+into|follow\s+up|set\s+up|take\s+over|fill\s+out|hand\s+in|bring\s+up|run\s+out)\b/gi,
    },
    {
      code: 'E4.2',
      strongRe: /dễ\s*nhầm|gần\s*(?:nghĩa|mặt\s*chữ|âm)|phân\s*biệt|\b(?:confus(?:ing|able)|affect|effect|ensure|insure|economic|economical|complimentary|complementary|rise|raise|borrow|lend|say|tell|speak)\b/gi,
    },
    {
      code: 'E4.1',
      strongRe: /cụm\s*(?:từ\s*)?cố\s*định|\bcollocations?\b|\b(?:routine\s+maintenance|meet\s+a?\s*deadline|attend\s+a?\s*(?:meeting|workshop|conference)|take\s+place|make\s+a?\s*reservation|reach\s+an?\s*agreement|file\s+a?\s*complaint)\b/gi,
    },
    {
      code: 'E4.5',
      strongRe: /sắc\s*thái|trang\s*trọng|nâng\s*cao|\b(?:tentative|comprehensive|mandatory|adjacent|substantial|prominent|preliminary|unanimous|stringent|feasible)\b/gi,
    },
    {
      code: 'E4.4',
      strongRe: /từ\s*vựng|ngữ\s*cảnh|chọn\s*nghĩa|nghĩa\s*(?:phù\s*hợp|chính\s*xác|của\s*từ)/gi,
      weakRe: /\bvocab\b|nghĩa/gi,
    },
  ],
  E5: [
    {
      code: 'E5.2',
      strongRe: /bị\s*động|being\s+[a-z]+(?:ed|en)\b|tranh\s*(?:tả\s*)?(?:vật|cảnh|không\s*có\s*người)|trạng\s*thái|has\s+been|are\s+arranged|stacked|lined\s+up/gi,
    },
    {
      code: 'E5.1',
      strongRe: /part\s*1|tranh|đôi\s*tay|đồ\s*vật\s*xung\s*quanh|hành\s*động\s*chính|cử\s*chỉ|thao\s*tác|\bphotograph/gi,
    },
    {
      code: 'E5.5',
      strongRe: /gián\s*tiếp|câu\s*hỏi\s*đuôi|trần\s*thuật|câu\s*đề\s*nghị|câu\s*lựa\s*chọn|\b(?:indirect|tag\s*question|statement|suggestion|haven't\s+checked|ask\s+[A-Z])\b/gi,
    },
    {
      code: 'E5.3',
      strongRe: /đồng\s*âm|lặp\s*(?:lại\s*)?(?:từ|số)|phát\s*âm\s*giống|bẫy\s*âm|\b(?:homophone|sound[- ]?alike|word\s*repetition)\b/gi,
    },
    {
      code: 'E5.4',
      strongRe: /câu\s*hỏi\s*(?:who|where|when|why|how|what|which)|từ\s*để\s*hỏi|\b(?:who|where|when|why|how\s+long|how\s+much|how\s+often)\b/gi,
      weakRe: /part\s*2|question[- ]response/gi,
    },
  ],
  E6: [
    {
      code: 'E6.4',
      strongRe: /bảng\s*biểu|biểu\s*đồ|sơ\s*đồ|đồ\s*họa|lịch\s*trình|bản\s*đồ|\b(?:graphic|chart|table|map|schedule|diagram|floor\s*plan)\b/gi,
    },
    {
      code: 'E6.3',
      strongRe: /ý\s*định|hàm\s*ý|trích\s*dẫn|ngoặc\s*kép|\b(?:imply|implies|mean\s+when|intention|quote)\b/gi,
    },
    {
      code: 'E6.2',
      strongRe: /chuyển\s*ý|đổi\s*(?:kế\s*hoạch|lịch)|phút\s*chót|đính\s*chính|\b(?:actually|however|instead|unfortunately|reschedule|postpone|changed)\b/gi,
    },
    {
      code: 'E6.1',
      strongRe: /mục\s*đích|vai\s*trò|nghề\s*nghiệp|người\s*nói\s*là\s*ai|bối\s*cảnh|địa\s*điểm|mở\s*đầu|\b(?:who\s+(?:most\s+likely|is\s+the\s+speaker)|where\s+does|purpose\s+of\s+the\s+call|occupation)\b/gi,
    },
    {
      code: 'E6.5',
      strongRe: /hành\s*động\s*tiếp\s*theo|yêu\s*cầu|làm\s*gì\s*tiếp|đề\s*nghị|\b(?:do\s+next|will\s+the\s+(?:man|woman)|asked\s+to|request|action)\b/gi,
      weakRe: /part\s*[34]|hội\s*thoại|bài\s*nói/gi,
    },
  ],
  E7: [
    {
      code: 'E7.1',
      strongRe: /điền\s*câu|chèn\s*câu|câu\s*hoàn\s*chỉnh|mạch\s*văn|\bsentence\s*insertion\b/gi,
    },
    {
      code: 'E7.2',
      strongRe: /trạng\s*từ\s*nối|từ\s*nối\s*câu|chuyển\s*tiếp|\b(?:however|therefore|furthermore|moreover|consequently|nevertheless|meanwhile|in\s+addition|for\s+example|as\s+a\s+result)\b/gi,
    },
    {
      code: 'E7.3',
      strongRe: /đại\s*từ\s*(?:quy\s*chiếu|thay\s*thế|chỉ\s*định)|\b(?:this|these|those|such|it|they|them)\b/gi,
    },
    {
      code: 'E7.4',
      strongRe: /nhất\s*quán\s*thì|chia\s*thì|xuyên\s*câu|thì\s*(?:quá\s*khứ|tương\s*lai|hiện\s*tại|hoàn\s*thành)|\b(?:tenses?|past\s*simple|future|present\s*perfect|will\s+\w+)\b/gi,
    },
    {
      code: 'E7.5',
      strongRe: /văn\s*phong|từ\s*vựng|cụm\s*từ\s*cố\s*định|ngữ\s*cảnh\s*(?:email|thông\s*báo|thư)/gi,
      weakRe: /part\s*6|email|thông\s*báo|thư/gi,
    },
  ],
  E8: [
    {
      code: 'E8.4',
      strongRe: /đoạn\s*(?:đôi|ba|kép)|liên\s*kết\s*chéo|đối\s*chiếu\s*(?:2|hai|ba|nhiều)\s*đoạn|\b(?:double\s*passage|triple\s*passage|cross[- ]?reference|second\s+email|table\s+below)\b/gi,
    },
    {
      code: 'E8.5',
      strongRe: /gần\s*nghĩa\s*nhất|nghĩa\s*trong\s*ngữ\s*cảnh|chèn\s*câu|vị\s*trí\s*\[?[1-4]\]?|\b(?:closest\s+in\s+meaning|in\s+context|best\s+belongs)\b/gi,
    },
    {
      code: 'E8.3',
      strongRe: /suy\s*luận|ngụ\s*ý|hàm\s*ý|\b(?:infer|inferred|imply|implied|suggested|indicated)\b/gi,
    },
    {
      code: 'E8.2',
      strongRe: /mục\s*đích|ý\s*chính|tiêu\s*đề|\b(?:purpose|main\s+idea|mainly\s+about|why\s+was\s+the\s+(?:email|letter|memo|notice))\b/gi,
    },
    {
      code: 'E8.1',
      strongRe: /paraphrase|diễn\s*đạt\s*(?:lại|tương\s*đương)|đồng\s*nghĩa|viết\s*lại/gi,
      weakRe: /part\s*7|đọc\s*hiểu|thông\s*báo|bài\s*báo/gi,
    },
  ],
  E9: [
    {
      code: 'E9.1',
      strongRe: /ngoại\s*lệ|phủ\s*định|không\s*được\s*(?:nhắc|đề\s*cập|bao\s*gồm)|\b(?:not\s+mentioned|not\s+true|not\s+included|except|least\s+likely)\b/gi,
    },
    {
      code: 'E9.2',
      strongRe: /số\s*liệu|giá\s*(?:cả|tiền|gốc)|phần\s*trăm|giảm\s*giá|chiết\s*khấu|chi\s*phí|tổng\s*cộng|\b(?:discount|price|fee|cost|percent|%|\$\d+|refund|invoice|budget)\b/gi,
    },
    {
      code: 'E9.3',
      strongRe: /ngày\s*giờ|hạn\s*chót|lịch\s*trình|dời\s*lịch|mốc\s*thời\s*gian|\b(?:deadline|schedule|reschedule|a\.m\.|p\.m\.|expire|due\s+date|postponed)\b/gi,
    },
    {
      code: 'E9.4',
      strongRe: /nhầm\s*(?:người|tên|phòng|địa\s*điểm|đối\s*tượng)|vai\s*trò\s*khác|nhân\s*vật|\b(?:wrong\s+person|branch|department|recipient|sender)\b/gi,
    },
    {
      code: 'E9.5',
      strongRe: /điều\s*kiện|ràng\s*buộc|suy\s*diễn|tuyệt\s*đối|chỉ\s*áp\s*dụng|\b(?:only|must|all|never|always|valid\s+for|requirement|eligible)\b/gi,
      weakRe: /chi\s*tiết|bẫy/gi,
    },
  ],
};

function countPatternMatches(re: RegExp, text: string): number {
  if (!text) return 0;
  const matches = text.match(re);
  return matches ? Math.min(matches.length, 6) : 0;
}

function inferParentFromPartAndGrammar(input: ClassifyDetailedTrapInput): TrapErrorCode {
  const part = input.part;
  const grammar = (input.grammar || '').toLowerCase();
  const primaryText = [
    input.theoryTitle || '',
    input.trapNoteVi || '',
    input.distractorReasonVi || '',
    input.explanationVi || '',
    input.theoryFormula || '',
  ].join(' ');

  // High-signal E9 override for explicit NOT/EXCEPT or numeric/deadline/detail-swap traps in Part 3/4/7
  if (
    (part === 3 || part === 4 || part === 7) &&
    /\b(?:not\s+mentioned|not\s+true|not\s+included|except|least\s+likely)\b|ngoại\s*lệ|không\s*được\s*(?:nhắc|đề\s*cập|bao\s*gồm)|giảm\s*giá|chiết\s*khấu|hạn\s*chót|nhầm\s*(?:người|tên|phòng|địa\s*điểm|chi\s*nhánh|đối\s*tượng)|khác\s*(?:chi\s*nhánh|phòng\s*ban|người\s*gửi)|người\s*nhận\s*chứ\s*không\s*phải/i.test(
      primaryText
    )
  ) {
    return 'E9';
  }

  // Listening Parts have dedicated parent categories
  if (part === 1 || part === 2) return 'E5';
  if (part === 3 || part === 4) return 'E6';

  // Custom bank explicit grammar mapping for Part 5
  if (part === 5 || !part) {
    if (grammar === 'word_form') return 'E1';
    if (grammar === 'tenses' || grammar === 'conditionals_passive') return 'E2';
    if (grammar === 'prepositions_conj' || grammar === 'relative_clauses') return 'E3';
  }

  if (part === 6) {
    // Part 6 sentence insertion / discourse markers / reference / cross-sentence tense stay E7
    if (
      /điền\s*câu|chèn\s*câu|câu\s*hoàn\s*chỉnh|mạch\s*văn|liên\s*kết|trạng\s*từ\s*nối|quy\s*chiếu|xuyên\s*câu|câu\s*trước|câu\s*sau|bối\s*cảnh\s*(?:cả\s*)?đoạn|\b(?:however|therefore|furthermore|moreover|consequently|nevertheless)\b/i.test(
        primaryText
      ) ||
      grammar === 'tenses'
    ) {
      return 'E7';
    }
    const base = classifyTrapErrorCode({
      partLabel: input.partLabel || 'Part 6',
      theoryTitle: input.theoryTitle,
      trapNoteVi: input.trapNoteVi,
      explanationVi: input.distractorReasonVi || input.explanationVi,
      prompt: input.prompt,
      skillTags: input.skillTags,
    });
    if (base && (base === 'E1' || base === 'E2' || base === 'E3' || base === 'E4' || base === 'E7')) {
      return base;
    }
    return 'E7';
  }

  if (part === 7) return 'E8';

  const base = classifyTrapErrorCode({
    partLabel: input.partLabel,
    theoryTitle: input.theoryTitle,
    trapNoteVi: input.trapNoteVi,
    explanationVi: input.distractorReasonVi || input.explanationVi,
    prompt: input.prompt,
    skillTags: input.skillTags,
  });

  if (base) return base;
  return 'E4';
}

function defaultSubCodeForParent(parent: TrapErrorCode, part?: number): DetailedTrapCode {
  if (parent === 'E5') return part === 1 ? 'E5.1' : 'E5.4';
  if (parent === 'E6') return 'E6.1';
  if (parent === 'E7') return 'E7.5';
  if (parent === 'E8') return 'E8.1';
  if (parent === 'E9') return 'E9.4';
  if (parent === 'E1') return 'E1.1';
  if (parent === 'E2') return 'E2.1';
  if (parent === 'E3') return 'E3.1';
  return 'E4.4';
}

/**
 * Deterministically classifies a question or a single distractor option into one of the
 * 45 detailed WKG trap codes (`E1.1`..`E9.5`) in < 0.05ms (0 AI tokens).
 */
export function classifyDetailedTrapCode(input: ClassifyDetailedTrapInput): DetailedTrapCode {
  const parent: TrapErrorCode =
    input.preferredParent || inferParentFromPartAndGrammar(input);

  const highWeightText = [
    input.theoryTitle || '',
    input.theoryFormula || '',
    input.trapNoteVi || '',
    input.distractorReasonVi || '',
    ...(Array.isArray(input.skillTags) ? input.skillTags : []),
  ]
    .join(' ')
    .trim();

  const lowWeightText = [
    input.explanationVi || '',
    input.prompt || '',
    input.evidenceQuote || '',
    input.partLabel || '',
  ]
    .join(' ')
    .trim();

  const rules = SUB_TRAP_RULES[parent];
  let bestCode: DetailedTrapCode = defaultSubCodeForParent(parent, input.part);
  let bestScore = 0;

  for (const rule of rules) {
    // Part 1 vs Part 2 guard inside E5
    if (parent === 'E5') {
      if (input.part === 1 && (rule.code === 'E5.3' || rule.code === 'E5.4' || rule.code === 'E5.5')) {
        continue;
      }
      if (input.part === 2 && (rule.code === 'E5.1' || rule.code === 'E5.2')) {
        continue;
      }
    }

    let score = 0;
    score += countPatternMatches(rule.strongRe, highWeightText) * 5;
    score += countPatternMatches(rule.strongRe, lowWeightText) * 2;
    if (rule.weakRe) {
      score += countPatternMatches(rule.weakRe, highWeightText) * 2;
      score += countPatternMatches(rule.weakRe, lowWeightText) * 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCode = rule.code;
    }
  }

  return bestCode;
}
