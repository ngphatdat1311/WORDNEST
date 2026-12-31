import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Building2, FileText, Scale } from 'lucide-react';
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
  SUPPORT_ZALO_OA,
} from '@/lib/app-config';
import { BILLING_SKUS, FREE_TOEIC_SAMPLE_SET_COUNT } from '@/lib/billing-catalog';
import { formatVnd } from '@/lib/format';
import { PLAN_ENTITLEMENTS } from '@/lib/plan-entitlements';
import {
  GENERAL_AI_DAILY_LIMITS,
  YOUTUBE_AI_DAILY_LIMITS,
} from '@/lib/shared-entitlements-core';

const FREE_PLAN = PLAN_ENTITLEMENTS.free;
const SELF_STUDY_PLAN = PLAN_ENTITLEMENTS.self_study;
const PRO_PLAN = PLAN_ENTITLEMENTS.pro;
const CLUB_PLAN = PLAN_ENTITLEMENTS.club;
const PRO_HOAI_MY_QUOTA = Math.max(0, PRO_PLAN.tutorQuotaLimit - PRO_PLAN.aoedeQuotaLimit);
const DEVICE_LIMIT_RANGE = `${FREE_PLAN.maxActiveDevices}–${PRO_PLAN.maxActiveDevices}`;
const HAS_SAFE_MOIT_URL = /^https?:\/\//i.test(MOIT_NOTIFICATION_URL);

