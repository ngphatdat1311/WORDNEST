import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  concatMp3ChunksWithPause,
  splitBilingualVoiceSegments,
} from '@/lib/bilingual-voice-synth';
import { synthesizeEdgeNeuralSpeech } from '@/lib/edge-tts-pool';
import {
  getClientIp,
  readRequestTextWithByteLimit,
  SlidingWindowRateLimiter,
  TtlLruCache,
} from '@/lib/server-cache';
import { findTutorVoicePreset } from '@/lib/tutor-voices';

export const runtime = 'nodejs';
export const maxDuration = 25;

const tutorTtsCache = new TtlLruCache<Uint8Array>(220, 6 * 60 * 60 * 1000);
const segmentTtsCache = new TtlLruCache<Uint8Array>(400, 6 * 60 * 60 * 1000);
const tutorTtsLimiter = new SlidingWindowRateLimiter(120, 60_000);

function cleanSpeechPreservingEnTags(raw: string): string {
  return String(raw || '')
    .replace(/[*_`#~•]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400);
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
  const limit = tutorTtsLimiter.allow(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Bạn nghe giọng giảng quá nhanh, vui lòng thử lại sau vài giây.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  const rawBody = await readRequestTextWithByteLimit(request, 16 * 1024);
  if (!rawBody.ok) {
    return NextResponse.json(
      { error: rawBody.status === 413 ? 'Nội dung lời giảng quá dài.' : 'Yêu cầu không hợp lệ.' },
      { status: rawBody.status }
    );
  }
  let body: { text?: unknown; voiceId?: unknown; rate?: unknown };
  try {
    body = JSON.parse(rawBody.text) as { text?: unknown; voiceId?: unknown; rate?: unknown };
  } catch {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 400 });
  }

  const rawText = cleanSpeechPreservingEnTags(typeof body.text === 'string' ? body.text : '');
  if (!rawText) {
    return NextResponse.json({ error: 'Thiếu nội dung lời giảng.' }, { status: 400 });
  }

  const preset = findTutorVoicePreset(typeof body.voiceId === 'string' ? body.voiceId : undefined);
  const numericRate =
    typeof body.rate === 'number' && Number.isFinite(body.rate)
      ? Math.max(0.85, Math.min(1.25, body.rate))
      : 1.0;

  const cacheKey = crypto
    .createHash('sha1')
    .update(
      `${preset.id}|${numericRate}|${preset.defaultRateOffset}|${preset.enRateOffset ?? -10}|${preset.viPitchHz ?? 0}|${rawText}`
    )
    .digest('hex');

  const voiceHeaders = {
    'X-WordNest-Voice-Preset': preset.id,
    'X-WordNest-Voice-VI': preset.viVoiceId || preset.id,
    'X-WordNest-Voice-EN': preset.enVoiceId || preset.id,
    'X-WordNest-Voice-Pitch-VI': String(preset.viPitchHz ?? 0),
    'X-WordNest-Voice-Rate-EN': String(preset.enRateOffset ?? -10),
  };

  const cached = tutorTtsCache.get(cacheKey);
  if (cached) {
    return new NextResponse(Buffer.from(cached), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'private, max-age=3600',
        'X-WordNest-TTS-Cache': 'HIT',
        ...voiceHeaders,
      },
    });
  }

  let audioBytes: Uint8Array | null = null;

  // Dual-Voice Hybrid Mode (default: Cô My · Hoài My Tươi Sáng +5Hz VI + Ava -10% EN)
  if (preset.viVoiceId && preset.enVoiceId) {
    const segments = splitBilingualVoiceSegments(rawText).slice(0, 14);
    const rendered: Array<{ lang: 'vi' | 'en'; bytes: Uint8Array }> = [];

    for (const seg of segments) {
      if (request.signal.aborted) break;
      const isEn = seg.lang === 'en';
      const voice = isEn ? preset.enVoiceId : preset.viVoiceId;
      // CRITICAL: Pass xml:lang="vi-VN" for Vietnamese segments so multilingual voices NEVER slip into English phonetics!
      const bytes = await synthSingleSegment({
        text: seg.text,
        voice,
        xmlLang: isEn ? 'en-US' : 'vi-VN',
        rate: numericRate,
        baseRateOffset: isEn ? (preset.enRateOffset ?? -10) : preset.defaultRateOffset,
        pitchHz: isEn ? 0 : (preset.viPitchHz ?? 0),
        signal: request.signal,
      });
      if (bytes) {
        rendered.push({ lang: seg.lang, bytes });
      }
    }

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

  tutorTtsCache.set(cacheKey, audioBytes);

  return new NextResponse(Buffer.from(audioBytes), {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'private, max-age=3600',
      'X-WordNest-TTS-Cache': 'MISS',
      ...voiceHeaders,
    },
  });
}
