import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { WebSocket } from 'ws';
import {
  CHROMIUM_FULL_VERSION,
  generateSecMsGecToken_V2,
  SEC_MS_GEC_VERSION_V2,
  TRUSTED_CLIENT_TOKEN,
} from 'node-edge-tts/dist/drm';
import { getClientIp, SlidingWindowRateLimiter } from '@/lib/server-cache';

export const runtime = 'nodejs';
export const maxDuration = 30;

const tutorTtsLimiter = new SlidingWindowRateLimiter(120, 60_000);

// Strictly loopback-only local VieNeu-TTS v3 Turbo (48kHz ONNX CPU) endpoint
const VIENEU_LOCAL_BASE = 'http://127.0.0.1:41939';
let vieneuCircuitOpenUntilMs = 0;

// Fallback single-voice Edge Neural Multilingual presets (if local VieNeu-TTS is not running)
const VOICE_PRESETS: Record<string, { voice: string; xmlLang: string; baseRateOffset: number }> = {
  andrew_multi: {
    voice: 'en-US-AndrewMultilingualNeural',
    xmlLang: 'en-US',
    baseRateOffset: 2,
  },
  brian_multi: {
    voice: 'en-US-BrianMultilingualNeural',
    xmlLang: 'en-US',
    baseRateOffset: 2,
  },
  namminh_vi: {
    voice: 'vi-VN-NamMinhNeural',
    xmlLang: 'vi-VN',
    baseRateOffset: 4,
  },
};

const NEURAL_OUTPUT_FORMAT = 'audio-24khz-96kbitrate-mono-mp3';

