import { NextRequest, NextResponse } from 'next/server';
import { isExternalCopyrightedExamsEnabled } from '@/lib/feature-flags';
import { getClientIp, SlidingWindowRateLimiter } from '@/lib/server-cache';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';
export const maxDuration = 60;

const driveMediaLimiter = new SlidingWindowRateLimiter(120, 60_000);
const DRIVE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function buildDriveDownloadUrl(fileId: string): string {
  return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
}

async function proxyDriveMedia(req: NextRequest, method: 'GET' | 'HEAD') {
  if (!isExternalCopyrightedExamsEnabled()) {
    return NextResponse.json(
      { error: 'Phiên bản thương mại WordNest chỉ phục vụ kho đề độc quyền sạch bản quyền.' },
      { status: 404 }
    );
  }

  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const ip = getClientIp(req.headers);
  const rl = driveMediaLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Bạn tải tài nguyên hơi nhanh, vui lòng thử lại sau vài giây.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const { ALLOWED_DRIVE_MEDIA } = await import('@/lib/drive-media-allowlist.server');
  const fileId = (req.nextUrl.searchParams.get('id') || '').trim();
  const meta = Object.hasOwn(ALLOWED_DRIVE_MEDIA, fileId)
    ? ALLOWED_DRIVE_MEDIA[fileId]
    : undefined;
  if (!meta) {
    return NextResponse.json({ error: 'Tài nguyên đề thi không hợp lệ.' }, { status: 404 });
  }

  const upstreamHeaders: Record<string, string> = {
    'User-Agent': DRIVE_UA,
  };
  const rangeHeader = req.headers.get('range');
  if (rangeHeader && /^bytes=\d*-\d*(,\s*\d*-\d*)*$/i.test(rangeHeader.trim())) {
    upstreamHeaders.Range = rangeHeader.trim();
  }

  try {
    const upstream = await fetch(buildDriveDownloadUrl(fileId), {
      method,
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(25_000)]),
    });

    if (upstream.status === 416) {
      const h416 = new Headers({ Vary: 'Range' });
      const cr = upstream.headers.get('content-range');
      if (cr) h416.set('Content-Range', cr);
      return new NextResponse(null, { status: 416, headers: h416 });
    }

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: 'Google Drive tạm thời quá tải hoặc chưa thể tải tệp lúc này.' },
        { status: upstream.status === 404 ? 404 : 502 }
      );
    }

    const ct = (upstream.headers.get('content-type') || '').toLowerCase();
    // Guard against Google Drive HTML quota/virus interstitial pages
    if (ct.includes('text/html')) {
      return NextResponse.json(
        { error: 'Google Drive đang giới hạn lượt tải tạm thời cho tệp này. Vui lòng thử lại sau ít phút.' },
        { status: 503 }
      );
    }

    const resHeaders = new Headers();
    resHeaders.set('Content-Type', meta.mime);
    resHeaders.set('Accept-Ranges', 'bytes');
    resHeaders.set('Vary', 'Range');
    resHeaders.set('Cache-Control', 'public, max-age=3600');
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) resHeaders.set('Content-Length', contentLength);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) resHeaders.set('Content-Range', contentRange);

    if (method === 'HEAD') {
      return new NextResponse(null, { status: upstream.status, headers: resHeaders });
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return new NextResponse(null, { status: 499 });
    }
    return NextResponse.json({ error: 'Lỗi kết nối khi tải đề từ thư viện.' }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  return proxyDriveMedia(req, 'GET');
}

export async function HEAD(req: NextRequest) {
  return proxyDriveMedia(req, 'HEAD');
}
