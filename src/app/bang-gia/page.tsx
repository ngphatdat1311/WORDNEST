import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { EarlyBirdWaitlistCard } from '@/components/marketing/EarlyBirdWaitlistCard';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { PricingInteractive } from '@/components/marketing/PricingInteractive';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';

export const metadata: Metadata = {
  title: 'Bảng giá các gói học TOEIC — WordNest',
  description:
    `So sánh minh bạch 4 gói học WordNest: ${PLAN_ENTITLEMENTS.free.shortLabel} ${PLAN_ENTITLEMENTS.free.priceText}, ${PLAN_ENTITLEMENTS.self_study.shortLabel} ${PLAN_ENTITLEMENTS.self_study.priceText}, ${PLAN_ENTITLEMENTS.pro.shortLabel} kèm Cô My 1-1 và gói Lớp Học / CLB sinh viên. Thanh toán VietQR kích hoạt sau 5 giây.`,
};

export default function PricingPage() {
  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      data-testid="pricing-page"
    >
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

        <PricingInteractive />

        <div
          className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0" style={{ color: 'var(--green)' }} />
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

        <EarlyBirdWaitlistCard source="bang_gia" />
      </main>

      <MarketingFooter />
    </div>
  );
}
