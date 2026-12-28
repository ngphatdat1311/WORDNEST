import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const { createOfflineSealerBridge, MAX_BODY_BYTES } = require(
  path.join(REPO_ROOT, 'electron', 'offline-sealer-bridge.js')
);
const {
  BOOTSTRAP_SYMBOL,
  readBootstrapSecretBounded,
} = require(path.join(REPO_ROOT, 'electron', 'standalone-bootstrap.cjs'));
const { createEmbeddedServerManager, resolveBootstrapScriptPath } = require(
  path.join(REPO_ROOT, 'electron', 'embedded-server.js')
);

function createMockStrongSafeStorage() {
  const key = crypto.randomBytes(32);
  return {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptString: (plain: string) => {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), enc]);
    },
    decryptString: (buf: Buffer) => {
      if (!Buffer.isBuffer(buf) || buf.length < 29) {
        throw new Error('Ciphertext too short');
      }
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
      decipher.setAuthTag(buf.subarray(12, 28));
      return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
    },
  };
}

function sendRawLoopbackRequest(opts: {
  port: number;
  method?: string;
  path?: string;
  headers?: Record<string, string>;
  body?: string | Buffer;
}): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: opts.port,
        method: opts.method ?? 'POST',
        path: opts.path ?? '/v1/offline-sealer/status',
        headers: opts.headers ?? {},
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    if (opts.body !== undefined) {
      req.write(opts.body);
    }
    req.end();
  });
}

