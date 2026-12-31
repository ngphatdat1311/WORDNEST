import type { MetadataRoute } from 'next';
import { getPublicSiteOrigin } from '../lib/app-config.ts';
import { KNOWLEDGE_ARTICLES } from '../lib/knowledge-articles.ts';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getPublicSiteOrigin().replace(/\/$/, '');
  const now = new Date();
  const knowledgeArticleEntries: MetadataRoute.Sitemap = KNOWLEDGE_ARTICLES.map((article) => ({
    url: `${siteUrl}/kien-thuc/${article.slug}`,
    lastModified: new Date(article.updatedAt),
    changeFrequency: 'monthly',
    priority: 0.75,
  }));
  return [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${siteUrl}/gioi-thieu`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${siteUrl}/bang-gia`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/huong-dan`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/tinh-diem-toeic`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${siteUrl}/tai-ung-dung`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${siteUrl}/kien-thuc`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    ...knowledgeArticleEntries,
    {
      url: `${siteUrl}/chinh-sach-bao-mat`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${siteUrl}/dieu-khoan`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${siteUrl}/chinh-sach-hoan-tien`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    {
      url: `${siteUrl}/giay-phep`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];
}
