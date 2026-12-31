import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  GraduationCap,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { ToeicScoreCalculator } from '@/components/marketing/ToeicScoreCalculator';
import { buildFaqPageJsonLd, serializeJsonLd, type FaqJsonLdItem } from '@/lib/seo-jsonld';
import { TOEIC_REFERENCE_MILESTONES } from '@/lib/toeic-score-scale';

export const metadata: Metadata = {
  title: 'Tính điểm TOEIC & Bảng quy đổi chuẩn 2026–2027 — WordNest',
  description:
    'Công cụ tính điểm TOEIC miễn phí, quy đổi số câu đúng Listening & Reading sang thang điểm 10–990, tra cứu bậc CEFR A1–C1 và chọn đúng bộ đề thực chiến phù hợp.',
  keywords: [
    'tính điểm TOEIC',
    'bảng quy đổi điểm TOEIC 2026',
    'bảng quy đổi điểm TOEIC 2027',
    'quy đổi TOEIC sang CEFR',
    'cách tính điểm TOEIC Listening Reading',
    'luyện thi TOEIC WordNest',
  ],
  alternates: {
    canonical: '/tinh-diem-toeic',
  },
  openGraph: {
    title: 'Tính điểm TOEIC & Bảng quy đổi chuẩn 2026–2027 — WordNest',
    description:
      'Nhập số câu đúng Nghe & Đọc để nhận ngay điểm TOEIC /990, bậc CEFR (A1–C1), phân tích lệch kỹ năng và gợi ý bộ đề WordNest đúng trình độ.',
    url: '/tinh-diem-toeic',
    type: 'website',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Tính điểm TOEIC & Bảng quy đổi chuẩn 2026–2027',
    description:
      'Quy đổi số câu đúng TOEIC Listening & Reading sang thang 990 và bậc CEFR chỉ trong 3 giây.',
  },
};

const CEFR_BANDS = [
  {
    level: 'A1',
    range: '10 – 220',
    title: 'Sơ cấp',
    desc: 'Làm quen từ vựng cơ bản, phát âm chuẩn và câu ngắn Part 1–2.',
  },
  {
    level: 'A2',
    range: '225 – 545',
    title: 'Cơ bản',
    desc: 'Hiểu tình huống quen thuộc; nên luyện chắc WordNest TOEIC 450–550.',
  },
  {
    level: 'B1',
    range: '550 – 780',
    title: 'Trung cấp',
    desc: 'Đạt chuẩn đầu ra của đa số trường đại học và tuyển dụng văn phòng.',
  },
  {
    level: 'B2',
    range: '785 – 940',
    title: 'Trung cao cấp',
    desc: 'Làm việc tự tin với đối tác quốc tế, đọc hiểu nhanh tài liệu doanh nghiệp.',
  },
  {
    level: 'C1',
    range: '945 – 990',
    title: 'Cao cấp',
    desc: 'Sử dụng tiếng Anh thành thạo, linh hoạt trong các bối cảnh chuyên sâu.',
  },
] as const;

const FAQ_ITEMS: readonly FaqJsonLdItem[] = [
  {
    question: 'Cách tính điểm TOEIC 2 kỹ năng (Listening & Reading) như thế nào?',
    answer:
      'Bài thi TOEIC L&R gồm 200 câu hỏi (100 câu Listening và 100 câu Reading). Số câu làm đúng mỗi phần được quy đổi sang thang điểm từ 5 đến 495 theo độ khó từng mã đề, cộng lại thành tổng điểm tối đa 990 (làm tròn bội số của 5).',
  },
  {
    question: 'Tại sao cùng đúng 70 câu nhưng điểm Listening thường cao hơn Reading?',
    answer:
      'Do đặc thù quy chuẩn độ khó thống kê của kỳ thi TOEIC, phần Listening thường có bảng quy đổi nhỉnh hơn Reading khoảng 20–35 điểm ở cùng số câu đúng. Vì vậy khi luyện thi, thí sinh nên tận dụng Listening để kéo tổng điểm và rèn tốc độ Part 5–7 để không bị hụt điểm Reading.',
  },
  {
    question: 'Đạt bao nhiêu điểm TOEIC thì tương đương bằng B1, B2 theo khung CEFR?',
    answer:
      'Theo quy đổi chuẩn tham khảo: TOEIC 550–780 tương đương bậc B1 (Trung cấp, phổ biến cho chuẩn đầu ra đại học), TOEIC 785–940 tương đương bậc B2 (Trung cao cấp), và từ 945 điểm trở lên tương đương bậc C1 (Cao cấp).',
  },
  {
    question: 'Làm sai trong bài thi TOEIC có bị trừ điểm không?',
    answer:
      'Không. Kỳ thi TOEIC không trừ điểm câu trả lời sai. Nếu còn ít thời gian ở cuối bài đọc Part 7, bạn vẫn nên tô hết các câu còn lại thay vì bỏ trống.',
  },
  {
    question: 'Sau khi biết mức điểm ước tính, tôi nên bắt đầu luyện đề nào trên WordNest?',
    answer:
      'WordNest chia sẵn kho Đề Thực Chiến theo 4 mốc: 450–550, 600–700, 750–850 và 850–990. Bạn có thể vào làm thử miễn phí Bộ 1 (200 câu đầy đủ Audio 4 giọng & lời giải chi tiết tiếng Việt) để hệ thống tự đo điểm yếu từng Part và lập kế hoạch ôn từ vựng FSRS v5.',
  },
];

