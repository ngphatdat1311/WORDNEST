import { NextRequest, NextResponse } from 'next/server';
import { synthesizeEdgeNeuralSpeech } from '@/lib/edge-tts-pool';
import { getClientIp, SlidingWindowRateLimiter, TtlLruCache } from '@/lib/server-cache';
import { requireAuthenticatedUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';
export const maxDuration = 20;

const ttsCache = new TtlLruCache<Uint8Array>(220, 6 * 60 * 60 * 1000);
const ttsLimiter = new SlidingWindowRateLimiter(240, 60_000);
const MAX_AUDIO_BYTES = 256 * 1024; // 256 KB upper bound prevents memory exhaustion

function looksLikeAudioBinary(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 512) return false;
  // ID3v2 MP3 tag
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true;
  // MPEG Audio frame sync (11 set bits: 0xFF 0xE0..0xFF)
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return true;
  // OggS / RIFF WAV / fLaC
  if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) return true;
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) return true;
  return false;
}

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function sanitizeSpeechText(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 190) return cleaned;
  // Cut cleanly on a word boundary so TTS never clips mid-word
  const cut = cleaned.slice(0, 190);
  const lastSpace = cut.lastIndexOf(' ');
  return lastSpace > 80 ? cut.slice(0, lastSpace) : cut;
}

function normalizeLangTag(raw: string): string {
  const clean = raw.trim();
  if (/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,4})?$/.test(clean)) {
    const [lang, region] = clean.split('-');
    return region ? `${lang.toLowerCase()}-${region.toUpperCase()}` : lang.toLowerCase();
  }
  return 'en-US';
}

async function fetchAudioBuffer(
  url: string,
  reqSignal?: AbortSignal,
  referer?: string,
  timeoutMs = 4500
): Promise<Uint8Array | null> {
  try {
    const headers: Record<string, string> = {
      'User-Agent': USER_AGENT,
      Accept: 'audio/mpeg, audio/*;q=0.9, */*;q=0.5',
    };
    if (referer) headers.Referer = referer;

    const res = await fetch(url, {
      signal: reqSignal
        ? AbortSignal.any([reqSignal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs),
      headers,
    });
    if (!res.ok) return null;

    // Require explicit audio binary content type so missing-header HTML/error pages never poison immutable cache
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType || (!contentType.includes('audio/') && !contentType.includes('application/octet-stream'))) {
      return null;
    }

    const declaredLen = Number(res.headers.get('content-length'));
    if (Number.isFinite(declaredLen) && declaredLen > MAX_AUDIO_BYTES) {
      return null;
    }

    let bytes: Uint8Array;
    if (res.body) {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          total += value.byteLength;
          if (total > MAX_AUDIO_BYTES) {
            await reader.cancel().catch(() => {});
            return null;
          }
          chunks.push(value);
        }
      } finally {
        try {
          reader.releaseLock();
        } catch {
          // Ignore
        }
      }
      if (total < 512) return null;
      bytes = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) {
        bytes.set(c, off);
        off += c.byteLength;
      }
    } else {
      const ab = await res.arrayBuffer();
      if (ab.byteLength < 512 || ab.byteLength > MAX_AUDIO_BYTES) return null;
      bytes = new Uint8Array(ab);
    }

    if (!looksLikeAudioBinary(bytes)) return null;
    return bytes;
  } catch {
    return null;
  }
}

