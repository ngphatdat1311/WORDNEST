import { NextRequest, NextResponse } from 'next/server';
import {
  cloudGatewayGetMe,
  computePasswordVersion,
  dbFindUserById,
  dbIsDeviceActive,
  dbListUsers,
  getStorageMode,
  isCloudGatewayMode,
  PublicAuthUser,
  SESSION_COOKIE_NAME,
  setRequestBearerToken,
  toPublicUser,
  verifySessionToken,
} from './auth-db.server';
import { sanitizeIpCandidate } from './server-cache';

export const PRIVATE_NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
} as const;

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function extractHostname(hostHeader: string | null | undefined): string {
  const raw = String(hostHeader || '').split(',')[0].trim().toLowerCase();
  if (!raw) return '';
  if (raw.startsWith('[')) {
    const endBracket = raw.indexOf(']');
    return endBracket >= 0 ? raw.slice(0, endBracket + 1) : raw;
  }
  return raw.split(':')[0] || '';
}

/**
 * Determines whether auth/session cookies should carry the `Secure` attribute.
 * In production behind HTTPS reverse proxies (Nginx/Cloudflare/Vercel/Docker),
 * `req.nextUrl.protocol` can appear as `http:` internally, so we default to `true`
 * in production unless serving directly over loopback (e.g. Electron Desktop local
 * `http://127.0.0.1:3210`) without `x-forwarded-proto: https`.
 */
export function shouldUseSecureCookie(req: NextRequest): boolean {
  if (process.env.NODE_ENV !== 'production') return false;
  const forwardedProto = (req.headers.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (forwardedProto === 'https' || req.nextUrl.protocol === 'https:') {
    return true;
  }
  const host = extractHostname(
    req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host
  );
  if (LOOPBACK_HOSTS.has(host)) {
    return false;
  }
  return true;
}

/**
 * Resolves the canonical public app origin for OAuth redirect_uri & PayOS returnUrl.
 * Prioritizes operator-configured NEXT_PUBLIC_APP_URL / WORDNEST_APP_URL / VERCEL_URL
 * rather than blindly trusting spoofable proxy headers.
 */
export function resolvePublicAppOrigin(req: NextRequest): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || process.env.WORDNEST_APP_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed env and fall back cleanly
    }
  }
  const vercelUrl = (process.env.VERCEL_URL || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (vercelUrl && !/[\s/\\@]/.test(vercelUrl)) {
    return `https://${vercelUrl}`;
  }
  return req.nextUrl.origin;
}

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

export async function resolveAuthenticatedSession(req: NextRequest): Promise<{
  user: PublicAuthUser | null;
  deviceEvicted: boolean;
  deviceId?: string;
}> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (isCloudGatewayMode()) {
    // Enter AsyncLocalStorage synchronously BEFORE the first `await` so caller continuations
    // (after `await requireAuthenticatedUser(req)`) reliably inherit the Bearer token.
    setRequestBearerToken(token);
    if (!token) return { user: null, deviceEvicted: false };
    const cloudUser = await cloudGatewayGetMe(token);
    if (!cloudUser || cloudUser.disabled) {
      setRequestBearerToken(undefined);
      return { user: null, deviceEvicted: false };
    }
    return { user: cloudUser, deviceEvicted: false };
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    // Strictly local-dev opt-in preview bypass: impossible in production builds (`NODE_ENV === 'production'`)
    // and never permitted against Cloudflare D1.
    if (isLocalDevAutoLoginEnabled()) {
      const users = await dbListUsers();
      const learner = users.find((u) => u.role === 'learner' && !u.disabled);
      if (learner) return { user: toPublicUser(learner), deviceEvicted: false };
    }
    return { user: null, deviceEvicted: false };
  }
  const record = await dbFindUserById(payload.uid);
  if (!record || record.disabled) return { user: null, deviceEvicted: false };
  // Revoke any old session immediately when the user's password has been changed/reset
  const expectedPv = computePasswordVersion(record.passwordHash);
  if (!payload.pv || payload.pv !== expectedPv) {
    return { user: null, deviceEvicted: false };
  }
  // Enforce max 2 concurrent devices for learners: if device #1 was evicted by device #3
  // or remotely logged out via AccountProfileModal, reject its session token immediately!
  if (record.role !== 'admin' && payload.did) {
    const active = await dbIsDeviceActive(record.id, payload.did);
    if (!active) {
      return { user: null, deviceEvicted: true };
    }
  }
  return { user: toPublicUser(record), deviceEvicted: false, deviceId: payload.did };
}

export async function getAuthenticatedUser(req: NextRequest): Promise<PublicAuthUser | null> {
  const res = await resolveAuthenticatedSession(req);
  return res.user;
}

export async function requireAuthenticatedUser(
  req: NextRequest
): Promise<
  | { user: PublicAuthUser; sessionToken?: string; deviceId?: string; errorResponse?: never }
  | { user?: never; sessionToken?: never; deviceId?: never; errorResponse: NextResponse }
> {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return { errorResponse: csrfErr };

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (isCloudGatewayMode()) {
    setRequestBearerToken(token);
  }

  const session = await resolveAuthenticatedSession(req);
  if (!session.user) {
    if (isCloudGatewayMode()) setRequestBearerToken(undefined);
    return {
      errorResponse: NextResponse.json(
        { error: 'Phiên đăng nhập hết hạn hoặc chưa đăng nhập.' },
        { status: 401 }
      ),
    };
  }
  return { user: session.user, sessionToken: token, deviceId: session.deviceId };
}

export async function requireAdminUser(
  req: NextRequest
): Promise<
  | { user: PublicAuthUser; sessionToken?: string; deviceId?: string; errorResponse?: never }
  | { user?: never; sessionToken?: never; deviceId?: never; errorResponse: NextResponse }
> {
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
  // Security (W1-02): Only trust a reverse-proxy header explicitly configured by the operator
  // via TRUSTED_PROXY_HEADER, or Vercel's platform-set x-vercel-forwarded-for when running on Vercel.
  // Never trust client-spoofable cf-ray / cf-connecting-ip / x-forwarded-for on standalone servers.
  const trustedHeader = (process.env.TRUSTED_PROXY_HEADER || '').trim().toLowerCase();
  if (trustedHeader) {
    const val = req.headers.get(trustedHeader);
    if (val) {
      const parts = val
        .split(',')
        .map((s) => sanitizeIpCandidate(s))
        .filter((s): s is string => Boolean(s));
      const picked = parts[parts.length - 1];
      if (picked) return picked;
    }
    return 'direct-client';
  }
  if (process.env.VERCEL) {
    const vercelVal = req.headers.get('x-vercel-forwarded-for');
    if (vercelVal) {
      const parts = vercelVal
        .split(',')
        .map((s) => sanitizeIpCandidate(s))
        .filter((s): s is string => Boolean(s));
      const picked = parts[parts.length - 1];
      if (picked) return picked;
    }
  }
  return 'direct-client';
}
