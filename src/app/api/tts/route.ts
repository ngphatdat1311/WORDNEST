import { NextRequest, NextResponse } from 'next/server';
import { getClientIp, SlidingWindowRateLimiter, TtlLruCache } from '@/lib/server-cache';

const ttsCache = new TtlLruCache<Uint8Array>(300, 24 * 60 * 60 * 1000);
const ttsLimiter = new SlidingWindowRateLimiter(180, 60_000);
const MAX_AUDIO_BYTES = 512 * 1024; // 512 KB upper bound prevents memory exhaustion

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

    // Allowlist audio binary content types so plain-text/HTML block pages never poison immutable cache
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('audio/') &&
      !contentType.includes('application/octet-stream')
    ) {
      return null;
    }

    const declaredLen = Number(res.headers.get('content-length'));
    if (Number.isFinite(declaredLen) && declaredLen > MAX_AUDIO_BYTES) {
      return null;
    }

    const ab = await res.arrayBuffer();
    if (ab.byteLength < 512 || ab.byteLength > MAX_AUDIO_BYTES) return null;
    return new Uint8Array(ab);
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  // Enforce rate limiting BEFORE cache hits to prevent bandwidth amplification
  const ip = getClientIp(req.headers);
  const limit = ttsLimiter.allow(ip);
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
          'Content-Type': 'audio/mpeg',
          'Content-Length': String(cached.byteLength),
          'Cache-Control': 'public, max-age=86400, immutable',
          'X-TTS-Cache': 'HIT',
        },
      }
    );
  }

  const encoded = encodeURIComponent(text);
  const providers: Array<{ url: string; referer?: string }> = [
    {
      url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(lang)}&q=${encoded}`,
      referer: 'https://translate.google.com/',
    },
    {
      url: `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(lang)}&q=${encoded}`,
      referer: 'https://translate.google.com/',
    },
  ];

  // For single words & short phrases, also include US English human dictionary pronunciation fallback
  if (lang.toLowerCase().startsWith('en') && text.length <= 45) {
    providers.push({ url: `https://dict.youdao.com/dictvoice?audio=${encoded}&type=2` });
  }

  let audioBytes: Uint8Array | null = null;
  for (const provider of providers) {
    audioBytes = await fetchAudioBuffer(provider.url, req.signal, provider.referer);
    if (audioBytes) break;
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
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(audioBytes.byteLength),
        'Cache-Control': 'public, max-age=86400, immutable',
        'X-TTS-Cache': 'MISS',
      },
    }
  );
}
