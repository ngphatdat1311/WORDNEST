/**
 * Cloudflare R2 / CDN Media URL Resolver (`media.wordnest.vn`)
 *
 * Keeps exclusive WordNest exam media (`/exam-audio/...`, `/exam-images/...`,
 * `/exam-covers/...`) decoupled from Google Drive and Next.js origin bandwidth.
 *
 * - When `NEXT_PUBLIC_MEDIA_BASE_URL` is configured with a valid `https://` origin
 *   (e.g. `https://media.wordnest.vn`), static media paths are transparently rewritten
 *   to the R2 custom domain with HTTP Range 206 support.
 * - When unset or invalid (non-HTTPS, malformed origin, credentials), paths stay cleanly
 *   relative (`/exam-...`) so local development and Electron desktop mode keep working.
 */

const R2_ELIGIBLE_PREFIXES = ['/exam-audio/', '/exam-images/', '/exam-covers/'] as const;
const SCHEME_PREFIX_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

function hasPathTraversal(rawPath: string): boolean {
  if (!rawPath || rawPath.includes('\\') || CONTROL_CHAR_RE.test(rawPath)) {
    return true;
  }
  const checkSegments = (candidate: string): boolean => {
    const clean = candidate.split(/[?#]/, 1)[0];
    if (clean.includes('\\') || clean.includes('//')) return true;
    const segments = clean.split('/');
    return segments.some((seg) => seg === '..' || seg === '.');
  };
  if (checkSegments(rawPath)) return true;
  try {
    const decoded = decodeURIComponent(rawPath);
    if (decoded !== rawPath && checkSegments(decoded)) return true;
  } catch {
    // Reject malformed percent-encoding (e.g. %E0%A4%A)
    return true;
  }
  return false;
}

export function isSafeRelativeMediaPath(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return false;
  return !hasPathTraversal(trimmed);
}

function extractRawPathFromUrl(rawUrl: string): string {
  const schemeEnd = rawUrl.indexOf('://');
  if (schemeEnd < 0) return rawUrl;
  const pathStart = rawUrl.indexOf('/', schemeEnd + 3);
  return pathStart >= 0 ? rawUrl.slice(pathStart) : '';
}

export function getMediaBaseUrl(overrideBase?: string): string {
  const raw = (overrideBase ?? process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? '').trim();
  if (!raw || CONTROL_CHAR_RE.test(raw)) return '';
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return '';
  }
  // Strictly enforce HTTPS for R2 public CDN base URLs (T8-11)
  if (parsed.protocol !== 'https:') return '';
  if (!parsed.hostname || parsed.username || parsed.password) return '';
  if (parsed.search || parsed.hash) return '';
  const rawPath = extractRawPathFromUrl(raw);
  if (rawPath && rawPath !== '/' && hasPathTraversal(rawPath)) {
    return '';
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${cleanPath}`;
}

export function isR2EligibleMediaPath(url: string | undefined | null): boolean {
  if (!isSafeRelativeMediaPath(url)) return false;
  const trimmed = url!.trim();
  return R2_ELIGIBLE_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

export function resolveMediaUrl(
  url: string | undefined,
  overrideBase?: string
): string | undefined {
  if (!url) return url;
  const trimmed = url.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) return undefined;

  // Local browser object URLs (e.g. temporary client-side audio blobs) remain safe
  if (trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // Absolute URLs or explicit schemes: allow ONLY valid HTTPS URLs without credentials
  if (trimmed.startsWith('//') || SCHEME_PREFIX_RE.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return undefined;
    }
    if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
      return undefined;
    }
    const rawPath = extractRawPathFromUrl(trimmed);
    if (rawPath && hasPathTraversal(rawPath)) {
      return undefined;
    }
    return parsed.toString();
  }

  // Relative paths: reject path traversal before resolving against R2 base or falling back locally
  if (!isSafeRelativeMediaPath(trimmed)) {
    return undefined;
  }

  const base = getMediaBaseUrl(overrideBase);
  if (!base || !isR2EligibleMediaPath(trimmed)) {
    return trimmed;
  }

  try {
    const baseUrl = new URL(`${base}/`);
    const resolved = new URL(trimmed.slice(1), baseUrl);
    if (resolved.protocol !== 'https:' || resolved.origin !== baseUrl.origin) {
      return trimmed;
    }
    return resolved.toString();
  } catch {
    return trimmed;
  }
}
