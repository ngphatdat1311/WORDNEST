/**
 * Global product launch & commercial compliance feature flags for WordNest.
 *
 * Launch Wave 1 (v3.0.0) is 100% TOEIC-first (4 levels, 5 full exclusive sets = 1,000 Qs,
 * 2,000+ vocab, FSRS v5, Dictation/Shadowing, Cô My AI tutor).
 *
 * IELTS exams & Speaking/Writing modules remain cleanly in the codebase and will be
 * enabled in Launch Wave 2 by setting `NEXT_PUBLIC_SHOW_IELTS=true`.
 */
export const SHOW_IELTS_TRACK = process.env.NEXT_PUBLIC_SHOW_IELTS === 'true';

/**
 * Commercial build guard (`COMMERCIAL_BUILD=true` or `NEXT_PUBLIC_COMMERCIAL_BUILD=true`).
 * When active, guarantees 0% third-party copyrighted books or Google Drive media proxies
 * can ever be surfaced or streamed in public web / OTA / Desktop builds.
 */
export function isCommercialBuild(): boolean {
  return (
    process.env.COMMERCIAL_BUILD === 'true' ||
    process.env.NEXT_PUBLIC_COMMERCIAL_BUILD === 'true'
  );
}

/**
 * External third-party copyrighted books are ALWAYS disabled by default and strictly
 * impossible to enable when `COMMERCIAL_BUILD=true`.
 */
export function isExternalCopyrightedExamsEnabled(): boolean {
  if (isCommercialBuild()) return false;
  return process.env.NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS === 'true';
}

const EXCLUSIVE_EXAM_ID_RE = /^(?:toeic-ai|wordnest)-[a-z0-9-]+$/i;
const EXCLUSIVE_ASSET_PATTERNS: readonly RegExp[] = [
  /^exams-latex\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.tex$/i,
  /^exam-covers\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.(?:jpg|jpeg|png|webp)$/i,
  /^exam-images\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.(?:jpg|jpeg|png|webp)$/i,
  /^exams-transcripts\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.json$/i,
  /^exam-explanations\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.json$/i,
  /^exam-audio\/(?:toeic-ai|wordnest)-[a-z0-9-]+\.mp3$/i,
];
const THIRD_PARTY_PUBLISHER_SLUG_RE =
  /(?:^|[-_/])(?:ets|hackers|ybm|sinagong|cambridge|mindset|complete-\d|new-economy|jims?)(?:[-_/.]|$)/i;

/**
 * Checks whether an examId belongs to WordNest's exclusive self-authored catalog.
 */
export function isWordNestExclusiveExamId(examId: string): boolean {
  const clean = String(examId || '').trim();
  if (!clean || THIRD_PARTY_PUBLISHER_SLUG_RE.test(clean)) return false;
  return EXCLUSIVE_EXAM_ID_RE.test(clean);
}

/**
 * Strict allowlist validator for static public/ & OTA exam asset paths
 * used by Next.js `src/proxy.ts` and `/api/exam-pack-asset`.
 *
 * Returns `true` ONLY for WordNest's own self-authored assets (`toeic-ai-*` / `wordnest-*`)
 * inside managed exam asset directories; rejects all third-party books & traversal attempts.
 */
export function isWordNestExclusiveAssetPath(rawPath: string): boolean {
  if (!rawPath || typeof rawPath !== 'string') return false;
  let decoded = rawPath;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return false;
  }
  if (decoded.includes('\0') || decoded.includes('\\') || decoded.includes('..')) {
    return false;
  }
  const normalized = decoded.trim().replace(/^\/+/, '');
  if (!normalized || normalized.includes('//')) return false;
  if (THIRD_PARTY_PUBLISHER_SLUG_RE.test(normalized)) return false;
  return EXCLUSIVE_ASSET_PATTERNS.some((re) => re.test(normalized));
}
