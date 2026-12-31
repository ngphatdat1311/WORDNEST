/**
 * Centralized Gemini model configuration for WordNest AI services.
 * Live-verified against Google AI Studio (v1beta, supports both AIza... and AQ.... keys):
 * - Fast tier: gemini-flash-lite-latest (~1-2s TTFT, works cleanly on Free & Paid tiers)
 * - Deep/Pro tier: gemini-3.8-flash (thinkingLevel: low, deep structured analysis) with
 *   seamless fallback to gemini-3.5-flash / gemini-3.6-flash / gemini-3.5-flash-lite / gemini-flash-lite-latest.
 */

export const GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts' as const;

export const GEMINI_LITE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
] as const;

export const ALLOWED_UTIL_GEMINI_MODELS = new Set<string>(GEMINI_LITE_MODELS);

export const UTIL_SCOPE_MAX_OUTPUT_TOKENS = 2048;

export const ALLOWED_GEMINI_MODELS = new Set<string>([
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-flash-latest',
  GEMINI_TTS_MODEL,
]);

export const GEMINI_FAST_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
] as const;

export const GEMINI_DEEP_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
] as const;

export const GEMINI_MULTIMODAL_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
] as const;

export type GeminiModelTier = 'fast' | 'deep' | 'multimodal' | 'lite';

export interface ResolveEffectiveModelChainOptions {
  /** Explicitly toggle Auto-Eco Switch. When omitted, checks budgetUtilizationRatio >= 0.8 and WORDNEST_AI_ECO_MODE=1. */
  ecoMode?: boolean;
  /** Optional daily AI budget utilization ratio (0..1+). Activates Eco Switch automatically at >= 0.8 (80%). */
  budgetUtilizationRatio?: number;
}

export function isAiEcoModeActive(options?: ResolveEffectiveModelChainOptions): boolean {
  if (typeof options?.ecoMode === 'boolean') return options.ecoMode;
  if (
    typeof options?.budgetUtilizationRatio === 'number' &&
    Number.isFinite(options.budgetUtilizationRatio) &&
    options.budgetUtilizationRatio >= 0.8
  ) {
    return true;
  }
  const envFlag =
    typeof process !== 'undefined' && process.env
      ? String(process.env.WORDNEST_AI_ECO_MODE || '').trim().toLowerCase()
      : '';
  return envFlag === '1' || envFlag === 'true' || envFlag === 'on';
}

/**
 * Resolves the effective Gemini model fallback chain for a requested tier.
 * Auto-Eco Switch: when ecoMode is active (daily budget >= 80% or WORDNEST_AI_ECO_MODE=1),
 * promotes `GEMINI_LITE_MODELS` to the front of the chain to protect >70% gross margin
 * on Pro 69k without hard-blocking learners.
 */
export function resolveEffectiveModelChain(
  requestedTier: GeminiModelTier,
  options?: ResolveEffectiveModelChainOptions
): readonly string[] {
  const baseChain: readonly string[] =
    requestedTier === 'deep'
      ? GEMINI_DEEP_MODELS
      : requestedTier === 'multimodal'
        ? GEMINI_MULTIMODAL_MODELS
        : requestedTier === 'lite'
          ? GEMINI_LITE_MODELS
          : GEMINI_FAST_MODELS;

  if (!isAiEcoModeActive(options)) {
    return baseChain;
  }

  const seen = new Set<string>();
  const ecoChain: string[] = [];
  for (const model of GEMINI_LITE_MODELS) {
    if (!seen.has(model)) {
      seen.add(model);
      ecoChain.push(model);
    }
  }
  for (const model of baseChain) {
    if (!seen.has(model)) {
      seen.add(model);
      ecoChain.push(model);
    }
  }
  return ecoChain;
}

/**
 * Automatic Flash <-> Deep/Pro router (like Gemini web's "Auto" mode):
 * - Simple/quick turns (vocab lookup, short Part 1-2 check, greetings) -> Fast Flash Lite (~1-2s)
 * - Complex reasoning (Part 6-7, IELTS Reading, detailed explanations, comparisons, exam strategy, long prompts) -> Deep Gemini 3.8 Flash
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

/**
 * Distinguishes non-retryable HTTP 400 invalid-payload / invalid-key errors
 * from model-specific incompatibilities (e.g. model not found or unsupported thinkingConfig)
 * so routes do not wastefully retry 4 fallback models on an invalid request payload.
 */
export function isNonRetryableGeminiBadRequest(
  status: number,
  errorBodyOrMessage?: string
): boolean {
  if (status !== 400) return false;
  const msg = String(errorBodyOrMessage || '').toLowerCase();
  if (
    /not found|not supported for|thinking|unsupported model|model .* is not|unknown model|does not support/i.test(
      msg
    )
  ) {
    return false;
  }
  return true;
}

export function isTransientGeminiStatus(status: number): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

/**
 * Short jittered backoff (default 250–450ms) for transient 503/500 Gemini upstream errors.
 * Respects AbortSignal so cancelled requests or tight deadlines return immediately.
 */
export async function waitTransientGeminiBackoff(
  signal?: AbortSignal,
  minMs = 250,
  maxMs = 450
): Promise<void> {
  if (signal?.aborted) return;
  const span = Math.max(0, maxMs - minMs);
  const delayMs = minMs + Math.floor(Math.random() * (span + 1));
  await new Promise<void>((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
