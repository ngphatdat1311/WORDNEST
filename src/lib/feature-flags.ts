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
