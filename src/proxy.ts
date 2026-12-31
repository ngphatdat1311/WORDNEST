import { NextResponse, type NextRequest } from 'next/server';
import {
  isExternalCopyrightedExamsEnabled,
  isWordNestExclusiveAssetPath,
} from '@/lib/feature-flags';
import {
  applyMaintenanceEnvOverride,
  buildMaintenanceHtmlResponse,
  buildMaintenanceJsonResponse,
  DEFAULT_MAINTENANCE_CONFIG,
  isMaintenanceActiveNow,
  isMaintenanceAllowlistedPath,
  normalizeMaintenanceConfig,
  parseMaintenanceEnvOverride,
  type MaintenanceConfig,
} from '@/lib/maintenance-mode';
import {
  encodeHex,
  SESSION_COOKIE_NAME,
  verifySessionTokenAsync,
} from '@/lib/shared-auth-core';

/**
 * Operational free sample static paths allowed to be served directly from `public/` (C-3 / MR-01).
 * All 22 paid TOEIC exams and 50 `mini-lc-*.mp3` clips are relocated to `src/server-data/exam-assets/`
 * and MUST NEVER be served directly as unauthenticated static files.
 */
const FREE_PUBLIC_EXAM_ASSET_RE =
  /^(?:exams-latex\/toeic-ai-450-t1-(?:lc|rc)\.tex|exam-audio\/toeic-ai-450-t1-lc\.mp3|exams-transcripts\/toeic-ai-450-t1-lc\.json|exam-images\/toeic-ai-450-t1-lc-q[1-6]\.jpg|exam-covers\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.(?:jpg|jpeg|png|webp)|exams\/[a-z0-9-]+-sample-1\.pdf|audio\/(?:dictation-toeic-[a-z0-9-]+|placement-l\d+)\.mp3)$/i;

const PAID_MINI_LC_AUDIO_RE = /^audio\/mini-lc-/i;

const STATIC_EXAM_ASSET_PREFIXES = [
  '/exam-explanations',
  '/exams-latex',
  '/exam-covers',
  '/exam-images',
  '/exams-transcripts',
  '/exam-audio',
  '/exams',
  '/audio',
] as const;

const MAINTENANCE_STATUS_CACHE_TTL_MS = 5_000;
let cachedProxyMaintenance: { config: MaintenanceConfig; expiresAt: number } | null = null;

export function resetProxyMaintenanceCache(): void {
  cachedProxyMaintenance = null;
}

function notFoundNoStore(): NextResponse {
  return new NextResponse('Not Found', {
    status: 404,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
    },
  });
}

function isStaticExamAssetPath(pathname: string): boolean {
  for (const prefix of STATIC_EXAM_ASSET_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return false;
}

function handleStaticExamAssetGuard(pathname: string): NextResponse {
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

async function resolveProxySigningSecrets(): Promise<string[]> {
  const secrets: string[] = [];
  const envSession = (process.env.WORDNEST_SESSION_SECRET || '').trim();
  if (envSession) secrets.push(envSession);

  const d1Secret = (process.env.WORDNEST_D1_API_SECRET || '').trim();
  if (process.env.NODE_ENV !== 'production' && d1Secret && globalThis.crypto?.subtle) {
    try {
      const digest = await globalThis.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`wn-session::${d1Secret}`)
      );
      const derived = encodeHex(new Uint8Array(digest));
      if (derived && !secrets.includes(derived)) {
        secrets.push(derived);
      }
    } catch {
      // Ignore crypto errors and fail-closed
    }
  }
  return secrets;
}

async function hasValidAdminSessionCookie(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
  if (!token) return false;
  const secrets = await resolveProxySigningSecrets();
  if (secrets.length === 0) return false;
  for (const secret of secrets) {
    const payload = await verifySessionTokenAsync(token, secret);
    if (payload && payload.role === 'admin') {
      return true;
    }
  }
  return false;
}

