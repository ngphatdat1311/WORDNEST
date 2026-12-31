import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Building2, Lock, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import {
  OPERATOR_ADDRESS,
  OPERATOR_DPO_EMAIL,
  OPERATOR_HOTLINE,
  OPERATOR_LEGAL_NAME,
  OPERATOR_LICENSE_INFO,
  OPERATOR_REPRESENTATIVE,
  OPERATOR_TAX_ID,
  POLICY_EFFECTIVE_DATE,
  POLICY_VERSION,
  SUPPORT_EMAIL,
  SUPPORT_ZALO_OA,
} from '@/lib/app-config';

export const metadata: Metadata = {
  title: 'Chính sách bảo mật — WordNest',
  description:
    'Cam kết bảo vệ dữ liệu cá nhân theo Luật Bảo vệ Dữ liệu Cá nhân số 91/2025/QH15 và Nghị định 13/2023/NĐ-CP trên nền tảng tự học tiếng Anh WordNest.',
  alternates: {
    canonical: '/chinh-sach-bao-mat',
  },
  openGraph: {
    title: 'Chính sách bảo mật — WordNest',
    description:
      'Cam kết bảo vệ dữ liệu cá nhân theo Luật 91/2025/QH15 và Nghị định 13/2023/NĐ-CP cho tài khoản, dữ liệu học tập và giao dịch trên WordNest.',
    url: '/chinh-sach-bao-mat',
    type: 'article',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary',
    title: 'Chính sách bảo mật — WordNest',
    description:
      'Minh bạch bảo vệ dữ liệu cá nhân theo Luật 91/2025/QH15 và Nghị định 13/2023/NĐ-CP trên nền tảng tự học tiếng Anh WordNest.',
  },
};

const RETENTION_ROWS = [
  {
    category: 'Mã OTP xác thực email',
    duration: 'Hiệu lực 10 phút (tự dọn khỏi hệ thống sau tối đa 24 giờ).',
  },
  {
    category: 'Phiên đăng nhập & thiết bị hoạt động',
    duration: 'Tối đa 90 ngày (hoặc 12 giờ nếu không chọn ghi nhớ đăng nhập; chấm dứt ngay khi bạn đăng xuất).',
  },
  {
    category: 'Tài khoản, tiến độ học tập & tin nhắn lớp học',
    duration: 'Lưu trữ cho tới khi bạn tự xóa/ẩn danh tài khoản hoặc gửi yêu cầu xóa dữ liệu.',
  },
  {
    category: 'Chứng từ & lịch sử giao dịch thanh toán',
    duration: 'Tối thiểu 10 năm theo quy định của Luật Kế toán và pháp luật thuế (không kèm thông tin thẻ/ngân hàng).',
  },
  {
    category: 'Log bảo mật, thiết bị thu hồi & nhật ký vận hành',
    duration: 'Nhật ký kỹ thuật ngắn hạn 30 ngày; nhật ký sử dụng AI & thiết bị thu hồi 90 ngày; nhật ký kiểm toán bảo mật (audit log) tối đa 180 ngày.',
  },
];

