import React from 'react';
import type { Metadata } from 'next';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { PricingInteractive } from '@/components/marketing/PricingInteractive';

export const metadata: Metadata = {
  title: 'Bảng giá các gói học — WordNest',
  description:
    'So sánh minh bạch 4 gói học WordNest: Trải Nghiệm miễn phí, Tự Học cả năm, Gia Sư Pro kèm Cô My 1-1 và gói Lớp Học / CLB sinh viên.',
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
            Minh bạch · Chi phí sinh viên
          </p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold tracking-tight">
            Chọn gói phù hợp với nhịp tự học của bạn
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            Bắt đầu miễn phí để dùng thử trọn vẹn cách học, chỉ nâng cấp khi bạn thấy thực sự hợp với mình. Thanh toán chuyển khoản QR tự động kích hoạt trong vài giây.
          </p>
        </div>

        <PricingInteractive />
      </main>

      <MarketingFooter />
    </div>
  );
}
