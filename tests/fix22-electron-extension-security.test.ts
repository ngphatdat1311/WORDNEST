import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      const nextServerEntry = path.join(ROOT, 'node_modules/next/server.js');
      return nextResolve(pathToFileURL(nextServerEntry).href, context);
    }
    if (specifier.startsWith('@/')) {
      const candidateBase = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!fs.existsSync(candidateBase)) {
        for (const ext of ['.ts', '.tsx']) {
          const full = candidateBase + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { createStorageAndVaultIpc, MAX_STORAGE_SET_BYTES } = require('../electron/ipc-storage.js');
const { setupPdfExamsIpc, MAX_EXAM_JSON_BYTES } = require('../electron/ipc-exams.js');
const { deriveUserPartitionHash } = require('../electron/durable-storage.js');
const { createExtensionCaptureServer } = require('../electron/capture-server.js');
const {
  allocateEphemeralPort,
  createAiTutorBridge,
  terminateChildProcess,
} = require('../electron/ai-tutor-bridge.js');
const { createBackupVaultManager, unlockDirAndFiles } = require('../electron/backup-vault.js');
const selfUpdater = require('../electron/self-updater.js');
const { createMainWindow } = require('../electron/window.js');

const { resolveConfiguredAntigravityBridge, tryAntigravityLocalBridge } = await import(
  '../src/lib/exam-tutor/tutor-stream.server.ts'
);

interface MockIpcMain {
  handlers: Map<string, (...args: unknown[]) => unknown>;
  listeners: Map<string, (...args: unknown[]) => unknown>;
  handle: (channel: string, fn: (...args: unknown[]) => unknown) => void;
  on: (channel: string, fn: (...args: unknown[]) => unknown) => void;
}

function createMockIpcMain(): MockIpcMain {
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  const listeners = new Map<string, (...args: unknown[]) => unknown>();
  return {
    handlers,
    listeners,
    handle(channel, fn) {
      handlers.set(channel, fn);
    },
    on(channel, fn) {
      listeners.set(channel, fn);
    },
  };
}

function httpRequest(
  port: number,
  options: {
    method: string;
    path: string;
    headers?: Record<string, string>;
    body?: string;
  }
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        method: options.method,
        path: options.path,
        headers: options.headers || {},
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

describe('Fix 22 — Electron Modularity, Bridge Fail-Closed, Extension Hardening & Self-Updater Security', () => {
  it('T1-03: electron/main.js is cleanly modularized (<= 500 lines) and packaged via build.files', () => {
    const mainSource = fs.readFileSync(path.join(ROOT, 'electron', 'main.js'), 'utf8');
    const lineCount = mainSource.split('\n').length;
    assert.ok(lineCount <= 500, `Expected electron/main.js <= 500 lines, got ${lineCount}`);

    for (const file of [
      'ipc-storage.js',
      'ipc-exams.js',
      'capture-server.js',
      'embedded-server.js',
      'window.js',
      'updater-bridge.js',
    ]) {
      assert.equal(
        fs.existsSync(path.join(ROOT, 'electron', file)),
        true,
        `Missing modularized Electron file: electron/${file}`
      );
    }

    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
      build?: { files?: string[] };
    };
    assert.ok(
      Array.isArray(pkg.build?.files) && pkg.build.files.includes('electron/**'),
      'package.json build.files must include electron/** so all modules are packaged'
    );
  });

  it('T8-16: IPC storage-set and pdf-exams-save reject oversized JSON payloads with explicit errors', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-fix22-ipc-'));
    const userDataDir = path.join(tmpDir, 'userData');
    let storageIpc: ReturnType<typeof createStorageAndVaultIpc> | null = null;
    try {
      assert.equal(MAX_STORAGE_SET_BYTES, 16 * 1024 * 1024);
      assert.equal(MAX_EXAM_JSON_BYTES, 32 * 1024 * 1024);

      const ipcMain = createMockIpcMain();
      const mockApp = {
        getPath: (name: string) => path.join(tmpDir, name),
        getVersion: () => '3.0.0',
      };
      storageIpc = createStorageAndVaultIpc({
        ipcMain,
        app: mockApp,
        dialog: {},
        shell: {},
        safeStorage: null,
        isTrustedIpcSender: () => true,
        maxStorageBytes: 1024, // 1 KB cap for fast deterministic test
      });
      storageIpc.registerStorageHandlers();

      const storageSetHandler = ipcMain.handlers.get('wordnest:storage-set');
      const storageSetSyncHandler = ipcMain.listeners.get('wordnest:storage-set-sync');
      const partitionSetActive = ipcMain.handlers.get('wordnest:partition-set-active');
      assert.ok(storageSetHandler, 'wordnest:storage-set handler must be registered');
      assert.ok(storageSetSyncHandler, 'wordnest:storage-set-sync listener must be registered');
      assert.ok(partitionSetActive, 'wordnest:partition-set-active handler must be registered');

      // PDF exams IPC JSON size cap (shares the same userDataDir partition state)
      const examsIpcMain = createMockIpcMain();
      setupPdfExamsIpc({
        ipcMain: examsIpcMain,
        userDataDir,
        isTrustedIpcSender: () => true,
        maxJsonBytes: 1024,
      });
      const pdfSave = examsIpcMain.handlers.get('wordnest:pdf-exams-save');
      const pdfUpdateMeta = examsIpcMain.handlers.get('wordnest:pdf-exams-update-meta');
      assert.ok(pdfSave, 'wordnest:pdf-exams-save must be registered');
      assert.ok(pdfUpdateMeta, 'wordnest:pdf-exams-update-meta must be registered');

      // Unmounted partition MUST fail closed before any user partition is mounted
      await assert.rejects(
        () => Promise.resolve(storageSetHandler({}, 'wordnest-v2-storage', JSON.stringify({ ok: true }))),
        /PARTITION_LOCKED/
      );
      const lockedSyncEvent: { returnValue?: unknown } = {};
      storageSetSyncHandler(lockedSyncEvent, 'wordnest-v2-storage', JSON.stringify({ ok: true }));
      assert.equal(lockedSyncEvent.returnValue, false);

      const lockedExamRes = (await pdfSave(
        {},
        { id: 'exam_locked_01', title: 'Locked Exam' },
        null
      )) as { ok: boolean; error?: string };
      assert.equal(lockedExamRes.ok, false);
      assert.equal(lockedExamRes.error, 'PARTITION_LOCKED');

      const lockedPatchRes = (await pdfUpdateMeta({}, 'exam_locked_01', {
        latexSource: '\\section*{Locked}',
      })) as { ok: boolean; error?: string };
      assert.equal(lockedPatchRes.ok, false);
      assert.equal(lockedPatchRes.error, 'PARTITION_LOCKED');

      // Mount an authorized per-user partition before verifying valid small-payload writes & size rejection
      const uidHash = deriveUserPartitionHash('fix22-ipc-test-user');
      const mountRes = (await partitionSetActive({}, uidHash)) as { ok: boolean; uidHash?: string };
      assert.equal(mountRes.ok, true);
      assert.equal(mountRes.uidHash, uidHash);

      const oversizedPayload = JSON.stringify({ big: 'x'.repeat(2048) });
      await assert.rejects(
        () => Promise.resolve(storageSetHandler({}, 'wordnest-v2-storage', oversizedPayload)),
        /vượt quá giới hạn/i
      );

      const syncEvent: { returnValue?: unknown } = {};
      storageSetSyncHandler(syncEvent, 'wordnest-v2-storage', oversizedPayload);
      assert.equal(syncEvent.returnValue, false);

      // Valid payload within byte cap succeeds once partition is mounted
      const smallOk = await storageSetHandler(
        {},
        'wordnest-v2-storage',
        JSON.stringify({ ok: true })
      );
      assert.equal(smallOk, true);

      const bigExamRes = (await pdfSave(
        {},
        { id: 'exam_big_01', title: 'Test', hugeField: 'y'.repeat(2048) },
        null
      )) as { ok: boolean; error?: string };
      assert.equal(bigExamRes.ok, false);
      assert.match(bigExamRes.error || '', /vượt quá giới hạn/i);

      const okExamRes = (await pdfSave(
        {},
        { id: 'exam_ok_01', title: 'Valid Exam' },
        null
      )) as { ok: boolean };
      assert.equal(okExamRes.ok, true);

      const bigPatchRes = (await pdfUpdateMeta({}, 'exam_ok_01', {
        latexSource: 'z'.repeat(2048),
      })) as { ok: boolean; error?: string };
      assert.equal(bigPatchRes.ok, false);
      assert.match(bigPatchRes.error || '', /vượt quá giới hạn/i);
    } finally {
      if (storageIpc) {
        await storageIpc.lockActivePartition().catch(() => {});
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('T8-08 & T8-13: Capture server enforces X-WordNest-Capture-Token (401) and strict CORS', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-fix22-cap-'));
    const token = crypto.randomBytes(32).toString('hex');
    const server = createExtensionCaptureServer({
      port: 0,
      userDataDir: tmpDir,
      pairingToken: token,
      getAllowedAppOrigin: () => 'http://127.0.0.1:3210',
    });

    try {
      const started = await server.start();
      assert.ok(started.port && started.port > 0);

      // 1. Missing token -> 401
      const noTokenRes = await httpRequest(started.port, {
        method: 'POST',
        path: '/capture',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: 'resilient', pageUrl: 'https://example.com/article' }),
      });
      assert.equal(noTokenRes.status, 401);
      assert.notEqual(noTokenRes.headers['access-control-allow-origin'], '*');

      // 2. Wrong token -> 401
      const badTokenRes = await httpRequest(started.port, {
        method: 'POST',
        path: '/capture',
        headers: {
          'Content-Type': 'application/json',
          'X-WordNest-Capture-Token': '0'.repeat(64),
        },
        body: JSON.stringify({ word: 'resilient' }),
      });
      assert.equal(badTokenRes.status, 401);

      // 3. Disallowed Origin -> 403
      const evilOriginRes = await httpRequest(started.port, {
        method: 'POST',
        path: '/capture',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil-bank-phish.example',
          'X-WordNest-Capture-Token': token,
        },
        body: JSON.stringify({ word: 'resilient' }),
      });
      assert.equal(evilOriginRes.status, 403);

      // 4. Valid token + allowed chrome-extension origin -> 200 and echoes exact origin (never *)
      const extOrigin = 'chrome-extension://abcdefghijklmnop';
      const okRes = await httpRequest(started.port, {
        method: 'POST',
        path: '/capture',
        headers: {
          'Content-Type': 'application/json',
          Origin: extOrigin,
          'X-WordNest-Capture-Token': token,
        },
        body: JSON.stringify({ word: 'pragmatic', pageUrl: 'https://bbc.com/news' }),
      });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.headers['access-control-allow-origin'], extOrigin);

      const drained = server.drainPending();
      assert.equal(drained.length, 1);
      assert.equal(drained[0].word, 'pragmatic');
      assert.equal(drained[0].pageUrl, 'https://bbc.com/news');
    } finally {
      await server.stop();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('T8-08 & T8-13: Chrome Extension manifest & scripts enforce least privilege and exact production origins', () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'extension', 'manifest.json'), 'utf8')
    ) as {
      permissions: string[];
      host_permissions: string[];
      content_scripts: Array<{ matches: string[]; js: string[] }>;
    };

    assert.ok(manifest.host_permissions.includes('https://wordnest.vn/*'));
    assert.ok(manifest.host_permissions.includes('https://app.wordnest.vn/*'));
    assert.ok(manifest.permissions.includes('activeTab'));
    assert.ok(manifest.permissions.includes('scripting'));

    // Zero blanket http://*/* or https://*/* content scripts
    for (const cs of manifest.content_scripts) {
      assert.equal(
        cs.matches.includes('http://*/*'),
        false,
        'Must not declare blanket http://*/* content script'
      );
      assert.equal(
        cs.matches.includes('https://*/*'),
        false,
        'Must not declare blanket https://*/* content script'
      );
    }

    const bridgeEntry = manifest.content_scripts.find((c) => c.js.includes('content-bridge.js'));
    assert.ok(bridgeEntry, 'content-bridge.js must be declared in content_scripts');
    assert.ok(bridgeEntry.matches.includes('https://wordnest.vn/*'));
    assert.ok(bridgeEntry.matches.includes('https://app.wordnest.vn/*'));
    assert.ok(bridgeEntry.matches.includes('http://localhost:3000/*'));
    assert.ok(bridgeEntry.matches.includes('http://127.0.0.1:3000/*'));
    assert.equal(bridgeEntry.matches.includes('http://localhost:*/*'), false);
    assert.equal(bridgeEntry.matches.includes('http://127.0.0.1:*/*'), false);

    const bgSrc = fs.readFileSync(path.join(ROOT, 'extension', 'background.js'), 'utf8');
    const bgCodeOnly = bgSrc.replace(/\/\/.*$/gm, '');
    assert.match(bgCodeOnly, /sender\?\.tab\?\.url/);
    assert.equal(bgCodeOnly.includes('msg.pageUrl'), false, 'background.js must not trust msg.pageUrl');
    assert.match(bgCodeOnly, /X-WordNest-Capture-Token/);

    const bridgeSrc = fs.readFileSync(path.join(ROOT, 'extension', 'content-bridge.js'), 'utf8');
    assert.match(bridgeSrc, /https:\/\/wordnest\.vn/);
    assert.match(bridgeSrc, /https:\/\/app\.wordnest\.vn/);
    assert.match(bridgeSrc, /ALLOWED_BRIDGE_ORIGINS\.has\(window\.location\.origin\)/);
  });

  it('T8-07: Python bridge passes py_compile and fails closed when WORDNEST_BRIDGE_TOKEN is missing', () => {
    const pyScript = path.join(ROOT, 'scripts', 'antigravity-tutor-bridge.py');
    const tmpPyc = path.join(os.tmpdir(), `wn-bridge-check-${process.pid}.pyc`);
    try {
      execFileSync(
        'python3',
        ['-B', '-c', 'import py_compile, sys; py_compile.compile(sys.argv[1], cfile=sys.argv[2], doraise=True)', pyScript, tmpPyc],
        { stdio: 'pipe' }
      );
    } finally {
      if (fs.existsSync(tmpPyc)) fs.unlinkSync(tmpPyc);
    }

    // Running without WORDNEST_BRIDGE_TOKEN must exit non-zero immediately (fail-closed)
    let exitCode = 0;
    let stderrText = '';
    try {
      const cleanEnv = { ...process.env };
      delete cleanEnv.WORDNEST_BRIDGE_TOKEN;
      execFileSync('python3', [pyScript, '--port', '0'], {
        env: cleanEnv,
        stdio: 'pipe',
      });
    } catch (err) {
      const execErr = err as { status?: number; stderr?: Buffer | string };
      exitCode = typeof execErr.status === 'number' ? execErr.status : 1;
      stderrText = String(execErr.stderr || '');
    }
    assert.notEqual(exitCode, 0, 'Python bridge must exit non-zero when WORDNEST_BRIDGE_TOKEN is missing');
    assert.match(stderrText, /WORDNEST_BRIDGE_TOKEN/i);

    const pySrc = fs.readFileSync(pyScript, 'utf8');
    assert.match(pySrc, /hmac\.compare_digest/);
    assert.match(pySrc, /WORDNEST_BRIDGE_ALLOWED_ORIGIN/);
    assert.equal(
      pySrc.includes('origin.startswith("http://localhost:")'),
      false,
      'Python bridge must not allow arbitrary localhost:* origins'
    );
  });

  it('T8-07: ai-tutor-bridge uses ephemeral port + nonce health proof (defeats port squatting) and Next.js does not fallback to 41938', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-fix22-bridge-'));
    const fakeScript = path.join(tmpDir, 'bridge.py');
    fs.writeFileSync(fakeScript, '# mock');

    // Start a rogue server returning fake /health with WRONG nonce to simulate port squatting
    let receivedRogueToken = '';
    const rogueServer = http.createServer((req, res) => {
      receivedRogueToken = String(req.headers['x-wordnest-token'] || '');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          service: 'wordnest-antigravity-tutor-bridge',
          tokenProtected: true,
          nonce: 'wrong-rogue-nonce',
        })
      );
    });
    await new Promise<void>((resolve) => rogueServer.listen(0, '127.0.0.1', () => resolve()));
    const rogueAddr = rogueServer.address();
    const roguePort = rogueAddr && typeof rogueAddr === 'object' ? rogueAddr.port : 0;

    try {
      // Ephemeral port helper returns a dynamic loopback port
      const ephemeral = await allocateEphemeralPort();
      assert.ok(ephemeral > 0 && ephemeral <= 65535);

      // 1. Rogue sidecar with wrong nonce MUST fail verification (anti-port-squatting)
      let capturedEnv: Record<string, string | undefined> = {};
      const rogueBridge = createAiTutorBridge({
        userDataDir: tmpDir,
        scriptPath: fakeScript,
        getAllowedOrigin: () => 'http://127.0.0.1:3210',
        startTimeoutMs: 450,
        stopTimeoutMs: 200,
        checkCommandOkImpl: async () => true,
        allocatePortImpl: async () => roguePort,
        isPortAvailableImpl: async () => true,
        spawnImpl: (_cmd: string, _args: string[], opts: { env: Record<string, string> }) => {
          capturedEnv = opts.env;
          // Spawn a short-lived dummy node process so bridgeProc is alive during health check
          return spawn(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], {
            stdio: 'ignore',
          });
        },
      });

      const cfg = await rogueBridge.prepareBridgeConfig();
      assert.equal(cfg.port, roguePort);
      assert.equal(cfg.token.length, 64, 'Bridge session token must be 32-byte (64-char) hex');

      const runtimeEnv = rogueBridge.getBridgeRuntimeEnv();
      assert.equal(runtimeEnv.WORDNEST_AI_BRIDGE_URL, `http://127.0.0.1:${roguePort}`);
      assert.equal(runtimeEnv.WORDNEST_AI_BRIDGE_TOKEN, cfg.token);

      const rogueStart = await rogueBridge.startBridge();
      assert.equal(rogueStart.ok, false, 'Must reject rogue /health whose HMAC proof does not match');
      assert.equal(rogueBridge.getActivePort(), null);
      assert.equal(
        receivedRogueToken,
        '',
        'Must NEVER leak WORDNEST_BRIDGE_TOKEN to an unverified/rogue /health listener'
      );

      // Verify genuine sidecar returning HMAC-SHA256(token, nonce:challenge) succeeds
      let genuineServer: http.Server | null = null;
      const genuineBridge = createAiTutorBridge({
        userDataDir: tmpDir,
        scriptPath: fakeScript,
        getAllowedOrigin: () => 'http://127.0.0.1:3210',
        stopTimeoutMs: 200,
        checkCommandOkImpl: async () => true,
        spawnImpl: (_cmd: string, _args: string[], opts: { env: Record<string, string> }) => {
          capturedEnv = opts.env;
          const portNum = Number(opts.env.PORT);
          const expectedTok = opts.env.WORDNEST_BRIDGE_TOKEN;
          const expectedNonce = opts.env.WORDNEST_BRIDGE_NONCE;
          genuineServer = http.createServer((req, res) => {
            const challenge = String(req.headers['x-wordnest-challenge'] || '');
            if (!challenge) {
              res.writeHead(401);
              res.end();
              return;
            }
            const proof = crypto
              .createHmac('sha256', expectedTok)
              .update(`${expectedNonce}:${challenge}`)
              .digest('hex');
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                ok: true,
                service: 'wordnest-antigravity-tutor-bridge',
                tokenProtected: true,
                proof,
              })
            );
          });
          genuineServer.listen(portNum, '127.0.0.1');
          return spawn(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], {
            stdio: 'ignore',
          });
        },
      });

      const okStart = await genuineBridge.startBridge();
      assert.equal(okStart.ok, true);
      assert.ok(okStart.port > 0);
      assert.equal(capturedEnv.WORDNEST_BRIDGE_ALLOWED_ORIGIN, 'http://127.0.0.1:3210');
      assert.equal(capturedEnv.WORDNEST_BRIDGE_TOKEN?.length, 64);
      assert.equal(capturedEnv.WORDNEST_BRIDGE_NONCE?.length, 32);

      await genuineBridge.stopBridge();
      if (genuineServer) {
        await new Promise<void>((resolve) => genuineServer?.close(() => resolve()));
      }

      // Confirm Next.js helper fails closed when env vars are absent (never falls back to 41938)
      const prevUrl = process.env.WORDNEST_AI_BRIDGE_URL;
      const prevTok = process.env.WORDNEST_AI_BRIDGE_TOKEN;
      const prevLegacy = process.env.WORDNEST_BRIDGE_TOKEN;
      const prevDataDir = process.env.WORDNEST_DATA_DIR;
      delete process.env.WORDNEST_AI_BRIDGE_URL;
      delete process.env.WORDNEST_AI_BRIDGE_TOKEN;
      delete process.env.WORDNEST_BRIDGE_TOKEN;
      process.env.WORDNEST_DATA_DIR = path.join(tmpDir, 'empty-data');
      try {
        assert.equal(resolveConfiguredAntigravityBridge(), null);
        const res = await tryAntigravityLocalBridge({
          agyBaseUrl: '',
          bridgeToken: '',
          backendMode: 'antigravity_local',
          hasMultimodalMedia: false,
          systemPrompt: 'sys',
          userPrompt: 'hi',
          speedProfile: 'fast',
          perStepTimeoutMs: 2000,
          remainingBudgetMs: () => 5000,
          validAnchors: new Set(['q1']),
          fallbackAnchor: 'q1',
          suppressAnswerReveal: false,
          startedAt: Date.now(),
          requestSignal: new AbortController().signal,
        });
        assert.equal(res.fallbackReason, 'antigravity-not-configured');
      } finally {
        if (prevUrl === undefined) delete process.env.WORDNEST_AI_BRIDGE_URL;
        else process.env.WORDNEST_AI_BRIDGE_URL = prevUrl;
        if (prevTok === undefined) delete process.env.WORDNEST_AI_BRIDGE_TOKEN;
        else process.env.WORDNEST_AI_BRIDGE_TOKEN = prevTok;
        if (prevLegacy === undefined) delete process.env.WORDNEST_BRIDGE_TOKEN;
        else process.env.WORDNEST_BRIDGE_TOKEN = prevLegacy;
        if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
        else process.env.WORDNEST_DATA_DIR = prevDataDir;
      }

      // Assert rogueBridge never accepted rogueServer
      assert.equal(rogueStart.ok, false);
    } finally {
      await new Promise<void>((resolve) => rogueServer.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('T8-12: terminateChildProcess waits for SIGTERM exit and escalates to SIGKILL when ignored; main.js wires SIGINT/SIGTERM', async () => {
    // 1. Child that ignores SIGTERM must be escalated to SIGKILL and awaited until exit
    const stubbornChild: ChildProcess = spawn(
      process.execPath,
      ['-e', 'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000);'],
      { stdio: 'ignore' }
    );
    await new Promise((r) => setTimeout(r, 120));
    await terminateChildProcess(stubbornChild, 200);
    assert.ok(
      stubbornChild.exitCode !== null || stubbornChild.signalCode !== null,
      'Child process must have exited after SIGTERM -> SIGKILL escalation'
    );

    const mainSrc = fs.readFileSync(path.join(ROOT, 'electron', 'main.js'), 'utf8');
    assert.match(mainSrc, /process\.on\('SIGINT'/);
    assert.match(mainSrc, /process\.on\('SIGTERM'/);
    assert.match(mainSrc, /Promise\.allSettled\(/);
    assert.match(mainSrc, /app\.on\('before-quit'/);
    assert.match(mainSrc, /app\.on\('will-quit'/);
  });

  it('T8-14: window.js registers only one before-input-event zoom handler and backup-vault reads runtimeSealedKey', () => {
    const beforeInputHandlers: Array<(...args: unknown[]) => void> = [];
    class FakeBrowserWindow {
      webContents = {
        setWindowOpenHandler: () => {},
        on: (evt: string, fn: (...args: unknown[]) => void) => {
          if (evt === 'before-input-event') beforeInputHandlers.push(fn);
        },
        getZoomFactor: () => 1.0,
        setZoomFactor: () => {},
        navigationHistory: {
          canGoBack: () => false,
          goBack: () => {},
          canGoForward: () => false,
          goForward: () => {},
        },
      };
      once() {}
      on() {}
      loadURL() {}
      isDestroyed() {
        return false;
      }
      isFullScreen() {
        return false;
      }
      setFullScreen() {}
    }

    createMainWindow({
      BrowserWindow: FakeBrowserWindow,
      Menu: { buildFromTemplate: () => ({ popup: () => {} }) },
      shell: { openExternal: async () => {} },
      appUrl: 'http://127.0.0.1:3210',
      getAllowedAppOrigin: () => 'http://127.0.0.1:3210',
      isSafeExternalUrl: () => true,
    });

    assert.ok(
      beforeInputHandlers.length <= 1,
      `Expected at most 1 before-input-event listener, got ${beforeInputHandlers.length}`
    );

    // backup-vault.js must check cfg.runtimeSealedKey (not nonexistent cfg.sealedDataKey)
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-fix22-vault-'));
    const userDataDir = path.join(tmpRoot, 'userdata');
    const vaultDir = path.join(tmpRoot, 'vault');
    try {
      const mockSafeStorage = {
        isEncryptionAvailable: () => true,
        getSelectedStorageBackend: () => 'gnome_libsecret',
        encryptString: (plain: string) => Buffer.from(`enc:${plain}`, 'utf8'),
        decryptString: (buf: Buffer) => buf.toString('utf8').replace(/^enc:/, ''),
      };

      const mgr1 = createBackupVaultManager({
        userDataDir,
        defaultVaultDir: vaultDir,
        safeStorage: mockSafeStorage,
        forbiddenDirs: [tmpRoot],
      });
      const setupRes = mgr1.setupVault({ password: 'VaultPass123', vaultDir });
      assert.equal(setupRes.ok, true);

      // Cold restart: new manager instance has inMemoryDataKey === null, so getStatus() MUST read cfg.runtimeSealedKey
      const mgr2 = createBackupVaultManager({
        userDataDir,
        defaultVaultDir: vaultDir,
        safeStorage: mockSafeStorage,
        forbiddenDirs: [tmpRoot],
      });
      const statusWithKeychain = mgr2.getStatus();
      assert.equal(
        statusWithKeychain.runtimeKeyReady,
        true,
        'runtimeKeyReady must be true when cfg.runtimeSealedKey.mode === safeStorage'
      );

      // Without safeStorage on cold restart -> runtimeKeyReady must be false
      const mgr3 = createBackupVaultManager({
        userDataDir,
        defaultVaultDir: vaultDir,
        safeStorage: null,
        forbiddenDirs: [tmpRoot],
      });
      assert.equal(mgr3.getStatus().runtimeKeyReady, false);
    } finally {
      try {
        unlockDirAndFiles(vaultDir);
      } catch {
        // ignore
      }
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('T8-15: self-updater fails closed on missing/invalid expectedSpec and defends against symlinks with cp -fP', async () => {
    // 1. installLinuxDebPackage throws on null / undefined / invalid expectedSpec
    for (const badSpec of [null, undefined, {}, { algo: 'sha256', expected: 'short' }]) {
      await assert.rejects(
        () =>
          selfUpdater.installLinuxDebPackage('/tmp/wordnest_3.0.1_amd64.deb', {
            expectedSpec: badSpec,
            execFileRunner: async () => {
              throw new Error('pkexec must not be invoked without valid expectedSpec');
            },
          }),
        /expectedSpec|toàn vẹn/i
      );
    }

    // 2. installMacZipUpdate throws on null / undefined / invalid expectedSpec
    for (const badSpec of [null, undefined, {}, { algo: 'md5', expected: 'a'.repeat(32) }]) {
      await assert.rejects(
        () =>
          selfUpdater.installMacZipUpdate({
            zipPath: '/tmp/update.zip',
            targetAppPath: '/Applications/WordNest.app',
            expectedSpec: badSpec,
            execFileRunner: async () => {
              throw new Error('osascript/ditto must not be invoked without valid expectedSpec');
            },
          }),
        /expectedSpec|toàn vẹn/i
      );
    }

    // 3. Both privileged scripts use `cp -fP --` (never bare `cp -f --`) and fail-closed on empty EXPECTED_HEX
    const linuxScript = String(selfUpdater.LINUX_ROOT_VERIFIED_DEB_INSTALL_SCRIPT || '');
    const macScript = String(selfUpdater.MAC_PRIVILEGED_ZIP_SWAP_SCRIPT || '');
    assert.match(linuxScript, /cp -fP --/);
    assert.equal(linuxScript.includes('cp -f --'), false);
    assert.match(linuxScript, /\[ -L "\$SRC_DEB" \]/);

    assert.match(macScript, /cp -fP --/);
    assert.equal(macScript.includes('cp -f --'), false);
    assert.match(macScript, /\[ -L "\$ZIP_PATH" \]/);
    assert.match(macScript, /if \[ -z "\$ALGO" \] \|\| \[ -z "\$EXPECTED_HEX" \]; then/);
  });
});
