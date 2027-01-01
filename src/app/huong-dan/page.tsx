import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  GraduationCap,
  KeyRound,
  LifeBuoy,
  Mail,
  MessageSquare,
  SlidersHorizontal,
  Smartphone,
  Users,
  Volume2,
} from 'lucide-react';
import { ByokVisualSteps } from '@/components/ByokVisualSteps';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { Accordion } from '@/components/ui';
import { SUPPORT_EMAIL } from '@/lib/app-config';
import {
  MarketingMotionProvider,
  Reveal,
  StaggerCard,
  StaggerGrid,
} from '@/components/marketing/MarketingMotion';
import { buildFaqPageJsonLd, serializeJsonLd, type FaqJsonLdItem } from '@/lib/seo-jsonld';

export const metadata: Metadata = {
  title: 'Hướng dẫn sử dụng — WordNest',
  description:
    'Hướng dẫn bắt đầu học tiếng Anh trên WordNest trong 3 phút, cách học cùng Cô My và cách gắn khóa Gemini cá nhân miễn phí.',
  alternates: {
    canonical: '/huong-dan',
  },
  openGraph: {
    title: 'Hướng dẫn sử dụng — WordNest',
    description:
      'Làm quen WordNest trong 3 phút: chọn đúng lộ trình 6 chặng hoặc luyện đề TOEIC, mẹo học cùng Cô My 1-1 và cách gắn khóa Gemini cá nhân.',
    url: '/huong-dan',
    type: 'website',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Hướng dẫn sử dụng WordNest trong 3 phút',
    description:
      'Cách bắt đầu buổi học chuẩn, mẹo hỏi Gia sư 1-1 Cô My và gắn khóa Gemini cá nhân trên WordNest.',
  },
};

const QUICK_STEPS = [
  {
    step: 'Bước 01',
    icon: GraduationCap,
    bg: 'var(--accent-soft)',
    fg: 'var(--accent-text)',
    title: 'Chọn đúng điểm bắt đầu trong 1 phút',
    desc: 'Làm nhanh bài Test đầu vào 3 phút (hoặc tự chọn mục tiêu) để hệ thống gợi ý đúng hướng: đi từng bước theo Hành trình 6 Chặng nếu bạn muốn học có dẫn dắt, hoặc vào thẳng Kho Đề TOEIC chuẩn (450–550 → 850–990) nếu đã có nền.',
  },
  {
    step: 'Bước 02',
    icon: BookOpen,
    bg: 'var(--wood-soft)',
    fg: 'var(--wood)',
    title: 'Học nhẹ 15 phút mỗi ngày theo đúng nhịp',
    desc: 'Không cần làm ngay đề 200 câu. Bạn có thể ôn nhanh 8–15 thẻ từ vựng, nghe chép 1 đoạn ngắn hoặc mở Luyện theo chủ đề (10–15 câu). Trước mỗi bộ đề còn có bảng Ôn nhanh từ vựng & bẫy giúp bấm 1 chạm lưu vào Sổ từ.',
  },
  {
    step: 'Bước 03',
    icon: SlidersHorizontal,
    bg: 'var(--blue-soft)',
    fg: 'var(--blue-text)',
    title: 'Đọc lời giải tiếng Việt, hỏi Cô My & sửa lỗi sai',
    desc: 'Sau khi làm bài, đọc ngay lời giải tiếng Việt chi tiết có trích dẫn trên đề và hỏi thêm Cô My 1-1 chỗ còn phân vân. Câu hay nhầm tự gom về Sổ lỗi và từ đã lưu tự nhắc ôn đúng lúc sắp quên.',
  },
];

const CO_MY_TIPS = [
  {
    label: 'Mẹo 1 · Đọc giải thích có sẵn trước',
    text: 'Mỗi câu hỏi sau khi nộp bài đều đã có sẵn lời giải chi tiết tiếng Việt và ghi chú bẫy. Hãy đọc qua trước để hiểu khung chính, tiết kiệm thời gian và lượt hỏi.',
  },
  {
    label: 'Mẹo 2 · Hỏi thẳng đúng chỗ bạn đang vướng',
    text: 'Thay vì chỉ hỏi chung chung, bạn có thể hỏi tự nhiên như nói chuyện với gia sư: "Tại sao câu này không dùng đáp án B?", "Từ này đọc thế nào cho chuẩn?" hoặc "Cho em thêm 1 ví dụ tương tự".',
  },
  {
    label: 'Mẹo 3 · Bấm micro để trao đổi nhanh',
    text: 'Khi đang làm đề hoặc xem lại bài nghe, bạn có thể nhấn nút micro hỏi trực tiếp và nghe Cô My giải thích bằng giọng nói rõ ràng, tự nhiên.',
  },
];

