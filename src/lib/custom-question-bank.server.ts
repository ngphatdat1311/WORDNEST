/**
 * Server-only Custom Question Bank ("Đi chợ Tự lắp đề") — MR-02 / W2A-S3.
 * Zero-dependency runtime guard: throws immediately if executed in a browser bundle.
 */
import type {
  AiExamTargetLevel,
  ExamMistakeRecord,
  ExamPaper,
  ExamPassage,
  ExamPreStructure,
  ExamQuestion,
  ExamVocabItem,
} from '../types/exam.ts';
import { BANK_FINANCE_AND_HEALTH_EXPANSION } from './bank-expansion/bank-finance-health.ts';
import { BANK_FOOD_AND_TECH_EXPANSION } from './bank-expansion/bank-food-tech.ts';
import { BANK_OFFICE_AND_TRAVEL_EXPANSION } from './bank-expansion/bank-office-travel.ts';
import {
  BANK_EXTRA_MINI_LISTENING,
  BANK_MINI_PART7_EXPANSION,
} from './bank-expansion/bank-part7-and-listening.ts';
import {
  extractMiniListeningAudioScript,
  type CustomQuestionFormat,
  type GrammarPatternId,
  type TaggedBankQuestion,
  type VocabTopicId,
} from './bank-expansion/types.ts';
import { resolveMediaUrl } from './media-url.ts';

function assertServerOnly(moduleName: string): void {
  if (typeof window !== 'undefined') {
    throw new Error(`[SECURITY] Server-only module "${moduleName}" cannot be executed in a browser environment.`);
  }
}

assertServerOnly('custom-question-bank.server.ts');

export type { CustomQuestionFormat, GrammarPatternId, TaggedBankQuestion, VocabTopicId };

export const CUSTOM_QUESTION_FORMATS: ReadonlyArray<{
  id: 'all' | CustomQuestionFormat;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'Tất cả dạng bài', shortLabel: 'Tất cả dạng' },
  { id: 'part5', label: 'Part 5 · Câu lẻ', shortLabel: 'Part 5' },
  { id: 'part6_cloze', label: 'Part 6 · Đoạn văn ngắn', shortLabel: 'Part 6' },
  { id: 'part7_mini', label: 'Part 7 · Đọc hiểu ngắn', shortLabel: 'Mini-Part 7' },
  { id: 'mini_listening', label: 'Mini-Listening · Phản xạ (MP3)', shortLabel: 'Mini-Listening' },
] as const;

export interface VocabTopicMeta {
  id: VocabTopicId;
  label: string;
  shortLabel: string;
  description: string;
  sampleWords: string[];
}

export interface GrammarPatternMeta {
  id: GrammarPatternId;
  label: string;
  shortLabel: string;
  formula: string;
  trapSummaryVi: string;
}

export const VOCAB_TOPICS: readonly VocabTopicMeta[] = [
  {
    id: 'dining_food',
    label: 'Ăn uống & Nấu ăn',
    shortLabel: 'Ăn uống · Nấu ăn',
    description: 'Nhà hàng, thực đơn, nguyên liệu, chế biến & tiệc sự kiện',
    sampleWords: ['ingredient', 'catering', 'beverage', 'reservation'],
  },
  {
    id: 'construction_tech',
    label: 'Xây dựng & Kỹ thuật',
    shortLabel: 'Xây dựng · Kỹ thuật',
    description: 'Công trình, bảo trì, thiết bị, an toàn lao động & cải tạo',
    sampleWords: ['renovation', 'inspect', 'blueprint', 'maintenance'],
  },
  {
    id: 'office_hr',
    label: 'Nghề nghiệp & Văn phòng',
    shortLabel: 'Nghề nghiệp · Văn phòng',
    description: 'Tuyển dụng, nhân sự, lịch họp, thăng chức & nội quy công ty',
    sampleWords: ['applicant', 'eligible', 'supervise', 'reschedule'],
  },
  {
    id: 'travel_hotel',
    label: 'Du lịch & Khách sạn',
    shortLabel: 'Du lịch · Khách sạn',
    description: 'Chuyến bay, đặt phòng, lịch trình công tác & tiện ích lưu trú',
    sampleWords: ['itinerary', 'complimentary', 'accommodate', 'departure'],
  },
  {
    id: 'finance_shopping',
    label: 'Tài chính & Mua sắm',
    shortLabel: 'Tài chính · Mua sắm',
    description: 'Hóa đơn, ngân sách, bảo hành, hoàn tiền & đơn đặt hàng',
    sampleWords: ['reimburse', 'warranty', 'invoice', 'shipment'],
  },
  {
    id: 'health_service',
    label: 'Y tế & Dịch vụ Khách hàng',
    shortLabel: 'Y tế · Dịch vụ',
    description: 'Phòng khám, lịch hẹn, chăm sóc khách hàng & phản hồi dịch vụ',
    sampleWords: ['promptly', 'consultation', 'prescription', 'inquiry'],
  },
] as const;

export const GRAMMAR_PATTERNS: readonly GrammarPatternMeta[] = [
  {
    id: 'tenses',
    label: 'Các thì động từ (Tenses)',
    shortLabel: 'Các thì động từ',
    formula: 'by + mốc tương lai → will have V3 · since/for → have/has V3 · ago/yesterday → V2',
    trapSummaryVi: 'Chú ý dấu hiệu thời gian cuối câu (by next Friday, since 2022, already) — bẫy hay trộn hiện tại hoàn thành với quá khứ đơn.',
  },
  {
    id: 'word_form',
    label: 'Từ loại (Danh · Động · Tính · Trạng)',
    shortLabel: 'Từ loại (Word Form)',
    formula: 'the/a/pos + (adv) + (adj) + NOUN  |  be/become + ADJ  |  V + ADV (-ly)',
    trapSummaryVi: 'Đừng chỉ dịch nghĩa! Nhìn ngay từ đứng trước và sau chỗ trống — đặc biệt bẫy "be + ___ + V3/ADJ" luôn điền Trạng từ.',
  },
  {
    id: 'prepositions_conj',
    label: 'Giới từ & Liên từ',
    shortLabel: 'Giới từ & Liên từ',
    formula: 'Although / Because / While + S + V   ≠   Despite / Because of / During + N/V-ing',
    trapSummaryVi: 'Bẫy kinh điển của đề thi thật: 2 cặp từ đồng nghĩa (Although vs Despite, Because vs Because of) chỉ khác nhau ở việc sau chỗ trống có Động từ chia thì hay không!',
  },
  {
    id: 'relative_clauses',
    label: 'Mệnh đề quan hệ & Rút gọn',
    shortLabel: 'Mệnh đề quan hệ',
    formula: 'Người → who/whom · Vật → which · Sở hữu → whose + N · Rút gọn: V-ing (chủ động) / V3 (bị động)',
    trapSummaryVi: 'Nếu thấy dấu phẩy trước chỗ trống → loại ngay "that". Nếu sau chỗ trống có danh từ không mạo từ → nghĩ ngay tới "whose".',
  },
  {
    id: 'conditionals_passive',
    label: 'Câu bị động & Điều kiện',
    shortLabel: 'Bị động & Điều kiện',
    formula: 'Bị động: be + V3 (+ by/for/to) · Đảo ngữ ĐK loại 1: Should + S + V0, S + will/please...',
    trapSummaryVi: 'Đề hay giấu "If" bằng cách đảo "Should + S + V0" lên đầu câu, hoặc bẫy V-ing vs V3 khi không có tân ngữ phía sau.',
  },
] as const;

export const VOCAB_TOPIC_MAP: Record<VocabTopicId, VocabTopicMeta> = Object.fromEntries(
  VOCAB_TOPICS.map((t) => [t.id, t])
) as Record<VocabTopicId, VocabTopicMeta>;

export const GRAMMAR_PATTERN_MAP: Record<GrammarPatternId, GrammarPatternMeta> = Object.fromEntries(
  GRAMMAR_PATTERNS.map((g) => [g.id, g])
) as Record<GrammarPatternId, GrammarPatternMeta>;

function opts(
  a: string,
  b: string,
  c: string,
  d: string
): Array<{ id: 'A' | 'B' | 'C' | 'D'; label: 'A' | 'B' | 'C' | 'D'; text: string }> {
  return [
    { id: 'A', label: 'A', text: a },
    { id: 'B', label: 'B', text: b },
    { id: 'C', label: 'C', text: c },
    { id: 'D', label: 'D', text: d },
  ];
}

/**
 * 48 core handcrafted TOEIC questions (8 per topic × 6 topics).
 * Combined with the 252 Phase 17 expansion items below to form a 300-question static bank (0đ token!).
 */
