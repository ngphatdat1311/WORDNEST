import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Building2, FileText, Scale } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import {
  OPERATOR_ADDRESS,
  OPERATOR_HOTLINE,
  OPERATOR_LEGAL_NAME,
  POLICY_EFFECTIVE_DATE,
  SUPPORT_EMAIL,
  SUPPORT_ZALO_OA,
} from '@/lib/app-config';
import { BILLING_SKUS, FREE_TOEIC_SAMPLE_SET_COUNT } from '@/lib/billing-catalog';
import { formatVnd } from '@/lib/format';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';

const FREE_PLAN = PLAN_ENTITLEMENTS.free;
const SELF_STUDY_PLAN = PLAN_ENTITLEMENTS.self_study;
const PRO_PLAN = PLAN_ENTITLEMENTS.pro;
const CLUB_PLAN = PLAN_ENTITLEMENTS.club;
const PRO_HOAI_MY_QUOTA = Math.max(0, PRO_PLAN.tutorQuotaLimit - PRO_PLAN.aoedeQuotaLimit);
const DEVICE_LIMIT_RANGE = `${FREE_PLAN.maxActiveDevices}–${PRO_PLAN.maxActiveDevices}`;

export const metadata: Metadata = {
  title: 'Điều khoản sử dụng — WordNest',
  description: `Quy định minh bạch về quyền sử dụng tài khoản, giới hạn ${DEVICE_LIMIT_RANGE} thiết bị, bản quyền kho Đề Thực Chiến TOEIC độc quyền và hạn mức các gói học trên WordNest.`,
  alternates: {
    canonical: '/dieu-khoan',
  },
  openGraph: {
    title: 'Điều khoản sử dụng — WordNest',
    description: `Quy định minh bạch về quyền sử dụng tài khoản (${DEVICE_LIMIT_RANGE} thiết bị), bản quyền kho Đề Thực Chiến TOEIC độc quyền và hạn mức các gói học trên WordNest.`,
    url: '/dieu-khoan',
    type: 'article',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary',
    title: 'Điều khoản sử dụng — WordNest',
    description: `Quy định tài khoản (${DEVICE_LIMIT_RANGE} thiết bị), bản quyền kho đề TOEIC độc quyền và hạn mức sử dụng WordNest.`,
  },
};

