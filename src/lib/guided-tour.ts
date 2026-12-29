import type { GuidedTourId } from './guided-tour-types.ts';
export { resolveTourIdForTab, type GuidedTourId } from './guided-tour-types.ts';

export interface GuidedTourStep {
  id: string;
  title: string;
  description: string;
  /** CSS selector(s) in priority order; falls back to centered card if absent */
  selectors: string[];
}

export interface GuidedTourConfig {
  id: GuidedTourId;
  label: string;
  steps: GuidedTourStep[];
}

export const GUIDED_TOURS: Record<GuidedTourId, GuidedTourConfig> = {
  home: {
    id: 'home',
    label: 'Hướng dẫn Trang chủ',
    steps: [
      {
        id: 'home-nav',
        title: 'Mọi mục học sắp gọn trong một bàn học',
        description:
          'Bạn chỉ cần xoay quanh các mục chính: Hôm nay · Hành trình · Luyện đề · Từ vựng · Nghe chép · Kết quả học. Cứ đi từng bước nhẹ nhàng mỗi ngày.',
        selectors: ['[data-testid="desktop-primary-nav"]', '[data-testid="mobile-primary-nav"]'],
      },
      {
        id: 'home-placement',
        title: 'Đo trình độ đầu vào trong 3 phút',
        description:
          'Làm nhanh 10 câu Nghe – Từ vựng – Ngữ pháp để WordNest biết điểm mạnh/yếu và gợi ý đúng lộ trình vừa sức nhất.',
        selectors: ['[data-testid="home-placement-banner"]', '[data-testid="home-placement-summary"]'],
      },
      {
        id: 'home-exam',
        title: 'Phòng luyện đề thực chiến & Đi chợ tự lắp đề',
        description:
          'Chọn làm Đề Thực Chiến trọn bộ sát thi thật, hoặc bấm "Đi chợ tự lắp đề" để chỉ luyện đúng chủ đề từ vựng & ngữ pháp bạn đang yếu.',
        selectors: ['[data-testid="home-cta-exam"]'],
      },
      {
        id: 'home-vocab',
        title: 'Ôn từ vựng mỗi ngày chỉ 5–10 phút',
        description:
          'Mọi từ bạn lưu từ đề thi, video hay bộ từ có sẵn đều tự xếp lịch nhắc ôn tại đây để nhớ sâu đến tận ngày đi thi.',
        selectors: ['[data-testid="home-card-review"]'],
      },
    ],
  },
  vocab: {
    id: 'vocab',
    label: 'Hướng dẫn Trung tâm Từ vựng',
    steps: [
      {
        id: 'vocab-tabs',
        title: 'Bốn khu vực từ vựng trong cùng một chỗ',
        description:
          'Chuyển nhanh giữa Ôn hôm nay (nhắc ôn tự động), Bộ từ có sẵn, Sổ từ của tôi và Luyện nhanh (Trắc nghiệm · Chính tả · Trò chơi).',
        selectors: ['[data-testid="vocab-hub-tab-decks"]'],
      },
      {
        id: 'vocab-add',
        title: 'Thêm từ mới có tự tra phiên âm & nghĩa',
        description:
          'Gặp từ lạ ở bất cứ đâu, bấm "+ Thêm từ mới" để hệ thống tự điền phiên âm IPA, nghĩa tiếng Việt và ví dụ.',
        selectors: ['[data-testid="vocab-hub-add-btn"]'],
      },
      {
        id: 'vocab-practice',
        title: 'Đổi gió bằng Trắc nghiệm, Chính tả & Trò chơi',
        description:
          'Khi ôn thẻ xong, chuyển sang "Luyện nhanh" để kiểm tra phản xạ nghĩa và viết chính tả chống quên.',
        selectors: ['[data-testid="vocab-hub-tab-practice"]'],
      },
    ],
  },
  exam: {
    id: 'exam',
    label: 'Hướng dẫn Phòng Luyện Đề',
    steps: [
      {
        id: 'exam-library',
        title: 'Chọn Đề Thực Chiến hoặc Tự lắp đề',
        description:
          'Mục Luyện đề có sẵn Đề Thực Chiến WordNest theo trình độ và thẻ Tự lắp đề để trộn câu hỏi đúng chủ đề bạn đang cần.',
        selectors: ['[data-testid="exam-shelf-tabs"]', '[data-testid="nav-exam"]'],
      },
      {
        id: 'exam-warmup',
        title: 'Ôn nhanh từ vựng & bẫy trước khi bấm thi',
        description:
          'Trước mỗi bộ đề đều có bảng Ôn trước gồm từ khóa hay gặp và bẫy dễ sai — bấm 1 chạm để lưu từ chưa biết vào Sổ từ.',
        selectors: ['[data-testid="exam-view-root"]', '[data-testid="nav-exam"]'],
      },
      {
        id: 'exam-comy',
        title: 'Đọc lời giải có sẵn trước, cần sâu mới hỏi Cô My',
        description:
          'Trong phòng thi, bạn có thể bôi đen bất kỳ từ/câu nào để tra nhanh hoặc bấm hỏi gia sư 1-1 Cô My bằng chữ hoặc giọng nói.',
        selectors: ['[data-testid="exam-view-root"]', '[data-testid="nav-exam"]'],
      },
    ],
  },
  dictation: {
    id: 'dictation',
    label: 'Hướng dẫn Nghe chép',
    steps: [
      {
        id: 'dict-library',
        title: 'Nghe chép từng câu ngắn theo trình độ',
        description:
          'Chọn bài nghe ngắn có sẵn hoặc dán link YouTube bất kỳ. Mỗi bài đều được cắt thành từng câu ngắn để bạn nghe và gõ lại dễ dàng.',
        selectors: ['[data-testid="nav-dictation"]', '[data-testid="mobile-nav-dictation"]'],
      },
      {
        id: 'dict-save',
        title: 'Bấm vào từ mới để lưu thẳng sang Sổ từ',
        description:
          'Trong lúc nghe chép hoặc luyện nói nhại, chỉ cần bấm vào từ chưa biết để tra nghĩa và cất vào lịch nhắc ôn tự động ngay lập tức.',
        selectors: ['[data-testid="nav-vocab"]', '[data-testid="mobile-nav-vocab"]'],
      },
    ],
  },
};

