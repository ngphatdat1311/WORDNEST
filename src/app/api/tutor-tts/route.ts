import crypto from 'node:crypto';
import tls from 'node:tls';
import { NextRequest, NextResponse } from 'next/server';
import {
  getClientIp,
  SlidingWindowRateLimiter,
  TtlLruCache,
} from '@/lib/server-cache';

export const maxDuration = 15;

const tutorTtsLimiter = new SlidingWindowRateLimiter(90, 60_000);

const ALLOWED_VOICES = new Set([
  'vi-VN-HoaiMyNeural',
  'vi-VN-NamMinhNeural',
  'en-US-JennyNeural',
  'en-US-GuyNeural',
  'en-US-AvaMultilingualNeural',
  'en-US-AndrewMultilingualNeural',
  'en-GB-SoniaNeural',
  'en-GB-RyanNeural',
]);

const EDGE_TRUSTED_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const MAX_TTS_BYTES = 384 * 1024;
const ttsAudioCache = new TtlLruCache<ArrayBuffer>(160, 24 * 60 * 60 * 1000);

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isLikelyAudioPayload(bytes: Uint8Array): boolean {
  if (bytes.length < 128) return false;
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true; // ID3
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return true; // MP3 frame sync
  return false;
}

function computeSecMsGec(): string {
  // Windows FILETIME ticks since 1601-01-01 rounded down to 5-minute intervals
  const unixSec = Math.floor(Date.now() / 1000);
  const winSec = unixSec + 11644473600;
  const rounded = winSec - (winSec % 300);
  const ticks = BigInt(rounded) * BigInt(10_000_000);
  const strToHash = `${ticks.toString()}${EDGE_TRUSTED_TOKEN}`;
  return crypto.createHash('sha256').update(strToHash, 'ascii').digest('hex').toUpperCase();
}

function encodeWsTextFrame(payload: string): Buffer {
  const data = Buffer.from(payload, 'utf8');
  const mask = crypto.randomBytes(4);
  const len = data.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.alloc(6);
    header[0] = 0x81; // FIN + text frame
    header[1] = 0x80 | len;
    mask.copy(header, 2);
  } else if (len < 65536) {
    header = Buffer.alloc(8);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(len, 2);
    mask.copy(header, 4);
  } else {
    header = Buffer.alloc(14);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(len), 2);
    mask.copy(header, 10);
  }
  const masked = Buffer.alloc(len);
  for (let i = 0; i < len; i++) {
    masked[i] = data[i] ^ mask[i & 3];
  }
  return Buffer.concat([header, masked]);
}

function synthesizeEdgeNeuralTts(
  text: string,
  voice: string,
  rate: number,
  timeoutMs = 7000
): Promise<Buffer | null> {
  return new Promise((resolve) => {
    const connId = crypto.randomUUID().replace(/-/g, '');
    const wsKey = crypto.randomBytes(16).toString('base64');
    const secMsGec = computeSecMsGec();
    const wsPath = `/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${EDGE_TRUSTED_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=1-130.0.2849.68&ConnectionId=${connId}`;

    let settled = false;
    let upgraded = false;
    let rxBuf = Buffer.alloc(0);
    const audioChunks: Buffer[] = [];
    let audioBytes = 0;

    const finish = (result: Buffer | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.destroy();
      } catch {
        // Ignore
      }
      resolve(result);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);

    const socket = tls.connect(
      {
        host: 'speech.platform.bing.com',
        port: 443,
        servername: 'speech.platform.bing.com',
      },
      () => {
        const reqHeaders = [
          `GET ${wsPath} HTTP/1.1`,
          'Host: speech.platform.bing.com',
          'Upgrade: websocket',
          'Connection: Upgrade',
          `Sec-WebSocket-Key: ${wsKey}`,
          'Sec-WebSocket-Version: 13',
          'Origin: chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
          'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
          '',
          '',
        ].join('\r\n');
        socket.write(reqHeaders);
      }
    );

    socket.on('error', () => finish(null));
    socket.on('close', () => {
      if (!settled) {
        finish(audioChunks.length > 0 ? Buffer.concat(audioChunks) : null);
      }
    });

    const sendSynthesisMessages = () => {
      const ratePct = Math.round((Math.max(0.75, Math.min(1.35, rate)) - 1) * 100);
      const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;
      const langTag = voice.slice(0, 5);
      const reqId = crypto.randomUUID().replace(/-/g, '');
      const timestamp = new Date().toISOString();

      const configMsg =
        `X-Timestamp:${timestamp}\r\n` +
        'Content-Type:application/json; charset=utf-8\r\n' +
        'Path:speech.config\r\n\r\n' +
        JSON.stringify({
          context: {
            synthesis: {
              audio: {
                metadataoptions: { sentenceBoundaryEnabled: 'false', wordBoundaryEnabled: 'false' },
                outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
              },
            },
          },
        });

      const ssml =
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${langTag}'>` +
        `<voice name='${voice}'><prosody pitch='+0Hz' rate='${rateStr}' volume='+0%'>${escapeXml(text)}</prosody></voice></speak>`;

      const ssmlMsg =
        `X-RequestId:${reqId}\r\n` +
        'Content-Type:application/ssml+xml\r\n' +
        `X-Timestamp:${timestamp}\r\n` +
        'Path:ssml\r\n\r\n' +
        ssml;

      socket.write(encodeWsTextFrame(configMsg));
      socket.write(encodeWsTextFrame(ssmlMsg));
    };

    const parseWsFrames = () => {
      while (rxBuf.length >= 2) {
        const opcode = rxBuf[0] & 0x0f;
        const masked = (rxBuf[1] & 0x80) !== 0;
        let payloadLen = rxBuf[1] & 0x7f;
        let offset = 2;

        if (payloadLen === 126) {
          if (rxBuf.length < 4) return;
          payloadLen = rxBuf.readUInt16BE(2);
          offset = 4;
        } else if (payloadLen === 127) {
          if (rxBuf.length < 10) return;
          const bigLen = rxBuf.readBigUInt64BE(2);
          if (bigLen > BigInt(MAX_TTS_BYTES * 2)) {
            finish(null);
            return;
          }
          payloadLen = Number(bigLen);
          offset = 10;
        }

        if (masked) offset += 4;
        if (rxBuf.length < offset + payloadLen) return;

        const payload = rxBuf.subarray(offset, offset + payloadLen);
        rxBuf = rxBuf.subarray(offset + payloadLen);

        if (opcode === 0x08) {
          // Close frame
          finish(audioChunks.length > 0 ? Buffer.concat(audioChunks) : null);
          return;
        }
        if (opcode === 0x01) {
          // Text control frame
          const msg = payload.toString('utf8');
          if (msg.includes('Path:turn.end')) {
            finish(audioChunks.length > 0 ? Buffer.concat(audioChunks) : null);
            return;
          }
        } else if (opcode === 0x02 && payload.length > 2) {
          // Binary frame: 2-byte big-endian header length followed by header and MP3 bytes
          const hdrLen = payload.readUInt16BE(0);
          const audioPart = payload.subarray(2 + hdrLen);
          if (audioPart.length > 0) {
            audioBytes += audioPart.length;
            if (audioBytes > MAX_TTS_BYTES) {
              finish(Buffer.concat(audioChunks));
              return;
            }
            audioChunks.push(Buffer.from(audioPart));
          }
        }
      }
    };

    socket.on('data', (chunk) => {
      const bufChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      rxBuf = Buffer.concat([rxBuf, bufChunk]);
      if (!upgraded) {
        const hdrEnd = rxBuf.indexOf('\r\n\r\n');
        if (hdrEnd === -1) return;
        const statusLine = rxBuf.subarray(0, hdrEnd).toString('utf8');
        if (!statusLine.startsWith('HTTP/1.1 101')) {
          finish(null);
          return;
        }
        upgraded = true;
        rxBuf = rxBuf.subarray(hdrEnd + 4);
        sendSynthesisMessages();
      }
      parseWsFrames();
    });
  });
}

