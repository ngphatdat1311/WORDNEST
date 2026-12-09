import { NextRequest, NextResponse } from 'next/server';
import { getClientIp, SlidingWindowRateLimiter, TtlLruCache } from '@/lib/server-cache';
import { extractChangelogSection } from '@/lib/release-notes';
import packageJson from '../../../../package.json';

const GITHUB_OWNER = 'ngphatdat1311';
const GITHUB_REPO = 'WORDNEST';

interface UpdateApiPayload {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseName: string;
  releaseDate?: string;
  releaseNotes: string;
  releaseUrl: string;
  assets: Array<{ name: string; url: string; size: number }>;
}

const updateCache = new TtlLruCache<UpdateApiPayload>(4, 15 * 60 * 1000);
const updateLimiter = new SlidingWindowRateLimiter(30, 60_000);

function compareSemver(a: string, b: string): number {
  const pa = String(a || '')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const limit = updateLimiter.allow(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Bạn kiểm tra cập nhật quá nhanh. Vui lòng thử lại sau vài giây.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  const force = request.nextUrl.searchParams.get('force') === '1';
  const currentVersion = String(packageJson.version || '2.5.0');

  if (!force) {
    const cached = updateCache.get('latest');
    if (cached) {
      return NextResponse.json(cached, {
        headers: { 'Cache-Control': 'public, max-age=300', 'X-WordNest-Cache': 'HIT' },
      });
    }
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
      {
        headers: {
          'User-Agent': `WordNest/${currentVersion}`,
          Accept: 'application/vnd.github+json',
        },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: `Không thể kiểm tra GitHub Releases (HTTP ${res.status}).` },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const release = (await res.json()) as {
      tag_name?: string;
      name?: string;
      body?: string;
      published_at?: string;
      html_url?: string;
      assets?: Array<{ name?: string; browser_download_url?: string; size?: number }>;
    };

    const latestVersion = String(release.tag_name || '').replace(/^v/i, '').trim() || currentVersion;
    let releaseNotes = String(release.body || '').trim();

    // Fallback: if GitHub Release body is empty, extract matching section from CHANGELOG.md on GitHub
    if (!releaseNotes && latestVersion) {
      try {
        const clRes = await fetch(
          `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/main/CHANGELOG.md`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (clRes.ok) {
          const clText = await clRes.text();
          releaseNotes = extractChangelogSection(clText, latestVersion);
        }
      } catch {
        // Ignore optional fallback errors
      }
    }

    const assets = Array.isArray(release.assets)
      ? release.assets
          .filter((a) => typeof a?.name === 'string' && typeof a?.browser_download_url === 'string')
          .map((a) => ({
            name: String(a.name),
            url: String(a.browser_download_url),
            size: Number(a.size || 0),
          }))
      : [];

    const payload: UpdateApiPayload = {
      currentVersion,
      latestVersion,
      hasUpdate: compareSemver(latestVersion, currentVersion) > 0,
      releaseName: String(release.name || `WordNest v${latestVersion}`),
      releaseDate: release.published_at,
      releaseNotes,
      releaseUrl:
        release.html_url || `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
      assets,
    };

    updateCache.set('latest', payload);
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=300', 'X-WordNest-Cache': 'MISS' },
    });
  } catch {
    return NextResponse.json(
      { error: 'Không thể kết nối GitHub Releases lúc này.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
