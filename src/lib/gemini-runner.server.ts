import {
  ALLOWED_UTIL_GEMINI_MODELS,
  extractGeminiCandidateText,
  GEMINI_LITE_MODELS,
  isNonRetryableGeminiBadRequest,
  isNonRetryableGeminiStatus,
  isTransientGeminiStatus,
  waitTransientGeminiBackoff,
} from '@/lib/ai-models';
import {
  fetchGeminiApi,
  markGeminiKeyCooldown,
  resolveSharedGeminiApiKey,
} from '@/lib/gemini-key-pool.server';
import type { AiQuotaScope } from '@/lib/shared-entitlements-core';
import {
  extractGeminiUsageMetadata,
  recordAiTokenUsage,
  type AiFeatureEndpoint,
} from '@/lib/telemetry.server';

export type ResolvedGeminiKeyInfo = Awaited<ReturnType<typeof resolveSharedGeminiApiKey>>;

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/flac',
]);

/**
 * Normalizes an incoming audio MIME type (stripping codec parameters like `;codecs=opus`)
 * to a Gemini-supported audio MIME type, defaulting to `audio/webm`.
 */
export function normalizeAudioMime(raw: string): string {
  const base = (raw || 'audio/webm').split(';')[0].trim().toLowerCase();
  return ALLOWED_AUDIO_MIMES.has(base) ? base : 'audio/webm';
}

export interface GeminiFallbackParams {
  keyInfo: ResolvedGeminiKeyInfo;
  effectiveHeaders: Headers;
  quotaScope: AiQuotaScope;
  models: readonly string[];
  buildBody: (model: string) => Record<string, unknown>;
  /** Per-model HTTP timeout in milliseconds (default: 10_000). */
  timeoutMs?: number;
  /** Overall deadline epoch ms across all model/key retries (default: now + 22_000). */
  deadlineMs?: number;
  /** Stop retrying when less than this many ms remain before deadlineMs (default: 1_500). */
  minRemainingMs?: number;
  /** Max shared-pool key rotations per model (default: 2). */
  maxKeyRetries?: number;
  /** If true, accept an empty candidate text response (e.g. silent audio in STT). Default: false. */
  allowEmptyText?: boolean;
  /** If true, filter `models` through `ALLOWED_UTIL_GEMINI_MODELS` when running via Cloud Proxy on `util` scope. */
  respectCloudProxyUtilFilter?: boolean;
  /** If true, return immediately on Cloud Proxy 429 with `quotaExceeded: true`. */
  checkCloudProxyQuotaExceeded?: boolean;
  signal?: AbortSignal;
  telemetry?: {
    actor?: { id: string; username: string };
    endpoint: AiFeatureEndpoint;
    startedAt?: number;
  };
}

export type GeminiFallbackResult =
  | { ok: true; text: string; model: string; rawJson: Record<string, unknown> }
  | { ok: false; reason: 'aborted' }
  | { ok: false; reason: 'auth_error'; status: number }
  | { ok: false; reason: 'payload_too_large'; status: 413 }
  | { ok: false; reason: 'exhausted' };

/**
 * Shared Gemini execution runner with model fallback, shared-pool API key rotation/cooldown,
 * transient 5xx/503 backoff, per-model/overall timeout budgets, and AI token usage telemetry.
 */