const GEMINI_STEPS = [
  {
    num: '1',
    title: 'Mở trang Google AI Studio',
    detail:
      'Bấm nút bên dưới để vào trang chính thức của Google và đăng nhập bằng tài khoản Gmail bình thường của bạn.',
  },
  {
    num: '2',
    title: 'Tạo một khóa miễn phí',
    detail:
      'Nhấn nút "Create API key" (Tạo khóa), chọn dự án mặc định rồi bấm sao chép dãy ký tự khóa Gemini (thường bắt đầu bằng AIza... hoặc AQ...).',
  },
  {
    num: '3',
    title: 'Dán & kiểm tra đèn xanh trong 60 giây',
    detail:
      'Mở ứng dụng WordNest → bấm vào biểu tượng tài khoản để mở "Hồ sơ & Cài đặt" (hoặc tab Tiến độ) → mục "Gắn khóa Gemini cá nhân" → dán khóa và bấm "Kiểm tra khóa ngay" thấy báo đèn xanh là xong!',
  },
];

const QUICK_FIX_ISSUES = [
  {
    icon: Mail,
    bg: 'var(--accent-soft)',
    fg: 'var(--accent-text)',
    title: 'Không thấy mã OTP gửi về email',
    steps:
      'Kiểm tra thư mục Quảng cáo / Thư rác (Spam) với từ khóa "WordNest", đợi khoảng 60 giây rồi bấm gửi lại mã. Nếu gõ nhầm email, bạn có thể quay lại sửa địa chỉ email và yêu cầu mã mới.',
  },
  {
    icon: CreditCard,
    bg: 'var(--green-soft)',
    fg: 'var(--green-text)',
    title: 'Chuyển khoản PayOS xong nhưng chưa lên gói',
    steps: `Trên màn hình chờ mã VietQR PayOS, hãy bấm nút "Tôi đã chuyển khoản — Kiểm tra ngay" để hệ thống đối soát tức thì (thường mở gói sau 5–30 giây), hoặc bấm tải lại trang (F5) / mở Hồ sơ & Cài đặt. Nếu sau 2 phút vẫn chưa kích hoạt, giữ mã đơn hàng / ảnh biên lai và gửi về ${SUPPORT_EMAIL} để đối soát ngay.`,
  },
  {
    icon: Smartphone,
    bg: 'var(--wood-soft)',
    fg: 'var(--wood)',
    title: 'Báo đầy giới hạn 2–3 thiết bị đăng nhập',
    steps:
      'Mở biểu tượng tài khoản ở góc trên → Hồ sơ & Cài đặt → mục Thiết bị đang đăng nhập, bấm đăng xuất bớt máy cũ không còn dùng (hoặc đổi mật khẩu để làm mới toàn bộ phiên).',
  },
  {
    icon: Volume2,
    bg: 'var(--blue-soft)',
    fg: 'var(--blue-text)',
    title: 'Không nghe được audio bài Nghe hoặc giọng đọc',
    steps:
      'Kiểm tra nút tắt tiếng trên điện thoại/tab trình duyệt, bấm trực tiếp vào nút Phát một lần để trình duyệt cho phép phát âm thanh. Trên iPhone/Safari, hãy tắt chế độ im lặng (gạt nút bên hông) rồi tải lại đề.',
  },
];

