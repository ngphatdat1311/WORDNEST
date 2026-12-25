import type { ExamPaper, ExamPreStructure, ExamVocabItem } from '../types/exam.ts';

export interface ExamWarmupBundle {
  topicTags: string[];
  grammarTags: string[];
  vocabHighlights: ExamVocabItem[];
  preExamStructures: ExamPreStructure[];
}

export const TOEIC_450_T1_LC_WARMUP: ExamWarmupBundle = {
  topicTags: [
    'Nghề nghiệp & Văn phòng',
    'Du lịch & Lịch trình',
    'Mua sắm & Tài chính',
    'Ăn uống & Dịch vụ',
  ],
  grammarTags: [
    'Mô tả hành động hiện tại tiếp diễn (Part 1)',
    'Câu hỏi Wh- & né bẫy đồng âm (Part 2)',
    'Bắt từ đồng nghĩa & đối chiếu bảng biểu (Part 3–4)',
  ],
  vocabHighlights: [
    {
      word: 'arrange',
      phonetic: '/əˈreɪndʒ/',
      meaning: 'sắp xếp, bố trí (đồ vật, cuộc họp)',
      example: 'She is arranging folders on the shelf.',
      type: 'verb',
      level: 'easy',
      topicTag: 'office_hr',
    },
    {
      word: 'inspect',
      phonetic: '/ɪnˈspekt/',
      meaning: 'kiểm tra kỹ, thanh tra thiết bị/công trình',
      example: 'The technician is inspecting a piece of equipment.',
      type: 'verb',
      level: 'medium',
      topicTag: 'construction_tech',
    },
    {
      word: 'reschedule',
      phonetic: '/ˌriːˈskedʒuːl/',
      meaning: 'đổi lịch, dời lịch hẹn sang giờ khác',
      example: 'Could we reschedule the budget meeting to Friday?',
      type: 'verb',
      level: 'easy',
      topicTag: 'office_hr',
    },
    {
      word: 'itinerary',
      phonetic: '/aɪˈtɪnəreri/',
      meaning: 'lịch trình chuyến đi công tác / du lịch',
      example: 'Please review the travel itinerary before departure.',
      type: 'noun',
      level: 'medium',
      topicTag: 'travel_hotel',
    },
    {
      word: 'receipt',
      phonetic: '/rɪˈsiːt/',
      meaning: 'hóa đơn, biên lai thanh toán (chú ý âm câm p)',
      example: 'Keep your receipt to claim a travel reimbursement.',
      type: 'noun',
      level: 'easy',
      topicTag: 'finance_shopping',
    },
    {
      word: 'complimentary',
      phonetic: '/ˌkɒmplɪˈmentri/',
      meaning: 'miễn phí (quà tặng kèm, bữa sáng khách sạn)',
      example: 'Guests receive complimentary breakfast every morning.',
      type: 'adj',
      level: 'medium',
      topicTag: 'travel_hotel',
    },
    {
      word: 'renovation',
      phonetic: '/ˌrenəˈveɪʃn/',
      meaning: 'sự cải tạo, sửa chữa nâng cấp tòa nhà',
      example: 'The main lobby is closed for renovation this week.',
      type: 'noun',
      level: 'medium',
      topicTag: 'construction_tech',
    },
    {
      word: 'shipment',
      phonetic: '/ˈʃɪpmənt/',
      meaning: 'lô hàng gửi đi, đợt giao hàng',
      example: 'The shipment of office chairs will arrive tomorrow.',
      type: 'noun',
      level: 'easy',
      topicTag: 'finance_shopping',
    },
    {
      word: 'beverage',
      phonetic: '/ˈbevərɪdʒ/',
      meaning: 'đồ uống, thức uống (trong nhà hàng, hội thảo)',
      example: 'Light snacks and beverages are served in the hallway.',
      type: 'noun',
      level: 'easy',
      topicTag: 'dining_food',
    },
    {
      word: 'boarding pass',
      phonetic: '/ˈbɔːrdɪŋ pæs/',
      meaning: 'thẻ lên máy bay',
      example: 'Please have your boarding pass ready at Gate 12.',
      type: 'phrase',
      level: 'easy',
      topicTag: 'travel_hotel',
    },
    {
      word: 'maintenance',
      phonetic: '/ˈmeɪntənəns/',
      meaning: 'việc bảo trì, bảo dưỡng định kỳ',
      example: 'The elevator is temporarily out of service for maintenance.',
      type: 'noun',
      level: 'medium',
      topicTag: 'construction_tech',
    },
    {
      word: 'supervise',
      phonetic: '/ˈsuːpərvaɪz/',
      meaning: 'giám sát, quản lý nhân viên / công việc',
      example: 'Mr. Sato supervises the warehouse operations team.',
      type: 'verb',
      level: 'medium',
      topicTag: 'office_hr',
    },
  ],
  preExamStructures: [
    {
      id: 'lc-p1-passive',
      title: 'Part 1: Phân biệt đang làm (is V-ing) & trạng thái (is being V3 / is V3)',
      pattern: 'S + is/are + V-ing (có người)  ≠  S + is/are + being + V3 (đang bị tác động)',
      trapVi: 'Ảnh KHÔNG có người mà câu đọc "is being + V3" (đang được làm) → loại ngay lập tức!',
      example: 'Boxes are stacked on the floor (đúng trạng thái) ≠ Boxes are being stacked (phải có người đang xếp).',
    },
    {
      id: 'lc-p2-wh',
      title: 'Part 2: Nghe chuẩn 2 từ đầu câu hỏi Wh- & né bẫy lặp từ',
      pattern: 'Where → địa điểm · When → thời gian · Who → tên/chức vụ · Why → lý do',
      trapVi: 'Đáp án lặp lại đúng từ khóa hoặc từ phát âm gần giống trong câu hỏi (copy → coffee, file → find) thường là bẫy!',
      example: 'Q: When does the workshop begin? → A: Right after lunch. (Không cần có số giờ cụ thể).',
    },
    {
      id: 'lc-p34-visual',
      title: 'Part 3 & 4: Đọc trước câu hỏi & tên cột bảng biểu trong 8 giây nghỉ',
      pattern: 'Nhìn tên cột bảng biểu → Nghe từ đồng nghĩa (không chỉ chờ nghe đúng chữ in trên bảng)',
      trapVi: 'Người nói thường nhắc tới 2 dòng trong bảng rồi đổi ý ("Actually, let’s pick..."). Chờ hết câu mới chốt!',
      example: 'Trên bảng ghi "Room B — 2:00 PM", người nói bảo "the afternoon session in the smaller room".',
    },
  ],
};

