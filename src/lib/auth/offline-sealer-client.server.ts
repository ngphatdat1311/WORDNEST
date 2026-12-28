import http from 'node:http';
import type { OfflineSnapshotSealer } from './auth-storage.server.ts';

const BOOTSTRAP_SYMBOL = Symbol.for('wordnest.offlineSealerBootstrap');
const CLIENT_SINGLETON_SYMBOL = Symbol.for('wordnest.offlineSealerClientSingleton');
const LOOPBACK_URL_RE = /^http:\/\/127\.0\.0\.1:(\d{1,5})$/;
const HEX_TOKEN_RE = /^[a-f0-9]{64,128}$/i;

const DEFAULT_REQUEST_TIMEOUT_MS = 1500;
const DEFAULT_CLEAR_TIMEOUT_MS = 800;
const MAX_RESPONSE_BYTES = 32 * 1024;

export class OfflineSealerHttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(code: string, status: number) {
    super(`Offline sealer bridge error (${code}, HTTP ${status})`);
    this.name = 'OfflineSealerHttpError';
    this.status = status;
    this.code = code;
  }
}

interface BootstrapPayload {
  url: string;
  token: string;
}

type BootstrapConsumerFn = () => BootstrapPayload | null;

const globalForSealer = globalThis as unknown as Record<
  symbol,
  BootstrapConsumerFn | OfflineSnapshotSealer | null | undefined
>;

function parseLoopbackOrigin(rawUrl: string): { host: string; port: number } | null {
  const m = LOOPBACK_URL_RE.exec(String(rawUrl || '').trim());
  if (!m) return null;
  const port = Number(m[1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host: '127.0.0.1', port };
}

function postLoopbackJson(params: {
  host: string;
  port: number;
  pathname: string;
  token: string;
  body: Record<string, unknown>;
  timeoutMs: number;
}): Promise<{ status: number; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const serialized = JSON.stringify(params.body);
    const bodyBuf = Buffer.from(serialized, 'utf8');
    let settled = false;

    const req = http.request(
      {
        hostname: params.host,
        port: params.port,
        path: params.pathname,
        method: 'POST',
        headers: {
          Host: `${params.host}:${params.port}`,
          'Content-Type': 'application/json',
          'Content-Length': String(bodyBuf.length),
          Authorization: `Bearer ${params.token}`,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let total = 0;

        res.on('data', (chunk: Buffer | string) => {
          if (settled) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          total += buf.length;
          if (total > MAX_RESPONSE_BYTES) {
            settled = true;
            clearTimeout(timer);
            req.destroy();
            reject(new OfflineSealerHttpError('RESPONSE_TOO_LARGE', 502));
            return;
          }
          chunks.push(buf);
        });

        res.on('end', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          const raw = Buffer.concat(chunks, total).toString('utf8');
          let json: Record<string, unknown> = {};
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              json = parsed as Record<string, unknown>;
            }
          } catch {
            // Non-JSON response handled via status code
          }
          resolve({ status: res.statusCode || 502, json });
        });

        res.on('error', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(new OfflineSealerHttpError('RESPONSE_ERROR', 502));
        });
      }
    );

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      req.destroy();
      reject(new OfflineSealerHttpError('TIMEOUT', 504));
    }, params.timeoutMs);

    req.on('error', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new OfflineSealerHttpError('NETWORK_ERROR', 503));
    });

    req.end(bodyBuf);
  });
}

/**
 * Creates a hardened `OfflineSnapshotSealer` backed by the Electron main-process
 * loopback `safeStorage` bridge. Uses `node:http` directly (never `globalThis.fetch`)
 * and keeps the transport token private inside the closure.
 */
