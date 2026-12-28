import type { StarterPackWord } from './starter-packs.ts';
import { VOCAB_STARTER_PACKS } from './starter-packs.ts';

export type VocabDeckShelf = 'daily' | 'toeic' | 'phrasal' | 'ielts';

export interface VocabDeckCatalogItem {
  id: string;
  shelf: VocabDeckShelf;
  title: string;
  subtitle: string;
  badge: string;
  folderName: string;
  category: string;
  wordCount: number;
  previewWords: string[];
  /** Lazy-loaded JSON file under /vocab-decks/<id>.json; omitted for inline starter packs */
  jsonUrl?: string;
}

export const VOCAB_DECK_SHELVES: ReadonlyArray<{
  id: 'all' | VocabDeckShelf;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'Tất cả bộ từ', shortLabel: 'Tất cả' },
  { id: 'daily', label: 'Mất gốc & Giao tiếp', shortLabel: 'Giao tiếp' },
  { id: 'toeic', label: 'TOEIC Cốt lõi', shortLabel: 'TOEIC' },
  { id: 'phrasal', label: 'Cụm Động Từ', shortLabel: 'Cụm từ' },
  { id: 'ielts', label: 'IELTS Academic', shortLabel: 'IELTS' },
] as const;

export const CURATED_DAILY_DECKS: readonly VocabDeckCatalogItem[] = [
  {
    id: 'daily-01-essentials',
    shelf: 'daily',
    title: 'Đời Sống & Sinh Hoạt Hằng Ngày',
    subtitle: '50 từ nền tảng nhất về lịch trình, thói quen, học tập và hành động quen thuộc mỗi ngày.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Đời sống hằng ngày',
    category: 'Giao tiếp',
    wordCount: 50,
    previewWords: ['routine', 'habit', 'prepare', 'improve', 'solution'],
    jsonUrl: '/vocab-decks/daily-01-essentials.json',
  },
  {
    id: 'daily-02-food-dining',
    shelf: 'daily',
    title: 'Ăn Uống, Quán Xá & Nấu Ăn',
    subtitle: '50 từ gọi món, hương vị, nấu nướng, đặt bàn và đi chợ cực kỳ thực tế.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Ăn uống & Nấu ăn',
    category: 'Ăn uống',
    wordCount: 50,
    previewWords: ['delicious', 'ingredient', 'reservation', 'takeaway', 'portion'],
    jsonUrl: '/vocab-decks/daily-02-food-dining.json',
  },
  {
    id: 'daily-03-travel-transport',
    shelf: 'daily',
    title: 'Du Lịch, Giao Thông & Hỏi Đường',
    subtitle: '50 từ đặt vé, sân bay, khách sạn, hỏi đường và di chuyển hằng ngày.',
    badge: 'A1 – B1',
    folderName: 'Giao tiếp · Du lịch & Di chuyển',
    category: 'Du lịch',
    wordCount: 50,
    previewWords: ['destination', 'boarding pass', 'commute', 'intersection', 'check in'],
    jsonUrl: '/vocab-decks/daily-03-travel-transport.json',
  },
  {
    id: 'daily-04-family-friends',
    shelf: 'daily',
    title: 'Gia Đình, Bạn Bè & Mối Quan Hệ',
    subtitle: '50 từ giao tiếp xã hội, họ hàng, bạn bè, đồng nghiệp và cách bày tỏ sự quan tâm.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Gia đình & Bạn bè',
    category: 'Quan hệ',
    wordCount: 50,
    previewWords: ['sibling', 'colleague', 'encourage', 'apologize', 'gathering'],
    jsonUrl: '/vocab-decks/daily-04-family-friends.json',
  },
  {
    id: 'daily-05-emotions-personality',
    shelf: 'daily',
    title: 'Cảm Xúc & Tính Cách Con Người',
    subtitle: '50 từ miêu tả tâm trạng, tính cách và thái độ tự nhiên trong giao tiếp lẫn IELTS Speaking.',
    badge: 'A2 – B1',
    folderName: 'Giao tiếp · Cảm xúc & Tính cách',
    category: 'Cảm xúc',
    wordCount: 50,
    previewWords: ['confident', 'relieved', 'frustrated', 'optimistic', 'humble'],
    jsonUrl: '/vocab-decks/daily-05-emotions-personality.json',
  },
  {
    id: 'daily-06-shopping-money',
    shelf: 'daily',
    title: 'Mua Sắm, Giá Cả & Tiền Bạc',
    subtitle: '50 từ mua hàng, giảm giá, chuyển khoản, ngân sách và quản lý chi tiêu cá nhân.',
    badge: 'A1 – B1',
    folderName: 'Giao tiếp · Mua sắm & Tiền bạc',
    category: 'Mua sắm',
    wordCount: 50,
    previewWords: ['discount', 'receipt', 'refund', 'budget', 'afford'],
    jsonUrl: '/vocab-decks/daily-06-shopping-money.json',
  },
  {
    id: 'daily-07-health-body',
    shelf: 'daily',
    title: 'Sức Khỏe, Cơ Thể & Khám Bệnh',
    subtitle: '50 từ tập thể dục, triệu chứng thường gặp, khám bệnh, thuốc men và lối sống lành mạnh.',
    badge: 'A1 – B1',
    folderName: 'Giao tiếp · Sức khỏe & Đời sống',
    category: 'Sức khỏe',
    wordCount: 50,
    previewWords: ['workout', 'symptom', 'prescription', 'recover', 'posture'],
    jsonUrl: '/vocab-decks/daily-07-health-body.json',
  },
  {
    id: 'daily-08-work-study',
    shelf: 'daily',
    title: 'Học Tập, Trường Lớp & Công Việc Cơ Bản',
    subtitle: '50 từ cốt lõi cho sinh viên đại học: bài tập, thuyết trình, thực tập, phỏng vấn & văn phòng.',
    badge: 'A2 – B1',
    folderName: 'Giao tiếp · Học tập & Công việc',
    category: 'Học tập',
    wordCount: 50,
    previewWords: ['assignment', 'scholarship', 'internship', 'presentation', 'feedback'],
    jsonUrl: '/vocab-decks/daily-08-work-study.json',
  },
  {
    id: 'daily-09-home-housing',
    shelf: 'daily',
    title: 'Nhà Cửa, Phòng Trọ & Đồ Gia Dụng',
    subtitle: '50 từ thuê trọ, hợp đồng cọc, nội thất, thiết bị gia đình và việc nhà hằng ngày.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Nhà cửa & Phòng trọ',
    category: 'Nhà cửa',
    wordCount: 50,
    previewWords: ['apartment', 'landlord', 'deposit', 'utility', 'spacious'],
    jsonUrl: '/vocab-decks/daily-09-home-housing.json',
  },
  {
    id: 'daily-10-tech-internet',
    shelf: 'daily',
    title: 'Điện Thoại, Máy Tính & Mạng Xã Hội',
    subtitle: '50 từ công nghệ hằng ngày: thiết bị, đồng bộ, bảo mật, email, video và ứng dụng học.',
    badge: 'A2 – B1',
    folderName: 'Giao tiếp · Công nghệ & Internet',
    category: 'Công nghệ',
    wordCount: 50,
    previewWords: ['device', 'verify', 'attachment', 'backup', 'efficient'],
    jsonUrl: '/vocab-decks/daily-10-tech-internet.json',
  },
  {
    id: 'daily-11-time-weather-nature',
    shelf: 'daily',
    title: 'Thời Gian, Thời Tiết & Thiên Nhiên',
    subtitle: '50 từ dự báo thời tiết, môi trường, phong cảnh và trạng từ tần suất cực hay ra thi.',
    badge: 'A1 – A2',
    folderName: 'Giao tiếp · Thời gian & Thiên nhiên',
    category: 'Thiên nhiên',
    wordCount: 50,
    previewWords: ['forecast', 'humid', 'punctual', 'frequently', 'gradually'],
    jsonUrl: '/vocab-decks/daily-11-time-weather-nature.json',
  },
  {
    id: 'daily-12-natural-speaking',
    shelf: 'daily',
    title: 'Cụm Giao Tiếp Tự Nhiên Đời Thực',
    subtitle: '50 cụm nói cửa miệng người bản xứ dùng mỗi ngày để phản xạ tự nhiên, không dịch từng chữ.',
    badge: 'A2 – B1',
    folderName: 'Giao tiếp · Cụm nói tự nhiên',
    category: 'Giao tiếp',
    wordCount: 50,
    previewWords: ['by the way', 'no worries', 'to be honest', 'in advance', 'step by step'],
    jsonUrl: '/vocab-decks/daily-12-natural-speaking.json',
  },
] as const;

