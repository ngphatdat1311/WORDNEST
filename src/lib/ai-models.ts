/**
 * Centralized Gemini model configuration for WordNest AI services.
 * Live-verified against Google AI Studio (v1beta, supports both AIza... and AQ.... keys):
 * - Fast tier: gemini-flash-lite-latest (~1-2s TTFT, works cleanly on Free & Paid tiers)
 * - Deep/Pro tier: gemini-3.5-flash (thinkingLevel: low, deep structured analysis) with
 *   seamless fallback to gemini-flash-lite-latest / gemini-3.5-flash-lite on quota/latency spikes.
 */

export const GEMINI_FAST_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash',
] as const;

export const GEMINI_DEEP_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-flash-lite-latest',
] as const;

export const GEMINI_MULTIMODAL_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-flash-lite-latest',
] as const;

/**
 * Automatic Flash <-> Deep/Pro router (like Gemini web's "Auto" mode):
 * - Simple/quick turns (vocab lookup, short Part 1-2 check, greetings) -> Fast Flash Lite (~1-2s)
 * - Complex reasoning (Part 6-7, IELTS Reading, detailed explanations, comparisons, exam strategy, long prompts) -> Deep Gemini 3.5 Flash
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

export function buildGeminiGenerateUrl(model: string): string {
  const encoded = encodeURIComponent(model);
  return `https://generativelanguage.googleapis.com/v1beta/models/${encoded}:generateContent`;
}

export function buildGeminiStreamUrl(model: string): string {
  const encoded = encodeURIComponent(model);
  return `https://generativelanguage.googleapis.com/v1beta/models/${encoded}:streamGenerateContent?alt=sse`;
}

export interface GeminiContentPart {
  text?: string;
  thought?: boolean;
}

/**
 * Extracts only non-thought answer text from Gemini candidate parts.
 * Critical for Gemini 3.x thinking models which emit `{ thought: true, text: "..." }`
 * ahead of the real user-facing answer part.
 */
export function extractGeminiCandidateText(
  parts?: ReadonlyArray<GeminiContentPart> | null
): string {
  if (!Array.isArray(parts) || parts.length === 0) return '';
  let out = '';
  for (const part of parts) {
    if (part && part.thought !== true && typeof part.text === 'string') {
      out += part.text;
    }
  }
  return out;
}

/**
 * Returns safe per-model thinkingConfig to avoid HTTP 400 / 15s timeouts on Gemini 3.x models.
 */
export function buildGeminiThinkingConfig(
  model: string,
  isDeep: boolean
): Record<string, unknown> | undefined {
  if (model === 'gemini-3.5-flash' || model === 'gemini-3.6-flash' || model === 'gemini-3.8-flash') {
    return { thinkingLevel: isDeep ? 'low' : 'minimal' };
  }
  if (model === 'gemini-flash-latest') {
    return { thinkingBudget: isDeep ? 512 : 0 };
  }
  return undefined;
}

export function isNonRetryableGeminiStatus(status: number): boolean {
  return status === 401 || status === 403;
}