const TEACHER_PORTAL_STEPS = [
  {
    num: '1',
    title: 'Mở Cổng Giáo viên & tạo lớp',
    desc: 'Truy cập /giao-vien, tạo tên lớp hoặc CLB (VD: TOEIC K68 — Tối T3/T5) để nhận mã tham gia 6 ký tự.',
  },
  {
    num: '2',
    title: 'Gửi mã 6 ký tự cho học viên',
    desc: 'Học viên chỉ cần nhập mã lớp ngay trong ứng dụng WordNest để vào đúng danh sách lớp của bạn.',
  },
  {
    num: '3',
    title: 'Giao đề & theo dõi điểm tự động',
    desc: 'Chọn bộ đề TOEIC hoặc bài luyện tuần, giao một lần cho cả lớp và xem tỷ lệ nộp bài, điểm từng bạn ngay trên bảng.',
  },
];

const GUIDE_FAQS: FaqJsonLdItem[] = [
  {
    question: 'Làm thế nào để bắt đầu một buổi học trên WordNest trong 3 phút?',
    answer:
      'Chỉ cần mở trình duyệt vào WordNest, làm Test đầu vào 3 phút hoặc chọn mục tiêu để đi theo Hành trình 6 Chặng hay mở thẳng Kho Đề TOEIC chuẩn / Luyện theo chủ đề. Sau khi làm bài, đọc lời giải tiếng Việt tức thì và bấm 1 chạm lưu từ mới vào Sổ từ thông minh.',
  },
  {
    question: 'Gói Gia Sư Pro có cần tự gắn khóa Gemini cá nhân không?',
    answer:
      'Không cần. Với gói Gia Sư Pro, Cô My đã được bật sẵn ngay trên tài khoản của bạn. Việc gắn khóa Google Gemini cá nhân chỉ là tùy chọn bổ sung dành cho gói Tự Học hoặc khi bạn muốn mở rộng thêm lượt hỏi ngoài hạn mức.',
  },
  {
    question: 'Cách gắn hoặc xóa khóa Gemini cá nhân trên WordNest ở đâu?',
    answer:
      'Bạn mở ứng dụng WordNest, bấm vào biểu tượng tài khoản để mở "Hồ sơ & Cài đặt", chọn mục "Gắn khóa Gemini cá nhân" để dán khóa, kiểm tra đèn xanh hoặc xóa/đổi khóa bất cứ lúc nào. Khóa chỉ lưu cục bộ trên trình duyệt của bạn.',
  },
];

const GUIDE_FAQ_JSONLD = serializeJsonLd(buildFaqPageJsonLd(GUIDE_FAQS));

