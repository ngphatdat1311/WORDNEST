import type { MetadataRoute } from 'next';
import { getPublicSiteOrigin } from '../lib/app-config.ts';

function isNonIndexableEnvironment(): boolean {
  const vercelEnv = (process.env.VERCEL_ENV || '').trim().toLowerCase();
  const siteUrl = getPublicSiteOrigin().toLowerCase();
  return vercelEnv === 'preview' || siteUrl.includes('staging.');
}

export default function robots(): MetadataRoute.Robots {
  if (isNonIndexableEnvironment()) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: '/',
        },
      ],
    };
  }
  const siteUrl = getPublicSiteOrigin();
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/gioi-thieu',
          '/bang-gia',
          '/huong-dan',
          '/tinh-diem-toeic',
          '/kien-thuc',
          '/chinh-sach-bao-mat',
          '/dieu-khoan',
          '/chinh-sach-hoan-tien',
          '/giay-phep',
        ],
        disallow: ['/api/', '/admin/', '/giao-vien'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
