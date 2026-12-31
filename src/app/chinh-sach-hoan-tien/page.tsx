import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Building2, CheckCircle2, RefreshCcw, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import {
  MOIT_NOTIFICATION_URL,
  OPERATOR_ADDRESS,
  OPERATOR_HOTLINE,
  OPERATOR_LEGAL_NAME,
  OPERATOR_LICENSE_INFO,
  OPERATOR_REPRESENTATIVE,
  OPERATOR_TAX_ID,
  POLICY_EFFECTIVE_DATE,
  POLICY_VERSION,
  SUPPORT_EMAIL,
  SUPPORT_SLA_COMPLAINT,
  SUPPORT_SLA_REFUND_TRANSFER,
  SUPPORT_SLA_WRONG_TRANSFER,
  SUPPORT_ZALO_OA,
} from '@/lib/app-config';
import { BILLING_SKUS } from '@/lib/billing-catalog';
import { formatVnd } from '@/lib/format';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';

const PRO_QUOTA = PLAN_ENTITLEMENTS.pro.tutorQuotaLimit;
const PRO_QUOTA_25_PCT = Math.floor(PRO_QUOTA * 0.25);
const PRO_SW_QUOTA = PLAN_ENTITLEMENTS.pro.swGradeLimit;
const PRO_SW_REFUND_LIMIT = Math.max(1, Math.ceil(PRO_SW_QUOTA * 0.25));
const HAS_SAFE_MOIT_URL = /^https?:\/\//i.test(MOIT_NOTIFICATION_URL);

export const metadata: Metadata = {
  title: 'Chính sách thanh toán & hoàn tiền — WordNest',
  description:
    'Quy trình thanh toán VietQR tự động qua PayOS (mã QR 15 phút), quy tắc đổi hạng gói, xử lý chuyển khoản nhầm và hoàn tiền 100% trong 7 ngày đầu theo điều kiện minh bạch.',
  alternates: {
    canonical: '/chinh-sach-hoan-tien',
  },
  openGraph: {
    title: 'Chính sách thanh toán & hoàn tiền — WordNest',
    description:
      'Thanh toán VietQR qua PayOS kích hoạt sau 5–15 giây, không tự gia hạn trừ tiền ngầm và hoàn tiền 100% trong 7 ngày đầu theo điều kiện minh bạch.',
    url: '/chinh-sach-hoan-tien',
    type: 'article',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary',
    title: 'Chính sách thanh toán & hoàn tiền — WordNest',
    description:
      'Thanh toán VietQR kích hoạt tức thì, quy tắc đổi hạng gói rõ ràng và hoàn tiền 100% trong 7 ngày đầu theo điều kiện minh bạch.',
  },
};