export const CURATED_TOEIC_DECKS: readonly VocabDeckCatalogItem[] = [
  {
    id: 'toeic-01-level-450',
    shelf: 'toeic',
    title: 'TOEIC Nền Tảng (450 – 550)',
    subtitle: '50 từ cốt lõi xuất hiện liên tục trong Part 1, 2 và câu dễ Part 5 để giữ chắc mốc 500+.',
    badge: 'TOEIC 450+',
    folderName: 'TOEIC · Nền tảng 450–550',
    category: 'TOEIC',
    wordCount: 50,
    previewWords: ['memo', 'supervisor', 'confirm', 'quarterly', 'maintenance'],
    jsonUrl: '/vocab-decks/toeic-01-level-450.json',
  },
  {
    id: 'toeic-02-level-600',
    shelf: 'toeic',
    title: 'TOEIC Trung Cấp (600 – 700)',
    subtitle: '50 từ tăng tốc giúp xử lý gọn email, thông báo nội bộ và câu ngữ pháp bẫy Part 5–6.',
    badge: 'TOEIC 600+',
    folderName: 'TOEIC · Trung cấp 600–700',
    category: 'TOEIC',
    wordCount: 50,
    previewWords: ['accommodate', 'authorize', 'consecutive', 'ensure', 'inquire'],
    jsonUrl: '/vocab-decks/toeic-02-level-600.json',
  },
  {
    id: 'toeic-03-level-750',
    shelf: 'toeic',
    title: 'TOEIC Cao Cấp (750 – 850)',
    subtitle: '50 từ phân loại thí sinh ở Part 3–4 và bài đọc kép Part 7: sắc thái nghĩa & paraphrase.',
    badge: 'TOEIC 750+',
    folderName: 'TOEIC · Cao cấp 750–850',
    category: 'TOEIC',
    wordCount: 50,
    previewWords: ['abundant', 'allocate', 'candid', 'deplete', 'inadvertently'],
    jsonUrl: '/vocab-decks/toeic-03-level-750.json',
  },
  {
    id: 'toeic-04-level-900',
    shelf: 'toeic',
    title: 'TOEIC Chinh Phục 900+ (850 – 990)',
    subtitle: '50 từ học thuật & kinh doanh nâng cao để bứt phá 900+ và đọc hiểu trơn tru bài đọc ba.',
    badge: 'TOEIC 900+',
    folderName: 'TOEIC · Chinh phục 900+',
    category: 'TOEIC',
    wordCount: 50,
    previewWords: ['acquiesce', 'anomalous', 'caveat', 'deference', 'inexorable'],
    jsonUrl: '/vocab-decks/toeic-04-level-900.json',
  },
  {
    id: 'toeic-05-office-admin',
    shelf: 'toeic',
    title: 'Văn Phòng & Hành Chính Nội Bộ',
    subtitle: '50 từ thiết bị văn phòng, lịch họp, quy trình xử lý hồ sơ và điều phối hành chính.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Văn phòng & Hành chính',
    category: 'Văn phòng',
    wordCount: 50,
    previewWords: ['agenda', 'stapler', 'extension', 'prioritize', 'backlog'],
    jsonUrl: '/vocab-decks/toeic-05-office-admin.json',
  },
  {
    id: 'toeic-06-hr-recruiting',
    shelf: 'toeic',
    title: 'Nhân Sự, Tuyển Dụng & Đào Tạo',
    subtitle: '50 từ tuyển dụng, phỏng vấn, thử việc, phúc lợi, đánh giá năng lực và phát triển nhân sự.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Nhân sự & Tuyển dụng',
    category: 'Nhân sự',
    wordCount: 50,
    previewWords: ['applicant', 'opening', 'probation', 'layoff', 'mentorship'],
    jsonUrl: '/vocab-decks/toeic-06-hr-recruiting.json',
  },
  {
    id: 'toeic-07-contracts-legal',
    shelf: 'toeic',
    title: 'Hợp Đồng, Đàm Phán & Pháp Lý',
    subtitle: '50 từ điều khoản hợp đồng, gia hạn, bảo mật, tuân thủ quy định và giải quyết tranh chấp.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Hợp đồng & Pháp lý',
    category: 'Hợp đồng',
    wordCount: 50,
    previewWords: ['contract', 'obligation', 'renew', 'settlement', 'comply'],
    jsonUrl: '/vocab-decks/toeic-07-contracts-legal.json',
  },
  {
    id: 'toeic-08-finance-banking',
    shelf: 'toeic',
    title: 'Tài Chính, Kế Toán & Ngân Hàng',
    subtitle: '50 từ doanh thu, dòng tiền, hóa đơn, kiểm toán, đầu tư và thanh toán doanh nghiệp.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Tài chính & Kế toán',
    category: 'Tài chính',
    wordCount: 50,
    previewWords: ['revenue', 'cash flow', 'installment', 'break even', 'fundraising'],
    jsonUrl: '/vocab-decks/toeic-08-finance-banking.json',
  },
  {
    id: 'toeic-09-logistics-shipping',
    shelf: 'toeic',
    title: 'Kho Vận, Giao Hàng & Chuỗi Cung Ứng',
    subtitle: '50 từ vận đơn, tồn kho, hải quan, đóng gói và xử lý sự cố giao nhận trong Part 3–7.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Kho vận & Giao hàng',
    category: 'Kho vận',
    wordCount: 50,
    previewWords: ['shipment', 'inventory', 'fragile', 'shortage', 'refrigerated'],
    jsonUrl: '/vocab-decks/toeic-09-logistics-shipping.json',
  },
  {
    id: 'toeic-10-hospitality-dining',
    shelf: 'toeic',
    title: 'Khách Sạn, Nhà Hàng & Tổ Chức Sự Kiện',
    subtitle: '50 từ đặt tiệc, hội nghị, ẩm thực, buồng phòng và phục vụ khách tại sự kiện.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Khách sạn & Sự kiện',
    category: 'Sự kiện',
    wordCount: 50,
    previewWords: ['banquet', 'buffet', 'occupancy', 'utensil', 'podium'],
    jsonUrl: '/vocab-decks/toeic-10-hospitality-dining.json',
  },
  {
    id: 'toeic-11-manufacturing-tech',
    shelf: 'toeic',
    title: 'Sản Xuất, Kỹ Thuật & Công Nghệ',
    subtitle: '50 từ dây chuyền sản xuất, bản vẽ, kiểm định chất lượng, bảo trì và hệ thống CNTT.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Sản xuất & Kỹ thuật',
    category: 'Kỹ thuật',
    wordCount: 50,
    previewWords: ['blueprint', 'malfunction', 'architect', 'latency', 'quality assurance'],
    jsonUrl: '/vocab-decks/toeic-11-manufacturing-tech.json',
  },
  {
    id: 'toeic-12-marketing-sales',
    shelf: 'toeic',
    title: 'Marketing, Bán Hàng & Thương Hiệu',
    subtitle: '50 từ chiến dịch quảng bá, định vị thương hiệu, doanh số, giữ chân khách và khảo sát.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Marketing & Bán hàng',
    category: 'Marketing',
    wordCount: 50,
    previewWords: ['campaign', 'retention', 'positioning', 'quota', 'showcase'],
    jsonUrl: '/vocab-decks/toeic-12-marketing-sales.json',
  },
  {
    id: 'toeic-13-customer-service',
    shelf: 'toeic',
    title: 'Chăm Sóc Khách Hàng & Bảo Hành',
    subtitle: '50 từ tiếp nhận phản hồi, khiếu nại, bảo hành, hoàn tiền và nâng cao trải nghiệm khách.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Chăm sóc khách hàng',
    category: 'Dịch vụ',
    wordCount: 50,
    previewWords: ['inquiry', 'escalate', 'reassure', 'rating', 'reset password'],
    jsonUrl: '/vocab-decks/toeic-13-customer-service.json',
  },
  {
    id: 'toeic-14-meetings-travel',
    shelf: 'toeic',
    title: 'Hội Nghị, Công Tác & Di Chuyển',
    subtitle: '50 từ lịch trình công tác, vé máy bay, hội thảo, thuyết trình và kết nối đối tác.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Hội nghị & Công tác',
    category: 'Công tác',
    wordCount: 50,
    previewWords: ['conference', 'attendee', 'convene', 'aisle seat', 'networking'],
    jsonUrl: '/vocab-decks/toeic-14-meetings-travel.json',
  },
] as const;

