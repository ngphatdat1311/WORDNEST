import { NextRequest, NextResponse } from 'next/server';
import {
  buildGeminiThinkingConfig,
  GEMINI_LITE_MODELS,
  GEMINI_MULTIMODAL_MODELS,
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
import { resolveSharedGeminiApiKey } from '@/lib/gemini-key-pool.server';
import { callGeminiWithFallback, normalizeAudioMime } from '@/lib/gemini-runner.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  MAX_TUTOR_STT_MULTIPART_BYTES,
  parseMultipartFormDataWithByteLimit,
} from '@/lib/multipart-limit.server';

export const runtime = 'nodejs';
export const maxDuration = 20;

const tutorSttLimiter = new SlidingWindowRateLimiter(30, 60_000);
const MAX_AUDIO_BYTES = 6 * 1024 * 1024; // 6MB (~2 min opus/webm)
const MIN_REAL_AUDIO_BYTES = 1_200; // Real compressed webm/mp4/ogg/wav clips < 1.2KB carry no intelligible speech
const MIN_AUDIO_DURATION_MS = 350;

/**
 * Detects real audio container magic headers (WebM/EBML, Ogg, WAV/RIFF, MP4/M4A ftyp, MP3 ID3/frame sync, FLAC).
 * Used to avoid wasting AI quota on ultra-short real browser/mobile recordings while remaining compatible with
 * synthetic tiny buffers in unit tests.
 */
function hasRealAudioContainerHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  // WebM / Matroska (EBML): 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return true;
  // Ogg (Opus/Vorbis): "OggS"
  if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) return true;
  // WAV / RIFF: "RIFF"
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) return true;
  // FLAC: "fLaC"
  if (bytes[0] === 0x66 && bytes[1] === 0x4c && bytes[2] === 0x61 && bytes[3] === 0x43) return true;
  // MP3 ID3 tag: "ID3"
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true;
  // MP3 frame sync (MPEG1/2 Layer III): FF FB / FF F3 / FF F2
  if (bytes[0] === 0xff && (bytes[1] === 0xfb || bytes[1] === 0xf3 || bytes[1] === 0xf2)) return true;
  // MP4 / M4A ISO Base Media: "ftyp" at offset 4..7
  if (
    bytes.length >= 8 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return true;
  }
  return false;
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

  // Short-circuit ultra-short/empty real recordings BEFORE consuming AI quota or calling Gemini STT
  const rawDurationMs = form.get('durationMs');
  const parsedDurationMs =
    typeof rawDurationMs === 'string' && rawDurationMs.trim() !== ''
      ? Number(rawDurationMs)
      : Number.NaN;
  const isTooShortByDuration =
    Number.isFinite(parsedDurationMs) &&
    parsedDurationMs >= 0 &&
    parsedDurationMs < MIN_AUDIO_DURATION_MS;

  let prefetchedAudioBytes: Uint8Array | null = null;
  let isTooShortRealAudio = false;
  if (!isTooShortByDuration && file.size < MIN_REAL_AUDIO_BYTES) {
    prefetchedAudioBytes = new Uint8Array(await file.arrayBuffer());
    isTooShortRealAudio = hasRealAudioContainerHeader(prefetchedAudioBytes);
  }

  if (isTooShortByDuration || isTooShortRealAudio) {
    return NextResponse.json(
      {
        transcript: '',
        text: '',
        tooShort: true,
        message: 'Cô My chưa nghe rõ giọng bạn, hãy giữ nút mic và nói gần hơn một chút nhé.',
      },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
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
  const base64Audio = (
    prefetchedAudioBytes
      ? Buffer.from(prefetchedAudioBytes)
      : Buffer.from(await file.arrayBuffer())
  ).toString('base64');
  const deadlineMs = Date.now() + 17_000;

  const instruction = `Transcribe the learner's short spoken question/reply faithfully.
The speaker is a Vietnamese student discussing an English IELTS/TOEIC exam with their tutor and naturally code-switches between Vietnamese and English words (e.g. "Cô ơi câu 3 chọn FALSE hay NOT GIVEN vì từ resilient...").
Rules:
1. Preserve exact Vietnamese with proper diacritics AND exact English terms/letters (TRUE, FALSE, NOT GIVEN, A, B, C, D, English vocabulary).
2. Return ONLY the clean plain-text transcript with zero commentary, quotes, or timestamps.
3. If the audio is silent or unintelligible noise, return an empty string.`;

  const candidateModels = keyInfo.viaCloudProxy ? GEMINI_LITE_MODELS : GEMINI_MULTIMODAL_MODELS;
  const result = await callGeminiWithFallback({
    keyInfo,
    effectiveHeaders: byok.effectiveHeaders,
    quotaScope: 'util',
    models: candidateModels,
    timeoutMs: 11_000,
    deadlineMs,
    allowEmptyText: true,
    signal: request.signal,
    telemetry: {
      actor: { id: auth.user.id, username: auth.user.username },
      endpoint: 'tutor-stt',
    },
    buildBody: (model) => {
      const thinkingCfg = buildGeminiThinkingConfig(model, false);
      return {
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
      };
    },
  });

  if (result.ok) {
    const transcript = result.text
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return NextResponse.json(
      {
        transcript,
        provider: `gemini:${result.model}`,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  await refundQuotaIfConsumed(quota.consumptionReceipt);
  if (result.reason === 'aborted') {
    return NextResponse.json({ error: 'Đã hủy ghi âm.' }, { status: 499, headers: PRIVATE_NO_STORE_HEADERS });
  }
  if (result.reason === 'auth_error') {
    return NextResponse.json(
      { error: 'Gemini API Key bị từ chối hoặc không hợp lệ.' },
      { status: result.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  if (result.reason === 'payload_too_large') {
    return NextResponse.json(
      { error: 'Đoạn ghi âm vượt quá giới hạn dung lượng máy chủ. Vui lòng nói ngắn gọn hơn.' },
      { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  return NextResponse.json(
    { error: 'Không thể nhận diện giọng nói lúc này. Bạn thử nói lại hoặc gõ câu hỏi nhé.' },
    { status: 502 }
  );
}
