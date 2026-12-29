import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { PricingInteractive } from '@/components/marketing/PricingInteractive';
import { SUPPORT_EMAIL } from '@/lib/app-config';
import {
  BILLING_SKUS,
  CLUB_MIN_MEMBERS,
  CLUB_PRICE_PER_MEMBER_VND,
} from '@/lib/billing-catalog';
import { formatVnd } from '@/lib/format';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';
import {
  buildFaqPageJsonLd,
  buildPricingOffersJsonLd,
  serializeJsonLd,
  type FaqJsonLdItem,
} from '@/lib/seo-jsonld';

export const metadata: Metadata = {
  title: 'Bảng giá các gói học TOEIC — WordNest',
  description:
    `So sánh minh bạch 4 gói học WordNest: ${PLAN_ENTITLEMENTS.free.shortLabel} ${PLAN_ENTITLEMENTS.free.priceText}, ${PLAN_ENTITLEMENTS.self_study.shortLabel} ${PLAN_ENTITLEMENTS.self_study.priceText}, ${PLAN_ENTITLEMENTS.pro.shortLabel} kèm Cô My 1-1 và gói Lớp Học / CLB sinh viên. Thanh toán VietQR kích hoạt sau 5 giây.`,
  alternates: {
    canonical: '/bang-gia',
  },
  openGraph: {
    title: 'Bảng giá các gói học TOEIC — WordNest',
    description:
      `So sánh minh bạch 4 gói học WordNest: ${PLAN_ENTITLEMENTS.free.shortLabel} ${PLAN_ENTITLEMENTS.free.priceText}, ${PLAN_ENTITLEMENTS.self_study.shortLabel} ${PLAN_ENTITLEMENTS.self_study.priceText}, ${PLAN_ENTITLEMENTS.pro.shortLabel} kèm Cô My 1-1 và gói Lớp Học / CLB.`,
    url: '/bang-gia',
    type: 'website',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Bảng giá các gói học TOEIC — WordNest',
    description:
      `Trải Nghiệm ${PLAN_ENTITLEMENTS.free.priceText}, Tự Học ${PLAN_ENTITLEMENTS.self_study.priceText}, Gia Sư Pro và gói Lớp Học / CLB. Thanh toán VietQR kích hoạt sau 5 giây.`,
  },
};

const PRICING_FAQS: FaqJsonLdItem[] = [
  {
    question: 'Thanh toán VietQR qua PayOS kích hoạt gói học mất bao lâu?',
    answer: `Ngay sau khi bạn quét mã VietQR và chuyển khoản đúng số tiền cùng nội dung đơn hàng, hệ thống tự động nâng cấp tài khoản sau 5–15 giây và gửi biên lai về email. Nếu chuyển khoản nhầm nội dung, hãy gửi ảnh biên lai về ${SUPPORT_EMAIL} để được hỗ trợ kích hoạt trong ngày.`,
  },
  {
    question: 'Gói Tự Học và gói Gia Sư Pro khác nhau ở điểm nào?',
    answer: `Gói Tự Học (${formatVnd(BILLING_SKUS.self_study_year.amountVnd)}/năm) mở 100% 12 Bộ Đề Thực Chiến TOEIC (2.400 câu), 200/200 lời giải tiếng Việt mỗi bộ, không giới hạn Sổ từ FSRS và cho phép tự gắn khóa Gemini cá nhân. Gói Gia Sư Pro (${formatVnd(BILLING_SKUS.pro_month.amountVnd)}/tháng hoặc ${formatVnd(BILLING_SKUS.pro_quarter.amountVnd)}/3 tháng) có sẵn toàn bộ quyền lợi Tự Học cộng thêm ${PLAN_ENTITLEMENTS.pro.tutorQuotaLimit} lượt hỏi Cô My 1-1/${PLAN_ENTITLEMENTS.pro.tutorQuotaPeriod} (${PLAN_ENTITLEMENTS.pro.aoedeQuotaLimit} giọng Aoede tự nhiên) không cần tự cài khóa.`,
  },
  {
    question: 'Chính sách hoàn tiền 7 ngày và giới hạn thiết bị hoạt động ra sao?',
    answer: `WordNest cam kết hoàn tiền 100% trong 7 ngày đầu nếu gặp lỗi kỹ thuật nghiêm trọng chưa được khắc phục hoặc trải nghiệm không đúng mô tả trên bảng giá. Gói Trải Nghiệm miễn phí hỗ trợ đồng bộ tối đa ${PLAN_ENTITLEMENTS.free.maxActiveDevices} thiết bị; các gói trả phí (Tự Học, Gia Sư Pro, Lớp Học / CLB) hỗ trợ tối đa ${PLAN_ENTITLEMENTS.pro.maxActiveDevices} thiết bị cùng lúc và không tự động gia hạn trừ tiền ngầm.`,
  },
  {
    question: 'Nhóm bạn, câu lạc bộ hoặc lớp ôn thi đại học đăng ký gói nhóm như thế nào?',
    answer: `WordNest hỗ trợ gói nhóm linh hoạt từ 3 thành viên (Nhóm Bạn, Lớp Kèm Nhỏ, Gói Học Kỳ Đại Học) và gói CLB từ ${CLUB_MIN_MEMBERS} thành viên với chi phí chỉ từ ${formatVnd(CLUB_PRICE_PER_MEMBER_VND)}/học viên/tháng, đi kèm Cổng Giáo viên /giao-vien quản lý lớp & giao bài trực tuyến cùng tài khoản Lớp Học / CLB (${PLAN_ENTITLEMENTS.club.tutorQuotaLimit} lượt Cô My · ${PLAN_ENTITLEMENTS.club.aoedeQuotaLimit} giọng Aoede · ${PLAN_ENTITLEMENTS.club.swGradeLimit} chấm Nói/Viết/${PLAN_ENTITLEMENTS.club.tutorQuotaPeriod}) cho từng thành viên. Ban Chủ Nhiệm hoặc trưởng nhóm có thể liên hệ trực tiếp qua ${SUPPORT_EMAIL} để tư vấn & kích hoạt nhanh trong ngày.`,
  },
];