export const CURATED_TOEIC_EXPANSION_DECKS: readonly VocabDeckCatalogItem[] = [
  {
    id: 'toeic-15-project-management',
    shelf: 'toeic',
    title: 'Quản Lý Dự Án & Tiến Độ',
    subtitle: '50 từ cốt lõi về phạm vi dự án, lộ trình, bàn giao, đường găng và kiểm soát tiến độ công việc.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Quản lý dự án',
    category: 'Dự án',
    wordCount: 50,
    previewWords: ['deliverable', 'timeline', 'roadmap', 'scope creep', 'on track'],
    jsonUrl: '/vocab-decks/toeic-15-project-management.json',
  },
  {
    id: 'toeic-16-it-cybersecurity',
    shelf: 'toeic',
    title: 'Công Nghệ Thông Tin & Bảo Mật',
    subtitle: '50 từ thực chiến về phần mềm, mạng nội bộ, phân quyền truy cập, sự cố kỹ thuật và an toàn dữ liệu.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · CNTT & Bảo mật',
    category: 'CNTT',
    wordCount: 50,
    previewWords: ['firewall', 'authentication', 'portal', 'data breach', 'helpdesk'],
    jsonUrl: '/vocab-decks/toeic-16-it-cybersecurity.json',
  },
  {
    id: 'toeic-17-real-estate-facilities',
    shelf: 'toeic',
    title: 'Bất Động Sản & Cơ Sở Vật Chất',
    subtitle: '50 từ về mặt bằng thương mại, thuê văn phòng, cải tạo tòa nhà, an toàn cháy nổ và vận hành cơ sở.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Bất động sản & Cơ sở',
    category: 'Cơ sở vật chất',
    wordCount: 50,
    previewWords: ['premises', 'floor plan', 'sublease', 'refurbish', 'keycard'],
    jsonUrl: '/vocab-decks/toeic-17-real-estate-facilities.json',
  },
  {
    id: 'toeic-18-procurement-supply',
    shelf: 'toeic',
    title: 'Thu Mua & Chuỗi Cung Ứng',
    subtitle: '50 từ về đơn đặt hàng, đấu thầu báo giá, xuất nhập khẩu, tồn kho và giao nhận chuỗi cung ứng.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Thu mua & Cung ứng',
    category: 'Thu mua',
    wordCount: 50,
    previewWords: ['purchase order', 'quotation', 'replenish', 'bill of lading', 'fulfillment'],
    jsonUrl: '/vocab-decks/toeic-18-procurement-supply.json',
  },
  {
    id: 'toeic-19-compliance-audit',
    shelf: 'toeic',
    title: 'Kiểm Toán, Quy Chuẩn & Pháp Chế',
    subtitle: '50 từ chuyên sâu về kiểm toán, quy tắc ứng xử, thẩm định pháp lý, xử phạt và quản trị rủi ro.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Kiểm toán & Pháp chế',
    category: 'Pháp chế',
    wordCount: 50,
    previewWords: ['auditor', 'code of conduct', 'due diligence', 'audit trail', 'rectify'],
    jsonUrl: '/vocab-decks/toeic-19-compliance-audit.json',
  },
  {
    id: 'toeic-20-executive-strategy',
    shelf: 'toeic',
    title: 'Chiến Lược & Điều Hành Doanh Nghiệp',
    subtitle: '50 từ cấp quản lý về sáp nhập, công ty con, cổ đông, tái cơ cấu và dự báo tăng trưởng doanh nghiệp.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Chiến lược & Điều hành',
    category: 'Điều hành',
    wordCount: 50,
    previewWords: ['strategy', 'merger', 'subsidiary', 'shareholder', 'spearhead'],
    jsonUrl: '/vocab-decks/toeic-20-executive-strategy.json',
  },
  {
    id: 'toeic-21-workplace-communication',
    shelf: 'toeic',
    title: 'Email, Báo Cáo & Giao Tiếp Công Sở',
    subtitle: '50 từ & mẫu câu chuẩn trong email công việc, thông báo nội bộ, báo cáo điều hành và giao tiếp lịch thiệp.',
    badge: 'Chủ đề TOEIC',
    folderName: 'TOEIC · Email & Giao tiếp công sở',
    category: 'Giao tiếp công sở',
    wordCount: 50,
    previewWords: ['subject line', 'recipient', 'executive summary', 'concise', 'etiquette'],
    jsonUrl: '/vocab-decks/toeic-21-workplace-communication.json',
  },
] as const;