export const TOEIC_450_T1_RC_WARMUP: ExamWarmupBundle = {
  topicTags: [
    'Nghề nghiệp & Văn phòng',
    'Tài chính & Hợp đồng',
    'Dịch vụ & Khách hàng',
    'Ăn uống & Sự kiện',
  ],
  grammarTags: [
    'Từ loại (Danh · Động · Tính · Trạng)',
    'Các thì động từ & Hòa hợp chủ–vị',
    'Giới từ & Liên từ (Although vs Despite)',
    'Đại từ & Mệnh đề quan hệ',
  ],
  vocabHighlights: [
    {
      word: 'applicant',
      phonetic: '/ˈæplɪkənt/',
      meaning: 'ứng viên nộp đơn xin việc',
      example: 'Every applicant must submit a portfolio by Friday.',
      type: 'noun',
      level: 'easy',
      topicTag: 'office_hr',
    },
    {
      word: 'eligible',
      phonetic: '/ˈelɪdʒəbl/',
      meaning: 'đủ điều kiện, đủ tiêu chuẩn hưởng quyền lợi',
      example: 'Full-time staff are eligible for health insurance.',
      type: 'adj',
      level: 'medium',
      topicTag: 'office_hr',
    },
    {
      word: 'promptly',
      phonetic: '/ˈprɒmptli/',
      meaning: 'ngay lập tức, đúng giờ, kịp thời',
      example: 'Please respond to client inquiries promptly.',
      type: 'adv',
      level: 'easy',
      topicTag: 'health_service',
    },
    {
      word: 'revise',
      phonetic: '/rɪˈvaɪz/',
      meaning: 'chỉnh sửa, xem xét sửa đổi tài liệu/kế hoạch',
      example: 'The editor revised the manual before printing.',
      type: 'verb',
      level: 'easy',
      topicTag: 'office_hr',
    },
    {
      word: 'warranty',
      phonetic: '/ˈwɒrənti/',
      meaning: 'giấy bảo hành, chế độ bảo hành sản phẩm',
      example: 'This laptop comes with a two-year warranty.',
      type: 'noun',
      level: 'medium',
      topicTag: 'finance_shopping',
    },
    {
      word: 'accommodate',
      phonetic: '/əˈkɒmədeɪt/',
      meaning: 'đáp ứng (nhu cầu) / chứa được (số lượng khách)',
      example: 'The banquet hall can accommodate up to 200 guests.',
      type: 'verb',
      level: 'medium',
      topicTag: 'travel_hotel',
    },
    {
      word: 'mandatory',
      phonetic: '/ˈmændətəri/',
      meaning: 'bắt buộc (trái nghĩa với optional)',
      example: 'Safety training is mandatory for all factory workers.',
      type: 'adj',
      level: 'medium',
      topicTag: 'construction_tech',
    },
    {
      word: 'reimburse',
      phonetic: '/ˌriːɪmˈbɜːrs/',
      meaning: 'hoàn trả lại tiền đã ứng trước',
      example: 'The company will reimburse your hotel expenses.',
      type: 'verb',
      level: 'medium',
      topicTag: 'finance_shopping',
    },
    {
      word: 'notify',
      phonetic: '/ˈnəʊtɪfaɪ/',
      meaning: 'thông báo chính thức cho ai đó',
      example: 'Please notify reception if you need a parking pass.',
      type: 'verb',
      level: 'easy',
      topicTag: 'office_hr',
    },
    {
      word: 'comprehensive',
      phonetic: '/ˌkɒmprɪˈhensɪv/',
      meaning: 'toàn diện, đầy đủ chi tiết',
      example: 'We prepared a comprehensive report on Q3 sales.',
      type: 'adj',
      level: 'hard',
      topicTag: 'finance_shopping',
    },
    {
      word: 'catering',
      phonetic: '/ˈkeɪtərɪŋ/',
      meaning: 'dịch vụ cung cấp đồ ăn thức uống cho sự kiện',
      example: 'We hired a local catering service for the annual dinner.',
      type: 'noun',
      level: 'easy',
      topicTag: 'dining_food',
    },
    {
      word: 'in advance',
      phonetic: '/ɪn ədˈvæns/',
      meaning: 'trước (đặt trước, thanh toán trước)',
      example: 'Reservations must be made at least 48 hours in advance.',
      type: 'phrase',
      level: 'easy',
      topicTag: 'travel_hotel',
    },
  ],
  preExamStructures: [
    {
      id: 'rc-word-form',
      title: 'Part 5: Chốt Từ loại trong 3 giây (nhìn ngay trước & sau chỗ trống)',
      pattern: 'a/an/the/possessive + (adv) + (adj) + NOUN  |  be/become/remain + ADJ',
      trapVi: 'Thấy "the ___ of" là điền Danh từ; thấy "be ___ + V3/ADJ" là điền Trạng từ (-ly)!',
      example: 'The manager was deeply impressed by the detailed proposal.',
    },
    {
      id: 'rc-conj-prep',
      title: 'Part 5–6: Phân biệt Liên từ (+ Mệnh đề) vs Giới từ (+ Cụm danh từ)',
      pattern: 'Although / Because / While + S + V   ≠   Despite / Because of / During + N/V-ing',
      trapVi: 'Đếm xem phía sau chỗ trống có động từ chia thì (V) hay không — không có V thì chọn Giới từ ngay!',
      example: 'Despite the heavy rain (N), the outdoor concert continued.',
    },
    {
      id: 'rc-p7-paraphrase',
      title: 'Part 7: Đọc câu hỏi trước → Định vị từ khóa → Đối chiếu từ đồng nghĩa',
      pattern: 'free = complimentary · cancel = call off · yearly = annual · buy = purchase',
      trapVi: 'Đề Double/Triple Passage luôn có 1 câu bắt ghép thông tin giữa 2 văn bản (tên gói ở email 1 + bảng giá ở trang 2).',
      example: 'Email nhắc "Standard Package" → tra dòng "Standard" trong bảng giá để lấy đúng số tiền.',
    },
  ],
};

