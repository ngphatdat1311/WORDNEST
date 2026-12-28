'use strict';

const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { isStrongSafeStorageAvailable } = require('./secret-store');

const MAX_BODY_BYTES = 16 * 1024; // 16 KiB strict cap (C1)
const MAX_PLAINTEXT_BYTES = 12 * 1024;
const ALLOWED_REMOTE_ADDRESSES = new Set(['127.0.0.1', '::ffff:127.0.0.1']);

const BASE_SECURITY_HEADERS = Object.freeze({
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
});

function sendJson(res, statusCode, payload, extraHeaders = null) {
  if (res.writableEnded || res.destroyed) return;
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...BASE_SECURITY_HEADERS,
    ...(extraHeaders || {}),
    'Content-Length': Buffer.byteLength(body, 'utf8'),
  });
  res.end(body);
}

function timingSafeCompareToken(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  if (!provided || !expected) return false;
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    // Perform a dummy constant-time comparison against expectedBuf to avoid early-return timing skew
    crypto.timingSafeEqual(expectedBuf, expectedBuf);
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function hasForbiddenBrowserHeaders(headers) {
  if (!headers || typeof headers !== 'object') return false;
  if (headers.origin !== undefined) return true;
  for (const key of Object.keys(headers)) {
    const lower = key.toLowerCase();
    if (lower === 'origin' || lower.startsWith('sec-fetch-')) {
      return true;
    }
  }
  return false;
}

function isAllowedHostHeader(hostHeader, port) {
  if (typeof hostHeader !== 'string' || !port) return false;
  const normalized = hostHeader.trim().toLowerCase();
  return normalized === `127.0.0.1:${port}` || normalized === `localhost:${port}`;
}

function isJsonContentType(contentTypeHeader) {
  if (typeof contentTypeHeader !== 'string') return false;
  const mime = contentTypeHeader.split(';')[0].trim().toLowerCase();
  return mime === 'application/json';
}

function readJsonBodyBounded(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const contentLengthRaw = req.headers['content-length'];
    if (contentLengthRaw !== undefined) {
      const declaredLen = Number(contentLengthRaw);
      if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        err.statusCode = 413;
        reject(err);
        return;
      }
    }

    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    const cleanup = () => {
      req.removeListener('data', onData);
      req.removeListener('end', onEnd);
      req.removeListener('error', onError);
      req.removeListener('aborted', onAborted);
    };

    const fail = (statusCode, code) => {
      if (settled) return;
      settled = true;
      cleanup();
      chunks.length = 0;
      const err = new Error(code);
      err.statusCode = statusCode;
      reject(err);
    };

    const onData = (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        fail(413, 'PAYLOAD_TOO_LARGE');
        return;
      }
      chunks.push(buf);
    };

    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const raw = Buffer.concat(chunks, totalBytes).toString('utf8');
      chunks.length = 0;
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const err = new Error('INVALID_JSON');
          err.statusCode = 400;
          reject(err);
          return;
        }
        resolve(parsed);
      } catch {
        const err = new Error('INVALID_JSON');
        err.statusCode = 400;
        reject(err);
      }
    };

    const onError = () => fail(400, 'READ_ERROR');
    const onAborted = () => fail(400, 'REQUEST_ABORTED');

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
    req.on('aborted', onAborted);
  });
}

function unlinkSnapshotBestEffort(filePath) {
  if (!filePath) return;
  try {
    fs.unlinkSync(filePath);
  } catch (err) {
    if (err && err.code !== 'ENOENT') {
      // Never log paths or secrets; ignore best-effort unlink error
    }
  }
}

/**
 * Hardened C1 loopback HTTP bridge exposing Electron `safeStorage` to the
 * `ELECTRON_RUN_AS_NODE=1` Next.js child process.
 *
 * Security invariants:
 * - Binds strictly to `127.0.0.1:0` (IPv4 loopback ephemeral port).
 * - Fresh 256-bit CSPRNG RAM token per child startup / respawn (`rotateToken()`).
 * - `POST /v1/offline-sealer/rotate-or-clear` clears the user snapshot file
 *   WITHOUT rotating the child transport token (dual-lifecycle separation).
 * - Rejects any `Origin` or `Sec-Fetch-*` header (403), zero CORS headers.
 * - Strict `Host` allowlist (`127.0.0.1:<port>` / `localhost:<port>`).
 * - `POST` + `application/json` only, 16 KiB strict body cap, `timingSafeEqual`.
 * - Strong OS `safeStorage` only (`isStrongSafeStorageAvailable`; Linux `basic_text` -> 503).
 * - Corrupt decrypt returns `422 UNSEAL_FAILED`.
 * - Zero logging of bridge token, ciphertext, or plaintext session data.
 */
