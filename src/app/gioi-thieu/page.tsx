import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Flag,
  GraduationCap,
  Headphones,
  MessageCircle,
} from 'lucide-react';
import { EarlyBirdWaitlistCard } from '@/components/marketing/EarlyBirdWaitlistCard';
import { LandingTrialButton } from '@/components/marketing/LandingTrialButton';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import {
  InteractiveExamPreview,
  MarketingMotionProvider,
  Reveal,
  StaggerCard,
  StaggerGrid,
} from '@/components/marketing/MarketingMotion';
import { Accordion } from '@/components/ui';
import { buildFaqPageJsonLd, serializeJsonLd } from '@/lib/seo-jsonld';

export const metadata: Metadata = {
  title: 'WordNest — Hệ sinh thái tự học tiếng Anh & luyện TOEIC thực chiến',
  description:
    'Tự học tiếng Anh gọn gàng theo Hành trình 6 Chặng hoặc Luyện đề trực tiếp: 12 Bộ Đề Thực Chiến TOEIC (2.400 câu kiểm định 3 lớp), 373 câu Luyện theo chủ đề, 2.000+ từ vựng, Nghe chép và Gia sư 1-1 Cô My.',
  alternates: {
    canonical: '/gioi-thieu',
  },
  openGraph: {
    title: 'WordNest — Hệ sinh thái tự học tiếng Anh & luyện TOEIC thực chiến',
    description:
      'Hành trình 6 Chặng, 12 Bộ Đề Thực Chiến TOEIC (2.400 câu kiểm định 3 lớp), 373 câu Luyện theo chủ đề, 2.000+ từ vựng FSRS v5 và Gia sư 1-1 Cô My.',
    url: '/gioi-thieu',
    type: 'website',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WordNest — Tự học tiếng Anh & luyện TOEIC thực chiến',
    description:
      'Hành trình 6 Chặng, 12 Bộ Đề Thực Chiến TOEIC (2.400 câu), 2.000+ từ vựng FSRS v5 và Gia sư 1-1 Cô My.',
  },
};

const TWO_PATHS = [
  {
    id: 'journey',
    badge: 'Cho người mới & mất gốc',
    title: 'Học theo Hành trình 6 Chặng',
    desc: 'Đi từng bước có hướng dẫn rõ ràng thay vì bị choáng ngợp trước đề 200 câu. Làm Test đầu vào 3 phút để xếp đúng chặng xuất phát.',
    bullets: [
      'Mỗi chặng gồm 4 ải ngắn: bài học cốt lõi, nghe phản xạ, luyện 10 câu và Boss 10 câu',
      'Mỗi ngày chỉ cần 15 phút nhẹ nhàng, tự nối thẳng tới mốc đề TOEIC phù hợp',
      'Người đã có nền tảng có thể xuất phát thẳng từ chặng cao hơn mà không phải học lại từ đầu',
    ],
    ctaLabel: 'Bắt đầu theo Hành trình',
    href: '/?app=1',
    icon: Flag,
    accentBg: 'var(--accent-soft)',
    accentText: 'var(--accent-text)',
  },
  {
    id: 'exam',
    badge: 'Cho người đã có nền / sắp thi',
    title: 'Luyện đề trực tiếp',
    desc: 'Vào thẳng Kho Đề Thực Chiến chuẩn cấu trúc TOEIC hoặc lắp bài luyện ngắn theo đúng Part và cấu trúc ngữ pháp còn yếu.',
    bullets: [
      '12 Bộ Đề Thực Chiến TOEIC xếp rõ từ dễ đến khó (450–550 → 850–990), 4 giọng đọc Mỹ · Anh · Úc · Canada',
      '2 chế độ rõ ràng: Học kèm Cô My (xem giải ngay từng câu) và Thi thử (bấm giờ chuẩn phòng thi)',
      'Luyện theo chủ đề (373 câu) & tự gom câu hay sai vào Sổ lỗi để ôn lại đến khi chắc',
    ],
    ctaLabel: 'Vào kho đề chuẩn ngay',
    href: '/?tab=exam',
    icon: GraduationCap,
    accentBg: 'var(--wood-soft)',
    accentText: 'var(--wood)',
  },
];

