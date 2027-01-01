import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lightbulb,
  ListOrdered,
  Sparkles,
} from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/marketing/MarketingChrome';
import { APP_NAME, getPublicSiteOrigin } from '@/lib/app-config';
import {
  KNOWLEDGE_ARTICLES,
  getKnowledgeArticleBySlug,
  getRelatedKnowledgeArticles,
  type KnowledgeArticleCallout,
} from '@/lib/knowledge-articles';
import { serializeJsonLd } from '@/lib/seo-jsonld';

export function generateStaticParams(): Array<{ slug: string }> {
  return KNOWLEDGE_ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getKnowledgeArticleBySlug(slug);
  if (!article) {
    return {
      title: 'Không tìm thấy bài viết — WordNest',
    };
  }

  return {
    title: `${article.title} — WordNest`,
    description: article.metaDescription,
    keywords: article.keywords,
    alternates: {
      canonical: `/kien-thuc/${article.slug}`,
    },
    openGraph: {
      title: article.title,
      description: article.metaDescription,
      url: `/kien-thuc/${article.slug}`,
      type: 'article',
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      locale: 'vi_VN',
      siteName: APP_NAME,
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description: article.metaDescription,
    },
  };
}

function getCalloutStyles(tone: KnowledgeArticleCallout['tone']) {
  if (tone === 'warning') {
    return {
      bg: 'var(--wood-soft)',
      border: 'var(--wood)',
      titleColor: 'var(--wood)',
      Icon: AlertTriangle,
    };
  }
  if (tone === 'example') {
    return {
      bg: 'var(--blue-soft)',
      border: 'var(--blue-text)',
      titleColor: 'var(--blue-text)',
      Icon: BookOpen,
    };
  }
  return {
    bg: 'var(--accent-soft)',
    border: 'var(--accent)',
    titleColor: 'var(--accent-text)',
    Icon: Lightbulb,
  };
}

