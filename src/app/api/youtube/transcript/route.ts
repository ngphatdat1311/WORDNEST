import { NextRequest, NextResponse } from 'next/server';
import { extractYoutubeId } from '@/lib/dictation-engine';
import {
  getClientIp,
  SlidingWindowRateLimiter,
} from '@/lib/server-cache';
import {
  checkAndConsumeYoutubeAiQuota,
  refundQuotaIfConsumed,
  resolveByokHeaderForUser,
  type QuotaConsumptionReceipt,
} from '@/lib/ai-quota-guard.server';
import { resolveSharedGeminiApiKey } from '@/lib/gemini-key-pool.server';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  resolveYoutubeTranscript,
  youtubeTranscriptCache,
} from '@/lib/youtube/transcript-fetcher.server';

export const maxDuration = 60;

const transcriptLimiter = new SlidingWindowRateLimiter(30, 60_000);

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  const ip = getClientIp(request.headers);
  const limit = transcriptLimiter.allow(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Bạn gửi quá nhiều yêu cầu bóc phụ đề. Vui lòng chờ vài giây rồi thử lại.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  const rawUrl = (request.nextUrl.searchParams.get('url') || '').slice(0, 2048);
  const forceAi = request.nextUrl.searchParams.get('forceAi') === '1';
  const streamMode = request.nextUrl.searchParams.get('stream') === '1';
  const videoId = extractYoutubeId(rawUrl);

  if (!videoId) {
    return NextResponse.json(
      { error: 'Link hoặc ID YouTube không hợp lệ. Vui lòng dán link youtube.com hoặc youtu.be.' },
      { status: 400 }
    );
  }

  const byok = resolveByokHeaderForUser(auth.user, request.headers);
  if (byok.canUsePersonalKey && byok.invalidKeyFormat) {
    return NextResponse.json(
      { error: 'Gemini API key không đúng định dạng (AIza... hoặc AQ....).' },
      { status: 400 }
    );
  }
  const keyInfo = await resolveSharedGeminiApiKey(byok.effectiveHeaders);
  if (keyInfo.invalidHeaderKey) {
    return NextResponse.json(
      { error: 'Gemini API key không đúng định dạng (chỉ chứa ký tự ASCII hợp lệ, độ dài 20–200).' },
      { status: 400 }
    );
  }
  const geminiKey = keyInfo.apiKey;

  // Enforce strict daily YouTube AI transcription quota on `forceAi=1` (when not already cached)
  let quotaAlreadyConsumed = false;
  let consumedYtReceipt: QuotaConsumptionReceipt | undefined;
  if (forceAi && !youtubeTranscriptCache.get(`${videoId}:ai`)) {
    const ytQuota = await checkAndConsumeYoutubeAiQuota(auth.user, {
      hasValidPersonalKey: byok.hasValidPersonalKey,
    });
    if (!ytQuota.allowed) {
      return NextResponse.json(
        {
          error: ytQuota.reasonVi || 'Bạn đã dùng hết lượt AI nghe & bóc phụ đề YouTube hôm nay.',
          quotaExceeded: true,
          tier: ytQuota.tier,
          used: ytQuota.used,
          limit: ytQuota.limit,
          period: ytQuota.period,
          canUsePersonalKey: ytQuota.canUsePersonalKey,
          upgradeUrl: '/bang-gia',
        },
        { status: 429, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    quotaAlreadyConsumed = true;
    consumedYtReceipt = ytQuota.consumptionReceipt;
  }

  const consumeAiQuotaForLayer3 = quotaAlreadyConsumed
    ? undefined
    : async () => {
        const res = await checkAndConsumeYoutubeAiQuota(auth.user, {
          hasValidPersonalKey: byok.hasValidPersonalKey,
        });
        if (res.allowed && res.consumptionReceipt) {
          consumedYtReceipt = res.consumptionReceipt;
        }
        return res;
      };

  // Streaming NDJSON progress mode for live UI progress bar (with cancel() abort propagation)
  if (streamMode) {
    const encoder = new TextEncoder();
    const streamAbort = new AbortController();
    const linkedSignal = AbortSignal.any([request.signal, streamAbort.signal]);
    const stream = new ReadableStream({
      async start(controller) {
        const pushLine = (obj: unknown) => {
          if (streamAbort.signal.aborted) return;
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
          } catch {
            streamAbort.abort();
          }
        };
        try {
          const { payload } = await resolveYoutubeTranscript({
            videoId,
            forceAi,
            geminiKey,
            geminiKeyId: keyInfo.keyId,
            cloudBearerToken: keyInfo.cloudBearerToken,
            usedPersonalKey: keyInfo.fromClientHeader,
            actor: { id: auth.user.id, username: auth.user.username },
            reqSignal: linkedSignal,
            consumeAiQuota: consumeAiQuotaForLayer3,
            maxDurationSec: maxDuration,
            onProgress: (percent, stage) => {
              pushLine({ type: 'progress', percent, stage });
            },
          });
          if (!payload.segments || payload.segments.length === 0) {
            await refundQuotaIfConsumed(consumedYtReceipt);
          }
          pushLine({ type: 'done', status: 200, data: payload });
        } catch {
          await refundQuotaIfConsumed(consumedYtReceipt);
          pushLine({
            type: 'error',
            status: 500,
            error: 'Lỗi máy chủ khi xử lý phụ đề video. Vui lòng thử lại.',
          });
        } finally {
          if (!streamAbort.signal.aborted) {
            try {
              controller.close();
            } catch {
              // Already closed
            }
          }
        }
      },
      cancel() {
        streamAbort.abort();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  }

  let resolved: Awaited<ReturnType<typeof resolveYoutubeTranscript>>;
  try {
    resolved = await resolveYoutubeTranscript({
      videoId,
      forceAi,
      geminiKey,
      geminiKeyId: keyInfo.keyId,
      cloudBearerToken: keyInfo.cloudBearerToken,
      usedPersonalKey: keyInfo.fromClientHeader,
      actor: { id: auth.user.id, username: auth.user.username },
      reqSignal: request.signal,
      consumeAiQuota: consumeAiQuotaForLayer3,
      maxDurationSec: maxDuration,
    });
  } catch (err) {
    await refundQuotaIfConsumed(consumedYtReceipt);
    throw err;
  }
  const { payload, cacheStatus } = resolved;

  if (payload.transcriptSource !== 'ai-audio') {
    await refundQuotaIfConsumed(consumedYtReceipt);
  }

  if (cacheStatus === 'NONE') {
    if (!payload.segments || payload.segments.length === 0) {
      await refundQuotaIfConsumed(consumedYtReceipt);
    }
    return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json(payload, {
    headers: {
      'Cache-Control': 'private, max-age=1800',
      Vary: 'Cookie, Authorization',
      'X-WordNest-Cache': cacheStatus,
    },
  });
}
