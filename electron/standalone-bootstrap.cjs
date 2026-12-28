'use strict';
/* eslint-disable @typescript-eslint/no-require-imports */

const path = require('path');

const BOOTSTRAP_SYMBOL = Symbol.for('wordnest.offlineSealerBootstrap');
const DEFAULT_MAX_BYTES = 4096;
const DEFAULT_TIMEOUT_MS = 2000;
const LOOPBACK_URL_RE = /^http:\/\/127\.0\.0\.1:(\d{1,5})$/;
const HEX_TOKEN_RE = /^[a-f0-9]{64,128}$/i;

function validateBootstrapPayload(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }
  if (parsed.v !== 1) {
    return null;
  }
  if (typeof parsed.url !== 'string' || typeof parsed.token !== 'string') {
    return null;
  }
  const urlMatch = LOOPBACK_URL_RE.exec(parsed.url);
  if (!urlMatch) {
    return null;
  }
  const port = Number(urlMatch[1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  if (!HEX_TOKEN_RE.test(parsed.token)) {
    return null;
  }
  return {
    url: parsed.url,
    token: parsed.token,
  };
}

function installOneTimeBootstrapClosure(validatedPayload, targetGlobal = globalThis) {
  if (!validatedPayload) {
    try {
      delete targetGlobal[BOOTSTRAP_SYMBOL];
    } catch {
      targetGlobal[BOOTSTRAP_SYMBOL] = undefined;
    }
    return false;
  }
  let stored = {
    url: validatedPayload.url,
    token: validatedPayload.token,
  };
  targetGlobal[BOOTSTRAP_SYMBOL] = function consumeOfflineSealerBootstrap() {
    const out = stored;
    stored = null;
    try {
      delete targetGlobal[BOOTSTRAP_SYMBOL];
    } catch {
      targetGlobal[BOOTSTRAP_SYMBOL] = undefined;
    }
    return out;
  };
  return true;
}

/**
 * Non-blocking, event-driven bounded read of a single JSON bootstrap frame
 * from an inherited pipe (process.stdin / stdio[0]).
 *
 * Guarantees (F6 / F7):
 * - Event loop is NEVER blocked, so `timeoutMs` (default 2,000 ms) genuinely fires.
 * - `maxBytes` (default 4,096 B) is checked on every chunk BEFORE concatenation.
 * - Immediately stops reading and destroys/closes the stream on `\n`, EOF, timeout,
 *   oversize, malformed payload, or stream error.
 * - Logs ONLY sanitized error codes (never logs payload bytes, URLs, or tokens).
 */
function readBootstrapSecretBounded({
  stream = process.stdin,
  maxBytes = DEFAULT_MAX_BYTES,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  onSanitizedCode = null,
} = {}) {
  const reportCode = (code) => {
    if (typeof onSanitizedCode === 'function') {
      onSanitizedCode(code);
    }
  };

  if (!stream || stream.destroyed) {
    return Promise.resolve({ payload: null, reason: 'NO_STREAM' });
  }

  return new Promise((resolve) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    let timer = null;

    const closeStream = () => {
      try {
        if (typeof stream.pause === 'function') {
          stream.pause();
        }
      } catch {
        // Ignore
      }
      try {
        if (typeof stream.destroy === 'function' && !stream.destroyed) {
          stream.destroy();
        }
      } catch {
        // Ignore
      }
    };

    const cleanup = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      stream.removeListener('data', onData);
      stream.removeListener('end', onEnd);
      stream.removeListener('error', onError);
      stream.removeListener('close', onClose);
    };

    const finish = (payload, reason) => {
      if (settled) return;
      settled = true;
      cleanup();
      chunks.length = 0;
      closeStream();
      if (!payload && reason && reason !== 'EMPTY_EOF') {
        reportCode(reason);
      }
      resolve({ payload, reason });
    };

    const parseAndFinish = (rawBuf) => {
      const trimmed = rawBuf.toString('utf8').trim();
      if (!trimmed) {
        finish(null, 'EMPTY_EOF');
        return;
      }
      try {
        const parsed = JSON.parse(trimmed);
        const validated = validateBootstrapPayload(parsed);
        if (!validated) {
          finish(null, 'BOOTSTRAP_MALFORMED');
          return;
        }
        finish(validated, 'OK');
      } catch {
        finish(null, 'BOOTSTRAP_MALFORMED');
      }
    };

    const onData = (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      if (totalBytes + buf.length > maxBytes) {
        finish(null, 'BOOTSTRAP_OVERSIZED');
        return;
      }
      const nlIdx = buf.indexOf(0x0a); // '\n'
      if (nlIdx >= 0) {
        const prefix = buf.subarray(0, nlIdx);
        chunks.push(prefix);
        totalBytes += prefix.length;
        const combined = Buffer.concat(chunks, totalBytes);
        parseAndFinish(combined);
        return;
      }
      chunks.push(buf);
      totalBytes += buf.length;
    };

    const onEnd = () => {
      if (settled) return;
      if (totalBytes === 0) {
        finish(null, 'EMPTY_EOF');
        return;
      }
      const combined = Buffer.concat(chunks, totalBytes);
      parseAndFinish(combined);
    };

    const onError = () => {
      finish(null, 'BOOTSTRAP_STREAM_ERROR');
    };

    const onClose = () => {
      if (!settled) {
        if (totalBytes === 0) {
          finish(null, 'EMPTY_EOF');
        } else {
          const combined = Buffer.concat(chunks, totalBytes);
          parseAndFinish(combined);
        }
      }
    };

    timer = setTimeout(() => {
      finish(null, 'BOOTSTRAP_TIMEOUT');
    }, timeoutMs);

    stream.on('data', onData);
    stream.on('end', onEnd);
    stream.on('error', onError);
    stream.on('close', onClose);
    if (typeof stream.resume === 'function') {
      stream.resume();
    }
  });
}