export default function TinhDiemToeicPage() {
  const faqJsonLd = buildFaqPageJsonLd(FAQ_ITEMS);

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />

      <MarketingHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
        {/* Hero Header */}
        <section className="space-y-4 max-w-3xl">
          <div
            className="inline-flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--zone-border, var(--border))',
              color: 'var(--accent-text)',
            }}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Công cụ miễn phí · Chuẩn quy đổi 2026–2027</span>
          </div>

          <h1 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
            Tính điểm TOEIC &amp; Bảng quy đổi chuẩn 990
          </h1>

          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            Kéo thanh trượt hoặc nhập số câu đúng phần <strong>Listening (0–100)</strong> và{' '}
            <strong>Reading (0–100)</strong> để xem ngay điểm TOEIC ước tính, bậc khung Châu Âu{' '}
            <strong>CEFR (A1–C1)</strong>, độ cân bằng Nghe – Đọc và mốc Đề Thực Chiến WordNest phù hợp nhất.
          </p>
        </section>

        {/* Interactive Calculator */}
        <section aria-label="Công cụ tính điểm TOEIC">
          <ToeicScoreCalculator />
        </section>

        {/* Reference Conversion Table + CEFR Guide */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Reference Table */}
          <div
            className="lg:col-span-7 bg-warm-card rounded-2xl p-5 sm:p-6 border space-y-4"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="space-y-1">
              <h2 className="text-lg font-bold inline-flex items-center gap-2">
                <BookOpenCheck className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
                <span>Bảng quy đổi điểm TOEIC tham khảo nhanh</span>
              </h2>
              <p className="text-xs sm:text-sm" style={{ color: 'var(--text3)' }}>
                Điểm thực tế có thể dao động nhẹ ±10–15 điểm tùy độ khó của từng đề thi chính thức.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}>
                    <th className="py-2.5 px-3 font-semibold">Số câu đúng / 100</th>
                    <th className="py-2.5 px-3 font-semibold">Điểm Nghe (LC)</th>
                    <th className="py-2.5 px-3 font-semibold">Điểm Đọc (RC)</th>
                    <th className="py-2.5 px-3 font-semibold">Tổng nếu đều 2 phần</th>
                  </tr>
                </thead>
                <tbody className="divide-y tabular-nums" style={{ borderColor: 'var(--border)' }}>
                  {TOEIC_REFERENCE_MILESTONES.map((row) => (
                    <tr
                      key={row.rawCorrect}
                      className="transition-colors hover:bg-black/[0.02]"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <td className="py-2.5 px-3 font-semibold">{row.rawCorrect} câu</td>
                      <td className="py-2.5 px-3 font-semibold" style={{ color: 'var(--blue-text)' }}>
                        {row.listeningScaled}
                      </td>
                      <td className="py-2.5 px-3 font-semibold" style={{ color: 'var(--accent-text)' }}>
                        {row.readingScaled}
                      </td>
                      <td className="py-2.5 px-3 font-bold">{row.combinedIfEqual} / 990</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* CEFR Milestone Guide */}
          <div
            className="lg:col-span-5 bg-warm-card rounded-2xl p-5 sm:p-6 border space-y-4"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="space-y-1">
              <h2 className="text-lg font-bold inline-flex items-center gap-2">
                <GraduationCap className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
                <span>Quy đổi TOEIC sang khung CEFR</span>
              </h2>
              <p className="text-xs sm:text-sm" style={{ color: 'var(--text3)' }}>
                Giúp bạn đối chiếu chuẩn đầu ra đại học và hồ sơ ứng tuyển doanh nghiệp.
              </p>
            </div>

            <div className="space-y-2.5">
              {CEFR_BANDS.map((band) => (
                <div
                  key={band.level}
                  className="rounded-xl p-3.5 border flex items-start gap-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <span
                    className="w-10 h-10 rounded-xl font-serif-display font-bold text-base inline-flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    {band.level}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-sm">{band.title}</span>
                      <span
                        className="text-xs font-semibold tabular-nums px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                      >
                        {band.range}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                      {band.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section
          className="rounded-2xl p-6 sm:p-8 border flex flex-col md:flex-row md:items-center justify-between gap-5"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="space-y-2 max-w-2xl">
            <div
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--accent-text)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Biến điểm ước tính thành điểm thật</span>
            </div>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-bold">
              Làm thử Bộ 1 Đề Thực Chiến WordNest miễn phí ngay hôm nay
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
              Đầy đủ 200 câu Listening &amp; Reading, Audio 4 giọng bản xứ, lời giải tiếng Việt chi tiết,
              Sổ từ vựng FSRS v5 và Gia sư 1-1 Cô My giải đáp từng câu ngay trong phòng thi.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs font-medium" style={{ color: 'var(--text2)' }}>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                Không cần thẻ tín dụng
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                Chấm điểm &amp; phân tích 7 Part tức thì
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                4 mốc chuẩn: 450–550 đến 850–990
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
            <Link
              href="/?app=1"
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <span>Vào làm thử Bộ 1 miễn phí</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/bang-gia"
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold border inline-flex items-center justify-center transition-colors hover:opacity-85"
              style={{
                borderColor: 'var(--border2)',
                backgroundColor: 'var(--bg)',
                color: 'var(--text)',
              }}
            >
              Xem bảng giá WordNest
            </Link>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold inline-flex items-center gap-2">
              <HelpCircle className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
              <span>Câu hỏi thường gặp về thang điểm TOEIC</span>
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text3)' }}>
              Giải đáp nhanh các thắc mắc phổ biến trước khi bạn bước vào phòng thi.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FAQ_ITEMS.map((item) => (
              <article
                key={item.question}
                className="bg-warm-card rounded-2xl p-5 border space-y-2"
                style={{ borderColor: 'var(--border)' }}
              >
                <h3 className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--text)' }}>
                  {item.question}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {item.answer}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