export const CURATED_PHRASAL_DECKS: readonly VocabDeckCatalogItem[] = [
  {
    id: 'phrasal-01-workplace',
    shelf: 'phrasal',
    title: 'Cụm Động Từ Công Sở Hay Gặp Nhất',
    subtitle: '50 cụm động từ cốt lõi trong email, giao việc, họp hành và báo cáo tiến độ hằng ngày.',
    badge: 'B1 – B2',
    folderName: 'Cụm từ · Công sở hay gặp',
    category: 'Cụm động từ',
    wordCount: 50,
    previewWords: ['carry out', 'fill in for', 'catch up on', 'sign off on', 'pitch in'],
    jsonUrl: '/vocab-decks/phrasal-01-workplace.json',
  },
  {
    id: 'phrasal-02-communication',
    shelf: 'phrasal',
    title: 'Cụm Động Từ Giao Tiếp & Thảo Luận',
    subtitle: '50 cụm dùng khi nêu ý kiến, giải thích, trao đổi qua điện thoại và đàm phán tự nhiên.',
    badge: 'B1 – B2',
    folderName: 'Cụm từ · Giao tiếp & Thảo luận',
    category: 'Cụm động từ',
    wordCount: 50,
    previewWords: ['bring up', 'touch on', 'hear back from', 'open up', 'ask around'],
    jsonUrl: '/vocab-decks/phrasal-02-communication.json',
  },
  {
    id: 'phrasal-03-action-change',
    shelf: 'phrasal',
    title: 'Cụm Động Từ Hành Động & Xử Lý Sự Cố',
    subtitle: '50 cụm miêu tả thay đổi kế hoạch, khắc phục trục trặc, trì hoãn và chuyển đổi hệ thống.',
    badge: 'B1 – B2',
    folderName: 'Cụm từ · Hành động & Sự cố',
    category: 'Cụm động từ',
    wordCount: 50,
    previewWords: ['break down', 'switch over to', 'get over', 'hold up', 'save up'],
    jsonUrl: '/vocab-decks/phrasal-03-action-change.json',
  },
  {
    id: 'phrasal-04-toeic-collocations',
    shelf: 'phrasal',
    title: 'Cụm Động-Danh Từ Kinh Điển TOEIC',
    subtitle: '50 collocation "nhìn là chọn ngay" ở Part 5–6 để không bị bẫy dịch từng từ sang tiếng Việt.',
    badge: 'TOEIC Part 5–6',
    folderName: 'Cụm từ · Collocation TOEIC',
    category: 'Collocation',
    wordCount: 50,
    previewWords: ['meet a deadline', 'submit an application', 'give a presentation', 'grant permission', 'undergo renovation'],
    jsonUrl: '/vocab-decks/phrasal-04-toeic-collocations.json',
  },
  {
    id: 'phrasal-05-business-collocations',
    shelf: 'phrasal',
    title: 'Cụm Từ Kinh Doanh & Thương Mại Chuẩn Bản Xứ',
    subtitle: '50 cụm tính từ – danh từ chuyên nghiệp cho bài đọc Part 7, viết email và IELTS Writing.',
    badge: 'Business B2+',
    folderName: 'Cụm từ · Kinh doanh chuẩn bản xứ',
    category: 'Collocation',
    wordCount: 50,
    previewWords: ['competitive edge', 'high demand', 'market research', 'track record', 'service agreement'],
    jsonUrl: '/vocab-decks/phrasal-05-business-collocations.json',
  },
  {
    id: 'phrasal-06-preposition-traps',
    shelf: 'phrasal',
    title: 'Cụm Giới Từ & Từ Nối Bẫy Ngữ Pháp',
    subtitle: '50 cụm giới từ, liên từ và tính từ đi kèm giới từ dễ mất điểm nhất trong bài thi trắc nghiệm.',
    badge: 'Bẫy Part 5',
    folderName: 'Cụm từ · Giới từ & Từ nối bẫy',
    category: 'Ngữ pháp cụm',
    wordCount: 50,
    previewWords: ['according to', 'despite the fact that', 'instead of', 'eligible for', 'specialize in'],
    jsonUrl: '/vocab-decks/phrasal-06-preposition-traps.json',
  },
] as const;

