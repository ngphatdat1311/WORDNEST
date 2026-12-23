import { NextRequest, NextResponse } from 'next/server';
import {
  buildGeminiGenerateUrl,
  extractGeminiCandidateText,
  GEMINI_MULTIMODAL_MODELS,
  isNonRetryableGeminiStatus,
} from '@/lib/ai-models';
import {
  getClientIp,
  SlidingWindowRateLimiter,
} from '@/lib/server-cache';
import { resolveSharedGeminiApiKey } from '@/lib/gemini-key-pool.server';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';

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

  const ip = getClientIp(request.headers);
  const rl = tutorSttLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Bạn ghi âm hơi nhanh, vui lòng chờ vài giây.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const keyInfo = await resolveSharedGeminiApiKey(request.headers);
  if (keyInfo.invalidHeaderKey) {
    return NextResponse.json(
      { error: 'Gemini API Key không đúng định dạng (AIza... hoặc AQ....).' },
      { status: 400 }
    );
  }
  if (!keyInfo.apiKey) {
    return NextResponse.json(
      {
        error:
          'Hệ thống nhận diện giọng nói AI chưa sẵn sàng lúc này. Vui lòng thử lại sau vài giây hoặc liên hệ Admin kiểm tra kết nối AI.',
      },
      { status: 400 }
    );
  }

  // Guard against unbounded multipart DoS before parsing formData() (S3)
  const declaredLen = Number(request.headers.get('content-length') || '0');
  if (Number.isFinite(declaredLen) && declaredLen > MAX_AUDIO_BYTES + 256 * 1024) {
    return NextResponse.json({ error: 'Đoạn ghi âm quá dài (tối đa 6MB).' }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu âm thanh không hợp lệ.' }, { status: 400 });
  }

  const file = form.get('audio');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: 'Không nhận được đoạn ghi âm nào.' }, { status: 400 });
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: 'Đoạn ghi âm quá dài (tối đa 6MB).' }, { status: 413 });
  }

  const mimeType = normalizeAudioMime(file.type);
  const base64Audio = Buffer.from(await file.arrayBuffer()).toString('base64');
  const deadlineMs = Date.now() + 17_000;

  const instruction = `Transcribe the learner's short spoken question/reply faithfully.
The speaker is a Vietnamese student discussing an English IELTS/TOEIC exam with their tutor and naturally code-switches between Vietnamese and English words (e.g. "Thầy ơi câu 3 chọn FALSE hay NOT GIVEN vì từ resilient...").
Rules:
1. Preserve exact Vietnamese with proper diacritics AND exact English terms/letters (TRUE, FALSE, NOT GIVEN, A, B, C, D, English vocabulary).
2. Return ONLY the clean plain-text transcript with zero commentary, quotes, or timestamps.
3. If the audio is silent or unintelligible noise, return an empty string.`;

  for (const model of GEMINI_MULTIMODAL_MODELS) {
    if (request.signal.aborted) {
      return NextResponse.json({ error: 'Đã hủy ghi âm.' }, { status: 499 });
    }
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs < 1500) break;

    try {
      const res = await fetch(buildGeminiGenerateUrl(model), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': keyInfo.apiKey,
        },
        body: JSON.stringify({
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
          },
        }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(Math.min(11_000, remainingMs))]),
      });

      if (isNonRetryableGeminiStatus(res.status)) {
        return NextResponse.json(
          { error: 'Gemini API Key bị từ chối hoặc không hợp lệ.' },
          { status: res.status }
        );
      }
      if (!res.ok) continue;

      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const transcript = extractGeminiCandidateText(json.candidates?.[0]?.content?.parts)
        .replace(/^["'`]+|["'`]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      return NextResponse.json({
        transcript,
        provider: `gemini:${model}`,
      });
    } catch {
      continue;
    }
  }

  return NextResponse.json(
    { error: 'Không thể nhận diện giọng nói lúc này. Bạn thử nói lại hoặc gõ câu hỏi nhé.' },
    { status: 502 }
  );
}