async function readResponseBytesWithLimit(res: Response, maxBytes: number): Promise<Uint8Array | null> {
  if (!res.body) {
    const ab = await res.arrayBuffer();
    return ab.byteLength <= maxBytes ? new Uint8Array(ab) : null;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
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
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

async function fetchGoogleFallbackTts(
  text: string,
  lang: 'vi' | 'en',
  signal: AbortSignal
): Promise<ArrayBuffer | null> {
  const tl = lang === 'vi' ? 'vi' : 'en';
  const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${tl}&client=tw-ob`;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/',
      },
      signal,
    });
    if (!res.ok) return null;
    const bytes = await readResponseBytesWithLimit(res, 256 * 1024);
    if (!bytes || !isLikelyAudioPayload(bytes)) return null;
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request.headers);
  const rl = tutorTtsLimiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const rawText = (request.nextUrl.searchParams.get('text') || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 320);
  const langParam = request.nextUrl.searchParams.get('lang') === 'en' ? 'en' : 'vi';
  const requestedVoice = request.nextUrl.searchParams.get('voice') || '';
  const voice = ALLOWED_VOICES.has(requestedVoice)
    ? requestedVoice
    : langParam === 'en'
      ? 'en-US-JennyNeural'
      : 'vi-VN-HoaiMyNeural';
  const parsedRate = Number(request.nextUrl.searchParams.get('rate') || '1');
  const rate = Number.isFinite(parsedRate) ? Math.max(0.75, Math.min(1.35, parsedRate)) : 1.0;

  if (!rawText) {
    return NextResponse.json({ error: 'Missing text' }, { status: 400 });
  }

  const cacheKey = `${voice}|${rate.toFixed(2)}|${rawText.toLowerCase()}`;
  const cached = ttsAudioCache.get(cacheKey);
  if (cached) {
    return new NextResponse(cached.slice(0), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400, immutable',
        'X-WordNest-TTS': 'cache',
      },
    });
  }

  // Tier 1: Microsoft Edge Neural TTS (natural Vietnamese & English educator voices, 0 cost)
  const edgeBuf = await synthesizeEdgeNeuralTts(rawText, voice, rate, 6500);
  if (edgeBuf && isLikelyAudioPayload(edgeBuf)) {
    const ab = edgeBuf.buffer.slice(
      edgeBuf.byteOffset,
      edgeBuf.byteOffset + edgeBuf.byteLength
    ) as ArrayBuffer;
    ttsAudioCache.set(cacheKey, ab);
    return new NextResponse(ab.slice(0), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400, immutable',
        'X-WordNest-TTS': 'edge-neural',
      },
    });
  }

  // Tier 2: Google TTS seamless fallback
  const fallbackAb = await fetchGoogleFallbackTts(
    rawText,
    langParam,
    AbortSignal.any([request.signal, AbortSignal.timeout(6000)])
  );
  if (fallbackAb) {
    ttsAudioCache.set(cacheKey, fallbackAb);
    return new NextResponse(fallbackAb.slice(0), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400, immutable',
        'X-WordNest-TTS': 'google-fallback',
      },
    });
  }

  return NextResponse.json({ error: 'TTS unavailable' }, { status: 502 });
}