describe('W2A-S1: Electron Offline Sealer Bridge (C1) & Async Stdin Bootstrap (F6/F7)', () => {
  it('enforces strict C1 HTTP hardening, timing-safe auth, 16KiB cap, zero CORS, and zero secret logs', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-sealer-c1-'));
    const snapPath = path.join(tmpDir, 'offline-auth-snapshot.enc');
    fs.writeFileSync(snapPath, 'dummy-sealed-blob');

    const capturedLogs: string[] = [];
    const origLog = console.log;
    const origWarn = console.warn;
    const origErr = console.error;
    console.log = (...args: unknown[]) => capturedLogs.push(args.map(String).join(' '));
    console.warn = (...args: unknown[]) => capturedLogs.push(args.map(String).join(' '));
    console.error = (...args: unknown[]) => capturedLogs.push(args.map(String).join(' '));

    const bridge = createOfflineSealerBridge({
      safeStorage: createMockStrongSafeStorage(),
      snapshotPath: snapPath,
    });

    try {
      const { url, port } = await bridge.start();
      assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
      const bootstrap = bridge.getBootstrapPayload();
      assert.ok(bootstrap && /^[a-f0-9]{64}$/.test(bootstrap.token));
      const token = bootstrap.token;

      const baseHeaders = {
        Host: `127.0.0.1:${port}`,
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };

      // Reject GET (405) + zero CORS headers
      const getRes = await sendRawLoopbackRequest({
        port,
        method: 'GET',
        headers: baseHeaders,
      });
      assert.equal(getRes.status, 405);
      assert.equal(getRes.headers['access-control-allow-origin'], undefined);

      // Reject Origin header (403)
      const originRes = await sendRawLoopbackRequest({
        port,
        headers: { ...baseHeaders, Origin: 'http://127.0.0.1:3210' },
        body: '{}',
      });
      assert.equal(originRes.status, 403);
      assert.equal(originRes.headers['access-control-allow-origin'], undefined);

      // Reject Sec-Fetch-Site / Sec-Fetch-Mode (403)
      const secFetchRes = await sendRawLoopbackRequest({
        port,
        headers: { ...baseHeaders, 'Sec-Fetch-Site': 'same-origin' },
        body: '{}',
      });
      assert.equal(secFetchRes.status, 403);

      // Reject Host outside allowlist (403)
      const badHostRes = await sendRawLoopbackRequest({
        port,
        headers: { ...baseHeaders, Host: `evil.local:${port}` },
        body: '{}',
      });
      assert.equal(badHostRes.status, 403);

      // Reject non-JSON Content-Type (415)
      const badCtRes = await sendRawLoopbackRequest({
        port,
        headers: { ...baseHeaders, 'Content-Type': 'text/plain' },
        body: '{}',
      });
      assert.equal(badCtRes.status, 415);

      // Reject missing/wrong Bearer token (401)
      const badAuthRes = await sendRawLoopbackRequest({
        port,
        headers: { ...baseHeaders, Authorization: `Bearer ${'0'.repeat(64)}` },
        body: '{}',
      });
      assert.equal(badAuthRes.status, 401);

      // Reject oversized body > 16 KiB (413)
      const hugeBody = JSON.stringify({ plaintext: 'A'.repeat(MAX_BODY_BYTES + 256) });
      const bigRes = await sendRawLoopbackRequest({
        port,
        path: '/v1/offline-sealer/seal',
        headers: baseHeaders,
        body: hugeBody,
      });
      assert.equal(bigRes.status, 413);

      // Valid seal & unseal roundtrip
      const secretPlaintext = JSON.stringify({ user: 'secret_user_payload_12345' });
      const sealRes = await sendRawLoopbackRequest({
        port,
        path: '/v1/offline-sealer/seal',
        headers: baseHeaders,
        body: JSON.stringify({ plaintext: secretPlaintext }),
      });
      assert.equal(sealRes.status, 200);
      const sealJson = JSON.parse(sealRes.body) as { ok: boolean; ciphertextBase64: string };
      assert.equal(sealJson.ok, true);
      assert.ok(sealJson.ciphertextBase64.length > 20);

      const unsealRes = await sendRawLoopbackRequest({
        port,
        path: '/v1/offline-sealer/unseal',
        headers: baseHeaders,
        body: JSON.stringify({ ciphertextBase64: sealJson.ciphertextBase64 }),
      });
      assert.equal(unsealRes.status, 200);
      assert.equal(JSON.parse(unsealRes.body).plaintext, secretPlaintext);

      // Corrupt ciphertext -> 422 UNSEAL_FAILED
      const corruptBuf = Buffer.from(sealJson.ciphertextBase64, 'base64');
      corruptBuf[corruptBuf.length - 1] ^= 0xff;
      const corruptRes = await sendRawLoopbackRequest({
        port,
        path: '/v1/offline-sealer/unseal',
        headers: baseHeaders,
        body: JSON.stringify({ ciphertextBase64: corruptBuf.toString('base64') }),
      });
      assert.equal(corruptRes.status, 422);
      assert.equal(JSON.parse(corruptRes.body).code, 'UNSEAL_FAILED');

      // rotate-or-clear unlinks snapshot WITHOUT rotating transport token
      assert.equal(fs.existsSync(snapPath), true);
      const clearRes = await sendRawLoopbackRequest({
        port,
        path: '/v1/offline-sealer/rotate-or-clear',
        headers: baseHeaders,
        body: '{}',
      });
      assert.equal(clearRes.status, 200);
      assert.equal(fs.existsSync(snapPath), false);

      // Same transport token MUST STILL WORK after logout clear
      const statusAfterClear = await sendRawLoopbackRequest({
        port,
        path: '/v1/offline-sealer/status',
        headers: baseHeaders,
        body: '{}',
      });
      assert.equal(statusAfterClear.status, 200);

      // Child respawn token rotation immediately revokes old token (401) and accepts new token (200)
      const rotated = bridge.rotateToken();
      assert.ok(rotated && rotated.token !== token);
      const oldTokenRes = await sendRawLoopbackRequest({
        port,
        path: '/v1/offline-sealer/status',
        headers: baseHeaders,
        body: '{}',
      });
      assert.equal(oldTokenRes.status, 401);

      const newTokenRes = await sendRawLoopbackRequest({
        port,
        path: '/v1/offline-sealer/status',
        headers: { ...baseHeaders, Authorization: `Bearer ${rotated.token}` },
        body: '{}',
      });
      assert.equal(newTokenRes.status, 200);

      // Zero secret logs assertion
      const joinedLogs = capturedLogs.join('\n');
      assert.equal(joinedLogs.includes(token), false, 'Bridge token must never be logged');
      assert.equal(joinedLogs.includes(rotated.token), false, 'Rotated token must never be logged');
      assert.equal(
        joinedLogs.includes('secret_user_payload_12345'),
        false,
        'Plaintext session must never be logged'
      );
      assert.equal(
        joinedLogs.includes(sealJson.ciphertextBase64),
        false,
        'Ciphertext blob must never be logged'
      );
    } finally {
      console.log = origLog;
      console.warn = origWarn;
      console.error = origErr;
      await bridge.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects weak Linux basic_text safeStorage backend fail-closed with 503 SEALER_UNAVAILABLE', async () => {
    const bridge = createOfflineSealerBridge({
      safeStorage: {
        isEncryptionAvailable: () => true,
        getSelectedStorageBackend: () => 'basic_text',
        encryptString: () => Buffer.from('weak'),
        decryptString: () => 'weak',
      },
    });
    try {
      const { port } = await bridge.start();
      const { token } = bridge.getBootstrapPayload();
      const headers = {
        Host: `127.0.0.1:${port}`,
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };
      const statusRes = await sendRawLoopbackRequest({
        port,
        path: '/v1/offline-sealer/status',
        headers,
        body: '{}',
      });
      assert.equal(statusRes.status, 200);
      if (process.platform === 'linux') {
        assert.equal(JSON.parse(statusRes.body).available, false);
        const sealRes = await sendRawLoopbackRequest({
          port,
          path: '/v1/offline-sealer/seal',
          headers,
          body: JSON.stringify({ plaintext: 'hello' }),
        });
        assert.equal(sealRes.status, 503);
        assert.equal(JSON.parse(sealRes.body).code, 'SEALER_UNAVAILABLE');
      }
    } finally {
      await bridge.close();
    }
  });

  it('async standalone-bootstrap.cjs handles valid one-time consume, 0-byte EOF, malformed, oversized, and stalled timeout without blocking', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-boot-f7-'));
    const probeServerPath = path.join(tmpDir, 'probe-server.cjs');
    const resultFilePath = path.join(tmpDir, 'result.json');
    fs.writeFileSync(
      probeServerPath,
      `
const fs = require('fs');
const sym = Symbol.for('wordnest.offlineSealerBootstrap');
const consumer = globalThis[sym];
const first = typeof consumer === 'function' ? consumer() : null;
const afterFirstType = typeof globalThis[sym];
const second = typeof consumer === 'function' ? consumer() : null;
fs.writeFileSync(process.env.PROBE_OUT, JSON.stringify({
  hadConsumer: typeof consumer === 'function',
  first,
  afterFirstType,
  second,
  stdinDestroyed: process.stdin.destroyed,
  envHasToken: Object.prototype.hasOwnProperty.call(process.env, 'WORDNEST_OFFLINE_SEALER_TOKEN'),
  envHasUrl: Object.prototype.hasOwnProperty.call(process.env, 'WORDNEST_OFFLINE_SEALER_URL'),
}));
`
    );

    const bootstrapPath = path.join(REPO_ROOT, 'electron', 'standalone-bootstrap.cjs');
    const validToken = crypto.randomBytes(32).toString('hex');

    const runChild = (writeAction: (child: ReturnType<typeof spawn>) => void) =>
      new Promise<{ code: number | null; stderr: string; result: Record<string, unknown> }>((resolve, reject) => {
        if (fs.existsSync(resultFilePath)) fs.unlinkSync(resultFilePath);
        const child = spawn(process.execPath, [bootstrapPath, probeServerPath], {
          stdio: ['pipe', 'ignore', 'pipe'],
          env: {
            ...process.env,
            PROBE_OUT: resultFilePath,
            WORDNEST_OFFLINE_SEALER_TOKEN: 'must_be_stripped',
            WORDNEST_OFFLINE_SEALER_URL: 'http://127.0.0.1:9999',
          },
        });
        let stderr = '';
        child.stderr?.on('data', (d) => {
          stderr += d.toString();
        });
        child.stdin?.on('error', () => {});
        writeAction(child);
        child.on('error', reject);
        child.on('exit', (code) => {
          const result = fs.existsSync(resultFilePath)
            ? JSON.parse(fs.readFileSync(resultFilePath, 'utf8'))
            : {};
          resolve({ code, stderr, result });
        });
      });

    try {
      // 1. Valid newline-terminated payload -> one-time consume, symbol deleted, stdin closed, zero env secret
      const valid = await runChild((child) => {
        child.stdin?.write(
          `${JSON.stringify({ v: 1, url: 'http://127.0.0.1:45123', token: validToken })}\n`
        );
        child.stdin?.end();
      });
      assert.equal(valid.code, 0);
      assert.equal(valid.result.hadConsumer, true);
      assert.deepEqual(valid.result.first, { url: 'http://127.0.0.1:45123', token: validToken });
      assert.equal(valid.result.afterFirstType, 'undefined');
      assert.equal(valid.result.second, null);
      assert.equal(valid.result.stdinDestroyed, true);
      assert.equal(valid.result.envHasToken, false);
      assert.equal(valid.result.envHasUrl, false);

      // 2. 0-byte EOF -> fail-closed, still boots serverEntry
      const empty = await runChild((child) => {
        child.stdin?.end();
      });
      assert.equal(empty.code, 0);
      assert.equal(empty.result.hadConsumer, false);
      assert.equal(empty.result.stdinDestroyed, true);

      // 3. Malformed payload -> sanitized code only (zero secret bytes logged), fail-closed
      const malformed = await runChild((child) => {
        child.stdin?.write('{"v":1,"url":"https://evil.com","token":"secret_leak_check"}\n');
        child.stdin?.end();
      });
      assert.equal(malformed.code, 0);
      assert.equal(malformed.result.hadConsumer, false);
      assert.match(malformed.stderr, /BOOTSTRAP_MALFORMED/);
      assert.equal(malformed.stderr.includes('secret_leak_check'), false);

      // 4. Oversized payload (> 4 KiB) -> sanitized BOOTSTRAP_OVERSIZED, fail-closed
      const oversized = await runChild((child) => {
        child.stdin?.write('X'.repeat(8192));
        child.stdin?.end();
      });
      assert.equal(oversized.code, 0);
      assert.equal(oversized.result.hadConsumer, false);
      assert.match(oversized.stderr, /BOOTSTRAP_OVERSIZED/);

      // 5. Stalled parent (never writes or closes stdin) -> real 2s async timer fires and boots serverEntry
      const t0 = Date.now();
      const stalled = await runChild(() => {
        // Intentionally leave child.stdin open without writing
      });
      const elapsed = Date.now() - t0;
      assert.equal(stalled.code, 0);
      assert.equal(stalled.result.hadConsumer, false);
      assert.equal(stalled.result.stdinDestroyed, true);
      assert.match(stalled.stderr, /BOOTSTRAP_TIMEOUT/);
      assert.ok(elapsed >= 1800 && elapsed < 5000, `Expected ~2s async timeout, got ${elapsed}ms`);

      // 6. Direct stream unit check: partial stalled chunk times out cleanly without blocking
      const stalledStream = new PassThrough();
      stalledStream.write('{"v":1,"url":"http://127.0.0.1:1234"'); // partial, no newline/EOF
      const partialRes = await readBootstrapSecretBounded({
        stream: stalledStream,
        maxBytes: 4096,
        timeoutMs: 120,
      });
      assert.equal(partialRes.payload, null);
      assert.equal(partialRes.reason, 'BOOTSTRAP_TIMEOUT');
      assert.equal(stalledStream.destroyed, true);
      assert.equal((globalThis as Record<symbol, unknown>)[BOOTSTRAP_SYMBOL as symbol], undefined);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('embedded-server.js spawns standalone-bootstrap.cjs via stdin pipe, never leaks token in env, and rotates token on start', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-emb-s1-'));
    const standaloneDir = path.join(tmpDir, '.next', 'standalone');
    fs.mkdirSync(standaloneDir, { recursive: true });
    const fakeServerPath = path.join(standaloneDir, 'server.js');
    fs.writeFileSync(
      fakeServerPath,
      `
const http = require('http');
const srv = http.createServer((_req, res) => { res.writeHead(200); res.end('ok'); });
srv.listen(Number(process.env.PORT), '127.0.0.1');
`
    );

    const observedSpawns: Array<{ args: string[]; env: Record<string, string | undefined>; stdio: unknown }> = [];
    let rotateCalls = 0;

    const mgr = createEmbeddedServerManager({
      app: {
        isPackaged: false,
        getPath: () => tmpDir,
      },
      projectRootDir: tmpDir,
      prepareOfflineSealerBootstrap: async () => {
        rotateCalls += 1;
        return {
          v: 1,
          url: 'http://127.0.0.1:41234',
          token: crypto.randomBytes(32).toString('hex'),
        };
      },
      spawnImpl: (cmd: string, args: string[], opts: { env: Record<string, string | undefined>; stdio: unknown }) => {
        observedSpawns.push({ args, env: opts.env, stdio: opts.stdio });
        return spawn(process.execPath, args, opts as never);
      },
    });

    try {
      const url = await mgr.start();
      assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
      assert.equal(rotateCalls, 1);
      assert.equal(observedSpawns.length, 1);
      assert.ok(observedSpawns[0].args[0].endsWith('standalone-bootstrap.cjs'));
      assert.equal(observedSpawns[0].args[1], fakeServerPath);
      assert.deepEqual(observedSpawns[0].stdio, ['pipe', 'ignore', 'pipe']);
      assert.equal(observedSpawns[0].env.WORDNEST_OFFLINE_SEALER_TOKEN, undefined);
      assert.equal(observedSpawns[0].env.WORDNEST_OFFLINE_SEALER_URL, undefined);
    } finally {
      await mgr.stop();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('packaged embedded-server.js resolves standalone-bootstrap.cjs in resources/ outside app.asar and boots under ELECTRON_RUN_AS_NODE=1', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-emb-pkg-'));
    const userDataDir = path.join(tmpRoot, 'userData');
    const resourcesDir = path.join(tmpRoot, 'resources');
    const standaloneDir = path.join(resourcesDir, 'standalone');
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.mkdirSync(standaloneDir, { recursive: true });

    // Mirror what scripts/after-pack.cjs copies into resources/
    const packagedBootstrapPath = path.join(resourcesDir, 'standalone-bootstrap.cjs');
    fs.copyFileSync(path.join(REPO_ROOT, 'electron', 'standalone-bootstrap.cjs'), packagedBootstrapPath);

    const expectedToken = crypto.randomBytes(32).toString('hex');
    const fakeServerPath = path.join(standaloneDir, 'server.js');
    fs.writeFileSync(
      fakeServerPath,
      `
const http = require('http');
const consume = globalThis[Symbol.for('wordnest.offlineSealerBootstrap')];
const payload = typeof consume === 'function' ? consume() : null;
const srv = http.createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    hasPayload: Boolean(payload && payload.token === ${JSON.stringify(expectedToken)}),
    runAsNode: process.env.ELECTRON_RUN_AS_NODE,
    dataDir: process.env.WORDNEST_DATA_DIR,
    userDataDir: process.env.WORDNEST_USER_DATA_DIR,
  }));
});
srv.listen(Number(process.env.PORT), '127.0.0.1');
`
    );

    const resolvedPackaged = resolveBootstrapScriptPath({
      isPackaged: true,
      resourcesPath: resourcesDir,
      electronDir: path.join(resourcesDir, 'app.asar', 'electron'),
    });
    assert.equal(resolvedPackaged, packagedBootstrapPath);
    assert.equal(resolvedPackaged.includes('app.asar'), false);

    const observedSpawns: Array<{ args: string[]; env: Record<string, string | undefined> }> = [];
    const mgr = createEmbeddedServerManager({
      app: {
        isPackaged: true,
        getPath: () => userDataDir,
      },
      resourcesPath: resourcesDir,
      prepareOfflineSealerBootstrap: async () => ({
        v: 1,
        url: 'http://127.0.0.1:41235',
        token: expectedToken,
      }),
      spawnImpl: (_cmd: string, args: string[], opts: { env: Record<string, string | undefined> }) => {
        observedSpawns.push({ args, env: opts.env });
        return spawn(process.execPath, args, opts as never);
      },
    });

    try {
      const url = await mgr.start();
      assert.equal(observedSpawns.length, 1);
      assert.equal(observedSpawns[0].args[0], packagedBootstrapPath);
      assert.equal(observedSpawns[0].args[0].includes('app.asar'), false);
      assert.equal(observedSpawns[0].args[1], fakeServerPath);
      assert.equal(observedSpawns[0].env.ELECTRON_RUN_AS_NODE, '1');
      assert.equal(observedSpawns[0].env.WORDNEST_DATA_DIR, path.join(userDataDir, 'auth-data'));
      assert.equal(observedSpawns[0].env.WORDNEST_USER_DATA_DIR, userDataDir);

      const res = await fetch(url);
      assert.equal(res.status, 200);
      const body = (await res.json()) as {
        hasPayload: boolean;
        runAsNode: string;
        dataDir: string;
        userDataDir: string;
      };
      assert.equal(body.hasPayload, true);
      assert.equal(body.runAsNode, '1');
      assert.equal(body.dataDir, path.join(userDataDir, 'auth-data'));
      assert.equal(body.userDataDir, userDataDir);

      // Verify after-pack.cjs references copying standalone-bootstrap.cjs into resourcesDir
      const afterPackSrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'after-pack.cjs'), 'utf8');
      assert.match(afterPackSrc, /standalone-bootstrap\.cjs/);
    } finally {
      await mgr.stop();
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