async function bootstrapStandaloneServer(serverEntry, opts = {}) {
  // Never permit sealer token/URL in process.env inside packaged/production child
  delete process.env.WORDNEST_OFFLINE_SEALER_TOKEN;
  delete process.env.WORDNEST_OFFLINE_SEALER_URL;

  const { payload } = await readBootstrapSecretBounded({
    stream: opts.stream || process.stdin,
    maxBytes: typeof opts.maxBytes === 'number' ? opts.maxBytes : DEFAULT_MAX_BYTES,
    timeoutMs: typeof opts.timeoutMs === 'number' ? opts.timeoutMs : DEFAULT_TIMEOUT_MS,
    onSanitizedCode: (code) => {
      // Sanitized code only — zero payload/secret bytes logged
      console.warn(`[WordNest Bootstrap] ${code}`);
    },
  });

  installOneTimeBootstrapClosure(payload, opts.targetGlobal || globalThis);

  if (typeof opts.loadServer === 'function') {
    return opts.loadServer(serverEntry);
  }
  const resolvedEntry = path.resolve(serverEntry);
  return require(resolvedEntry);
}

if (require.main === module) {
  const serverEntry = process.argv[2];
  if (!serverEntry) {
    console.error('[WordNest Bootstrap] MISSING_SERVER_ENTRY');
    process.exit(1);
  }
  bootstrapStandaloneServer(serverEntry).catch((err) => {
    console.error(
      '[WordNest Bootstrap] SERVER_START_FAILED:',
      err instanceof Error ? err.message : String(err)
    );
    process.exit(1);
  });
}

module.exports = {
  BOOTSTRAP_SYMBOL,
  DEFAULT_MAX_BYTES,
  DEFAULT_TIMEOUT_MS,
  bootstrapStandaloneServer,
  installOneTimeBootstrapClosure,
  readBootstrapSecretBounded,
  validateBootstrapPayload,
};
