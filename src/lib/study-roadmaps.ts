import type {
  DailyMissionKey,
  DailyStudyMinutes,
  RoadmapProgressState,
  StudyGoalTrack,
} from '../types/wordnest.ts';

export interface RoadmapWeekPlan {
  week: number;
  stageLabel: string;
  title: string;
  focusSummary: string;
  vocabPackId: string;
  vocabFocusLabel: string;
  examActionMode: 'library' | 'builder';
  examFocusLabel: string;
  dictationLevel: 'easy' | 'medium' | 'hard';
  dictationFocusLabel: string;
  milestoneVi: string;
}

export interface StudyRoadmapSpec {
  track: StudyGoalTrack;
  title: string;
  shortTitle: string;
  targetBadge: string;
  totalWeeks: number;
  subtitle: string;
  weeks: RoadmapWeekPlan[];
}

export interface DailyMissionItem {
  key: DailyMissionKey;
  order: 1 | 2 | 3;
  title: string;
  subtitle: string;
  minutesLabel: string;
  actionLabel: string;
  targetTab: 'flashcard' | 'exam' | 'dictation';
  openExamBuilder?: boolean;
  openVocabDecks?: boolean;
  done: boolean;
}

export const EMPTY_ROADMAP_PROGRESS: RoadmapProgressState = {
  currentWeekByTrack: {},
  completedWeeksByTrack: {},
  dailyCompletedByDate: {},
};

