import type { Metadata, Viewport } from 'next';
import { Inter, Lora } from 'next/font/google';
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

export const metadata: Metadata = {
  title: 'WordNest — Luyện Đề TOEIC/IELTS Thực Chiến, Từ Vựng FSRS & Gia Sư AI Cô My',
  description:
    'Nền tảng tự học tiếng Anh toàn diện: Đề Thực Chiến WordNest kèm lời giải chi tiết, ôn từ vựng thông minh FSRS v5, luyện nghe chép video và gia sư 1-1 Cô My.',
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
    <html lang="vi" className={`${inter.variable} ${lora.variable}`} suppressHydrationWarning>
      <head>
        <meta name="wordnest-app" content={packageJson.version} />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased selection:bg-[#8B6F47]/20">{children}</body>
    </html>
  );
}
