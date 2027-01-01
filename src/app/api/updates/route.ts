import { NextRequest, NextResponse } from 'next/server';
import {
  GITHUB_OWNER,
  WORDNEST_RELEASES_REPO,
  WORDNEST_SOURCE_REPO,
} from '@/lib/app-config';
import { getClientIp, SlidingWindowRateLimiter, TtlLruCache } from '@/lib/server-cache';
import { extractChangelogSection, toUserFriendlyReleaseNotes } from '@/lib/release-notes';
import packageJson from '../../../../package.json';

const GITHUB_REPO = (process.env.WORDNEST_RELEASES_REPO || WORDNEST_RELEASES_REPO).trim();
const GITHUB_FALLBACK_REPO = WORDNEST_SOURCE_REPO;

interface UpdateApiPayload {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  mandatory?: boolean;
  releaseName: string;
  releaseDate?: string;
  releaseNotes: string;
  releaseUrl: string;
  assets: Array<{ name: string; url: string; size: number }>;
}

const updateCache = new TtlLruCache<UpdateApiPayload>(4, 15 * 60 * 1000);
const updateLimiter = new SlidingWindowRateLimiter(30, 60_000);
const FORCE_REFRESH_COOLDOWN_MS = 60_000;
let lastGithubFetchAt = 0;
let lastKnownPayload: UpdateApiPayload | null = null;

function isAllowedGithubUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return host === 'github.com' || host === 'objects.githubusercontent.com' || host.endsWith('.githubusercontent.com');
  } catch {
    return false;
  }
}

function compareSemver(a: string, b: string): number {
  const parse = (ver: string) => {
    const clean = String(ver || '').replace(/^v/i, '').trim();
    const withoutBuild = clean.split('+')[0] || '';
    const [core, pre = ''] = withoutBuild.split('-');
    const nums = core.split('.').map((n) => parseInt(n, 10) || 0);
    return { nums, pre };
  };
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.nums.length, pb.nums.length, 3);
  for (let i = 0; i < len; i++) {
    const diff = (pa.nums[i] || 0) - (pb.nums[i] || 0);
    if (diff !== 0) return diff;
  }
  // Stable release is strictly newer than a pre-release with the same core version
  if (!pa.pre && pb.pre) return 1;
  if (pa.pre && !pb.pre) return -1;
  return pa.pre.localeCompare(pb.pre);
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
  const currentVersion = String(packageJson.version || '2.12.1');

  // Enforce a 60s server-side cooldown even on `?force=1` to protect GitHub's 60 req/hr quota
  const withinCooldown = Date.now() - lastGithubFetchAt < FORCE_REFRESH_COOLDOWN_MS;
  if (!force || withinCooldown) {
    const cached = updateCache.get('latest');
    if (cached) {
      return NextResponse.json(cached, {
        headers: { 'Cache-Control': 'public, max-age=300', 'X-WordNest-Cache': 'HIT' },
      });
    }
  }

  const githubHeaders: Record<string, string> = {
    'User-Agent': `WordNest/${currentVersion}`,
    Accept: 'application/vnd.github+json',
  };
  if (process.env.GITHUB_TOKEN) {
    githubHeaders.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    let res = await fetch(
      `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
      {
        headers: githubHeaders,
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
      }
    );
    if (!res.ok && GITHUB_REPO !== GITHUB_FALLBACK_REPO) {
      res = await fetch(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_FALLBACK_REPO}/releases/latest`,
        {
          headers: githubHeaders,
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
        }
      );
    }

    if (!res.ok) {
      if (lastKnownPayload) {
        return NextResponse.json(lastKnownPayload, {
          headers: { 'Cache-Control': 'public, max-age=120', 'X-WordNest-Cache': 'STALE' },
        });
      }
      if (!force) {
        return NextResponse.json(
          {
            currentVersion,
            latestVersion: currentVersion,
            hasUpdate: false,
            releaseName: `WordNest v${currentVersion}`,
            releaseNotes: '',
            releaseUrl: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
            assets: [],
            offline: true,
          },
          { status: 200, headers: { 'Cache-Control': 'no-store', 'X-WordNest-Cache': 'DEGRADED' } }
        );
      }
      return NextResponse.json(
        { error: 'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    lastGithubFetchAt = Date.now();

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
          { signal: AbortSignal.any([request.signal, AbortSignal.timeout(5000)]) }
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
          .filter((a) => typeof a?.name === 'string' && isAllowedGithubUrl(a?.browser_download_url))
          .map((a) => ({
            name: String(a.name),
            url: String(a.browser_download_url),
            size: Number(a.size || 0),
          }))
      : [];

    const fallbackReleaseUrl = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
    const hasUpdate = compareSemver(latestVersion, currentVersion) > 0;
    const friendlyReleaseNotes = toUserFriendlyReleaseNotes(releaseNotes, latestVersion);
    const payload: UpdateApiPayload = {
      currentVersion,
      latestVersion,
      hasUpdate,
      mandatory: hasUpdate,
      releaseName: String(release.name || `WordNest v${latestVersion}`),
      releaseDate: release.published_at,
      releaseNotes: friendlyReleaseNotes,
      releaseUrl: isAllowedGithubUrl(release.html_url) ? release.html_url : fallbackReleaseUrl,
      assets,
    };

    lastKnownPayload = payload;
    updateCache.set('latest', payload);
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=300', 'X-WordNest-Cache': 'MISS' },
    });
  } catch {
    if (lastKnownPayload) {
      return NextResponse.json(lastKnownPayload, {
        headers: { 'Cache-Control': 'public, max-age=120', 'X-WordNest-Cache': 'STALE' },
      });
    }
    if (!force) {
      return NextResponse.json(
        {
          currentVersion,
          latestVersion: currentVersion,
          hasUpdate: false,
          releaseName: `WordNest v${currentVersion}`,
          releaseNotes: '',
          releaseUrl: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
          assets: [],
          offline: true,
        },
        { status: 200, headers: { 'Cache-Control': 'no-store', 'X-WordNest-Cache': 'DEGRADED' } }
      );
    }
    return NextResponse.json(
      { error: 'Hiện chưa kiểm tra được cập nhật mới. Bạn vui lòng thử lại sau ít phút.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
