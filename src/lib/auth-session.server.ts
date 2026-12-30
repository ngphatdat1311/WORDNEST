import { NextRequest, NextResponse } from 'next/server';
import {
  formatAdminAuditDetail,
  formatRequiredScopesVi,
  hasAdminScope,
  type AdminScope,
} from './admin-rbac';
import {
  cloudGatewayGetMeDetailed,
  computePasswordVersion,
  dbCheckDeviceStatus,
  dbFindUserById,
  dbListUsers,
  dbRecordAuditEvent,
  DEVICE_COOKIE_NAME,
  ensureLocalSessionSecretLoaded,
  getStorageMode,
  isCloudGatewayMode,
  type PublicAuthUser,
  SESSION_COOKIE_NAME,
  setRequestBearerToken,
  toPublicUser,
  verifySessionToken,
} from './auth-db.server';
import { revokeOfflineAuthSession } from './auth/auth-storage.server';
import { resolveEffectivePlanTier } from './plan-entitlements';
import { getClientIp as resolveClientIpFromHeaders } from './server-cache';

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
 * Prioritizes operator-configured WORDNEST_APP_URL / NEXT_PUBLIC_APP_URL (matching app-config.ts)
 * and only uses VERCEL_URL in Preview deployments — never leaking `.vercel.app` into Production.
 */