const CORE_CUSTOM_QUESTION_BANK: readonly TaggedBankQuestion[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // 1. DINING & FOOD (Ăn uống & Nấu ăn) — 8 questions
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'bank-food-01',
    topic: 'dining_food',
    grammar: 'word_form',
    level: '450-550',
    prompt: 'Chef Morales selects only the ______ organic ingredients from local farms every morning.',
    options: opts('fresh', 'freshness', 'freshly', 'freshen'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy thấy "the" rồi vội chọn Danh từ (freshness) mà quên nhìn cụm "organic ingredients" phía sau!',
    explanationVi: 'Cần một tính từ đứng trước cụm danh từ "organic ingredients" để bổ nghĩa → chọn "fresh" (tươi ngon).',
    socraticHintVi: 'Nhìn sau chỗ trống đã có danh từ chính "ingredients" chưa? Trước danh từ ta cần từ loại gì?',
    theoryTitle: 'Tính từ bổ nghĩa cho Cụm danh từ',
    theoryFormula: 'the + ADJ + (ADJ) + NOUN',
    vocabItems: [
      {
        word: 'ingredient',
        phonetic: '/ɪnˈɡriːdiənt/',
        meaning: 'nguyên liệu nấu ăn, thành phần món ăn',
        example: 'Fresh ingredients make every soup taste richer.',
        type: 'noun',
        level: 'easy',
        topicTag: 'dining_food',
      },
    ],
  },
  {
    id: 'bank-food-02',
    topic: 'dining_food',
    grammar: 'tenses',
    level: '450-550',
    prompt: 'The bakery ______ gluten-free pastries ever since it opened its downtown branch last spring.',
    options: opts('offers', 'offered', 'has offered', 'will offer'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "last spring" cuối câu rồi chọn ngay Quá khứ đơn (offered) mà bỏ sót cụm "ever since"!',
    explanationVi: 'Cụm "ever since + mệnh đề quá khứ đơn" là dấu hiệu chuẩn của thì Hiện tại hoàn thành → chọn "has offered".',
    socraticHintVi: 'Trong câu có cụm "ever since" (kể từ khi) — hành động bắt đầu từ quá khứ kéo dài tới hiện tại chia thì gì?',
    theoryTitle: 'Hiện tại hoàn thành với Since / Ever since',
    theoryFormula: 'S + have/has + V3 + ever since + S + V2',
    vocabItems: [
      {
        word: 'pastry',
        phonetic: '/ˈpeɪstri/',
        meaning: 'bánh ngọt nướng (bánh sừng bò, bánh tart)',
        example: 'Customers lined up early for warm pastries.',
        type: 'noun',
        level: 'easy',
        topicTag: 'dining_food',
      },
    ],
  },
  {
    id: 'bank-food-03',
    topic: 'dining_food',
    grammar: 'prepositions_conj',
    level: '600-700',
    prompt: '______ the rising cost of imported olive oil, the bistro kept its lunch menu prices unchanged.',
    options: opts('Although', 'Despite', 'Because', 'Even though'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy kinh điển: "Although" và "Even though" có nghĩa giống "Despite" nhưng phải đi với S + V!',
    explanationVi: 'Sau chỗ trống là cụm danh từ "the rising cost of imported olive oil" (không có động từ chia thì) và 2 vế mang nghĩa tương phản → chọn giới từ "Despite".',
    socraticHintVi: 'Kiểm tra cụm "the rising cost of imported olive oil": đây là mệnh đề (S+V) hay chỉ là cụm danh từ?',
    theoryTitle: 'Despite + Cụm danh từ vs Although + Mệnh đề',
    theoryFormula: 'Despite / In spite of + Noun Phrase',
    vocabItems: [
      {
        word: 'bistro',
        phonetic: '/ˈbiːstrəʊ/',
        meaning: 'quán ăn nhỏ phong cách ấm cúng',
        example: 'The neighborhood bistro serves seasonal dishes.',
        type: 'noun',
        level: 'medium',
        topicTag: 'dining_food',
      },
    ],
  },
  {
    id: 'bank-food-04',
    topic: 'dining_food',
    grammar: 'conditionals_passive',
    level: '450-550',
    prompt: 'All hot beverages must ______ in insulated cups before delivery drivers leave the kitchen.',
    options: opts('place', 'placing', 'be placed', 'have placed'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "must" là chọn ngay V0 chủ động (place), nhưng chủ ngữ là đồ vật "All hot beverages"!',
    explanationVi: '"All hot beverages" (đồ uống nóng) không tự đặt mình vào cốc được mà phải ĐƯỢC đặt vào → chia bị động sau động từ khuyết thiếu: "must be placed".',
    socraticHintVi: 'Chủ ngữ "All hot beverages" là người hay vật? Sau chỗ trống có tân ngữ không?',
    theoryTitle: 'Câu bị động với Động từ khuyết thiếu',
    theoryFormula: 'must / should / can + be + V3/ed',
    vocabItems: [
      {
        word: 'beverage',
        phonetic: '/ˈbevərɪdʒ/',
        meaning: 'thức uống, đồ uống',
        example: 'Complimentary beverages are available during the break.',
        type: 'noun',
        level: 'easy',
        topicTag: 'dining_food',
      },
      {
        word: 'insulated',
        phonetic: '/ˈɪnsjuleɪtɪd/',
        meaning: 'cách nhiệt, giữ nhiệt',
        example: 'Delivery bags are insulated to keep meals warm.',
        type: 'adj',
        level: 'medium',
        topicTag: 'dining_food',
      },
    ],
  },
  {
    id: 'bank-food-05',
    topic: 'dining_food',
    grammar: 'relative_clauses',
    level: '600-700',
    prompt: 'The catering company ______ we hired for the awards banquet received rave reviews from every guest.',
    options: opts('who', 'whose', 'which', 'where'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "company" nghĩ tới nơi chốn nên chọn "where", nhưng động từ "hired" đang thiếu tân ngữ trực tiếp!',
    explanationVi: '"The catering company" là tổ chức/vật và làm tân ngữ của "we hired" (chúng tôi thuê công ty đó) → dùng đại từ quan hệ "which".',
    socraticHintVi: 'Thử lắp lại câu sau: "we hired ___". Ta nói "hire a company" (có tân ngữ) hay "hire in a company"?',
    theoryTitle: 'Phân biệt Which và Where trong Mệnh đề quan hệ',
    theoryFormula: 'Danh từ chỉ vật/tổ chức + which + S + V (thiếu tân ngữ)',
    vocabItems: [
      {
        word: 'catering',
        phonetic: '/ˈkeɪtərɪŋ/',
        meaning: 'dịch vụ đặt tiệc, cung cấp đồ ăn sự kiện',
        example: 'Our catering team prepares menus for corporate events.',
        type: 'noun',
        level: 'easy',
        topicTag: 'dining_food',
      },
      {
        word: 'banquet',
        phonetic: '/ˈbæŋkwɪt/',
        meaning: 'bữa tiệc lớn trang trọng',
        example: 'Over 150 guests attended the charity banquet.',
        type: 'noun',
        level: 'medium',
        topicTag: 'dining_food',
      },
    ],
  },
  {
    id: 'bank-food-06',
    topic: 'dining_food',
    grammar: 'word_form',
    level: '600-700',
    prompt: 'To maintain food safety standards, kitchen staff must store raw seafood ______ from cooked dishes.',
    options: opts('separate', 'separately', 'separation', 'separating'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy thấy danh từ "raw seafood" ngay trước chỗ trống nên dễ chọn tính từ "separate"!',
    explanationVi: 'Cần trạng từ bổ nghĩa cho động từ "store" (bảo quản một cách riêng biệt) → chọn "separately".',
    socraticHintVi: 'Từ cần điền trả lời cho câu hỏi "bảo quản NHƯ THẾ NÀO" — bổ nghĩa cho động từ "store" thì dùng từ loại gì?',
    theoryTitle: 'Trạng từ bổ nghĩa cho Ngoại động từ + Tân ngữ',
    theoryFormula: 'V + Object + ADV (-ly)',
    vocabItems: [
      {
        word: 'seafood',
        phonetic: '/ˈsiːfuːd/',
        meaning: 'hải sản',
        example: 'The coastal restaurant specializes in grilled seafood.',
        type: 'noun',
        level: 'easy',
        topicTag: 'dining_food',
      },
    ],
  },
  {
    id: 'bank-food-07',
    topic: 'dining_food',
    grammar: 'tenses',
    level: '750-850',
    prompt: 'By the time the VIP dinner begins at 7:00 P.M., the sous-chefs ______ all five courses.',
    options: opts('prepare', 'prepared', 'will have prepared', 'are preparing'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "begins" ở hiện tại đơn nên dễ chọn hiện tại (prepare / are preparing), quên mất cấu trúc "By the time"!',
    explanationVi: 'Cấu trúc "By the time + Hiện tại đơn (mốc tương lai), S + will have + V3" diễn tả việc sẽ hoàn tất TRƯỚC một thời điểm trong tương lai → chọn "will have prepared".',
    socraticHintVi: 'Cụm "By the time + S + V(hiện tại)" chỉ một mốc hạn chót trong tương lai — hành động xong trước mốc đó dùng thì gì?',
    theoryTitle: 'Tương lai hoàn thành với By the time',
    theoryFormula: 'By the time + S + V(s/es), S + will have + V3',
    vocabItems: [
      {
        word: 'course',
        phonetic: '/kɔːrs/',
        meaning: 'món ăn theo trình tự bữa tiệc (khai vị, món chính, tráng miệng)',
        example: 'A traditional French dinner may include five courses.',
        type: 'noun',
        level: 'easy',
        topicTag: 'dining_food',
      },
    ],
  },
  {
    id: 'bank-food-08',
    topic: 'dining_food',
    grammar: 'conditionals_passive',
    level: '750-850',
    prompt: '______ any guest have severe nut allergies, please inform your server prior to ordering.',
    options: opts('If', 'Should', 'Were', 'Unless'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy cực hay gặp ở Part 5: thấy "any guest" số ít rồi nhìn "have" nguyên mẫu nên loại "If" mà quên đảo ngữ "Should"!',
    explanationVi: 'Động từ "have" ở dạng nguyên mẫu với chủ ngữ số ít "any guest" → đây là đảo ngữ câu điều kiện loại 1: "Should + S + V0" (= If any guest should have...) → chọn "Should".',
    socraticHintVi: 'Tại sao chủ ngữ số ít "any guest" lại đi với "have" nguyên mẫu thay vì "has"? Từ nào đứng đầu câu kéo động từ về nguyên mẫu?',
    theoryTitle: 'Đảo ngữ Câu điều kiện Loại 1 (Should)',
    theoryFormula: 'Should + S + V(nguyên mẫu), please + V0 / S + will + V0',
    vocabItems: [
      {
        word: 'allergy',
        phonetic: '/ˈælərdʒi/',
        meaning: 'chứng dị ứng (thức ăn, phấn hoa)',
        example: 'Please list any food allergies on the registration form.',
        type: 'noun',
        level: 'medium',
        topicTag: 'dining_food',
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. CONSTRUCTION & TECH (Xây dựng & Kỹ thuật) — 8 questions
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'bank-const-01',
    topic: 'construction_tech',
    grammar: 'word_form',
    level: '450-550',
    prompt: 'Wearing a hard hat is a strict safety ______ on all active construction sites.',
    options: opts('require', 'required', 'requirement', 'requiring'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "safety" là danh từ rồi tưởng chỗ trống không cần danh từ nữa, thực ra "safety requirement" là danh từ ghép!',
    explanationVi: 'Cụm "a strict safety ___" cần một danh từ chính làm bổ ngữ sau mạo từ "a" → chọn "requirement" (yêu cầu an toàn bắt buộc).',
    socraticHintVi: 'Mạo từ "a" đứng đầu cụm "a strict safety ___" đòi hỏi từ cuối cụm phải là từ loại gì?',
    theoryTitle: 'Danh từ ghép đứng sau Mạo từ + Tính từ',
    theoryFormula: 'a/an/the + ADJ + NOUN1 + NOUN2 (chính)',
    vocabItems: [
      {
        word: 'construction site',
        phonetic: '/kənˈstrʌkʃn saɪt/',
        meaning: 'công trường xây dựng',
        example: 'Unauthorized visitors are not permitted on the construction site.',
        type: 'phrase',
        level: 'easy',
        topicTag: 'construction_tech',
      },
    ],
  },
  {
    id: 'bank-const-02',
    topic: 'construction_tech',
    grammar: 'tenses',
    level: '450-550',
    prompt: 'The civil engineers ______ the bridge foundation thoroughly before approving the final blueprint yesterday.',
    options: opts('inspect', 'inspected', 'will inspect', 'are inspecting'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy bị đánh lạc hướng bởi V-ing "approving" ở giữa câu mà không đọc mốc thời gian "yesterday" ở cuối câu.',
    explanationVi: 'Trạng từ thời gian "yesterday" (hôm qua) yêu cầu động từ chính chia thì Quá khứ đơn → chọn "inspected".',
    socraticHintVi: 'Cuối câu có dấu hiệu thời gian rõ ràng là gì? Hành động đã chấm dứt hoàn toàn trong quá khứ chia thì nào?',
    theoryTitle: 'Quá khứ đơn với mốc thời gian xác định',
    theoryFormula: 'S + V2/ed ... yesterday / last week / ago',
    vocabItems: [
      {
        word: 'blueprint',
        phonetic: '/ˈbluːprɪnt/',
        meaning: 'bản vẽ kỹ thuật, bản thiết kế công trình',
        example: 'The architect updated the blueprint after the site survey.',
        type: 'noun',
        level: 'medium',
        topicTag: 'construction_tech',
      },
      {
        word: 'inspect',
        phonetic: '/ɪnˈspekt/',
        meaning: 'kiểm tra kỹ lưỡng, nghiệm thu kỹ thuật',
        example: 'Safety officers inspect the cranes once a month.',
        type: 'verb',
        level: 'medium',
        topicTag: 'construction_tech',
      },
    ],
  },
  {
    id: 'bank-const-03',
    topic: 'construction_tech',
    grammar: 'prepositions_conj',
    level: '450-550',
    prompt: 'The main parking garage will remain closed ______ the two-week structural renovation.',
    options: opts('while', 'during', 'because', 'unless'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy kinh điển Part 5: "while" (trong khi) và "during" (trong suốt) nghĩa rất giống nhau, nhưng "while" cần mệnh đề!',
    explanationVi: 'Sau chỗ trống là cụm danh từ "the two-week structural renovation" (không có động từ) → chọn giới từ "during".',
    socraticHintVi: 'Phía sau chỗ trống là một khoảng thời gian dạng cụm danh từ hay là một mệnh đề có chủ ngữ + động từ?',
    theoryTitle: 'Phân biệt During (+ Danh từ) và While (+ Mệnh đề)',
    theoryFormula: 'during + Noun Phrase  ≠  while + S + V',
    vocabItems: [
      {
        word: 'renovation',
        phonetic: '/ˌrenəˈveɪʃn/',
        meaning: 'việc cải tạo, trùng tu, nâng cấp công trình',
        example: 'The library will reopen after its summer renovation.',
        type: 'noun',
        level: 'medium',
        topicTag: 'construction_tech',
      },
    ],
  },
  {
    id: 'bank-const-04',
    topic: 'construction_tech',
    grammar: 'conditionals_passive',
    level: '600-700',
    prompt: 'The backup power generator ______ by certified technicians every six months to prevent outages.',
    options: opts('services', 'is servicing', 'is serviced', 'has serviced'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "every six months" rồi vội chọn hiện tại đơn chủ động (services) mà quên "by certified technicians"!',
    explanationVi: 'Chủ ngữ là máy phát điện ("generator") + dấu hiệu bị động "by certified technicians" + định kỳ "every six months" → chia Bị động hiện tại đơn: "is serviced".',
    socraticHintVi: 'Nhìn cụm "by certified technicians" (bởi các kỹ thuật viên) — câu này là chủ động hay bị động?',
    theoryTitle: 'Bị động Hiện tại đơn cho lịch bảo trì định kỳ',
    theoryFormula: 'S (vật) + is/are + V3 + by + tác nhân',
    vocabItems: [
      {
        word: 'outage',
        phonetic: '/ˈaʊtɪdʒ/',
        meaning: 'sự cố mất điện / gián đoạn hệ thống',
        example: 'The storm caused a brief power outage across the district.',
        type: 'noun',
        level: 'medium',
        topicTag: 'construction_tech',
      },
    ],
  },
  {
    id: 'bank-const-05',
    topic: 'construction_tech',
    grammar: 'relative_clauses',
    level: '600-700',
    prompt: 'Contractors ______ bids are submitted after the 5:00 P.M. deadline will not be considered.',
    options: opts('who', 'whom', 'whose', 'which'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "Contractors" là người nên bấm ngay "who", nhưng ngay sau chỗ trống là danh từ "bids" (hồ sơ thầu của họ)!',
    explanationVi: 'Cần đại từ quan hệ chỉ sở hữu liên kết "Contractors" với danh từ "bids" (hồ sơ dự thầu của nhà thầu) → chọn "whose".',
    socraticHintVi: 'Sau chỗ trống là danh từ "bids" (không có mạo từ a/the). Đại từ quan hệ nào diễn tả sở hữu "của ai đó"?',
    theoryTitle: 'Đại từ quan hệ sở hữu Whose + Danh từ',
    theoryFormula: 'N (người/vật) + whose + Noun + V',
    vocabItems: [
      {
        word: 'contractor',
        phonetic: '/ˈkɒntræktər/',
        meaning: 'nhà thầu xây dựng / bên nhận khoán',
        example: 'We selected an experienced contractor for the office expansion.',
        type: 'noun',
        level: 'medium',
        topicTag: 'construction_tech',
      },
    ],
  },
  {
    id: 'bank-const-06',
    topic: 'construction_tech',
    grammar: 'word_form',
    level: '600-700',
    prompt: 'The newly installed solar panels operate much more ______ than the older units did.',
    options: opts('efficient', 'efficiency', 'efficiently', 'efficiencies'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "more ___ than" tưởng so sánh hơn của tính từ nên chọn "efficient", nhưng động từ chính là "operate" (động từ thường)!',
    explanationVi: 'Động từ thường "operate" (vận hành) cần trạng từ bổ nghĩa → dạng so sánh hơn của trạng từ là "more efficiently".',
    socraticHintVi: 'Động từ "operate" là động từ to-be/nối hay động từ hành động thường? Bổ nghĩa cho động từ hành động dùng tính từ hay trạng từ?',
    theoryTitle: 'So sánh hơn với Trạng từ bổ nghĩa Động từ thường',
    theoryFormula: 'V(thường) + more + ADV (-ly) + than',
    vocabItems: [
      {
        word: 'solar panel',
        phonetic: '/ˌsəʊlər ˈpænl/',
        meaning: 'tấm pin năng lượng mặt trời',
        example: 'Rooftop solar panels lowered the factory electricity bill.',
        type: 'phrase',
        level: 'easy',
        topicTag: 'construction_tech',
      },
    ],
  },
  {
    id: 'bank-const-07',
    topic: 'construction_tech',
    grammar: 'relative_clauses',
    level: '750-850',
    prompt: 'All wiring materials ______ in the north tower must comply with updated fire-safety regulations.',
    options: opts('using', 'used', 'are used', 'use'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy chọn "are used" làm câu dư 2 động từ chính (vì câu đã có động từ chính "must comply")!',
    explanationVi: 'Câu đã có động từ chính "must comply", nên phần chỗ trống là mệnh đề quan hệ rút gọn dạng bị động ("which are used" → "used") → chọn "used".',
    socraticHintVi: 'Tìm động từ chính của cả câu trước ("must comply"). Vậy chỗ trống chỉ là rút gọn mệnh đề quan hệ — vật liệu TỰ dùng hay ĐƯỢC dùng?',
    theoryTitle: 'Rút gọn Mệnh đề quan hệ dạng Bị động (V3/ed)',
    theoryFormula: 'N + V3/ed (rút gọn từ which is/are V3) + V(chính)',
    vocabItems: [
      {
        word: 'comply with',
        phonetic: '/kəmˈplaɪ wɪð/',
        meaning: 'tuân thủ (quy định, tiêu chuẩn an toàn)',
        example: 'Every building must comply with municipal safety codes.',
        type: 'phrase',
        level: 'medium',
        topicTag: 'construction_tech',
      },
    ],
  },
  {
    id: 'bank-const-08',
    topic: 'construction_tech',
    grammar: 'prepositions_conj',
    level: '750-850',
    prompt: 'Heavy machinery may not be moved onto the site ______ the municipal permit has been officially issued.',
    options: opts('until', 'despite', 'because of', 'during'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy thấy 3 đáp án giới từ nhưng phía sau là cả mệnh đề "the municipal permit has been officially issued"!',
    explanationVi: 'Sau chỗ trống là một mệnh đề hoàn chỉnh và mang nghĩa "không được phép ... cho đến khi giấy phép được cấp" → chọn liên từ "until".',
    socraticHintVi: 'Loại ngay 3 phương án chỉ đi với cụm danh từ! Phương án duy nhất đứng trước cả mệnh đề S+V là từ nào?',
    theoryTitle: 'Liên từ thời gian Until + Mệnh đề',
    theoryFormula: 'not ... until + S + V (cho đến khi)',
    vocabItems: [
      {
        word: 'permit',
        phonetic: '/ˈpɜːrmɪt/',
        meaning: 'giấy phép (xây dựng, đỗ xe, hoạt động)',
        example: 'We applied for a city construction permit last month.',
        type: 'noun',
        level: 'medium',
        topicTag: 'construction_tech',
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. OFFICE & HR (Nghề nghiệp & Văn phòng) — 8 questions
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'bank-hr-01',
    topic: 'office_hr',
    grammar: 'word_form',
    level: '450-550',
    prompt: 'Every ______ for the marketing coordinator position must submit a portfolio and two references.',
    options: opts('apply', 'application', 'applicant', 'applicable'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy 2 danh từ giống gốc: "application" (đơn xin việc) vs "applicant" (người nộp đơn — ứng viên)!',
    explanationVi: 'Động từ phía sau là "must submit a portfolio" (phải nộp hồ sơ năng lực) → chủ ngữ phải là NGƯỜI nộp đơn → chọn "applicant".',
    socraticHintVi: 'Ai mới là đối tượng thực hiện hành động "submit a portfolio" — tờ đơn (application) hay ứng viên (applicant)?',
    theoryTitle: 'Phân biệt Danh từ chỉ Người vs Danh từ chỉ Vật',
    theoryFormula: 'applicant (ứng viên) ≠ application (lá đơn xin việc)',
    vocabItems: [
      {
        word: 'applicant',
        phonetic: '/ˈæplɪkənt/',
        meaning: 'ứng viên nộp đơn xin việc',
        example: 'Over forty applicants interviewed for the analyst role.',
        type: 'noun',
        level: 'easy',
        topicTag: 'office_hr',
      },
    ],
  },
  {
    id: 'bank-hr-02',
    topic: 'office_hr',
    grammar: 'tenses',
    level: '450-550',
    prompt: 'Ms. Takahashi ______ the regional sales division for nearly eight years before being promoted to vice president.',
    options: opts('supervises', 'supervised', 'will supervise', 'is supervising'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy thấy "for nearly eight years" rồi vội chọn hiện tại hoàn thành mà quên cụm "before being promoted" (đã kết thúc trong quá khứ)!',
    explanationVi: 'Hành động quản lý phòng kinh doanh diễn ra và đã kết thúc trước khi bà được thăng chức trong quá khứ → chọn Quá khứ đơn "supervised".',
    socraticHintVi: 'Bà ấy hiện nay còn làm quản lý phòng kinh doanh nữa không hay đã lên làm Phó Chủ tịch rồi?',
    theoryTitle: 'Quá khứ đơn cho khoảng thời gian đã chấm dứt',
    theoryFormula: 'S + V2 + for [khoảng thời gian] + before + mốc quá khứ',
    vocabItems: [
      {
        word: 'supervise',
        phonetic: '/ˈsuːpərvaɪz/',
        meaning: 'giám sát, quản lý nhân viên / bộ phận',
        example: 'She supervises a team of twelve software engineers.',
        type: 'verb',
        level: 'medium',
        topicTag: 'office_hr',
      },
    ],
  },
  {
    id: 'bank-hr-03',
    topic: 'office_hr',
    grammar: 'prepositions_conj',
    level: '450-550',
    prompt: 'Full-time employees are eligible ______ paid parental leave after completing six months of service.',
    options: opts('for', 'with', 'at', 'from'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy dịch theo tiếng Việt "đủ điều kiện với..." rồi chọn nhầm "with"!',
    explanationVi: 'Cụm cố định cực hay ra thi TOEIC: "be eligible for + N" (đủ điều kiện hưởng quyền lợi gì) → chọn "for".',
    socraticHintVi: 'Cụm tính từ "eligible ___" luôn đi với một giới từ cố định mang nghĩa "cho/hưởng quyền lợi gì".',
    theoryTitle: 'Cụm giới từ cố định với Eligible',
    theoryFormula: 'be eligible for + Noun  |  be eligible to + V0',
    vocabItems: [
      {
        word: 'eligible',
        phonetic: '/ˈelɪdʒəbl/',
        meaning: 'đủ điều kiện, đủ tiêu chuẩn',
        example: 'Interns are eligible for a monthly commuter stipend.',
        type: 'adj',
        level: 'medium',
        topicTag: 'office_hr',
      },
    ],
  },
  {
    id: 'bank-hr-04',
    topic: 'office_hr',
    grammar: 'conditionals_passive',
    level: '450-550',
    prompt: 'The quarterly staff workshop has been ______ to Thursday afternoon due to a scheduling conflict.',
    options: opts('reschedule', 'rescheduling', 'rescheduled', 'reschedules'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy nhầm giữa "has been + V-ing" (chủ động) và "has been + V3" (bị động)!',
    explanationVi: 'Buổi hội thảo ("workshop") không tự dời lịch được mà ĐƯỢC dời lịch sang chiều thứ Năm → chia bị động "has been rescheduled".',
    socraticHintVi: 'Sau "has been" mà chủ ngữ là sự vật ("workshop") và phía sau không có tân ngữ thì dùng V-ing hay V3?',
    theoryTitle: 'Bị động Hiện tại hoàn thành',
    theoryFormula: 'has / have + been + V3/ed',
    vocabItems: [
      {
        word: 'reschedule',
        phonetic: '/ˌriːˈskedʒuːl/',
        meaning: 'dời lịch, sắp xếp lại thời gian',
        example: 'We had to reschedule the interview because of flight delays.',
        type: 'verb',
        level: 'easy',
        topicTag: 'office_hr',
      },
    ],
  },
  {
    id: 'bank-hr-05',
    topic: 'office_hr',
    grammar: 'relative_clauses',
    level: '600-700',
    prompt: 'Any employee ______ wishes to attend the leadership seminar should register online by Friday.',
    options: opts('who', 'which', 'whose', 'whom'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy nhầm giữa "who" và "whom" — sau chỗ trống là động từ "wishes" nên cần đại từ làm CHỦ NGỮ!',
    explanationVi: 'Thay thế cho danh từ chỉ người ("Any employee") và làm chủ ngữ cho động từ "wishes" → chọn "who".',
    socraticHintVi: 'Sau chỗ trống là động từ "wishes" (chưa có chủ ngữ). Với danh từ chỉ người làm chủ ngữ ta dùng "who" hay "whom"?',
    theoryTitle: 'Phân biệt Who (+ V) và Whom (+ S + V)',
    theoryFormula: 'Person + who + V  ≠  Person + whom + S + V',
    vocabItems: [
      {
        word: 'seminar',
        phonetic: '/ˈsemɪnɑːr/',
        meaning: 'hội thảo chuyên đề, buổi tập huấn',
        example: 'The HR department organized a seminar on workplace wellness.',
        type: 'noun',
        level: 'easy',
        topicTag: 'office_hr',
      },
    ],
  },
  {
    id: 'bank-hr-06',
    topic: 'office_hr',
    grammar: 'word_form',
    level: '600-700',
    prompt: 'The board of directors was ______ impressed by the intern’s data presentation.',
    options: opts('deep', 'depth', 'deeply', 'deepen'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy cực quen: thấy động từ to-be "was" ngay trước chỗ trống nên chọn ngay tính từ "deep", quên nhìn "impressed" phía sau!',
    explanationVi: 'Phía sau chỗ trống đã có tính từ/phân từ "impressed" (ấn tượng), nên giữa "was" và "impressed" cần Trạng từ bổ nghĩa mức độ → chọn "deeply".',
    socraticHintVi: 'Nhìn kỹ phía sau chỗ trống có từ "impressed" rồi! Từ nào bổ nghĩa cho tính từ "impressed"?',
    theoryTitle: 'Trạng từ đứng giữa To-be và Tính từ / V3',
    theoryFormula: 'be + ADV (-ly) + ADJ / V3',
    vocabItems: [
      {
        word: 'board of directors',
        phonetic: '/ˌbɔːrd əv dəˈrektərz/',
        meaning: 'hội đồng quản trị',
        example: 'The board of directors approved the annual expansion plan.',
        type: 'phrase',
        level: 'medium',
        topicTag: 'office_hr',
      },
    ],
  },
  {
    id: 'bank-hr-07',
    topic: 'office_hr',
    grammar: 'prepositions_conj',
    level: '750-850',
    prompt: 'Please notify the reception desk ______ advance if your client requires a visitor parking pass.',
    options: opts('in', 'on', 'at', 'by'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy hay chọn nhầm "on advance" hoặc "by advance" theo cảm tính!',
    explanationVi: 'Cụm trạng ngữ cố định "in advance" mang nghĩa "trước (báo trước, đặt trước)" → chọn "in".',
    socraticHintVi: 'Cụm cố định nghĩa là "trước thời hạn" trong tiếng Anh là "___ advance".',
    theoryTitle: 'Cụm giới từ cố định trong Văn phòng',
    theoryFormula: 'in advance (trước) · on schedule (đúng tiến độ) · at capacity (đầy chỗ)',
    vocabItems: [
      {
        word: 'notify',
        phonetic: '/ˈnəʊtɪfaɪ/',
        meaning: 'thông báo chính thức',
        example: 'Please notify your supervisor if you will be absent.',
        type: 'verb',
        level: 'easy',
        topicTag: 'office_hr',
      },
    ],
  },
  {
    id: 'bank-hr-08',
    topic: 'office_hr',
    grammar: 'conditionals_passive',
    level: '750-850',
    prompt: 'If the new payroll software ______ installed on schedule, HR will save ten hours of processing each week.',
    options: opts('is', 'was', 'will be', 'had been'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy dịch "sẽ được cài đặt" nên chọn ngay "will be" trong mệnh đề If — tuyệt đối không dùng "will" trong mệnh đề If!',
    explanationVi: 'Câu điều kiện loại 1 (vế chính có "will save") → mệnh đề If chia Hiện tại đơn dạng bị động: "is installed" (không dùng "will be" sau If).',
    socraticHintVi: 'Vế sau có "will save" (điều kiện loại 1). Trong mệnh đề "If", ta có được dùng "will" không?',
    theoryTitle: 'Câu điều kiện Loại 1 (Không dùng Will trong mệnh đề If)',
    theoryFormula: 'If + S + Hiện tại đơn (is/are V3), S + will + V0',
    vocabItems: [
      {
        word: 'payroll',
        phonetic: '/ˈpeɪrəʊl/',
        meaning: 'bảng lương, hệ thống chi trả lương nhân viên',
        example: 'The finance team processes payroll on the 25th of every month.',
        type: 'noun',
        level: 'medium',
        topicTag: 'office_hr',
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. TRAVEL & HOTEL (Du lịch & Khách sạn) — 8 questions
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'bank-trv-01',
    topic: 'travel_hotel',
    grammar: 'word_form',
    level: '450-550',
    prompt: 'Guests staying at Harborview Hotel receive a ______ shuttle ride to the international airport.',
    options: opts('compliment', 'complimentary', 'complimented', 'complimenting'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy từ vựng: "compliment" là lời khen, còn tính từ "complimentary" trong khách sạn nghĩa là MIỄN PHÍ!',
    explanationVi: 'Trước cụm danh từ "shuttle ride" cần tính từ mang nghĩa "miễn phí" → chọn "complimentary".',
    socraticHintVi: 'Cần tính từ đứng sau mạo từ "a" và trước "shuttle ride". Trong khách sạn từ nào mang nghĩa "miễn phí"?',
    theoryTitle: 'Từ vựng + Từ loại quen thuộc ngành Khách sạn',
    theoryFormula: 'complimentary (adj) = free of charge (miễn phí)',
    vocabItems: [
      {
        word: 'complimentary',
        phonetic: '/ˌkɒmplɪˈmentri/',
        meaning: 'miễn phí (dịch vụ tặng kèm cho khách)',
        example: 'All hotel rooms include complimentary high-speed Wi-Fi.',
        type: 'adj',
        level: 'medium',
        topicTag: 'travel_hotel',
      },
    ],
  },
  {
    id: 'bank-trv-02',
    topic: 'travel_hotel',
    grammar: 'tenses',
    level: '450-550',
    prompt: 'Flight WN-204 to Osaka ______ from Gate 14B in twenty minutes, so please proceed to boarding.',
    options: opts('departed', 'departs', 'has departed', 'was departing'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy thấy "in twenty minutes" (20 phút nữa) nhưng trong 4 đáp án không có "will depart" → nhớ Hiện tại đơn dùng cho lịch trình bay/tàu!',
    explanationVi: 'Lịch trình cố định của máy bay, tàu hỏa, xe buýt dùng thì Hiện tại đơn ngay cả khi diễn tả sự việc sắp diễn ra → chọn "departs".',
    socraticHintVi: 'Chuyến bay đã cất cánh chưa? Với lịch trình cố định của sân bay/nhà ga, ta dùng thì nào?',
    theoryTitle: 'Hiện tại đơn diễn tả Lịch trình cố định',
    theoryFormula: 'Flight / Train / Bus + V(s/es) (lịch khởi hành cố định)',
    vocabItems: [
      {
        word: 'depart',
        phonetic: '/dɪˈpɑːrt/',
        meaning: 'khởi hành, rời bến / cất cánh',
        example: 'The express train departs from Platform 3 at 8:15 A.M.',
        type: 'verb',
        level: 'easy',
        topicTag: 'travel_hotel',
      },
    ],
  },
  {
    id: 'bank-trv-03',
    topic: 'travel_hotel',
    grammar: 'prepositions_conj',
    level: '450-550',
    prompt: 'All regional flights were temporarily delayed ______ severe fog near the runway.',
    options: opts('because', 'because of', 'although', 'since'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy cực phổ biến: "because" và "since" đều mang nghĩa "bởi vì" nhưng phải đi với cả mệnh đề S + V!',
    explanationVi: 'Sau chỗ trống chỉ là cụm danh từ "severe fog near the runway" (sương mù dày gần đường băng) → chọn giới từ chỉ nguyên nhân "because of".',
    socraticHintVi: '"severe fog near the runway" có động từ chia thì không? Nếu không có động từ thì loại ngay các liên từ nào?',
    theoryTitle: 'Because of (+ Danh từ) vs Because/Since (+ Mệnh đề)',
    theoryFormula: 'because of / due to + Noun Phrase',
    vocabItems: [
      {
        word: 'runway',
        phonetic: '/ˈrʌnweɪ/',
        meaning: 'đường băng sân bay',
        example: 'Maintenance crews cleared snow from the main runway.',
        type: 'noun',
        level: 'easy',
        topicTag: 'travel_hotel',
      },
    ],
  },
  {
    id: 'bank-trv-04',
    topic: 'travel_hotel',
    grammar: 'conditionals_passive',
    level: '600-700',
    prompt: 'The conference ballroom can easily ______ up to 350 delegates for the international tourism summit.',
    options: opts('accommodate', 'be accommodated', 'accommodating', 'accommodation'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy thấy chủ ngữ chỉ vật ("conference ballroom") rồi vội chọn bị động "be accommodated"!',
    explanationVi: 'Phía sau chỗ trống có tân ngữ trực tiếp "up to 350 delegates" (chứa được tới 350 đại biểu) → chia chủ động sau "can": "accommodate".',
    socraticHintVi: 'Nhìn phía sau chỗ trống có tân ngữ "up to 350 delegates" — có tân ngữ trực tiếp thì dùng chủ động hay bị động?',
    theoryTitle: 'Phân biệt Chủ động vs Bị động dựa vào Tân ngữ phía sau',
    theoryFormula: 'can + V0 + Object (chủ động) ≠ can + be + V3 + Prep (bị động)',
    vocabItems: [
      {
        word: 'accommodate',
        phonetic: '/əˈkɒmədeɪt/',
        meaning: 'chứa được (số lượng khách) / đáp ứng nhu cầu',
        example: 'This boutique hotel can accommodate large tour groups.',
        type: 'verb',
        level: 'medium',
        topicTag: 'travel_hotel',
      },
    ],
  },
  {
    id: 'bank-trv-05',
    topic: 'travel_hotel',
    grammar: 'relative_clauses',
    level: '600-700',
    prompt: 'The travel agency sent an updated itinerary, ______ included hotel confirmation numbers and train times.',
    options: opts('that', 'which', 'what', 'where'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy dấu phẩy: "that" KHÔNG BAO GIỜ đứng sau dấu phẩy trong mệnh đề quan hệ không xác định!',
    explanationVi: 'Có dấu phẩy đứng trước chỗ trống và thay thế cho danh từ chỉ vật "an updated itinerary" làm chủ ngữ cho "included" → bắt buộc chọn "which".',
    socraticHintVi: 'Thấy dấu phẩy ngay trước chỗ trống → ta phải loại ngay đại từ quan hệ nào đầu tiên?',
    theoryTitle: 'Mệnh đề quan hệ không xác định (Có dấu phẩy)',
    theoryFormula: 'N (vật), which + V (CẤM dùng "that" sau dấu phẩy)',
    vocabItems: [
      {
        word: 'itinerary',
        phonetic: '/aɪˈtɪnəreri/',
        meaning: 'lịch trình chi tiết chuyến đi',
        example: 'Please print a copy of your travel itinerary.',
        type: 'noun',
        level: 'medium',
        topicTag: 'travel_hotel',
      },
    ],
  },
  {
    id: 'bank-trv-06',
    topic: 'travel_hotel',
    grammar: 'word_form',
    level: '600-700',
    prompt: 'Passengers are advised to confirm their hotel ______ at least 48 hours prior to arrival.',
    options: opts('reserve', 'reserved', 'reservations', 'reserving'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "hotel" là danh từ rồi ngại điền thêm danh từ — thực ra "hotel reservations" (đặt phòng khách sạn) là cụm danh từ ghép cực quen!',
    explanationVi: 'Sau tính từ sở hữu "their" + danh từ phụ "hotel" cần danh từ chính số nhiều "reservations" (các đặt phòng khách sạn).',
    socraticHintVi: 'Sau "confirm their hotel ___", ta cần điền danh từ chỉ "việc đặt phòng".',
    theoryTitle: 'Danh từ ghép sau Tính từ sở hữu',
    theoryFormula: 'their + Noun1 (hotel) + Noun2 (reservations)',
    vocabItems: [
      {
        word: 'reservation',
        phonetic: '/ˌrezərˈveɪʃn/',
        meaning: 'sự đặt chỗ trước (phòng khách sạn, bàn ăn, vé)',
        example: 'You can cancel your reservation free of charge before noon.',
        type: 'noun',
        level: 'easy',
        topicTag: 'travel_hotel',
      },
    ],
  },
  {
    id: 'bank-trv-07',
    topic: 'travel_hotel',
    grammar: 'tenses',
    level: '750-850',
    prompt: 'The resort ______ its beachfront suites since January and plans to reopen them in May.',
    options: opts('renovated', 'has been renovating', 'will renovate', 'renovates'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy chọn "renovated" (quá khứ đơn) mà không để ý vế sau "plans to reopen them in May" (tức là hiện tại vẫn đang sửa)!',
    explanationVi: 'Bắt đầu từ "since January" và vẫn đang tiếp diễn tới hiện tại (chưa mở lại cho tới tháng 5) → chia Hiện tại hoàn thành tiếp diễn "has been renovating".',
    socraticHintVi: 'Việc sửa chữa đã xong chưa hay vẫn đang diễn ra liên tục từ tháng 1 đến giờ?',
    theoryTitle: 'Hiện tại hoàn thành tiếp diễn với Since',
    theoryFormula: 'S + has/have + been + V-ing + since + mốc quá khứ',
    vocabItems: [
      {
        word: 'suite',
        phonetic: '/swiːt/',
        meaning: 'phòng hạng sang nhiều gian trong khách sạn',
        example: 'The honeymoon suite features a private oceanfront balcony.',
        type: 'noun',
        level: 'medium',
        topicTag: 'travel_hotel',
      },
    ],
  },
  {
    id: 'bank-trv-08',
    topic: 'travel_hotel',
    grammar: 'prepositions_conj',
    level: '750-850',
    prompt: '______ you prefer an aisle seat or a window seat, check-in opens online 24 hours before departure.',
    options: opts('Whether', 'If', 'Either', 'Both'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy hay nhầm "Either ... or" với "Whether ... or": ở đây có cả mệnh đề "you prefer ..." nên phải dùng liên từ "Whether"!',
    explanationVi: 'Cấu trúc "Whether + S + V + A or B, ..." mang nghĩa "Dù bạn thích A hay B thì..." → chọn "Whether" (không dùng "If" khi đứng đầu câu kiểu nhượng bộ với "or").',
    socraticHintVi: 'Cặp liên từ đứng đầu câu mở ra 2 lựa chọn ("Dù bạn chọn A hay B...") là cặp từ nào?',
    theoryTitle: 'Cấu trúc Whether ... or ... (Dù ... hay ...)',
    theoryFormula: 'Whether + S + V + A or B, main clause',
    vocabItems: [
      {
        word: 'aisle',
        phonetic: '/aɪl/',
        meaning: 'lối đi giữa các hàng ghế (máy bay, rạp, siêu thị)',
        example: 'I always request an aisle seat on long international flights.',
        type: 'noun',
        level: 'medium',
        topicTag: 'travel_hotel',
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. FINANCE & SHOPPING (Tài chính & Mua sắm) — 8 questions
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'bank-fin-01',
    topic: 'finance_shopping',
    grammar: 'word_form',
    level: '450-550',
    prompt: 'Please attach all original receipts to receive full ______ for your business trip expenses.',
    options: opts('reimburse', 'reimbursed', 'reimbursement', 'reimbursing'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "receive" rồi phân vân giữa V3 và Danh từ — sau tính từ "full" luôn là Danh từ!',
    explanationVi: 'Sau ngoại động từ "receive" + tính từ "full" cần một danh từ làm tân ngữ → chọn "reimbursement" (khoản hoàn tiền).',
    socraticHintVi: 'Từ "full" (đầy đủ) là tính từ. Sau tính từ ta cần từ loại gì?',
    theoryTitle: 'Tính từ + Danh từ làm Tân ngữ',
    theoryFormula: 'V + ADJ (full) + NOUN (-ment)',
    vocabItems: [
      {
        word: 'reimbursement',
        phonetic: '/ˌriːɪmˈbɜːrsmənt/',
        meaning: 'sự hoàn trả tiền đã ứng trước',
        example: 'Submit your mileage log for travel reimbursement.',
        type: 'noun',
        level: 'medium',
        topicTag: 'finance_shopping',
      },
      {
        word: 'receipt',
        phonetic: '/rɪˈsiːt/',
        meaning: 'hóa đơn, biên lai thanh toán',
        example: 'Customers must show a receipt to exchange merchandise.',
        type: 'noun',
        level: 'easy',
        topicTag: 'finance_shopping',
      },
    ],
  },
  {
    id: 'bank-fin-02',
    topic: 'finance_shopping',
    grammar: 'tenses',
    level: '450-550',
    prompt: 'The accounting department ______ the vendor’s invoice as soon as the warehouse confirms delivery tomorrow.',
    options: opts('paid', 'has paid', 'will pay', 'was paying'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy động từ "confirms" ở hiện tại đơn rồi tưởng cả câu chia hiện tại, quên mất "tomorrow" cuối câu!',
    explanationVi: 'Mệnh đề thời gian "as soon as + Hiện tại đơn (confirms ... tomorrow)" đi với mệnh đề chính chia Tương lai đơn → chọn "will pay".',
    socraticHintVi: 'Cuối câu có "tomorrow" (ngày mai). Khi vế "as soon as" chia hiện tại đơn, vế chính chia thì gì?',
    theoryTitle: 'Mệnh đề thời gian Tương lai với As soon as',
    theoryFormula: 'S + will + V0 + as soon as + S + V(hiện tại đơn)',
    vocabItems: [
      {
        word: 'invoice',
        phonetic: '/ˈɪnvɔɪs/',
        meaning: 'hóa đơn yêu cầu thanh toán (thương mại B2B)',
        example: 'All invoices are payable within 30 days of issue.',
        type: 'noun',
        level: 'easy',
        topicTag: 'finance_shopping',
      },
    ],
  },
  {
    id: 'bank-fin-03',
    topic: 'finance_shopping',
    grammar: 'prepositions_conj',
    level: '450-550',
    prompt: 'All electronic appliances purchased from our store are covered ______ a two-year warranty.',
    options: opts('under', 'between', 'among', 'across'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy dịch theo tiếng Việt "được bảo hành trong..." nên hay phân vân — cụm chuẩn là "covered under/by a warranty"!',
    explanationVi: 'Cụm thuật ngữ mua sắm chuẩn TOEIC: "be covered under a warranty" (nằm trong diện được bảo hành) → chọn "under".',
    socraticHintVi: 'Cụm cố định trong chính sách bảo hành là "covered ___ a warranty".',
    theoryTitle: 'Cụm giới từ chuẩn về Bảo hành & Hợp đồng',
    theoryFormula: 'covered under a warranty · under the terms of the contract',
    vocabItems: [
      {
        word: 'warranty',
        phonetic: '/ˈwɒrənti/',
        meaning: 'chế độ bảo hành, giấy bảo hành',
        example: 'You can purchase an extended warranty for your new monitor.',
        type: 'noun',
        level: 'medium',
        topicTag: 'finance_shopping',
      },
    ],
  },
  {
    id: 'bank-fin-04',
    topic: 'finance_shopping',
    grammar: 'conditionals_passive',
    level: '600-700',
    prompt: 'Orders exceeding $100 will be ______ free of charge anywhere within the continental region.',
    options: opts('ship', 'shipped', 'shipping', 'shipment'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy nhầm danh từ "shipment" hoặc V-ing "shipping" sau "will be" — đơn hàng phải ĐƯỢC giao!',
    explanationVi: '"Orders" (các đơn hàng) là vật được vận chuyển miễn phí → chia bị động tương lai đơn: "will be shipped".',
    socraticHintVi: 'Sau "will be", chủ ngữ là "Orders" (đơn hàng) — đơn hàng tự đi giao hay ĐƯỢC giao?',
    theoryTitle: 'Bị động Tương lai đơn trong Thương mại',
    theoryFormula: 'S (vật) + will be + V3/ed',
    vocabItems: [
      {
        word: 'shipment',
        phonetic: '/ˈʃɪpmənt/',
        meaning: 'lô hàng gửi đi, chuyến giao hàng',
        example: 'Track your shipment using the code in your confirmation email.',
        type: 'noun',
        level: 'easy',
        topicTag: 'finance_shopping',
      },
    ],
  },
  {
    id: 'bank-fin-05',
    topic: 'finance_shopping',
    grammar: 'relative_clauses',
    level: '600-700',
    prompt: 'Customers ______ have enrolled in the loyalty program earn double points on weekend purchases.',
    options: opts('who', 'which', 'what', 'whose'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy kiểm tra nhanh phân biệt đại từ chỉ người làm chủ ngữ cho động từ "have enrolled".',
    explanationVi: '"Customers" là danh từ chỉ người, đứng trước động từ "have enrolled" → chọn đại từ quan hệ "who".',
    socraticHintVi: 'Danh từ "Customers" chỉ người hay vật? Phía sau là động từ "have enrolled" cần chủ ngữ.',
    theoryTitle: 'Đại từ quan hệ chỉ Người (Who)',
    theoryFormula: 'People + who + V',
    vocabItems: [
      {
        word: 'merchandise',
        phonetic: '/ˈmɜːrtʃəndaɪz/',
        meaning: 'hàng hóa bày bán (danh từ không đếm được)',
        example: 'Discounted seasonal merchandise cannot be returned for cash.',
        type: 'noun',
        level: 'medium',
        topicTag: 'finance_shopping',
      },
    ],
  },
  {
    id: 'bank-fin-06',
    topic: 'finance_shopping',
    grammar: 'word_form',
    level: '750-850',
    prompt: 'The chief financial officer presented a ______ breakdown of next year’s operating budget.',
    options: opts('comprehend', 'comprehensive', 'comprehensively', 'comprehension'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy nhầm nghĩa 2 từ cùng gốc: "comprehension" (sự đọc hiểu) vs "comprehensive" (toàn diện, đầy đủ chi tiết)!',
    explanationVi: 'Trước danh từ "breakdown" (bảng phân tích chi tiết) cần tính từ mang nghĩa "toàn diện" → chọn "comprehensive".',
    socraticHintVi: 'Giữa mạo từ "a" và danh từ "breakdown" ta cần từ loại gì?',
    theoryTitle: 'Tính từ học thuật đuôi -ive hay gặp trong Báo cáo',
    theoryFormula: 'a + ADJ (-ive) + NOUN (comprehensive breakdown/report)',
    vocabItems: [
      {
        word: 'comprehensive',
        phonetic: '/ˌkɒmprɪˈhensɪv/',
        meaning: 'toàn diện, bao quát đầy đủ chi tiết',
        example: 'The audit team published a comprehensive financial review.',
        type: 'adj',
        level: 'hard',
        topicTag: 'finance_shopping',
      },
    ],
  },
  {
    id: 'bank-fin-07',
    topic: 'finance_shopping',
    grammar: 'prepositions_conj',
    level: '750-850',
    prompt: '______ the online store offers generous seasonal discounts, many shoppers still prefer visiting the showroom.',
    options: opts('Even though', 'In spite of', 'Due to', 'Regardless of'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy 3 giới từ nghĩa rất kêu ("In spite of", "Due to", "Regardless of") nhưng sau chỗ trống là cả mệnh đề có động từ "offers"!',
    explanationVi: 'Sau chỗ trống là mệnh đề đầy đủ "the online store offers..." và 2 vế tương phản nhau → chỉ có liên từ "Even though" phù hợp.',
    socraticHintVi: 'Tìm động từ chia thì ngay sau chỗ trống ("offers"). Có S + V thì phải chọn Liên từ hay Giới từ?',
    theoryTitle: 'Even though (+ S + V) vs In spite of (+ N)',
    theoryFormula: 'Even though / Although + S + V, S + V',
    vocabItems: [
      {
        word: 'generous',
        phonetic: '/ˈdʒenərəs/',
        meaning: 'hào phóng, ưu đãi lớn',
        example: 'Members enjoy generous discounts during the anniversary sale.',
        type: 'adj',
        level: 'easy',
        topicTag: 'finance_shopping',
      },
    ],
  },
  {
    id: 'bank-fin-08',
    topic: 'finance_shopping',
    grammar: 'conditionals_passive',
    level: '750-850',
    prompt: 'Unless the promotional code ______ entered at checkout, the 15 percent discount will not apply.',
    options: opts('is', 'will be', 'were', 'has'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy "Unless" (= If ... not) đi với bị động hiện tại đơn — nhiều bạn thấy "will not apply" liền chọn "will be" hoặc "has" (thiếu been)!',
    explanationVi: '"Unless" hoạt động giống mệnh đề "If" (không dùng will); chủ ngữ "code" + "entered" (V3) cần to-be hiện tại đơn "is" → chọn "is".',
    socraticHintVi: '"Unless" = "Nếu không". Phía sau đã có V3 "entered", ta cần trợ động từ gì cho bị động hiện tại đơn?',
    theoryTitle: 'Câu điều kiện với Unless (= If ... not)',
    theoryFormula: 'Unless + S + is/are + V3, S + will not + V0',
    vocabItems: [
      {
        word: 'promotional',
        phonetic: '/prəˈməʊʃənl/',
        meaning: 'mang tính khuyến mãi, quảng bá',
        example: 'Enter the promotional code before confirming payment.',
        type: 'adj',
        level: 'medium',
        topicTag: 'finance_shopping',
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. HEALTH & SERVICE (Y tế & Dịch vụ Khách hàng) — 8 questions
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'bank-hlth-01',
    topic: 'health_service',
    grammar: 'word_form',
    level: '450-550',
    prompt: 'Our customer support team strives to answer every online inquiry as ______ as possible.',
    options: opts('prompt', 'promptly', 'promptness', 'prompted'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy thấy "as ___ as" tưởng chỉ điền tính từ (prompt), nhưng động từ chính ở đây là "answer" (trả lời nhanh chóng)!',
    explanationVi: 'Cấu trúc "as + ADV + as possible" bổ nghĩa cho động từ thường "answer" → chọn trạng từ "promptly" (kịp thời, nhanh chóng).',
    socraticHintVi: 'Chỗ trống bổ nghĩa cho động từ "answer" (trả lời như thế nào) → dùng tính từ hay trạng từ?',
    theoryTitle: 'So sánh bằng với Trạng từ (as + ADV + as)',
    theoryFormula: 'V(thường) + ... + as + ADV (-ly) + as possible',
    vocabItems: [
      {
        word: 'promptly',
        phonetic: '/ˈprɒmptli/',
        meaning: 'ngay lập tức, kịp thời, đúng giờ',
        example: 'The clinic responded promptly to the patient’s email.',
        type: 'adv',
        level: 'easy',
        topicTag: 'health_service',
      },
      {
        word: 'inquiry',
        phonetic: '/ɪnˈkwaɪəri/',
        meaning: 'câu hỏi thắc mắc, yêu cầu tra cứu thông tin',
        example: 'Direct all billing inquiries to our service hotline.',
        type: 'noun',
        level: 'medium',
        topicTag: 'health_service',
      },
    ],
  },
  {
    id: 'bank-hlth-02',
    topic: 'health_service',
    grammar: 'tenses',
    level: '450-550',
    prompt: 'Dr. Nguyen ______ patients at the riverside clinic on Mondays and Wednesdays.',
    options: opts('sees', 'saw', 'has seen', 'was seeing'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy thấy tên riêng + "on Mondays and Wednesdays" tưởng chuyện đã qua — số nhiều "Mondays" chỉ lịch lặp lại hàng tuần!',
    explanationVi: '"on Mondays and Wednesdays" (vào các thứ Hai và thứ Tư hằng tuần) là lịch làm việc lặp lại đều đặn → chia Hiện tại đơn "sees".',
    socraticHintVi: 'Lưu ý chữ "s" sau "Mondays and Wednesdays": đây là 1 ngày quá khứ hay lịch khám định kỳ hằng tuần?',
    theoryTitle: 'Hiện tại đơn với lịch lặp lại hằng tuần',
    theoryFormula: 'S (số ít) + V(s/es) + on Mondays / every week',
    vocabItems: [
      {
        word: 'clinic',
        phonetic: '/ˈklɪnɪk/',
        meaning: 'phòng khám đa khoa / chuyên khoa',
        example: 'The dental clinic recently extended its evening hours.',
        type: 'noun',
        level: 'easy',
        topicTag: 'health_service',
      },
    ],
  },
  {
    id: 'bank-hlth-03',
    topic: 'health_service',
    grammar: 'prepositions_conj',
    level: '450-550',
    prompt: 'New patients should arrive fifteen minutes ______ their scheduled consultation to complete intake forms.',
    options: opts('before', 'until', 'during', 'between'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy chọn "until" do dịch thoáng — nhưng phải đến TRƯỚC giờ hẹn 15 phút để điền phiếu!',
    explanationVi: 'Ngữ cảnh yêu cầu đến trước buổi tư vấn 15 phút để điền hồ sơ → chọn giới từ "before".',
    socraticHintVi: 'Bệnh nhân cần đến TRƯỚC hay TRONG KHI buổi khám bắt đầu để điền phiếu tiếp nhận?',
    theoryTitle: 'Giới từ chỉ thứ tự thời gian Before + N',
    theoryFormula: 'fifteen minutes before + Noun Phrase',
    vocabItems: [
      {
        word: 'consultation',
        phonetic: '/ˌkɒnslˈteɪʃn/',
        meaning: 'buổi tư vấn, buổi khám trao đổi với bác sĩ/chuyên gia',
        example: 'Your initial consultation lasts approximately 30 minutes.',
        type: 'noun',
        level: 'medium',
        topicTag: 'health_service',
      },
    ],
  },
  {
    id: 'bank-hlth-04',
    topic: 'health_service',
    grammar: 'conditionals_passive',
    level: '600-700',
    prompt: 'Medical records are strictly confidential and cannot ______ without the patient’s written consent.',
    options: opts('release', 'be released', 'releasing', 'released'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy chọn "released" (quên mất "be" sau "cannot") hoặc chọn "release" chủ động!',
    explanationVi: '"Medical records" (hồ sơ bệnh án) không tự công bố được mà không thể ĐƯỢC tiết lộ → sau "cannot" dùng bị động nguyên mẫu: "be released".',
    socraticHintVi: 'Sau động từ khuyết thiếu "cannot" muốn tạo thể bị động phải có chữ gì đứng trước V3?',
    theoryTitle: 'Bị động với Cannot (cannot be + V3)',
    theoryFormula: 'cannot + be + V3/ed',
    vocabItems: [
      {
        word: 'confidential',
        phonetic: '/ˌkɒnfɪˈdenʃl/',
        meaning: 'bảo mật, kín đáo, không được tiết lộ',
        example: 'All client feedback is treated as strictly confidential.',
        type: 'adj',
        level: 'medium',
        topicTag: 'health_service',
      },
      {
        word: 'consent',
        phonetic: '/kənˈsent/',
        meaning: 'sự đồng ý, văn bản chấp thuận',
        example: 'Parental consent is required for participants under 18.',
        type: 'noun',
        level: 'medium',
        topicTag: 'health_service',
      },
    ],
  },
  {
    id: 'bank-hlth-05',
    topic: 'health_service',
    grammar: 'relative_clauses',
    level: '600-700',
    prompt: 'The pharmacist ______ assisted me yesterday clearly explained how to take the prescription.',
    options: opts('who', 'which', 'whose', 'whom'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy nhanh: phân biệt "who" (làm chủ ngữ cho "assisted") và "whom" (làm tân ngữ).',
    explanationVi: '"The pharmacist" (dược sĩ) là người và làm chủ ngữ trực tiếp của động từ "assisted" → chọn "who".',
    socraticHintVi: '"The pharmacist" là người, và ngay sau chỗ trống là động từ "assisted" — chọn who hay whom?',
    theoryTitle: 'Mệnh đề quan hệ chỉ Người làm Chủ ngữ',
    theoryFormula: 'Person + who + V + Object',
    vocabItems: [
      {
        word: 'prescription',
        phonetic: '/prɪˈskrɪpʃn/',
        meaning: 'đơn thuốc kê bởi bác sĩ',
        example: 'You can refill your prescription online through our pharmacy app.',
        type: 'noun',
        level: 'medium',
        topicTag: 'health_service',
      },
    ],
  },
  {
    id: 'bank-hlth-06',
    topic: 'health_service',
    grammar: 'word_form',
    level: '600-700',
    prompt: 'Following the survey, the hospital made several ______ improvements to its waiting room seating.',
    options: opts('notice', 'noticeable', 'noticeably', 'noticing'),
    correctAnswer: 'B',
    trapNoteVi: 'Bẫy đuôi "-able" vs "-ably": giữa "several" và danh từ "improvements" bắt buộc là Tính từ!',
    explanationVi: 'Cần tính từ đứng giữa từ chỉ lượng "several" và danh từ số nhiều "improvements" → chọn "noticeable" (đáng kể, dễ nhận thấy).',
    socraticHintVi: 'Sau chỗ trống là danh từ "improvements". Đuôi nào là Tính từ: "-able" hay "-ably"?',
    theoryTitle: 'Tính từ đuôi -able bổ nghĩa Danh từ',
    theoryFormula: 'several + ADJ (-able) + NOUN (số nhiều)',
    vocabItems: [
      {
        word: 'noticeable',
        phonetic: '/ˈnəʊtɪsəbl/',
        meaning: 'rõ rệt, dễ nhận thấy, đáng kể',
        example: 'There was a noticeable increase in customer satisfaction.',
        type: 'adj',
        level: 'medium',
        topicTag: 'health_service',
      },
    ],
  },
  {
    id: 'bank-hlth-07',
    topic: 'health_service',
    grammar: 'relative_clauses',
    level: '750-850',
    prompt: 'The service center ______ free evening wellness workshops has received funding from the city council.',
    options: opts('offering', 'offered', 'offers', 'is offering'),
    correctAnswer: 'A',
    trapNoteVi: 'Bẫy chọn "offers" hoặc "is offering" mà không thấy câu ĐÃ CÓ động từ chính "has received" phía sau!',
    explanationVi: 'Câu đã có động từ chính "has received", và trung tâm dịch vụ CHỦ ĐỘNG tổ chức hội thảo ("free evening wellness workshops" là tân ngữ) → rút gọn mệnh đề quan hệ dạng chủ động: "offering".',
    socraticHintVi: 'Câu đã có động từ chính "has received" rồi! Trung tâm TỰ cung cấp hội thảo (có tân ngữ phía sau) → rút gọn bằng V-ing hay V3?',
    theoryTitle: 'Rút gọn Mệnh đề quan hệ dạng Chủ động (V-ing)',
    theoryFormula: 'N + V-ing + Object (rút gọn từ which offers...) + V(chính)',
    vocabItems: [
      {
        word: 'wellness',
        phonetic: '/ˈwelnəs/',
        meaning: 'sức khỏe toàn diện (thể chất & tinh thần)',
        example: 'Our company sponsors a wellness program for all staff.',
        type: 'noun',
        level: 'easy',
        topicTag: 'health_service',
      },
    ],
  },
  {
    id: 'bank-hlth-08',
    topic: 'health_service',
    grammar: 'tenses',
    level: '750-850',
    prompt: 'Customer satisfaction ratings ______ steadily since the support center introduced 24-hour live chat.',
    options: opts('rise', 'rose', 'have risen', 'will rise'),
    correctAnswer: 'C',
    trapNoteVi: 'Bẫy thấy "introduced" quá khứ đơn ở vế sau rồi chia quá khứ đơn (rose) cho vế đầu — quên chữ "since"!',
    explanationVi: '"since + Quá khứ đơn" là công thức vàng đòi hỏi mệnh đề chính chia Hiện tại hoàn thành → chọn "have risen" (vì chủ ngữ số nhiều "ratings").',
    socraticHintVi: 'Nhìn từ nối "since" ở giữa câu: vế sau chia quá khứ đơn ("introduced"), vậy vế trước phải chia thì gì?',
    theoryTitle: 'Công thức vàng với Since',
    theoryFormula: 'S + have/has + V3 + since + S + V2/ed',
    vocabItems: [
      {
        word: 'steadily',
        phonetic: '/ˈstedəli/',
        meaning: 'đều đặn, ổn định (tăng/giảm đều)',
        example: 'Online bookings have grown steadily over the past quarter.',
        type: 'adv',
        level: 'medium',
        topicTag: 'health_service',
      },
    ],
  },
];

/**
 * Full 373-question static TOEIC question bank (0đ token!):
 * 6 vocabulary topics · 5 grammar patterns · 4 TOEIC levels (450–990) ·
 * Part 5, 12 atomic 4-blank Part 6 passages (48 Qs), 36 Mini-Part 7 passages & 50 Mini-Listening Part 2 MP3s.
 */
const RAW_CUSTOM_QUESTION_BANK: readonly TaggedBankQuestion[] = [
  ...CORE_CUSTOM_QUESTION_BANK.map((q) => ({ ...q, format: q.format ?? ('part5' as const) })),
  ...BANK_FOOD_AND_TECH_EXPANSION,
  ...BANK_OFFICE_AND_TRAVEL_EXPANSION,
  ...BANK_FINANCE_AND_HEALTH_EXPANSION,
  ...BANK_MINI_PART7_EXPANSION,
  ...BANK_EXTRA_MINI_LISTENING,
];

export const CUSTOM_QUESTION_BANK: readonly TaggedBankQuestion[] = RAW_CUSTOM_QUESTION_BANK.map(
  (q) =>
    q.format === 'mini_listening'
      ? { ...q, audioUrl: q.audioUrl || `/audio/mini-lc-${q.id}.mp3` }
      : q
);

const BANK_BY_ID: ReadonlyMap<string, TaggedBankQuestion> = new Map(
  CUSTOM_QUESTION_BANK.map((q) => [q.id, q])
);

export interface CustomExamBuilderConfig {
  mode: 'market' | 'random';
  topics: VocabTopicId[];
  grammars: GrammarPatternId[];
  levelFilter: 'all' | AiExamTargetLevel;
  formatFilter?: 'all' | CustomQuestionFormat;
  questionCount: number;
  seed?: number;
  /** Recently practiced bank IDs pushed behind unseen questions so consecutive runs don't repeat. */
  excludeIds?: string[];
  /** Hard-excluded bank IDs strictly removed before bucketing/priority (e.g. paid mini_listening for Free tier). */
  hardExcludeIds?: string[];
  /** Previously missed bank IDs prioritized first for reinforcement. */
  priorityIds?: string[];
}

export interface CustomExamPreview {
  exactMatchCount: number;
  partialMatchCount: number;
  unseenCount: number;
  mistakePriorityCount: number;
  totalSelected: number;
  vocabCount: number;
  structureCount: number;
  selectedQuestions: TaggedBankQuestion[];
  vocabHighlights: ExamVocabItem[];
  preExamStructures: ExamPreStructure[];
}

function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed >>> 0) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Groups `part6_cloze` items sharing a `passageId` into atomic multi-blank units
 * (preserving exact blank order [1]..[4]) so Part 6 passages are NEVER split.
 * Non-Part 6 questions remain single-question units.
 */
function buildAtomicSelectionUnits(
  pool: readonly TaggedBankQuestion[]
): TaggedBankQuestion[][] {
  const units: TaggedBankQuestion[][] = [];
  const p6Map = new Map<string, TaggedBankQuestion[]>();

  for (const q of pool) {
    if (q.format === 'part6_cloze' && q.passageId) {
      let group = p6Map.get(q.passageId);
      if (!group) {
        group = [];
        p6Map.set(q.passageId, group);
        units.push(group);
      }
      group.push(q);
    } else {
      units.push([q]);
    }
  }
  return units;
}

function orderAtomicUnitsWithFreshness(
  units: readonly TaggedBankQuestion[][],
  seed: number,
  prioritySet: ReadonlySet<string>,
  excludeSet: ReadonlySet<string>
): TaggedBankQuestion[][] {
  const missed: TaggedBankQuestion[][] = [];
  const fresh: TaggedBankQuestion[][] = [];
  const seen: TaggedBankQuestion[][] = [];

  for (const u of units) {
    if (u.some((q) => prioritySet.has(q.id))) {
      missed.push(u);
    } else if (u.every((q) => !excludeSet.has(q.id))) {
      fresh.push(u);
    } else {
      seen.push(u);
    }
  }
  return [
    ...deterministicShuffle(missed, seed + 3),
    ...deterministicShuffle(fresh, seed),
    ...deterministicShuffle(seen, seed + 53),
  ];
}

/**
 * Selects and orders matching questions from the static bank (0đ token!).
 * - Smart anti-repeat: always pulls missed/unseen questions before ever touching seen IDs.
 * - Atomic Part 6 integrity: Part 6 multi-sentence passages (4 linked blanks [1]..[4]) are
 *   always selected atomically as complete 4-blank units and never split.
 * - In 'random' mode: shuffles balanced questions across all topics & grammars like a real exam.
 * - In 'market' ("Đi chợ") mode: prioritizes exact Topic+Grammar matches first, then partial matches,
 *   then clean backfill if user requested more questions than the intersection size.
 */
export function previewCustomExam(config: CustomExamBuilderConfig): CustomExamPreview {
  const seed = config.seed ?? 20270130;
  const rawCount =
    typeof config.questionCount === 'number' && Number.isFinite(config.questionCount)
      ? Math.floor(config.questionCount)
      : 15;
  const count = Math.max(0, Math.min(rawCount, CUSTOM_QUESTION_BANK.length));
  const excludeSet = new Set(config.excludeIds || []);
  const hardExcludeSet = new Set(config.hardExcludeIds || []);
  const prioritySet = new Set(
    (config.priorityIds || []).filter((id) => !hardExcludeSet.has(id))
  );
  const fmtFilter = config.formatFilter || 'all';

  const allowedBank =
    hardExcludeSet.size > 0
      ? CUSTOM_QUESTION_BANK.filter((q) => !hardExcludeSet.has(q.id))
      : CUSTOM_QUESTION_BANK;

  const formatPool =
    fmtFilter === 'all'
      ? allowedBank
      : allowedBank.filter((q) => (q.format || 'part5') === fmtFilter);

  const isPart6Only = fmtFilter === 'part6_cloze';
  const baseFormatPool =
    isPart6Only && formatPool.length > 0
      ? formatPool
      : formatPool.length >= count
        ? formatPool
        : CUSTOM_QUESTION_BANK;

  const levelPool =
    config.levelFilter === 'all'
      ? baseFormatPool
      : baseFormatPool.filter((q) => q.level === config.levelFilter);

  // Never exceed the caller's requested questionCount (respects entitlement caps & atomic 4-blank Part 6 units)
  const effectiveCount = isPart6Only
    ? Math.min(baseFormatPool.length, Math.floor(count / 4) * 4)
    : count;

  // For level-filtered pools: keep strictly within levelPool whenever it can satisfy the request;
  // for Part 6 requests exceeding one level's 12-question supply, prioritize levelPool first before backfill.
  const primaryPool =
    levelPool.length >= effectiveCount
      ? levelPool
      : isPart6Only && levelPool.length > 0
        ? levelPool
        : baseFormatPool;
  const backfillPool =
    isPart6Only && levelPool.length > 0 && levelPool.length < effectiveCount
      ? baseFormatPool.filter((q) => q.level !== config.levelFilter)
      : [];

  const chosen: TaggedBankQuestion[] = [];
  let exactMatchCount = 0;
  let partialMatchCount = 0;

  const appendUnitsFromPool = (
    pool: readonly TaggedBankQuestion[],
    bucketSeedOffset: number
  ) => {
    const units = buildAtomicSelectionUnits(pool);
    const tryAppendUnit = (unit: TaggedBankQuestion[], matchKind: 'exact' | 'partial' | 'rest') => {
      if (chosen.length >= effectiveCount) return;
      if (chosen.length + unit.length > effectiveCount) return;
      for (const q of unit) {
        chosen.push(q);
        if (matchKind === 'exact') exactMatchCount++;
        else if (matchKind === 'partial') partialMatchCount++;
      }
    };

    const topicsList = Array.isArray(config.topics) ? config.topics : [];
    const grammarsList = Array.isArray(config.grammars) ? config.grammars : [];
    if (config.mode === 'random' || (topicsList.length === 0 && grammarsList.length === 0)) {
      const ordered = orderAtomicUnitsWithFreshness(
        units,
        seed + bucketSeedOffset,
        prioritySet,
        excludeSet
      );
      for (const u of ordered) {
        if (chosen.length >= effectiveCount) break;
        tryAppendUnit(u, 'exact');
      }
      return;
    }

    const topicSet = new Set(topicsList);
    const grammarSet = new Set(grammarsList);
    const hasTopics = topicSet.size > 0;
    const hasGrammars = grammarSet.size > 0;

    const exact: TaggedBankQuestion[][] = [];
    const partial: TaggedBankQuestion[][] = [];
    const rest: TaggedBankQuestion[][] = [];

    for (const u of units) {
      const tMatch = !hasTopics || u.some((q) => topicSet.has(q.topic));
      const gMatch = !hasGrammars || u.some((q) => grammarSet.has(q.grammar));
      if (tMatch && gMatch) {
        exact.push(u);
      } else if (
        (hasTopics && u.some((q) => topicSet.has(q.topic))) ||
        (hasGrammars && u.some((q) => grammarSet.has(q.grammar)))
      ) {
        partial.push(u);
      } else {
        rest.push(u);
      }
    }

    const sExact = orderAtomicUnitsWithFreshness(
      exact,
      seed + bucketSeedOffset,
      prioritySet,
      excludeSet
    );
    const sPartial = orderAtomicUnitsWithFreshness(
      partial,
      seed + bucketSeedOffset + 17,
      prioritySet,
      excludeSet
    );
    const sRest = orderAtomicUnitsWithFreshness(
      rest,
      seed + bucketSeedOffset + 31,
      prioritySet,
      excludeSet
    );

    for (const u of sExact) {
      if (chosen.length >= effectiveCount) break;
      tryAppendUnit(u, 'exact');
    }
    for (const u of sPartial) {
      if (chosen.length >= effectiveCount) break;
      tryAppendUnit(u, 'partial');
    }
    for (const u of sRest) {
      if (chosen.length >= effectiveCount) break;
      tryAppendUnit(u, 'rest');
    }
  };

  appendUnitsFromPool(primaryPool, 0);
  if (chosen.length < effectiveCount && backfillPool.length > 0) {
    appendUnitsFromPool(backfillPool, 97);
  }

  let unseenCount = 0;
  let mistakePriorityCount = 0;
  for (const q of chosen) {
    if (prioritySet.has(q.id)) mistakePriorityCount++;
    if (!excludeSet.has(q.id)) unseenCount++;
  }

  // Deduplicate vocabulary highlights tied to selected questions
  const vocabMap = new Map<string, ExamVocabItem>();
  for (const q of chosen) {
    for (const v of q.vocabItems) {
      const k = v.word.trim().toLowerCase();
      if (!vocabMap.has(k)) vocabMap.set(k, v);
    }
  }
  const vocabHighlights = Array.from(vocabMap.values());

  // Build deduplicated Pre-Exam Structures for the grammar patterns present in this assembled set
  const grammarIds = Array.from(new Set(chosen.map((q) => q.grammar)));
  const preExamStructures: ExamPreStructure[] = grammarIds.map((gid) => {
    const meta = GRAMMAR_PATTERN_MAP[gid];
    const sampleQ = chosen.find((q) => q.grammar === gid);
    return {
      id: `struct-${gid}`,
      title: meta.label,
      pattern: meta.formula,
      trapVi: meta.trapSummaryVi,
      example: sampleQ
        ? `${sampleQ.theoryTitle}: ${sampleQ.theoryFormula}`
        : meta.formula,
    };
  });

  return {
    exactMatchCount,
    partialMatchCount,
    unseenCount,
    mistakePriorityCount,
    totalSelected: chosen.length,
    vocabCount: vocabHighlights.length,
    structureCount: preExamStructures.length,
    selectedQuestions: chosen,
    vocabHighlights,
    preExamStructures,
  };
}

const MINI_LISTENING_PART2_HIDDEN_PROMPT =
  '[Mini-Listening · Part 2] Bấm nút "Nghe câu hỏi" bên dưới để nghe lời thoại và chọn phản hồi phù hợp nhất (A, B hoặc C).';

function buildPartLabelForBankQuestion(q: TaggedBankQuestion): string {
  const topicLabel = VOCAB_TOPIC_MAP[q.topic].shortLabel;
  if (q.format === 'part6_cloze') return `Part 6 · Đoạn ngắn · ${topicLabel}`;
  if (q.format === 'part7_mini') return `Part 7 · Đọc hiểu ngắn · ${topicLabel}`;
  if (q.format === 'mini_listening') return `Mini-Listening · Part 2 · ${topicLabel}`;
  return `Part 5 · ${topicLabel}`;
}

function buildPassagesFromBankQuestions(selected: readonly TaggedBankQuestion[]): ExamPassage[] {
  const seen = new Map<string, ExamPassage>();
  let idx = 1;
  for (const q of selected) {
    if (!q.passageId || !q.passageParagraphs?.length || seen.has(q.passageId)) continue;
    const partLabel = q.format === 'part6_cloze' ? 'Part 6' : 'Part 7';
    seen.set(q.passageId, {
      id: q.passageId,
      label: `Đoạn ${idx} · ${partLabel}`,
      title: q.passageTitle || `Workplace Passage ${idx}`,
      subtitle: q.passageSubtitle,
      paragraphs: [
        {
          id: `${q.passageId}-p1`,
          heading: q.passageTitle,
          sentences: q.passageParagraphs.map((text, sIdx) => ({
            anchorId: `${q.passageId}-s${sIdx + 1}`,
            text,
          })),
        },
      ],
    });
    idx += 1;
  }
  return Array.from(seen.values());
}

const OPTION_LABELS_4 = ['A', 'B', 'C', 'D'] as const;
const OPTION_LABELS_3 = ['A', 'B', 'C'] as const;

/**
 * Remaps standalone option-letter references (A/B/C/D) inside Vietnamese explanation text
 * after deterministic option shuffling, while preserving quoted English grammar templates
 * such as `"Both A and B"` or `"Whether + S + V + A or B"`.
 */
export function remapOptionLettersInText(
  text: string | undefined,
  oldToNew: ReadonlyMap<string, string>
): string | undefined {
  if (!text || oldToNew.size === 0) return text;
  // Preserve double-quoted English snippets untouched
  const parts = text.split(/("[^"]*")/g);
  return parts
    .map((segment, i) => {
      if (i % 2 === 1) return segment;
      return segment.replace(
        /(?<![\p{L}\p{N}])([A-D])(?![\p{L}\p{N}])/gu,
        (match, letter: string, offset: number, full: string) => {
          const before = full.slice(Math.max(0, offset - 20), offset);
          const after = full.slice(offset + match.length, offset + match.length + 12);
          // Skip non-option English/grade constructs like "Part A", "level B", "A or B", "A and B"
          if (/(?:Part|Section|Grade|Level|Class|nhóm|mức|loại hình)\s+$/i.test(before)) {
            return match;
          }
          if (/^\s+(?:and|or|nor|to)\s+[A-D](?![\p{L}\p{N}])/iu.test(after)) {
            return match;
          }
          if (/(?:and|or|nor|to)\s+$/i.test(before)) {
            return match;
          }
          return oldToNew.get(letter) ?? match;
        }
      );
    })
    .join('');
}

/**
 * Generates a block-balanced sequence of target correct-answer slots (0..slotCount-1)
 * so every assembled custom paper or mistake drill achieves near-exact 25% A/B/C/D balance
 * (or 33% A/B/C for 3-option Mini-Listening) without predictable cycling.
 */
function buildBalancedCorrectSlotPlan(
  count: number,
  slotCount: number,
  seed: number
): number[] {
  const plan: number[] = [];
  const baseBlock = Array.from({ length: slotCount }, (_, i) => i);
  let blockIdx = 0;
  while (plan.length < count) {
    const shuffledBlock = deterministicShuffle(
      baseBlock,
      (seed ^ Math.imul(blockIdx + 1, 2654435761)) >>> 0
    );
    for (const slot of shuffledBlock) {
      if (plan.length < count) plan.push(slot);
    }
    blockIdx += 1;
  }
  return plan;
}

function buildExamQuestionFromBank(
  q: TaggedBankQuestion,
  paperId: string,
  idx: number,
  options?: { seed?: number; targetCorrectSlot?: number }
): ExamQuestion {
  const isMiniListening = q.format === 'mini_listening';
  const audioScript = isMiniListening
    ? (q.audioScript?.trim() || extractMiniListeningAudioScript(q.prompt))
    : q.audioScript?.trim() || undefined;
  const rawOptions = isMiniListening ? q.options.slice(0, 3) : q.options.slice(0, 4);
  const labels = isMiniListening ? OPTION_LABELS_3 : OPTION_LABELS_4;
  const rawCorrectLetter =
    isMiniListening && !(['A', 'B', 'C'] as const).includes(q.correctAnswer as 'A' | 'B' | 'C')
      ? 'A'
      : q.correctAnswer;

  const qSeed = ((options?.seed ?? 20270130) ^ Math.imul(idx + 17, 2246822519)) >>> 0;
  const correctOpt =
    rawOptions.find((o) => o.label === rawCorrectLetter || o.id === rawCorrectLetter) ??
    rawOptions[0];
  const distractors = deterministicShuffle(
    rawOptions.filter((o) => o !== correctOpt),
    qSeed + 19
  );
  const slotCount = rawOptions.length;
  const desiredSlot =
    typeof options?.targetCorrectSlot === 'number' &&
    options.targetCorrectSlot >= 0 &&
    options.targetCorrectSlot < slotCount
      ? options.targetCorrectSlot
      : qSeed % slotCount;

  const arrangedRaw = [...distractors];
  arrangedRaw.splice(desiredSlot, 0, correctOpt);

  const oldToNew = new Map<string, string>();
  const shuffledOptions = arrangedRaw.map((opt, pos) => {
    const newLabel = labels[pos] ?? opt.label;
    oldToNew.set(opt.label, newLabel);
    return {
      ...opt,
      id: newLabel,
      label: newLabel,
    };
  });
  const correctAnswer = labels[desiredSlot] ?? rawCorrectLetter;

  return {
    id: `${paperId}__${q.id}`,
    number: idx + 1,
    partLabel: buildPartLabelForBankQuestion(q),
    ...(q.passageId ? { passageId: q.passageId } : {}),
    type: 'mcq',
    prompt: isMiniListening ? MINI_LISTENING_PART2_HIDDEN_PROMPT : q.prompt,
    ...(audioScript ? { audioScript } : {}),
    ...(q.audioUrl ? { audioUrl: resolveMediaUrl(q.audioUrl) || q.audioUrl } : {}),
    ...(q.evidenceQuote ? { evidenceQuote: q.evidenceQuote } : {}),
    options: shuffledOptions,
    correctAnswer,
    hasAnswerKey: true,
    skillTags: [q.grammar, q.topic],
    topicTag: VOCAB_TOPIC_MAP[q.topic].shortLabel,
    grammarTag: GRAMMAR_PATTERN_MAP[q.grammar].shortLabel,
    vocabTags: q.vocabItems.map((v) => v.word),
    trapNoteVi: remapOptionLettersInText(q.trapNoteVi, oldToNew) ?? q.trapNoteVi,
    socraticHintVi: remapOptionLettersInText(q.socraticHintVi, oldToNew) ?? q.socraticHintVi,
    explanationVi: remapOptionLettersInText(q.explanationVi, oldToNew) ?? q.explanationVi,
    theoryTitle: q.theoryTitle,
    theoryFormula: q.theoryFormula,
    partTipVi: remapOptionLettersInText(q.trapNoteVi, oldToNew) ?? q.trapNoteVi,
  };
}

export function extractBankQuestionId(questionId: string): string | null {
  if (!questionId) return null;
  if (BANK_BY_ID.has(questionId)) return questionId;
  const sep = questionId.indexOf('__');
  if (sep >= 0) {
    const candidate = questionId.slice(sep + 2);
    if (BANK_BY_ID.has(candidate)) return candidate;
  }
  return null;
}

/**
 * Maps a learner's Mistake Notebook records to concrete bank IDs (direct matches first)
 * plus weak topic/grammar tags from full TOEIC exams.
 */
export function resolveMistakeBankMatches(mistakes: readonly ExamMistakeRecord[]): {
  directBankIds: string[];
  weakTopics: VocabTopicId[];
  weakGrammars: GrammarPatternId[];
} {
  const directSet = new Set<string>();
  const topicSet = new Set<VocabTopicId>();
  const grammarSet = new Set<GrammarPatternId>();
  const promptIndex = new Map(
    CUSTOM_QUESTION_BANK.map((q) => [q.prompt.trim().toLowerCase(), q.id])
  );

  for (const m of mistakes) {
    const byId = extractBankQuestionId(m.questionId);
    if (byId) {
      directSet.add(byId);
    } else if (m.prompt) {
      const byPrompt = promptIndex.get(m.prompt.trim().toLowerCase());
      if (byPrompt) directSet.add(byPrompt);
    }

    for (const rawTag of m.skillTags || []) {
      const tag = String(rawTag || '').toLowerCase();
      if (tag in VOCAB_TOPIC_MAP) topicSet.add(tag as VocabTopicId);
      if (tag in GRAMMAR_PATTERN_MAP) grammarSet.add(tag as GrammarPatternId);
      // Map full-exam TOEIC skill tags to reinforcement grammars
      if (tag.includes('word_form') || tag.includes('part5') || tag.includes('vocab')) {
        grammarSet.add('word_form');
      }
      if (tag.includes('tense') || tag.includes('verb')) grammarSet.add('tenses');
      if (tag.includes('prep') || tag.includes('conj') || tag.includes('part6')) {
        grammarSet.add('prepositions_conj');
      }
      if (tag.includes('relative') || tag.includes('clause')) grammarSet.add('relative_clauses');
      if (tag.includes('passive') || tag.includes('cond')) grammarSet.add('conditionals_passive');
    }
  }

  return {
    directBankIds: Array.from(directSet),
    weakTopics: Array.from(topicSet),
    weakGrammars: Array.from(grammarSet),
  };
}

/**
 * Builds a personalized 1-click "Luyện lại đúng câu hay sai của tôi" drill paper
 * directly from the learner's Mistake Notebook (`examMistakes`).
 * - Includes all directly matched bank mistakes first.
 * - Supplements with targeted reinforcement questions matching the learner's weak skills
 *   so even mistakes logged from 200-Q full TOEIC tests produce an actionable drill!
 */
export function assembleMistakeDrillPaper(
  mistakes: readonly ExamMistakeRecord[],
  options?: { maxQuestions?: number; seed?: number; excludeIds?: readonly string[] }
): ExamPaper | null {
  if (!mistakes || mistakes.length === 0) return null;

  const maxQ = Math.max(5, Math.min(options?.maxQuestions ?? 20, 30));
  const seed = options?.seed ?? 20270217;
  const blockedIds = new Set(options?.excludeIds || []);
  const { directBankIds, weakTopics, weakGrammars } = resolveMistakeBankMatches(mistakes);

  const chosen: TaggedBankQuestion[] = [];
  const chosenIds = new Set<string>();

  for (const id of directBankIds) {
    if (chosen.length >= maxQ) break;
    if (blockedIds.has(id)) continue;
    const item = BANK_BY_ID.get(id);
    if (!item || chosenIds.has(item.id)) continue;
    if (item.format === 'part6_cloze' && item.passageId) {
      const siblings = CUSTOM_QUESTION_BANK.filter(
        (q) => q.passageId === item.passageId && !blockedIds.has(q.id)
      );
      if (chosen.length + siblings.length <= maxQ) {
        for (const sib of siblings) {
          if (!chosenIds.has(sib.id)) {
            chosen.push(sib);
            chosenIds.add(sib.id);
          }
        }
      }
      continue;
    }
    chosen.push(item);
    chosenIds.add(item.id);
  }

  // Target at least min(maxQ, max(mistakes.length, 10)) questions by pulling targeted weak-skill reinforcement
  const targetCount = Math.min(maxQ, Math.max(chosen.length, Math.min(mistakes.length, 15), 10));
  if (chosen.length < targetCount) {
    const supplement = previewCustomExam({
      mode: weakTopics.length > 0 || weakGrammars.length > 0 ? 'market' : 'random',
      topics: weakTopics,
      grammars: weakGrammars,
      levelFilter: 'all',
      questionCount: targetCount - chosen.length,
      seed,
      excludeIds: Array.from(new Set([...chosenIds, ...blockedIds])),
    });
    const supplementUnits = buildAtomicSelectionUnits(supplement.selectedQuestions);
    for (const unit of supplementUnits) {
      if (chosen.length >= targetCount) break;
      if (unit.some((q) => chosenIds.has(q.id))) continue;
      if (chosen.length + unit.length > targetCount) continue;
      for (const q of unit) {
        chosen.push(q);
        chosenIds.add(q.id);
      }
    }
  }

  const nowId = `wn-mistake-drill-${Date.now().toString(36)}`;
  const vocabMap = new Map<string, ExamVocabItem>();
  for (const q of chosen) {
    for (const v of q.vocabItems) {
      const k = v.word.trim().toLowerCase();
      if (!vocabMap.has(k)) vocabMap.set(k, v);
    }
  }
  const grammarIds = Array.from(new Set(chosen.map((q) => q.grammar)));
  const preExamStructures: ExamPreStructure[] = grammarIds.map((gid) => {
    const meta = GRAMMAR_PATTERN_MAP[gid];
    const sampleQ = chosen.find((q) => q.grammar === gid);
    return {
      id: `struct-${gid}`,
      title: meta.label,
      pattern: meta.formula,
      trapVi: meta.trapSummaryVi,
      example: sampleQ ? `${sampleQ.theoryTitle}: ${sampleQ.theoryFormula}` : meta.formula,
    };
  });

  const passages = buildPassagesFromBankQuestions(chosen);
  const orderedChosen = [
    ...chosen.filter((q) => !q.passageId),
    ...passages.flatMap((p) => chosen.filter((q) => q.passageId === p.id)),
  ];

  const fourOptSlotPlan = buildBalancedCorrectSlotPlan(orderedChosen.length, 4, seed + 101);
  const threeOptSlotPlan = buildBalancedCorrectSlotPlan(orderedChosen.length, 3, seed + 211);
  let fourIdx = 0;
  let threeIdx = 0;
  const questions: ExamQuestion[] = orderedChosen.map((q, idx) => {
    const targetCorrectSlot =
      q.format === 'mini_listening'
        ? threeOptSlotPlan[threeIdx++]
        : fourOptSlotPlan[fourIdx++];
    return buildExamQuestionFromBank(q, nowId, idx, { seed, targetCorrectSlot });
  });

  const directLabel =
    directBankIds.length > 0
      ? `${Math.min(directBankIds.length, chosen.length)} câu từng làm sai + ${Math.max(0, chosen.length - directBankIds.length)} câu củng cố cùng dạng`
      : `${chosen.length} câu củng cố đúng các dạng hay sai trong Sổ lỗi (${mistakes.length} lỗi)`;

  return {
    id: nowId,
    track: 'toeic_lr',
    skill: 'reading',
    sourceGroup: 'WordNest',
    examOrigin: 'ai_generated',
    targetLevel: '600-700',
    isLibraryDriveExam: false,
    isCustomPdf: false,
    title: `Ôn Tập Lỗi Sai Cá Nhân · ${chosen.length} câu`,
    subtitle: directLabel,
    badge: 'ÔN LỖI SAI · CÁ NHÂN HÓA',
    durationMin: Math.max(8, Math.round(chosen.length * 0.85)),
    levelLabel: 'Cá nhân hóa theo Sổ lỗi',
    description: directLabel,
    passages,
    questions,
    vocabHighlights: Array.from(vocabMap.values()),
    topicTags: Array.from(new Set(chosen.map((q) => VOCAB_TOPIC_MAP[q.topic].shortLabel))),
    grammarTags: grammarIds.map((gid) => GRAMMAR_PATTERN_MAP[gid].shortLabel),
    preExamStructures,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Assembles a complete, ready-to-launch ExamPaper (with valid answers, Tier-1 explanations,
 * trap warnings, and Pre-Exam Warm-up vocab + structures) from the 300-question static bank (0đ token!).
 */
export function assembleCustomExamPaper(config: CustomExamBuilderConfig): ExamPaper {
  const preview = previewCustomExam(config);
  const nowId = `wn-custom-${config.mode}-${Date.now().toString(36)}`;

  const topicLabels =
    config.mode === 'market' && config.topics.length > 0
      ? config.topics.map((id) => VOCAB_TOPIC_MAP[id].shortLabel)
      : ['Trộn tổng hợp 6 chủ đề'];

  const grammarLabels =
    config.mode === 'market' && config.grammars.length > 0
      ? config.grammars.map((id) => GRAMMAR_PATTERN_MAP[id].shortLabel)
      : ['Đủ 5 dạng ngữ pháp & bẫy đề thật'];

  const title =
    config.mode === 'random'
      ? `Đề Thực Chiến Ngẫu Nhiên · ${preview.totalSelected} câu`
      : `Đề Tự Lắp: ${topicLabels.slice(0, 2).join(' + ')}${topicLabels.length > 2 ? ` (+${topicLabels.length - 2})` : ''}`;

  const subtitle =
    config.mode === 'random'
      ? `Trộn ngẫu nhiên như đề thi thật (${preview.totalSelected} câu · ${preview.vocabCount} từ vựng lõi)`
      : `Chủ đề: ${topicLabels.join(', ')} · Cấu trúc: ${grammarLabels.join(', ')}`;

  const paperSeed = config.seed ?? 20270130;
  const passages = buildPassagesFromBankQuestions(preview.selectedQuestions);
  const orderedSelected = [
    ...preview.selectedQuestions.filter((q) => !q.passageId),
    ...passages.flatMap((p) => preview.selectedQuestions.filter((q) => q.passageId === p.id)),
  ];
  const fourOptSlotPlan = buildBalancedCorrectSlotPlan(
    orderedSelected.length,
    4,
    paperSeed + 101
  );
  const threeOptSlotPlan = buildBalancedCorrectSlotPlan(
    orderedSelected.length,
    3,
    paperSeed + 211
  );
  let fourIdx = 0;
  let threeIdx = 0;
  const questions: ExamQuestion[] = orderedSelected.map((q, idx) => {
    const targetCorrectSlot =
      q.format === 'mini_listening'
        ? threeOptSlotPlan[threeIdx++]
        : fourOptSlotPlan[fourIdx++];
    return buildExamQuestionFromBank(q, nowId, idx, {
      seed: paperSeed,
      targetCorrectSlot,
    });
  });

  const durationMin = Math.max(8, Math.round(preview.totalSelected * 0.8));

  return {
    id: nowId,
    track: 'toeic_lr',
    skill: 'reading',
    sourceGroup: 'WordNest',
    examOrigin: 'ai_generated',
    targetLevel: config.levelFilter === 'all' ? '600-700' : config.levelFilter,
    isLibraryDriveExam: false,
    isCustomPdf: false,
    title,
    subtitle,
    badge: config.mode === 'random' ? 'NGẪU NHIÊN · THI THẬT' : 'ĐI CHỢ · TỰ LẮP ĐỀ',
    durationMin,
    levelLabel:
      config.levelFilter === 'all'
        ? 'Trộn nhiều mức (450–990)'
        : `Level ${config.levelFilter}`,
    description: subtitle,
    passages,
    questions,
    vocabHighlights: preview.vocabHighlights,
    topicTags: topicLabels,
    grammarTags: grammarLabels,
    preExamStructures: preview.preExamStructures,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Strips all answer keys, explanations, hints, and trap notes from an assembled
 * custom exam paper before returning it for authentic Mock Test mode (`MR-02`).
 */
export function stripCustomExamAnswersForMock(paper: ExamPaper): ExamPaper {
  return {
    ...paper,
    questions: paper.questions.map((q) => ({
      ...q,
      correctAnswer: '',
      hasAnswerKey: false,
      explanationVi: '',
      trapNoteVi: undefined,
      socraticHintVi: '',
      theoryTitle: undefined,
      theoryFormula: undefined,
      partTipVi: undefined,
      evidenceQuote: undefined,
    })),
  };
}

/**
 * Looks up a server-side bank item by its bank ID (e.g. `bank-food-01`) or full
 * assembled question ID (e.g. `wn-custom-market-xyz__bank-food-01`).
 */
export function getServerBankQuestionById(questionId: string): TaggedBankQuestion | null {
  const bankId = extractBankQuestionId(questionId);
  if (!bankId) return null;
  return BANK_BY_ID.get(bankId) || null;
}
