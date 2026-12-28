import { NextRequest, NextResponse } from 'next/server';
import { buildAiGeneratedExamsMeta } from '@/lib/ai-generated-exams-meta';
import {
  GITHUB_RAW_MAIN_URL,
  GITHUB_RELEASES_LATEST_DOWNLOAD_URL,
} from '@/lib/app-config';
import {
  getAuthenticatedUser,
  PRIVATE_NO_STORE_HEADERS,
  requireAdminScope,
  requireAuthenticatedUser,
} from '@/lib/auth-session.server';
import { DRIVE_LIBRARY_EXAMS } from '@/lib/drive-exam-catalog';
import {
  compareCatalogVersions,
  LOCAL_EXAM_CATALOG_MANIFEST,
  type ExamCatalogManifest,
} from '@/lib/exam-catalog-version';
import {
  getEffectiveLocalCatalogVersion,
  mergeWithOtaExams,
  OTA_RELEASE_BASE_URL,
  purgeUserOtaPacks,
  syncOtaExamPackFromRemote,
  syncOtaExamPackFromWorker,
} from '@/lib/exam-ota-store.server';
import { isExternalCopyrightedExamsEnabled } from '@/lib/feature-flags';
import { resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { getClientIp, SlidingWindowRateLimiter } from '@/lib/server-cache';
import packageJson from '../../../../package.json';

export const runtime = 'nodejs';
export const maxDuration = 30;

const REMOTE_MANIFEST_URLS = [
  `${OTA_RELEASE_BASE_URL}/exams-manifest.json`,
  `${GITHUB_RELEASES_LATEST_DOWNLOAD_URL}/exams-manifest.json`,
  `${GITHUB_RAW_MAIN_URL}/public/exams-manifest.json`,
];

interface CachedRemoteCheck {
  manifest: ExamCatalogManifest;
  fetchedAt: number;
}

let cachedRemote: CachedRemoteCheck | null = null;
const CACHE_TTL_MS = 15 * 60 * 1000;
const FORCE_REFRESH_COOLDOWN_MS = 60_000;
const examUpdateLimiter = new SlidingWindowRateLimiter(30, 60_000);
let lastRemoteFetchAt = 0;
const inFlightOtaSyncByScope = new Map<
  string,
  Promise<{
    ok: boolean;
    catalogVersion: string;
    syncedExamCount: number;
    downloadedFiles: number;
    error?: string;
  }>
>();

const THIRD_PARTY_HIGHLIGHT_RE =
  /\b(ets\s*20\d{2}|ets\s*toeic|hackers|ybm|sinagong|cambridge\s*\d+|new\s*economy|jim['’]?s\s*toeic)\b/i;

function isDesktopRuntime(): boolean {
  return process.env.WORDNEST_ELECTRON_APP === '1';
}

function getWorkerBaseUrl(): string {
  return (
    process.env.WORDNEST_CLOUD_URL ||
    process.env.WORDNEST_D1_WORKER_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
}

function getEffectiveLibraryExams(userId?: string | null) {
  const allowExternal = isExternalCopyrightedExamsEnabled();
  const base = allowExternal ? DRIVE_LIBRARY_EXAMS : buildAiGeneratedExamsMeta();
  const merged = mergeWithOtaExams(base, userId);
  return allowExternal ? merged : merged.filter((e) => e.examOrigin === 'ai_generated');
}

function sanitizeManifest(raw: unknown): ExamCatalogManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const catalogVersion =
    typeof obj.catalogVersion === 'string' ? obj.catalogVersion.trim().slice(0, 40) : '';
  if (!catalogVersion) return null;
  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt.trim().slice(0, 32) : '';
  const totalExams =
    typeof obj.totalExams === 'number' && Number.isFinite(obj.totalExams)
      ? Math.max(0, Math.round(obj.totalExams))
      : LOCAL_EXAM_CATALOG_MANIFEST.totalExams;
  const totalMediaFiles =
    typeof obj.totalMediaFiles === 'number' && Number.isFinite(obj.totalMediaFiles)
      ? Math.max(0, Math.round(obj.totalMediaFiles))
      : LOCAL_EXAM_CATALOG_MANIFEST.totalMediaFiles;
  const highlights = Array.isArray(obj.highlights)
    ? obj.highlights
        .filter((x): x is string => typeof x === 'string')
        .map((s) => s.trim().slice(0, 200))
        .filter(Boolean)
        .slice(0, 6)
    : [];
  return { catalogVersion, updatedAt, totalExams, totalMediaFiles, highlights };
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = examUpdateLimiter.allow(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Bạn kiểm tra cập nhật kho đề quá nhanh. Vui lòng thử lại sau vài giây.' },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(limit.retryAfterSec),
        },
      }
    );
  }

  const user = await getAuthenticatedUser(req);
  const tier = resolveEffectivePlanTier(user);
  const desktop = isDesktopRuntime();
  // MR-28: Multi-tenant Web allows OTA sync for admins ONLY; single-user Desktop allows entitled learners
  const canOtaSync = desktop
    ? Boolean(user && tier !== 'free')
    : Boolean(user && user.role === 'admin');
  const otaUserId = desktop && user && tier !== 'free' ? user.id : null;

  const force = req.nextUrl.searchParams.get('force') === '1';
  const now = Date.now();
  const withinCooldown = now - lastRemoteFetchAt < FORCE_REFRESH_COOLDOWN_MS;

  let remoteManifest: ExamCatalogManifest | null =
    (!force || withinCooldown) && cachedRemote && now - cachedRemote.fetchedAt < CACHE_TTL_MS
      ? cachedRemote.manifest
      : null;

  if (!remoteManifest) {
    lastRemoteFetchAt = now;
    const appVersion = String(packageJson.version || '3.3.0');
    for (const manifestUrl of REMOTE_MANIFEST_URLS) {
      try {
        const res = await fetch(manifestUrl, {
          headers: {
            'User-Agent': `WordNest-ExamCatalogChecker/${appVersion}`,
            Accept: 'application/json',
          },
          signal: AbortSignal.any([req.signal, AbortSignal.timeout(4500)]),
        });
        if (res.ok) {
          const parsed = sanitizeManifest(await res.json().catch(() => null));
          if (parsed) {
            remoteManifest = parsed;
            cachedRemote = { manifest: parsed, fetchedAt: now };
            break;
          }
        }
      } catch {
        // Try next source or fall back gracefully to local manifest
      }
    }
  }

  const allowExternal = isExternalCopyrightedExamsEnabled();
  const effectiveLocalVersion = getEffectiveLocalCatalogVersion(otaUserId);
  const effectiveLocalTotal = getEffectiveLibraryExams(otaUserId).length;
  const effectiveLatest = remoteManifest || LOCAL_EXAM_CATALOG_MANIFEST;
  const hasExamUpdate =
    compareCatalogVersions(effectiveLatest.catalogVersion, effectiveLocalVersion) > 0;
  const effectiveHighlights = allowExternal
    ? effectiveLatest.highlights
    : effectiveLatest.highlights.filter((h) => !THIRD_PARTY_HIGHLIGHT_RE.test(h));
  const latestTotalExams = allowExternal
    ? Math.max(effectiveLocalTotal, effectiveLatest.totalExams)
    : hasExamUpdate &&
        effectiveLatest.totalExams > effectiveLocalTotal &&
        effectiveLatest.totalExams < DRIVE_LIBRARY_EXAMS.length
      ? effectiveLatest.totalExams
      : effectiveLocalTotal;

  return NextResponse.json(
    {
      localVersion: effectiveLocalVersion,
      latestVersion: effectiveLatest.catalogVersion,
      hasExamUpdate,
      canOtaSync,
      localTotalExams: effectiveLocalTotal,
      latestTotalExams,
      updatedAt: effectiveLatest.updatedAt,
      highlights: effectiveHighlights,
      source: remoteManifest ? 'remote' : 'local',
      checkedAt: new Date(now).toISOString(),
    },
    { headers: { ...PRIVATE_NO_STORE_HEADERS, Vary: 'Cookie, Authorization' } }
  );
}

