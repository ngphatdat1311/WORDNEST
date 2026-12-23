import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';
import { synthesizeEdgeNeuralSpeech } from '@/lib/edge-tts-pool';
import { getClientIp, SlidingWindowRateLimiter, TtlLruCache } from '@/lib/server-cache';
import { findTutorVoicePreset } from '@/lib/tutor-voices';

export const runtime = 'nodejs';
export const maxDuration = 20;

const tutorTtsCache = new TtlLruCache<Uint8Array>(180, 6 * 60 * 60 * 1000);
const tutorTtsLimiter = new SlidingWindowRateLimiter(120, 60_000);

function cleanSpeechInput(raw: string): string {
  return String(raw || '')
    .replace(/<\/?en>/gi, '')
    .replace(/[*_`#~•]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 650);
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  const ip = getClientIp(request.headers);
  const limit = tutorTtsLimiter.allow(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Bạn nghe giọng giảng quá nhanh, vui lòng thử lại sau vài giây.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  let body: { text?: unknown; voiceId?: unknown; rate?: unknown };
  try {
    body = (await request.json()) as { text?: unknown; voiceId?: unknown; rate?: unknown };
  } catch {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 400 });
  }

  const text = cleanSpeechInput(typeof body.text === 'string' ? body.text : '');
  if (!text) {
    return NextResponse.json({ error: 'Thiếu nội dung lời giảng.' }, { status: 400 });
  }

  const preset = findTutorVoicePreset(typeof body.voiceId === 'string' ? body.voiceId : undefined);
  const numericRate =
    typeof body.rate === 'number' && Number.isFinite(body.rate)
      ? Math.max(0.85, Math.min(1.25, body.rate))
      : 1.0;
  const cacheKey = crypto
    .createHash('sha1')
    .update(`${preset.id}|${numericRate}|${preset.defaultRateOffset}|${text}`)
    .digest('hex');

  const cached = tutorTtsCache.get(cacheKey);
  if (cached) {
    return new NextResponse(Buffer.from(cached), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'private, max-age=3600',
        'X-WordNest-TTS-Cache': 'HIT',
      },
    });
  }

  const audioBytes = await synthesizeEdgeNeuralSpeech({
    text,
    voice: preset.id,
    xmlLang: preset.lang,
    rate: numericRate,
    baseRateOffset: preset.defaultRateOffset,
    signal: request.signal,
    timeoutMs: 9000,
  });

  if (!audioBytes || audioBytes.byteLength < 400) {
    return NextResponse.json(
      { error: 'Không thể tổng hợp giọng giảng lúc này.' },
      { status: 503 }
    );
  }

  tutorTtsCache.set(cacheKey, audioBytes);

  return new NextResponse(Buffer.from(audioBytes), {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'private, max-age=3600',
      'X-WordNest-TTS-Cache': 'MISS',
    },
  });
}