const THIRD_PARTY_PROCESSORS = [
  {
    name: 'Cloudflare (Workers / D1 / R2 / WAF)',
    purpose: 'Cơ sở dữ liệu tài khoản, đồng bộ tiến độ học tập, bảo mật WAF và phân phối tài sản đề thi.',
    data: 'Email, tên hiển thị, mật khẩu đã băm, dữ liệu học tập, địa chỉ IP kỹ thuật, metadata đơn hàng.',
    region: 'Toàn cầu / Singapore / Hoa Kỳ',
  },
  {
    name: 'Vercel',
    purpose: 'Lưu trữ và vận hành ứng dụng web WordNest (Next.js).',
    data: 'Yêu cầu HTTP, địa chỉ IP, header trình duyệt, log lỗi kỹ thuật ngắn hạn.',
    region: 'Toàn cầu / Singapore / Hoa Kỳ',
  },
  {
    name: 'Google LLC (Gemini API & Google OAuth)',
    purpose: 'Đăng nhập Google (tùy chọn), xử lý hỏi đáp Gia sư Cô My, chuyển giọng nói thành chữ (STT) và chấm Nói/Viết.',
    data: 'Email/tên Google (nếu chọn OAuth), nội dung câu hỏi/bài làm hoặc tệp ghi âm tạm thời khi bạn chủ động gửi.',
    region: 'Hoa Kỳ & hạ tầng toàn cầu Google',
  },
  {
    name: 'Resend',
    purpose: 'Gửi email giao dịch tự động (mã OTP 6 số, khôi phục mật khẩu, biên lai xác nhận đơn hàng).',
    data: 'Địa chỉ email người nhận, tiêu đề và nội dung email giao dịch.',
    region: 'Hoa Kỳ / Liên minh Châu Âu (EU)',
  },
  {
    name: 'PayOS',
    purpose: 'Tạo mã VietQR động và đối soát trạng thái thanh toán gói học.',
    data: 'Mã đơn hàng, số tiền, mô tả chuyển khoản, trạng thái giao dịch (không thu thập số thẻ/CVV/mật khẩu ngân hàng).',
    region: 'Việt Nam',
  },
  {
    name: 'Sentry (tùy chọn khi bật giám sát lỗi)',
    purpose: 'Ghi nhận lỗi kỹ thuật để khắc phục sự cố giao diện/máy chủ.',
    data: 'Thông tin lỗi & đường dẫn trang đã được lọc bỏ email, JWT, khóa API và PII.',
    region: 'Hoa Kỳ / Liên minh Châu Âu (EU)',
  },
  {
    name: 'PostHog (tùy chọn khi bật phân tích sản phẩm)',
    purpose: 'Đo lường tổng hợp việc sử dụng tính năng nhằm cải thiện trải nghiệm học tập.',
    data: 'Mã thiết bị ẩn danh ngẫu nhiên, tên sự kiện và URL trang đã lọc bỏ PII.',
    region: 'Hoa Kỳ / Liên minh Châu Âu (EU)',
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
            Chính sách bảo mật dữ liệu
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            WordNest tôn trọng quyền riêng tư của mọi học viên và tuân thủ{' '}
            <strong>Luật Bảo vệ Dữ liệu Cá nhân số 91/2025/QH15 (hiệu lực 01/01/2026)</strong> cùng{' '}
            <strong>Nghị định 13/2023/NĐ-CP</strong>. Bản chính sách này trình bày rõ ràng loại dữ liệu chúng tôi thu thập, mục đích xử lý, thời hạn lưu trữ, các bên thứ ba tiếp nhận dữ liệu và quyền của bạn.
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
            <p>1. WordNest <strong>không bao giờ bán dữ liệu</strong>, không lưu số thẻ ngân hàng và bảo vệ mật khẩu bằng hàm băm một chiều an toàn (scrypt / PBKDF2).</p>
            <p>2. Ghi âm giọng nói chỉ xử lý tạm thời để chuyển chữ/chấm bài rồi hủy; khóa Gemini cá nhân (nếu gắn) chỉ lưu cục bộ trên trình duyệt của bạn.</p>
            <p>3. Bạn có thể tự xuất dữ liệu JSON, tự xóa/ẩn danh tài khoản trong <strong>Hồ sơ &amp; Cài đặt</strong> hoặc liên hệ <strong>{SUPPORT_ZALO_OA}</strong> / <strong>{OPERATOR_DPO_EMAIL}</strong>.</p>
          </div>
        </div>

        <article
          className="rounded-3xl border p-6 sm:p-10 divide-y shadow-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <section className="py-6 first:pt-0 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold">
              1. Phân loại dữ liệu cá nhân cơ bản &amp; nhạy cảm
            </h2>
            <ul className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed list-disc pl-5" style={{ color: 'var(--text2)' }}>
              <li>
                <strong>Dữ liệu cá nhân cơ bản:</strong> địa chỉ email, tên hiển thị, ảnh đại diện (nếu bạn chọn Google OAuth), mật khẩu được bảo vệ bằng <strong>băm một chiều an toàn (scrypt / PBKDF2 kèm muối ngẫu nhiên)</strong> nên ngay cả đội ngũ vận hành cũng không xem được mật khẩu gốc.
              </li>
              <li>
                <strong>Dữ liệu học tập &amp; tương tác:</strong> sổ từ vựng FSRS, điểm thi thử, sổ lỗi sai, bài nghe chép bạn tự lưu, tin nhắn trao đổi trong lớp học/bạn bè và nội dung yêu cầu hỗ trợ để đồng bộ liền mạch giữa các thiết bị.
              </li>
              <li>
                <strong>Dữ liệu lớp học / CLB:</strong> họ tên, email và mã số sinh viên (MSSV) khi giáo viên hoặc Ban Chủ Nhiệm CLB nhập danh sách lớp hợp lệ trên Cổng Giáo viên.
              </li>
              <li>
                <strong>Thông tin thiết bị &amp; kỹ thuật:</strong> loại trình duyệt, hệ điều hành, mã định danh thiết bị phiên đăng nhập (nhằm áp dụng giới hạn 2–3 thiết bị) và địa chỉ IP kỹ thuật (phục vụ chống tấn công/giới hạn tốc độ).
              </li>
              <li>
                <strong>Dữ liệu nhạy cảm &amp; xử lý tạm thời:</strong> (i) <em>Bản ghi âm giọng nói Speaking / nhập giọng nói hỏi Cô My (STT)</em> chỉ được truyền mã hóa để chuyển giọng nói thành văn bản hoặc chấm điểm theo yêu cầu tức thời của bạn, <strong>không lưu trữ lâu dài tệp âm thanh gốc</strong> trên máy chủ WordNest; (ii) <em>Thông tin giao dịch tối thiểu</em> gồm mã đơn hàng, tên gói, số tiền và thời điểm PayOS xác nhận thanh toán — WordNest <strong>không thu thập số thẻ, mã CVV hay mật khẩu ngân hàng</strong>; (iii) <em>Thông tin tài khoản ngân hàng nhận hoàn tiền</em> (chỉ khi bạn chủ động gửi email yêu cầu hoàn tiền) chỉ dùng cho mục đích chuyển hoàn.
              </li>
            </ul>
          </section>

          <section className="py-6 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold">
              2. Thời hạn lưu trữ dữ liệu cụ thể
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--text2)' }}>
              WordNest chỉ lưu giữ dữ liệu trong thời gian cần thiết cho mục đích cung cấp dịch vụ và tuân thủ nghĩa vụ pháp lý:
            </p>
            <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full min-w-[460px] text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
                    <th className="py-3 px-4 font-semibold">Nhóm dữ liệu</th>
                    <th className="py-3 px-4 font-semibold">Thời hạn lưu trữ</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}>
                  {RETENTION_ROWS.map((row) => (
                    <tr key={row.category} style={{ borderColor: 'var(--border)' }}>
                      <td className="py-3 px-4 font-medium align-top" style={{ color: 'var(--text)' }}>
                        {row.category}
                      </td>
                      <td className="py-3 px-4 leading-relaxed">{row.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="py-6 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold">
              3. Bên xử lý dữ liệu thứ ba &amp; Chuyển dữ liệu ra nước ngoài
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--text2)' }}>
              Để vận hành ổn định, an toàn và gửi email giao dịch đúng chuẩn, WordNest hợp tác với các đối tác xử lý dữ liệu uy tín dưới đây. Dữ liệu chỉ được chia sẻ ở mức tối thiểu cần thiết qua kết nối mã hóa HTTPS/TLS; <strong>WordNest cam kết tuyệt đối không bán, cho thuê hay trao đổi dữ liệu cá nhân của học viên cho mục đích quảng cáo.</strong>
            </p>
            <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full min-w-[600px] text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
                    <th className="py-3 px-3.5 font-semibold">Bên thứ ba</th>
                    <th className="py-3 px-3.5 font-semibold">Mục đích xử lý</th>
                    <th className="py-3 px-3.5 font-semibold">Loại dữ liệu tối thiểu</th>
                    <th className="py-3 px-3.5 font-semibold">Quốc gia / Vùng</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}>
                  {THIRD_PARTY_PROCESSORS.map((p) => (
                    <tr key={p.name} style={{ borderColor: 'var(--border)' }}>
                      <td className="py-3 px-3.5 font-medium align-top" style={{ color: 'var(--text)' }}>
                        {p.name}
                      </td>
                      <td className="py-3 px-3.5 leading-relaxed align-top">{p.purpose}</td>
                      <td className="py-3 px-3.5 leading-relaxed align-top">{p.data}</td>
                      <td className="py-3 px-3.5 leading-relaxed align-top whitespace-nowrap">{p.region}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
              Một số đối tác hạ tầng đặt máy chủ bên ngoài Việt Nam (Singapore, Hoa Kỳ, EU). Việc chuyển dữ liệu xuyên biên giới được thực hiện theo đúng nguyên tắc bảo mật tối thiểu và sẽ được lập hồ sơ đánh giá tác động theo Luật 91/2025/QH15 và Nghị định 13/2023/NĐ-CP.
            </p>
          </section>

          <section className="py-6 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold">
              4. Cookie thiết yếu &amp; Khóa Gemini cá nhân trên trình duyệt
            </h2>
            <ul className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed list-disc pl-5" style={{ color: 'var(--text2)' }}>
              <li>
                <strong>Cookie thiết yếu &amp; lưu trữ cục bộ:</strong> WordNest sử dụng cookie xác thực thiết yếu (HttpOnly, SameSite) để giữ phiên đăng nhập an toàn và bộ nhớ cục bộ (localStorage / IndexedDB) để lưu bản nháp bài làm, giao diện sáng/tối và bộ đệm học ngoại tuyến. WordNest <strong>không sử dụng cookie quảng cáo của bên thứ ba</strong>.
              </li>
              <li>
                <strong>Khóa Gemini cá nhân:</strong> Nếu bạn dùng gói Tự Học, Gia Sư Pro hoặc Lớp Học / CLB và chủ động gắn khóa Google Gemini cá nhân, khóa đó được lưu cục bộ trên trình duyệt thiết bị của bạn, không lưu vào bảng công khai, không chia sẻ cho tài khoản khác và có thể xóa bằng một lần bấm trong mục <strong>Hồ sơ &amp; Cài đặt</strong>.
              </li>
              <li>
                <strong>Không gửi thư rác:</strong> Email của bạn chỉ dùng cho mã OTP 6 số, khôi phục mật khẩu, biên lai thanh toán, thông báo điều khoản/bảo mật và bản tin bạn đã chủ động đăng ký nhận.
              </li>
            </ul>
          </section>

          <section className="py-6 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold">
              5. Bảo vệ dữ liệu người dưới 16 tuổi
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--text2)' }}>
              Theo <strong>Điều 20 Nghị định 13/2023/NĐ-CP</strong> và <strong>Luật Bảo vệ Dữ liệu Cá nhân số 91/2025/QH15</strong>, người học dưới 16 tuổi cần có sự đồng ý của cha mẹ hoặc người giám hộ hợp pháp trước khi tạo tài khoản, cung cấp dữ liệu cá nhân hoặc thực hiện thanh toán trên WordNest. Cha mẹ hoặc người giám hộ có quyền liên hệ trực tiếp{' '}
              <a href={`mailto:${OPERATOR_DPO_EMAIL}`} className="underline font-medium" style={{ color: 'var(--accent-text)' }}>
                {OPERATOR_DPO_EMAIL}
              </a>{' '}
              để kiểm tra, rút lại sự đồng ý hoặc yêu cầu xóa ngay tài khoản của người dưới 16 tuổi.
            </p>
          </section>

          <section className="py-6 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold">
              6. Quyền chủ thể dữ liệu, tự xuất JSON &amp; tự xóa tài khoản
            </h2>
            <ul className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed list-disc pl-5" style={{ color: 'var(--text2)' }}>
              <li>
                <strong>Quyền được biết, đồng ý, truy cập &amp; chỉnh sửa:</strong> Bạn có thể xem, cập nhật thông tin tài khoản, quản lý/đăng xuất các thiết bị đang hoạt động và rút lại sự đồng ý bất cứ lúc nào.
              </li>
              <li>
                <strong>Quyền tự xuất dữ liệu cá nhân (JSON):</strong> Trong mục <strong>Hồ sơ &amp; Cài đặt</strong>, bạn có thể chủ động tải về bản sao dữ liệu tài khoản và tiến độ học tập dưới định dạng JSON.
              </li>
              <li>
                <strong>Quyền tự xóa hoặc ẩn danh tài khoản:</strong> Trong mục <strong>Hồ sơ &amp; Cài đặt</strong>, bạn có thể chủ động gửi lệnh xóa/ẩn danh tài khoản (hồ sơ và dữ liệu học tập sẽ bị xóa/ẩn danh; chứng từ thanh toán tối thiểu chỉ được giữ tách biệt nếu pháp luật kế toán bắt buộc lưu trữ 10 năm).
              </li>
              <li>
                <strong>Yêu cầu hỗ trợ qua email &amp; khiếu nại:</strong> Bạn cũng có thể gửi yêu cầu từ đúng email đã đăng ký tới <strong>{OPERATOR_DPO_EMAIL}</strong> — {OPERATOR_LEGAL_NAME} sẽ xác minh và xử lý xóa dữ liệu cá nhân trong vòng tối đa <strong>48 giờ làm việc</strong>.
              </li>
            </ul>
          </section>

          <section
            className="pt-6 space-y-2.5 text-sm sm:text-[15px]"
            style={{ borderColor: 'var(--border)' }}
            aria-label="Chủ thể kiểm soát dữ liệu cá nhân và DPO"
          >
            <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--text)' }}>
              <Building2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>Chủ thể kiểm soát dữ liệu &amp; Đầu mối bảo vệ dữ liệu (DPO)</span>
            </div>
            <ul className="space-y-1.5 leading-relaxed" style={{ color: 'var(--text2)' }}>
              <li><strong>Đơn vị kiểm soát dữ liệu:</strong> {OPERATOR_LEGAL_NAME}</li>
              <li><strong>Mã số thuế / ĐKKD:</strong> {OPERATOR_TAX_ID || 'Đang cập nhật theo hồ sơ đăng ký chính thức'}</li>
              {OPERATOR_LICENSE_INFO && (
                <li><strong>Thông tin giấy phép / ĐKKD:</strong> {OPERATOR_LICENSE_INFO}</li>
              )}
              <li><strong>Người đại diện:</strong> {OPERATOR_REPRESENTATIVE || 'Đang cập nhật theo hồ sơ đăng ký chính thức'}</li>
              <li><strong>Địa chỉ liên hệ:</strong> {OPERATOR_ADDRESS}</li>
              <li>
                <strong>Đầu mối bảo vệ dữ liệu (DPO):</strong>{' '}
                <a href={`mailto:${OPERATOR_DPO_EMAIL}`} className="underline" style={{ color: 'var(--accent-text)' }}>
                  {OPERATOR_DPO_EMAIL}
                </a>
              </li>
              <li><strong>Kênh hỗ trợ &amp; khiếu nại:</strong> {OPERATOR_HOTLINE}</li>
              <li><strong>Email hỗ trợ chung:</strong> {SUPPORT_EMAIL}</li>
              <li><strong>Ngày hiệu lực / Phiên bản:</strong> {POLICY_EFFECTIVE_DATE} ({POLICY_VERSION})</li>
            </ul>
          </section>
        </article>

        <div
          className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5" style={{ color: 'var(--text2)' }}>
            <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>Mọi yêu cầu bảo mật dữ liệu, vui lòng gửi về <strong>{OPERATOR_DPO_EMAIL}</strong>.</span>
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
