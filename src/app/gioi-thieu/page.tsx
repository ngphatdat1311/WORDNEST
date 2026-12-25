import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  GraduationCap,
  Headphones,
  ShoppingBasket,
  Volume2,
} from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';

export const metadata: Metadata = {
  title: 'WordNest — Học tiếng Anh thực chiến & Luyện đề cùng Cô My',
  description:
    'Nền tảng tự học tiếng Anh gắn liền từ vựng với đề thi TOEIC/IELTS thực chiến, tự lắp đề theo chủ đề và gia sư Cô My giải thích 1-1 bằng giọng nói tự nhiên.',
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
    body: 'Bạn có thể làm đề trọn bộ đủ 4 kỹ năng với 4 giọng đọc Mỹ · Anh · Úc · Canada để quen áp lực phòng thi, hoặc mở mục Đi chợ tự lắp đề — tự tick chọn chủ đề từ vựng (Ăn uống, Xây dựng, Văn phòng, Du lịch...) và cấu trúc ngữ pháp đang yếu để luyện tập trung đúng chỗ hổng.',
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
  },
  {
    step: 'Bước 2 · 10 phút',
    title: 'Làm đề hoặc tự lắp đề',
    desc: 'Chọn đề trọn bộ hoặc tick đúng chủ đề, cấu trúc ngữ pháp muốn rèn.',
  },
  {
    step: 'Bước 3 · 3 phút',
    title: 'Đọc giải thích & hỏi Cô My',
    desc: 'Xem nhanh lý do đúng sai từng câu, hỏi thêm Cô My chỗ còn phân vân.',
  },
  {
    step: 'Hôm sau',
    title: 'Ôn lại đúng từ sắp quên',
    desc: 'Sổ từ tự nhắc lịch ôn nhẹ nhàng mỗi ngày để nhớ bền tới ngày thi.',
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

export default function LandingPage() {
  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      data-testid="landing-page"
    >
      <MarketingHeader />

      <main className="flex-1">
        {/* ═══ HERO SECTION (Warm Editorial 2-Column) ═══ */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-14 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-medium"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                <span>Dành cho người tự học TOEIC &amp; IELTS tại Việt Nam</span>
              </div>

              <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.15]">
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
                  className="px-5 py-3 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span>Bắt đầu học miễn phí</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/bang-gia"
                  className="px-5 py-3 rounded-xl text-sm font-semibold border inline-flex items-center gap-2 transition-colors hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border2)',
                    color: 'var(--text)',
                  }}
                >
                  <span>Xem các gói học</span>
                </Link>
              </div>

              <div
                className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"
                style={{ color: 'var(--text3)' }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" style={{ color: 'var(--green)' }} />
                  Chạy trực tiếp trên Web &amp; Điện thoại
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" style={{ color: 'var(--green)' }} />
                  Lưu tiến độ tự động theo tài khoản
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" style={{ color: 'var(--green)' }} />
                  Không cần cài đặt phức tạp
                </span>
              </div>
            </div>

            {/* Right: Tactile Real Exam Desk Preview (Zero fake holograms) */}
            <div className="lg:col-span-6">
              <div
                className="rounded-3xl border p-5 sm:p-6 space-y-4"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  boxShadow: 'var(--shadow)',
                }}
              >
                <div
                  className="flex items-center justify-between pb-3 border-b text-xs"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2.5 py-0.5 rounded-md font-semibold text-[11px]"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      ĐI CHỢ · TỰ LẮP ĐỀ
                    </span>
                    <span className="font-medium" style={{ color: 'var(--text2)' }}>
                      Xây dựng &amp; Kỹ thuật
                    </span>
                  </div>
                  <span className="font-medium tabular-nums" style={{ color: 'var(--text3)' }}>
                    Câu 1 / 15
                  </span>
                </div>

                {/* Mock Exam Question */}
                <div className="space-y-3">
                  <p className="font-serif-display text-[15px] sm:text-base leading-relaxed">
                    <strong>1.</strong> The newly installed solar panels operate much more{' '}
                    <span
                      className="inline-block px-2 py-0.5 rounded border-b-2 font-sans text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--green-soft)',
                        borderColor: 'var(--green)',
                        color: 'var(--green-text)',
                      }}
                    >
                      efficiently
                    </span>{' '}
                    than the older units did.
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      { l: 'A', t: 'efficient', ok: false },
                      { l: 'B', t: 'efficiency', ok: false },
                      { l: 'C', t: 'efficiently', ok: true },
                      { l: 'D', t: 'efficiencies', ok: false },
                    ].map((opt) => (
                      <div
                        key={opt.l}
                        className="px-3 py-2 rounded-xl border flex items-center gap-2 font-medium"
                        style={{
                          backgroundColor: opt.ok ? 'var(--green-soft)' : 'var(--bg)',
                          borderColor: opt.ok ? 'var(--green)' : 'var(--border)',
                          color: opt.ok ? 'var(--green-text)' : 'var(--text2)',
                        }}
                      >
                        <span className="font-bold">{opt.l}</span>
                        <span>{opt.t}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Trap Warning Box */}
                <div
                  className="rounded-xl px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2"
                  style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber-text)' }}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Bẫy hay gặp:</strong> Nhiều bạn thấy <em>more ___ than</em> liền chọn tính từ <em>efficient</em>, nhưng động từ phía trước là <em>operate</em> (động từ thường) nên phải dùng trạng từ <em>efficiently</em>.
                  </span>
                </div>

                {/* Calm Cô My Voice Bubble */}
                <div
                  className="rounded-2xl border p-3.5 flex items-start gap-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-semibold"
                    style={{ backgroundColor: '#1E5648' }}
                  >
                    My
                  </div>
                  <div className="space-y-1 text-xs leading-relaxed min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold" style={{ color: 'var(--teal-text)' }}>
                        Cô My · Gia sư kèm 1-1
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-[11px]"
                        style={{ color: 'var(--text3)' }}
                      >
                        <Volume2 className="w-3 h-3" />
                        Giọng đọc tự nhiên
                      </span>
                    </div>
                    <p style={{ color: 'var(--text2)' }}>
                      “Chỉ cần nhìn động từ chính trong câu là <em>operate</em> — bổ nghĩa cho hành động thì chọn đuôi <em>-ly</em> ngay, không bị lừa bởi chữ <em>more</em> phía trước.”
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ 3 CORE PILLARS (Numbered Editorial Rows) ═══ */}
        <section
          className="border-y py-16 sm:py-20"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-2">
              <p
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--accent-text)' }}
              >
                Cách WordNest giúp bạn tiến bộ thật
              </p>
              <h2 className="font-serif-display text-2xl sm:text-4xl font-semibold leading-tight">
                Mọi bước tự học nối liền thành một vòng tròn khép kín
              </h2>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {PILLARS.map((item) => (
                <div
                  key={item.num}
                  className="py-8 first:pt-2 last:pb-0 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="lg:col-span-1">
                    <span
                      className="font-serif-display text-2xl font-semibold tabular-nums"
                      style={{ color: 'var(--accent-text)' }}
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
                  <ul className="lg:col-span-5 space-y-2.5 lg:pl-6 text-xs sm:text-sm" style={{ color: 'var(--text2)' }}>
                    {item.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 shrink-0 mt-0.5"
                          style={{ color: 'var(--green)' }}
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ 15-MINUTE DAILY RHYTHM ═══ */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--accent-text)' }}
            >
              Nhịp học nhẹ nhàng mỗi ngày
            </p>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">
              Chỉ cần 15 phút đều đặn, không áp lực nhồi nhét
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DAILY_STEPS.map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border p-5 space-y-2"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                  {s.step}
                </div>
                <h3 className="font-serif-display text-lg font-semibold">{s.title}</h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ═══ WHO IT'S FOR ═══ */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
          <div
            className="rounded-3xl border p-6 sm:p-10 grid grid-cols-1 md:grid-cols-3 gap-6"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {[
              {
                icon: GraduationCap,
                title: 'Sinh viên cần bằng ra trường',
                desc: 'Mục tiêu TOEIC 450–650+ hoặc IELTS học thuật, cần lộ trình gọn nhẹ và lời giải tiếng Việt dễ hiểu.',
              },
              {
                icon: Headphones,
                title: 'Người đi làm bận rộn',
                desc: 'Tranh thủ 15–20 phút buổi tối nghe chép video, ôn thẻ từ và làm bài luyện ngắn ngay trên điện thoại.',
              },
              {
                icon: ShoppingBasket,
                title: 'CLB Tiếng Anh & lớp học nhóm',
                desc: 'Tổ chức thi thử đồng bộ cho 20–100 thành viên, theo dõi tiến độ từng bạn với mức chi phí sinh viên.',
              },
            ].map((aud) => {
              const Icon = aud.icon;
              return (
                <div key={aud.title} className="space-y-2.5">
                  <Icon className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
                  <h3 className="font-serif-display text-lg font-semibold">{aud.title}</h3>
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {aud.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ═══ FAQ SECTION ═══ */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-6">
          <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold text-center">
            Câu hỏi thường gặp
          </h2>
          <div className="space-y-3">
            {FAQS.map((item) => (
              <div
                key={item.q}
                className="rounded-2xl border p-5 space-y-1.5"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <h3 className="text-sm sm:text-base font-semibold">{item.q}</h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ═══ CALM BOTTOM CTA ═══ */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className="rounded-3xl border p-8 sm:p-10 text-center space-y-4"
            style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border2)' }}
          >
            <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">
              Bắt đầu buổi học đầu tiên của bạn hôm nay
            </h2>
            <p className="text-xs sm:text-sm max-w-lg mx-auto leading-relaxed" style={{ color: 'var(--text2)' }}>
              Mở phòng học miễn phí ngay trên trình duyệt — thử bảng ôn từ vựng trước khi thi và lắp một bộ đề ngắn đúng chủ đề bạn thích.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/"
                className="px-5 py-3 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <span>Vào phòng học ngay</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/huong-dan"
                className="px-5 py-3 rounded-xl text-sm font-semibold border hover:opacity-85"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border2)',
                  color: 'var(--text)',
                }}
              >
                Xem hướng dẫn 3 phút
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
