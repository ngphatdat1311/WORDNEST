/**
 * Centralized Gemini model configuration for WordNest AI services.
 * Avoids non-existent model IDs (e.g. removed `gemini-3.5-flash-lite`) and
 * provides consistent fast / balanced / deep fallback chains across all routes.
 */

export const GEMINI_FAST_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
] as const;

export const GEMINI_DEEP_MODELS = [
  'gemini-2.5-pro',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
] as const;

export const GEMINI_MULTIMODAL_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.5-flash-lite',
] as const;

/**
 * Automatic Flash ↔ Pro router (just like Gemini web's "Auto" mode):
 * - Simple/quick turns (vocab lookup, short Part 1-2 check, greetings) -> gemini-2.5-flash (<0.8s TTFT)
 * - Complex reasoning (Part 6-7, IELTS Reading, detailed explanations, comparisons, exam strategy, long prompts) -> gemini-2.5-pro (with seamless fallback to 2.5-flash)
 */
export function shouldRouteToProModel(params: {
  speedProfile?: string;
  studentMessage?: string;
  partLabel?: string;
  track?: string;
  hasPdfImage?: boolean;
}): boolean {
  if (params.speedProfile === 'deep') return true;
  if (params.hasPdfImage) return true;
  const msg = (params.studentMessage || '').trim();
  if (msg.length >= 65) return true;
  if (
    /giải thích kỹ|chi tiết|tại sao|so sánh|phân tích|bẫy|giới thiệu|cấu trúc|phân bổ|thời gian|chiến thuật|khác nhau|dịch cả|tóm tắt|suy luận|why|compare|explain/i.test(
      msg
    )
  ) {
    return true;
  }
  const part = params.partLabel || '';
  if (params.track === 'ielts_academic' || /part\s*[67]\b/i.test(part)) {
    return msg.length >= 20;
  }
  return false;
}

export function isVertexExpressApiKey(apiKey?: string): boolean {
  return Boolean(apiKey && apiKey.trim().startsWith('AQ.'));
}

export function buildGeminiGenerateUrl(model: string, apiKey?: string): string {
  const encoded = encodeURIComponent(model);
  if (isVertexExpressApiKey(apiKey)) {
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${encoded}:generateContent`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${encoded}:generateContent`;
}

export function buildGeminiStreamUrl(model: string, apiKey?: string): string {
  const encoded = encodeURIComponent(model);
  if (isVertexExpressApiKey(apiKey)) {
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${encoded}:streamGenerateContent?alt=sse`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${encoded}:streamGenerateContent?alt=sse`;
}

export function isNonRetryableGeminiStatus(status: number): boolean {
  return status === 400 || status === 401 || status === 403;
}
