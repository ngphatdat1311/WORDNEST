import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  canAttemptAoedePreviewWithoutQuotaError,
  evaluateAndConsumeAoedePolicy,
  refundQuotaIfConsumed,
  resolveByokHeaderForUser,
} from '@/lib/ai-quota-guard.server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  concatMp3ChunksWithPause,
  splitBilingualVoiceSegments,
} from '@/lib/bilingual-voice-synth';
import { synthesizeEdgeNeuralSpeech } from '@/lib/edge-tts-pool';
import {
  fetchGeminiApi,
  markGeminiKeyCooldown,
  resolveSharedGeminiApiKey,
} from '@/lib/gemini-key-pool.server';
import {
  getClientIp,
  readRequestTextWithByteLimit,
  TtlLruCache,
} from '@/lib/server-cache';
import { GEMINI_TTS_MODEL } from '@/lib/ai-models';
import { getPlanEntitlements, resolveEffectivePlanTier } from '@/lib/plan-entitlements';
import { extractGeminiUsageMetadata, recordAiTokenUsage } from '@/lib/telemetry.server';
import {
  recordGeminiTtsFailure,
  recordGeminiTtsSuccess,
  shouldAttemptGeminiTts,
} from '@/lib/tutor-voice-resilience';
import { findTutorVoicePreset, TUTOR_VOICE_SAMPLE_SCRIPT } from '@/lib/tutor-voices';

export const runtime = 'nodejs';
export const maxDuration = 30;

interface CachedTtsAudio {
  bytes: Uint8Array;
  contentType: string;
  provider: 'gemini-tts' | 'edge-neural';
}

const tutorTtsCache = new TtlLruCache<CachedTtsAudio>(220, 6 * 60 * 60 * 1000);
const segmentTtsCache = new TtlLruCache<Uint8Array>(400, 6 * 60 * 60 * 1000);
const TUTOR_TTS_IP_LIMIT = { bucket: 'ai_tts_ip', maxRequests: 120, windowMs: 60_000 } as const;