export function resolvePublicAppOrigin(req: NextRequest): string {
  const configured = (process.env.WORDNEST_APP_URL || process.env.NEXT_PUBLIC_APP_URL || '')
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
  if ((process.env.VERCEL_ENV || '').trim().toLowerCase() === 'preview') {
    const vercelUrl = (process.env.VERCEL_URL || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (vercelUrl && !/[\s/\\@]/.test(vercelUrl)) {
      return `https://${vercelUrl}`;
    }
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

  const trustProxyHost = Boolean(process.env.VERCEL || process.env.TRUSTED_PROXY_HEADER);
  const reqHost = (
    (trustProxyHost ? req.headers.get('x-forwarded-host') : null) ||
    req.headers.get('host') ||
    req.nextUrl.host
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  const origin = (req.headers.get('origin') || '').trim();
  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host.toLowerCase() !== reqHost) {
        return NextResponse.json(
          { error: 'Nguồn yêu cầu (Origin) không khớp với máy chủ ứng dụng.' },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json({ error: 'Header Origin không hợp lệ.' }, { status: 403 });
    }
  } else {
    const referer = (req.headers.get('referer') || '').trim();
    if (referer) {
      try {
        const refererUrl = new URL(referer);
        if (refererUrl.host.toLowerCase() !== reqHost) {
          return NextResponse.json(
            { error: 'Nguồn yêu cầu (Referer) không khớp với máy chủ ứng dụng.' },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json({ error: 'Header Referer không hợp lệ.' }, { status: 403 });
      }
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

export async function revokeAuthenticatedOfflineSnapshot(
  req?: NextRequest
): Promise<void> {
  const token = req?.cookies.get(SESSION_COOKIE_NAME)?.value;
  await revokeOfflineAuthSession({ token, incrementGeneration: true });
}

export async function resolveAuthenticatedSession(
  req: NextRequest,
  options?: { bypassCache?: boolean }
): Promise<{
  user: PublicAuthUser | null;
  deviceEvicted: boolean;
  deviceId?: string;
  offlineMode?: boolean;
  clockAnomalyDetected?: boolean;
  offlinePaidGraceDisabled?: boolean;
  transientError?: boolean;
}> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const expectedDeviceId = req.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim() || undefined;
  if (isCloudGatewayMode()) {
    // Enter AsyncLocalStorage synchronously BEFORE the first `await` so caller continuations
    // (after `await requireAuthenticatedUser(req)`) reliably inherit the Bearer token.
    setRequestBearerToken(token);
    if (!token) return { user: null, deviceEvicted: false, offlineMode: false };
    const cloudSession = await cloudGatewayGetMeDetailed(token, {
      expectedDeviceId,
      bypassCache: options?.bypassCache,
    });
    if (!cloudSession.user || cloudSession.user.disabled) {
      setRequestBearerToken(undefined);
      return { user: null, deviceEvicted: cloudSession.deviceEvicted, offlineMode: false };
    }
    return {
      user: cloudSession.user,
      deviceEvicted: false,
      deviceId: cloudSession.deviceId,
      offlineMode: Boolean(cloudSession.offlineMode),
      ...(cloudSession.clockAnomalyDetected ? { clockAnomalyDetected: true } : {}),
      ...(cloudSession.offlinePaidGraceDisabled ? { offlinePaidGraceDisabled: true } : {}),
    };
  }

  await ensureLocalSessionSecretLoaded();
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
  const record = await dbFindUserById(payload.uid, { bypassCache: options?.bypassCache });
  if (!record || record.disabled) return { user: null, deviceEvicted: false };
  // Revoke any old session immediately when the user's password has been changed/reset
  const expectedPv = computePasswordVersion(record.passwordHash);
  if (!payload.pv || payload.pv !== expectedPv) {
    return { user: null, deviceEvicted: false };
  }
  // Enforce active device check for ALL roles including Admins whenever `did` is present (SEC-01):
  // - If confirmed revoked/evicted: reject immediately with `deviceEvicted: true`.
  // - If transient D1/network error: fail-closed (`user: null`) WITHOUT marking `deviceEvicted: true`
  //   so we never wipe the user's valid session cookie during a brief D1 hiccup.
  if (payload.did) {
    const status = await dbCheckDeviceStatus(record.id, payload.did);
    if (status === 'revoked') {
      return { user: null, deviceEvicted: true };
    }
    if (status === 'error') {
      return { user: null, deviceEvicted: false, transientError: true };
    }
  }
  return { user: toPublicUser(record), deviceEvicted: false, deviceId: payload.did };
}

export async function getAuthenticatedUser(req: NextRequest): Promise<PublicAuthUser | null> {
  const res = await resolveAuthenticatedSession(req);
  return res.user;
}

export async function requireAuthenticatedUser(
  req: NextRequest,
  options?: { bypassCache?: boolean }
): Promise<
  | {
      user: PublicAuthUser;
      sessionToken?: string;
      deviceId?: string;
      offlineMode?: boolean;
      errorResponse?: never;
    }
  | {
      user?: never;
      sessionToken?: never;
      deviceId?: never;
      offlineMode?: never;
      errorResponse: NextResponse;
    }
> {
  const csrfErr = verifySameOriginRequest(req);
  if (csrfErr) return { errorResponse: csrfErr };

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (isCloudGatewayMode()) {
    setRequestBearerToken(token);
  }

  const session = await resolveAuthenticatedSession(req, options);
  if (!session.user) {
    if (isCloudGatewayMode()) setRequestBearerToken(undefined);
    return {
      errorResponse: NextResponse.json(
        { error: 'Phiên đăng nhập hết hạn hoặc chưa đăng nhập.' },
        { status: 401 }
      ),
    };
  }
  return {
    user: session.user,
    sessionToken: token,
    deviceId: session.deviceId,
    ...(session.offlineMode ? { offlineMode: true } : {}),
  };
}

export async function requireAdminUser(
  req: NextRequest,
  options?: { bypassCache?: boolean }
): Promise<
  | { user: PublicAuthUser; sessionToken?: string; deviceId?: string; errorResponse?: never }
  | { user?: never; sessionToken?: never; deviceId?: never; errorResponse: NextResponse }
> {
  const auth = await requireAuthenticatedUser(req, {
    ...options,
    bypassCache: options?.bypassCache ?? true,
  });
  if (auth.errorResponse) return auth;
  if (auth.user.role !== 'admin') {
    return {
      errorResponse: NextResponse.json(
        { error: 'Chỉ tài khoản Quản trị viên (Admin) mới có quyền thực hiện thao tác này.' },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      ),
    };
  }
  return auth;
}

/**
 * Enforces fine-grained server-side Admin RBAC scopes against the fresh DB user record.
 * - `owner` automatically satisfies every scope.
 * - Legacy single-owner Admin accounts (`adminScopes == null`) resolve to `['owner']`.
 * - Non-matching scoped Admins receive HTTP 403 and a safe `admin_scope_denied` audit entry
 *   on non-GET mutations (or whenever `auditDeniedAction` is supplied).
 */
export async function requireAdminScope(
  req: NextRequest,
  required: AdminScope | readonly AdminScope[],
  opts?: { auditDeniedAction?: string; auditTarget?: string }
): Promise<
  | { user: PublicAuthUser; sessionToken?: string; deviceId?: string; errorResponse?: never }
  | { user?: never; sessionToken?: never; deviceId?: never; errorResponse: NextResponse }
> {
  // Always validate Admin RBAC scopes against fresh DB/Worker state (even on sensitive GETs like
  // export-all / users/:id/data / ai-keys) so revoked/demoted admins lose access immediately.
  const auth = await requireAdminUser(req, { bypassCache: true });
  if (auth.errorResponse) return auth;
  if (!hasAdminScope(auth.user, required)) {
    const missingLabel = formatRequiredScopesVi(required);
    const shouldAudit =
      Boolean(opts?.auditDeniedAction) ||
      (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS');
    if (shouldAudit) {
      await dbRecordAuditEvent({
        actor: auth.user.username,
        action: opts?.auditDeniedAction || 'admin_scope_denied',
        target: opts?.auditTarget || req.nextUrl?.pathname || 'admin_api',
        detail: formatAdminAuditDetail({
          result: 'denied',
          summary: `Từ chối truy cập ${req.method} ${req.nextUrl?.pathname || ''} (thiếu quyền: ${missingLabel}).`,
        }),
      });
    }
    return {
      errorResponse: NextResponse.json(
        {
          error: `Tài khoản quản trị của bạn chưa được cấp quyền "${missingLabel}" cho thao tác này.`,
          code: 'ADMIN_SCOPE_DENIED',
          requiredScopes: Array.isArray(required) ? [...required] : [required],
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      ),
    };
  }
  return auth;
}

export async function requireTeacherOrAdminUser(
  req: NextRequest
): Promise<
  | { user: PublicAuthUser; sessionToken?: string; deviceId?: string; errorResponse?: never }
  | { user?: never; sessionToken?: never; deviceId?: never; errorResponse: NextResponse }
> {
  const auth = await requireAuthenticatedUser(req, { bypassCache: true });
  if (auth.errorResponse) return auth;
  if (
    auth.user.role !== 'admin' &&
    auth.user.role !== 'teacher' &&
    auth.user.role !== 'club_leader'
  ) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Chỉ tài khoản Giáo viên, Ban Chủ Nhiệm CLB hoặc Admin mới có quyền truy cập.' },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      ),
    };
  }
  if (auth.user.role === 'club_leader' && resolveEffectivePlanTier(auth.user) !== 'club') {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Gói Lớp Học / CLB đã hết hạn. Vui lòng gia hạn gói CLB để tiếp tục quản lý lớp học.',
          code: 'PLAN_EXPIRED_RENEW_REQUIRED',
          upgradeUrl: '/bang-gia',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      ),
    };
  }
  if (auth.user.role === 'admin' && !hasAdminScope(auth.user, 'class_ops')) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            'Tài khoản quản trị của bạn chưa được cấp quyền "Quản lý lớp học" cho thao tác này.',
          code: 'ADMIN_SCOPE_DENIED',
        },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
      ),
    };
  }
  return auth;
}

export function getClientIp(req: NextRequest): string {
  // Security (W1-02 / T7-17): Unified trusted-proxy IP resolution (TRUSTED_PROXY_HEADER ->
  // Vercel x-vercel-forwarded-for -> CF_PAGES cf-connecting-ip) with per-client fingerprint
  // fallback to prevent both IP spoofing and single-bucket global DoS.
  return resolveClientIpFromHeaders(req.headers, { strictProxyOnly: true });
}
