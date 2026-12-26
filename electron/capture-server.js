'use strict';

const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

const EXTENSION_CAPTURE_PORT = 51789;
const MAX_PENDING_EXTENSION_WORDS = 200;
const CAPTURE_RATE_LIMIT_MAX = 60;
const CAPTURE_RATE_WINDOW_MS = 60_000;
const EXTENSION_ORIGIN_RE = /^(?:chrome|moz)-extension:\/\/[a-z0-9_-]{8,64}$/i;

function isSafeExternalUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''));
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function timingSafeTokenEqual(provided, expected) {
  const a = String(provided || '').trim();
  const b = String(expected || '').trim();
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function loadOrCreatePairingToken(userDataDir) {
  if (!userDataDir) {
    return crypto.randomBytes(32).toString('hex');
  }
  const tokenPath = path.join(userDataDir, 'extension-capture-token.txt');
  try {
    if (fs.existsSync(tokenPath)) {
      const existing = fs.readFileSync(tokenPath, 'utf8').trim();
      if (/^[a-f0-9]{32,128}$/i.test(existing)) {
        return existing;
      }
    }
  } catch {
    // Regenerate token cleanly if unreadable
  }
  const fresh = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(userDataDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(tokenPath, fresh, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Non-fatal if filesystem is read-only; keep in-memory token for this session
  }
  return fresh;
}

function createExtensionCaptureServer({
  port = EXTENSION_CAPTURE_PORT,
  userDataDir = '',
  pairingToken = '',
  getAllowedAppOrigin = () => null,
  getMainWindow = () => null,
  onCaptureItem = null,
} = {}) {
  const effectiveToken =
    typeof pairingToken === 'string' && pairingToken.trim().length >= 16
      ? pairingToken.trim()
      : loadOrCreatePairingToken(userDataDir);

  let server = null;
  let boundPort = port;
  let rendererExtensionReady = false;
  const pendingExtensionWords = [];
  const captureTimestamps = [];

  function isAllowedCaptureOrigin(origin) {
    if (!origin) return true; // Non-browser / extension background fetch without Origin header
    if (EXTENSION_ORIGIN_RE.test(origin)) {
      return true;
    }
    const appOrigin = getAllowedAppOrigin();
    return Boolean(appOrigin && origin === appOrigin);
  }

  function start() {
    if (server) {
      return Promise.resolve({ port: boundPort, pairingToken: effectiveToken });
    }

    return new Promise((resolve) => {
      const srv = http.createServer((req, res) => {
        const expectedPort = boundPort || port;
        // Reject DNS rebinding via strict Host header check
        const host = String(req.headers.host || '').toLowerCase();
        if (host !== `127.0.0.1:${expectedPort}` && host !== `localhost:${expectedPort}`) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Forbidden host' }));
          return;
        }

        const origin = String(req.headers.origin || '').trim();
        if (!isAllowedCaptureOrigin(origin)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Forbidden origin' }));
          return;
        }

        if (origin) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Vary', 'Origin');
        }
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-WordNest-Capture-Token');
        res.setHeader('X-Content-Type-Options', 'nosniff');

        if (req.method === 'OPTIONS') {
          res.writeHead(204);
          res.end();
          return;
        }

        if (req.method !== 'POST' || req.url !== '/capture') {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Not found' }));
          return;
        }

        // Fail-closed pairing token authentication (T8-08 / T8-13)
        const providedToken = String(req.headers['x-wordnest-capture-token'] || '');
        if (!timingSafeTokenEqual(providedToken, effectiveToken)) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Unauthorized: invalid capture token' }));
          return;
        }

        const now = Date.now();
        while (captureTimestamps.length > 0 && now - captureTimestamps[0] >= CAPTURE_RATE_WINDOW_MS) {
          captureTimestamps.shift();
        }
        if (captureTimestamps.length >= CAPTURE_RATE_LIMIT_MAX) {
          res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '60' });
          res.end(JSON.stringify({ ok: false, error: 'Too many requests' }));
          return;
        }
        captureTimestamps.push(now);

        const ct = String(req.headers['content-type'] || '').toLowerCase();
        if (!ct.includes('application/json')) {
          res.writeHead(415, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false }));
          return;
        }

        const chunks = [];
        let byteLen = 0;
        let tooLarge = false;
        req.on('data', (chunk) => {
          if (tooLarge) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          byteLen += buf.length;
          if (byteLen > 4096) {
            tooLarge = true;
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false }));
            req.destroy();
            return;
          }
          chunks.push(buf);
        });
        req.on('end', () => {
          if (tooLarge) return;
          try {
            const body = Buffer.concat(chunks).toString('utf8');
            const parsed = JSON.parse(body || '{}');
            const word = String(parsed.word || '').trim().replace(/\s+/g, ' ').slice(0, 60);
            const rawPageUrl = String(parsed.pageUrl || '').slice(0, 300);
            const pageUrl = isSafeExternalUrl(rawPageUrl) ? rawPageUrl : '';
            if (!word) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false }));
              return;
            }
            const item = { word, pageUrl, ts: Date.now() };
            if (typeof onCaptureItem === 'function') {
              onCaptureItem(item);
            }
            const win = getMainWindow();
            const canDeliverLive =
              rendererExtensionReady &&
              win &&
              !win.isDestroyed() &&
              !win.webContents.isLoading();
            if (canDeliverLive) {
              win.webContents.send('wordnest:extension-capture', item);
            } else if (!pendingExtensionWords.some((w) => w.word.toLowerCase() === word.toLowerCase())) {
              if (pendingExtensionWords.length >= MAX_PENDING_EXTENSION_WORDS) {
                pendingExtensionWords.shift();
              }
              pendingExtensionWords.push(item);
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false }));
          }
        });
      });

      srv.headersTimeout = 5000;
      srv.requestTimeout = 5000;

      srv.on('error', (err) => {
        console.warn('[WordNest Extension Capture]', err.message);
        if (server === srv) {
          server = null;
        }
        resolve({ port: null, pairingToken: effectiveToken, error: err.message });
      });

      srv.listen(port, '127.0.0.1', () => {
        server = srv;
        const addr = srv.address();
        boundPort = addr && typeof addr === 'object' ? addr.port : port;
        resolve({ port: boundPort, pairingToken: effectiveToken });
      });
    });
  }

  function stop() {
    const srv = server;
    server = null;
    if (!srv) return Promise.resolve();
    return new Promise((resolve) => {
      try {
        srv.close(() => resolve());
        if (typeof srv.closeAllConnections === 'function') {
          srv.closeAllConnections();
        }
      } catch {
        resolve();
      }
    });
  }

  function setRendererReady(ready) {
    rendererExtensionReady = Boolean(ready);
  }

  function drainPending() {
    rendererExtensionReady = true;
    return pendingExtensionWords.splice(0, pendingExtensionWords.length);
  }

  function getPairingToken() {
    return effectiveToken;
  }

  function getPort() {
    return boundPort;
  }

  return {
    start,
    stop,
    setRendererReady,
    drainPending,
    getPairingToken,
    getPort,
  };
}

module.exports = {
  EXTENSION_CAPTURE_PORT,
  createExtensionCaptureServer,
  isSafeExternalUrl,
};