// In-memory LRU audio cache (bounded by entry count AND 32MB total bytes) -> 0ms on repeat utterances
const AUDIO_CACHE_MAX = 120;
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

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatEdgeRate(rate: number, baseOffset: number): string {
  const clamped = Math.max(0.85, Math.min(1.25, rate));
  const pct = Math.round((clamped - 1) * 100) + baseOffset;
  if (pct === 0) return '+0%';
  return pct > 0 ? `+${pct}%` : `${pct}%`;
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

// ── Persistent Multi-Turn Edge Neural Fallback Socket ───────────────────────
let sharedWs: WebSocket | null = null;
let idleCloseTimer: ReturnType<typeof setTimeout> | null = null;
let turnQueue: Promise<unknown> = Promise.resolve();
let lastOpenFailedAt = 0;

function resetIdleTimer() {
  if (idleCloseTimer) clearTimeout(idleCloseTimer);
  idleCloseTimer = setTimeout(() => {
    if (sharedWs) {
      try {
        sharedWs.close();
      } catch {
        // ignore
      }
      sharedWs = null;
    }
    idleCloseTimer = null;
  }, 45_000);
}

function openEdgeNeuralSocket(timeoutMs = 5500): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const chromiumMajor = CHROMIUM_FULL_VERSION.split('.')[0];
    const url =
      `wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1` +
      `?Ocp-Apim-Subscription-Key=${TRUSTED_CLIENT_TOKEN}` +
      `&Sec-MS-GEC=${generateSecMsGecToken_V2()}` +
      `&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION_V2}`;

    const ws = new WebSocket(url, {
      host: 'speech.platform.bing.com',
      origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      headers: {
        Pragma: 'no-cache',
        'Cache-Control': 'no-cache',
        'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromiumMajor}.0.0.0 Safari/537.36 Edg/${chromiumMajor}.0.0.0`,
        'Accept-Encoding': 'gzip, deflate, br, zstd',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    const timer = setTimeout(() => {
      try {
        ws.terminate();
      } catch {
        // ignore
      }
      reject(new Error('Edge Neural WebSocket open timeout'));
    }, timeoutMs);

    ws.once('open', () => {
      clearTimeout(timer);
      const configPayload = JSON.stringify({
        context: {
          synthesis: {
            audio: {
              metadataoptions: {
                sentenceBoundaryEnabled: 'false',
                wordBoundaryEnabled: 'false',
              },
              outputFormat: NEURAL_OUTPUT_FORMAT,
            },
          },
        },
      });
      ws.send(
        `Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n${configPayload}`
      );
      ws.once('close', () => {
        if (sharedWs === ws) sharedWs = null;
      });
      ws.on('error', () => {
        if (sharedWs === ws) sharedWs = null;
      });
      resolve(ws);
    });

    ws.once('error', (err: Error) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function getSharedEdgeSocket(): Promise<WebSocket> {
  if (sharedWs && sharedWs.readyState === WebSocket.OPEN) {
    resetIdleTimer();
    return sharedWs;
  }
  if (Date.now() - lastOpenFailedAt < 4000) {
    throw new Error('Edge Neural handshake cooldown');
  }
  try {
    const ws = await openEdgeNeuralSocket(5500);
    sharedWs = ws;
    resetIdleTimer();
    return ws;
  } catch (err) {
    lastOpenFailedAt = Date.now();
    throw err;
  }
}

function synthesizeTurnOnSocket(
  ws: WebSocket,
  voice: string,
  xmlLang: string,
  rateStr: string,
  text: string,
  timeoutMs = 8000,
  signal?: AbortSignal
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const reqId = crypto.randomBytes(16).toString('hex');
    const reqIdTag = Buffer.from(`X-RequestId:${reqId}`, 'utf8');
    const chunks: Buffer[] = [];
    const sep = Buffer.from('Path:audio\r\n', 'utf8');

    const cleanup = () => {
      clearTimeout(timer);
      ws.off('message', onMessage);
      ws.off('close', onClose);
      ws.off('error', onError);
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      cleanup();
      reject(new Error('Aborted'));
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Edge Neural turn timeout'));
    }, timeoutMs);

    const onMessage = (data: WebSocket.RawData, isBinary: boolean) => {
      if (isBinary) {
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
        const idx = buf.indexOf(sep);
        if (idx !== -1) {
          const headerSlice = buf.subarray(0, idx);
          // Only accept audio frames belonging to this request ID
          if (headerSlice.includes(reqIdTag)) {
            chunks.push(buf.subarray(idx + sep.length));
          }
        }
      } else {
        const msg = data.toString();
        if (msg.includes('Path:turn.end') && msg.includes(reqId)) {
          cleanup();
          const merged = Buffer.concat(chunks);
          if (merged.length < 256) {
            reject(new Error('Edge Neural returned empty audio'));
          } else {
            resolve(merged);
          }
        }
      }
    };

    const onClose = () => {
      cleanup();
      reject(new Error('Edge Neural socket closed mid-turn'));
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    ws.on('message', onMessage);
    ws.once('close', onClose);
    ws.once('error', onError);
    signal?.addEventListener('abort', onAbort, { once: true });

    const ssml =
      `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${xmlLang}">` +
      `<voice name="${voice}">` +
      `<prosody rate="${rateStr}" pitch="+0Hz">${escapeXml(text)}</prosody>` +
      `</voice></speak>`;

    ws.send(
      `X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n${ssml}`
    );
  });
}

function synthesizeEdgeNeuralQueued(
  text: string,
  preset: { voice: string; xmlLang: string; baseRateOffset: number },
  rate: number,
  signal?: AbortSignal
): Promise<Buffer> {
  const rateStr = formatEdgeRate(rate, preset.baseRateOffset);

  const task = turnQueue.then(async () => {
    if (signal?.aborted) {
      throw new Error('Aborted');
    }
    const ws = await getSharedEdgeSocket();
    try {
      const buf = await synthesizeTurnOnSocket(
        ws,
        preset.voice,
        preset.xmlLang,
        rateStr,
        text,
        8000,
        signal
      );
      resetIdleTimer();
      return buf;
    } catch (err) {
      if (signal?.aborted) throw err;
      if (sharedWs === ws) {
        try {
          ws.terminate();
        } catch {
          // ignore
        }
        sharedWs = null;
      }
      const freshWs = await getSharedEdgeSocket();
      const buf = await synthesizeTurnOnSocket(
        freshWs,
        preset.voice,
        preset.xmlLang,
        rateStr,
        text,
        8000,
        signal
      );
      resetIdleTimer();
      return buf;
    }
  });

  turnQueue = task.catch(() => {});
  return task;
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
  signal?: AbortSignal
): Promise<Buffer> {
  const parts = splitForGoogleTts(text, 175);
  const buffers = await Promise.all(
    parts.map(async (part) => {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q=${encodeURIComponent(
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

export async function GET(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rl = tutorTtsLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many TTS requests' }, { status: 429 });
  }

  // Live status probe for VieNeu-TTS Local Server
  if (request.nextUrl.searchParams.get('action') === 'status') {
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

  const text = (request.nextUrl.searchParams.get('text') || '')
    .replace(/<\/?en>/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 650);
  if (!text) {
    return NextResponse.json({ error: 'Missing text parameter' }, { status: 400 });
  }

  const vieneuVoice = (request.nextUrl.searchParams.get('vieneuVoice') || 'Adam')
    .trim()
    .slice(0, 64);
  const voiceIdParam = request.nextUrl.searchParams.get('voiceId') || 'andrew_multi';
  const preset = VOICE_PRESETS[voiceIdParam] || VOICE_PRESETS.andrew_multi;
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
      // Brief 8s cooldown if VieNeu local server is stopped so fallback stays instant
      vieneuCircuitOpenUntilMs = Date.now() + 8000;
    }
  }

  // 3. Fallback: Edge Neural Multilingual (single unified voice)
  const edgeCacheKey = `${preset.voice}|${formatEdgeRate(rate, preset.baseRateOffset)}|${text}`;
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
    const neuralBuf = await synthesizeEdgeNeuralQueued(text, preset, rate, request.signal);
    writeCache(edgeCacheKey, neuralBuf, 'audio/mpeg', 'edge-neural', preset.voice);
    return new NextResponse(new Uint8Array(neuralBuf), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400',
        'X-TTS-Provider': 'edge-neural',
        'X-TTS-Voice': preset.voice,
      },
    });
  } catch {
    if (request.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }
    try {
      const fallbackBuf = await synthesizeGoogleTtsFallback(text, request.signal);
      // NEVER cache degraded Google fallback under edgeCacheKey so Edge Neural recovers immediately!
      return new NextResponse(new Uint8Array(fallbackBuf), {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Cache-Control': 'no-store',
          'X-TTS-Provider': 'google-fallback',
          'X-TTS-Voice': preset.voice,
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