const PRICING_OFFERS_JSONLD = serializeJsonLd(buildPricingOffersJsonLd());
const PRICING_FAQ_JSONLD = serializeJsonLd(buildFaqPageJsonLd(PRICING_FAQS));

export default function PricingPage() {
  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      data-testid="pricing-page"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: PRICING_OFFERS_JSONLD }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: PRICING_FAQ_JSONLD }}
      />
      <MarketingHeader />

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 space-y-10">
        <div className="max-w-2xl mx-auto text-center space-y-3">
          <p
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--accent-text)' }}
          >
            Minh bạch · Chi phí sinh viên · Hoàn tiền 7 ngày
          </p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold tracking-tight">
            Chọn gói phù hợp với nhịp tự học của bạn
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            Bắt đầu miễn phí để dùng thử trọn vẹn cách học, chỉ nâng cấp khi bạn thấy thực sự hợp với mình. Thanh toán chuyển khoản VietQR tự động kích hoạt sau 5 giây.
          </p>
        </div>

        {/* 5-second Quick Tier Guide (reads 100% from SSOT, helps new learners pick in seconds) */}
        <section
          aria-label="Gợi ý nhanh chọn gói"
          data-testid="pricing-quick-fit-strip"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          {[
            {
              who: 'Mới làm quen',
              pick: `${PLAN_ENTITLEMENTS.free.shortLabel} (${PLAN_ENTITLEMENTS.free.priceText})`,
              why: 'Học thử Hành trình, 1 bộ đề mẫu & Sổ từ trước khi quyết định.',
            },
            {
              who: 'Tự ôn chắc đề & từ vựng',
              pick: `${PLAN_ENTITLEMENTS.self_study.shortLabel} (${formatVnd(BILLING_SKUS.self_study_year.amountVnd)}/năm)`,
              why: 'Mở trọn 12 bộ đề (2.400 câu), lời giải 200/200 câu & không giới hạn sổ từ.',
            },
            {
              who: 'Cần Cô My kèm 1-1',
              pick: `${PLAN_ENTITLEMENTS.pro.shortLabel} (${formatVnd(BILLING_SKUS.pro_month.amountVnd)}/th)`,
              why: 'Bật sẵn Cô My giọng nói tự nhiên, phân tích 7 Part & chấm Nói/Viết.',
            },
            {
              who: 'Học theo nhóm / CLB',
              pick: `Nhóm & CLB (từ ${formatVnd(CLUB_PRICE_PER_MEMBER_VND)}/HV)`,
              why: 'Ưu đãi từ 3 người trở lên, có Cổng Giáo viên giao bài & theo dõi lớp.',
            },
          ].map((item) => (
            <div
              key={item.who}
              className="rounded-2xl border p-3.5 space-y-1"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                {item.who}
              </div>
              <div className="text-xs sm:text-sm font-bold" style={{ color: 'var(--accent-text)' }}>
                → {item.pick}
              </div>
              <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                {item.why}
              </p>
            </div>
          ))}
        </section>

        <PricingInteractive />

        <div
          className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0" style={{ color: 'var(--green-text)' }} />
            <span style={{ color: 'var(--text2)' }}>
              <strong>Cam kết minh bạch:</strong> Hoàn tiền 100% trong 7 ngày đầu nếu trải nghiệm không đúng như giới thiệu, hỗ trợ xử lý đơn chuyển khoản nhầm nội dung trong ngày.
            </span>
          </div>
          <Link
            href="/chinh-sach-hoan-tien"
            className="font-semibold underline shrink-0"
            style={{ color: 'var(--accent-text)' }}
          >
            Xem chính sách hoàn tiền →
          </Link>
        </div>

        <section className="space-y-4" aria-labelledby="pricing-faq-heading">
          <div className="space-y-1">
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--wood)' }}
            >
              Giải đáp về gói học &amp; thanh toán
            </p>
            <h2
              id="pricing-faq-heading"
              className="font-serif-display text-2xl sm:text-3xl font-bold"
            >
              Câu hỏi thường gặp về bảng giá
            </h2>
          </div>

          <div className="space-y-3">
            {PRICING_FAQS.map((item) => (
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

        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div
            className="rounded-3xl border p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                <ShieldCheck className="w-4 h-4" />
                Hỗ trợ thanh toán &amp; tư vấn chọn gói nhanh
              </div>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                Thanh toán VietQR một lần — không lưu thẻ, không tự động trừ tiền ngầm. Nếu cần tư vấn gói Lớp Học / CLB hoặc chuyển khoản nhầm nội dung, gửi email ngay về{' '}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline" style={{ color: 'var(--accent-text)' }}>
                  {SUPPORT_EMAIL}
                </a>
                .
              </p>
            </div>
            <Link
              href="/huong-dan"
              className="px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold shrink-0 text-center hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text)' }}
            >
              Xem hướng dẫn 3 phút →
            </Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
