import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { FileText, Scale } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { SUPPORT_EMAIL } from '@/lib/app-config';

export const metadata: Metadata = {
  title: 'Điều khoản sử dụng — WordNest',
  description:
    'Quy định minh bạch về quyền sử dụng tài khoản, giới hạn 2 thiết bị, bản quyền kho Đề Thực Chiến TOEIC độc quyền và sử dụng hợp lý trên WordNest.',
};

const SECTIONS = [
  {
    title: '1. Phạm vi dịch vụ & Tài khoản cá nhân',
    items: [
      'WordNest cung cấp nền tảng tự học tiếng Anh trực tuyến (từ vựng FSRS v5, Kho Đề Thực Chiến TOEIC, Ngân hàng Tự lắp đề, Luyện nghe chép và Gia sư AI Cô My).',
      'Mỗi tài khoản WordNest được cấp riêng cho 01 học viên cá nhân. Để đảm bảo trải nghiệm ổn định và chống chia sẻ tài khoản đại trà, mỗi tài khoản được đăng nhập đồng thời tối đa trên 02 thiết bị (ví dụ: 01 máy tính + 01 điện thoại). Khi đăng nhập máy thứ 3, thiết bị cũ nhất sẽ tự động đăng xuất.',
      `Bạn có trách nhiệm bảo mật mật khẩu của mình và thông báo ngay cho ${SUPPORT_EMAIL} nếu phát hiện truy cập trái phép.`,
    ],
  },
  {
    title: '2. Bản quyền nội dung & Kho Đề Thực Chiến WordNest',
    items: [
      'Toàn bộ 5 Bộ Đề Thực Chiến TOEIC (1.000 câu hỏi, 1.000 lời giải tiếng Việt, 30 ảnh Part 1, 5 bộ Audio 4 giọng), 300+ câu Ngân hàng Đi chợ và 2.000+ thẻ từ vựng biên soạn sẵn là tài sản trí tuệ độc quyền của WordNest.',
      'Học viên được toàn quyền sử dụng để học tập cá nhân trên hệ thống, nhưng không được sao chép hàng loạt, thu thập tự động (crawl/scrape), bán lại hoặc phát tán công khai bộ đề dưới mục đích thương mại khi chưa có văn bản đồng ý của WordNest.',
    ],
  },
  {
    title: '3. Hạn mức sử dụng hợp lý với Gia sư 1-1 Cô My',
    items: [
      'Gói Trải Nghiệm miễn phí gồm 3 lượt hỏi Cô My mỗi ngày; gói Gia Sư Pro và Lớp Học / CLB gồm 600 lượt hỏi Cô My mỗi tháng (200 lượt đầu sử dụng giọng Aoede cao cấp, 400 lượt tiếp theo tự chuyển mượt sang giọng Hoài My rõ nét).',
      'Khi sử dụng hết hạn mức tháng của gói Pro, học viên vẫn có thể tiếp tục dùng trọn vẹn 100% kho đề, 1.000 lời giải tĩnh 0đ hoặc tự gắn khóa Google Gemini cá nhân để hỏi thêm không gián đoạn.',
      'Nghiêm cấm mọi hành vi dùng công cụ tự động tấn công hoặc spam API nhằm làm ảnh hưởng tới học viên khác.',
    ],
  },
  {
    title: '4. Cập nhật dịch vụ & Giải quyết khiếu nại',
    items: [
      'WordNest liên tục bổ sung bộ đề mới và nâng cấp giao diện mà không làm mất tiến độ đã học của bạn. Mọi thay đổi quan trọng về điều khoản sẽ được thông báo trước ít nhất 07 ngày qua email hoặc trên giao diện ứng dụng.',
      `Mọi khiếu nại hoặc góp ý về câu hỏi, tính năng hay thanh toán đều được tiếp nhận trực tiếp qua email ${SUPPORT_EMAIL} và phản hồi trong vòng 24 giờ.`,
    ],
  },
];

export default function TermsPage() {
  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      data-testid="terms-page"
    >
      <MarketingHeader />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 space-y-8">
        <div className="space-y-3">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Hiệu lực từ: 26/12/2026</span>
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold tracking-tight">
            Điều khoản sử dụng WordNest
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            Khi đăng ký và sử dụng WordNest, bạn đồng ý với các nguyên tắc rõ ràng, công bằng dưới đây nhằm bảo vệ quyền lợi chung của cả cộng đồng học viên.
          </p>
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
            <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>Cần giải đáp thêm? Liên hệ <strong>{SUPPORT_EMAIL}</strong>.</span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Link href="/chinh-sach-bao-mat" className="font-semibold underline" style={{ color: 'var(--accent-text)' }}>
              Bảo mật dữ liệu
            </Link>
            <Link href="/chinh-sach-hoan-tien" className="font-semibold underline" style={{ color: 'var(--accent-text)' }}>
              Hoàn tiền
            </Link>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
