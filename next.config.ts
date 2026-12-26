import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';
const isElectronBuild =
  process.env.WORDNEST_ELECTRON_BUILD === '1' ||
  process.env.WORDNEST_ELECTRON_APP === '1' ||
  Boolean(process.env.ELECTRON_RUN_AS_NODE);
const rawMediaBase = (process.env.NEXT_PUBLIC_MEDIA_BASE_URL || '').trim().replace(/\/+$/, '');
const mediaOrigin = /^https?:\/\/[^\s/]+/i.test(rawMediaBase) ? rawMediaBase : '';
const mediaHosts = Array.from(new Set(['https://media.wordnest.vn', mediaOrigin].filter(Boolean))).join(' ');

const CSP_DIRECTIVES = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://www.youtube.com https://s.ytimg.com`,
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${mediaHosts} https://i.ytimg.com https://*.ytimg.com https://*.ggpht.com https://lh3.googleusercontent.com https://img.vietqr.io`,
  `media-src 'self' blob: data: ${mediaHosts} https://*.r2.dev https://*.googlevideo.com`,
  "font-src 'self' data:",
  `connect-src 'self' blob: data: ${mediaHosts} https://api-merchant.payos.vn https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io https://us.i.posthog.com https://eu.i.posthog.com https://generativelanguage.googleapis.com https://*.supabase.co https://*.workers.dev${isDev || isElectronBuild ? ' http://127.0.0.1:* http://localhost:*' : ''}`,
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://pay.payos.vn",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  serverExternalPackages: ['node-edge-tts', 'ws'],
  images: {
    unoptimized: true,
  },
  async headers() {
    const baseSecurityHeaders = [
      { key: 'Content-Security-Policy', value: CSP_DIRECTIVES },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-DNS-Prefetch-Control', value: 'on' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), geolocation=(), payment=(), microphone=(self)',
      },
      ...(!isDev
        ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
        : []),
    ];

    return [
      {
        source: '/(.*)',
        headers: baseSecurityHeaders,
      },
      {
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }],
      },
      {
        source: '/exams-latex/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-cache, must-revalidate' }],
      },
      {
        source: '/exams-transcripts/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-cache, must-revalidate' }],
      },
      {
        source: '/exams-manifest.json',
        headers: [{ key: 'Cache-Control', value: 'no-cache, must-revalidate' }],
      },
      {
        source: '/exam-audio/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/exam-images/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/exam-covers/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
