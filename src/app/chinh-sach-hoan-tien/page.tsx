import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Building2, CheckCircle2, RefreshCcw, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import {
  OPERATOR_ADDRESS,
  OPERATOR_HOTLINE,
  OPERATOR_LEGAL_NAME,
  POLICY_EFFECTIVE_DATE,
  SUPPORT_EMAIL,
  SUPPORT_ZALO_OA,
} from '@/lib/app-config';
import { BILLING_SKUS } from '@/lib/billing-catalog';
import { formatVnd } from '@/lib/format';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';

const PRO_QUOTA = PLAN_ENTITLEMENTS.pro.tutorQuotaLimit;
const PRO_QUOTA_25_PCT = Math.floor(PRO_QUOTA * 0.25);

export const metadata: Metadata = {
  title: 'Chính sách thanh toán & hoàn tiền — WordNest',
  description:
    'Quy trình thanh toán VietQR tự động qua PayOS kích hoạt sau 5 giây, xử lý chuyển khoản nhầm nội dung và cam kết hoàn tiền minh bạch trong 7 ngày đầu.',
  alternates: {
    canonical: '/chinh-sach-hoan-tien',
  },
  openGraph: {
    title: 'Chính sách thanh toán & hoàn tiền — WordNest',
    description:
      'Thanh toán VietQR qua PayOS kích hoạt sau 5 giây, không tự động trừ tiền ngầm và cam kết hoàn tiền 100% trong 7 ngày đầu.',
    url: '/chinh-sach-hoan-tien',
    type: 'article',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary',
    title: 'Chính sách thanh toán & hoàn tiền — WordNest',
    description:
      'Thanh toán VietQR kích hoạt tức thì và cam kết hoàn tiền 100% trong 7 ngày đầu tại WordNest.',
  },
};

const SECTIONS = [
  {
    title: '1. Thanh toán VietQR tự động & Kích hoạt tức thì',
    items: [
      `WordNest áp dụng bảng giá niêm yết công khai qua mã VietQR động của cổng PayOS: Tự Học ${formatVnd(BILLING_SKUS.self_study_year.amountVnd)}/năm, Gia Sư Pro ${formatVnd(BILLING_SKUS.pro_month.amountVnd)}/tháng hoặc ${formatVnd(BILLING_SKUS.pro_quarter.amountVnd)}/3 tháng (tương thích mọi ứng dụng ngân hàng tại Việt Nam và ví điện tử hỗ trợ VietQR).`,
      'Ngay sau khi bạn quét mã và chuyển khoản đúng số tiền & nội dung, hệ thống tự động nâng cấp tài khoản trong khoảng 5–15 giây và gửi email biên lai xác nhận tới hộp thư của bạn.',
      'Nếu bạn đang còn ngày sử dụng của cùng hạng gói và mua gia hạn thêm, hệ thống tự động cộng nối tiếp số ngày mới — không bao giờ bị mất ngày cũ.',
    ],
  },
  {
    title: '2. Xử lý khi chuyển khoản nhầm nội dung hoặc chậm nhận gói',
    items: [
      'Hệ thống tự động đối soát đơn hàng treo mỗi 5 phút để tự cứu các giao dịch bị ngân hàng đẩy thông báo trễ.',
      `Trường hợp bạn vô tình sửa sai nội dung chuyển khoản hoặc sau 15 phút tài khoản chưa tự mở gói: hãy gửi ảnh chụp biên lai giao dịch kèm email đăng nhập về ${SUPPORT_EMAIL}. Quản trị viên sẽ kiểm tra sao kê và bật gói thủ công cho bạn trong tối đa 12 giờ làm việc.`,
    ],
  },
  {
    title: '3. Cam kết hoàn tiền 100% trong 7 ngày đầu',
    items: [
      'Bạn được yêu cầu hoàn tiền 100% giá trị gói đã mua trong vòng 07 ngày kể từ ngày thanh toán nếu gặp lỗi kỹ thuật nghiêm trọng từ phía WordNest mà chúng tôi không khắc phục được trong 48 giờ, hoặc nếu tính năng thực tế không đúng với mô tả trên trang Bảng giá.',
      `Điều kiện minh bạch: tài khoản chưa sử dụng quá 25% hạn mức lượt hỏi Cô My của gói Pro (tối đa ${PRO_QUOTA_25_PCT}/${PRO_QUOTA} lượt/tháng) và chưa vi phạm điều khoản chia sẻ tài khoản (quá ${PLAN_ENTITLEMENTS.pro.maxActiveDevices} thiết bị đồng thời) hay sao chép nội dung.`,
      'Đối với các gói kích hoạt theo mã Lớp Học / CLB đại học, việc đổi suất hoặc hoàn phí thực hiện thông qua Ban Chủ Nhiệm CLB nơi bạn đăng ký.',
    ],
  },
  {
    title: '4. Quy trình nhận lại tiền & Giải quyết khiếu nại (3 bước nhanh gọn)',
    items: [
      `Bước 1: Gửi email tới ${SUPPORT_EMAIL} với tiêu đề "Yêu cầu hoàn tiền — [Mã đơn hàng]" từ đúng email tài khoản WordNest.`,
      'Bước 2: Ghi rõ lý do và thông tin số tài khoản ngân hàng chính chủ (Tên ngân hàng · Số tài khoản · Họ tên chủ tài khoản).',
      'Bước 3: WordNest xác nhận trong vòng 24 giờ và chuyển hoàn 100% về tài khoản ngân hàng của bạn trong vòng 02–03 ngày làm việc (không thu thêm phí ẩn).',
    ],
  },
];