const PILLARS = [
  {
    num: '01',
    title: 'Từ vựng & Nghe chép gắn thẳng vào bài học mỗi ngày',
    body: 'Thay vì học từ vựng rời rạc rồi vào phòng thi vẫn quên, mỗi bộ đề đều có bảng Ôn nhanh từ vựng trọng tâm và bẫy hay gặp. Bấm 1 chạm để lưu vào Sổ từ cá nhân — hệ thống tự nhắc ôn đúng lúc sắp quên, kết hợp luyện Nghe chép video và nói nhại.',
    points: [
      '2.000+ từ vựng chia sẵn 42 bộ theo trình độ, có phiên âm và phát âm chuẩn',
      'Lưu từng từ ngay khi đang đọc đề hoặc nghe chép chỉ trong 1 giây',
      'Ôn lại linh hoạt bằng thẻ lật, trắc nghiệm, chính tả và 6 trò chơi ngắn',
    ],
  },
  {
    num: '02',
    title: 'Lời giải chi tiết tiếng Việt & Cô My kèm 1-1 ngay bên cạnh đề',
    body: 'Mỗi câu hỏi đều có sẵn lời giải tiếng Việt rõ ràng, chỉ ra bằng chứng trên đề và điểm bẫy dễ nhầm để người tự học đọc là hiểu ngay. Khi cần hỏi sâu thêm vì sao loại phương án kia hay cách dùng cụm từ, Cô My giải đáp nối tiếp bằng giọng nói tự nhiên như gia sư riêng.',
    points: [
      'Bôi đen bất kỳ từ hoặc câu nào trên đề để tra nghĩa nhanh',
      'Bấm loa nghe lại đúng từng câu trong bài Nghe theo mốc thời gian',
      'Nhớ mạch hội thoại để giải đáp nối tiếp mà không lặp lại bài cũ',
    ],
  },
  {
    num: '03',
    title: 'Tin nhắn học tập & Lớp học kết nối cùng bạn bè, giáo viên',
    body: 'Tự học nhưng không đơn độc: bạn có thể kết bạn theo mã WordNest, trao đổi câu khó hoặc gửi trực tiếp thẻ từ vựng qua Tin nhắn, và tham gia Lớp học / CLB bằng mã 6 ký tự để nhận bài tập tuần và theo dõi tiến độ.',
    points: [
      'Gửi thẳng câu hỏi hoặc từ vựng đang vướng vào cuộc trò chuyện',
      'Cổng Giáo viên & CLB giao đề trực tuyến, theo dõi tiến độ cả lớp',
      'Đồng bộ tự động tiến độ và lịch học trên máy tính lẫn điện thoại',
    ],
  },
];

const DAILY_STEPS = [
  {
    step: 'Bước 1 · 2 phút',
    title: 'Xem lướt từ vựng & bẫy',
    desc: 'Mở bảng ôn trước khi thi để làm nóng mắt với từ khóa chính của đề.',
    stripe: 'var(--accent)',
    badgeBg: 'var(--accent-soft)',
    badgeText: 'var(--accent-text)',
  },
  {
    step: 'Bước 2 · 10 phút',
    title: 'Làm đề hoặc tự lắp đề',
    desc: 'Chọn đề trọn bộ hoặc tick đúng chủ đề, cấu trúc ngữ pháp muốn rèn.',
    stripe: 'var(--wood)',
    badgeBg: 'var(--wood-soft)',
    badgeText: 'var(--wood)',
  },
  {
    step: 'Bước 3 · 3 phút',
    title: 'Đọc giải thích & hỏi Cô My',
    desc: 'Xem nhanh lý do đúng sai từng câu, hỏi thêm Cô My chỗ còn phân vân.',
    stripe: 'var(--blue)',
    badgeBg: 'var(--blue-soft)',
    badgeText: 'var(--blue-text)',
  },
  {
    step: 'Hôm sau',
    title: 'Ôn lại đúng từ sắp quên',
    desc: 'Sổ từ tự nhắc lịch ôn nhẹ nhàng mỗi ngày để nhớ bền tới ngày thi.',
    stripe: 'var(--green)',
    badgeBg: 'var(--green-soft)',
    badgeText: 'var(--green-text)',
  },
];