export default function HuongDanPage() {
  return (
    <MarketingMotionProvider>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: GUIDE_FAQ_JSONLD }}
      />
      <div className="min-h-dvh flex flex-col" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
        <MarketingHeader />

        <main className="flex-1">
          {/* ═══ HEADER ═══ */}
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-10 text-center">
            <Reveal>
              <div
                className="inline-block px-3.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.14em] mb-3"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                Hướng dẫn cho người mới
              </div>
              <h1 className="font-serif-display text-3xl sm:text-5xl font-bold tracking-tight">
                Làm quen WordNest trong 3 phút
              </h1>
              <p
                className="mt-4 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed"
                style={{ color: 'var(--text2)' }}
              >
                Không cần cài đặt phức tạp, không cần hiểu thuật ngữ kỹ thuật. Mọi thứ đã được sắp xếp gọn gàng để bạn mở lên là học được ngay.
              </p>
            </Reveal>
          </section>

          {/* ═══ 1. 3-MINUTE QUICK START ═══ */}
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
            <Reveal className="mb-6">
              <h2 className="font-serif-display text-2xl sm:text-3xl font-bold tracking-tight">
                1. Ba bước bắt đầu một buổi học chuẩn
              </h2>
            </Reveal>

            <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {QUICK_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <StaggerCard
                    key={item.step}
                    className="rounded-2xl border border-[var(--border)] p-6 flex flex-col bg-[var(--card)] shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span
                        className="text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: item.fg }}
                      >
                        {item.step}
                      </span>
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: item.bg, color: item.fg }}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                    </div>
                    <h3 className="font-serif-display text-lg font-semibold leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                      {item.desc}
                    </p>
                  </StaggerCard>
                );
              })}
            </StaggerGrid>
          </section>

          {/* ═══ 2. HOW TO STUDY WITH CÔ MY ═══ */}
          <section
            className="border-y py-14"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <Reveal className="lg:col-span-5">
                  <div
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] mb-2"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Gia sư 1-1 trong phòng thi
                  </div>
                  <h2 className="font-serif-display text-2xl sm:text-3xl font-bold tracking-tight leading-snug">
                    2. Học cùng Cô My thế nào cho hiệu quả nhất?
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                    Cô My theo dõi đúng câu bạn đang làm, nhớ mạch câu hỏi trước đó và trả lời ngắn gọn đúng trọng tâm. Bạn có thể hỏi tiếp nhiều lượt cho tới khi hiểu hoàn toàn.
                  </p>

                  <div
                    className="mt-5 rounded-2xl border p-4 space-y-2.5 text-xs"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border2)',
                    }}
                  >
                    <div className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                      Ví dụ câu hỏi hay để hỏi Cô My:
                    </div>
                    <ul className="space-y-1.5" style={{ color: 'var(--text)' }}>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} />
                        <span>“Câu 104 em phân vân giữa B và C, khác nhau chỗ nào ạ?”</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} />
                        <span>“Giải thích giúp em cụm từ này bằng ví dụ dễ nhớ hơn được không?”</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} />
                        <span>“Đoạn nghe này người nói vừa nhắc tới lịch hẹn lúc mấy giờ ạ?”</span>
                      </li>
                    </ul>
                  </div>
                </Reveal>

                <StaggerGrid className="lg:col-span-7 space-y-3.5">
                  {CO_MY_TIPS.map((tip) => (
                    <StaggerCard
                      key={tip.label}
                      className="rounded-2xl border border-[var(--border)] border-l-4 border-l-[var(--accent)] p-5 bg-[var(--bg)]"
                    >
                      <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                        {tip.label}
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                        {tip.text}
                      </p>
                    </StaggerCard>
                  ))}
                </StaggerGrid>
              </div>
            </div>
          </section>

          {/* ═══ 3. OPTIONAL 60-SECOND PERSONAL GEMINI KEY GUIDE (Collapsed by default so beginners are never overwhelmed) ═══ */}
          <section id="khoa-gemini" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <Reveal>
              <details
                data-testid="guide-optional-gemini-details"
                className="group rounded-3xl border p-6 sm:p-8"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <summary className="cursor-pointer list-none flex flex-wrap items-center justify-between gap-4">
                  <div className="max-w-2xl space-y-1.5">
                    <div
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em]"
                      style={{ color: 'var(--wood)' }}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Tùy chọn nâng cao (không bắt buộc khi bắt đầu)
                    </div>
                    <h2 className="font-serif-display text-xl sm:text-2xl font-bold tracking-tight">
                      3. Gắn khóa Gemini cá nhân miễn phí (dành riêng cho gói Tự Học)
                    </h2>
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                      Bạn <strong>không cần bước này</strong> để bắt đầu học hay khi dùng <strong>Gói Gia Sư Pro</strong> (Cô My đã bật sẵn). Bấm mở nếu bạn dùng <strong>Gói Tự Học</strong> và muốn tự gắn thêm khóa Google miễn phí trong 60 giây.
                    </p>
                  </div>
                  <span
                    className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border2)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <span className="group-open:hidden">Xem hướng dẫn 3 bước</span>
                    <span className="hidden group-open:inline">Thu gọn hướng dẫn</span>
                  </span>
                </summary>

                <div
                  className="mt-6 pt-6 border-t space-y-5"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs sm:text-sm leading-relaxed max-w-2xl" style={{ color: 'var(--text2)' }}>
                      Lấy khóa miễn phí từ tài khoản Google cá nhân của bạn trong 60 giây, sau đó dán vào mục <strong>Hồ sơ &amp; Cài đặt</strong> trong WordNest:
                    </p>
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 min-h-[40px] py-2 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 transition-all hover:opacity-95 shrink-0 shadow-xs"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <span>Mở Google AI Studio</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div>
                    <ByokVisualSteps />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {GEMINI_STEPS.map((s) => (
                      <div
                        key={s.num}
                        className="rounded-2xl border p-5"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white mb-3"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          {s.num}
                        </div>
                        <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                          {s.title}
                        </div>
                        <p className="mt-1.5 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                          {s.detail}
                        </p>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                    Khóa của bạn được lưu riêng trên trình duyệt cá nhân và bạn có thể xóa hoặc đổi khóa bất cứ lúc nào trong mục <strong>Hồ sơ &amp; Cài đặt</strong> (biểu tượng tài khoản ở góc trên).
                  </p>
                </div>
              </details>
            </Reveal>
          </section>

          {/* ═══ 4. SELF-HELP 4 COMMON ISSUES IN 30 SECONDS ═══ */}
          <section
            id="tu-xu-ly-loi"
            data-testid="guide-quick-fixes"
            className="border-y py-14"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
              <Reveal className="space-y-1.5 max-w-2xl">
                <div
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <LifeBuoy className="w-3.5 h-3.5" />
                  Hỗ trợ nhanh không cần chờ đợi
                </div>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-bold tracking-tight">
                  4. Tự xử lý 4 lỗi hay gặp trong 30 giây
                </h2>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  Phần lớn sự cố nhỏ khi đăng nhập, thanh toán hay nghe audio đều xử lý xong ngay với vài thao tác đơn giản dưới đây.
                </p>
              </Reveal>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {QUICK_FIX_ISSUES.map((issue) => {
                  const Icon = issue.icon;
                  return (
                    <div
                      key={issue.title}
                      className="rounded-2xl border p-5 space-y-2.5"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: issue.bg, color: issue.fg }}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <h3 className="text-sm sm:text-base font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                          {issue.title}
                        </h3>
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                        {issue.steps}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ═══ QUICK GUIDE FAQ ═══ */}
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4" aria-labelledby="guide-faq-heading">
            <Reveal>
              <div className="space-y-1">
                <p
                  className="text-xs font-semibold uppercase tracking-[0.14em]"
                  style={{ color: 'var(--wood)' }}
                >
                  Giải đáp nhanh
                </p>
                <h2
                  id="guide-faq-heading"
                  className="font-serif-display text-2xl sm:text-3xl font-bold tracking-tight"
                >
                  Câu hỏi thường gặp khi bắt đầu
                </h2>
              </div>
            </Reveal>

            <Accordion
              items={GUIDE_FAQS.map((item) => ({
                id: item.question,
                question: item.question,
                answer: item.answer,
              }))}
              defaultOpenIndex={0}
            />
          </section>

          {/* ═══ 5. TEACHER / CLUB PORTAL 3-STEP GUIDE + SUPPORT BANNER ═══ */}
          <section
            id="cong-giao-vien"
            data-testid="guide-teacher-portal"
            className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 space-y-5"
          >
            <Reveal>
              <div
                className="rounded-3xl border p-6 sm:p-8 space-y-6"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border2)',
                }}
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div
                      className="inline-flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      <Users className="w-4 h-4" />
                      Dành cho Giáo viên, Câu lạc bộ Tiếng Anh &amp; Lớp học
                    </div>
                    <h2 className="font-serif-display text-xl sm:text-2xl font-bold" style={{ color: 'var(--text)' }}>
                      5. Hướng dẫn 3 bước dùng Cổng Giáo viên / CLB (/giao-vien)
                    </h2>
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                      WordNest hỗ trợ gói nhóm linh hoạt từ 3 thành viên (nhóm bạn, lớp kèm nhỏ, gói học kỳ) và gói CLB từ 20 thành viên trở lên, đi kèm Cổng Giáo viên /giao-vien để giao đề trực tuyến và theo dõi tiến độ từng bạn.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Link
                      href="/giao-vien"
                      className="px-4 min-h-[42px] py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 shadow-xs"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <span>Mở Cổng Giáo viên</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      href="/bang-gia"
                      className="px-4 min-h-[42px] py-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-transform hover:-translate-y-0.5"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    >
                      Xem bảng giá CLB
                    </Link>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="px-4 min-h-[42px] py-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border2)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Liên hệ hỗ trợ</span>
                    </a>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {TEACHER_PORTAL_STEPS.map((item) => (
                    <div
                      key={item.num}
                      className="rounded-2xl border p-4 space-y-2"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          {item.num}
                        </span>
                        <h3 className="text-sm font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                          {item.title}
                        </h3>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </section>
        </main>

        <MarketingFooter />
      </div>
    </MarketingMotionProvider>
  );
}