export async function callGeminiWithFallback(
  params: GeminiFallbackParams
): Promise<GeminiFallbackResult> {
  const startedAt = params.telemetry?.startedAt ?? Date.now();
  const deadlineMs = params.deadlineMs ?? startedAt + 22_000;
  const perModelTimeoutMs = params.timeoutMs ?? 10_000;
  const minRemainingMs = params.minRemainingMs ?? 1_500;
  const maxKeyRetries = params.maxKeyRetries ?? 2;

  let currentKey = params.keyInfo;
  const isSharedPool = !currentKey.fromClientHeader && !currentKey.viaCloudProxy;
  const triedKeyIds = new Set<string>(currentKey.keyId ? [currentKey.keyId] : []);

  const filteredModels =
    params.respectCloudProxyUtilFilter && currentKey.viaCloudProxy && params.quotaScope === 'util'
      ? params.models.filter((m) => ALLOWED_UTIL_GEMINI_MODELS.has(m))
      : params.models;
  const candidateModels = filteredModels.length > 0 ? filteredModels : GEMINI_LITE_MODELS;

  for (let modelIdx = 0; modelIdx < candidateModels.length; modelIdx++) {
    const model = candidateModels[modelIdx];
    let keyRetriesForModel = 0;

    while (keyRetriesForModel <= maxKeyRetries) {
      if (params.signal?.aborted) {
        return { ok: false, reason: 'aborted' };
      }
      const remainingMs = deadlineMs - Date.now();
      if (remainingMs < minRemainingMs) {
        return { ok: false, reason: 'exhausted' };
      }

      try {
        const timeout = Math.min(perModelTimeoutMs, remainingMs);
        const res = await fetchGeminiApi({
          model,
          apiKey: currentKey.apiKey,
          bearerToken: currentKey.cloudBearerToken,
          quotaScope: params.quotaScope,
          body: params.buildBody(model),
          signal: params.signal
            ? AbortSignal.any([params.signal, AbortSignal.timeout(timeout)])
            : AbortSignal.timeout(timeout),
        });

        if (isNonRetryableGeminiStatus(res.status)) {
          markGeminiKeyCooldown(currentKey.keyId, res.status);
          if (isSharedPool && keyRetriesForModel < maxKeyRetries) {
            const rotated = await resolveSharedGeminiApiKey(params.effectiveHeaders);
            if (rotated.apiKey && rotated.keyId && !triedKeyIds.has(rotated.keyId)) {
              currentKey = rotated;
              triedKeyIds.add(rotated.keyId);
              keyRetriesForModel++;
              continue;
            }
          }
          return { ok: false, reason: 'auth_error', status: res.status };
        }

        if (res.status === 400) {
          const errBody = await res.text().catch(() => '');
          if (isNonRetryableGeminiBadRequest(res.status, errBody)) {
            return { ok: false, reason: 'exhausted' };
          }
          break;
        }

        if (res.status === 429) {
          if (params.checkCloudProxyQuotaExceeded && currentKey.viaCloudProxy) {
            const errJson = (await res.json().catch(() => null)) as { quotaExceeded?: boolean } | null;
            if (errJson?.quotaExceeded) {
              return { ok: false, reason: 'exhausted' };
            }
          }
          markGeminiKeyCooldown(currentKey.keyId, 429);
          if (isSharedPool && keyRetriesForModel < maxKeyRetries) {
            const rotated = await resolveSharedGeminiApiKey(params.effectiveHeaders);
            if (rotated.apiKey && rotated.keyId && !triedKeyIds.has(rotated.keyId)) {
              currentKey = rotated;
              triedKeyIds.add(rotated.keyId);
              keyRetriesForModel++;
              continue;
            }
          }
          break;
        }

        if (res.status === 413) {
          return { ok: false, reason: 'payload_too_large', status: 413 };
        }

        if (isTransientGeminiStatus(res.status)) {
          if (modelIdx < candidateModels.length - 1 && deadlineMs - Date.now() > 2_000) {
            await waitTransientGeminiBackoff(params.signal);
          }
          break;
        }

        if (!res.ok) break;

        const rawJson = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
          usageMetadata?: Record<string, unknown>;
        };
        const text = extractGeminiCandidateText(rawJson.candidates?.[0]?.content?.parts).trim();

        if (text || params.allowEmptyText) {
          if (params.telemetry?.actor) {
            const usage = extractGeminiUsageMetadata(rawJson);
            if (usage) {
              void recordAiTokenUsage({
                userId: params.telemetry.actor.id,
                username: params.telemetry.actor.username,
                endpoint: params.telemetry.endpoint,
                model,
                promptTokens: usage.promptTokens,
                completionTokens: usage.completionTokens,
                totalTokens: usage.totalTokens,
                latencyMs: Date.now() - startedAt,
              });
            }
          }
          return { ok: true, text, model, rawJson: rawJson as Record<string, unknown> };
        }

        break;
      } catch {
        break;
      }
    }
  }

  return { ok: false, reason: 'exhausted' };
}