export const STUDY_ROADMAPS: Record<StudyGoalTrack, StudyRoadmapSpec> = {
  foundation: {
    track: 'foundation',
    title: 'Lấy lại gốc & Giao tiếp cơ bản',
    shortTitle: 'Lấy lại gốc (4 tuần)',
    targetBadge: 'A1 → A2+',
    totalWeeks: 4,
    subtitle: 'Xây lại nền phát âm, 300+ từ đời sống và cấu trúc câu đơn giản trong 30 ngày.',
    weeks: [
      {
        week: 1,
        stageLabel: 'Chặng 1 · Làm quen',
        title: 'Phát âm chuẩn & Từ vựng đời sống cốt lõi',
        focusSummary: 'Nạp nhóm từ giao tiếp hằng ngày, tập nghe câu chậm và nắm thì Hiện tại đơn.',
        vocabPackId: 'daily-01-essentials',
        vocabFocusLabel: 'Đời Sống & Sinh Hoạt Hằng Ngày (50 từ)',
        examActionMode: 'builder',
        examFocusLabel: 'Tự lắp 10 câu Ngữ pháp thì cơ bản',
        dictationLevel: 'easy',
        dictationFocusLabel: 'Nghe chép 5 câu ngắn trình độ Dễ',
        milestoneVi: 'Nghe nhận diện được câu hỏi giao tiếp ngắn và thuộc 50 từ thiết yếu đầu tiên.',
      },
      {
        week: 2,
        stageLabel: 'Chặng 2 · Ghép câu',
        title: 'Cấu trúc câu & Từ loại cơ bản',
        focusSummary: 'Phân biệt Danh – Động – Tính – Trạng từ và luyện phản xạ trả lời câu hỏi ngắn.',
        vocabPackId: 'daily-02-food-dining',
        vocabFocusLabel: 'Ăn Uống, Quán Xá & Nấu Ăn (50 từ)',
        examActionMode: 'builder',
        examFocusLabel: 'Tự lắp 10 câu Từ loại & Giới từ',
        dictationLevel: 'easy',
        dictationFocusLabel: 'Nghe chép & nói nhại 8 câu ngắn',
        milestoneVi: 'Tự ghép câu đúng cấu trúc và giảm 50% lỗi nhầm từ loại.',
      },
      {
        week: 3,
        stageLabel: 'Chặng 3 · Phản xạ',
        title: 'Cụm giao tiếp tự nhiên & Nghe hiểu hội thoại',
        focusSummary: 'Làm quen cụm nói cửa miệng bản xứ trong phim ảnh và hội thoại hằng ngày.',
        vocabPackId: 'daily-12-natural-speaking',
        vocabFocusLabel: 'Cụm Giao Tiếp Tự Nhiên Đời Thực (50 cụm)',
        examActionMode: 'library',
        examFocusLabel: 'Luyện thử Part 1–2 Đề TOEIC 450–550',
        dictationLevel: 'easy',
        dictationFocusLabel: 'Hoàn thành 10 câu video giao tiếp',
        milestoneVi: 'Nghe hiểu ý chính hội thoại ngắn mà không cần phụ đề tiếng Việt.',
      },
      {
        week: 4,
        stageLabel: 'Chặng 4 · Về đích',
        title: 'Tổng ôn nền tảng & Kiểm tra tiến bộ',
        focusSummary: 'Củng cố toàn bộ từ đã lưu và làm quen từ vựng học tập – công việc cơ bản.',
        vocabPackId: 'daily-08-work-study',
        vocabFocusLabel: 'Học Tập, Trường Lớp & Công Việc (50 từ)',
        examActionMode: 'library',
        examFocusLabel: 'Thi thử Đề Thực Chiến 450–550',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Thử sức 8 câu video tốc độ vừa',
        milestoneVi: 'Sẵn sàng chuyển tiếp lên lộ trình TOEIC 550+ hoặc giao tiếp tự tin.',
      },
    ],
  },

  toeic_550: {
    track: 'toeic_550',
    title: 'TOEIC Nền tảng (350 → 550+)',
    shortTitle: 'TOEIC 550+ (6 tuần)',
    targetBadge: '350 → 550+',
    totalWeeks: 6,
    subtitle: 'Chắc tay từ vựng công sở lõi, ngữ pháp Part 5–6 và phản xạ nghe Part 1–2–3.',
    weeks: [
      {
        week: 1,
        stageLabel: 'Chặng 1 · Nền công sở',
        title: 'Từ vựng nền tảng 450–550 & Tranh tả người Part 1',
        focusSummary: 'Làm chủ động từ tả hành động/trạng thái Part 1 và thì cơ bản Part 5.',
        vocabPackId: 'toeic-01-level-450',
        vocabFocusLabel: 'TOEIC Nền Tảng 450–550 (50 từ)',
        examActionMode: 'builder',
        examFocusLabel: 'Tự lắp 15 câu chủ đề Văn phòng + Thì',
        dictationLevel: 'easy',
        dictationFocusLabel: 'Nghe chép 6 câu rõ giọng (Mỹ/Anh)',
        milestoneVi: 'Làm đúng tối thiểu 5/6 câu Part 1 và nắm khung cấu trúc đề TOEIC.',
      },
      {
        week: 2,
        stageLabel: 'Chặng 1 · Nền công sở',
        title: 'Câu hỏi Wh- Part 2 & Bẫy Từ loại Part 5',
        focusSummary: 'Bắt đúng từ để hỏi 3 giây đầu Part 2 và nhận diện hậu tố danh/tính/trạng từ.',
        vocabPackId: 'toeic-05-office-admin',
        vocabFocusLabel: 'Văn Phòng & Hành Chính Nội Bộ (50 từ)',
        examActionMode: 'builder',
        examFocusLabel: 'Tự lắp 15 câu Từ loại (Word Form)',
        dictationLevel: 'easy',
        dictationFocusLabel: 'Nghe chép 8 câu phản xạ ngắn',
        milestoneVi: 'Tránh bẫy lặp từ Part 2 và rút thời gian làm câu Part 5 xuống dưới 25 giây.',
      },
      {
        week: 3,
        stageLabel: 'Chặng 2 · Tăng tốc',
        title: 'Hội thoại ngắn Part 3 & Giới từ / Liên từ',
        focusSummary: 'Luyện đọc trước câu hỏi Part 3 và phân biệt Despite / Although / Because.',
        vocabPackId: 'phrasal-06-preposition-traps',
        vocabFocusLabel: 'Cụm Giới Từ & Từ Nối Bẫy Part 5 (50 cụm)',
        examActionMode: 'builder',
        examFocusLabel: 'Tự lắp 15 câu Giới từ & Liên từ',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Nghe chép 8 câu TED ngắn (tốc độ vừa)',
        milestoneVi: 'Nắm được quy trình nghe bắt từ khóa cho đoạn hội thoại 3 câu liên tiếp.',
      },
      {
        week: 4,
        stageLabel: 'Chặng 2 · Tăng tốc',
        title: 'Đoạn điền khuyết Part 6 & Thông báo Part 4',
        focusSummary: 'Luyện kỹ năng nhìn ngữ cảnh trước–sau chỗ trống và nghe ý chính thông báo.',
        vocabPackId: 'toeic-06-hr-recruiting',
        vocabFocusLabel: 'Nhân Sự, Tuyển Dụng & Đào Tạo (50 từ)',
        examActionMode: 'library',
        examFocusLabel: 'Luyện Part 4 & Part 6 Đề 450–550',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Nghe chép & Shadowing 8 câu',
        milestoneVi: 'Hoàn thành trọn vẹn Part 5–6 trong dưới 22 phút với độ chính xác trên 75%.',
      },
      {
        week: 5,
        stageLabel: 'Chặng 3 · Về đích',
        title: 'Đọc hiểu đoạn đơn Part 7 & Tổng chữa lỗi',
        focusSummary: 'Kỹ thuật scan tìm tên riêng, ngày giờ, chi phí trong email và hóa đơn.',
        vocabPackId: 'toeic-13-customer-service',
        vocabFocusLabel: 'Chăm Sóc Khách Hàng & Bảo Hành (50 từ)',
        examActionMode: 'library',
        examFocusLabel: 'Luyện Part 7 Đề Thực Chiến 450–550',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Nghe chép 10 câu liên tục',
        milestoneVi: 'Làm chủ 10 bài đọc đơn Part 7 đầu tiên và không bị thiếu giờ.',
      },
      {
        week: 6,
        stageLabel: 'Chặng 3 · Về đích',
        title: 'Thi thử Full 200 câu & Chốt mục tiêu 550+',
        focusSummary: 'Bấm giờ thi thật LC 45p + RC 75p, đọc kỹ lời giải 200 câu và hỏi Cô My chỗ vướng.',
        vocabPackId: 'phrasal-04-toeic-collocations',
        vocabFocusLabel: 'Cụm Động-Danh Từ Kinh Điển TOEIC (50 cụm)',
        examActionMode: 'library',
        examFocusLabel: 'Thi Full LC + RC Đề 450–550',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Ôn lại câu sai & nghe thư giãn 5 câu',
        milestoneVi: 'Chạm vững mốc 550+ TOEIC và sẵn sàng bứt lên chặng 750+.',
      },
    ],
  },

  toeic_750: {
    track: 'toeic_750',
    title: 'TOEIC Tăng tốc (550 → 750+)',
    shortTitle: 'TOEIC 750+ (8 tuần)',
    targetBadge: '550 → 750+',
    totalWeeks: 8,
    subtitle: 'Xử lý gọn bẫy đồng âm Part 2, biểu đồ Part 3–4 và bài đọc kép Part 7.',
    weeks: [
      {
        week: 1,
        stageLabel: 'Chặng 1 · Xử bẫy Nghe',
        title: 'Bẫy đồng âm & Câu trả lời gián tiếp Part 2',
        focusSummary: 'Luyện phản xạ với câu trả lời vòng vo (I am not sure / Ask the manager...).',
        vocabPackId: 'toeic-02-level-600',
        vocabFocusLabel: 'TOEIC Trung Cấp 600–700 (50 từ)',
        examActionMode: 'builder',
        examFocusLabel: 'Tự lắp 15 câu Tài chính & Văn phòng',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Nghe chép 10 câu tốc độ chuẩn',
        milestoneVi: 'Đạt tối thiểu 21/25 câu đúng Part 2.',
      },
      {
        week: 2,
        stageLabel: 'Chặng 1 · Xử bẫy Nghe',
        title: 'Mệnh đề quan hệ & Câu điều kiện Part 5',
        focusSummary: 'Gỡ sạch bẫy rút gọn mệnh đề quan hệ (V-ing / V-ed) và đảo ngữ điều kiện.',
        vocabPackId: 'phrasal-01-workplace',
        vocabFocusLabel: 'Cụm Động Từ Công Sở Hay Gặp (50 cụm)',
        examActionMode: 'builder',
        examFocusLabel: 'Tự lắp 15 câu Mệnh đề quan hệ & Điều kiện',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Nghe chép 10 câu TED giọng Anh–Mỹ',
        milestoneVi: 'Đạt 85%+ độ chính xác các câu ngữ pháp khó Part 5.',
      },
      {
        week: 3,
        stageLabel: 'Chặng 2 · Biểu đồ & Paraphrase',
        title: 'Câu hỏi biểu đồ / lịch trình Part 3–4',
        focusSummary: 'Kết hợp mắt nhìn bảng số liệu và tai bắt từ khóa đồng nghĩa trong bài nghe.',
        vocabPackId: 'toeic-14-meetings-travel',
        vocabFocusLabel: 'Hội Nghị, Công Tác & Di Chuyển (50 từ)',
        examActionMode: 'library',
        examFocusLabel: 'Luyện Part 3–4 Đề Thực Chiến 600–700',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Nghe chép & Shadowing 10 câu',
        milestoneVi: 'Không còn bị rối khi nghe các câu kết hợp bảng biểu.',
      },
      {
        week: 4,
        stageLabel: 'Chặng 2 · Biểu đồ & Paraphrase',
        title: 'Câu chèn văn bản Part 6 & Chiến thuật Paraphrase',
        focusSummary: 'Nhận diện mạch liên kết đại từ (this, they, however) trong bài Part 6.',
        vocabPackId: 'toeic-11-manufacturing-tech',
        vocabFocusLabel: 'Sản Xuất, Kỹ Thuật & Công Nghệ (50 từ)',
        examActionMode: 'builder',
        examFocusLabel: 'Tự lắp 15 câu Chủ đề Du lịch & Xây dựng',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Nghe chép 10 câu liên mạch',
        milestoneVi: 'Làm đúng ít nhất 13/16 câu Part 6 trong dưới 8 phút.',
      },
      {
        week: 5,
        stageLabel: 'Chặng 3 · Đọc kép Part 7',
        title: 'Liên kết thông tin 2 đoạn văn (Double Passages)',
        focusSummary: 'Kỹ năng đối chiếu giá, mã đơn hàng và điều kiện thay đổi giữa 2 văn bản.',
        vocabPackId: 'toeic-07-contracts-legal',
        vocabFocusLabel: 'Hợp Đồng, Đàm Phán & Pháp Lý (50 từ)',
        examActionMode: 'library',
        examFocusLabel: 'Luyện Part 7 Đề 600–700',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Nghe chép 10 câu nâng tốc độ',
        milestoneVi: 'Xử lý gọn 2 bài Double Passages mà không cần dịch từng chữ.',
      },
      {
        week: 6,
        stageLabel: 'Chặng 3 · Đọc kép Part 7',
        title: 'Câu hỏi NOT / TRUE & Suy luận nhẹ Part 7',
        focusSummary: 'Phân biệt chi tiết loại trừ nhanh để không mắc bẫy đổi chủ ngữ.',
        vocabPackId: 'toeic-08-finance-banking',
        vocabFocusLabel: 'Tài Chính, Kế Toán & Ngân Hàng (50 từ)',
        examActionMode: 'builder',
        examFocusLabel: 'Tự lắp 20 câu trộn tổng hợp 600–700',
        dictationLevel: 'hard',
        dictationFocusLabel: 'Thử sức 8 câu video tốc độ bản xứ',
        milestoneVi: 'Giữ nhịp đọc đều, hoàn thành kịp cả 100 câu Reading.',
      },
      {
        week: 7,
        stageLabel: 'Chặng 4 · Chạy đà',
        title: 'Tổng ôn Sổ lỗi sai & Thi thử Full áp lực giờ',
        focusSummary: 'Triệt tiêu toàn bộ lỗi hay lặp lại và rèn sức bền 120 phút liên tục.',
        vocabPackId: 'toeic-09-logistics-shipping',
        vocabFocusLabel: 'Kho Vận, Giao Hàng & Chuỗi Cung Ứng (50 từ)',
        examActionMode: 'library',
        examFocusLabel: 'Thi Full LC + RC Đề 600–700 (Bộ 1 & Bộ 2)',
        dictationLevel: 'medium',
        dictationFocusLabel: 'Nghe chép 10 câu đa giọng',
        milestoneVi: 'Điểm thi thử vượt ổn định 700+.',
      },
      {
        week: 8,
        stageLabel: 'Chặng 4 · Chốt 750+',
        title: 'Cọ xát độ khó 750–850 & Chốt phong độ',
        focusSummary: 'Làm quen độ khó nâng cao hơn mục tiêu một bậc để vào phòng thi thật nhẹ nhàng.',
        vocabPackId: 'toeic-03-level-750',
        vocabFocusLabel: 'TOEIC Cao Cấp 750–850 (50 từ)',
        examActionMode: 'library',
        examFocusLabel: 'Thi thử Đề Thực Chiến 750–850',
        dictationLevel: 'hard',
        dictationFocusLabel: 'Nghe chép 10 câu tốc độ thật',
        milestoneVi: 'Chạm chắc mục tiêu TOEIC 750+.',
      },
    ],
  },

  toeic_900: {
    track: 'toeic_900',
    title: 'TOEIC Bứt phá (750 → 900+)',
    shortTitle: 'TOEIC 900+ (8 tuần)',
    targetBadge: '750 → 900+',
    totalWeeks: 8,
    subtitle: 'Tối ưu tốc độ, chinh phục câu hỏi hàm ý, paraphrase sâu và Triple Passages.',
    weeks: Array.from({ length: 8 }, (_, idx) => {
      const w = idx + 1;
      const stages = [
        'Chặng 1 · Chuẩn hóa tốc độ',
        'Chặng 1 · Chuẩn hóa tốc độ',
        'Chặng 2 · Hàm ý & Paraphrase',
        'Chặng 2 · Hàm ý & Paraphrase',
        'Chặng 3 · Triple Passages',
        'Chặng 3 · Triple Passages',
        'Chặng 4 · Thực chiến 900+',
        'Chặng 4 · Thực chiến 900+',
      ];
      const titles = [
        'Tối ưu Part 5–6 dưới 15 phút (sai dưới 2 câu)',
        'Nghe nhanh +6% giọng Anh–Úc–Canada Part 2',
        'Câu hỏi hàm ý (Implied Meaning) Part 3–4',
        'Từ vựng thương mại & tài chính C1',
        'Suy luận chéo 3 đoạn văn (Triple Passages) P1',
        'Suy luận chéo 3 đoạn văn & Câu chèn câu P2',
        'Thi Full áp lực cao Đề 750–850 & 850–990',
        'Tổng rà soát bẫy tinh vi & Chốt 900+',
      ];
      const deckIds = [
        'toeic-03-level-750',
        'phrasal-02-communication',
        'phrasal-05-business-collocations',
        'toeic-08-finance-banking',
        'toeic-12-marketing-sales',
        'toeic-10-hospitality-dining',
        'phrasal-03-action-change',
        'toeic-04-level-900',
      ];
      const deckLabels = [
        'TOEIC Cao Cấp 750–850 (50 từ)',
        'Cụm Động Từ Giao Tiếp & Thảo Luận (50 cụm)',
        'Cụm Từ Kinh Doanh Chuẩn Bản Xứ (50 cụm)',
        'Tài Chính, Kế Toán & Ngân Hàng (50 từ)',
        'Marketing, Bán Hàng & Thương Hiệu (50 từ)',
        'Khách Sạn, Nhà Hàng & Sự Kiện (50 từ)',
        'Cụm Động Từ Hành Động & Sự Cố (50 cụm)',
        'TOEIC Chinh Phục 900+ (50 từ)',
      ];
      return {
        week: w,
        stageLabel: stages[idx],
        title: titles[idx],
        focusSummary:
          w <= 4
            ? 'Nâng tốc độ phản xạ và gom gọn từ vựng C1 / bẫy paraphrase đa tầng.'
            : 'Rèn sức bền đọc 3 đoạn liên kết và khóa sạch lỗi sai lặt vặt để đạt 900+.',
        vocabPackId: deckIds[idx],
        vocabFocusLabel: deckLabels[idx],
        examActionMode: w % 3 === 1 ? 'builder' : 'library',
        examFocusLabel:
          w <= 4 ? 'Luyện Đề Thực Chiến 750–850' : 'Thi Full Đề Thực Chiến 850–990',
        dictationLevel: 'hard',
        dictationFocusLabel: 'Nghe chép 12 câu tốc độ bản xứ nhanh',
        milestoneVi:
          w < 8
            ? `Hoàn thành chặng Tuần ${w}/8 hướng tới phong độ 900+.`
            : 'Tự tin đạt 900+ TOEIC với thời gian dư 5–10 phút soát bài.',
      };
    }),
  },

  ielts_65: {
    track: 'ielts_65',
    title: 'IELTS Academic (5.0 → 6.5+)',
    shortTitle: 'IELTS 6.5+ (8 tuần)',
    targetBadge: 'Band 5.0 → 6.5+',
    totalWeeks: 8,
    subtitle: 'Phát triển đồng đều từ vựng học thuật, Reading TFNG/Matching, Listening 4 Section và S/W.',
    weeks: Array.from({ length: 8 }, (_, idx) => {
      const w = idx + 1;
      const stages = [
        'Chặng 1 · Từ vựng học thuật',
        'Chặng 1 · Từ vựng học thuật',
        'Chặng 2 · Reading & Listening',
        'Chặng 2 · Reading & Listening',
        'Chặng 3 · Speaking & Writing',
        'Chặng 3 · Speaking & Writing',
        'Chặng 4 · Thi thử Band 6.5+',
        'Chặng 4 · Thi thử Band 6.5+',
      ];
      const titles = [
        'Từ vựng học thuật lõi & Paraphrase câu chủ đề',
        'IELTS Listening Section 1–2 (Điền từ & Bản đồ)',
        'Phân biệt sắc bén FALSE vs NOT GIVEN',
        'Matching Headings & Summary Completion',
        'IELTS Speaking Part 1–2–3 cùng Cô My',
        'IELTS Writing Task 1 Overview & Task 2 Lập luận',
        'Thi Full Listening + Reading & Chấm S/W 4 tiêu chí',
        'Tổng ôn học thuật & Khóa phong độ Band 6.5+',
      ];
      const deckIds = [
        'ielts-01-education',
        'ielts-02-environment',
        'ielts-03-urbanization',
        'ielts-04-technology-ai',
        'ielts-05-health-lifestyle',
        'ielts-08-academic-linking',
        'ielts-06-economy-society',
        'ielts-07-culture-media',
      ];
      const deckLabels = [
        'IELTS Giáo Dục & Nghiên Cứu (50 từ)',
        'IELTS Môi Trường & Khí Hậu (50 từ)',
        'IELTS Đô Thị Hóa & Quy Hoạch (50 từ)',
        'IELTS Công Nghệ & AI (50 từ)',
        'IELTS Y Tế & Đời Sống (50 từ)',
        'Từ Nối & Cụm Lập Luận Band 7.5+ (50 cụm)',
        'IELTS Kinh Tế & Xã Hội (50 từ)',
        'IELTS Văn Hóa & Truyền Thông (50 từ)',
      ];
      return {
        week: w,
        stageLabel: stages[idx],
        title: titles[idx],
        focusSummary:
          w <= 4
            ? 'Xây vốn từ học thuật theo chủ đề tủ và làm chủ dạng bài đọc/nghe học thuật.'
            : 'Tập trung sản xuất ngôn ngữ Nói – Viết chuẩn 4 tiêu chí và thi thử Full.',
        vocabPackId: deckIds[idx],
        vocabFocusLabel: deckLabels[idx],
        examActionMode: 'library',
        examFocusLabel:
          w === 5 || w === 6
            ? 'Luyện Speaking & Writing Studio cùng Cô My'
            : 'Luyện Đề IELTS Academic WordNest',
        dictationLevel: w <= 2 ? 'medium' : 'hard',
        dictationFocusLabel: 'Nghe chép TED Talks học thuật (10 câu)',
        milestoneVi:
          w < 8
            ? `Hoàn thành Tuần ${w}/8 lộ trình IELTS Academic 6.5+.`
            : 'Đạt phong độ ổn định Band 6.5+ ở cả 4 kỹ năng.',
      };
    }),
  },
};

