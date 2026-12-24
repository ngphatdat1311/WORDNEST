import crypto from 'node:crypto';
import { WebSocket } from 'ws';
import {
  CHROMIUM_FULL_VERSION,
  generateSecMsGecToken_V2,
  SEC_MS_GEC_VERSION_V2,
  TRUSTED_CLIENT_TOKEN,
} from 'node-edge-tts/dist/drm';

// 48kbps 24kHz mono MP3 halves payload & WebAudio decode latency (~240-350ms) with crisp neural voice clarity
export const EDGE_NEURAL_OUTPUT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

// Single persistent WebSocket + single-flight opener prevents Edge HTTP 429 rate-limits caused by concurrent handshakes!
let sharedWs: WebSocket | null = null;
let openInFlight: Promise<WebSocket> | null = null;
let idleCloseTimer: ReturnType<typeof setTimeout> | null = null;
let turnQueue: Promise<unknown> = Promise.resolve();
let lastOpenFailedAt = 0;

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatEdgeRate(rate: number, baseOffset = 0): string {
  const clamped = Math.max(0.85, Math.min(1.25, rate));
  const pct = Math.round((clamped - 1) * 100) + baseOffset;
  if (pct === 0) return '+0%';
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}

export function formatEdgePitch(pitchHz = 0): string {
  const rounded = Math.max(-20, Math.min(20, Math.round(pitchHz || 0)));
  if (rounded === 0) return '+0Hz';
  return rounded > 0 ? `+${rounded}Hz` : `${rounded}Hz`;
}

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
  }, 90_000);
}

function openEdgeNeuralSocketOnce(timeoutMs = 5500): Promise<WebSocket> {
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
              outputFormat: EDGE_NEURAL_OUTPUT_FORMAT,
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

function delayMs(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new Error('Aborted'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function getSharedEdgeSocket(signal?: AbortSignal): Promise<WebSocket> {
  if (sharedWs && sharedWs.readyState === WebSocket.OPEN) {
    resetIdleTimer();
    return sharedWs;
  }
  if (openInFlight) {
    return openInFlight;
  }
  if (Date.now() - lastOpenFailedAt < 1200) {
    await delayMs(350, signal);
  }

  const attemptOpen = async (): Promise<WebSocket> => {
    const backoffs = [0, 450, 1100, 2200];
    let lastErr: unknown;
    for (let i = 0; i < backoffs.length; i++) {
      if (signal?.aborted) throw new Error('Aborted');
      if (backoffs[i] > 0) {
        await delayMs(backoffs[i], signal);
      }
      try {
        const ws = await openEdgeNeuralSocketOnce(5500);
        sharedWs = ws;
        lastOpenFailedAt = 0;
        resetIdleTimer();
        return ws;
      } catch (err) {
        lastErr = err;
        lastOpenFailedAt = Date.now();
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('Edge Neural open failed');
  };

  openInFlight = attemptOpen().finally(() => {
    openInFlight = null;
  });
  return openInFlight;
}

function synthesizeTurnOnSocket(
  ws: WebSocket,
  voice: string,
  xmlLang: string,
  rateStr: string,
  pitchStr: string,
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
      `<prosody rate="${rateStr}" pitch="${pitchStr}">${escapeXml(text)}</prosody>` +
      `</voice></speak>`;

    ws.send(
      `X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n${ssml}`
    );
  });
}

export function warmupEdgeNeuralPool(): void {
  // Warm up exactly ONE persistent WebSocket to avoid Microsoft Edge 429 burst limits
  void getSharedEdgeSocket().catch(() => {});
}

export function synthesizeEdgeNeuralSpeech(params: {
  text: string;
  voice: string;
  xmlLang: string;
  rate?: number;
  baseRateOffset?: number;
  pitchHz?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<Buffer> {
  const rateStr = formatEdgeRate(params.rate ?? 1.0, params.baseRateOffset ?? 0);
  const pitchStr = formatEdgePitch(params.pitchHz ?? 0);
  const timeoutMs = params.timeoutMs ?? 8000;

  const task = turnQueue.then(async () => {
    if (params.signal?.aborted) {
      throw new Error('Aborted');
    }
    const ws = await getSharedEdgeSocket(params.signal);
    try {
      const buf = await synthesizeTurnOnSocket(
        ws,
        params.voice,
        params.xmlLang,
        rateStr,
        pitchStr,
        params.text,
        timeoutMs,
        params.signal
      );
      resetIdleTimer();
      return buf;
    } catch (err) {
      if (params.signal?.aborted) throw err;
      if (sharedWs === ws) {
        try {
          ws.terminate();
        } catch {
          // ignore
        }
        sharedWs = null;
      }
      const freshWs = await getSharedEdgeSocket(params.signal);
      const buf = await synthesizeTurnOnSocket(
        freshWs,
        params.voice,
        params.xmlLang,
        rateStr,
        pitchStr,
        params.text,
        timeoutMs,
        params.signal
      );
      resetIdleTimer();
      return buf;
    }
  });

  turnQueue = task.catch(() => {});
  return task;
}
