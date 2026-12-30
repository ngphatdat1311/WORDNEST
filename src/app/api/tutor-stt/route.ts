import { NextRequest, NextResponse } from 'next/server';
import {
  buildGeminiThinkingConfig,
  extractGeminiCandidateText,
  GEMINI_LITE_MODELS,
  GEMINI_MULTIMODAL_MODELS,
  isNonRetryableGeminiBadRequest,
  isNonRetryableGeminiStatus,
  isTransientGeminiStatus,
  waitTransientGeminiBackoff,
} from '@/lib/ai-models';
import {
  getClientIp,
  SlidingWindowRateLimiter,
} from '@/lib/server-cache';
import {
  checkAndConsumeGeneralAiQuota,
  refundQuotaIfConsumed,
  resolveByokHeaderForUser,
} from '@/lib/ai-quota-guard.server';
import { fetchGeminiApi, markGeminiKeyCooldown, resolveSharedGeminiApiKey } from '@/lib/gemini-key-pool.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import { extractGeminiUsageMetadata, recordAiTokenUsage } from '@/lib/telemetry.server';
import {
  MAX_TUTOR_STT_MULTIPART_BYTES,
  parseMultipartFormDataWithByteLimit,
} from '@/lib/multipart-limit.server';

export const runtime = 'nodejs';
export const maxDuration = 20;

const tutorSttLimiter = new SlidingWindowRateLimiter(30, 60_000);
const MAX_AUDIO_BYTES = 6 * 1024 * 1024; // 6MB (~2 min opus/webm)

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/flac',
]);

