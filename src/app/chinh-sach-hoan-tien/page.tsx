import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { CheckCircle2, RefreshCcw, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { SUPPORT_EMAIL } from '@/lib/app-config';

export const metadata: Metadata = {
  title: 'Chính sách thanh toán & hoàn tiền — WordNest',
  description:
    'Quy trình thanh toán VietQR tự động qua PayOS kích hoạt sau 5 giây, xử lý chuyển khoản nhầm nội dung và cam kết hoàn tiền minh bạch trong 7 ngày đầu.',
};

const SECTIONS = [
  {
    title: '1. Thanh toán VietQR tự động & Kích hoạt tức thì',
    items: [
      'WordNest hỗ trợ thanh toán chuyển khoản ngân hàng qua mã VietQR động của cổng PayOS (tương thích mọi ứng dụng ngân hàng tại Việt Nam và ví điện tử hỗ trợ VietQR).',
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
      'Điều kiện minh bạch: tài khoản chưa sử dụng quá 25% hạn mức lượt hỏi Cô My của gói Pro và chưa vi phạm điều khoản chia sẻ tài khoản/sao chép nội dung.',
      'Đối với các gói kích hoạt theo mã Lớp Học / CLB đại học, việc đổi suất hoặc hoàn phí thực hiện thông qua Ban Chủ Nhiệm CLB nơi bạn đăng ký.',
    ],
  },
  {
    title: '4. Quy trình nhận lại tiền (3 bước nhanh gọn)',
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
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
            style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
          >
            <RefreshCcw className="w-3.5 h-3.5" />
            <span>Cam kết hoàn tiền 100% trong 7 ngày đầu</span>
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold tracking-tight">
            Chính sách thanh toán &amp; hoàn tiền
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            WordNest mong muốn bạn nâng cấp gói học với sự an tâm tuyệt đối. Mọi quy định về kích hoạt tự động PayOS, xử lý sự cố chuyển khoản và hoàn tiền đều được trình bày rõ ràng tại đây.
          </p>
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
              <div className="text-xs" style={{ color: 'var(--text2)' }}>
                {item.desc}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-5">
          {SECTIONS.map((sec) => (
            <section
              key={sec.title}
              className="rounded-2xl border p-5 sm:p-6 space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <h2 className="font-serif-display text-lg sm:text-xl font-semibold">{sec.title}</h2>
              <ul className="space-y-2 text-xs sm:text-sm leading-relaxed list-disc pl-5" style={{ color: 'var(--text2)' }}>
                {sec.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div
          className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5" style={{ color: 'var(--text2)' }}>
            <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--green)' }} />
            <span>Hỗ trợ đơn hàng &amp; hoàn tiền: <strong>{SUPPORT_EMAIL}</strong></span>
          </div>
          <Link
            href="/bang-gia"
            className="inline-flex items-center gap-1.5 font-semibold underline shrink-0"
            style={{ color: 'var(--accent-text)' }}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Quay lại Bảng giá</span>
          </Link>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
