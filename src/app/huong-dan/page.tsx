import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Mail,
  MessageSquare,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { ByokVisualSteps } from '@/components/ByokVisualSteps';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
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
};

const QUICK_STEPS = [
  {
    step: 'Bước 01',
    icon: GraduationCap,
    bg: 'var(--accent-soft)',
    fg: 'var(--accent-text)',
    title: 'Chọn đúng đề theo mục tiêu của bạn',
    desc: 'Vào mục Luyện đề để chọn Đề Thực Chiến WordNest theo trình độ (450–550, 600–700, 750–850, 850–990) nếu bạn muốn thi trọn vẹn như phòng thi thật. Hoặc chuyển sang thẻ Tự lắp đề để tự chọn chủ đề từ vựng và dạng ngữ pháp mình đang yếu.',
  },
  {
    step: 'Bước 02',
    icon: BookOpen,
    bg: 'var(--wood-soft)',
    fg: 'var(--wood)',
    title: 'Ôn lướt từ vựng & bẫy trước khi bấm làm bài',
    desc: 'Trước mỗi đề đều có bảng Ôn nhanh gồm các từ khóa hay xuất hiện và những bẫy ngữ pháp dễ mất điểm nhất. Gặp từ nào chưa biết, chỉ cần bấm 1 lần để cất ngay vào Sổ từ cá nhân.',
  },
  {
    step: 'Bước 03',
    icon: SlidersHorizontal,
    bg: 'var(--blue-soft)',
    fg: 'var(--blue-text)',
    title: 'Chấm điểm tức thì & ôn lại tự động mỗi ngày',
    desc: 'Sau khi nộp bài, mỗi câu đều có sẵn lời giải tiếng Việt và lưu ý bẫy. Những từ bạn đã lưu vào Sổ từ sẽ tự động quay lại nhắc bạn ôn trong 10–15 phút mỗi ngày để nhớ lâu đến ngày đi thi.',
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

const GUIDE_FAQS: FaqJsonLdItem[] = [
  {
    question: 'Làm thế nào để bắt đầu một buổi học TOEIC trên WordNest trong 3 phút?',
    answer:
      'Chỉ cần mở trình duyệt vào WordNest, chọn Đề Thực Chiến theo trình độ hoặc Tự lắp đề theo chủ đề đang yếu, xem lướt bảng Ôn nhanh từ vựng & bẫy trước khi làm bài, rồi nộp bài để xem lời giải tiếng Việt tức thì và lưu từ vào Sổ từ FSRS.',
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
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-10 text-center">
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

          {/* ═══ 3. 60-SECOND PERSONAL GEMINI KEY GUIDE ═══ */}
          <section id="khoa-gemini" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <Reveal>
              <div
                className="rounded-3xl border p-6 sm:p-9"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div
                  className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="max-w-2xl">
                    <div
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] mb-2"
                      style={{ color: 'var(--wood)' }}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Dành cho gói Tự Học (tùy chọn)
                    </div>
                    <h2 className="font-serif-display text-2xl sm:text-3xl font-bold tracking-tight">
                      3. Gắn khóa Gemini cá nhân miễn phí trong 60 giây
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                      Nếu bạn dùng <strong>Gói Gia Sư Pro</strong>, Cô My đã sẵn sàng ngay không cần làm bước này. Còn nếu bạn dùng <strong>Gói Tự Học</strong> và muốn tự bật thêm Cô My miễn phí bằng tài khoản Google của mình, chỉ cần 3 bước ngắn sau:
                    </p>
                  </div>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 transition-all hover:opacity-95 shrink-0 shadow-xs"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <span>Mở Google AI Studio</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="mt-6">
                  <ByokVisualSteps />
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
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

                <p className="mt-5 text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                  Khóa của bạn được lưu riêng trên trình duyệt cá nhân và bạn có thể xóa hoặc đổi khóa bất cứ lúc nào trong mục <strong>Hồ sơ &amp; Cài đặt</strong> (biểu tượng tài khoản ở góc trên).
                </p>
              </div>
            </Reveal>
          </section>

          {/* ═══ QUICK GUIDE FAQ ═══ */}
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 space-y-4" aria-labelledby="guide-faq-heading">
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

            <div className="space-y-3">
              {GUIDE_FAQS.map((item) => (
                <details
                  key={item.question}
                  className="group rounded-2xl border p-4 sm:p-5"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <summary className="cursor-pointer list-none min-h-[44px] flex items-center justify-between gap-3 text-sm sm:text-base font-semibold">
                    <span>{item.question}</span>
                    <span
                      className="text-lg leading-none shrink-0 transition-transform group-open:rotate-45"
                      style={{ color: 'var(--accent-text)' }}
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </summary>
                  <p
                    className="mt-2.5 text-xs sm:text-sm leading-relaxed"
                    style={{ color: 'var(--text2)' }}
                  >
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>

          {/* ═══ 4. CLUB & CLASS SUPPORT (Balanced Eucalyptus Banner) ═══ */}
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
            <Reveal>
              <div
                className="rounded-3xl border p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border2)',
                }}
              >
                <div className="space-y-2 max-w-2xl">
                  <div
                    className="inline-flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    <Users className="w-4 h-4" />
                    Dành cho Câu lạc bộ Tiếng Anh &amp; Lớp học
                  </div>
                  <h3 className="font-serif-display text-xl sm:text-2xl font-bold" style={{ color: 'var(--text)' }}>
                    Muốn tổ chức thi thử hoặc cấp tài khoản cho cả nhóm?
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                    WordNest hỗ trợ gói nhóm linh hoạt từ 3 thành viên (nhóm bạn, lớp kèm nhỏ, gói học kỳ) và gói CLB từ 20 thành viên trở lên, đi kèm Cổng Giáo viên /giao-vien để giao đề trực tuyến và theo dõi tiến độ từng bạn.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <Link
                    href="/bang-gia"
                    className="px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-transform hover:-translate-y-0.5"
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
                    className="group px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 transition-all hover:opacity-95 shadow-xs"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Liên hệ hỗ trợ</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </a>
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