export const metadata: Metadata = {
  title: 'Điều khoản sử dụng — WordNest',
  description: `Quy định minh bạch về quyền sử dụng tài khoản, giới hạn ${DEVICE_LIMIT_RANGE} thiết bị, bản quyền kho Đề Thực Chiến TOEIC độc quyền, miễn trừ nhãn hiệu và hạn mức các gói học trên WordNest.`,
  alternates: {
    canonical: '/dieu-khoan',
  },
  openGraph: {
    title: 'Điều khoản sử dụng — WordNest',
    description: `Quy định minh bạch về tài khoản (${DEVICE_LIMIT_RANGE} thiết bị), bản quyền, quy trình báo cáo vi phạm bản quyền, miễn trừ nhãn hiệu và hạn mức hợp lý trên WordNest.`,
    url: '/dieu-khoan',
    type: 'article',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary',
    title: 'Điều khoản sử dụng — WordNest',
    description: `Quy định tài khoản (${DEVICE_LIMIT_RANGE} thiết bị), bản quyền kho đề TOEIC độc quyền, miễn trừ nhãn hiệu và hạn mức sử dụng WordNest.`,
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
    title: '2. Bản quyền nội dung, Cấm trích xuất & Báo cáo vi phạm (Notice & Takedown)',
    items: [
      'Toàn bộ 12 Bộ Đề Thực Chiến TOEIC (2.400 câu hỏi, 2.400 lời giải tiếng Việt, 72 ảnh Part 1, 12 bộ Audio 4 giọng), 373 câu Ngân hàng Đi chợ và 2.000+ thẻ từ vựng biên soạn sẵn là tài sản trí tuệ độc quyền của WordNest.',
      `Gói Trải Nghiệm (${FREE_PLAN.priceText}) mở miễn phí ${FREE_TOEIC_SAMPLE_SET_COUNT} bộ đề mẫu TOEIC 450–550 · Bộ 1 (200 câu Nghe + Đọc) kèm giải thích chi tiết ${FREE_PLAN.staticExplanationFreeLimit} câu đầu mỗi đề, lưu tối đa ${FREE_PLAN.maxFsrsWords} từ vựng FSRS và ${FREE_PLAN.maxCustomLessons} bài Nghe chép riêng. Gói Tự Học (${formatVnd(BILLING_SKUS.self_study_year.amountVnd)}/năm) mở 100% kho đề, 200/200 lời giải, không giới hạn sổ từ và lưu không giới hạn bài Nghe chép (bóc băng AI YouTube áp dụng hạn mức hằng ngày tại Mục 4).`,
      'Nghiêm cấm sao chép hàng loạt, thu thập tự động (crawl/scrape), dịch ngược mã nguồn/API (reverse-engineer), trích xuất tệp đề thi – âm thanh – lời giải gốc, bán lại, phát tán công khai hoặc sử dụng nội dung của WordNest để huấn luyện mô hình AI khi chưa có văn bản chấp thuận của WordNest.',
      `Quy trình Báo cáo & Gỡ bỏ vi phạm bản quyền (Notice & Takedown / DMCA theo Điều 198b Luật Sở hữu Trí tuệ 2022 & Nghị định 17/2023/NĐ-CP): Nếu bạn là chủ sở hữu quyền hoặc đại diện hợp pháp phát hiện nội dung nghi ngờ xâm phạm quyền tác giả trên WordNest, vui lòng gửi thông báo tới ${SUPPORT_EMAIL} với tiêu đề "[Khiếu nại bản quyền]" kèm: (a) thông tin liên hệ của người khiếu nại, (b) đường dẫn/mã nội dung cần xem xét, (c) bằng chứng quyền sở hữu hợp pháp, và (d) cam kết thông tin trung thực. WordNest sẽ xác nhận tiếp nhận và ẩn/gỡ tạm thời để xác minh trong vòng 24–72 giờ làm việc.`,
    ],
  },
  {
    title: '3. Nội dung người dùng tự nạp (YouTube Dictation & MP3/SRT)',
    items: [
      'Khi sử dụng tính năng Nghe chép bằng cách dán đường dẫn YouTube hoặc tự tải tệp âm thanh/phụ đề (MP3/SRT), bạn chỉ được sử dụng cho mục đích tự học cá nhân, phi thương mại.',
      'Bạn cam kết tuân thủ Điều khoản dịch vụ của YouTube (không sử dụng công cụ để sao chép hay phân phối lại video trái phép) và tự chịu trách nhiệm hoàn toàn về bản quyền của mọi tệp MP3/SRT do mình tự nạp lên. WordNest không lưu trữ công khai hay chia sẻ lại các tệp cá nhân này cho người dùng khác.',
    ],
  },
  {
    title: '4. Hạn mức sử dụng hợp lý hằng ngày (Fair-Use) & Miễn trừ AI Cô My',
    items: [
      `Gói Trải Nghiệm miễn phí gồm ${FREE_PLAN.tutorQuotaLimit} lượt hỏi Cô My mỗi ${FREE_PLAN.tutorQuotaPeriod} (${FREE_PLAN.aoedeQuotaLimit} lượt giọng Aoede trải nghiệm/${FREE_PLAN.tutorQuotaPeriod}); gói Tự Học gồm ${SELF_STUDY_PLAN.tutorQuotaLimit} lượt hỏi Cô My/${SELF_STUDY_PLAN.tutorQuotaPeriod} (giọng Hoài My hoặc gắn khóa cá nhân); gói Gia Sư Pro (${formatVnd(BILLING_SKUS.pro_month.amountVnd)}/tháng hoặc ${formatVnd(BILLING_SKUS.pro_quarter.amountVnd)}/3 tháng) gồm ${PRO_PLAN.tutorQuotaLimit} lượt hỏi Cô My (${PRO_PLAN.aoedeQuotaLimit} lượt đầu giọng Aoede, ${PRO_HOAI_MY_QUOTA} lượt tiếp theo giọng Hoài My) và ${PRO_PLAN.swGradeLimit} lượt chấm Nói & Viết mỗi ${PRO_PLAN.tutorQuotaPeriod}; gói Lớp Học / CLB gồm ${CLUB_PLAN.tutorQuotaLimit} lượt hỏi Cô My (${CLUB_PLAN.aoedeQuotaLimit} lượt Aoede) và ${CLUB_PLAN.swGradeLimit} lượt chấm Nói & Viết/${CLUB_PLAN.tutorQuotaPeriod}.`,
      `Hạn mức sử dụng hợp lý hằng ngày cho tác vụ bóc băng AI video YouTube: Trải Nghiệm ${YOUTUBE_AI_DAILY_LIMITS.free} lượt/ngày · Tự Học ${YOUTUBE_AI_DAILY_LIMITS.self_study} lượt/ngày · Gia Sư Pro ${YOUTUBE_AI_DAILY_LIMITS.pro} lượt/ngày · Lớp Học / CLB ${YOUTUBE_AI_DAILY_LIMITS.club} lượt/ngày.`,
      `Hạn mức sử dụng hợp lý hằng ngày cho tiện ích AI hỗ trợ (tra cứu ngữ cảnh, dịch nhanh, chuyển giọng nói thành chữ, gợi ý luyện tập): Trải Nghiệm ${GENERAL_AI_DAILY_LIMITS.free} lượt/ngày · Tự Học ${GENERAL_AI_DAILY_LIMITS.self_study} lượt/ngày · Gia Sư Pro ${GENERAL_AI_DAILY_LIMITS.pro} lượt/ngày · Lớp Học / CLB ${GENERAL_AI_DAILY_LIMITS.club} lượt/ngày.`,
      `Tính năng tự gắn khóa Google Gemini cá nhân mở khóa từ gói ${SELF_STUDY_PLAN.shortLabel} (${SELF_STUDY_PLAN.priceText}) trở lên; gói Trải Nghiệm miễn phí chưa hỗ trợ gắn khóa cá nhân. Khi sử dụng hết hạn mức tháng của gói Pro, học viên vẫn tiếp tục dùng 100% kho đề, 2.400 lời giải chi tiết có sẵn hoặc gắn khóa Gemini cá nhân để hỏi thêm không gián đoạn.`,
      'Miễn trừ trách nhiệm đối với AI Cô My: Gia sư Cô My hoạt động dựa trên mô hình ngôn ngữ lớn (Google Gemini). Mọi giải thích, ví dụ, gợi ý học tập hoặc điểm Speaking/Writing ước lượng chỉ mang tính chất tham khảo hỗ trợ tự học; AI có thể phát sinh sai sót và không thay thế hay cam kết điểm thi chính thức của bất kỳ hội đồng khảo thí nào. Nghiêm cấm dùng công cụ tự động tấn công hoặc spam API làm ảnh hưởng tới học viên khác.',
    ],
  },
  {
    title: '5. Tuyên bố miễn trừ nhãn hiệu (Trademark Disclaimer)',
    items: [
      'TOEIC® là nhãn hiệu đã đăng ký của Educational Testing Service (ETS).',
      'IELTS® là nhãn hiệu đã đăng ký của British Council, IDP: IELTS Australia và Cambridge University Press & Assessment.',
      'YouTube™ và Google Gemini™ là nhãn hiệu của Google LLC. PayOS là thương hiệu cổng thanh toán của đối tác cung cấp dịch vụ thanh toán trung gian.',
      'WordNest là nền tảng luyện thi tiếng Anh độc lập; không liên kết, không trực thuộc, không được chứng thực hay tài trợ bởi ETS, British Council, IDP, Cambridge hoặc các tổ chức sở hữu nhãn hiệu nêu trên.',
    ],
  },
  {
    title: '6. Hết hạn gói, Bảo lưu dữ liệu & Chuyển đổi khác hạng gói',
    items: [
      'Không tự gia hạn trừ tiền ngầm: Khi hết hạn gói trả phí, tài khoản tự động trở về gói Trải Nghiệm (0đ) và không phát sinh bất kỳ khoản thu tự động nào.',
      `Bảo lưu 100% dữ liệu học tập: Toàn bộ từ vựng FSRS, lịch sử thi thử, sổ lỗi sai và bài nghe chép đã lưu vẫn được giữ nguyên sau khi hết hạn gói (chỉ áp dụng trần tạo mới của gói Trải Nghiệm như ${FREE_PLAN.maxFsrsWords} từ / ${FREE_PLAN.maxCustomLessons} bài cho tới khi bạn gia hạn lại).`,
      'Chuyển đổi khác hạng gói: Gia hạn cùng hạng gói sẽ cộng nối tiếp ngày cũ; chuyển sang hạng gói khác hoặc kích hoạt mã CLB khi đang còn hạn một gói khác sẽ tính mới từ ngày kích hoạt (không cộng dồn ngày còn lại, luôn có cảnh báo xác nhận trước khi thanh toán). Xem chi tiết tại trang Chính sách hoàn tiền.',
    ],
  },
  {
    title: '7. Cập nhật điều khoản, Luật áp dụng & Giải quyết tranh chấp',
    items: [
      'WordNest liên tục bổ sung bộ đề mới và nâng cấp giao diện mà không làm mất tiến độ đã học của bạn. Mọi thay đổi quan trọng về điều khoản sẽ được thông báo trước ít nhất 07 ngày qua email hoặc trên giao diện ứng dụng.',
      `Mọi khiếu nại hoặc góp ý về câu hỏi, tính năng hay thanh toán đều được tiếp nhận qua email ${SUPPORT_EMAIL} (hoặc kênh ${OPERATOR_HOTLINE}) và phản hồi trong vòng ${SUPPORT_SLA_COMPLAINT}.`,
      'Luật áp dụng & Giải quyết tranh chấp: Điều khoản này được điều chỉnh theo pháp luật nước Cộng hòa Xã hội Chủ nghĩa Việt Nam. Mọi tranh chấp phát sinh trước hết được giải quyết thông qua thương lượng thiện chí trong vòng 15 ngày kể từ ngày nhận thông báo; nếu không đạt thỏa thuận, các bên có quyền đưa vụ việc tới cơ quan bảo vệ quyền lợi người tiêu dùng hoặc Tòa án có thẩm quyền tại Việt Nam.',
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
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Scale className="w-3.5 h-3.5" />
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
            <p>1. Gói Trải Nghiệm dùng {FREE_PLAN.maxActiveDevices} thiết bị; gói trả phí (Tự Học / Pro / CLB) đăng nhập đồng thời <strong>{PRO_PLAN.maxActiveDevices} thiết bị</strong>, hết hạn không tự trừ tiền và giữ nguyên dữ liệu học.</p>
            <p>2. 100% kho Đề Thực Chiến, lời giải 4 lớp &amp; âm thanh là tài sản độc quyền WordNest — chỉ phục vụ tự học cá nhân; không sao chép, trích xuất hay huấn luyện AI.</p>
            <p>3. Mọi thắc mắc/khiếu nại phản hồi trong {SUPPORT_SLA_COMPLAINT} qua <strong>{SUPPORT_ZALO_OA}</strong> hoặc <strong>{SUPPORT_EMAIL}</strong>.</p>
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
              <span>Thông tin chủ thể vận hành (Nghị định 52/2013/NĐ-CP &amp; NĐ 85/2021/NĐ-CP)</span>
            </div>
            <ul className="space-y-1.5 leading-relaxed" style={{ color: 'var(--text2)' }}>
              <li><strong>Đơn vị vận hành:</strong> {OPERATOR_LEGAL_NAME}</li>
              <li><strong>Mã số thuế / ĐKKD:</strong> {OPERATOR_TAX_ID || 'Đang cập nhật theo hồ sơ đăng ký chính thức'}</li>
              {OPERATOR_LICENSE_INFO && (
                <li><strong>Thông tin giấy phép / ĐKKD:</strong> {OPERATOR_LICENSE_INFO}</li>
              )}
              <li><strong>Người đại diện:</strong> {OPERATOR_REPRESENTATIVE || 'Đang cập nhật theo hồ sơ đăng ký chính thức'}</li>
              <li><strong>Địa chỉ liên hệ:</strong> {OPERATOR_ADDRESS}</li>
              <li><strong>Email hỗ trợ &amp; khiếu nại:</strong> {SUPPORT_EMAIL}</li>
              <li><strong>Kênh tiếp nhận hỗ trợ:</strong> {OPERATOR_HOTLINE}</li>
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
              <li><strong>Ngày áp dụng phiên bản hiện hành:</strong> {POLICY_EFFECTIVE_DATE} ({POLICY_VERSION})</li>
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
