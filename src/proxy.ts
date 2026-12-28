import { NextResponse, type NextRequest } from 'next/server';
import {
  isExternalCopyrightedExamsEnabled,
  isWordNestExclusiveAssetPath,
} from '@/lib/feature-flags';

/**
 * Operational free sample static paths allowed to be served directly from `public/` (C-3 / MR-01).
 * All 22 paid TOEIC exams and 50 `mini-lc-*.mp3` clips are relocated to `src/server-data/exam-assets/`
 * and MUST NEVER be served directly as unauthenticated static files.
 */
const FREE_PUBLIC_EXAM_ASSET_RE =
  /^(?:exams-latex\/toeic-ai-450-t1-(?:lc|rc)\.tex|exam-audio\/toeic-ai-450-t1-lc\.mp3|exams-transcripts\/toeic-ai-450-t1-lc\.json|exam-images\/toeic-ai-450-t1-lc-q[1-6]\.jpg|exam-covers\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.(?:jpg|jpeg|png|webp)|exams\/[a-z0-9-]+-sample-1\.pdf|audio\/(?:dictation-toeic-[a-z0-9-]+|placement-l\d+)\.mp3)$/i;

const PAID_MINI_LC_AUDIO_RE = /^audio\/mini-lc-/i;

function notFoundNoStore(): NextResponse {
  return new NextResponse('Not Found', {
    status: 404,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
    },
  });
}

/**
 * Next.js 16 Proxy guard for static exam assets under `public/`.
 *
 * 1. Always blocks `/exam-explanations/*` (server-only under `src/server-data/exam-explanations/`).
 * 2. Always blocks `/audio/mini-lc-*` (paid Custom Bank listening clips).
 * 3. Always blocks all 22 paid WordNest exam static paths under `/exams-latex/`, `/exam-audio/`,
 *    `/exams-transcripts/`, `/exam-images/` — they must go through entitlement-gated `/api/exam-pack-asset`.
 * 4. When external copyrighted exams are disabled (default & commercial builds), blocks third-party books.
 */
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const normalized = pathname.replace(/^\/+/, '');

  // 1. Defense-in-depth: static explanation banks are server-only
  if (pathname === '/exam-explanations' || pathname.startsWith('/exam-explanations/')) {
    return notFoundNoStore();
  }

  // 2. Paid mini-listening clips are server-only and served via `/api/exam-pack-asset`
  if (PAID_MINI_LC_AUDIO_RE.test(normalized)) {
    return notFoundNoStore();
  }

  // Allow free dictation audio clips under `/audio/`
  if (normalized.startsWith('audio/')) {
    return FREE_PUBLIC_EXAM_ASSET_RE.test(normalized) ? NextResponse.next() : notFoundNoStore();
  }

  // 3. Always allow public covers and the 2 operational free TOEIC sample exams
  if (FREE_PUBLIC_EXAM_ASSET_RE.test(normalized)) {
    return NextResponse.next();
  }

  // 4. Block ALL paid WordNest exam static paths (must go through authenticated `/api/exam-pack-asset`)
  if (isWordNestExclusiveAssetPath(pathname)) {
    return notFoundNoStore();
  }

  // 5. Third-party copyrighted publisher assets
  if (isExternalCopyrightedExamsEnabled()) {
    return NextResponse.next();
  }

  return notFoundNoStore();
}

export const config = {
  matcher: [
    '/exam-explanations/:path*',
    '/exams-latex/:path*',
    '/exam-covers/:path*',
    '/exam-images/:path*',
    '/exams-transcripts/:path*',
    '/exam-audio/:path*',
    '/exams/:path*',
    '/audio/:path*',
  ],
};