export default async function KienThucArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getKnowledgeArticleBySlug(slug);
  if (!article) {
    notFound();
  }

  const relatedArticles = getRelatedKnowledgeArticles(article);
  const origin = getPublicSiteOrigin().replace(/\/+$/, '');
  const articleUrl = `${origin}/kien-thuc/${article.slug}`;

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.metaDescription,
    inLanguage: 'vi',
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    keywords: article.keywords.join(', '),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    author: {
      '@type': 'Organization',
      name: `${APP_NAME} Academic Team`,
      url: origin,
    },
    publisher: {
      '@type': 'Organization',
      name: APP_NAME,
      url: origin,
      logo: {
        '@type': 'ImageObject',
        url: `${origin}/icons/icon-512.png`,
      },
    },
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleJsonLd) }}
      />

      <MarketingHeader />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {/* Breadcrumb */}
        <nav aria-label="Đường dẫn" className="flex items-center gap-2 text-xs sm:text-sm">
          <Link
            href="/kien-thuc"
            className="inline-flex items-center gap-1.5 font-semibold hover:underline"
            style={{ color: 'var(--accent-text)' }}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Trung tâm Kiến thức TOEIC</span>
          </Link>
          <span style={{ color: 'var(--text3)' }} aria-hidden="true">
            /
          </span>
          <span className="truncate" style={{ color: 'var(--text3)' }}>
            {article.categoryLabel}
          </span>
        </nav>

        {/* Warm Paper Article Shell */}
        <article
          className="bg-warm-card rounded-2xl sm:rounded-3xl border p-5 sm:p-8 lg:p-10 space-y-8"
          style={{ borderColor: 'var(--border)' }}
        >
          {/* Article Header */}
          <header className="space-y-4 border-b pb-6" style={{ borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="px-2.5 py-1 rounded-lg font-semibold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                {article.categoryLabel}
              </span>
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium border"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                <span>{article.levelTag}</span>
              </span>
              <span
                className="inline-flex items-center gap-1 font-medium"
                style={{ color: 'var(--text3)' }}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{article.readingMinutes} phút đọc</span>
              </span>
            </div>

            <h1 className="font-serif-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-tight">
              {article.title}
            </h1>

            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text2)' }}>
              {article.excerpt}
            </p>
          </header>

          {/* Key Takeaways + Short TOC */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <section
              aria-label="Điểm cốt lõi cần nhớ"
              className="md:col-span-7 rounded-2xl p-4 sm:p-5 border space-y-2.5"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
              }}
            >
              <div
                className="text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                style={{ color: 'var(--green-text)' }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Tóm tắt nhanh trong 30 giây</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                {article.keyTakeaways.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--accent)' }}
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>

            <nav
              aria-label="Mục lục bài viết"
              className="md:col-span-5 rounded-2xl p-4 sm:p-5 border space-y-2.5"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
              }}
            >
              <div
                className="text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                style={{ color: 'var(--accent-text)' }}
              >
                <ListOrdered className="w-4 h-4 shrink-0" />
                <span>Mục lục ngắn</span>
              </div>
              <ol className="space-y-2 text-xs sm:text-sm">
                {article.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="hover:underline leading-snug block"
                      style={{ color: 'var(--text2)' }}
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>

          {/* Article Sections */}
          <div className="space-y-8">
            {article.sections.map((section) => {
              const calloutStyle = section.callout
                ? getCalloutStyles(section.callout.tone)
                : null;
              return (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24 space-y-4"
                >
                  <h2
                    className="font-serif-display text-xl sm:text-2xl font-bold leading-snug"
                    style={{ color: 'var(--text)' }}
                  >
                    {section.heading}
                  </h2>

                  {section.paragraphs.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="text-sm sm:text-base leading-7 sm:leading-8"
                      style={{ color: 'var(--text2)' }}
                    >
                      {paragraph}
                    </p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul
                      className="space-y-2.5 pl-1 text-sm sm:text-base leading-7"
                      style={{ color: 'var(--text2)' }}
                    >
                      {section.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5">
                          <CheckCircle2
                            className="w-4 h-4 mt-1.5 shrink-0"
                            style={{ color: 'var(--accent-text)' }}
                          />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.table && (
                    <div
                      className="overflow-x-auto rounded-xl border"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[480px]">
                        <thead>
                          <tr
                            className="border-b"
                            style={{
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                            }}
                          >
                            {section.table.headers.map((header) => (
                              <th
                                key={header}
                                className="px-3.5 py-3 font-bold whitespace-nowrap"
                                style={{ color: 'var(--text)' }}
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {section.table.rows.map((row, rowIdx) => (
                            <tr
                              key={row[0] + rowIdx}
                              className="border-b last:border-b-0"
                              style={{ borderColor: 'var(--border)' }}
                            >
                              {row.map((cell, cellIdx) => (
                                <td
                                  key={cell + cellIdx}
                                  className={`px-3.5 py-3 ${cellIdx === 0 ? 'font-semibold' : ''}`}
                                  style={{
                                    color: cellIdx === 0 ? 'var(--text)' : 'var(--text2)',
                                  }}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {section.callout && calloutStyle && (
                    <div
                      className="rounded-2xl p-4 sm:p-5 border-l-4 space-y-1.5"
                      style={{
                        backgroundColor: calloutStyle.bg,
                        borderLeftColor: calloutStyle.border,
                      }}
                    >
                      <div
                        className="text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                        style={{ color: calloutStyle.titleColor }}
                      >
                        <calloutStyle.Icon className="w-4 h-4 shrink-0" />
                        <span>{section.callout.title}</span>
                      </div>
                      <p
                        className="text-xs sm:text-sm leading-relaxed"
                        style={{ color: 'var(--text)' }}
                      >
                        {section.callout.body}
                      </p>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </article>

        {/* Dual CTA Banner */}
        <section
          className="rounded-2xl p-6 sm:p-8 border flex flex-col md:flex-row md:items-center justify-between gap-5"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="space-y-2 max-w-xl">
            <div
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--accent-text)' }}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Áp dụng ngay vào đề thi thật</span>
            </div>
            <h2 className="font-serif-display text-xl sm:text-2xl font-bold leading-snug">
              Kiểm tra mốc điểm &amp; Làm thử Bộ 1 Đề Thực Chiến WordNest miễn phí
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
              Đo ngay mức điểm TOEIC hiện tại hoặc vào phòng thi làm thử Bộ 1 (200 câu đủ Audio 4
              giọng, lời giải chi tiết tiếng Việt, Sổ từ FSRS v5 và Gia sư 1-1 Cô My).
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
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
              <span>Tính điểm TOEIC</span>
            </Link>
          </div>
        </section>

        {/* Related Articles */}
        <section aria-label="Bài viết liên quan" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-display text-xl font-bold">Bài viết liên quan</h2>
            <Link
              href="/kien-thuc"
              className="text-xs sm:text-sm font-semibold hover:underline"
              style={{ color: 'var(--accent-text)' }}
            >
              Xem tất cả 6 bài →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {relatedArticles.map((related) => (
              <Link
                key={related.slug}
                href={`/kien-thuc/${related.slug}`}
                className="bg-warm-card rounded-2xl border p-5 space-y-2.5 transition-transform duration-150 hover:-translate-y-0.5 block"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                    {related.categoryLabel}
                  </span>
                  <span style={{ color: 'var(--text3)' }}>{related.readingMinutes} phút đọc</span>
                </div>
                <h3
                  className="font-serif-display text-base sm:text-lg font-bold leading-snug"
                  style={{ color: 'var(--text)' }}
                >
                  {related.title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {related.excerpt}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
