import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { FileCode2, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import {
  COPYRIGHT_YEAR,
  OPERATOR_LEGAL_NAME,
  POLICY_EFFECTIVE_DATE,
  POLICY_VERSION,
  SUPPORT_EMAIL,
} from '@/lib/app-config';

export const metadata: Metadata = {
  title: 'Giấy phép & Bản quyền mã nguồn mở — WordNest',
  description:
    'Thông tin bản quyền phần mềm độc quyền của WordNest và bảng ghi nhận các thư viện mã nguồn mở, phông chữ và tài nguyên bên thứ ba đang sử dụng.',
  alternates: {
    canonical: '/giay-phep',
  },
  openGraph: {
    title: 'Giấy phép & Bản quyền mã nguồn mở — WordNest',
    description:
      'Bản quyền độc quyền WordNest (All Rights Reserved) cùng danh sách ghi nhận giấy phép các thư viện mã nguồn mở (MIT, ISC, Apache-2.0, OFL, LGPL, CC).',
    url: '/giay-phep',
    type: 'article',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary',
    title: 'Giấy phép & Bản quyền mã nguồn mở — WordNest',
    description:
      'Thông tin bản quyền độc quyền WordNest và ghi nhận giấy phép các thành phần mã nguồn mở.',
  },
};

const OSS_ATTRIBUTIONS = [
  {
    name: 'Next.js',
    license: 'MIT',
    usage: 'Framework ứng dụng Web full-stack (SSR/SSG/API Routes).',
  },
  {
    name: 'React',
    license: 'MIT',
    usage: 'Thư viện xây dựng giao diện người dùng.',
  },
  {
    name: 'Zustand',
    license: 'MIT',
    usage: 'Quản lý trạng thái ứng dụng gọn nhẹ phía trình duyệt.',
  },
  {
    name: 'Framer Motion',
    license: 'MIT',
    usage: 'Hoạt ảnh giao diện mượt mà, tôn trọng tùy chọn giảm chuyển động.',
  },
  {
    name: 'Lucide React',
    license: 'ISC',
    usage: 'Bộ biểu tượng giao diện vector đồng bộ.',
  },
  {
    name: 'pdfjs-dist',
    license: 'Apache-2.0',
    usage: 'Hỗ trợ đọc và hiển thị tài liệu PDF trong môi trường học tập.',
  },
  {
    name: 'canvas-confetti',
    license: 'ISC',
    usage: 'Hiệu ứng chúc mừng gọn nhẹ khi hoàn thành bài thi hoặc vượt chặng.',
  },
  {
    name: 'qrcode',
    license: 'MIT',
    usage: 'Tạo mã QR phục vụ thanh toán VietQR và bảo mật xác thực hai lớp (TOTP).',
  },
  {
    name: 'ws',
    license: 'MIT',
    usage: 'Kết nối WebSocket phía máy chủ cho tác vụ phát âm tổng hợp giọng nói.',
  },
  {
    name: 'node-edge-tts',
    license: 'MIT',
    usage: 'Tổng hợp giọng nói (Text-to-Speech) phía máy chủ cho phát âm từ vựng và giọng giảng dự phòng.',
  },
  {
    name: 'Electron',
    license: 'MIT',
    usage: 'Nền tảng đóng gói ứng dụng máy tính để bàn (Windows, macOS, Linux).',
  },
  {
    name: 'electron-updater',
    license: 'MIT',
    usage: 'Cơ chế kiểm tra và cập nhật phiên bản an toàn cho ứng dụng Desktop.',
  },
  {
    name: 'caniuse-lite',
    license: 'CC-BY-4.0',
    usage: 'Dữ liệu tương thích trình duyệt phục vụ quá trình biên dịch.',
  },
  {
    name: 'Noto Sans / Inter / Lora',
    license: 'SIL OFL 1.1',
    usage: 'Bộ phông chữ hiển thị văn bản tiếng Việt và tiếng Anh trên toàn nền tảng.',
  },
  {
    name: 'sharp / libvips',
    license: 'LGPL-3.0-or-later',
    usage: 'Xử lý và tối ưu ảnh — liên kết động trên bản Web build.',
  },
  {
    name: 'Wiktionary / Free Dictionary API',
    license: 'CC BY-SA 4.0',
    usage:
      'Chỉ dùng tham khảo tra cứu động theo yêu cầu người học; tách biệt hoàn toàn khỏi kho từ vựng độc quyền của WordNest.',
  },
];

export default function LicensesPage() {
  return (
    <div
      className="min-h-dvh flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      data-testid="licenses-page"
    >
      <MarketingHeader />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 space-y-8">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Hiệu lực từ: {POLICY_EFFECTIVE_DATE}</span>
            </div>
            <div
              className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium"
              style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
            >
              <span>Phiên bản: {POLICY_VERSION}</span>
            </div>
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold tracking-tight">
            Giấy phép &amp; Bản quyền mã nguồn mở
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            Trang này công bố quyền sở hữu trí tuệ độc quyền đối với phần mềm và nội dung học tập của WordNest, đồng thời ghi nhận đầy đủ các thư viện mã nguồn mở, phông chữ và tài nguyên bên thứ ba đang được sử dụng.
          </p>
        </div>

        <article
          className="rounded-3xl border p-6 sm:p-10 divide-y shadow-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <section className="py-6 first:pt-0 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold">
              1. Bản quyền phần mềm độc quyền WordNest (All Rights Reserved)
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed font-medium" style={{ color: 'var(--text)' }}>
              Copyright © {COPYRIGHT_YEAR} WordNest ({OPERATOR_LEGAL_NAME}). All Rights Reserved.
            </p>
            <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--text2)' }}>
              Ngoại trừ các thành phần bên thứ ba được liệt kê trong Mục 2 dưới đây, toàn bộ mã nguồn, thiết kế giao diện, kho đề thi độc quyền, câu hỏi, đáp án, lời giải chi tiết, bản thu âm, hình ảnh minh họa, kho từ vựng biên soạn riêng và tài liệu đi kèm thuộc quyền sở hữu độc quyền của WordNest. Nghiêm cấm sao chép, chỉnh sửa, phân phối lại, trích xuất tự động (scraping), đảo ngược mã nguồn hoặc sử dụng cho mục đích thương mại khi chưa có văn bản chấp thuận trước từ WordNest.
            </p>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text3)' }}>
              TOEIC® là nhãn hiệu đã đăng ký của ETS; IELTS® thuộc British Council, IDP và Cambridge. WordNest là nền tảng tự học độc lập, không liên kết hoặc được các tổ chức khảo thí nêu trên bảo trợ.
            </p>
          </section>

          <section className="py-6 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2">
              <FileCode2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <h2 className="font-serif-display text-lg sm:text-xl font-semibold">
                2. Ghi nhận thư viện mã nguồn mở &amp; tài nguyên bên thứ ba
              </h2>
            </div>
            <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--text2)' }}>
              WordNest trân trọng cộng đồng mã nguồn mở và tuân thủ điều khoản giấy phép tương ứng của từng thành phần sau:
            </p>
            <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full min-w-[520px] text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
                    <th className="py-3 px-4 font-semibold">Thư viện / Tài nguyên</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Giấy phép</th>
                    <th className="py-3 px-4 font-semibold">Phạm vi sử dụng &amp; Lưu ý</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}>
                  {OSS_ATTRIBUTIONS.map((item) => (
                    <tr key={item.name} style={{ borderColor: 'var(--border)' }}>
                      <td className="py-3 px-4 font-medium align-top" style={{ color: 'var(--text)' }}>
                        {item.name}
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap font-mono text-[11.5px] sm:text-xs">
                        {item.license}
                      </td>
                      <td className="py-3 px-4 leading-relaxed align-top">{item.usage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="pt-6 space-y-2.5 text-sm sm:text-[15px]" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold">
              3. Liên hệ về bản quyền &amp; yêu cầu tuân thủ giấy phép
            </h2>
            <p className="leading-relaxed" style={{ color: 'var(--text2)' }}>
              Nếu bạn phát hiện thông tin ghi nhận giấy phép cần cập nhật hoặc có câu hỏi liên quan đến quyền sở hữu trí tuệ / hợp tác thương mại, vui lòng liên hệ trực tiếp qua email{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="underline font-medium" style={{ color: 'var(--accent-text)' }}>
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </section>
        </article>

        <div
          className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <span style={{ color: 'var(--text2)' }}>
            Xem thêm các cam kết pháp lý và quyền riêng tư của WordNest:
          </span>
          <div className="flex items-center gap-4 shrink-0 flex-wrap">
            <Link href="/chinh-sach-bao-mat" className="font-semibold underline" style={{ color: 'var(--accent-text)' }}>
              Chính sách bảo mật
            </Link>
            <Link href="/dieu-khoan" className="font-semibold underline" style={{ color: 'var(--accent-text)' }}>
              Điều khoản sử dụng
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
