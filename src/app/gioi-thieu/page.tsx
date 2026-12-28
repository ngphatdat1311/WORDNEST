import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  BookOpen,
  Check,
  GraduationCap,
  Headphones,
  ShoppingBasket,
} from 'lucide-react';
import { EarlyBirdWaitlistCard } from '@/components/marketing/EarlyBirdWaitlistCard';
import { LandingTrialButton } from '@/components/marketing/LandingTrialButton';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import {
  FaqAccordion,
  InteractiveExamPreview,
  MarketingMotionProvider,
  Reveal,
  StaggerCard,
  StaggerGrid,
} from '@/components/marketing/MarketingMotion';
import { buildFaqPageJsonLd, serializeJsonLd } from '@/lib/seo-jsonld';

export const metadata: Metadata = {
  title: 'WordNest — Tự học TOEIC thực chiến, 2.000+ từ vựng & Gia sư 1-1 Cô My',
  description:
    'Nền tảng tự học TOEIC gọn gàng cho sinh viên & người đi làm Việt Nam: 2.000+ từ vựng FSRS, 12 Bộ Đề Thực Chiến độc quyền (2.400 câu đã kiểm định 3 lớp), 373 câu Tự lắp đề và gia sư Cô My 1-1.',
  alternates: {
    canonical: '/gioi-thieu',
  },
};