function cleanSpeechPreservingEnTags(raw: string): string {
  return String(raw || '')
    .replace(/[*_`#~•]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400);
}

function wrapPcm16MonoToWav(pcm: Uint8Array, sampleRate = 24000): Uint8Array {
  const header = Buffer.alloc(44);
  const dataSize = pcm.byteLength;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return new Uint8Array(Buffer.concat([header, Buffer.from(pcm)]));
}

async function synthesizeGeminiHumanVoice(params: {
  text: string;
  voiceName: string;
  rate: number;
  headers: Headers;
  userId: string;
  username: string;
  turnId?: string;
  signal: AbortSignal;
}): Promise<{ bytes: Uint8Array; contentType: string; usedClientByok: boolean } | null> {
  const plainText = params.text
    .replace(/<\/?en>/gi, '')
    .replace(/[*_`#~•]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plainText) return null;

  // CRITICAL: Send ONLY pure verbatim text to gemini-3.8-flash-lite-tts!
  // Passing instruction prose inside `contents` causes the TTS model to speak/act out an intro.
  // Retry at most once on HTTP 429 within a strict ~3.2s total deadline (2.4s first attempt -> <=1.2s retry)
  // so failover to 0đ Hoài My/Ava stays crisp and never stalls learners.
  const deadlineAt = Date.now() + 3_200;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (params.signal.aborted) return null;
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs < 600) return null;
    const keyRes = await resolveSharedGeminiApiKey(params.headers);
    const isClientByok = Boolean(keyRes.fromClientHeader || keyRes.invalidHeaderKey);

    // Fast circuit breaker applies ONLY to the shared server key pool.
    // Client BYOK requests NEVER read or mutate the global server circuit breaker (T5-03).
    if (!isClientByok && !shouldAttemptGeminiTts()) {
      return null;
    }

    if (!keyRes.apiKey || keyRes.invalidHeaderKey) {
      if (!isClientByok) {
        recordGeminiTtsFailure('missing-or-invalid-key', 401);
      }
      return null;
    }

    const startedAt = Date.now();
    const timeoutCtrl = new AbortController();
    const timeoutMs = attempt === 0 ? Math.min(2_400, remainingMs) : Math.min(1_200, remainingMs);
    const timer = setTimeout(() => timeoutCtrl.abort(), timeoutMs);
    const combinedSignal = AbortSignal.any([params.signal, timeoutCtrl.signal]);

    try {
      const res = await fetchGeminiApi({
        model: GEMINI_TTS_MODEL,
        apiKey: keyRes.apiKey,
        bearerToken: keyRes.cloudBearerToken,
        quotaScope: 'aoede_turns',
        turnId: params.turnId,
        signal: combinedSignal,
        body: {
          contents: [{ parts: [{ text: plainText }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: params.voiceName },
              },
            },
          },
        },
      });

      if (!res.ok) {
        // AI-03: Parse Worker 401/403/429 JSON error bodies so per-user auth/plan/quota rejections
        // NEVER poison the global Aoede server circuit breaker or shared key pool cooldown.
        if (res.status === 401 || res.status === 403 || res.status === 429) {
          const errJson = (await res.json().catch(() => null)) as {
            quotaExceeded?: boolean;
            requiredPlanUpgrade?: boolean;
          } | null;
          const isPerUserPolicyRejection =
            errJson?.quotaExceeded === true ||
            errJson?.requiredPlanUpgrade === true ||
            (keyRes.viaCloudProxy && (res.status === 401 || res.status === 403));
          if (isPerUserPolicyRejection) {
            return null;
          }
        }
        if (keyRes.keyId) markGeminiKeyCooldown(keyRes.keyId, res.status);
        if (res.status === 429 && !isClientByok && !keyRes.viaCloudProxy && attempt === 0) {
          continue;
        }
        if (!isClientByok) {
          recordGeminiTtsFailure(`http-${res.status}`, res.status);
        }
        return null;
      }

      const json = (await res.json().catch(() => null)) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
            }>;
          };
        }>;
        usageMetadata?: unknown;
      } | null;

      const inline = json?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inline?.data) {
        if (!isClientByok) {
          recordGeminiTtsFailure('empty-inline-audio');
        }
        return null;
      }

      const rawBytes = new Uint8Array(Buffer.from(inline.data, 'base64'));
      if (rawBytes.byteLength < 1024) {
        if (!isClientByok) {
          recordGeminiTtsFailure('audio-too-short');
        }
        return null;
      }

      if (!isClientByok) {
        recordGeminiTtsSuccess();
      }

      const mime = String(inline.mimeType || 'audio/wav').toLowerCase();
      let finalBytes: Uint8Array = rawBytes;
      let contentType = 'audio/wav';
      if (mime.includes('audio/l16') || mime.includes('pcm')) {
        const rateMatch = mime.match(/rate=(\d+)/);
        const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
        finalBytes = wrapPcm16MonoToWav(rawBytes, sampleRate);
        contentType = 'audio/wav';
      } else if (mime.includes('mpeg') || mime.includes('mp3')) {
        contentType = 'audio/mpeg';
      } else if (mime.includes('wav')) {
        contentType = 'audio/wav';
      }

      const usage = extractGeminiUsageMetadata(json);
      if (usage) {
        void recordAiTokenUsage({
          userId: params.userId,
          username: params.username,
          endpoint: 'tutor-tts',
          model: GEMINI_TTS_MODEL,
          promptTokens: usage.promptTokens,
          completionTokens: usage.completionTokens,
          totalTokens: usage.totalTokens,
          latencyMs: Date.now() - startedAt,
        });
      }

      return { bytes: finalBytes, contentType, usedClientByok: isClientByok };
    } catch {
      if (!isClientByok && !params.signal.aborted) {
        recordGeminiTtsFailure('timeout-or-network');
      }
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function synthSingleSegment(params: {
  text: string;
  voice: string;
  xmlLang: string;
  rate: number;
  baseRateOffset: number;
  pitchHz?: number;
  signal: AbortSignal;
}): Promise<Uint8Array | null> {
  const pitchHz = params.pitchHz ?? 0;
  const segKey = crypto
    .createHash('sha1')
    .update(`${params.voice}|${params.xmlLang}|${params.rate}|${params.baseRateOffset}|${pitchHz}|${params.text}`)
    .digest('hex');
  const hit = segmentTtsCache.get(segKey);
  if (hit) return hit;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (params.signal.aborted) return null;
    try {
      const bytes = await synthesizeEdgeNeuralSpeech({
        text: params.text,
        voice: params.voice,
        xmlLang: params.xmlLang,
        rate: params.rate,
        baseRateOffset: params.baseRateOffset,
        pitchHz,
        signal: params.signal,
        timeoutMs: 12000,
      });
      if (bytes && bytes.byteLength >= 400) {
        segmentTtsCache.set(segKey, bytes);
        return bytes;
      }
    } catch {
      if (params.signal.aborted) return null;
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  const ip = getClientIp(request.headers);
  const limit = checkApiRateLimit(TUTOR_TTS_IP_LIMIT, ip);
  const userLimit = checkApiRateLimit(API_RATE_LIMITS.aiTts, auth.user.id);
  if (!limit.allowed || !userLimit.allowed) {
    const retrySec = Math.max(limit.retryAfterSec || 0, userLimit.retryAfterSec || 0, 5);
    return NextResponse.json(
      { error: 'Bạn nghe giọng giảng quá nhanh, vui lòng thử lại sau vài giây.' },
      { status: 429, headers: { 'Retry-After': String(retrySec) } }
    );
  }

  const rawBody = await readRequestTextWithByteLimit(request, 16 * 1024);
  if (!rawBody.ok) {
    return NextResponse.json(
      { error: rawBody.status === 413 ? 'Nội dung lời giảng quá dài.' : 'Yêu cầu không hợp lệ.' },
      { status: rawBody.status }
    );
  }
  let body: {
    text?: unknown;
    voiceId?: unknown;
    rate?: unknown;
    turnId?: unknown;
    preview?: unknown;
  };
  try {
    body = JSON.parse(rawBody.text) as {
      text?: unknown;
      voiceId?: unknown;
      rate?: unknown;
      turnId?: unknown;
      preview?: unknown;
    };
  } catch {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 400 });
  }

  const rawText = cleanSpeechPreservingEnTags(typeof body.text === 'string' ? body.text : '');
  if (!rawText) {
    return NextResponse.json({ error: 'Thiếu nội dung lời giảng.' }, { status: 400 });
  }

  const isOfficialVoicePreview =
    body.preview === true &&
    rawText === cleanSpeechPreservingEnTags(TUTOR_VOICE_SAMPLE_SCRIPT);

  const turnId =
    typeof body.turnId === 'string' && body.turnId.trim()
      ? body.turnId.trim().slice(0, 80)
      : undefined;

  const byok = resolveByokHeaderForUser(auth.user, request.headers);
  if (byok.canUsePersonalKey && byok.invalidKeyFormat) {
    return NextResponse.json(
      { error: 'Gemini API Key không đúng định dạng (AIza... hoặc AQ....).' },
      { status: 400 }
    );
  }

  const preset = findTutorVoicePreset(typeof body.voiceId === 'string' ? body.voiceId : undefined);
  const numericRate =
    typeof body.rate === 'number' && Number.isFinite(body.rate)
      ? Math.round(Math.max(0.85, Math.min(1.25, body.rate)) * 20) / 20
      : 1.0;

  // Separate cache namespaces by actual provider so Edge Neural fallback audio NEVER poisons Aoede cache (T5-06).
  // Gemini TTS does not apply client playback rate, so omit `numericRate` from `geminiCacheKey` to prevent cache busting (A-05).
  const geminiCacheHash = crypto
    .createHash('sha1')
    .update(`${preset.id}|gemini|${preset.geminiVoiceName || ''}|${rawText}`)
    .digest('hex');
  const edgeCacheHash = crypto
    .createHash('sha1')
    .update(
      `${preset.id}|${preset.provider || 'edge'}|${preset.geminiVoiceName || ''}|${numericRate}|${preset.defaultRateOffset}|${preset.enRateOffset ?? -10}|${preset.viPitchHz ?? 0}|${rawText}`
    )
    .digest('hex');
  const geminiCacheKey = `gemini-tts:${geminiCacheHash}`;
  const edgeCacheKey = `edge-neural:${edgeCacheHash}`;

  const baseVoiceHeaders = {
    'X-WordNest-Voice-Preset': preset.id,
    'X-WordNest-Voice-VI': preset.geminiVoiceName || preset.viVoiceId || preset.id,
    'X-WordNest-Voice-EN': preset.geminiVoiceName || preset.enVoiceId || preset.id,
    'X-WordNest-Voice-Pitch-VI': String(preset.viPitchHz ?? 0),
    'X-WordNest-Voice-Rate-EN': String(preset.enRateOffset ?? -10),
  };

  const routeStartedAt = Date.now();
  let fellBackFromGemini = false;
  let voicePolicyHeader = 'edge_default';

  // 1. Primary path for Gemini 3.8 Flash Lite TTS human voices (e.g. Cô My · Aoede)
  // Budget Guard (Phase 24 + Fix 07):
  // - Pro turns 1..200/month use Aoede; turns 201..600 route seamlessly to 0đ Edge Neural Hoài My + Ava.
  // - Skip consuming aoede_turns when global Gemini TTS circuit breaker is open (for shared pool).
  // - Multiple clauses sharing the same `turnId` consume at most 1 aoede_turns.
  if (preset.provider === 'gemini' && preset.geminiVoiceName) {
    const effectiveTier = resolveEffectivePlanTier(auth.user);
    const tierEntitlements = getPlanEntitlements(effectiveTier);
    const entitledToAoede =
      isOfficialVoicePreview ||
      byok.hasValidPersonalKey ||
      tierEntitlements.aoedeQuotaLimit > 0;

    // Serve warm cache hits BEFORE deducting Aoede quota ONLY for users entitled to Aoede voice
    // (never leak paid Gemini Aoede cache hits to Free / Self-Study accounts without personal key).
    const cachedGemini = entitledToAoede ? tutorTtsCache.get(geminiCacheKey) : null;
    if (cachedGemini && cachedGemini.provider === 'gemini-tts') {
      return new NextResponse(Buffer.from(cachedGemini.bytes), {
        status: 200,
        headers: {
          'Content-Type': cachedGemini.contentType,
          'Cache-Control': 'private, max-age=3600',
          'X-WordNest-TTS-Cache': 'HIT',
          'X-WordNest-TTS-Provider': 'gemini-tts',
          'X-WordNest-Voice-Policy': isOfficialVoicePreview ? 'preview_audition_free' : 'cache_hit_free',
          ...baseVoiceHeaders,
        },
      });
    }

    const serverCircuitOpen = !byok.hasValidPersonalKey && !shouldAttemptGeminiTts();

    if (serverCircuitOpen) {
      voicePolicyHeader = 'circuit_open_edge';
    } else {
      const voicePolicy = isOfficialVoicePreview
        ? await canAttemptAoedePreviewWithoutQuotaError(auth.user, {
            hasValidPersonalKey: byok.hasValidPersonalKey,
          })
        : await evaluateAndConsumeAoedePolicy(auth.user, {
            hasValidPersonalKey: byok.hasValidPersonalKey,
            turnId,
          });
      voicePolicyHeader = voicePolicy.voicePolicyHeader;

      if (voicePolicy.allowAoede) {
        const geminiAudio = await synthesizeGeminiHumanVoice({
          text: rawText,
          voiceName: preset.geminiVoiceName,
          rate: numericRate,
          headers: byok.effectiveHeaders,
          userId: auth.user.id,
          username: auth.user.username,
          turnId,
          signal: request.signal,
        });
        if (geminiAudio) {
          if (!geminiAudio.usedClientByok) {
            tutorTtsCache.set(geminiCacheKey, {
              bytes: geminiAudio.bytes,
              contentType: geminiAudio.contentType,
              provider: 'gemini-tts',
            });
          }
          return new NextResponse(Buffer.from(geminiAudio.bytes), {
            status: 200,
            headers: {
              'Content-Type': geminiAudio.contentType,
              'Cache-Control': 'private, max-age=3600',
              'X-WordNest-TTS-Cache': 'MISS',
              'X-WordNest-TTS-Provider': 'gemini-tts',
              'X-WordNest-Voice-Policy': voicePolicyHeader,
              'X-WordNest-TTS-Latency-Ms': String(Math.max(1, Date.now() - routeStartedAt)),
              ...baseVoiceHeaders,
            },
          });
        }
        // Refund pre-consumed Direct-D1 Aoede quota when Gemini TTS fails/times out and falls back to 0đ Edge Neural.
        if ('consumptionReceipt' in voicePolicy && voicePolicy.consumptionReceipt) {
          await refundQuotaIfConsumed(voicePolicy.consumptionReceipt);
        }
      }
    }
    fellBackFromGemini = true;
  }

  // 2. Edge Neural TTS (direct choice for 0-token presets OR sub-second parallel fallback)
  const cachedEdge = tutorTtsCache.get(edgeCacheKey);
  if (cachedEdge && cachedEdge.provider === 'edge-neural') {
    return new NextResponse(Buffer.from(cachedEdge.bytes), {
      status: 200,
      headers: {
        'Content-Type': cachedEdge.contentType,
        'Cache-Control': 'private, max-age=3600',
        'X-WordNest-TTS-Cache': 'HIT',
        'X-WordNest-TTS-Provider': 'edge-neural',
        'X-WordNest-Voice-Policy': voicePolicyHeader,
        ...(fellBackFromGemini ? { 'X-WordNest-TTS-Fallback': 'aoede->edge' } : {}),
        ...baseVoiceHeaders,
      },
    });
  }

  let audioBytes: Uint8Array | null = null;
  if (preset.viVoiceId && preset.enVoiceId) {
    const segments = splitBilingualVoiceSegments(rawText).slice(0, 14);
    const renderedResults = await Promise.all(
      segments.map(async (seg) => {
        if (request.signal.aborted) return null;
        const isEn = seg.lang === 'en';
        const voice = isEn ? preset.enVoiceId! : preset.viVoiceId!;
        const bytes = await synthSingleSegment({
          text: seg.text,
          voice,
          xmlLang: isEn ? 'en-US' : 'vi-VN',
          rate: numericRate,
          baseRateOffset: isEn ? (preset.enRateOffset ?? -10) : preset.defaultRateOffset,
          pitchHz: isEn ? 0 : (preset.viPitchHz ?? 0),
          signal: request.signal,
        });
        return bytes ? { lang: seg.lang, bytes } : null;
      })
    );
    const rendered = renderedResults.filter(
      (item): item is { lang: 'vi' | 'en'; bytes: Uint8Array } => item !== null
    );

    if (rendered.length > 0) {
      audioBytes = concatMp3ChunksWithPause(rendered, preset.switchPauseMs ?? 85);
    }
  } else {
    const plainText = rawText.replace(/<\/?en>/gi, '').replace(/\s+/g, ' ').trim();
    audioBytes = await synthSingleSegment({
      text: plainText,
      voice: preset.id,
      xmlLang: preset.lang,
      rate: numericRate,
      baseRateOffset: preset.defaultRateOffset,
      pitchHz: preset.viPitchHz ?? 0,
      signal: request.signal,
    });
  }

  if (!audioBytes || audioBytes.byteLength < 400) {
    return NextResponse.json(
      { error: 'Không thể tổng hợp giọng giảng lúc này.' },
      { status: 503 }
    );
  }

  tutorTtsCache.set(edgeCacheKey, {
    bytes: audioBytes,
    contentType: 'audio/mpeg',
    provider: 'edge-neural',
  });

  return new NextResponse(Buffer.from(audioBytes), {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'private, max-age=3600',
      'X-WordNest-TTS-Cache': 'MISS',
      'X-WordNest-TTS-Provider': 'edge-neural',
      'X-WordNest-Voice-Policy': voicePolicyHeader,
      ...(fellBackFromGemini ? { 'X-WordNest-TTS-Fallback': 'aoede->edge' } : {}),
      'X-WordNest-TTS-Latency-Ms': String(Math.max(1, Date.now() - routeStartedAt)),
      ...baseVoiceHeaders,
    },
  });
}