export function getRoadmapForTrack(track: StudyGoalTrack): StudyRoadmapSpec {
  return STUDY_ROADMAPS[track] || STUDY_ROADMAPS.toeic_550;
}

export function getRoadmapWeeksForDeck(
  track: StudyGoalTrack,
  deckId: string
): RoadmapWeekPlan[] {
  const spec = getRoadmapForTrack(track);
  return spec.weeks.filter((w) => w.vocabPackId === deckId);
}

export function getCurrentWeekNumber(
  track: StudyGoalTrack,
  progress?: RoadmapProgressState
): number {
  const spec = getRoadmapForTrack(track);
  const stored = progress?.currentWeekByTrack?.[track];
  if (typeof stored === 'number' && stored >= 1 && stored <= spec.totalWeeks) {
    return stored;
  }
  const doneWeeks = progress?.completedWeeksByTrack?.[track] || [];
  for (let w = 1; w <= spec.totalWeeks; w++) {
    if (!doneWeeks.includes(w)) return w;
  }
  return spec.totalWeeks;
}

export function buildDailyMissions(params: {
  track: StudyGoalTrack;
  dailyMinutes: DailyStudyMinutes;
  progress?: RoadmapProgressState;
  todayKey: string;
  wordsCount: number;
  dueCount: number;
}): {
  roadmap: StudyRoadmapSpec;
  currentWeek: RoadmapWeekPlan;
  missions: DailyMissionItem[];
  completedCount: number;
} {
  const roadmap = getRoadmapForTrack(params.track);
  const weekNum = getCurrentWeekNumber(params.track, params.progress);
  const currentWeek = roadmap.weeks.find((w) => w.week === weekNum) || roadmap.weeks[0];
  const doneKeys = new Set(params.progress?.dailyCompletedByDate?.[params.todayKey] || []);

  const minSplit =
    params.dailyMinutes === 15
      ? ['5 phút', '6 phút', '4 phút']
      : params.dailyMinutes === 45
        ? ['10 phút', '25 phút', '10 phút']
        : ['8 phút', '14 phút', '8 phút'];

  const missions: DailyMissionItem[] = [
    {
      key: 'vocab',
      order: 1,
      title:
        params.wordsCount === 0
          ? `Nạp ${currentWeek.vocabFocusLabel}`
          : params.dueCount > 0
            ? `Ôn ${Math.min(params.dueCount, 15)} thẻ từ đến hạn hôm nay`
            : `Ôn củng cố từ vựng Tuần ${currentWeek.week}`,
      subtitle: currentWeek.vocabFocusLabel,
      minutesLabel: minSplit[0],
      actionLabel: params.wordsCount === 0 ? 'Mở bộ từ' : 'Ôn thẻ ngay',
      targetTab: 'flashcard',
      openVocabDecks: params.wordsCount === 0,
      done: doneKeys.has('vocab'),
    },
    {
      key: 'exam',
      order: 2,
      title: currentWeek.examFocusLabel,
      subtitle: `Trọng tâm Tuần ${currentWeek.week}: ${currentWeek.title}`,
      minutesLabel: minSplit[1],
      actionLabel: currentWeek.examActionMode === 'builder' ? 'Tự lắp đề' : 'Vào phòng đề',
      targetTab: 'exam',
      openExamBuilder: currentWeek.examActionMode === 'builder',
      done: doneKeys.has('exam'),
    },
    {
      key: 'listening',
      order: 3,
      title: currentWeek.dictationFocusLabel,
      subtitle: 'Nghe chép từng câu ngắn & lưu cụm từ mới sang FSRS',
      minutesLabel: minSplit[2],
      actionLabel: 'Nghe ngay',
      targetTab: 'dictation',
      done: doneKeys.has('listening'),
    },
  ];

  const completedCount = missions.filter((m) => m.done).length;
  return { roadmap, currentWeek, missions, completedCount };
}
