/**
 * Cloudflare R2 / Authenticated Media URL Resolver (MR-01 / D3 / W2A-S3)
 *
 * - Paid WordNest exam assets (22 paid TOEIC exams `.tex`/`.mp3`/`.json`/Part 1 `.jpg`
 *   and 50 `mini-lc-*.mp3` clips) are ALWAYS routed through the entitlement-gated
 *   `/api/exam-pack-asset?path=...` endpoint — NEVER to an unsigned public R2 domain!
 * - Public book covers (`/exam-covers/...`) and the 2 operational free TOEIC samples
 *   (`toeic-ai-450-t1-{lc,rc}`) may use `NEXT_PUBLIC_MEDIA_BASE_URL` when configured
 *   with a valid `https://` origin, or stay cleanly relative for local/Desktop mode.
 */

const R2_ELIGIBLE_PUBLIC_PREFIXES = ['/exam-audio/', '/exam-images/', '/exam-covers/'] as const;
const SCHEME_PREFIX_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

const FREE_OPERATIONAL_SAMPLE_REL_RE =
  /^(?:exams-latex\/toeic-ai-450-t1-(?:lc|rc)\.tex|exam-audio\/toeic-ai-450-t1-lc\.mp3|exams-transcripts\/toeic-ai-450-t1-lc\.json|exam-images\/toeic-ai-450-t1-lc-q[1-6]\.jpg|exam-covers\/[a-z0-9._-]+\.(?:jpg|jpeg|png|webp)|audio\/dictation-toeic-[a-z0-9._-]+\.mp3)$/i;

const PAID_WORDNEST_ASSET_REL_RE =
  /^(?:exams-latex\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.tex|exam-audio\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.mp3|exams-transcripts\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.json|exam-images\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.(?:jpg|jpeg|png|webp)|audio\/mini-lc-[a-z0-9._-]+\.mp3)$/i;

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

/**
 * Returns `true` when a relative exam/audio path belongs to a paid WordNest asset
 * that MUST be fetched through authenticated `/api/exam-pack-asset?path=...`
 * instead of unsigned static `public/` or unsigned public `r2.dev` / CDN URLs.
 */
export function isPaidGatedMediaPath(url: string | undefined | null): boolean {
  if (!isSafeRelativeMediaPath(url)) return false;
  const rel = url!.trim().replace(/^\/+/, '');
  if (FREE_OPERATIONAL_SAMPLE_REL_RE.test(rel)) return false;
  return PAID_WORDNEST_ASSET_REL_RE.test(rel);
}

export function toGatedExamAssetUrl(relOrAbsolutePath: string): string {
  const cleanRel = relOrAbsolutePath.trim().replace(/^\/+/, '');
  return `/api/exam-pack-asset?path=${encodeURIComponent(cleanRel)}`;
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
  if (isPaidGatedMediaPath(url)) return false;
  const trimmed = url!.trim();
  return R2_ELIGIBLE_PUBLIC_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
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

  // Already-routed internal API endpoints remain unchanged
  if (trimmed.startsWith('/api/')) {
    return hasPathTraversal(trimmed) ? undefined : trimmed;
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

  // Relative paths: reject path traversal before resolving
  if (!isSafeRelativeMediaPath(trimmed)) {
    return undefined;
  }

  // Paid WordNest assets ALWAYS route through entitlement-gated `/api/exam-pack-asset`
  if (isPaidGatedMediaPath(trimmed)) {
    return toGatedExamAssetUrl(trimmed);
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