export default function RefundPolicyPage() {
  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      data-testid="refund-page"
    >
      <MarketingHeader />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 space-y-8">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
              style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              <span>Cam kết hoàn tiền 100% trong 7 ngày đầu</span>
            </div>
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <span>Hiệu lực từ: {POLICY_EFFECTIVE_DATE}</span>
            </div>
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold tracking-tight">
            Chính sách thanh toán &amp; hoàn tiền
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            WordNest mong muốn bạn nâng cấp gói học với sự an tâm tuyệt đối. Mọi quy định về kích hoạt tự động PayOS, xử lý sự cố chuyển khoản và hoàn tiền đều được trình bày rõ ràng tại đây.
          </p>
          <div
            data-testid="legal-quick-summary"
            className="rounded-2xl border p-5 space-y-2 text-sm sm:text-[15px] leading-relaxed"
            style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--zone-border)' }}
          >
            <div className="font-bold" style={{ color: 'var(--accent-text)' }}>
              Tóm tắt nhanh 3 điểm quan trọng nhất:
            </div>
            <p>1. Thanh toán 1 lần qua VietQR (PayOS), kích hoạt sau 5–15 giây, <strong>không tự gia hạn trừ tiền ngầm</strong>.</p>
            <p>2. <strong>Hoàn tiền 100% trong 7 ngày đầu</strong> (chuyển thẳng về tài khoản ngân hàng trong 2–3 ngày làm việc, 0đ phí ẩn).</p>
            <p>3. Hỗ trợ xử lý nhanh qua <strong>{SUPPORT_ZALO_OA}</strong> hoặc email <strong>{SUPPORT_EMAIL}</strong>.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: '5–15 giây', desc: 'Tự động kích hoạt sau khi quét VietQR' },
            { label: '7 ngày đầu', desc: 'Cam kết hoàn tiền 100% minh bạch' },
            { label: '0đ phí ẩn', desc: 'Không tự động trừ tiền gia hạn lén' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border p-4 text-center space-y-1"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="font-serif-display text-xl font-bold" style={{ color: 'var(--accent-text)' }}>
                {item.label}
              </div>
              <div className="text-xs sm:text-sm" style={{ color: 'var(--text2)' }}>
                {item.desc}
              </div>
            </div>
          ))}
        </div>

        <article
          className="rounded-3xl border p-6 sm:p-10 divide-y shadow-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          {SECTIONS.map((sec) => (
            <section
              key={sec.title}
              className="py-6 first:pt-0 last:pb-0 space-y-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <h2 className="font-serif-display text-lg sm:text-xl font-semibold">{sec.title}</h2>
              <ul
                className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed list-disc pl-5"
                style={{ color: 'var(--text2)' }}
              >
                {sec.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}

          <section
            className="pt-6 space-y-2.5 text-sm sm:text-[15px]"
            style={{ borderColor: 'var(--border)' }}
            aria-label="Thông tin đơn vị tiếp nhận hoàn tiền và khiếu nại"
          >
            <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--text)' }}>
              <Building2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>Thông tin chủ thể vận hành &amp; Tiếp nhận hoàn tiền (Nghị định 52/2013/NĐ-CP)</span>
            </div>
            <ul className="space-y-1.5 leading-relaxed" style={{ color: 'var(--text2)' }}>
              <li><strong>Đơn vị vận hành:</strong> {OPERATOR_LEGAL_NAME}</li>
              <li><strong>Địa chỉ liên hệ:</strong> {OPERATOR_ADDRESS}</li>
              <li><strong>Email tiếp nhận đơn hàng &amp; hoàn tiền:</strong> {SUPPORT_EMAIL}</li>
              <li><strong>Kênh hỗ trợ:</strong> {OPERATOR_HOTLINE}</li>
              <li><strong>Ngày hiệu lực:</strong> {POLICY_EFFECTIVE_DATE}</li>
            </ul>
          </section>
        </article>

        <div
          className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5" style={{ color: 'var(--text2)' }}>
            <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--green-text)' }} />
            <span>Hỗ trợ đơn hàng &amp; hoàn tiền: <strong>{SUPPORT_EMAIL}</strong></span>
          </div>
          <div className="flex items-center gap-4 shrink-0 flex-wrap">
            <Link
              href="/bang-gia"
              className="inline-flex items-center gap-1.5 font-semibold underline shrink-0"
              style={{ color: 'var(--accent-text)' }}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Quay lại Bảng giá</span>
            </Link>
            <Link href="/?app=1" className="font-semibold underline shrink-0" style={{ color: 'var(--text)' }}>
              Vào học miễn phí →
            </Link>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