const IELTS_FALLBACK_WARMUP: ExamWarmupBundle = {
  topicTags: ['Học thuật & Nghiên cứu', 'Môi trường & Xã hội', 'Khoa học & Công nghệ'],
  grammarTags: [
    'True / False / Not Given (Phân biệt False vs Not Given)',
    'Matching Headings & Paraphrase học thuật',
    'Summary Completion (Giới hạn số từ ONE/TWO WORDS)',
  ],
  vocabHighlights: [
    {
      word: 'substantiate',
      phonetic: '/səbˈstænʃieɪt/',
      meaning: 'chứng minh bằng dẫn chứng cụ thể',
      example: 'Further studies are needed to substantiate this hypothesis.',
      type: 'verb',
      level: 'hard',
    },
    {
      word: 'mitigate',
      phonetic: '/ˈmɪtɪɡeɪt/',
      meaning: 'làm giảm nhẹ mức độ nghiêm trọng',
      example: 'Coastal wetlands help mitigate storm damage.',
      type: 'verb',
      level: 'medium',
    },
    {
      word: 'unprecedented',
      phonetic: '/ʌnˈpresɪdentɪd/',
      meaning: 'chưa từng có tiền lệ',
      example: 'The region experienced an unprecedented rise in temperatures.',
      type: 'adj',
      level: 'medium',
    },
    {
      word: 'predominantly',
      phonetic: '/prɪˈdɒmɪnəntli/',
      meaning: 'chủ yếu, phần lớn',
      example: 'The workforce consists predominantly of young graduates.',
      type: 'adv',
      level: 'medium',
    },
    {
      word: 'catalyst',
      phonetic: '/ˈkætəlɪst/',
      meaning: 'chất xúc tác, nhân tố thúc đẩy thay đổi',
      example: 'Affordable broadband acted as a catalyst for remote work.',
      type: 'noun',
      level: 'medium',
    },
    {
      word: 'discrepancy',
      phonetic: '/dɪˈskrepənsi/',
      meaning: 'sự chênh lệch, điểm mâu thuẫn giữa hai nguồn số liệu',
      example: 'Researchers noted a discrepancy between self-reported and measured sleep.',
      type: 'noun',
      level: 'hard',
    },
  ],
  preExamStructures: [
    {
      id: 'ielts-tfng',
      title: 'Phân biệt FALSE và NOT GIVEN cực chuẩn',
      pattern: 'FALSE = bài nói NGƯỢC LẠI hoàn toàn  |  NOT GIVEN = bài KHÔNG đề cập hoặc không đủ dữ kiện so sánh',
      trapVi: 'Chú ý các từ tuyệt đối như "only, all, never, always" — chỉ cần lệch mức độ là thành FALSE!',
      example: 'Bài viết: "Some cities adopted the policy." Câu hỏi: "All cities adopted it." → FALSE.',
    },
    {
      id: 'ielts-word-limit',
      title: 'Điền từ (Gap-Fill): Kiểm tra đúng giới hạn số từ & từ loại',
      pattern: 'ONE WORD ONLY → chỉ điền 1 từ gốc lấy y nguyên trong bài đọc',
      trapVi: 'Kiểm tra danh từ số ít/số nhiều (s/es) để khớp với mạo từ a/an hoặc động từ is/are phía trước.',
      example: 'If the prompt has "a ___", the missing noun must be singular and start with a consonant sound.',
    },
  ],
};

export function resolveExamWarmupBundle(exam: ExamPaper): ExamWarmupBundle {
  const curated =
    exam.id === 'toeic-ai-450-t1-lc'
      ? TOEIC_450_T1_LC_WARMUP
      : exam.id === 'toeic-ai-450-t1-rc'
        ? TOEIC_450_T1_RC_WARMUP
        : exam.track === 'ielts_academic'
          ? IELTS_FALLBACK_WARMUP
          : exam.skill === 'listening'
            ? TOEIC_450_T1_LC_WARMUP
            : TOEIC_450_T1_RC_WARMUP;

  return {
    topicTags:
      exam.topicTags && exam.topicTags.length > 0 ? exam.topicTags : curated.topicTags,
    grammarTags:
      exam.grammarTags && exam.grammarTags.length > 0 ? exam.grammarTags : curated.grammarTags,
    vocabHighlights:
      exam.vocabHighlights && exam.vocabHighlights.length > 0
        ? exam.vocabHighlights
        : curated.vocabHighlights,
    preExamStructures:
      exam.preExamStructures && exam.preExamStructures.length > 0
        ? exam.preExamStructures
        : curated.preExamStructures,
  };
}
