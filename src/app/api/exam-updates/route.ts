import { NextRequest, NextResponse } from 'next/server';
import {
  GITHUB_RAW_MAIN_URL,
  GITHUB_RELEASES_LATEST_DOWNLOAD_URL,
} from '@/lib/app-config';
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
  syncOtaExamPackFromRemote,
} from '@/lib/exam-ota-store.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { isExternalCopyrightedExamsEnabled } from '@/lib/feature-flags';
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
let inFlightOtaSync: Promise<Awaited<ReturnType<typeof syncOtaExamPackFromRemote>>> | null = null;

const THIRD_PARTY_HIGHLIGHT_RE =
  /\b(ets\s*20\d{2}|ets\s*toeic|hackers|ybm|sinagong|cambridge\s*\d+|new\s*economy|jim['’]?s\s*toeic)\b/i;

function getEffectiveLibraryExams() {
  const allowExternal = isExternalCopyrightedExamsEnabled();
  const base = allowExternal
    ? DRIVE_LIBRARY_EXAMS
    : DRIVE_LIBRARY_EXAMS.filter((e) => e.examOrigin === 'ai_generated');
  const merged = mergeWithOtaExams(base);
  return allowExternal ? merged : merged.filter((e) => e.examOrigin === 'ai_generated');
}

function sanitizeManifest(raw: unknown): ExamCatalogManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const catalogVersion = typeof obj.catalogVersion === 'string' ? obj.catalogVersion.trim().slice(0, 40) : '';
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
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec), 'Cache-Control': 'no-store' } }
    );
  }

  const force = req.nextUrl.searchParams.get('force') === '1';
  const now = Date.now();
  const withinCooldown = now - lastRemoteFetchAt < FORCE_REFRESH_COOLDOWN_MS;

  let remoteManifest: ExamCatalogManifest | null =
    (!force || withinCooldown) && cachedRemote && now - cachedRemote.fetchedAt < CACHE_TTL_MS
      ? cachedRemote.manifest
      : null;

  if (!remoteManifest) {
    lastRemoteFetchAt = now;
    const appVersion = String(packageJson.version || '2.12.1');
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
  const effectiveLocalVersion = getEffectiveLocalCatalogVersion();
  const effectiveLocalTotal = getEffectiveLibraryExams().length;
  const effectiveLatest = remoteManifest || LOCAL_EXAM_CATALOG_MANIFEST;
  const hasExamUpdate =
    compareCatalogVersions(
      effectiveLatest.catalogVersion,
      effectiveLocalVersion
    ) > 0;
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
      canOtaSync: true,
      localTotalExams: effectiveLocalTotal,
      latestTotalExams,
      updatedAt: effectiveLatest.updatedAt,
      highlights: effectiveHighlights,
      source: remoteManifest ? 'remote' : 'local',
      checkedAt: new Date(now).toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

/**
 * POST /api/exam-updates
 * Downloads and installs the latest OTA Exam Pack directly into local userData (`exam-packs/`)
 * so all Desktop/Web apps receive new exams immediately without rebuilding or reinstalling the app.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const ip = getClientIp(req.headers);
  const limit = examUpdateLimiter.allow(`post::${auth.user.id}::${ip}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Thao tác quá nhanh. Vui lòng thử lại sau vài giây.' },
      {
        status: 429,
        headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(limit.retryAfterSec) },
      }
    );
  }

  // Single-flight lock prevents concurrent OTA syncs from corrupting/overwriting ota-catalog.json
  if (!inFlightOtaSync) {
    inFlightOtaSync = syncOtaExamPackFromRemote(AbortSignal.timeout(25_000)).finally(() => {
      inFlightOtaSync = null;
    });
  }
  const result = await inFlightOtaSync;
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