export function createLoopbackOfflineSnapshotSealer(opts: {
  url: string;
  token: string;
  requestTimeoutMs?: number;
  clearTimeoutMs?: number;
}): OfflineSnapshotSealer {
  const parsedOrigin = parseLoopbackOrigin(opts.url);
  if (!parsedOrigin || !HEX_TOKEN_RE.test(String(opts.token || ''))) {
    throw new Error('Invalid loopback offline sealer bridge configuration.');
  }

  const host = parsedOrigin.host;
  const port = parsedOrigin.port;
  const token = opts.token;
  const requestTimeoutMs = Math.max(100, opts.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS);
  const clearTimeoutMs = Math.max(50, opts.clearTimeoutMs ?? DEFAULT_CLEAR_TIMEOUT_MS);

  return {
    async isAvailable(): Promise<boolean> {
      try {
        const res = await postLoopbackJson({
          host,
          port,
          pathname: '/v1/offline-sealer/status',
          token,
          body: {},
          timeoutMs: requestTimeoutMs,
        });
        return res.status === 200 && res.json.ok === true && res.json.available === true;
      } catch {
        return false;
      }
    },

    async seal(plaintextUtf8: string): Promise<Buffer> {
      const res = await postLoopbackJson({
        host,
        port,
        pathname: '/v1/offline-sealer/seal',
        token,
        body: { plaintext: plaintextUtf8 },
        timeoutMs: requestTimeoutMs,
      });
      if (
        res.status !== 200 ||
        res.json.ok !== true ||
        typeof res.json.ciphertextBase64 !== 'string'
      ) {
        const code = typeof res.json.code === 'string' ? res.json.code : 'SEAL_FAILED';
        throw new OfflineSealerHttpError(code, res.status);
      }
      return Buffer.from(res.json.ciphertextBase64, 'base64');
    },

    async unseal(ciphertext: Buffer): Promise<string> {
      const res = await postLoopbackJson({
        host,
        port,
        pathname: '/v1/offline-sealer/unseal',
        token,
        body: { ciphertextBase64: ciphertext.toString('base64') },
        timeoutMs: requestTimeoutMs,
      });
      if (res.status !== 200 || res.json.ok !== true || typeof res.json.plaintext !== 'string') {
        const code = typeof res.json.code === 'string' ? res.json.code : 'UNSEAL_FAILED';
        throw new OfflineSealerHttpError(code, res.status);
      }
      return res.json.plaintext;
    },

    async rotateOrClear(): Promise<void> {
      const res = await postLoopbackJson({
        host,
        port,
        pathname: '/v1/offline-sealer/rotate-or-clear',
        token,
        body: {},
        timeoutMs: clearTimeoutMs,
      });
      if (res.status !== 200 || res.json.ok !== true) {
        const code = typeof res.json.code === 'string' ? res.json.code : 'CLEAR_FAILED';
        throw new OfflineSealerHttpError(code, res.status);
      }
    },
  };
}

/**
 * Consumes the one-time `Symbol.for('wordnest.offlineSealerBootstrap')` closure installed by
 * `electron/standalone-bootstrap.cjs` and caches ONLY the resulting `OfflineSnapshotSealer`
 * instance (never the raw token) across Next.js server chunks.
 *
 * Returns `null` (fail-closed) when running on Web or when bootstrap payload is absent/invalid.
 */
export function getBootstrapOfflineSnapshotSealer(): OfflineSnapshotSealer | null {
  const existing = globalForSealer[CLIENT_SINGLETON_SYMBOL];
  if (existing && typeof existing === 'object') {
    return existing as OfflineSnapshotSealer;
  }

  const consumer = globalForSealer[BOOTSTRAP_SYMBOL];
  if (typeof consumer !== 'function') {
    return null;
  }

  let payload: BootstrapPayload | null = null;
  try {
    payload = (consumer as BootstrapConsumerFn)();
  } catch {
    payload = null;
  }

  if (!payload || typeof payload.url !== 'string' || typeof payload.token !== 'string') {
    return null;
  }

  try {
    const client = createLoopbackOfflineSnapshotSealer({
      url: payload.url,
      token: payload.token,
    });
    globalForSealer[CLIENT_SINGLETON_SYMBOL] = client;
    return client;
  } catch {
    return null;
  }
}

export function resetOfflineSealerClientForTests(): void {
  try {
    delete globalForSealer[CLIENT_SINGLETON_SYMBOL];
  } catch {
    globalForSealer[CLIENT_SINGLETON_SYMBOL] = undefined;
  }
}
