import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { APP_NAME, getPublicSiteOrigin } from '@/lib/app-config';
import {
  KNOWLEDGE_ARTICLES,
  KNOWLEDGE_CATEGORIES,
  type KnowledgeCategory,
} from '@/lib/knowledge-articles';
import { serializeJsonLd } from '@/lib/seo-jsonld';

export const metadata: Metadata = {
  title: 'Kiến thức TOEIC thực chiến — Lộ trình, Mẹo làm bài & FSRS v5 | WordNest',
  description:
    'Trung tâm kiến thức TOEIC miễn phí của WordNest: bảng quy đổi TOEIC–CEFR, lộ trình 450 lên 650 trong 90 ngày, 10 bẫy Part 1–2, mẹo nhanh Part 5–6, chiến thuật Part 7 và khoa học nhớ từ FSRS v5.',
  keywords: [
    'kiến thức TOEIC',
    'tự học TOEIC cho sinh viên',
    'lộ trình tự học TOEIC 450 lên 650',
    'bảng quy đổi điểm TOEIC CEFR',
    'mẹo làm nhanh Part 5 Part 6',
    'chiến thuật Part 7 TOEIC',
    'FSRS v5 học từ vựng TOEIC',
  ],
  alternates: {
    canonical: '/kien-thuc',
  },
  openGraph: {
    title: 'Kiến thức TOEIC thực chiến — WordNest',
    description:
      '6 bài cẩm nang TOEIC thực chiến dễ hiểu cho người mất gốc đến 900+: thang điểm CEFR, lộ trình 90 ngày, bẫy Listening, tốc độ Reading và ghi nhớ FSRS v5.',
    url: '/kien-thuc',
    type: 'website',
    locale: 'vi_VN',
    siteName: APP_NAME,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kiến thức TOEIC thực chiến — WordNest',
    description:
      'Tổng hợp cẩm nang tự học TOEIC gọn dễ hiểu: lộ trình 90 ngày, né bẫy Part 1–2, xử lý nhanh Part 5–7 và ghi nhớ 2.000 từ bằng FSRS v5.',
  },
};

const VALID_CATEGORIES = new Set<string>(['lo-trinh', 'listening', 'reading', 'tu-vung']);

function getCategoryBadgeStyle(category: KnowledgeCategory): { bg: string; color: string } {
  switch (category) {
    case 'lo-trinh':
      return { bg: 'var(--accent-soft)', color: 'var(--accent-text)' };
    case 'listening':
      return { bg: 'var(--blue-soft)', color: 'var(--blue-text)' };
    case 'reading':
      return { bg: 'var(--wood-soft)', color: 'var(--wood)' };
    case 'tu-vung':
      return { bg: 'var(--green-soft)', color: 'var(--green-text)' };
  }
}

