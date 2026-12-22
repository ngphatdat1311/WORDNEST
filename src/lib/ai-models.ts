/**
 * Centralized Gemini model configuration for WordNest AI services.
 * Avoids non-existent model IDs (e.g. removed `gemini-3.5-flash-lite`) and
 * provides consistent fast / balanced / deep fallback chains across all routes.
 */

export const GEMINI_FAST_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
] as const;

export const GEMINI_DEEP_MODELS = [
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-2.5-flash-lite',
] as const;

export const GEMINI_MULTIMODAL_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-latest',
] as const;

export function buildGeminiGenerateUrl(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
}

export function buildGeminiStreamUrl(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
}

export function isNonRetryableGeminiStatus(status: number): boolean {
  return status === 400 || status === 401 || status === 403;
}
