/**
 * WordNest Knowledge Hub & SEO Pillar Articles (6 core TOEIC guides).
 *
 * Brand & Copyright Rules:
 * - 100% original Vietnamese content; zero third-party publisher names.
 * - Never attach "AI" to exam titles or exam packs (reserve only for Cô My tutor if needed).
 * - Zero "BYOK" jargon.
 */

export type KnowledgeCategory = 'lo-trinh' | 'listening' | 'reading' | 'tu-vung';

export interface KnowledgeArticleCallout {
  title: string;
  body: string;
  tone?: 'tip' | 'warning' | 'example';
}

export interface KnowledgeArticleTable {
  headers: string[];
  rows: string[][];
}

export interface KnowledgeArticleSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  callout?: KnowledgeArticleCallout;
  table?: KnowledgeArticleTable;
}

export interface KnowledgeArticle {
  slug: string;
  title: string;
  excerpt: string;
  metaDescription: string;
  category: KnowledgeCategory;
  categoryLabel: string;
  levelTag: string;
  readingMinutes: number;
  publishedAt: string;
  updatedAt: string;
  keywords: string[];
  keyTakeaways: string[];
  sections: KnowledgeArticleSection[];
  relatedSlugs: string[];
}

export const KNOWLEDGE_CATEGORIES: ReadonlyArray<{
  id: 'all' | KnowledgeCategory;
  label: string;
}> = [
  { id: 'all', label: 'Tất cả bài viết' },
  { id: 'lo-trinh', label: 'Lộ trình & Thang điểm' },
  { id: 'listening', label: 'Kỹ năng Listening' },
  { id: 'reading', label: 'Kỹ năng Reading' },
  { id: 'tu-vung', label: 'Từ vựng & Ghi nhớ' },
];

