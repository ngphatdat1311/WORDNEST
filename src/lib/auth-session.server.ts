import { NextRequest, NextResponse } from 'next/server';
import {
  computePasswordVersion,
  dbFindUserById,
  dbListUsers,
  getStorageMode,
  PublicAuthUser,
  SESSION_COOKIE_NAME,
  toPublicUser,
  verifySessionToken,
} from './auth-db.server';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Defense-in-depth CSRF check for state-changing requests.
 * Rejects cross-origin browser requests even if SameSite cookie behavior varies.
 */
export function verifySameOriginRequest(req: NextRequest): NextResponse | null {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) return null;

  const secFetchSite = (req.headers.get('sec-fetch-site') || '').trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return NextResponse.json(
      { error: 'Yêu cầu bị từ chối do vi phạm chính sách bảo mật nguồn gốc (CSRF).' },
      { status: 403 }
    );
  }

  const origin = (req.headers.get('origin') || '').trim();
  if (origin) {
    try {
      const originUrl = new URL(origin);
      const reqHost = (req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host)
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (originUrl.host.toLowerCase() !== reqHost) {
        return NextResponse.json(
          { error: 'Nguồn yêu cầu (Origin) không khớp với máy chủ ứng dụng.' },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json({ error: 'Header Origin không hợp lệ.' }, { status: 403 });
    }
  }
  return null;
}

export function isLocalDevAutoLoginEnabled(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.WORDNEST_DEV_AUTO_LOGIN === '1' &&
    getStorageMode() === 'local_file'
  );
}

export async function getAuthenticatedUser(req: NextRequest): Promise<PublicAuthUser | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) {
    // Strictly local-dev opt-in preview bypass: impossible in production builds (`NODE_ENV === 'production'`)
    // and never permitted against Cloudflare D1.
    if (isLocalDevAutoLoginEnabled()) {
      const users = await dbListUsers();
      const learner = users.find((u) => u.role === 'learner' && !u.disabled);
      if (learner) return toPublicUser(learner);
    }
    return null;
  }
  const record = await dbFindUserById(payload.uid);
  if (!record || record.disabled) return null;
  // Revoke any old session immediately when the user's password has been changed/reset
  const expectedPv = computePasswordVersion(record.passwordHash);
  if (!payload.pv || payload.pv !== expectedPv) {
    return null;
  }
  return toPublicUser(record);
}

export async function requireAuthenticatedUser(
  req: NextRequest
): Promise<{ user: PublicAuthUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }> {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return { errorResponse: csrfErr };

  const user = await getAuthenticatedUser(req);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Phiên đăng nhập hết hạn hoặc chưa đăng nhập.' },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export async function requireAdminUser(
  req: NextRequest
): Promise<{ user: PublicAuthUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }> {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth;
  if (auth.user.role !== 'admin') {
    return {
      errorResponse: NextResponse.json(
        { error: 'Chỉ tài khoản Quản trị viên (Admin) mới có quyền thực hiện thao tác này.' },
        { status: 403 }
      ),
    };
  }
  return auth;
}

export function getClientIp(req: NextRequest): string {
  const trustedHeader = (process.env.TRUSTED_PROXY_HEADER || '').trim().toLowerCase();
  if (trustedHeader) {
    const val = req.headers.get(trustedHeader);
    if (val) return val.split(',')[0].trim();
  }
  // Only trust Cloudflare IP header when genuine Cloudflare edge ray header is also present
  if (req.headers.get('cf-ray')) {
    const cfIp = req.headers.get('cf-connecting-ip');
    if (cfIp) return cfIp.split(',')[0].trim();
  }
  // Do NOT blindly trust spoofable x-forwarded-for / x-real-ip without TRUSTED_PROXY_HEADER
  return 'direct-client';
}