function detectAudioContentType(bytes: Uint8Array): string {
  if (bytes.byteLength >= 4) {
    if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
      return 'audio/ogg';
    }
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
      return 'audio/wav';
    }
  }
  return 'audio/mpeg';
}

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  // Enforce rate limiting BEFORE cache hits to prevent bandwidth amplification
  const ip = getClientIp(req.headers);
  const limit = ttsLimiter.allow(`${ip}:${auth.user.id}`);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  const rawText = req.nextUrl.searchParams.get('text') || '';
  const lang = normalizeLangTag(req.nextUrl.searchParams.get('lang') || 'en-US');

  const text = sanitizeSpeechText(rawText);
  if (!text) {
    return NextResponse.json({ error: 'Missing text parameter' }, { status: 400 });
  }

  const cacheKey = `${lang.toLowerCase()}::${text.toLowerCase()}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    return new NextResponse(
      new Uint8Array(cached.buffer as ArrayBuffer, cached.byteOffset, cached.byteLength),
      {
        status: 200,
        headers: {
          'Content-Type': detectAudioContentType(cached),
          'Content-Length': String(cached.byteLength),
          'Cache-Control': 'private, max-age=86400',
          Vary: 'Cookie, Authorization',
          'X-TTS-Cache': 'HIT',
        },
      }
    );
  }

  let audioBytes: Uint8Array | null = null;
  let ttsProvider = 'google-tts';
  const langLower = lang.toLowerCase();
  const encoded = encodeURIComponent(text);
  // Google Translate expects short language code (en, en-GB, vi) for its exact authentic voice
  const googleTl = langLower.startsWith('en-gb')
    ? 'en-GB'
    : langLower.startsWith('en')
      ? 'en'
      : langLower.startsWith('vi')
        ? 'vi'
        : lang;

  // Priority #1: Authentic Google Translate TTS (exact Google Translate voice & ultra-fast ~100-150ms!)
  const googleProviders: Array<{ url: string; referer?: string; name: string }> = [
    {
      url: `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(googleTl)}&q=${encoded}`,
      referer: 'https://translate.google.com/',
      name: 'google-translate-tts',
    },
    {
      url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(googleTl)}&q=${encoded}`,
      referer: 'https://translate.google.com/',
      name: 'google-translate-gtx',
    },
  ];

  for (const provider of googleProviders) {
    if (req.signal.aborted) break;
    audioBytes = await fetchAudioBuffer(provider.url, req.signal, provider.referer, 3200);
    if (audioBytes) {
      ttsProvider = provider.name;
      break;
    }
  }

  // Fallback #2: Edge Neural (only if Google Translate TTS is temporarily unreachable)
  if (!audioBytes && !req.signal.aborted) {
    const neuralSpec = langLower.startsWith('en-gb')
      ? { voice: 'en-GB-SoniaNeural', xmlLang: 'en-GB' }
      : langLower.startsWith('en')
        ? { voice: 'en-US-AndrewMultilingualNeural', xmlLang: 'en-US' }
        : langLower.startsWith('vi')
          ? { voice: 'vi-VN-NamMinhNeural', xmlLang: 'vi-VN' }
          : null;

    if (neuralSpec) {
      try {
        const buf = await synthesizeEdgeNeuralSpeech({
          text,
          voice: neuralSpec.voice,
          xmlLang: neuralSpec.xmlLang,
          rate: 1.0,
          timeoutMs: 3500,
          signal: req.signal,
        });
        if (buf.byteLength >= 512 && buf.byteLength <= MAX_AUDIO_BYTES) {
          audioBytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
          ttsProvider = 'edge-neural-fallback';
        }
      } catch {
        // Fall through to dictionary voice fallback
      }
    }
  }

  // Fallback #3: Youdao US English dictionary pronunciation for single words
  if (!audioBytes && !req.signal.aborted && langLower.startsWith('en') && text.length <= 45) {
    audioBytes = await fetchAudioBuffer(
      `https://dict.youdao.com/dictvoice?audio=${encoded}&type=2`,
      req.signal,
      undefined,
      3000
    );
    if (audioBytes) ttsProvider = 'youdao-fallback';
  }

  if (!audioBytes) {
    return NextResponse.json(
      { error: 'TTS providers unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  ttsCache.set(cacheKey, audioBytes);

  return new NextResponse(
    new Uint8Array(audioBytes.buffer as ArrayBuffer, audioBytes.byteOffset, audioBytes.byteLength),
    {
      status: 200,
      headers: {
        'Content-Type': detectAudioContentType(audioBytes),
        'Content-Length': String(audioBytes.byteLength),
        'Cache-Control': 'private, max-age=86400',
        Vary: 'Cookie, Authorization',
        'X-TTS-Cache': 'MISS',
        'X-TTS-Provider': ttsProvider,
      },
    }
  );
}
