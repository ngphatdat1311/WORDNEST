import { NextResponse, type NextRequest } from 'next/server';
import {
  isExternalCopyrightedExamsEnabled,
  isWordNestExclusiveAssetPath,
} from '@/lib/feature-flags';

/**
 * Next.js 16 Proxy guard for static exam assets under `public/`.
 *
 * When external copyrighted exams are disabled (default & commercial builds),
 * blocks direct static serving of third-party publisher files
 * (ETS / Hackers / YBM / Sinagong / Cambridge) and returns 404 Not Found.
 */
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Defense-in-depth: static explanation banks are server-only under
  // `src/server-data/exam-explanations` and served exclusively via `/api/exam-explanations`.
  if (pathname === '/exam-explanations' || pathname.startsWith('/exam-explanations/')) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  if (isExternalCopyrightedExamsEnabled()) {
    return NextResponse.next();
  }

  if (!isWordNestExclusiveAssetPath(pathname)) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  return NextResponse.next();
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
  ],
};