export default async function KienThucPage({
  searchParams,
}: {
  searchParams: Promise<{ 'chu-de'?: string }>;
}) {
  const resolvedParams = await searchParams;
  const rawCategory = (resolvedParams?.['chu-de'] || '').trim();
  const activeCategory: 'all' | KnowledgeCategory = VALID_CATEGORIES.has(rawCategory)
    ? (rawCategory as KnowledgeCategory)
    : 'all';

  const filteredArticles =
    activeCategory === 'all'
      ? KNOWLEDGE_ARTICLES
      : KNOWLEDGE_ARTICLES.filter((article) => article.category === activeCategory);

  const origin = getPublicSiteOrigin().replace(/\/+$/, '');
  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Trung tâm Kiến thức TOEIC thực chiến — WordNest',
    description:
      'Tổng hợp bài viết hướng dẫn tự học TOEIC thực chiến, quy đổi điểm CEFR, chiến thuật Listening & Reading và phương pháp ghi nhớ từ vựng FSRS v5.',
    url: `${origin}/kien-thuc`,
    inLanguage: 'vi',
    isPartOf: {
      '@type': 'WebSite',
      name: APP_NAME,
      url: origin,
    },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: KNOWLEDGE_ARTICLES.map((article, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${origin}/kien-thuc/${article.slug}`,
        name: article.title,
      })),
    },
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(collectionJsonLd) }}
      />

      <MarketingHeader />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 sm:space-y-12">
        {/* Hero */}
        <section className="space-y-4 max-w-3xl">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border)',
              color: 'var(--accent-text)',
            }}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Trung tâm Kiến thức TOEIC · 100% Miễn phí</span>
          </div>

          <h1 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
            Cẩm nang tự học TOEIC thực chiến, đọc gọn là áp dụng được ngay
          </h1>

          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
            6 bài viết trụ cột biên soạn riêng cho sinh viên và người đi làm Việt Nam: từ cách đọc
            thang điểm CEFR, lộ trình 90 ngày vượt mốc 650, tránh bẫy Part 1–2 cho đến tốc độ xử lý
            Part 5–7 và khoa học ghi nhớ 2.000 từ vựng bằng FSRS v5.
          </p>
        </section>

        {/* Category Filter Pills */}
        <section aria-label="Lọc bài viết theo chủ đề" className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {KNOWLEDGE_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              const href = cat.id === 'all' ? '/kien-thuc' : `/kien-thuc?chu-de=${cat.id}`;
              return (
                <Link
                  key={cat.id}
                  href={href}
                  scroll={false}
                  aria-current={isActive ? 'page' : undefined}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center transition-colors duration-150"
                  style={
                    isActive
                      ? {
                          backgroundColor: 'var(--accent)',
                          borderColor: 'var(--accent)',
                          color: '#ffffff',
                        }
                      : {
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--border)',
                          color: 'var(--text2)',
                        }
                  }
                >
                  {cat.label}
                </Link>
              );
            })}
          </div>

          {/* Articles Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredArticles.map((article) => {
              const badge = getCategoryBadgeStyle(article.category);
              return (
                <article
                  key={article.slug}
                  className="bg-warm-card rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-4 transition-transform duration-150 hover:-translate-y-0.5"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className="px-2.5 py-1 rounded-lg font-semibold"
                        style={{ backgroundColor: badge.bg, color: badge.color }}
                      >
                        {article.categoryLabel}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 font-medium"
                        style={{ color: 'var(--text3)' }}
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{article.readingMinutes} phút đọc</span>
                      </span>
                    </div>

                    <h2 className="font-serif-display text-lg sm:text-xl font-bold leading-snug">
                      <Link
                        href={`/kien-thuc/${article.slug}`}
                        className="hover:underline focus:outline-none focus-visible:underline"
                        style={{ color: 'var(--text)' }}
                      >
                        {article.title}
                      </Link>
                    </h2>

                    <p
                      className="text-xs sm:text-sm leading-relaxed"
                      style={{ color: 'var(--text2)' }}
                    >
                      {article.excerpt}
                    </p>
                  </div>

                  <div
                    className="pt-3 border-t flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <span
                      className="inline-flex items-center gap-1 text-xs font-medium"
                      style={{ color: 'var(--text3)' }}
                    >
                      <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                      <span>{article.levelTag}</span>
                    </span>

                    <Link
                      href={`/kien-thuc/${article.slug}`}
                      className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold transition-opacity hover:opacity-80"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      <span>Đọc bài viết</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Dual CTA Banner */}
        <section
          className="rounded-2xl p-6 sm:p-8 border flex flex-col lg:flex-row lg:items-center justify-between gap-6"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="space-y-2.5 max-w-2xl">
            <div
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--accent-text)' }}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Học xong lý thuyết · Thực hành ngay</span>
            </div>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-bold leading-snug">
              Kiểm tra điểm TOEIC ước tính &amp; Làm thử Bộ 1 miễn phí
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
              Vào ngay phòng thi thử Bộ 1 Đề Thực Chiến WordNest (200 câu đầy đủ Audio 4 giọng, lời
              giải chi tiết tiếng Việt, Sổ từ FSRS v5 và Gia sư 1-1 Cô My) hoặc dùng bảng tính điểm
              TOEIC–CEFR để biết rõ mình đang ở mốc nào.
            </p>
            <div
              className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs font-medium"
              style={{ color: 'var(--text2)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--green-text)' }} />
                Miễn phí Bộ 1 đủ 200 câu
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--green-text)' }} />
                Chấm điểm &amp; phân tích từng Part
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--green-text)' }} />
                Ôn từ vựng FSRS v5 mỗi ngày
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <Link
              href="/?app=1"
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <span>Làm thử Bộ 1 miễn phí</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
            <Link
              href="/tinh-diem-toeic"
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold border inline-flex items-center justify-center gap-2 transition-colors hover:opacity-85"
              style={{
                borderColor: 'var(--border2)',
                backgroundColor: 'var(--bg)',
                color: 'var(--text)',
              }}
            >
              <Calculator className="w-4 h-4 shrink-0" />
              <span>Tính điểm TOEIC &amp; CEFR</span>
            </Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
