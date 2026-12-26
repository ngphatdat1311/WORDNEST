import type { MetadataRoute } from 'next';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://wordnest.vn').replace(/\/$/, '');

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
        disallow: ['/api/', '/admin/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
