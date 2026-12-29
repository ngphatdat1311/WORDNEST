import type { Metadata, Viewport } from 'next';
import { Inter, Lora } from 'next/font/google';
import { ObservabilityProvider } from '@/components/ObservabilityProvider';
import { getPublicSiteOrigin } from '@/lib/app-config';
import {
  buildOrganizationJsonLd,
  buildSoftwareApplicationJsonLd,
  serializeJsonLd,
} from '@/lib/seo-jsonld';
import packageJson from '../../package.json';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-inter',
  display: 'swap',
});

const lora = Lora({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-lora',
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  display: 'swap',
});

const SITE_URL = getPublicSiteOrigin();
const ORGANIZATION_JSONLD = serializeJsonLd(buildOrganizationJsonLd(SITE_URL));
const SOFTWARE_APP_JSONLD = serializeJsonLd(buildSoftwareApplicationJsonLd(SITE_URL));

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: '/',
  },
  title: {
    default: 'WordNest — Luyện Đề TOEIC Thực Chiến, 2.000+ Từ Vựng FSRS & Gia Sư 1-1 Cô My',
    template: '%s',
  },
  description:
    'Nền tảng tự học TOEIC toàn diện: 12 Bộ Đề Thực Chiến độc quyền (2.400 câu đã kiểm định 3 lớp), 2.000+ từ vựng ôn FSRS v5, 373 câu Đi chợ tự lắp đề và Gia sư 1-1 Cô My.',
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    url: SITE_URL,
    siteName: 'WordNest',
    title: 'WordNest — Luyện Đề TOEIC Thực Chiến & Gia Sư 1-1 Cô My',
    description:
      '2.000+ từ vựng sẵn · 12 Bộ Đề Thực Chiến TOEIC (2.400 câu kiểm định 3 lớp) · 373 câu Tự lắp đề · Lời giải tiếng Việt 0đ & Cô My kèm 1-1.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WordNest — Luyện Đề TOEIC Thực Chiến & Gia Sư 1-1 Cô My',
    description:
      'Tự học TOEIC 450 → 990 gọn gàng trên Web & Điện thoại: 2.000+ từ vựng FSRS, 12 bộ đề độc quyền 2.400 câu và Cô My 1-1.',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'WordNest',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F5F0E6' },
    { media: '(prefers-color-scheme: dark)', color: '#161310' },
  ],
};

// Runs synchronously before first paint to prevent light/dark flash (FOUC).
// Matches Zustand's persisted preference or default 'light' cleanly without dark->light flip.
const THEME_INIT_SCRIPT = `(function(){try{var quick=localStorage.getItem('wordnest-theme');if(quick==='dark'||quick==='light'){document.documentElement.setAttribute('data-theme',quick);return;}var raw=localStorage.getItem('wordnest-v2-storage');if(raw){var p=JSON.parse(raw);var t=p&&p.state&&p.state.theme;if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);return;}}document.documentElement.setAttribute('data-theme','light');}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${inter.variable} ${lora.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <meta name="wordnest-app" content={packageJson.version} />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: ORGANIZATION_JSONLD }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: SOFTWARE_APP_JSONLD }}
        />
      </head>
      <body className="antialiased selection:bg-[#8B6F47]/20">
        <ObservabilityProvider />
        {children}
      </body>
    </html>
  );
}