function createOfflineSealerBridge({
  safeStorage = null,
  userDataDir = null,
  snapshotPath = null,
} = {}) {
  let server = null;
  let boundPort = null;
  let activeToken = null;
  let closed = false;

  const resolvedSnapshotPath =
    snapshotPath ||
    (userDataDir ? path.join(userDataDir, 'auth-data', 'offline-auth-snapshot.enc') : null);

  function canUseStrongSafeStorage() {
    return isStrongSafeStorageAvailable(safeStorage);
  }

  function handleRequest(req, res) {
    // 1. Strict IPv4 loopback remoteAddress check
    const remoteAddress = req.socket?.remoteAddress || '';
    if (!ALLOWED_REMOTE_ADDRESSES.has(remoteAddress)) {
      sendJson(res, 403, { ok: false, code: 'FORBIDDEN_REMOTE' });
      return;
    }

    // 2. Reject any browser-originated Origin or Sec-Fetch-* header (neutralizes XSS/CSRF)
    if (hasForbiddenBrowserHeaders(req.headers)) {
      sendJson(res, 403, { ok: false, code: 'FORBIDDEN_ORIGIN' });
      return;
    }

    // 3. Strict Host allowlist
    if (!isAllowedHostHeader(req.headers.host, boundPort)) {
      sendJson(res, 403, { ok: false, code: 'FORBIDDEN_HOST' });
      return;
    }

    // 4. POST only
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED' });
      return;
    }

    // 5. Content-Type: application/json only
    if (!isJsonContentType(req.headers['content-type'])) {
      sendJson(res, 415, { ok: false, code: 'UNSUPPORTED_MEDIA_TYPE' });
      return;
    }

    // 6. Constant-time Bearer token authentication
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const bearerPrefix = 'Bearer ';
    const providedToken = authHeader.startsWith(bearerPrefix)
      ? authHeader.slice(bearerPrefix.length).trim()
      : '';
    if (closed || !activeToken || !timingSafeCompareToken(providedToken, activeToken)) {
      sendJson(res, 401, { ok: false, code: 'UNAUTHORIZED' });
      return;
    }

    // 7. Route pathname validation before reading body
    let pathname = '';
    try {
      pathname = new URL(req.url || '/', `http://127.0.0.1:${boundPort}`).pathname;
    } catch {
      sendJson(res, 400, { ok: false, code: 'INVALID_URL' });
      return;
    }

    if (
      pathname !== '/v1/offline-sealer/status' &&
      pathname !== '/v1/offline-sealer/seal' &&
      pathname !== '/v1/offline-sealer/unseal' &&
      pathname !== '/v1/offline-sealer/rotate-or-clear'
    ) {
      sendJson(res, 404, { ok: false, code: 'NOT_FOUND' });
      return;
    }

    // 8. Bounded JSON body read (<= 16 KiB)
    readJsonBodyBounded(req, MAX_BODY_BYTES)
      .then((body) => {
        if (pathname === '/v1/offline-sealer/status') {
          sendJson(res, 200, { ok: true, available: canUseStrongSafeStorage() });
          return;
        }

        if (pathname === '/v1/offline-sealer/rotate-or-clear') {
          // Intentionally does NOT rotate `activeToken` (transport token lifecycle is per child spawn)
          unlinkSnapshotBestEffort(resolvedSnapshotPath);
          sendJson(res, 200, { ok: true, cleared: true });
          return;
        }

        if (!canUseStrongSafeStorage()) {
          sendJson(res, 503, { ok: false, code: 'SEALER_UNAVAILABLE' });
          return;
        }

        if (pathname === '/v1/offline-sealer/seal') {
          const plaintext = body.plaintext;
          if (
            typeof plaintext !== 'string' ||
            plaintext.length === 0 ||
            Buffer.byteLength(plaintext, 'utf8') > MAX_PLAINTEXT_BYTES
          ) {
            sendJson(res, 400, { ok: false, code: 'INVALID_PLAINTEXT' });
            return;
          }
          try {
            const encrypted = safeStorage.encryptString(plaintext);
            if (!Buffer.isBuffer(encrypted) || encrypted.length === 0) {
              sendJson(res, 503, { ok: false, code: 'SEALER_UNAVAILABLE' });
              return;
            }
            sendJson(res, 200, {
              ok: true,
              ciphertextBase64: encrypted.toString('base64'),
            });
          } catch {
            sendJson(res, 503, { ok: false, code: 'SEALER_UNAVAILABLE' });
          }
          return;
        }

        if (pathname === '/v1/offline-sealer/unseal') {
          const ciphertextBase64 = body.ciphertextBase64;
          if (typeof ciphertextBase64 !== 'string' || ciphertextBase64.trim().length === 0) {
            sendJson(res, 400, { ok: false, code: 'INVALID_CIPHERTEXT' });
            return;
          }
          const cleaned = ciphertextBase64.trim();
          if (!/^[A-Za-z0-9+/=]+$/.test(cleaned) || cleaned.length % 4 !== 0) {
            sendJson(res, 422, { ok: false, code: 'UNSEAL_FAILED' });
            return;
          }
          const cipherBuf = Buffer.from(cleaned, 'base64');
          if (cipherBuf.length === 0) {
            sendJson(res, 422, { ok: false, code: 'UNSEAL_FAILED' });
            return;
          }
          try {
            const plaintext = safeStorage.decryptString(cipherBuf);
            if (typeof plaintext !== 'string') {
              sendJson(res, 422, { ok: false, code: 'UNSEAL_FAILED' });
              return;
            }
            sendJson(res, 200, { ok: true, plaintext });
          } catch {
            sendJson(res, 422, { ok: false, code: 'UNSEAL_FAILED' });
          }
        }
      })
      .catch((err) => {
        const statusCode = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
        const code = err && typeof err.message === 'string' ? err.message : 'BAD_REQUEST';
        if (statusCode === 413) {
          req.pause();
          sendJson(res, 413, { ok: false, code: 'PAYLOAD_TOO_LARGE' }, { Connection: 'close' });
          res.once('finish', () => {
            try {
              req.socket?.destroy();
            } catch {
              // Ignore
            }
          });
          return;
        }
        sendJson(res, statusCode, { ok: false, code });
      });
  }

  function start() {
    if (server && boundPort && !closed) {
      return Promise.resolve({
        url: `http://127.0.0.1:${boundPort}`,
        port: boundPort,
      });
    }
    closed = false;
    if (!activeToken) {
      activeToken = crypto.randomBytes(32).toString('hex');
    }

    return new Promise((resolve, reject) => {
      const srv = http.createServer(handleRequest);
      srv.requestTimeout = 5000;
      srv.headersTimeout = 5000;
      srv.keepAliveTimeout = 2000;
      srv.maxHeadersCount = 40;

      srv.once('error', (err) => {
        reject(err);
      });

      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address();
        if (!addr || typeof addr !== 'object' || !addr.port) {
          srv.close();
          reject(new Error('Failed to bind offline sealer bridge on 127.0.0.1'));
          return;
        }
        server = srv;
        boundPort = addr.port;
        resolve({
          url: `http://127.0.0.1:${boundPort}`,
          port: boundPort,
        });
      });
    });
  }

  function rotateToken() {
    if (closed) {
      return null;
    }
    activeToken = crypto.randomBytes(32).toString('hex');
    return {
      v: 1,
      url: boundPort ? `http://127.0.0.1:${boundPort}` : null,
      token: activeToken,
    };
  }

  function getBootstrapPayload() {
    if (closed || !boundPort || !activeToken) return null;
    return {
      v: 1,
      url: `http://127.0.0.1:${boundPort}`,
      token: activeToken,
    };
  }

  function close() {
    closed = true;
    activeToken = null;
    const srv = server;
    server = null;
    boundPort = null;
    if (!srv) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      if (typeof srv.closeAllConnections === 'function') {
        srv.closeAllConnections();
      }
      srv.close(() => resolve());
    });
  }

  return {
    start,
    rotateToken,
    getBootstrapPayload,
    close,
    getUrl: () => (boundPort ? `http://127.0.0.1:${boundPort}` : null),
    getPort: () => boundPort,
  };
}

module.exports = {
  MAX_BODY_BYTES,
  createOfflineSealerBridge,
  timingSafeCompareToken,
};