const FAQS = [
  {
    q: 'Mình mất gốc tiếng Anh hoàn toàn có dùng được WordNest không?',
    a: 'Rất phù hợp. Bạn bắt đầu từ mức nền tảng 450–550, mở bảng ôn trước từ vựng của đề để làm quen trước khi làm bài, đọc giải thích chi tiết bằng tiếng Việt và hỏi thêm Cô My bất kỳ chỗ nào chưa hiểu.',
  },
  {
    q: 'Có cần tải hay cài đặt phần mềm nặng về máy không?',
    a: 'Không cần. WordNest chạy trực tiếp trên trình duyệt máy tính và điện thoại, lưu tiến độ tự động theo tài khoản. Bạn mở trình duyệt lên là học ngay trong vài giây.',
  },
  {
    q: 'Tính năng "Đi chợ tự lắp đề" hoạt động như thế nào?',
    a: 'Bạn chỉ cần tick chọn những chủ đề từ vựng (như Ăn uống, Xây dựng, Văn phòng, Du lịch...) và dạng cấu trúc câu muốn ôn. Hệ thống tự lọc từ ngân hàng câu hỏi biên soạn sẵn để ghép thành một bài luyện vừa sức kèm bảng từ vựng riêng.',
  },
  {
    q: 'Dùng miễn phí có bị ép mua gói ngay không?',
    a: 'Không. Gói Trải Nghiệm miễn phí trọn đời cho phép bạn dùng thử đề mẫu, tự lắp đề, lưu Sổ từ, nghe chép video và trải nghiệm Cô My thoải mái trước khi quyết định nâng cấp.',
  },
];

const LANDING_FAQ_JSONLD = serializeJsonLd(
  buildFaqPageJsonLd(FAQS.map((item) => ({ question: item.q, answer: item.a })))
);

