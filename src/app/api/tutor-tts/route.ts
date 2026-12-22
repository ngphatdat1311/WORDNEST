import { NextRequest, NextResponse } from 'next/server';
import {
  formatEdgeRate,
  synthesizeEdgeNeuralSpeech,
  warmupEdgeNeuralPool,
} from '@/lib/edge-tts-pool';
import { getClientIp, SlidingWindowRateLimiter } from '@/lib/server-cache';

export const runtime = 'nodejs';
export const maxDuration = 30;

const tutorTtsLimiter = new SlidingWindowRateLimiter(120, 60_000);

// Strictly loopback-only local VieNeu-TTS v3 Turbo (48kHz ONNX CPU) endpoint
const VIENEU_LOCAL_BASE = 'http://127.0.0.1:41939';
let vieneuCircuitOpenUntilMs = 0;

// Native Vietnamese + top-tier natural English Multilingual Edge Neural pairs
interface VoicePresetConfig {
  voice: string;
  xmlLang: string;
  enVoice: string;
  baseRateOffset: number;
}

const VOICE_PRESETS: Record<string, VoicePresetConfig> = {
  namminh_vi: {
    voice: 'vi-VN-NamMinhNeural',
    xmlLang: 'vi-VN',
    enVoice: 'en-US-AndrewMultilingualNeural',
    baseRateOffset: 0,
  },
  hoaimy_vi: {
    voice: 'vi-VN-HoaiMyNeural',
    xmlLang: 'vi-VN',
    enVoice: 'en-US-EmmaMultilingualNeural',
    baseRateOffset: 0,
  },
  andrew_multi: {
    voice: 'en-US-AndrewMultilingualNeural',
    xmlLang: 'en-US',
    enVoice: 'en-US-AndrewMultilingualNeural',
    baseRateOffset: 0,
  },
  brian_multi: {
    voice: 'en-US-BrianMultilingualNeural',
    xmlLang: 'en-US',
    enVoice: 'en-US-BrianMultilingualNeural',
    baseRateOffset: 0,
  },
};

// In-memory LRU audio cache (bounded by entry count AND 32MB total bytes) -> 0ms on repeat utterances
const AUDIO_CACHE_MAX = 160;
const AUDIO_CACHE_MAX_BYTES = 32 * 1024 * 1024;
const AUDIO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
let audioCacheTotalBytes = 0;
const audioCache = new Map<
  string,
  { buf: Buffer; contentType: string; provider: string; voice: string; expiresAt: number }
>();

function deleteCacheEntry(key: string): void {
  const existing = audioCache.get(key);
  if (existing) {
    audioCacheTotalBytes = Math.max(0, audioCacheTotalBytes - existing.buf.byteLength);
    audioCache.delete(key);
  }
}

function readCache(key: string) {
  const hit = audioCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    deleteCacheEntry(key);
    return null;
  }
  audioCache.delete(key);
  audioCache.set(key, hit);
  return hit;
}

function writeCache(
  key: string,
  buf: Buffer,
  contentType: string,
  provider: string,
  voice: string
): void {
  if (buf.byteLength > 4 * 1024 * 1024) return;
  deleteCacheEntry(key);
  while (
    audioCache.size >= AUDIO_CACHE_MAX ||
    audioCacheTotalBytes + buf.byteLength > AUDIO_CACHE_MAX_BYTES
  ) {
    const oldest = audioCache.keys().next().value;
    if (oldest === undefined) break;
    deleteCacheEntry(oldest);
  }
  audioCache.set(key, {
    buf,
    contentType,
    provider,
    voice,
    expiresAt: Date.now() + AUDIO_CACHE_TTL_MS,
  });
  audioCacheTotalBytes += buf.byteLength;
}

function clearCustomVoiceCache(): void {
  for (const key of Array.from(audioCache.keys())) {
    if (key.startsWith('vieneu|__custom__|')) {
      deleteCacheEntry(key);
    }
  }
}

function getVieneuHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = (process.env.WORDNEST_VIENEU_TOKEN || '').trim();
  return token ? { ...extra, 'X-WordNest-Token': token } : extra;
}