async function resolveEffectiveMaintenanceForProxy(
  request: NextRequest
): Promise<MaintenanceConfig> {
  // Fast-path 0ms emergency env kill-switch (always fail-closed immediately)
  if (parseMaintenanceEnvOverride(process.env)) {
    return applyMaintenanceEnvOverride(DEFAULT_MAINTENANCE_CONFIG, process.env);
  }

  const now = Date.now();
  if (cachedProxyMaintenance && now < cachedProxyMaintenance.expiresAt) {
    return cachedProxyMaintenance.config;
  }

  let resolved: MaintenanceConfig = { ...DEFAULT_MAINTENANCE_CONFIG };
  try {
    const workerBase = (
      process.env.WORDNEST_D1_WORKER_URL ||
      process.env.WORDNEST_CLOUD_URL ||
      ''
    )
      .trim()
      .replace(/\/+$/, '');
    const statusUrl = workerBase
      ? `${workerBase}/public/system-status`
      : `${request.nextUrl.origin}/api/system-status`;

    const res = await fetch(statusUrl, {
      method: 'GET',
      cache: 'no-store',
      headers: { 'x-wordnest-internal-probe': '1' },
      signal: AbortSignal.timeout(1200),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as {
        maintenanceMode?: unknown;
        value?: { maintenanceMode?: unknown };
      } | null;
      const rawMaint = data?.maintenanceMode ?? data?.value?.maintenanceMode ?? null;
      if (rawMaint && typeof rawMaint === 'object') {
        resolved = normalizeMaintenanceConfig(rawMaint, DEFAULT_MAINTENANCE_CONFIG);
      }
    }
  } catch {
    // Keep safe default if status endpoint is transiently unreachable
  }

  cachedProxyMaintenance = {
    config: resolved,
    expiresAt: now + MAINTENANCE_STATUS_CACHE_TTL_MS,
  };
  return resolved;
}

async function handleMaintenanceGate(request: NextRequest): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname;
  const maintenanceConfig = await resolveEffectiveMaintenanceForProxy(request);

  if (!isMaintenanceActiveNow(maintenanceConfig)) {
    return NextResponse.next();
  }

  // Admin bypass: verify signed HMAC-SHA256 `wn_session` cookie with Web Crypto
  if (await hasValidAdminSessionCookie(request)) {
    return NextResponse.next();
  }

  // API routes receive structured HTTP 503 JSON
  if (pathname.startsWith('/api/')) {
    const raw = buildMaintenanceJsonResponse(maintenanceConfig);
    return new NextResponse(raw.body, {
      status: raw.status,
      headers: raw.headers,
    });
  }

  // Web routes return HTTP 503 HTML directly (never rewrite to App Router, which would overwrite status to 200 OK)
  const htmlRes = buildMaintenanceHtmlResponse(maintenanceConfig);
  return new NextResponse(htmlRes.body, {
    status: htmlRes.status,
    headers: htmlRes.headers,
  });
}

/**
 * Next.js 16 Proxy guard:
 *  A. Static exam asset protection under `public/` (synchronous fast path, 100% unchanged):
 *     1. Always blocks `/exam-explanations/*` (server-only).
 *     2. Always blocks `/audio/mini-lc-*` (paid Custom Bank listening clips).
 *     3. Always blocks all 22 paid WordNest exam static paths.
 *     4. Blocks third-party copyrighted books unless explicitly enabled.
 *  B. Fail-closed Maintenance & Updating Mode gate for Web pages & business APIs:
 *     - Allowlists PayOS webhooks, `/api/admin/*`, `/api/auth/*`, `/api/health`, `/api/system-status`,
 *       `/bao-tri`, `/admin`, and Next/PWA static assets.
 *     - Allows verified Admin `wn_session` cookies (HMAC-SHA256 via Web Crypto).
 *     - Returns HTTP 503 + `Retry-After` + `Cache-Control: private, no-store` for blocked traffic.
 */
export function proxy(request: NextRequest): NextResponse {
  const pathname = request.nextUrl.pathname;

  // A. Static exam asset guard (strictly synchronous for defense-in-depth & existing test parity)
  if (isStaticExamAssetPath(pathname)) {
    return handleStaticExamAssetGuard(pathname);
  }

  // B. Allowlisted routes are ALWAYS open (even during maintenance / updating)
  if (isMaintenanceAllowlistedPath(pathname)) {
    return NextResponse.next();
  }

  // C. Fail-closed Maintenance & Updating gate (async; Next.js awaits returned Promises transparently)
  return handleMaintenanceGate(request) as unknown as NextResponse;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
