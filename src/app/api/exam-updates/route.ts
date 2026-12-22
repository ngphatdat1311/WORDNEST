import { NextRequest, NextResponse } from 'next/server';
import {
  compareCatalogVersions,
  LOCAL_EXAM_CATALOG_MANIFEST,
  type ExamCatalogManifest,
} from '@/lib/exam-catalog-version';

export const runtime = 'nodejs';
export const maxDuration = 10;

const REMOTE_MANIFEST_URL =
  'https://raw.githubusercontent.com/ngphatdat1311/WORDNEST/main/public/exams-manifest.json';

interface CachedRemoteCheck {
  manifest: ExamCatalogManifest;
  fetchedAt: number;
}

let cachedRemote: CachedRemoteCheck | null = null;
const CACHE_TTL_MS = 15 * 60 * 1000;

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
  const force = req.nextUrl.searchParams.get('force') === '1';
  const now = Date.now();

  let remoteManifest: ExamCatalogManifest | null =
    !force && cachedRemote && now - cachedRemote.fetchedAt < CACHE_TTL_MS
      ? cachedRemote.manifest
      : null;

  if (!remoteManifest) {
    try {
      const res = await fetch(REMOTE_MANIFEST_URL, {
        headers: {
          'User-Agent': 'WordNest-ExamCatalogChecker/2.8',
          Accept: 'application/json',
        },
        signal: AbortSignal.any([req.signal, AbortSignal.timeout(4500)]),
      });
      if (res.ok) {
        const parsed = sanitizeManifest(await res.json().catch(() => null));
        if (parsed) {
          remoteManifest = parsed;
          cachedRemote = { manifest: parsed, fetchedAt: now };
        }
      }
    } catch {
      // Fall back gracefully to local manifest if offline or GitHub not pushed yet
    }
  }

  const effectiveLatest = remoteManifest || LOCAL_EXAM_CATALOG_MANIFEST;
  const hasExamUpdate =
    compareCatalogVersions(
      effectiveLatest.catalogVersion,
      LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion
    ) > 0;

  return NextResponse.json(
    {
      localVersion: LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion,
      latestVersion: effectiveLatest.catalogVersion,
      hasExamUpdate,
      localTotalExams: LOCAL_EXAM_CATALOG_MANIFEST.totalExams,
      latestTotalExams: effectiveLatest.totalExams,
      updatedAt: effectiveLatest.updatedAt,
      highlights: effectiveLatest.highlights,
      source: remoteManifest ? 'remote' : 'local',
      checkedAt: new Date(now).toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