export interface QuickHelpItem {
  id: string;
  question: string;
  answer: string;
}

export const QUICK_HELP_ITEMS: readonly QuickHelpItem[] = [
  {
    id: 'daily-routine',
    question: 'Mỗi ngày nên học WordNest theo thứ tự nào để tiến bộ nhanh nhất?',
    answer:
      'Chỉ cần 15–30 phút theo 3 bước: (1) Vào Từ vựng ôn nhanh thẻ đến hạn (~5 phút) → (2) Vào Hành trình hoặc Luyện đề làm 10–15 câu và đọc kỹ lời giải tiếng Việt (~10–15 phút) → (3) Nghe chép 5–10 câu ngắn ở mục Nghe chép (~5 phút).',
  },
  {
    id: 'save-words-from-exam',
    question: 'Làm sao lưu từ vựng gặp trong đề thi sang Sổ từ để ôn lại?',
    answer:
      'Có 2 cách cực nhanh: bấm "Ôn trước" trên thẻ đề rồi lưu 1 chạm; hoặc ngay trong lúc đang làm đề, bôi đen bất kỳ từ/cụm từ nào và bấm "Tra từ / Lưu" trên thanh nổi — hệ thống sẽ tự xếp lịch nhắc ôn.',
  },
  {
    id: 'ask-co-my',
    question: 'Cách hỏi Cô My hiệu quả và tự nhiên nhất?',
    answer:
      'Hãy đọc lời giải tiếng Việt có sẵn trước. Nếu vẫn thấy cấn chỗ nào, hỏi thẳng đúng ý như trò chuyện thật, ví dụ: "Tại sao câu này không chọn đáp án B?" hoặc "Cho em thêm 1 ví dụ dùng từ này".',
  },
  {
    id: 'gemini-key',
    question: 'Tôi có cần cài đặt gì trước khi bắt đầu học không?',
    answer:
      'Không cần cài đặt gì thêm — bạn chỉ cần chọn mục tiêu (hoặc bấm bỏ qua) là vào học và hỏi Cô My ngay. Các tùy chọn tài khoản nâng cao nằm gọn trong Hồ sơ & Cài đặt nếu sau này bạn cần.',
  },
] as const;