export const CURATED_IELTS_DECKS: readonly VocabDeckCatalogItem[] = [
  {
    id: 'ielts-01-education',
    shelf: 'ielts',
    title: 'IELTS Giáo Dục, Đại Học & Nghiên Cứu',
    subtitle: '50 từ học thuật Band 6.5–8.5 về sư phạm, chương trình học, đại học và phương pháp nghiên cứu.',
    badge: 'Band 6.5 – 8.5',
    folderName: 'IELTS · Giáo dục & Nghiên cứu',
    category: 'IELTS',
    wordCount: 50,
    previewWords: ['pedagogy', 'vocational', 'cognitive', 'rote learning', 'lifelong learning'],
    jsonUrl: '/vocab-decks/ielts-01-education.json',
  },
  {
    id: 'ielts-02-environment',
    shelf: 'ielts',
    title: 'IELTS Môi Trường, Khí Hậu & Năng Lượng',
    subtitle: '50 từ ăn điểm cho bài đọc & Task 2 về đa dạng sinh học, phát thải, năng lượng tái tạo và bảo tồn.',
    badge: 'Band 6.5 – 8.5',
    folderName: 'IELTS · Môi trường & Khí hậu',
    category: 'IELTS',
    wordCount: 50,
    previewWords: ['biodiversity', 'carbon footprint', 'contaminate', 'ecological', 'circular economy'],
    jsonUrl: '/vocab-decks/ielts-02-environment.json',
  },
  {
    id: 'ielts-03-urbanization',
    shelf: 'ielts',
    title: 'IELTS Đô Thị Hóa, Nhà Ở & Quy Hoạch',
    subtitle: '50 từ học thuật về hạ tầng giao thông, khu đô thị, nhà ở, mật độ dân số và không gian công cộng.',
    badge: 'Band 6.5 – 8.5',
    folderName: 'IELTS · Đô thị hóa & Quy hoạch',
    category: 'IELTS',
    wordCount: 50,
    previewWords: ['urbanization', 'infrastructure', 'municipal', 'heritage', 'congregate'],
    jsonUrl: '/vocab-decks/ielts-03-urbanization.json',
  },
  {
    id: 'ielts-04-technology-ai',
    shelf: 'ielts',
    title: 'IELTS Công Nghệ, AI & Khoa Học Hiện Đại',
    subtitle: '50 từ nâng Band về trí tuệ nhân tạo, an ninh mạng, công nghệ sinh học và đạo đức công nghệ.',
    badge: 'Band 6.5 – 8.5',
    folderName: 'IELTS · Công nghệ & AI',
    category: 'IELTS',
    wordCount: 50,
    previewWords: ['neural network', 'cybersecurity', 'genetic engineering', 'cyberattack', 'burgeon'],
    jsonUrl: '/vocab-decks/ielts-04-technology-ai.json',
  },
  {
    id: 'ielts-05-health-lifestyle',
    shelf: 'ielts',
    title: 'IELTS Y Tế, Tâm Lý & Đời Sống Cộng Đồng',
    subtitle: '50 từ sắc nét về y tế dự phòng, lối sống ít vận động, dinh dưỡng, tuổi thọ và sức khỏe tinh thần.',
    badge: 'Band 6.5 – 8.5',
    folderName: 'IELTS · Y tế & Đời sống',
    category: 'IELTS',
    wordCount: 50,
    previewWords: ['sedentary', 'chronic', 'nutritional', 'diagnostic', 'detrimental'],
    jsonUrl: '/vocab-decks/ielts-05-health-lifestyle.json',
  },
  {
    id: 'ielts-06-economy-society',
    shelf: 'ielts',
    title: 'IELTS Kinh Tế, Chính Sách & Xã Hội Học',
    subtitle: '50 từ cốt lõi cho bài luận Task 2 về bất bình đẳng, phúc lợi, toàn cầu hóa, dân số già và chính sách.',
    badge: 'Band 6.5 – 8.5',
    folderName: 'IELTS · Kinh tế & Xã hội',
    category: 'IELTS',
    wordCount: 50,
    previewWords: ['inequality', 'globalization', 'accountability', 'social mobility', 'monopoly'],
    jsonUrl: '/vocab-decks/ielts-06-economy-society.json',
  },
  {
    id: 'ielts-07-culture-media',
    shelf: 'ielts',
    title: 'IELTS Văn Hóa, Nghệ Thuật & Truyền Thông',
    subtitle: '50 từ học thuật về bản sắc văn hóa, di sản, truyền thông đại chúng, phản biện tin tức và nghệ thuật.',
    badge: 'Band 6.5 – 8.5',
    folderName: 'IELTS · Văn hóa & Truyền thông',
    category: 'IELTS',
    wordCount: 50,
    previewWords: ['cultural heritage', 'artifact', 'mainstream', 'nostalgia', 'discourse'],
    jsonUrl: '/vocab-decks/ielts-07-culture-media.json',
  },
  {
    id: 'ielts-08-academic-linking',
    shelf: 'ielts',
    title: 'Từ Nối & Cụm Lập Luận Writing / Speaking',
    subtitle: '50 từ nối, động từ mô tả biểu đồ Task 1 và cụm lập luận phản biện giúp nâng mạch lạc Band 7.5+.',
    badge: 'Writing / Speaking',
    folderName: 'IELTS · Từ nối & Lập luận Band 7.5+',
    category: 'Học thuật',
    wordCount: 50,
    previewWords: ['furthermore', 'albeit', 'with respect to', 'substantially', 'a compelling case'],
    jsonUrl: '/vocab-decks/ielts-08-academic-linking.json',
  },
] as const;

