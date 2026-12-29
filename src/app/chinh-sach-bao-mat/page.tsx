import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Building2, Lock, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import {
  OPERATOR_ADDRESS,
  OPERATOR_HOTLINE,
  OPERATOR_LEGAL_NAME,
  POLICY_EFFECTIVE_DATE,
  SUPPORT_EMAIL,
  SUPPORT_ZALO_OA,
} from '@/lib/app-config';

export const metadata: Metadata = {
  title: 'Chính sách bảo mật — WordNest',
  description:
    'Cam kết bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP cho dữ liệu học tập, email đăng nhập và khóa Gemini cá nhân trên nền tảng tự học tiếng Anh WordNest.',
  alternates: {
    canonical: '/chinh-sach-bao-mat',
  },
  openGraph: {
    title: 'Chính sách bảo mật — WordNest',
    description:
      'Cam kết bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP cho tài khoản, dữ liệu học tập và khóa Gemini cá nhân trên WordNest.',
    url: '/chinh-sach-bao-mat',
    type: 'article',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary',
    title: 'Chính sách bảo mật — WordNest',
    description:
      'Minh bạch bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP trên nền tảng tự học tiếng Anh WordNest.',
  },
};

const SECTIONS = [
  {
    title: '1. Dữ liệu WordNest thu thập (tối thiểu để bạn học mượt)',
    items: [
      'Thông tin tài khoản cơ bản: địa chỉ email, tên hiển thị, mật khẩu đã được mã hóa một chiều bằng thuật toán scrypt (kèm muối ngẫu nhiên — ngay cả đội ngũ vận hành cũng không xem được mật khẩu gốc của bạn).',
      'Dữ liệu học tập cá nhân: danh sách từ vựng FSRS, điểm thi thử, sổ lỗi sai, lịch sử hoàn thành lộ trình và các bài nghe chép bạn tự lưu để đồng bộ giữa máy tính và điện thoại.',
      'Thông tin giao dịch tối thiểu khi nâng cấp gói: mã đơn hàng, tên gói, số tiền và thời điểm PayOS xác nhận thanh toán. WordNest KHÔNG lưu số thẻ ngân hàng hay mật khẩu ngân hàng của bạn.',
    ],
  },
  {
    title: '2. Cookie thiết yếu, lưu trữ trình duyệt & xử lý AI bên thứ ba',
    items: [
      'Cookie thiết yếu & lưu trữ cục bộ: WordNest sử dụng cookie xác thực thiết yếu (HttpOnly, SameSite) để giữ phiên đăng nhập an toàn và bộ nhớ cục bộ (localStorage / IndexedDB) để lưu bản nháp bài làm, giao diện sáng/tối và bộ đệm học ngoại tuyến. WordNest KHÔNG dùng cookie theo dõi quảng cáo của bên thứ ba.',
      'Đối tác hạ tầng & AI: Tiến độ học tập được đồng bộ qua hạ tầng bảo mật Cloudflare (Workers / D1 / R2). Khi bạn chủ động hỏi Gia sư Cô My hoặc chấm Speaking/Writing, nội dung câu hỏi/bài làm được truyền mã hóa HTTPS tới Google Gemini API để suy luận phản hồi.',
      'Khóa Gemini cá nhân: Nếu bạn dùng gói Tự Học, Gia Sư Pro hoặc Lớp Học / CLB và tự gắn khóa Google Gemini cá nhân, khóa đó được lưu cục bộ trên trình duyệt thiết bị của bạn, không lưu vào bảng công khai, không chia sẻ với tài khoản khác và có thể xóa chỉ bằng 1 bấm nút trong mục Hồ sơ & Cài đặt.',
    ],
  },
  {
    title: '3. Cam kết không bán dữ liệu & không gửi thư rác',
    items: [
      'WordNest tuyệt đối không bán, cho thuê hay trao đổi email và dữ liệu học tập của học viên với bên thứ ba cho mục đích quảng cáo.',
      'Email của bạn chỉ được dùng cho: mã OTP xác thực 6 số, biên lai nâng cấp gói, khôi phục mật khẩu và thông báo cập nhật kho đề mới (nếu bạn đăng ký nhận tin).',
    ],
  },
  {
    title: '4. Quyền của chủ thể dữ liệu theo Nghị định 13/2023/NĐ-CP',
    items: [
      'Quyền được biết, đồng ý, truy cập & chỉnh sửa: Bạn có thể xem, cập nhật thông tin tài khoản và xuất sao lưu toàn bộ tiến độ học về file JSON bất cứ lúc nào.',
      'Quản lý thiết bị & rút lại sự đồng ý: Bạn có thể xem và chủ động đăng xuất thiết bị còn lại ngay trong mục Hồ sơ & Cài đặt.',
      `Quyền yêu cầu xóa dữ liệu vĩnh viễn & khiếu nại: Gửi yêu cầu từ email đã đăng ký tới ${SUPPORT_EMAIL} — đơn vị chịu trách nhiệm xử lý dữ liệu cá nhân (${OPERATOR_LEGAL_NAME}) sẽ tiếp nhận và xóa sạch toàn bộ dữ liệu cá nhân của bạn trong vòng tối đa 48 giờ làm việc.`,
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      data-testid="privacy-page"
    >
      <MarketingHeader />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 space-y-8">
        <div className="space-y-3">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Hiệu lực từ: {POLICY_EFFECTIVE_DATE}</span>
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold tracking-tight">
            Chính sách bảo mật dữ liệu
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            WordNest tôn trọng quyền riêng tư của mọi học viên và tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân. Bản chính sách này giải thích bằng ngôn ngữ dễ hiểu cách chúng tôi bảo vệ email, mật khẩu và toàn bộ quá trình học của bạn.
          </p>

          {/* 3-line Quick Summary Box (UX-602) */}
          <div
            data-testid="legal-quick-summary"
            className="rounded-2xl border p-5 space-y-2 text-sm sm:text-[15px] leading-relaxed"
            style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--zone-border)' }}
          >
            <div className="font-bold" style={{ color: 'var(--accent-text)' }}>
              Tóm tắt nhanh 3 điểm quan trọng nhất:
            </div>
            <p>1. WordNest <strong>không bao giờ bán dữ liệu</strong>, không lưu số thẻ ngân hàng và mã hóa mật khẩu một chiều an toàn.</p>
            <p>2. Khóa Gemini cá nhân chỉ lưu cục bộ trên trình duyệt của bạn, không chia sẻ cho bên thứ ba nào khác.</p>
            <p>3. Bạn có quyền yêu cầu xuất hoặc xóa toàn bộ dữ liệu bất cứ lúc nào qua <strong>{SUPPORT_ZALO_OA}</strong> hoặc <strong>{SUPPORT_EMAIL}</strong>.</p>
          </div>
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
            aria-label="Đơn vị chịu trách nhiệm xử lý dữ liệu cá nhân"
          >
            <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--text)' }}>
              <Building2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>Đơn vị kiểm soát &amp; xử lý dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP)</span>
            </div>
            <ul className="space-y-1.5 leading-relaxed" style={{ color: 'var(--text2)' }}>
              <li><strong>Chủ thể vận hành:</strong> {OPERATOR_LEGAL_NAME}</li>
              <li><strong>Địa chỉ liên hệ:</strong> {OPERATOR_ADDRESS}</li>
              <li><strong>Đầu mối tiếp nhận yêu cầu bảo vệ dữ liệu:</strong> {SUPPORT_EMAIL}</li>
              <li><strong>Kênh hỗ trợ &amp; khiếu nại:</strong> {OPERATOR_HOTLINE}</li>
              <li><strong>Ngày hiệu lực:</strong> {POLICY_EFFECTIVE_DATE}</li>
            </ul>
          </section>
        </article>

        <div
          className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5" style={{ color: 'var(--text2)' }}>
            <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>Mọi thắc mắc về bảo mật, vui lòng gửi về <strong>{SUPPORT_EMAIL}</strong>.</span>
          </div>
          <div className="flex items-center gap-4 shrink-0 flex-wrap">
            <Link href="/dieu-khoan" className="font-semibold underline" style={{ color: 'var(--accent-text)' }}>
              Điều khoản sử dụng
            </Link>
            <Link href="/chinh-sach-hoan-tien" className="font-semibold underline" style={{ color: 'var(--accent-text)' }}>
              Hoàn tiền
            </Link>
            <Link href="/?app=1" className="font-semibold underline" style={{ color: 'var(--text)' }}>
              Vào học miễn phí →
            </Link>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
