/**
 * Cloudflare R2 / CDN Media URL Resolver (`media.wordnest.vn`)
 *
 * Keeps exclusive WordNest exam media (`/exam-audio/...`, `/exam-images/...`,
 * `/exam-covers/...`) decoupled from Google Drive and Next.js origin bandwidth.
 *
 * - When `NEXT_PUBLIC_MEDIA_BASE_URL` is configured (e.g. `https://media.wordnest.vn`),
 *   static media paths are transparently rewritten to the R2 custom domain with HTTP Range 206 support.
 * - When unset (local development or offline Electron desktop mode), paths stay cleanly relative (`/exam-...`).
 */

const R2_ELIGIBLE_PREFIXES = ['/exam-audio/', '/exam-images/', '/exam-covers/'] as const;

export function getMediaBaseUrl(overrideBase?: string): string {
  const raw = (overrideBase ?? process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? '').trim();
  if (!raw) return '';
  if (!/^https?:\/\/[^\s/]+/i.test(raw)) return '';
  return raw.replace(/\/+$/, '');
}

export function isR2EligibleMediaPath(url: string | undefined | null): boolean {
  if (!url) return false;
  return R2_ELIGIBLE_PREFIXES.some((prefix) => url.startsWith(prefix));
}

export function resolveMediaUrl(
  url: string | undefined,
  overrideBase?: string
): string | undefined {
  if (!url) return url;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }
  const base = getMediaBaseUrl(overrideBase);
  if (!base || !isR2EligibleMediaPath(trimmed)) {
    return trimmed;
  }
  return `${base}${trimmed}`;
}