// ── Local VieNeu-TTS v3 Turbo (48kHz ONNX CPU) Client ───────────────────────
async function synthesizeVieNeuLocal(
  text: string,
  vieneuVoice: string,
  rate: number,
  signal?: AbortSignal
): Promise<Buffer> {
  const res = await fetch(`${VIENEU_LOCAL_BASE}/synthesize`, {
    method: 'POST',
    headers: getVieneuHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ text, voice: vieneuVoice, speed: rate }),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(22_000)])
      : AbortSignal.timeout(22_000),
  });
  if (!res.ok) {
    throw new Error(`VieNeu-TTS HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 512) {
    throw new Error('VieNeu-TTS returned empty audio');
  }
  return buf;
}

function splitForGoogleTts(text: string, maxLen = 175): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return [cleaned];

  const chunks: string[] = [];
  let remaining = cleaned;
  while (remaining.length > maxLen) {
    let cut = remaining.lastIndexOf('. ', maxLen);
    if (cut < 40) cut = remaining.lastIndexOf(', ', maxLen);
    if (cut < 40) cut = remaining.lastIndexOf(' ', maxLen);
    if (cut < 20) cut = maxLen;
    chunks.push(remaining.slice(0, cut + 1).trim());
    remaining = remaining.slice(cut + 1).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function synthesizeGoogleTtsFallback(
  text: string,
  lang: 'vi' | 'en',
  signal?: AbortSignal
): Promise<Buffer> {
  const parts = splitForGoogleTts(text, 175);
  const tl = lang === 'en' ? 'en' : 'vi';
  const buffers = await Promise.all(
    parts.map(async (part) => {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(
        part
      )}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(4500)])
          : AbortSignal.timeout(4500),
      });
      if (!res.ok) {
        throw new Error(`Google TTS HTTP ${res.status}`);
      }
      return Buffer.from(await res.arrayBuffer());
    })
  );
  return Buffer.concat(buffers);
}

function normalizeServerTtsText(raw: string, lang: 'vi' | 'en'): string {
  return raw
    .replace(/<\/?en>/gi, '')
    .replace(/\p{Extended_Pictographic}/gu, ' ')
    .replace(/_{2,}/g, lang === 'en' ? ' blank ' : ' chỗ trống ')
    .replace(/[*`~#]+/g, '')
    .replace(/[—–]+/g, ', ')
    .replace(/\s*[·•→↔|]\s*/g, ', ')
    .replace(/\(([^()]{1,90})\)/g, ', $1, ')
    .replace(/:\s+/g, ', ')
    .replace(/,\s*,+/g, ', ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 650);
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rl = tutorTtsLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many TTS requests' }, { status: 429 });
  }

  const action = request.nextUrl.searchParams.get('action');

  // Pre-warm Edge Neural WebSocket pool so the first teacher utterance plays with ~240ms latency
  if (action === 'warmup') {
    warmupEdgeNeuralPool();
    return NextResponse.json({ warmed: true }, { headers: { 'Cache-Control': 'no-store' } });
  }

  // Live status probe for VieNeu-TTS Local Server
  if (action === 'status') {
    try {
      const res = await fetch(`${VIENEU_LOCAL_BASE}/health`, {
        signal: AbortSignal.timeout(1500),
      });
      if (res.ok) {
        vieneuCircuitOpenUntilMs = 0;
        const info = (await res.json()) as Record<string, unknown>;
        return NextResponse.json({
          vieneuReachable: true,
          ...info,
        });
      }
    } catch {
      // Server not running
    }
    return NextResponse.json({
      vieneuReachable: false,
      engine: 'edge-neural-fallback',
      voices: [],
    });
  }

  const langParam = request.nextUrl.searchParams.get('lang') === 'en' ? 'en' : 'vi';
  const text = normalizeServerTtsText(request.nextUrl.searchParams.get('text') || '', langParam);
  if (!text) {
    return NextResponse.json({ error: 'Missing text parameter' }, { status: 400 });
  }

  const vieneuVoice = (request.nextUrl.searchParams.get('vieneuVoice') || 'Adam')
    .trim()
    .slice(0, 64);
  const voiceIdParam = request.nextUrl.searchParams.get('voiceId') || 'namminh_vi';
  const preset = VOICE_PRESETS[voiceIdParam] || VOICE_PRESETS.namminh_vi;
  const activeEdgeVoice = langParam === 'en' ? preset.enVoice : preset.voice;
  const activeEdgeLang = langParam === 'en' ? 'en-US' : preset.xmlLang;
  const rawRate = Number(request.nextUrl.searchParams.get('rate') || '1');
  const rate = Number.isFinite(rawRate) ? Math.max(0.85, Math.min(1.25, rawRate)) : 1.0;

  const isCustomVoice = vieneuVoice === '__custom__';
  const vieneuCacheControl = isCustomVoice ? 'no-store' : 'public, max-age=86400';

  // 1. Check VieNeu-TTS cache first (0ms)
  const vieneuCacheKey = `vieneu|${vieneuVoice}|${rate.toFixed(2)}|${text}`;
  const cachedVieneu = readCache(vieneuCacheKey);
  if (cachedVieneu) {
    return new NextResponse(new Uint8Array(cachedVieneu.buf), {
      status: 200,
      headers: {
        'Content-Type': cachedVieneu.contentType,
        'Cache-Control': vieneuCacheControl,
        'X-TTS-Provider': `${cachedVieneu.provider}-cache`,
        'X-TTS-Voice': cachedVieneu.voice,
      },
    });
  }

  // 2. Priority #1: Local VieNeu-TTS v3 Turbo (48kHz studio Vietnamese+English ONNX CPU)
  if (Date.now() >= vieneuCircuitOpenUntilMs) {
    try {
      const wavBuf = await synthesizeVieNeuLocal(text, vieneuVoice, rate, request.signal);
      vieneuCircuitOpenUntilMs = 0;
      const safeVoiceHeader = vieneuVoice.replace(/[^\x20-\x7E]/g, '') || 'vieneu';
      writeCache(vieneuCacheKey, wavBuf, 'audio/wav', 'vieneu-local', safeVoiceHeader);
      return new NextResponse(new Uint8Array(wavBuf), {
        status: 200,
        headers: {
          'Content-Type': 'audio/wav',
          'Cache-Control': vieneuCacheControl,
          'X-TTS-Provider': 'vieneu-local',
          'X-TTS-Voice': safeVoiceHeader,
        },
      });
    } catch {
      if (request.signal.aborted) {
        return new NextResponse(null, { status: 499 });
      }
      // 60s cooldown when local VieNeu-TTS server is not running so Edge Neural stays instant
      vieneuCircuitOpenUntilMs = Date.now() + 60_000;
    }
  }

  // 3. Fast Cloud Neural: Edge Neural (Native Vietnamese + Top-Tier Native English pair)
  const edgeCacheKey = `${activeEdgeVoice}|${formatEdgeRate(rate, preset.baseRateOffset)}|${text}`;
  const cachedEdge = readCache(edgeCacheKey);
  if (cachedEdge) {
    return new NextResponse(new Uint8Array(cachedEdge.buf), {
      status: 200,
      headers: {
        'Content-Type': cachedEdge.contentType,
        'Cache-Control': 'public, max-age=86400',
        'X-TTS-Provider': `${cachedEdge.provider}-cache`,
        'X-TTS-Voice': cachedEdge.voice,
      },
    });
  }

  try {
    const neuralBuf = await synthesizeEdgeNeuralSpeech({
      text,
      voice: activeEdgeVoice,
      xmlLang: activeEdgeLang,
      rate,
      baseRateOffset: preset.baseRateOffset,
      signal: request.signal,
    });
    writeCache(edgeCacheKey, neuralBuf, 'audio/mpeg', 'edge-neural', activeEdgeVoice);
    return new NextResponse(new Uint8Array(neuralBuf), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400',
        'X-TTS-Provider': 'edge-neural',
        'X-TTS-Voice': activeEdgeVoice,
      },
    });
  } catch {
    if (request.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }
    try {
      const fallbackBuf = await synthesizeGoogleTtsFallback(text, langParam, request.signal);
      return new NextResponse(new Uint8Array(fallbackBuf), {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Cache-Control': 'no-store',
          'X-TTS-Provider': 'google-fallback',
          'X-TTS-Voice': activeEdgeVoice,
        },
      });
    } catch {
      return NextResponse.json({ error: 'TTS service unavailable' }, { status: 503 });
    }
  }
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rl = tutorTtsLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Vui lòng chọn tệp âm thanh mẫu (WAV/MP3).' }, { status: 400 });
    }
    if (file.size === 0 || file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: 'Tệp âm thanh mẫu phải nhỏ hơn 15MB.' }, { status: 400 });
    }

    const forward = new FormData();
    forward.append('file', file, file.name || 'ref.wav');

    const res = await fetch(`${VIENEU_LOCAL_BASE}/custom-voice`, {
      method: 'POST',
      headers: getVieneuHeaders(),
      body: forward,
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return NextResponse.json(
        { error: (data?.detail as string) || 'Không thể nạp giọng mẫu vào VieNeu-TTS.' },
        { status: res.status }
      );
    }
    clearCustomVoiceCache();
    vieneuCircuitOpenUntilMs = 0;
    return NextResponse.json(data || { ok: true });
  } catch {
    return NextResponse.json(
      { error: 'Chưa kết nối được VieNeu-TTS Local Server (cổng 41939).' },
      { status: 503 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rl = tutorTtsLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  try {
    await fetch(`${VIENEU_LOCAL_BASE}/custom-voice`, {
      method: 'DELETE',
      headers: getVieneuHeaders(),
      signal: AbortSignal.timeout(3000),
    });
    clearCustomVoiceCache();
    return NextResponse.json({ ok: true, customVoiceLoaded: false });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