const LEGACY_STARTER_CATALOG_ITEMS: VocabDeckCatalogItem[] = VOCAB_STARTER_PACKS.map((pack) => {
  const shelf: VocabDeckShelf =
    pack.id === 'pack-toeic-office'
      ? 'toeic'
      : pack.id === 'pack-phrasal-verbs'
        ? 'phrasal'
        : pack.id === 'pack-ielts-b2-c1'
          ? 'ielts'
          : 'daily';
  return {
    id: pack.id,
    shelf,
    title: pack.title,
    subtitle: pack.subtitle,
    badge: pack.badge,
    folderName: pack.folderName,
    category: pack.category,
    wordCount: pack.words.length,
    previewWords: pack.words.slice(0, 5).map((w) => w.word),
  };
});

export const ALL_VOCAB_DECKS: readonly VocabDeckCatalogItem[] = [
  ...CURATED_DAILY_DECKS,
  ...CURATED_TOEIC_DECKS,
  ...CURATED_TOEIC_EXPANSION_DECKS,
  ...CURATED_PHRASAL_DECKS,
  ...CURATED_IELTS_DECKS,
  ...LEGACY_STARTER_CATALOG_ITEMS,
];

export function getVocabDeckById(deckId: string): VocabDeckCatalogItem | undefined {
  return ALL_VOCAB_DECKS.find((deck) => deck.id === deckId);
}