function normalizeAudioMime(raw: string): string {
  const base = (raw || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (ALLOWED_AUDIO_MIMES.has(base)) return base;
  return 'audio/webm';
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.user.role !== 'admin') {
    const { getSystemConfig } = await import('@/lib/system-config.server');
    const sysConfig = await getSystemConfig();
    if (!sysConfig.featureFlags.enableAiTutor) {
      return NextResponse.json(
        {
          error: 'Tính năng Gia sư AI Cô My đang tạm bảo trì. Vui lòng thử lại sau ít phút.',
          code: 'AI_TUTOR_DISABLED',
        },
        { status: 503 }
      );
    }
  }

  const ip = getClientIp(request.headers);
  const rl = tutorSttLimiter.allow(`${ip}:${auth.user.id}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Bạn ghi âm hơi nhanh, vui lòng chờ vài giây.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  // Guard against unbounded chunked multipart DoS before parsing formData() (T5-10)
  const parsedForm = await parseMultipartFormDataWithByteLimit(
    request,
    MAX_TUTOR_STT_MULTIPART_BYTES
  );
  if (!parsedForm.ok) {
    return NextResponse.json(
      {
        error:
          parsedForm.status === 413
            ? 'Đoạn ghi âm quá dài (tối đa 6MB).'
            : 'Dữ liệu âm thanh không hợp lệ.',
      },
      { status: parsedForm.status }
    );
  }
  const form = parsedForm.formData;

  const file = form.get('audio');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: 'Không nhận được đoạn ghi âm nào.' }, { status: 400 });
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: 'Đoạn ghi âm quá dài (tối đa 6MB).' }, { status: 413 });
  }

  const byok = resolveByokHeaderForUser(auth.user, request.headers);
  if (byok.canUsePersonalKey && byok.invalidKeyFormat) {
    return NextResponse.json(
      { error: 'Gemini API Key không đúng định dạng (AIza... hoặc AQ....).' },
      { status: 400 }
    );
  }

  const quota = await checkAndConsumeGeneralAiQuota(auth.user, {
    hasValidPersonalKey: byok.hasValidPersonalKey,
  });
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: quota.reasonVi || 'Bạn đã dùng hết lượt trợ lý AI hôm nay.',
        quotaExceeded: true,
        tier: quota.tier,
        used: quota.used,
        limit: quota.limit,
        period: quota.period,
        canUsePersonalKey: quota.canUsePersonalKey,
        upgradeUrl: '/bang-gia',
      },
      { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const keyInfo = await resolveSharedGeminiApiKey(byok.effectiveHeaders);
  if (keyInfo.invalidHeaderKey) {
    await refundQuotaIfConsumed(quota.consumptionReceipt);
    return NextResponse.json(
      { error: 'Gemini API Key không đúng định dạng (AIza... hoặc AQ....).' },
      { status: 400 }
    );
  }
  if (!keyInfo.apiKey) {
    await refundQuotaIfConsumed(quota.consumptionReceipt);
    return NextResponse.json(
      {
        error:
          'Hệ thống nhận diện giọng nói AI chưa sẵn sàng lúc này. Vui lòng thử lại sau vài giây hoặc liên hệ Admin kiểm tra kết nối AI.',
      },
      { status: 400 }
    );
  }

  const mimeType = normalizeAudioMime(file.type);
  const base64Audio = Buffer.from(await file.arrayBuffer()).toString('base64');
  const deadlineMs = Date.now() + 17_000;

  const instruction = `Transcribe the learner's short spoken question/reply faithfully.
The speaker is a Vietnamese student discussing an English IELTS/TOEIC exam with their tutor and naturally code-switches between Vietnamese and English words (e.g. "Cô ơi câu 3 chọn FALSE hay NOT GIVEN vì từ resilient...").
Rules:
1. Preserve exact Vietnamese with proper diacritics AND exact English terms/letters (TRUE, FALSE, NOT GIVEN, A, B, C, D, English vocabulary).
2. Return ONLY the clean plain-text transcript with zero commentary, quotes, or timestamps.
3. If the audio is silent or unintelligible noise, return an empty string.`;

  const startedAt = Date.now();
  let currentKey = keyInfo;
  const isSharedPool = !currentKey.fromClientHeader && !currentKey.viaCloudProxy;
  const triedKeyIds = new Set<string>(currentKey.keyId ? [currentKey.keyId] : []);

  const candidateModels = currentKey.viaCloudProxy ? GEMINI_LITE_MODELS : GEMINI_MULTIMODAL_MODELS;

  modelLoop: for (let modelIdx = 0; modelIdx < candidateModels.length; modelIdx++) {
    const model = candidateModels[modelIdx];
    let keyRetriesForModel = 0;

    while (keyRetriesForModel <= 2) {
      if (request.signal.aborted) {
        await refundQuotaIfConsumed(quota.consumptionReceipt);
        return NextResponse.json({ error: 'Đã hủy ghi âm.' }, { status: 499, headers: PRIVATE_NO_STORE_HEADERS });
      }
      const remainingMs = deadlineMs - Date.now();
      if (remainingMs < 1500) break modelLoop;

      try {
        const thinkingCfg = buildGeminiThinkingConfig(model, false);
        const res = await fetchGeminiApi({
          model,
          apiKey: currentKey.apiKey,
          bearerToken: currentKey.cloudBearerToken,
          quotaScope: 'util',
          body: {
            contents: [
              {
                role: 'user',
                parts: [
                  { text: instruction },
                  { inlineData: { mimeType, data: base64Audio } },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.0,
              maxOutputTokens: 256,
              ...(thinkingCfg ? { thinkingConfig: thinkingCfg } : {}),
            },
          },
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(Math.min(11_000, remainingMs))]),
        });

        if (isNonRetryableGeminiStatus(res.status)) {
          markGeminiKeyCooldown(currentKey.keyId, res.status);
          if (isSharedPool && keyRetriesForModel < 2) {
            const rotated = await resolveSharedGeminiApiKey(byok.effectiveHeaders);
            if (rotated.apiKey && rotated.keyId && !triedKeyIds.has(rotated.keyId)) {
              currentKey = rotated;
              triedKeyIds.add(rotated.keyId);
              keyRetriesForModel++;
              continue;
            }
          }
          await refundQuotaIfConsumed(quota.consumptionReceipt);
          return NextResponse.json(
            { error: 'Gemini API Key bị từ chối hoặc không hợp lệ.' },
            { status: res.status, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
        if (res.status === 400) {
          const errBody = await res.text().catch(() => '');
          if (isNonRetryableGeminiBadRequest(res.status, errBody)) {
            break modelLoop;
          }
          break;
        }
        if (res.status === 429) {
          markGeminiKeyCooldown(currentKey.keyId, 429);
          if (isSharedPool && keyRetriesForModel < 2) {
            const rotated = await resolveSharedGeminiApiKey(byok.effectiveHeaders);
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
          await refundQuotaIfConsumed(quota.consumptionReceipt);
          return NextResponse.json(
            { error: 'Đoạn ghi âm vượt quá giới hạn dung lượng máy chủ. Vui lòng nói ngắn gọn hơn.' },
            { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
        if (isTransientGeminiStatus(res.status)) {
          if (modelIdx < candidateModels.length - 1 && deadlineMs - Date.now() > 2000) {
            await waitTransientGeminiBackoff(request.signal);
          }
          break;
        }
        if (!res.ok) break;

        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
          usageMetadata?: Record<string, unknown>;
        };
        const usage = extractGeminiUsageMetadata(json);
        if (usage) {
          void recordAiTokenUsage({
            userId: auth.user.id,
            username: auth.user.username,
            endpoint: 'tutor-stt',
            model,
            promptTokens: usage.promptTokens,
            completionTokens: usage.completionTokens,
            totalTokens: usage.totalTokens,
            latencyMs: Date.now() - startedAt,
          });
        }
        const transcript = extractGeminiCandidateText(json.candidates?.[0]?.content?.parts)
          .replace(/^["'`]+|["'`]+$/g, '')
          .replace(/\s+/g, ' ')
          .trim();

        return NextResponse.json(
          {
            transcript,
            provider: `gemini:${model}`,
          },
          { headers: PRIVATE_NO_STORE_HEADERS }
        );
      } catch {
        break;
      }
    }
  }

  await refundQuotaIfConsumed(quota.consumptionReceipt);
  return NextResponse.json(
    { error: 'Không thể nhận diện giọng nói lúc này. Bạn thử nói lại hoặc gõ câu hỏi nhé.' },
    { status: 502 }
  );
}