/**
 * POST /api/exam-updates
 * - Multi-tenant Web (`WORDNEST_ELECTRON_APP !== '1'`): STRICTLY Admin-only (`403` for learners).
 * - Single-user Desktop (`WORDNEST_ELECTRON_APP === '1'`): Authenticated paid learner syncs
 *   ONLY Worker-authorized entitled assets into `users/<uidHash>/exam-packs/`; `free` tier gets `403`
 *   and any stale paid pack is purged (`MR-28` / `D3`).
 */
export async function POST(req: NextRequest) {
  const desktop = isDesktopRuntime();

  if (!desktop) {
    const auth = await requireAdminScope(req, ['content_ops', 'sys_ops'], {
      auditDeniedAction: 'admin_scope_denied',
      auditTarget: 'exam_updates_ota_sync',
    });
    if (auth.errorResponse) return auth.errorResponse;

    if (process.env.VERCEL === '1') {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Bản Web trên Vercel dùng ổ đĩa chỉ-đọc nên không đồng bộ OTA xuống đĩa cục bộ. Hãy cập nhật kho đề qua R2 (`npm run upload:r2:all`) hoặc redeploy Web.',
        },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const ip = getClientIp(req.headers);
    const limit = examUpdateLimiter.allow(`post::admin::${auth.user.id}::${ip}`);
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Thao tác quá nhanh. Vui lòng thử lại sau vài giây.' },
        {
          status: 429,
          headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(limit.retryAfterSec) },
        }
      );
    }

    const scopeKey = 'web-admin';
    if (!inFlightOtaSyncByScope.has(scopeKey)) {
      const p = syncOtaExamPackFromRemote(AbortSignal.timeout(25_000)).finally(() => {
        inFlightOtaSyncByScope.delete(scopeKey);
      });
      inFlightOtaSyncByScope.set(scopeKey, p);
    }
    const result = await inFlightOtaSyncByScope.get(scopeKey)!;
    cachedRemote = null;
    const effectiveTotal = getEffectiveLibraryExams().length;

    return NextResponse.json(
      {
        ...result,
        localVersion: getEffectiveLocalCatalogVersion(),
        localTotalExams: effectiveTotal,
      },
      {
        status: result.ok ? 200 : 502,
        headers: PRIVATE_NO_STORE_HEADERS,
      }
    );
  }

  // Desktop single-user entitlement-gated OTA sync
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const ip = getClientIp(req.headers);
  const limit = examUpdateLimiter.allow(`post::desktop::${auth.user.id}::${ip}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Thao tác quá nhanh. Vui lòng thử lại sau vài giây.' },
      {
        status: 429,
        headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(limit.retryAfterSec) },
      }
    );
  }

  const tier = resolveEffectivePlanTier(auth.user);
  if (tier === 'free') {
    // Downgrade/free guard: immediately purge any previously cached paid offline pack for this user
    purgeUserOtaPacks(auth.user.id);
    return NextResponse.json(
      {
        ok: false,
        code: 'PAID_PLAN_REQUIRED_FOR_OTA',
        error: 'Gói Trải Nghiệm đã có sẵn 2 đề mẫu miễn phí. Nâng cấp gói Tự Học trở lên để tải thêm gói đề offline.',
        requiredTier: 'self_study',
        upgradeUrl: '/bang-gia',
      },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const workerUrl = getWorkerBaseUrl();
  if (!workerUrl || !auth.sessionToken) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Chưa kết nối máy chủ Cloud để đồng bộ gói đề trả phí.',
      },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const scopeKey = `desktop:${auth.user.id}`;
  if (!inFlightOtaSyncByScope.has(scopeKey)) {
    const p = syncOtaExamPackFromWorker({
      workerUrl,
      bearerToken: auth.sessionToken,
      userId: auth.user.id,
      signal: AbortSignal.timeout(25_000),
    }).finally(() => {
      inFlightOtaSyncByScope.delete(scopeKey);
    });
    inFlightOtaSyncByScope.set(scopeKey, p);
  }

  const result = await inFlightOtaSyncByScope.get(scopeKey)!;
  cachedRemote = null;
  const effectiveTotal = getEffectiveLibraryExams(auth.user.id).length;

  return NextResponse.json(
    {
      ...result,
      localVersion: getEffectiveLocalCatalogVersion(auth.user.id),
      localTotalExams: effectiveTotal,
    },
    {
      status: result.ok ? 200 : 502,
      headers: PRIVATE_NO_STORE_HEADERS,
    }
  );
}

/**
 * DELETE /api/exam-updates
 * Purges the current user's downloaded paid offline packs (`users/<uidHash>/exam-packs/`).
 */
export async function DELETE(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  const purged = purgeUserOtaPacks(auth.user.id);
  return NextResponse.json(
    { ok: purged.ok },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