const SECTIONS = [
  {
    title: '1. Phạm vi dịch vụ & Tài khoản cá nhân',
    items: [
      'WordNest cung cấp nền tảng tự học tiếng Anh trực tuyến (từ vựng FSRS v5, Kho Đề Thực Chiến TOEIC, Ngân hàng Tự lắp đề, Luyện nghe chép và Gia sư Cô My 1-1).',
      `Mỗi tài khoản WordNest được cấp riêng cho 01 học viên cá nhân. Để đảm bảo trải nghiệm ổn định và chống chia sẻ tài khoản đại trà, gói Trải Nghiệm miễn phí được đăng nhập đồng thời tối đa trên ${FREE_PLAN.maxActiveDevices} thiết bị và các gói trả phí (Tự Học, Gia Sư Pro, Lớp Học / CLB) được đăng nhập đồng thời tối đa trên ${PRO_PLAN.maxActiveDevices} thiết bị (ví dụ: máy tính, điện thoại, máy tính bảng). Khi vượt giới hạn, thiết bị cũ nhất sẽ tự động đăng xuất.`,
      `Bạn có trách nhiệm bảo mật mật khẩu của mình và thông báo ngay cho ${SUPPORT_EMAIL} nếu phát hiện truy cập trái phép.`,
    ],
  },
  {
    title: '2. Bản quyền nội dung & Kho Đề Thực Chiến WordNest',
    items: [
      'Toàn bộ 12 Bộ Đề Thực Chiến TOEIC (2.400 câu hỏi, 2.400 lời giải tiếng Việt, 72 ảnh Part 1, 12 bộ Audio 4 giọng), 373 câu Ngân hàng Đi chợ và 2.000+ thẻ từ vựng biên soạn sẵn là tài sản trí tuệ độc quyền của WordNest.',
      `Gói Trải Nghiệm (${FREE_PLAN.priceText}) mở miễn phí ${FREE_TOEIC_SAMPLE_SET_COUNT} bộ đề mẫu TOEIC 450–550 · Bộ 1 (200 câu Nghe + Đọc) kèm giải thích chi tiết ${FREE_PLAN.staticExplanationFreeLimit} câu đầu mỗi đề, lưu tối đa ${FREE_PLAN.maxFsrsWords} từ vựng FSRS và ${FREE_PLAN.maxCustomLessons} bài Nghe chép riêng. Gói Tự Học (${formatVnd(BILLING_SKUS.self_study_year.amountVnd)}/năm) mở 100% kho đề, 200/200 lời giải và không giới hạn sổ từ/bài nghe.`,
      'Học viên được toàn quyền sử dụng để học tập cá nhân trên hệ thống, nhưng không được sao chép hàng loạt, thu thập tự động (crawl/scrape), bán lại hoặc phát tán công khai bộ đề dưới mục đích thương mại khi chưa có văn bản đồng ý của WordNest.',
    ],
  },
  {
    title: '3. Hạn mức sử dụng hợp lý với Gia sư 1-1 Cô My & Miễn trừ AI',
    items: [
      `Gói Trải Nghiệm miễn phí gồm ${FREE_PLAN.tutorQuotaLimit} lượt hỏi Cô My mỗi ${FREE_PLAN.tutorQuotaPeriod} (${FREE_PLAN.aoedeQuotaLimit} lượt giọng Aoede trải nghiệm/${FREE_PLAN.tutorQuotaPeriod}); gói Tự Học gồm ${SELF_STUDY_PLAN.tutorQuotaLimit} lượt hỏi Cô My/${SELF_STUDY_PLAN.tutorQuotaPeriod} (giọng Hoài My hoặc gắn khóa cá nhân); gói Gia Sư Pro (${formatVnd(BILLING_SKUS.pro_month.amountVnd)}/tháng hoặc ${formatVnd(BILLING_SKUS.pro_quarter.amountVnd)}/3 tháng) gồm ${PRO_PLAN.tutorQuotaLimit} lượt hỏi Cô My (${PRO_PLAN.aoedeQuotaLimit} lượt đầu giọng Aoede, ${PRO_HOAI_MY_QUOTA} lượt tiếp theo giọng Hoài My) và ${PRO_PLAN.swGradeLimit} lượt chấm Nói & Viết mỗi ${PRO_PLAN.tutorQuotaPeriod}; gói Lớp Học / CLB gồm ${CLUB_PLAN.tutorQuotaLimit} lượt hỏi Cô My (${CLUB_PLAN.aoedeQuotaLimit} lượt Aoede) và ${CLUB_PLAN.swGradeLimit} lượt chấm Nói & Viết/${CLUB_PLAN.tutorQuotaPeriod}.`,
      `Tính năng tự gắn khóa Google Gemini cá nhân mở khóa từ gói ${SELF_STUDY_PLAN.shortLabel} (${SELF_STUDY_PLAN.priceText}) trở lên; gói Trải Nghiệm miễn phí chưa hỗ trợ gắn khóa cá nhân. Khi sử dụng hết hạn mức tháng của gói Pro, học viên vẫn tiếp tục dùng 100% kho đề, 2.400 lời giải chi tiết có sẵn hoặc gắn khóa Gemini cá nhân để hỏi thêm không gián đoạn.`,
      'Lưu ý về nội dung do AI hỗ trợ: Gia sư Cô My sử dụng mô hình Google Gemini để giải thích và ước lượng điểm Speaking/Writing phục vụ luyện tập tham khảo; kết quả ước lượng không phải điểm thi chính thức của ETS/IELTS. Nghiêm cấm mọi hành vi dùng công cụ tự động tấn công hoặc spam API nhằm làm ảnh hưởng tới học viên khác.',
    ],
  },
  {
    title: '4. Cập nhật dịch vụ & Giải quyết khiếu nại (NĐ 52/2013/NĐ-CP)',
    items: [
      'WordNest liên tục bổ sung bộ đề mới và nâng cấp giao diện mà không làm mất tiến độ đã học của bạn. Mọi thay đổi quan trọng về điều khoản sẽ được thông báo trước ít nhất 07 ngày qua email hoặc trên giao diện ứng dụng.',
      `Mọi khiếu nại hoặc góp ý về câu hỏi, tính năng hay thanh toán đều được tiếp nhận trực tiếp qua email ${SUPPORT_EMAIL} (hoặc kênh ${OPERATOR_HOTLINE}) và phản hồi trong vòng 24 giờ làm việc.`,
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
            <span>Hiệu lực từ: {POLICY_EFFECTIVE_DATE}</span>
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold tracking-tight">
            Điều khoản sử dụng WordNest
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            Khi đăng ký và sử dụng WordNest, bạn đồng ý với các nguyên tắc rõ ràng, công bằng dưới đây nhằm bảo vệ quyền lợi chung của cả cộng đồng học viên.
          </p>
          <div
            data-testid="legal-quick-summary"
            className="rounded-2xl border p-5 space-y-2 text-sm sm:text-[15px] leading-relaxed"
            style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--zone-border)' }}
          >
            <div className="font-bold" style={{ color: 'var(--accent-text)' }}>
              Tóm tắt nhanh 3 điểm quan trọng nhất:
            </div>
            <p>1. Gói Trải Nghiệm dùng {FREE_PLAN.maxActiveDevices} thiết bị; gói trả phí (Tự Học / Pro / CLB) đăng nhập đồng thời <strong>{PRO_PLAN.maxActiveDevices} thiết bị</strong>.</p>
            <p>2. 100% kho Đề Thực Chiến, lời giải 4 lớp &amp; âm thanh là tài sản độc quyền WordNest — phục vụ tự học cá nhân, không sao chép thương mại.</p>
            <p>3. Mọi thắc mắc/khiếu nại phản hồi trong 24h qua <strong>{SUPPORT_ZALO_OA}</strong> hoặc <strong>{SUPPORT_EMAIL}</strong>.</p>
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
            aria-label="Thông tin chủ thể vận hành"
          >
            <div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--text)' }}>
              <Building2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>Thông tin chủ thể vận hành (Nghị định 52/2013/NĐ-CP)</span>
            </div>
            <ul className="space-y-1.5 leading-relaxed" style={{ color: 'var(--text2)' }}>
              <li><strong>Đơn vị vận hành:</strong> {OPERATOR_LEGAL_NAME}</li>
              <li><strong>Địa chỉ liên hệ:</strong> {OPERATOR_ADDRESS}</li>
              <li><strong>Email hỗ trợ &amp; khiếu nại:</strong> {SUPPORT_EMAIL}</li>
              <li><strong>Kênh tiếp nhận hỗ trợ:</strong> {OPERATOR_HOTLINE}</li>
              <li><strong>Ngày áp dụng phiên bản hiện hành:</strong> {POLICY_EFFECTIVE_DATE}</li>
            </ul>
          </section>
        </article>

        <div
          className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5" style={{ color: 'var(--text2)' }}>
            <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>Cần giải đáp thêm? Liên hệ <strong>{SUPPORT_EMAIL}</strong>.</span>
          </div>
          <div className="flex items-center gap-4 shrink-0 flex-wrap">
            <Link href="/chinh-sach-bao-mat" className="font-semibold underline" style={{ color: 'var(--accent-text)' }}>
              Bảo mật dữ liệu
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
