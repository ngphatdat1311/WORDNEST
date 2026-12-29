import type { MetadataRoute } from 'next';
import { MARKETING_ORIGIN } from '../lib/app-config.ts';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || MARKETING_ORIGIN).replace(/\/$/, '');

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/gioi-thieu',
          '/bang-gia',
          '/huong-dan',
          '/chinh-sach-bao-mat',
          '/dieu-khoan',
          '/chinh-sach-hoan-tien',
        ],
        disallow: ['/api/', '/admin/', '/giao-vien'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