export type WarmupWordStatus = 'mastered' | 'in_book' | 'new';

export interface WarmupReadinessSummary {
  total: number;
  inBookCount: number;
  masteredCount: number;
  statusByWord: Record<string, WarmupWordStatus>;
}

export function getWarmupVocabReadiness(
  warmupWords: ReadonlyArray<{ word: string }>,
  userWords: ReadonlyArray<{
    word: string;
    mastery?: number;
    srsStability?: number;
    fsrs?: { state?: number; stability?: number };
  }>
): WarmupReadinessSummary {
  const userMap = new Map<string, WarmupWordStatus>();
  for (const uw of userWords) {
    const key = uw.word.trim().toLowerCase();
    const isMastered =
      (typeof uw.mastery === 'number' && uw.mastery >= 3) ||
      (typeof uw.srsStability === 'number' && uw.srsStability >= 14) ||
      (uw.fsrs?.state === 2 && typeof uw.fsrs?.stability === 'number' && uw.fsrs.stability >= 14);
    const nextStatus: WarmupWordStatus = isMastered ? 'mastered' : 'in_book';
    const prev = userMap.get(key);
    if (!prev || nextStatus === 'mastered') {
      userMap.set(key, nextStatus);
    }
  }

  const statusByWord: Record<string, WarmupWordStatus> = {};
  let inBookCount = 0;
  let masteredCount = 0;

  for (const item of warmupWords) {
    const key = item.word.trim().toLowerCase();
    const status = userMap.get(key) || 'new';
    statusByWord[key] = status;
    if (status === 'mastered') {
      masteredCount += 1;
      inBookCount += 1;
    } else if (status === 'in_book') {
      inBookCount += 1;
    }
  }

  return {
    total: warmupWords.length,
    inBookCount,
    masteredCount,
    statusByWord,
  };
}

export const TOTAL_CURATED_VOCAB_WORDS = ALL_VOCAB_DECKS.reduce(
  (sum, deck) => sum + deck.wordCount,
  0
);

const deckWordsCache = new Map<string, StarterPackWord[]>();

export async function loadVocabDeckWords(deckId: string): Promise<StarterPackWord[]> {
  const cached = deckWordsCache.get(deckId);
  if (cached) return cached;

  const inlinePack = VOCAB_STARTER_PACKS.find((p) => p.id === deckId);
  if (inlinePack) {
    deckWordsCache.set(deckId, inlinePack.words);
    return inlinePack.words;
  }

  const meta = ALL_VOCAB_DECKS.find((d) => d.id === deckId);
  if (!meta?.jsonUrl) return [];

  const res = await fetch(meta.jsonUrl, { cache: 'force-cache' });
  if (!res.ok) {
    throw new Error(`Không tải được bộ từ "${meta.title}" (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { words?: StarterPackWord[] };
  const words = Array.isArray(data.words) ? data.words : [];
  deckWordsCache.set(deckId, words);
  return words;
}