export default function LandingPage() {
  return (
    <MarketingMotionProvider>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: LANDING_FAQ_JSONLD }}
      />
      <div
        className="min-h-dvh flex flex-col"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
        data-testid="landing-page"
      >
        <MarketingHeader />

        <main className="flex-1" data-release="WordNest v3.4">
          {/* ═══ BAND 1: WARM IVORY HERO + LIVE INTERACTIVE DEMO ═══ */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 pb-12 sm:pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <Reveal className="lg:col-span-6 space-y-6" y={16}>
                <div
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--zone-border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Hệ sinh thái tự học tiếng Anh thực chiến</span>
                </div>

                <h1 className="font-serif-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.13]">
                  Tự học tiếng Anh có lộ trình — đi từng bước hoặc luyện đề ngay.
                </h1>

                <p
                  className="text-sm sm:text-base leading-relaxed max-w-xl"
                  style={{ color: 'var(--text2)' }}
                >
                  WordNest nối liền Hành trình 6 Chặng, Kho Đề Thực Chiến TOEIC, Từ vựng, Nghe chép, Tin nhắn lớp học và Gia sư 1-1 Cô My trong một bàn học gọn gàng. Mở lên là biết hôm nay nên làm gì tiếp theo.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/?app=1"
                    className="group px-6 min-h-[48px] py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-all hover:opacity-95 shadow-sm"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    <span>Bắt đầu học miễn phí</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                  <LandingTrialButton />
                </div>

                <div
                  className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium"
                  style={{ color: 'var(--text2)' }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    Chạy trực tiếp trên Web &amp; Điện thoại
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    Lưu tiến độ tự động theo tài khoản
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    Không cần cài đặt phức tạp
                  </span>
                </div>
              </Reveal>

              {/* Right: Live Clickable Exam Desk Demo */}
              <div className="lg:col-span-6">
                <InteractiveExamPreview />
              </div>
            </div>
          </section>

          {/* ═══ BAND 2: CRISP FLAT HORIZONTAL TRUST / METRIC STRIP ON WHITE ═══ */}
          <section
            aria-label="Số liệu nội dung học tập"
            className="border-y"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div
              className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x"
              style={{ borderColor: 'var(--border)' }}
            >
              {[
                { value: '6 Chặng', label: 'Hành trình có hướng dẫn', sub: 'Test đầu vào 3p · Boss 10 câu/chặng' },
                { value: '2.400 câu', label: '12 Bộ Đề Thực Chiến TOEIC', sub: 'Kiểm định 3 lớp · 4 giọng đọc chuẩn' },
                { value: '2.000+', label: 'Từ vựng & 373 câu theo chủ đề', sub: '42 bộ sẵn · Tự nhắc ôn lúc sắp quên' },
                { value: '1-1 Cô My', label: 'Lời giải 200/200 + Gia sư', sub: 'Giải thích tiếng Việt dễ hiểu tức thì' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="py-6 sm:py-7 px-3 sm:px-5 lg:first:pl-0 lg:last:pr-0"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div
                    className="font-serif-display text-2xl sm:text-3xl font-bold tabular-nums"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {stat.value}
                  </div>
                  <div className="mt-1 text-xs sm:text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    {stat.label}
                  </div>
                  <div className="mt-0.5 text-[11px] sm:text-xs" style={{ color: 'var(--text3)' }}>
                    {stat.sub}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ═══ BAND 3: TWO CLEAR LEARNING PATHS (Warm Ivory) ═══ */}
          <section
            data-testid="landing-two-paths"
            className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8"
          >
            <Reveal className="max-w-2xl space-y-2">
              <p
                className="text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5"
                style={{ color: 'var(--accent-text)' }}
              >
                <Compass className="w-3.5 h-3.5" />
                Hai hướng học rõ ràng · Không ép một khuôn
              </p>
              <h2 className="font-serif-display text-2xl sm:text-4xl font-bold leading-tight">
                Chọn đúng cách bắt đầu theo trình độ của bạn
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                Bạn có thể đi từng bước theo Hành trình hoặc mở thẳng Đề TOEIC chuẩn bất cứ lúc nào — tiến độ từ vựng và lỗi sai luôn đồng bộ chung.
              </p>
            </Reveal>

            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {TWO_PATHS.map((pathItem) => {
                const Icon = pathItem.icon;
                return (
                  <StaggerCard
                    key={pathItem.id}
                    className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-xs"
                  >
                    <div className="space-y-4">
                      <span
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold"
                        style={{ backgroundColor: pathItem.accentBg, color: pathItem.accentText }}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {pathItem.badge}
                      </span>
                      <div className="space-y-2">
                        <h3 className="font-serif-display text-xl sm:text-2xl font-bold leading-snug">
                          {pathItem.title}
                        </h3>
                        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                          {pathItem.desc}
                        </p>
                      </div>
                      <ul className="space-y-2 text-xs sm:text-sm" style={{ color: 'var(--text2)' }}>
                        {pathItem.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2">
                            <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="pt-2">
                      <Link
                        href={pathItem.href}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: pathItem.accentBg,
                          borderColor: 'var(--border2)',
                          color: pathItem.accentText,
                        }}
                      >
                        <span>{pathItem.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </StaggerCard>
                );
              })}
            </StaggerGrid>
          </section>

          {/* ═══ BAND 4: 3 CORE PILLARS (Crisp White Editorial Band) ═══ */}
          <section
            className="border-y py-16 sm:py-20"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
              <Reveal className="max-w-2xl space-y-2">
                <p
                  className="text-xs font-semibold uppercase tracking-[0.14em]"
                  style={{ color: 'var(--wood)' }}
                >
                  Cách WordNest giúp bạn tiến bộ thật
                </p>
                <h2 className="font-serif-display text-2xl sm:text-4xl font-bold leading-tight">
                  Mọi bước tự học nối liền thành một vòng tròn khép kín
                </h2>
              </Reveal>

              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {PILLARS.map((item, idx) => (
                  <Reveal
                    key={item.num}
                    delay={idx * 0.06}
                    className="py-8 first:pt-2 last:pb-0 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                  >
                    <div className="lg:col-span-1">
                      <span
                        className="inline-flex items-center justify-center w-11 h-11 rounded-2xl font-serif-display text-lg font-bold tabular-nums"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        {item.num}
                      </span>
                    </div>
                    <div className="lg:col-span-6 space-y-2">
                      <h3 className="font-serif-display text-xl sm:text-2xl font-semibold leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                        {item.body}
                      </p>
                    </div>
                    <ul
                      className="lg:col-span-5 space-y-2.5 lg:pl-6 text-xs sm:text-sm"
                      style={{ color: 'var(--text2)' }}
                    >
                      {item.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2.5">
                          <Check
                            className="w-4 h-4 shrink-0 mt-0.5"
                            style={{ color: 'var(--accent)' }}
                          />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          {/* ═══ BAND 5: COMPACT HORIZONTAL 4-STEP DAILY RHYTHM (Warm Ivory) ═══ */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
            <Reveal className="max-w-2xl space-y-2">
              <p
                className="text-xs font-semibold uppercase tracking-[0.14em]"
                style={{ color: 'var(--accent-text)' }}
              >
                Nhịp học nhẹ nhàng mỗi ngày
              </p>
              <h2 className="font-serif-display text-2xl sm:text-3xl font-bold">
                Chỉ cần 15 phút đều đặn, không áp lực nhồi nhét
              </h2>
            </Reveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
              {DAILY_STEPS.map((s) => (
                <div
                  key={s.step}
                  className="pt-4 border-t-2 space-y-2.5"
                  style={{ borderColor: s.stripe }}
                >
                  <span
                    className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{ backgroundColor: s.badgeBg, color: s.badgeText }}
                  >
                    {s.step}
                  </span>
                  <h3 className="font-serif-display text-lg font-semibold">{s.title}</h3>
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* ═══ BAND 6: WHO IT'S FOR (Crisp White Band) ═══ */}
          <section
            className="border-y py-14 sm:py-16"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {[
                  {
                    icon: GraduationCap,
                    bg: 'var(--accent-soft)',
                    fg: 'var(--accent-text)',
                    title: 'Sinh viên cần bằng ra trường',
                    desc: 'Mục tiêu TOEIC 450–750+ để đủ chuẩn đầu ra đại học hoặc thực tập, cần lộ trình từng ngày gọn nhẹ và lời giải tiếng Việt dễ hiểu.',
                  },
                  {
                    icon: Headphones,
                    bg: 'var(--wood-soft)',
                    fg: 'var(--wood)',
                    title: 'Người đi làm bận rộn',
                    desc: 'Tranh thủ 15–20 phút buổi tối nghe chép video, ôn thẻ từ và làm bài luyện ngắn ngay trên điện thoại.',
                  },
                  {
                    icon: MessageCircle,
                    bg: 'var(--blue-soft)',
                    fg: 'var(--blue-text)',
                    title: 'CLB Tiếng Anh & lớp học nhóm',
                    desc: 'Giao đề trực tuyến qua Cổng Giáo viên, nhắn tin trao đổi câu khó ngay trong lớp và theo dõi tiến độ từng thành viên.',
                  },
                ].map((aud) => {
                  const Icon = aud.icon;
                  return (
                    <div key={aud.title} className="space-y-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: aud.bg, color: aud.fg }}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-serif-display text-lg font-semibold">{aud.title}</h3>
                      <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                        {aud.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ═══ BAND 7: UNIFIED FAQ ACCORDION + WAITLIST (Warm Ivory) ═══ */}
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
            <Reveal className="text-center space-y-2">
              <p
                className="text-xs font-semibold uppercase tracking-[0.14em]"
                style={{ color: 'var(--wood)' }}
              >
                Giải đáp nhanh
              </p>
              <h2 className="font-serif-display text-2xl sm:text-3xl font-bold">
                Câu hỏi thường gặp
              </h2>
            </Reveal>
            <Reveal delay={0.05}>
              <Accordion
                items={FAQS.map((item) => ({
                  id: item.q,
                  question: item.q,
                  answer: item.a,
                }))}
                defaultOpenIndex={0}
              />
            </Reveal>
          </section>

          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
            <Reveal>
              <EarlyBirdWaitlistCard source="gioi_thieu" />
            </Reveal>
          </section>

          {/* ═══ BAND 8: HIGH-CONTRAST OXFORD FOREST FINAL CTA ═══ */}
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div
                className="rounded-3xl border p-8 sm:p-12 text-center space-y-5"
                style={{
                  backgroundColor: 'var(--inverse-bg)',
                  borderColor: 'var(--inverse-border)',
                  color: 'var(--inverse-text)',
                  boxShadow: 'var(--shadow-lg)',
                }}
              >
                <div
                  className="text-xs font-semibold uppercase tracking-[0.14em]"
                  style={{ color: 'var(--inverse-accent)' }}
                >
                  Miễn phí trải nghiệm ngay hôm nay
                </div>
                <h2
                  className="font-serif-display text-2xl sm:text-4xl font-bold"
                  style={{ color: 'var(--inverse-text)' }}
                >
                  Bắt đầu buổi học đầu tiên của bạn hôm nay
                </h2>
                <p
                  className="text-xs sm:text-sm max-w-lg mx-auto leading-relaxed"
                  style={{ color: 'var(--inverse-muted)' }}
                >
                  Mở phòng học miễn phí ngay trên trình duyệt — thử bảng ôn từ vựng trước khi thi và lắp một bộ đề ngắn đúng chủ đề bạn thích.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    href="/?app=1"
                    className="group px-6 min-h-[44px] py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-transform hover:-translate-y-0.5"
                    style={{ backgroundColor: 'var(--inverse-text)', color: 'var(--inverse-bg)' }}
                  >
                    <span>Bắt đầu học miễn phí</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    href="/bang-gia"
                    className="px-6 min-h-[44px] py-3 rounded-xl text-sm font-semibold border inline-flex items-center gap-1.5 transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--inverse-surface)',
                      borderColor: 'var(--inverse-border)',
                      color: 'var(--inverse-text)',
                    }}
                  >
                    Xem bảng giá
                  </Link>
                  <Link
                    href="/huong-dan"
                    className="px-5 min-h-[44px] py-3 rounded-xl text-sm font-medium inline-flex items-center gap-1.5 transition-colors hover:underline"
                    style={{ color: 'var(--inverse-accent)' }}
                  >
                    Hướng dẫn 3 phút
                  </Link>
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
