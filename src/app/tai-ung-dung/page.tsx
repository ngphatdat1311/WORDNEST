import type { Metadata } from 'next';
import { HelpCircle } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { DownloadAppClient } from '@/components/marketing/DownloadAppClient';
import { buildFaqPageJsonLd, serializeJsonLd, type FaqJsonLdItem } from '@/lib/seo-jsonld';
import packageJson from '../../../package.json';

export const metadata: Metadata = {
  title: 'Tải ứng dụng WordNest về máy tính & điện thoại',
  description:
    'Tải ứng dụng WordNest miễn phí cho Windows, macOS, Linux hoặc cài trực tiếp 0MB lên màn hình chính iPhone & Android. Luyện Đề Thực Chiến TOEIC, ôn từ vựng và đồng bộ tiến độ tự động trên mọi thiết bị.',
  keywords: [
    'tải ứng dụng WordNest',
    'cài đặt WordNest máy tính',
    'WordNest Windows macOS Linux',
    'cài WordNest iPhone Android',
    'ứng dụng luyện thi TOEIC WordNest',
  ],
  alternates: {
    canonical: '/tai-ung-dung',
  },
  openGraph: {
    title: 'Tải ứng dụng WordNest về máy tính & điện thoại',
    description:
      'Mở học nhanh 1 chạm, đồng bộ từ vựng & tiến độ tự động giữa điện thoại và máy tính, làm Đề Thực Chiến TOEIC tập trung không bị xao nhãng.',
    url: '/tai-ung-dung',
    type: 'website',
    locale: 'vi_VN',
    siteName: 'WordNest',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Tải ứng dụng WordNest về máy tính & điện thoại',
    description:
      'Tải bản cài cho Windows, macOS, Linux hoặc thêm ngay WordNest vào màn hình chính iPhone & Android chỉ trong 10 giây.',
  },
};

const DOWNLOAD_FAQ_ITEMS: readonly FaqJsonLdItem[] = [
  {
    question: 'Tải ứng dụng WordNest về máy tính hoặc điện thoại có mất phí không?',
    answer:
      'Hoàn toàn miễn phí. Bạn có thể tải bản cài cho Windows, macOS, Linux hoặc thêm WordNest vào màn hình chính điện thoại mà không mất bất kỳ chi phí tải về nào.',
  },
  {
    question: 'Dữ liệu học trên điện thoại và máy tính có đồng bộ với nhau không?',
    answer:
      'Có. Chỉ cần đăng nhập cùng một tài khoản WordNest, toàn bộ Sổ từ vựng ôn tập, lịch sử làm Đề Thực Chiến và chuỗi ngày học sẽ tự động đồng bộ xuyên suốt giữa bản Web, ứng dụng máy tính và điện thoại.',
  },
  {
    question: 'Cài WordNest trên iPhone và Android có tốn nhiều dung lượng bộ nhớ không?',
    answer:
      'Hầu như 0MB. Khi bạn thêm WordNest vào màn hình chính qua Safari (iPhone) hoặc Chrome (Android), ứng dụng chạy cực nhẹ, không chiếm hàng trăm MB bộ nhớ và luôn tự cập nhật bản mới nhất.',
  },
  {
    question: 'Nếu Windows hiện thông báo bảo vệ khi mở bộ cài lần đầu thì xử lý thế nào?',
    answer:
      'Với bộ cài mới phát hành, Windows SmartScreen đôi khi hiện thông báo nhắc xác nhận. Bạn chỉ cần bấm "More info" (Thông tin thêm) rồi chọn "Run anyway" (Vẫn chạy) để hoàn tất cài đặt.',
  },
];

export default function TaiUngDungPage() {
  const initialVersion = String(packageJson.version || '3.6.2');
  const faqJsonLd = buildFaqPageJsonLd(DOWNLOAD_FAQ_ITEMS);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />

      <MarketingHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
        <DownloadAppClient initialVersion={initialVersion} />

        {/* FAQ Section */}
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold inline-flex items-center gap-2">
              <HelpCircle className="w-5 h-5" style={{ color: 'var(--accent-text)' }} />
              <span>Câu hỏi thường gặp khi tải &amp; cài đặt</span>
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text3)' }}>
              Giải đáp nhanh để bạn cài xong và bắt đầu học ngay trong chưa đầy 1 phút.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DOWNLOAD_FAQ_ITEMS.map((item) => (
              <article
                key={item.question}
                className="bg-warm-card rounded-2xl p-5 border space-y-2"
                style={{ borderColor: 'var(--border)' }}
              >
                <h3
                  className="text-sm sm:text-base font-bold leading-snug"
                  style={{ color: 'var(--text)' }}
                >
                  {item.question}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {item.answer}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
