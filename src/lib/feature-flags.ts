/**
 * Global product launch feature flags for WordNest.
 *
 * Launch Wave 1 (v3.0.0) is 100% TOEIC-first (4 levels, 5 full exclusive sets = 1,000 Qs,
 * 2,000+ vocab, FSRS v5, Dictation/Shadowing, Cô My AI tutor).
 *
 * IELTS exams & Speaking/Writing modules remain cleanly in the codebase and will be
 * enabled in Launch Wave 2 by setting `NEXT_PUBLIC_SHOW_IELTS=true`.
 */
export const SHOW_IELTS_TRACK = process.env.NEXT_PUBLIC_SHOW_IELTS === 'true';