export const KNOWLEDGE_ARTICLES: readonly KnowledgeArticle[] = [
  {
    slug: 'bang-quy-doi-diem-toeic-va-cefr',
    title: 'Bảng quy đổi điểm TOEIC sang CEFR & Cách đọc điểm đúng',
    excerpt:
      'Hiểu rõ cách tính thang điểm 10–990 cho Listening & Reading, đối chiếu chuẩn A1–C1 theo khung CEFR và biết chính xác mình đang thiếu bao nhiêu câu đúng.',
    metaDescription:
      'Bảng quy đổi điểm TOEIC sang CEFR A1–C1 mới nhất, giải thích vì sao điểm Listening thường cao hơn Reading cùng số câu đúng và cách chọn đúng bộ đề thực chiến.',
    category: 'lo-trinh',
    categoryLabel: 'Lộ trình & Thang điểm',
    levelTag: 'Mọi trình độ',
    readingMinutes: 6,
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    keywords: [
      'bảng quy đổi điểm TOEIC',
      'quy đổi TOEIC sang CEFR',
      'cách tính điểm TOEIC',
      'TOEIC 650 tương đương bậc nào',
      'thang điểm TOEIC Listening Reading',
    ],
    keyTakeaways: [
      'Bài thi TOEIC 2 kỹ năng gồm 200 câu, thang điểm 10–990 (mỗi kỹ năng 5–495, làm tròn bội số của 5).',
      'Làm sai không bị trừ điểm — tuyệt đối không bỏ trống bất kỳ ô tô nào khi hết giờ.',
      'Ở cùng số câu đúng, Listening thường quy đổi nhỉnh hơn Reading khoảng 20–35 điểm.',
      'TOEIC 550–780 tương đương bậc B1 (chuẩn đầu ra đa số trường đại học); 785–940 tương đương bậc B2.',
    ],
    sections: [
      {
        id: 'cau-truc-thang-diem',
        heading: '1. Cách tính thang điểm TOEIC 10–990',
        paragraphs: [
          'Nhiều bạn mới luyện thi thường lấy số câu đúng nhân 5 để ra điểm TOEIC. Cách tính nhẩm này chỉ đúng ở mức ước lượng rất thô, vì kỳ thi TOEIC sử dụng bảng quy đổi theo độ khó thống kê của từng mã đề thay vì cộng điểm tuyến tính.',
          'Mỗi kỹ năng Listening (100 câu · 45 phút) và Reading (100 câu · 75 phút) có thang điểm độc lập từ 5 đến 495. Tổng điểm cuối cùng là tổng hai kỹ năng, tối đa 990 điểm.',
        ],
        bullets: [
          'Listening 100 câu: Part 1 (6 câu), Part 2 (25 câu), Part 3 (39 câu), Part 4 (30 câu).',
          'Reading 100 câu: Part 5 (30 câu), Part 6 (16 câu), Part 7 (54 câu).',
          'Không trừ điểm câu sai: nếu còn 30 giây cuối cho 10 câu Part 7 chưa kịp đọc, hãy tô đều tay thay vì bỏ trống.',
        ],
      },
      {
        id: 'bang-quy-doi-tham-khao',
        heading: '2. Bảng ước lượng số câu đúng sang điểm số',
        paragraphs: [
          'Bảng dưới đây giúp bạn hình dung nhanh cần đúng khoảng bao nhiêu câu mỗi kỹ năng để chạm mục tiêu. Để nhập chính xác số câu làm được và xem phân tích lệch kỹ năng, bạn có thể dùng công cụ Tính điểm TOEIC miễn phí ngay trên WordNest.',
        ],
        table: {
          headers: ['Số câu đúng / 100', 'Điểm Listening (ước lượng)', 'Điểm Reading (ước lượng)', 'Tổng điểm tham khảo'],
          rows: [
            ['40 câu mỗi kỹ năng', '185 – 205', '155 – 175', '340 – 380'],
            ['55 câu mỗi kỹ năng', '265 – 285', '235 – 255', '500 – 540'],
            ['68 câu mỗi kỹ năng', '340 – 360', '310 – 330', '650 – 690'],
            ['78 câu mỗi kỹ năng', '405 – 425', '375 – 395', '780 – 820'],
            ['90 câu mỗi kỹ năng', '470 – 485', '445 – 465', '915 – 950'],
          ],
        },
        callout: {
          title: 'Mẹo kéo tổng điểm nhanh nhất cho người cần gấp bằng',
          body: 'Vì Listening có biên độ quy đổi lợi hơn Reading khoảng 20–35 điểm và dễ tăng nhanh khi nghe quen 4 giọng Mỹ–Anh–Úc–Canada, mục tiêu 650 thường dễ đạt hơn theo tỉ lệ Listening 360 + Reading 290 thay vì chia đều 325/325.',
          tone: 'tip',
        },
      },
      {
        id: 'quy-doi-toeic-sang-cefr',
        heading: '3. Quy đổi điểm TOEIC sang khung CEFR (A1 – C1)',
        paragraphs: [
          'Khi nộp hồ sơ tốt nghiệp đại học, học bổng hoặc ứng tuyển công ty đa quốc gia, nhà tuyển dụng thường đối chiếu điểm TOEIC với khung tham chiếu châu Âu CEFR.',
        ],
        table: {
          headers: ['Bậc CEFR', 'Mức điểm TOEIC 2 kỹ năng', 'Ý nghĩa thực tế', 'Bộ đề gợi ý trên WordNest'],
          rows: [
            ['A1 (Sơ cấp)', '10 – 220', 'Mới làm quen từ vựng cơ bản và câu ngắn.', 'Hành trình 6 Chặng · Nền tảng'],
            ['A2 (Cơ bản)', '225 – 545', 'Hiểu giao tiếp quen thuộc nơi công sở.', 'WordNest TOEIC 450–550'],
            ['B1 (Trung cấp)', '550 – 780', 'Đạt chuẩn đầu ra đại học & tuyển dụng phổ thông.', 'WordNest TOEIC 600–700'],
            ['B2 (Trung cao cấp)', '785 – 940', 'Đọc tài liệu chuyên ngành, họp trực tiếp đối tác.', 'WordNest TOEIC 750–850'],
            ['C1 (Cao cấp)', '945 – 990', 'Sử dụng tiếng Anh linh hoạt ở môi trường chuyên sâu.', 'WordNest TOEIC 850–990'],
          ],
        },
      },
      {
        id: 'cach-doc-diem-tranh-hoc-lech',
        heading: '4. Cách đọc bảng điểm thử để biết mình đang hổng ở đâu',
        paragraphs: [
          'Đừng chỉ nhìn tổng điểm 520 hay 610 rồi đóng đề lại. Hãy kiểm tra chênh lệch giữa Listening và Reading, sau đó soi tỉ lệ đúng theo từng Part:',
        ],
        bullets: [
          'Nếu Listening thấp hơn Reading trên 60 điểm: bạn đang thiếu phản xạ âm thanh và nối âm — cần nghe chép chính tả ngắn 10 phút/ngày.',
          'Nếu Part 5 đúng dưới 65%: bạn đang hổng từ loại (danh–động–tính–trạng) và giới từ/liên từ cơ bản.',
          'Nếu Part 7 bỏ trống trên 15 câu: vấn đề nằm ở chiến thuật chia giờ đọc chứ không hẳn do thiếu từ vựng.',
        ],
      },
    ],
    relatedSlugs: [
      'lo-trinh-tu-hoc-toeic-450-len-650-trong-90-ngay',
      'chien-thuat-doc-hieu-part-7-khong-thieu-gio',
    ],
  },
  {
    slug: 'lo-trinh-tu-hoc-toeic-450-len-650-trong-90-ngay',
    title: 'Lộ trình tự học TOEIC 450 lên 650 trong 90 ngày (15–30 phút/ngày)',
    excerpt:
      'Kế hoạch chia 3 chặng 30 ngày rõ ràng cho sinh viên và người đi làm bận rộn: mỗi ngày chỉ cần 15–30 phút đúng trọng tâm vẫn tăng chắc 200 điểm.',
    metaDescription:
      'Lộ trình tự học TOEIC từ 450 lên 650 trong 90 ngày dành cho người bận rộn, chia rõ 3 giai đoạn ôn từ vựng, ngữ pháp Part 5–6, luyện nghe và làm Đề Thực Chiến.',
    category: 'lo-trinh',
    categoryLabel: 'Lộ trình & Thang điểm',
    levelTag: '450 → 650',
    readingMinutes: 7,
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    keywords: [
      'lộ trình tự học TOEIC 450 lên 650',
      'tự học TOEIC 90 ngày',
      'tự học TOEIC cho sinh viên',
      'kế hoạch ôn thi TOEIC mỗi ngày 30 phút',
    ],
    keyTakeaways: [
      'Để nhảy từ 450 lên 650, bạn cần tăng thêm khoảng 40–45 câu đúng trên tổng 200 câu.',
      'Đừng cày full test 2 tiếng mỗi ngày ngay từ tuần đầu — rất nhanh nản và không sửa được gốc lỗi.',
      'Chia 90 ngày thành 3 chặng: 30 ngày Vá nền & Nghe rõ → 30 ngày Tăng tốc Part 2–5–6 → 30 ngày Thực chiến Full Test.',
      'Duy trì đều 15–30 phút/ngày kết hợp FSRS v5 hiệu quả hơn học dồn 4 tiếng vào cuối tuần.',
    ],
    sections: [
      {
        id: 'tu-duy-tang-200-diem',
        heading: '1. Bản chất của việc tăng từ 450 lên 650 điểm',
        paragraphs: [
          'Ở mức 450, bạn thường đang đúng khoảng 90–95 câu/200 câu. Để đạt mốc 650, mục tiêu thực tế là đẩy số câu đúng lên khoảng 132–138 câu — tức là chỉ cần cải thiện thêm khoảng 40 câu đúng trong 3 tháng.',
          'Tin vui là 40 câu này không nằm ở những câu đánh đố khó nhất của đề, mà nằm gọn trong Part 1, Part 2, ngữ pháp cốt lõi Part 5 và các đoạn đơn dễ đọc của Part 7.',
        ],
      },
      {
        id: 'chang-1-ngay-1-30',
        heading: '2. Chặng 1 (Ngày 1 – 30): Vá nền từ vựng & Nghe rõ câu ngắn',
        paragraphs: [
          'Tháng đầu tiên tuyệt đối không chạy đua số lượng đề. Nhiệm vụ duy nhất là làm sạch những lỗi sai cơ bản khiến bạn mất điểm oan ở mức dưới 500.',
        ],
        bullets: [
          '10 phút mỗi sáng: Ôn 15–20 từ vựng TOEIC cốt lõi bằng thẻ lặp ngắt quãng FSRS v5 (nghe âm thanh kèm ví dụ câu công sở).',
          '10 phút buổi tối: Luyện nghe Part 1 & Part 2 hoặc nghe chép 1 đoạn thoại ngắn 30 giây, tập nhận diện âm cuối và nối âm.',
          '10 phút cuối buổi: Làm 10 câu ngữ pháp trọng tâm trong mục Đi chợ tự lắp đề (từ loại, thì cơ bản, giới từ).',
        ],
        callout: {
          title: 'Kiểm tra cuối Chặng 1',
          body: 'Ngày thứ 30, làm trọn 1 bộ Đề Thực Chiến WordNest 450–550 để đo lại điểm nền. Nếu đạt 520–560 và số câu sai Part 1–2 giảm rõ rệt là bạn đã đi đúng nhịp.',
          tone: 'tip',
        },
      },
      {
        id: 'chang-2-ngay-31-60',
        heading: '3. Chặng 2 (Ngày 31 – 60): Tăng tốc Part 3–4 và Part 5–6',
        paragraphs: [
          'Khi tai đã quen nhịp đọc và mắt đã nhận nhanh cấu trúc câu ngắn, tháng thứ hai tập trung vào cụm câu chiếm tỉ trọng điểm lớn nhất trong đề.',
        ],
        bullets: [
          'Listening: Tập thói quen đọc trước 3 câu hỏi Part 3 & Part 4 trong khoảng nghỉ giữa các đoạn, gạch từ khóa Ai – Ở đâu – Làm gì tiếp theo.',
          'Reading: Ép tốc độ Part 5 còn tối đa 25 giây/câu và Part 6 trong 7 phút để giữ nguyên 55 phút cho Part 7.',
          'Mỗi tuần làm 1 đề lẻ (tuần chẵn Listening 45 phút, tuần lẻ Reading 75 phút) rồi đọc kỹ lời giải tiếng Việt cho 100% câu sai và câu đoán bừa.',
        ],
      },
      {
        id: 'chang-3-ngay-61-90',
        heading: '4. Chặng 3 (Ngày 61 – 90): Thực chiến Full Test & Chốt điểm 650+',
        paragraphs: [
          'Tháng cuối cùng là giai đoạn rèn thể lực ngồi tập trung liên tục 120 phút và xử lý tâm lý phòng thi.',
        ],
        bullets: [
          'Mỗi tuần làm 1–2 bộ Full Test 200 câu từ kho WordNest TOEIC 600–700 đúng giờ quy định, không tạm dừng audio.',
          'Sau khi nộp bài, mở Sổ lỗi xem lại đúng nhóm bẫy hay vấp và hỏi thẳng Gia sư 1-1 Cô My những câu còn lấn cấn để hiểu gốc ngay lập tức.',
          'Tuần cuối trước ngày thi: dừng học từ mới quá khó, chỉ ôn lại Sổ từ FSRS đến hạn và xem lại 50 câu từng làm sai nhiều nhất.',
        ],
      },
    ],
    relatedSlugs: [
      'bang-quy-doi-diem-toeic-va-cefr',
      'cach-dung-fsrs-v5-nho-2000-tu-toeic-khong-quen',
    ],
  },
  {
    slug: '10-bay-part-1-va-part-2-hay-mat-diem-oan',
    title: '10 bẫy Part 1 & Part 2 hay mất điểm oan nhất của người mất gốc',
    excerpt:
      'Chỉ mặt gọi tên 10 kiểu bẫy kinh điển khiến thí sinh nghe ra từ khóa nhưng vẫn khoanh sai trong 31 câu mở đầu phần Listening.',
    metaDescription:
      'Tổng hợp 10 bẫy Listening TOEIC Part 1 và Part 2 hay gặp nhất: bẫy đồng âm, lặp từ, bị động có being, câu trả lời gián tiếp và cách né cực nhanh.',
    category: 'listening',
    categoryLabel: 'Kỹ năng Listening',
    levelTag: 'Mất gốc → 550',
    readingMinutes: 6,
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    keywords: [
      'bẫy TOEIC Part 1',
      'bẫy TOEIC Part 2',
      'mẹo nghe TOEIC cho người mất gốc',
      'Listening TOEIC Part 1 Part 2',
    ],
    keyTakeaways: [
      'Part 1 (6 câu) và Part 2 (25 câu) chiếm 31% phần Listening — đây là mỏ điểm dễ ăn nhất nếu tránh được bẫy.',
      'Trong Part 1, thấy tranh không có người mà nghe "is/are being + V3" thì gần như chắc chắn là bẫy.',
      'Trong Part 2, đáp án lặp y nguyên từ khóa của câu hỏi hoặc cùng âm giống nhau thường là phương án gài bẫy.',
      'Các câu trả lời gián tiếp kiểu "I have not checked yet" hay "Ask Ms. Park" lại rất hay là đáp án đúng.',
    ],
    sections: [
      {
        id: 'bay-part-1-tranh-mo-ta',
        heading: '1. 4 cái bẫy kinh điển trong Part 1 (Mô tả tranh)',
        paragraphs: [
          'Part 1 chỉ có 6 câu nhưng quyết định tâm lý cho cả bài nghe. Nhiều bạn bị mất điểm ngay câu 3–6 vì nghe thấy đúng tên đồ vật trong ảnh là vội khoanh luôn.',
        ],
        bullets: [
          'Bẫy 1 — Chủ ngữ đúng, hành động sai: Tranh chụp người đàn ông đang cầm tài liệu đứng nói chuyện, nhưng băng đọc "He is filing documents into a cabinet". Phải nghe trọn động từ chính.',
          'Bẫy 2 — Bị động tiếp diễn "is/are being + V3" ở tranh không người: Ví dụ tranh bãi đỗ xe trống không có ai, băng đọc "Cars are being parked". Không có người tác động trực tiếp thì loại ngay.',
          'Bẫy 3 — Từ gần âm đánh lừa tai: "copying" vs. "coffee", "walking" vs. "working", "writing" vs. "riding".',
          'Bẫy 4 — Giới từ vị trí sai lệch: Tranh chiếc đèn nằm phía trên bàn nhưng băng đọc "under the table" hoặc "leaning against the wall".',
        ],
        callout: {
          title: 'Quy tắc 3 giây trước khi băng đọc Part 1',
          body: 'Nhìn ảnh thật nhanh và tự gọi tên trong đầu 2 thứ: (1) Có người hay chỉ có vật? (2) Động tác tay/chân chính là gì hoặc đồ vật nằm ở vị trí nào?',
          tone: 'tip',
        },
      },
      {
        id: 'bay-part-2-hoi-dap',
        heading: '2. 6 cái bẫy khiến bạn hụt điểm liên hoàn ở Part 2',
        paragraphs: [
          'Part 2 không in câu hỏi hay đáp án lên giấy, tốc độ ra câu nối tiếp rất nhanh. Nếu lỡ phân vân 1 câu mà không bỏ qua kịp, bạn rất dễ trượt luôn 2 câu tiếp theo.',
        ],
        bullets: [
          'Bẫy 5 — Lặp lại từ khóa y hệt câu hỏi: Câu hỏi có từ "schedule", đáp án A cũng nhắc "schedule" nhưng sai hoàn toàn ngữ cảnh.',
          'Bẫy 6 — Từ đồng âm / cùng gốc từ: Hỏi "Are you going to the store?" — đáp án bẫy dùng "stored in the warehouse".',
          'Bẫy 7 — Đáp Yes/No cho câu hỏi Wh- (Who/Where/When/Why): Câu hỏi Wh- không bao giờ mở đầu bằng "Yes" hay "No" trực tiếp.',
          'Bẫy 8 — Câu hỏi lựa chọn A or B nhưng chọn "Yes/No": Hỏi "Would you like tea or coffee?" — đáp án đúng thường chọn 1 trong 2, chọn "Either is fine" hoặc đề xuất phương án thứ 3.',
          'Bẫy 9 — Nhầm lẫn câu hỏi Đuôi & Phủ định: "Didn’t you send the invoice?" — chỉ cần tập trung vào vế trả lời thật sự "I sent it this morning" hay "Not yet", đừng bị rối bởi từ "Didn’t".',
          'Bẫy 10 — Né mất câu trả lời gián tiếp: Những câu tưởng như lạc đề kiểu "Let me check my calendar", "The manager handles that" hoặc hỏi ngược lại mới chính là đáp án ăn điểm từ câu 18–31.',
        ],
        callout: {
          title: 'Cảnh báo mất nhịp',
          body: 'Nghe 3 chữ đầu tiên của câu hỏi là quan trọng nhất (Who / When / Where / Why / How / Did / Could). Nếu bỏ lỡ câu nào, chọn ngay phương án nghe tự nhiên nhất và dứt khoát chuyển tâm trí sang câu tiếp theo.',
          tone: 'warning',
        },
      },
      {
        id: 'cach-luyen-part-1-2-hieu-qua',
        heading: '3. Cách luyện sạch 26+/31 câu Part 1–2 trong 2 tuần',
        paragraphs: [
          'Khi xem lại bài làm trong Phòng thi WordNest, hãy bật nút loa từng câu Listening để nghe lại đúng đoạn vừa sai 3 lần: lần 1 nghe không nhìn chữ, lần 2 vừa nghe vừa đối chiếu Transcript mốc giờ, lần 3 nhại lại đúng ngữ điệu của người nói.',
          'Chỉ cần duy trì 15 phút nghe phản xạ kiểu này mỗi ngày, tai bạn sẽ tự động bật cơ chế loại trừ bẫy mà không cần dịch từng chữ sang tiếng Việt.',
        ],
      },
    ],
    relatedSlugs: [
      'lo-trinh-tu-hoc-toeic-450-len-650-trong-90-ngay',
      'meo-lam-nhanh-part-5-va-part-6-trong-18-phut',
    ],
  },
  {
    slug: 'meo-lam-nhanh-part-5-va-part-6-trong-18-phut',
    title: 'Mẹo xử lý nhanh Part 5 & Part 6 trong 18 phút không dịch từng chữ',
    excerpt:
      'Quy trình 3 bước nhìn 4 đáp án trước khi đọc câu giúp bạn giải gọn 30 câu Part 5 trong 11 phút và 16 câu Part 6 trong 7 phút.',
    metaDescription:
      'Hướng dẫn cách làm nhanh TOEIC Part 5 và Part 6 chỉ trong 18 phút: phân loại câu ngữ pháp vs từ vựng, mẹo nhìn trước-sau chỗ trống và xử lý câu điền cả câu Part 6.',
    category: 'reading',
    categoryLabel: 'Kỹ năng Reading',
    levelTag: '550 → 750',
    readingMinutes: 6,
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    keywords: [
      'mẹo làm nhanh Part 5 TOEIC',
      'cách làm Part 6 TOEIC',
      'ngữ pháp TOEIC Part 5',
      'phân bổ thời gian Reading TOEIC',
    ],
    keyTakeaways: [
      'Mục tiêu vàng cho Reading: Part 5 tối đa 11 phút + Part 6 tối đa 7 phút = 18 phút, giữ trọn 57 phút cho Part 7.',
      'Luôn nhìn 4 đáp án A–D TRƯỚC khi đọc đề để biết câu đó là ngữ pháp (giải trong 10 giây) hay từ vựng.',
      'Với câu từ loại, chỉ cần soi 2–3 từ đứng ngay trước và sau chỗ trống thay vì dịch cả câu dài 25 chữ.',
      'Với câu điền cả câu ở Part 6, hãy tìm từ nối, đại từ thay thế (it/they/this/such) và mạch thời gian của câu trước & sau.',
    ],
    sections: [
      {
        id: 'nguyen-tac-nhin-dap-an-truoc',
        heading: '1. Nguyên tắc số 1: Nhìn 4 đáp án A–D trước khi đọc đề',
        paragraphs: [
          'Sai lầm lớn nhất khiến nhiều bạn mất 30 phút cho Part 5 là câu nào cũng đọc từ đầu đến cuối rồi dịch tỉ mỉ sang tiếng Việt. Thực tế, khoảng 50–60% câu Part 5 là câu ngữ pháp thuần túy.',
          'Chỉ cần liếc 4 đáp án trong 1 giây, bạn lập tức phân loại được cách xử lý:',
        ],
        table: {
          headers: ['Dấu hiệu 4 đáp án A–D', 'Dạng câu', 'Thời gian tối đa', 'Cách xử lý nhanh'],
          rows: [
            ['Cùng gốc từ, khác đuôi (-tion, -ive, -ly...)', 'Từ loại (Word Form)', '8 – 12 giây', 'Chỉ soi cụm từ trước & sau chỗ trống'],
            ['Cùng động từ, khác chia thì / V-ing / V-ed', 'Thì & Dạng động từ', '12 – 15 giây', 'Tìm chủ ngữ, mốc thời gian, dấu hiệu bị động'],
            ['4 giới từ / liên từ (despite, although, during...)', 'Giới từ & Liên từ', '15 – 20 giây', 'Soi sau chỗ trống là cụm danh từ hay mệnh đề'],
            ['4 từ khác hẳn nghĩa nhau', 'Từ vựng ngữ cảnh', '25 – 35 giây', 'Đọc trọn câu, chú ý cụm đi kèm (collocation)'],
          ],
        },
      },
      {
        id: '5-cong-thuc-nhin-la-chon',
        heading: '2. 5 công thức Part 5 nhìn thấy là chọn trong 10 giây',
        paragraphs: [
          'Ghi nhớ chắc 5 cấu trúc xuất hiện với tần suất cực cao dưới đây sẽ giúp bạn tiết kiệm ít nhất 6–7 phút trong phòng thi:',
        ],
        bullets: [
          'Mạo từ (a/an/the) hoặc Tính từ sở hữu (his/our/their) + [Tính từ] + Danh từ: Nếu sau chỗ trống đã có danh từ chính → chọn Tính từ; nếu sau chỗ trống là giới từ/dấu chấm → chọn Danh từ.',
          'Động từ thường + Trạng từ (-ly) hoặc Trạng từ + Tính từ / Phân từ: Ví dụ "highly recommended", "significantly increased".',
          'Giới từ + Cụm danh từ / V-ing (despite, because of, during) vs. Liên từ + Mệnh đề S+V (although, because, while).',
          'Cấu trúc song song với "and / or / both...and / not only...but also": Hai vế bắt buộc phải cùng dạng từ loại hoặc cùng dạng động từ.',
          'Đại từ phản thân (-self/-selves) thường đứng cuối câu mang nghĩa "tự mình làm" hoặc đi sau "by".',
        ],
        callout: {
          title: 'Ví dụ thực chiến 8 giây',
          body: 'Đề: "The regional director will ___ review the quarterly budget before Friday." — 4 đáp án: (A) personal (B) personally (C) personalize (D) personality. Nhìn thấy "will ___ review" (kẹp giữa trợ động từ và động từ chính) → chọn ngay trạng từ (B) personally mà không cần dịch thêm!',
          tone: 'example',
        },
      },
      {
        id: 'meo-part-6-dien-cau',
        heading: '3. Mẹo xử lý 4 câu "điền cả câu" ở Part 6 không mất thời gian',
        paragraphs: [
          'Part 6 gồm 4 đoạn văn ngắn, mỗi đoạn 4 câu hỏi (3 câu giống Part 5 và 1 câu điền trọn một câu hoàn chỉnh). Với 3 câu ngắn, bạn áp dụng y hệt kỹ thuật Part 5 nhưng nhớ kiểm tra thì của đoạn văn xung quanh.',
          'Riêng với câu điền cả câu, hãy dựa vào 3 sợi dây liên kết thay vì đoán cảm tính:',
        ],
        bullets: [
          'Đại từ chỉ định & thay thế: Nếu câu sau có "These changes", "This fee" hoặc "They", thì câu cần điền phải nhắc đến đối tượng tương ứng.',
          'Từ nối logic: "However" báo hiệu ý đối lập, "Therefore" báo hiệu kết quả, "In addition" bổ sung ý cùng chiều.',
          'Giọng văn & mục đích đoạn: Đoạn email xin lỗi khách hàng thường kết thúc bằng lời đề nghị đền bù hoặc hướng dẫn liên hệ hỗ trợ.',
        ],
      },
    ],
    relatedSlugs: [
      'chien-thuat-doc-hieu-part-7-khong-thieu-gio',
      '10-bay-part-1-va-part-2-hay-mat-diem-oan',
    ],
  },
  {
    slug: 'chien-thuat-doc-hieu-part-7-khong-thieu-gio',
    title: 'Chiến thuật phân bổ thời gian Part 7 để không phải tô lụi 20 câu cuối',
    excerpt:
      'Bản đồ chia từng phút cho 54 câu đọc hiểu Part 7, kỹ thuật đọc câu hỏi trước và cách nối thông tin ở đoạn kép – đoạn ba cực gọn.',
    metaDescription:
      'Chiến thuật làm bài TOEIC Part 7 không thiếu giờ: bảng chia 55–57 phút cho đoạn đơn, đoạn kép và đoạn ba, kỹ thuật tìm từ đồng nghĩa paraphrase và chọn thứ tự làm bài thông minh.',
    category: 'reading',
    categoryLabel: 'Kỹ năng Reading',
    levelTag: '650 → 900+',
    readingMinutes: 7,
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    keywords: [
      'chiến thuật làm Part 7 TOEIC',
      'cách làm Part 7 không thiếu giờ',
      'đọc hiểu TOEIC Part 7',
      'mẹo làm đoạn kép đoạn ba TOEIC',
    ],
    keyTakeaways: [
      'Muốn không tô lụi Part 7, bạn cần giữ tối thiểu 55 phút cho 54 câu (trung bình ~1 phút/câu).',
      'Thứ tự câu hỏi trong Part 7 thường đi theo đúng trình tự từ trên xuống dưới của bài đọc.',
      'Đáp án đúng hiếm khi chép nguyên văn từ trên bài mà dùng cách diễn đạt đồng nghĩa (paraphrase).',
      'Với mục tiêu 600–700, hãy làm chắc đoạn đơn (câu 147–175) và chọn lọc câu dễ ở đoạn kép/ba thay vì sa lầy 5 phút cho 1 câu suy luận khó.',
    ],
    sections: [
      {
        id: 'ban-do-chia-gio-part-7',
        heading: '1. Bản đồ chia 57 phút cho 54 câu Part 7',
        paragraphs: [
          'Nhiều thí sinh đọc rất kỹ 3 đoạn đầu, đến phút thứ 60 mới giật mình thấy còn nguyên 25 câu đoạn kép và đoạn ba. Hãy bám sát mốc đồng hồ kiểm soát sau đây:',
        ],
        table: {
          headers: ['Nhóm câu Part 7', 'Số câu', 'Thời gian chuẩn', 'Mốc đồng hồ còn lại (tính từ 75p)'],
          rows: [
            ['Part 5 + Part 6 (hoàn thành trước)', '46 câu', '18 phút', 'Còn 57 phút'],
            ['Đoạn đơn ngắn (147 – 163)', '17 câu', '15 phút', 'Còn 42 phút'],
            ['Đoạn đơn dài (164 – 175)', '12 câu', '14 phút', 'Còn 28 phút'],
            ['2 bài đoạn kép (176 – 185)', '10 câu', '11 phút', 'Còn 17 phút'],
            ['3 bài đoạn ba (186 – 200)', '15 câu', '17 phút', 'Vừa khít 0 phút'],
          ],
        },
      },
      {
        id: 'quy-trinh-doc-4-buoc',
        heading: '2. Quy trình 4 bước đọc có mục tiêu (không đọc lại 2 lần)',
        paragraphs: [
          'Đọc lướt toàn bài trước rồi mới đọc câu hỏi dễ làm bạn phải đọc lại bài thêm 2–3 lượt. Thay vào đó, hãy áp dụng trình tự chủ động:',
        ],
        bullets: [
          'Bước 1 (5 giây): Nhìn tiêu đề, người gửi – người nhận (From/To/Subject) để nắm ngay bối cảnh: đây là email khiếu nại, thông báo nội bộ, hóa đơn hay tin tuyển dụng.',
          'Bước 2 (10 giây): Đọc trước câu hỏi số 1 và số 2 (chưa cần đọc hết 4 đáp án A–D nếu câu hỏi hỏi thông tin cụ thể).',
          'Bước 3: Đọc đoạn văn từ trên xuống theo đúng mạch câu hỏi, gặp câu trả lời cho câu 1 thì khoanh ngay rồi nối tiếp xuống tìm câu 2.',
          'Bước 4: Riêng các câu hỏi "NOT mentioned" hoặc "True about..." nên để làm cuối cùng của đoạn đó — lúc này bạn đã nắm gần hết nội dung bài nên loại trừ cực nhanh.',
        ],
      },
      {
        id: 'xu-ly-doan-kep-doan-ba',
        heading: '3. Bí quyết nối thông tin ở đoạn kép & đoạn ba (Câu 176 – 200)',
        paragraphs: [
          'Trong mỗi cụm đoạn kép hoặc đoạn ba, luôn có 1–2 câu "liên kết" bắt buộc phải ghép dữ kiện từ văn bản 1 sang văn bản 2 (ví dụ: xem ngày họp ở lịch trình văn bản 1, rồi kiểm tra ai vắng mặt vào ngày đó ở email văn bản 2).',
        ],
        callout: {
          title: 'Dấu hiệu nhận ra câu liên kết trong 2 giây',
          body: 'Khi đọc câu hỏi thấy nhắc tên riêng, mã đơn hàng, mức giá hoặc ngày tháng xuất hiện ở cả hai văn bản, hãy xác định cột mốc ở bảng/biểu mẫu trước rồi đối chiếu sang email giải thích.',
          tone: 'tip',
        },
      },
      {
        id: 'chien-thuat-bo-qua-thong-minh',
        heading: '4. Khi nào nên tạm bỏ qua để bảo vệ tổng điểm?',
        paragraphs: [
          'Một câu suy luận khó ở câu 174 có giá trị điểm hoàn toàn bằng một câu hỏi trực tiếp dễ ở câu 196. Nếu đã tốn quá 90 giây cho một câu mà vẫn phân vân giữa 2 đáp án, hãy chọn phương án có căn cứ rõ hơn, đánh dấu cờ và đi tiếp ngay.',
          'Mỗi tuần luyện 1 bài Reading bấm giờ thật trong kho Đề Thực Chiến WordNest sẽ giúp đồng hồ sinh học của bạn tự căn nhịp cực chuẩn khi bước vào kỳ thi chính thức.',
        ],
      },
    ],
    relatedSlugs: [
      'meo-lam-nhanh-part-5-va-part-6-trong-18-phut',
      'bang-quy-doi-diem-toeic-va-cefr',
    ],
  },
  {
    slug: 'cach-dung-fsrs-v5-nho-2000-tu-toeic-khong-quen',
    title: 'Khoa học ghi nhớ FSRS v5: Học 2.000 từ TOEIC nhớ lâu không bị ngợp',
    excerpt:
      'Vì sao chép tay 50 từ mỗi ngày vẫn quên sạch sau một tuần, và cách thuật toán lặp ngắt quãng FSRS v5 giúp bạn nhớ bền 2.000 từ chỉ với 10 phút mỗi ngày.',
    metaDescription:
      'Tìm hiểu thuật toán ghi nhớ FSRS v5 trên WordNest: cách ôn đúng điểm sắp quên, quy trình 4 bước nhớ 2.000 từ vựng TOEIC theo ngữ cảnh và mẹo không bị tồn thẻ.',
    category: 'tu-vung',
    categoryLabel: 'Từ vựng & Ghi nhớ',
    levelTag: 'Mọi mục tiêu',
    readingMinutes: 6,
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    keywords: [
      'FSRS v5 là gì',
      'học 2000 từ vựng TOEIC',
      'lặp lại ngắt quãng TOEIC',
      'cách nhớ từ vựng tiếng Anh lâu quên',
    ],
    keyTakeaways: [
      'Não người quên khoảng 70% từ mới trong vòng 48 giờ nếu chỉ học vẹt một lần rồi bỏ bẵng.',
      'FSRS v5 tính toán độ khó và độ ổn định trí nhớ riêng cho từng từ, nhắc ôn đúng thời điểm bạn sắp quên.',
      'Mỗi ngày chỉ cần thêm 10–15 từ mới và dọn sạch thẻ đến hạn trong 10 phút — đều đặn 5 tháng là làm chủ trọn 2.000 từ TOEIC.',
      'Nên lưu từ trực tiếp từ bảng Ôn nhanh trước khi thi và những từ vừa gặp sai trong bài đọc để gắn chặt ngữ cảnh.',
    ],
    sections: [
      {
        id: 'vi-sao-hoc-vet-nhanh-quen',
        heading: '1. Vì sao chép tay 50 từ/ngày vẫn quên sạch khi vào phòng thi?',
        paragraphs: [
          'Rất nhiều bạn tải danh sách 600 hoặc 2.000 từ vựng TOEIC rồi ngồi chép kín vở. Cảm giác học rất chăm, nhưng đến tuần sau gặp lại từ đó trong bài nghe Part 3 vẫn không nhận ra.',
          'Nguyên nhân đến từ hai điểm: thứ nhất, bạn học từ rời rạc không kèm âm thanh và ngữ cảnh câu; thứ hai, bạn không ôn lại đúng điểm rơi của đường cong lãng quên.',
        ],
      },
      {
        id: 'fsrs-v5-hoat-dong-ra-sao',
        heading: '2. FSRS v5 khác gì cách học thẻ flashcard truyền thống?',
        paragraphs: [
          'FSRS v5 (Free Spaced Repetition Scheduler thế hệ 5) là mô hình trí nhớ hiện đại dựa trên 3 thông số cho từng thẻ từ vựng: Độ khó (Difficulty), Độ ổn định trí nhớ (Stability) và Xác suất nhớ lại (Retrievability).',
        ],
        bullets: [
          'Từ nào bạn trả lời "Dễ" ngay lập tức: hệ thống tự giãn lịch sang 4 ngày → 12 ngày → 35 ngày để bạn không tốn thời gian ôn lại thứ đã thuộc.',
          'Từ nào bạn bấm "Quên" hoặc "Khó": hệ thống lập tức thu ngắn chu kỳ về vài phút đến 1 ngày, tập trung củng cố đúng lỗ hổng.',
          'Giảm khoảng 25–30% số lượt ôn thừa so với cách lặp cố định truyền thống mà tỉ lệ nhớ vẫn đạt 90%+.',
        ],
      },
      {
        id: 'quy-trinh-10-phut-moi-ngay',
        heading: '3. Quy trình 10 phút/ngày với Sổ từ FSRS v5 trên WordNest',
        paragraphs: [
          'Để không bao giờ bị "ngợp thẻ" khi bận thi cử trên trường hay tăng ca ở công ty, bạn chỉ cần tuân thủ đúng 3 nguyên tắc nhỏ:',
        ],
        bullets: [
          'Luôn dọn thẻ đến hạn (Due) trước khi nạp từ mới: 15–25 thẻ ôn mỗi ngày chỉ mất khoảng 6 phút.',
          'Bấm đúng mức trung thực (Quên / Khó / Tốt / Dễ): đừng bấm "Dễ" cho nhanh nếu bạn mất hơn 5 giây mới nhớ nghĩa.',
          'Học bằng cả tai và mắt: bật phát âm chuẩn, đọc thầm câu ví dụ công sở để khi vào Listening Part 3–4 tai nhận ra từ ngay trong 0,5 giây.',
        ],
        callout: {
          title: 'Mẹo lưu từ 1 chạm ngay khi luyện đề',
          body: 'Trước mỗi bộ Đề Thực Chiến WordNest đều có sẵn bảng Ôn nhanh 12–20 từ khóa trọng tâm và bẫy thường gặp. Bạn chỉ cần bấm 1 chạm để đưa những từ chưa biết thẳng vào Sổ từ FSRS v5 — vừa tăng điểm ngay bài thi đó, vừa nhớ lâu cho ngày thi thật.',
          tone: 'tip',
        },
      },
      {
        id: 'lo-trinh-2000-tu-khong-ap-luc',
        heading: '4. Con số thực tế: 15 từ/ngày = 2.000 từ vững chắc sau 4–5 tháng',
        paragraphs: [
          'Thay vì đặt mục tiêu 100 từ/ngày rồi bỏ cuộc sau 4 hôm, hãy thử giữ nhịp 12–15 từ mới mỗi ngày trong 30 ngày liên tiếp. Sau 1 tháng bạn đã có 400 từ sống dùng được ngay trong bài đọc; sau 3 tháng là hơn 1.200 từ đủ phủ kín khung điểm 650–750 TOEIC.',
          'Bạn có thể trải nghiệm ngay Sổ từ vựng FSRS v5 hoàn toàn miễn phí trên WordNest và mở rộng trọn bộ 2.000+ từ cùng 14 Bộ Đề Thực Chiến khi cần tăng tốc.',
        ],
      },
    ],
    relatedSlugs: [
      'lo-trinh-tu-hoc-toeic-450-len-650-trong-90-ngay',
      'meo-lam-nhanh-part-5-va-part-6-trong-18-phut',
    ],
  },
];

export function getKnowledgeArticleBySlug(slug: string): KnowledgeArticle | undefined {
  return KNOWLEDGE_ARTICLES.find((article) => article.slug === slug);
}

export function getRelatedKnowledgeArticles(article: KnowledgeArticle): KnowledgeArticle[] {
  const bySlug = new Map(KNOWLEDGE_ARTICLES.map((item) => [item.slug, item]));
  const picked = article.relatedSlugs
    .map((slug) => bySlug.get(slug))
    .filter((item): item is KnowledgeArticle => Boolean(item));
  if (picked.length >= 2) return picked;
  const fallback = KNOWLEDGE_ARTICLES.filter(
    (item) => item.slug !== article.slug && !picked.some((p) => p.slug === item.slug),
  );
  return [...picked, ...fallback].slice(0, 2);
}