const PILLARS = [
  {
    num: '01',
    title: 'Ôn trước từ vựng & bẫy ngay trước khi bước vào đề',
    body: 'Thay vì học từ vựng rời rạc rồi vào phòng thi vẫn không nhớ, mỗi bộ đề trên WordNest đều có sẵn bảng ôn nhanh từ vựng trọng tâm và những dạng bẫy hay gặp. Bấm một chạm để lưu từ chưa thuộc vào Sổ từ cá nhân — hệ thống tự nhắc bạn ôn lại đúng lúc sắp quên.',
    points: [
      'Nghe phát âm chuẩn, xem phiên âm và câu ví dụ sát đề thi',
      'Lưu từng từ hoặc lưu cả bộ vào Sổ từ chỉ trong 1 giây',
      'Luyện lại bằng thẻ lật, trắc nghiệm, chính tả và trò chơi ngắn',
    ],
  },
  {
    num: '02',
    title: 'Hai chế độ luyện đề: Trộn như thi thật & Đi chợ tự lắp đề',
    body: 'Bạn có thể làm đề trọn bộ 200 câu Nghe + Đọc với 4 giọng đọc Mỹ · Anh · Úc · Canada để quen áp lực phòng thi, hoặc mở mục Đi chợ tự lắp đề — tự tick chọn chủ đề từ vựng (Ăn uống, Xây dựng, Văn phòng, Du lịch...) và cấu trúc ngữ pháp đang yếu để luyện tập trung đúng chỗ hổng.',
    points: [
      'Kho Đề Thực Chiến tự biên soạn độc quyền, sạch 100% bản quyền',
      'Chọn làm toàn đề hoặc tách riêng từng phần (Part 1 đến Part 7)',
      'Chấm điểm tự động và gom câu hay sai về sổ lỗi riêng',
    ],
  },
  {
    num: '03',
    title: 'Lời giải chi tiết tiếng Việt & Cô My kèm 1-1 ngay bên cạnh đề',
    body: 'Mỗi câu hỏi đều có sẵn giải thích tiếng Việt rõ ràng, chỉ rõ công thức và điểm bẫy để người mất gốc đọc là hiểu ngay. Khi cần hỏi sâu thêm vì sao loại phương án kia hay cụm từ đó dùng trong ngữ cảnh nào, Cô My giải đáp trực tiếp bằng giọng nói tự nhiên như ngồi học 1-1.',
    points: [
      'Bôi đen bất kỳ từ hoặc câu nào trên đề để tra nghĩa nhanh',
      'Bấm loa nghe lại đúng từng câu trong bài Nghe theo mốc thời gian',
      'Trò chuyện nối tiếp tự nhiên, nhớ mạch câu hỏi đang trao đổi',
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

        <main className="flex-1">
          {/* ═══ HERO SECTION (Oxford Forest + Warm Paper + Live Interactive Demo) ═══ */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-14 sm:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <Reveal className="lg:col-span-6 space-y-6" y={16}>
                <div
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--text2)',
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>WordNest v3.2 · Tự học từ Mất gốc đến TOEIC 990</span>
                </div>

                <h1 className="font-serif-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.14]">
                  Học từ vựng đi thẳng vào phòng thi — không rời rạc, không học vẹt.
                </h1>

                <p
                  className="text-sm sm:text-base leading-relaxed max-w-xl"
                  style={{ color: 'var(--text2)' }}
                >
                  WordNest kết nối Sổ từ vựng, Nghe chép video, Kho Đề Thực Chiến và Gia sư Cô My trong một bàn học duy nhất. Mở lên là biết hôm nay cần ôn gì và sửa đúng lỗi hay mắc.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/"
                    className="group px-6 py-3.5 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 transition-all hover:opacity-95 shadow-sm"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <span>Bắt đầu học miễn phí</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                  <LandingTrialButton />
                  <Link
                    href="/bang-gia"
                    className="px-6 py-3.5 rounded-xl text-sm font-semibold border inline-flex items-center gap-2 transition-all hover:-translate-y-0.5"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border2)',
                      color: 'var(--text)',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    <span>Xem các gói học</span>
                  </Link>
                </div>

                <div
                  className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium"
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

            {/* Concrete v3.0 Verified Content Numbers */}
            <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { value: '2.000+', label: 'Từ vựng có sẵn', sub: '40 bộ theo trình độ · Ôn FSRS v5' },
                { value: '2.400 câu', label: '12 Bộ Đề Thực Chiến TOEIC', sub: 'Đã kiểm định 3 lớp · 4 giọng đọc' },
                { value: '373 câu', label: 'Đi chợ Tự lắp đề', sub: '6 chủ đề · 5 cấu trúc · 0 trùng lặp' },
                { value: '1-1 Cô My', label: 'Lời giải 0đ + Gia sư AI', sub: 'Giải thích tiếng Việt dễ hiểu tức thì' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border p-4 sm:p-5 shadow-xs"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div
                    className="font-serif-display text-2xl sm:text-3xl font-bold"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {stat.value}
                  </div>
                  <div className="mt-1 text-xs sm:text-sm font-semibold">{stat.label}</div>
                  <div className="mt-0.5 text-[11px] sm:text-xs" style={{ color: 'var(--text3)' }}>
                    {stat.sub}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ═══ 3 CORE PILLARS (Crisp White Editorial Band) ═══ */}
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
                          backgroundColor: 'var(--wood-soft)',
                          color: 'var(--wood)',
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

          {/* ═══ 15-MINUTE DAILY RHYTHM (Warm Paper + Lifted White Cards) ═══ */}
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

            <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {DAILY_STEPS.map((s) => (
                <StaggerCard
                  key={s.step}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden flex flex-col shadow-xs"
                >
                  <div className="h-1 w-full" style={{ backgroundColor: s.stripe }} />
                  <div className="p-5 space-y-2.5 flex-1">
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
                </StaggerCard>
              ))}
            </StaggerGrid>
          </section>

          {/* ═══ WHO IT'S FOR ═══ */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
            <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
                  icon: ShoppingBasket,
                  bg: 'var(--blue-soft)',
                  fg: 'var(--blue-text)',
                  title: 'CLB Tiếng Anh & lớp học nhóm',
                  desc: 'Tổ chức thi thử đồng bộ cho 20–100 thành viên, theo dõi tiến độ từng bạn với mức chi phí sinh viên.',
                },
              ].map((aud) => {
                const Icon = aud.icon;
                return (
                  <StaggerCard
                    key={aud.title}
                    className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-7 shadow-xs"
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center mb-3.5"
                      style={{ backgroundColor: aud.bg, color: aud.fg }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-serif-display text-lg font-semibold">{aud.title}</h3>
                    <p className="mt-2 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                      {aud.desc}
                    </p>
                  </StaggerCard>
                );
              })}
            </StaggerGrid>
          </section>

          {/* ═══ FAQ ACCORDION SECTION ═══ */}
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-6">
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
              <FaqAccordion items={FAQS} />
            </Reveal>
          </section>

          {/* ═══ EARLY-BIRD WAITLIST SECTION ═══ */}
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
            <Reveal>
              <EarlyBirdWaitlistCard source="gioi_thieu" />
            </Reveal>
          </section>

          {/* ═══ HIGH-CONTRAST OXFORD FOREST BOTTOM CTA ═══ */}
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div
                className="rounded-3xl border p-8 sm:p-12 text-center space-y-5"
                style={{
                  backgroundColor: 'var(--forest-dark)',
                  borderColor: 'var(--forest-dark-border)',
                  color: '#FFFFFF',
                  boxShadow: 'var(--shadow-lg)',
                }}
              >
                <div
                  className="text-xs font-semibold uppercase tracking-[0.14em]"
                  style={{ color: '#DFC39B' }}
                >
                  Miễn phí trải nghiệm ngay hôm nay
                </div>
                <h2 className="font-serif-display text-2xl sm:text-4xl font-bold text-white">
                  Bắt đầu buổi học đầu tiên của bạn hôm nay
                </h2>
                <p className="text-xs sm:text-sm max-w-lg mx-auto leading-relaxed" style={{ color: '#DDD3C5' }}>
                  Mở phòng học miễn phí ngay trên trình duyệt — thử bảng ôn từ vựng trước khi thi và lắp một bộ đề ngắn đúng chủ đề bạn thích.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    href="/"
                    className="group px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-transform hover:-translate-y-0.5"
                    style={{ backgroundColor: '#FFFFFF', color: '#2C241C' }}
                  >
                    <span>Vào phòng học ngay</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    href="/huong-dan"
                    className="px-6 py-3 rounded-xl text-sm font-semibold border transition-colors hover:bg-white/10"
                    style={{
                      backgroundColor: 'transparent',
                      borderColor: 'rgba(255,255,255,0.28)',
                      color: '#FFFFFF',
                    }}
                  >
                    Xem hướng dẫn 3 phút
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