const SECTIONS = [
  {
    title: '1. Thanh toán VietQR tự động & Kích hoạt tức thì',
    items: [
      `WordNest áp dụng bảng giá niêm yết công khai qua mã VietQR động của cổng PayOS: Tự Học ${formatVnd(BILLING_SKUS.self_study_year.amountVnd)}/năm, Gia Sư Pro ${formatVnd(BILLING_SKUS.pro_month.amountVnd)}/tháng hoặc ${formatVnd(BILLING_SKUS.pro_quarter.amountVnd)}/3 tháng (tương thích mọi ứng dụng ngân hàng tại Việt Nam và ví điện tử hỗ trợ VietQR).`,
      'Ngay sau khi bạn quét mã và chuyển khoản đúng số tiền & nội dung, hệ thống tự động nâng cấp tài khoản trong khoảng 5–15 giây và gửi email biên nhận xác nhận tới hộp thư của bạn (không lưu thẻ và không tự gia hạn trừ tiền ngầm).',
      'Khi bạn cần đối chiếu giao dịch hoặc không thấy email biên nhận (kể cả trong mục Thư rác/Spam), vui lòng gửi mã đơn hàng kèm email tài khoản về bộ phận hỗ trợ.',
    ],
  },
  {
    title: '2. Gia hạn cùng hạng gói vs. Chuyển đổi khác hạng gói & Mã CLB',
    items: [
      'Gia hạn cùng hạng gói: Nếu bạn đang còn hạn và mua gia hạn thêm đúng cùng hạng gói (ví dụ: Gia Sư Pro mua thêm 1 tháng hoặc 3 tháng; Tự Học gia hạn Tự Học), hệ thống tự động cộng nối tiếp số ngày mới vào cuối thời hạn hiện tại — không bao giờ mất ngày cũ.',
      'Chuyển đổi khác hạng gói hoặc nhập mã CLB khi đang còn hạn: Nếu bạn đang còn ngày sử dụng ở một hạng gói (ví dụ: Tự Học) và chủ động chuyển sang hạng gói khác (ví dụ: Gia Sư Pro, Lớp Học / CLB hoặc ngược lại) hoặc kích hoạt mã Lớp Học / CLB, thời hạn của hạng gói mới sẽ được tính mới từ ngày kích hoạt và KHÔNG cộng dồn ngày còn lại của gói cũ.',
      `Cảnh báo xác nhận trước khi thanh toán: Hệ thống luôn hiển thị rõ số ngày còn lại của gói hiện tại và yêu cầu bạn tích/xác nhận đồng ý trước khi tạo mã VietQR hoặc kích hoạt mã CLB. Nếu gói cũ còn nhiều ngày, bạn nên chờ gần hết hạn rồi mới đổi hạng gói hoặc nhắn ${SUPPORT_EMAIL} để được tư vấn.`,
    ],
  },
  {
    title: '3. Thời hạn mã VietQR (15 phút), Tự hủy đơn treo (72 giờ) & Chuyển khoản nhầm',
    items: [
      'Mỗi mã VietQR động của PayOS có hiệu lực trong vòng 15 phút kể từ thời điểm tạo đơn. Vui lòng hoàn tất chuyển khoản trước khi mã hết hạn để được kích hoạt tự động.',
      'Hệ thống tự động đối soát đơn hàng chờ mỗi 5 phút nhằm tự động kích hoạt các giao dịch bị ngân hàng đẩy thông báo trễ. Các đơn hàng quá hạn chưa ghi nhận thanh toán sẽ được tự động hủy/đóng sau 72 giờ.',
      `Nếu bạn lỡ sửa sai nội dung chuyển khoản, chuyển nhầm sau khi mã QR/đơn hàng đã hết hạn, hoặc quá 15 phút chưa thấy tài khoản mở gói: hãy gửi ảnh chụp biên lai giao dịch (hiển thị rõ mã tham chiếu ngân hàng, số tiền và thời điểm chuyển) kèm email đăng nhập về ${SUPPORT_EMAIL}. Quản trị viên sẽ kiểm tra sao kê và kích hoạt gói hoặc hoàn tiền trong tối đa ${SUPPORT_SLA_WRONG_TRANSFER}.`,
    ],
  },
  {
    title: '4. Hoàn tiền 100% trong 7 ngày đầu theo điều kiện minh bạch',
    items: [
      'Bạn được yêu cầu hoàn tiền 100% giá trị đơn hàng đã mua trong vòng 07 ngày kể từ ngày thanh toán nếu gặp lỗi kỹ thuật nghiêm trọng từ phía WordNest mà chúng tôi không khắc phục được trong 48 giờ, hoặc nếu tính năng thực tế không đúng với mô tả trên trang Bảng giá.',
      'Tiêu chí gói Tự Học (1 năm): Tài khoản chưa mở hoặc nộp quá 03 bộ đề trả phí trong 07 ngày đầu kể từ ngày kích hoạt (không tính bộ đề mẫu miễn phí).',
      `Tiêu chí gói Gia Sư Pro (1 tháng & 3 tháng): Tài khoản chưa sử dụng quá ${PRO_QUOTA_25_PCT}/${PRO_QUOTA} lượt hỏi Cô My (25% hạn mức tháng) và chưa sử dụng quá ${PRO_SW_REFUND_LIMIT}/${PRO_SW_QUOTA} lượt chấm Nói/Viết (25% hạn mức tháng) trong 07 ngày đầu kể từ ngày kích hoạt.`,
      `Điều kiện chung & thu hồi quyền lợi: Tài khoản chưa vi phạm quy định chia sẻ tài khoản (quá ${PLAN_ENTITLEMENTS.pro.maxActiveDevices} thiết bị đồng thời) hoặc sao chép/trích xuất nội dung. Sau khi hoàn tất chuyển hoàn, quyền lợi gói trả phí sẽ được thu hồi về gói Trải Nghiệm (0đ); toàn bộ từ vựng và lịch sử học tập vẫn được bảo lưu.`,
      'Đối với các suất kích hoạt bằng mã Lớp Học / CLB đại học, việc đổi suất hoặc hoàn phí được thực hiện thông qua Ban Chủ Nhiệm CLB hoặc Giáo viên phụ trách lớp nơi bạn đăng ký.',
    ],
  },
  {
    title: '5. Quy trình nhận lại tiền & Giải quyết khiếu nại (3 bước nhanh gọn)',
    items: [
      `Bước 1: Gửi email tới ${SUPPORT_EMAIL} với tiêu đề "Yêu cầu hoàn tiền — [Mã đơn hàng]" từ đúng email tài khoản WordNest.`,
      'Bước 2: Ghi rõ lý do và thông tin số tài khoản ngân hàng chính chủ (Tên ngân hàng · Số tài khoản · Họ tên chủ tài khoản).',
      `Bước 3: WordNest xác nhận trong vòng ${SUPPORT_SLA_COMPLAINT} và chuyển hoàn 100% về tài khoản ngân hàng của bạn trong vòng ${SUPPORT_SLA_REFUND_TRANSFER} (0đ phí ẩn).`,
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
              <span>Hoàn tiền 100% trong 7 ngày đầu theo điều kiện minh bạch</span>
            </div>
            <div
              className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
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
            Chính sách thanh toán &amp; hoàn tiền
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            WordNest mong muốn bạn nâng cấp gói học với sự an tâm tuyệt đối. Mọi quy định về thời hạn mã VietQR, quy tắc đổi hạng gói, xử lý sự cố chuyển khoản và hoàn tiền theo điều kiện minh bạch đều được trình bày rõ ràng tại đây.
          </p>
          <div
            data-testid="legal-quick-summary"
            className="rounded-2xl border p-5 space-y-2 text-sm sm:text-[15px] leading-relaxed"
            style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--zone-border)' }}
          >
            <div className="font-bold" style={{ color: 'var(--accent-text)' }}>
              Tóm tắt nhanh 3 điểm quan trọng nhất:
            </div>
            <p>1. Thanh toán 1 lần qua VietQR (hiệu lực 15 phút), kích hoạt sau 5–15 giây, <strong>không tự gia hạn trừ tiền ngầm</strong>.</p>
            <p>2. <strong>Hoàn tiền 100% trong 7 ngày đầu theo điều kiện minh bạch</strong> (xác nhận {SUPPORT_SLA_COMPLAINT}, chuyển hoàn {SUPPORT_SLA_REFUND_TRANSFER}, 0đ phí ẩn).</p>
            <p>3. Xử lý chuyển nhầm / quá hạn trong tối đa {SUPPORT_SLA_WRONG_TRANSFER} qua <strong>{SUPPORT_ZALO_OA}</strong> hoặc email <strong>{SUPPORT_EMAIL}</strong>.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: '5–15 giây', desc: 'Tự động kích hoạt sau khi quét VietQR (QR 15 phút)' },
            { label: '7 ngày đầu', desc: 'Hoàn tiền 100% theo điều kiện minh bạch' },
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
              <li><strong>Mã số thuế / ĐKKD:</strong> {OPERATOR_TAX_ID || 'Đang cập nhật theo hồ sơ đăng ký chính thức'}</li>
              {OPERATOR_LICENSE_INFO && (
                <li><strong>Thông tin giấy phép / ĐKKD:</strong> {OPERATOR_LICENSE_INFO}</li>
              )}
              <li><strong>Người đại diện:</strong> {OPERATOR_REPRESENTATIVE || 'Đang cập nhật theo hồ sơ đăng ký chính thức'}</li>
              <li><strong>Địa chỉ liên hệ:</strong> {OPERATOR_ADDRESS}</li>
              <li><strong>Email tiếp nhận đơn hàng &amp; hoàn tiền:</strong> {SUPPORT_EMAIL}</li>
              <li><strong>Kênh hỗ trợ:</strong> {OPERATOR_HOTLINE}</li>
              {HAS_SAFE_MOIT_URL && (
                <li>
                  <strong>Thông báo Bộ Công Thương:</strong>{' '}
                  <a
                    href={MOIT_NOTIFICATION_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-medium"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Xem xác nhận trên online.gov.vn ↗
                  </a>
                </li>
              )}
              <li><strong>Ngày hiệu lực:</strong> {POLICY_EFFECTIVE_DATE} ({POLICY_VERSION})</li>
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
