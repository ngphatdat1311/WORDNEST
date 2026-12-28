import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      const nextServerEntry = path.join(REPO_ROOT, 'node_modules/next/server.js');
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
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && url.endsWith('.json')) {
      const filePath = fileURLToPath(url);
      return {
        format: 'module',
        source: `export default ${fs.readFileSync(filePath, 'utf8')};`,
        shortCircuit: true,
      };
    }
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/lib/') || url.includes('/src/app/api/'))
    ) {
      const filePath = fileURLToPath(url);
      const source = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          verbatimModuleSyntax: false,
        },
      });
      return {
        format: 'module',
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const { POST: logoutPost } = (await import(
  '../src/app/api/auth/logout/route.ts'
)) as typeof import('../src/app/api/auth/logout/route.ts');
const {
  DEFAULT_REMOTE_REVOKE_RETRY_DELAYS_MS,
  cloudGatewayGetMeDetailed,
  configureOfflineAuthRuntime,
  getOfflineAuthDiagnostics,
  getPendingRemoteRevocationCount,
  resetOfflineAuthRuntimeForTests,
  setRemoteRevocationRetryDelaysForTests,
} = (await import(
  '../src/lib/auth/auth-storage.server.ts'
)) as typeof import('../src/lib/auth/auth-storage.server.ts');
import type { OfflineSnapshotSealer } from '../src/lib/auth/auth-storage.server.ts';
const { createSessionTokenWithSecret } = (await import(
  '../src/lib/auth/auth-crypto.server.ts'
)) as typeof import('../src/lib/auth/auth-crypto.server.ts');
const { DEVICE_COOKIE_NAME, SESSION_COOKIE_NAME } = (await import(
  '../src/lib/auth/auth-types.ts'
)) as typeof import('../src/lib/auth/auth-types.ts');
import type { PublicAuthUser } from '../src/lib/auth/auth-types.ts';

const CLOUD_URL = 'https://cloud-logout-test.example';

function makeProUser(): PublicAuthUser {
  const created = '2026-12-01T00:00:00.000Z';
  return {
    id: 'usr_logout_1',
    username: 'logout_pro',
    displayName: 'Logout Pro',
    role: 'learner',
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpRecoveryCount: 0,
    email: 'logout@wordnest.vn',
    emailVerified: true,
    googleSub: null,
    planTier: 'pro',
    planExpiresAt: '2027-06-01T00:00:00.000Z',
    clubName: null,
    createdAt: created,
    updatedAt: created,
    lastLoginAt: created,
  };
}

function makeMockSealer(clearDelayMs = 0): OfflineSnapshotSealer & { clearCalls: number } {
  const key = crypto.randomBytes(32);
  const sealer = {
    clearCalls: 0,
    async isAvailable() {
      return true;
    },
    async seal(pt: string) {
      const iv = crypto.randomBytes(12);
      const c = crypto.createCipheriv('aes-256-gcm', key, iv);
      const enc = Buffer.concat([c.update(pt, 'utf8'), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), enc]);
    },
    async unseal(ct: Buffer) {
      const d = crypto.createDecipheriv('aes-256-gcm', key, ct.subarray(0, 12));
      d.setAuthTag(ct.subarray(12, 28));
      return Buffer.concat([d.update(ct.subarray(28)), d.final()]).toString('utf8');
    },
    async rotateOrClear() {
      sealer.clearCalls += 1;
      if (clearDelayMs > 0) {
        await new Promise((r) => setTimeout(r, clearDelayMs));
      }
    },
  };
  return sealer;
}

async function withCloudEnv<T>(fn: () => Promise<T>): Promise<T> {
  const saved = {
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
  };
  const origFetch = globalThis.fetch;
  process.env.WORDNEST_CLOUD_URL = CLOUD_URL;
  delete process.env.WORDNEST_AUTH_MODE;
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  try {
    return await fn();
  } finally {
    globalThis.fetch = origFetch;
    resetOfflineAuthRuntimeForTests();
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

describe('W2A-S1: POST /api/auth/logout Bounded Revocation (PR-MED-4, F9)', () => {
  it('revokes local snapshot & logoutGeneration first, calls DELETE /public/devices, and clears session cookie', async () => {
    await withCloudEnv(async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-logout-ok-'));
      const snapPath = path.join(tmpDir, 'offline-auth-snapshot.enc');
      const sealer = makeMockSealer(0);
      const user = makeProUser();
      const token = createSessionTokenWithSecret(user, 'logout_secret', 3600, 'dev_logout_1');

      try {
        configureOfflineAuthRuntime({
          sealer,
          snapshotFilePath: snapPath,
          installSalt: 'salt_logout_1',
        });

        // Populate online session & sealed snapshot
        let remoteDeleteCalled = false;
        globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
          const url = String(input);
          if (url.endsWith('/public/auth/me')) {
            return new Response(JSON.stringify({ user, deviceId: 'dev_logout_1' }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          if (url.includes('/public/devices?deviceId=dev_logout_1') && init?.method === 'DELETE') {
            remoteDeleteCalled = true;
            // Local snapshot MUST already be unlinked before remote call starts
            assert.equal(fs.existsSync(snapPath), false, 'Local snapshot must be revoked BEFORE remote revoke');
            return new Response(JSON.stringify({ ok: true, removed: true }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          return new Response('{}', { status: 404 });
        }) as typeof fetch;

        await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_logout_1' });
        assert.equal(fs.existsSync(snapPath), true);
        const genBefore = getOfflineAuthDiagnostics().logoutGeneration;

        const req = new NextRequest('http://127.0.0.1:3210/api/auth/logout', {
          method: 'POST',
          headers: {
            host: '127.0.0.1:3210',
            origin: 'http://127.0.0.1:3210',
            cookie: `${SESSION_COOKIE_NAME}=${token}; ${DEVICE_COOKIE_NAME}=dev_logout_1`,
          },
        });

        const res = await logoutPost(req);
        assert.equal(res.status, 200);
        const body = (await res.json()) as Record<string, unknown>;
        assert.equal(body.ok, true);
        assert.equal(body.localRevoked, true);
        assert.equal(body.bridgeCleared, true);
        assert.equal(body.remoteRevoked, true);
        assert.equal(remoteDeleteCalled, true);
        assert.equal(getOfflineAuthDiagnostics().logoutGeneration, genBefore + 1);
        assert.equal(fs.existsSync(snapPath), false);
        assert.equal(sealer.clearCalls, 1);

        const setCookie = res.headers.get('set-cookie') || '';
        assert.match(setCookie, new RegExp(`${SESSION_COOKIE_NAME}=;`));
        assert.match(setCookie, /Max-Age=0/i);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });

  it('bounds hung sealer clear (<= 800ms) and hung Worker (<= 700ms), always clears cookie, and retries in RAM only at 5/15/45s max 3', async () => {
    assert.deepEqual(DEFAULT_REMOTE_REVOKE_RETRY_DELAYS_MS, [5_000, 15_000, 45_000]);

    await withCloudEnv(async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-logout-bound-'));
      const snapPath = path.join(tmpDir, 'offline-auth-snapshot.enc');
      // Sealer hangs for 5 seconds (> 800ms budget)
      const hungSealer = makeMockSealer(5_000);
      const user = makeProUser();
      const token = createSessionTokenWithSecret(user, 'logout_secret', 3600, 'dev_hung_1');

      try {
        configureOfflineAuthRuntime({
          sealer: hungSealer,
          snapshotFilePath: snapPath,
          installSalt: 'salt_logout_hung',
        });
        fs.writeFileSync(snapPath, 'sealed-data-before-logout');

        // Speed up retry delays for deterministic test verification (still verifies max 3 retries in RAM)
        setRemoteRevocationRetryDelaysForTests([30, 30, 30]);

        let deleteAttempts = 0;
        globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
          deleteAttempts += 1;
          if (deleteAttempts === 1) {
            // Hang initial attempt until AbortSignal.timeout(700) aborts it
            return await new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
            });
          }
          // Subsequent retries keep failing to prove max 3 retries cap
          return new Response(JSON.stringify({ error: '503' }), { status: 503 });
        }) as typeof fetch;

        const req = new NextRequest('http://127.0.0.1:3210/api/auth/logout', {
          method: 'POST',
          headers: {
            host: '127.0.0.1:3210',
            origin: 'http://127.0.0.1:3210',
            cookie: `${SESSION_COOKIE_NAME}=${token}; ${DEVICE_COOKIE_NAME}=dev_hung_1`,
          },
        });

        const t0 = Date.now();
        const res = await logoutPost(req);
        const elapsed = Date.now() - t0;

        assert.equal(res.status, 200);
        // Local (<20ms) + sealer cap (<=800ms) + Worker cap (<=700ms) -> bounded well under 2.2s even with timer jitter
        assert.ok(elapsed < 2200, `Expected bounded logout <= ~1.52s, got ${elapsed}ms`);
        assert.equal(fs.existsSync(snapPath), false, 'Local snapshot must still be unlinked');

        const body = (await res.json()) as Record<string, unknown>;
        assert.equal(body.ok, true);
        assert.equal(body.localRevoked, true);
        assert.equal(body.bridgeCleared, false);
        assert.equal(body.bridgeWarning, true);
        assert.equal(body.remoteRevoked, 'pending');
        assert.equal(getPendingRemoteRevocationCount(), 1);

        const setCookie = res.headers.get('set-cookie') || '';
        assert.match(setCookie, /Max-Age=0/i);

        // Verify zero raw session token written to tmpDir on disk
        const filesInTmp = fs.readdirSync(tmpDir);
        assert.equal(filesInTmp.length, 0, 'No raw session token or retry file may be written to disk');

        // Wait for all 3 RAM-only retries to complete (1 initial + 3 retries = 4 total)
        await new Promise((r) => setTimeout(r, 350));
        assert.equal(deleteAttempts, 4, 'Expected 1 initial attempt + 3 RAM-only retries');
        assert.equal(
          getPendingRemoteRevocationCount(),
          0,
          'Pending entry must be wiped from RAM after max 3 retries'
        );
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });

  it('prevents concurrent slow /public/auth/me from repopulating cache after logout', async () => {
    await withCloudEnv(async () => {
      const user = makeProUser();
      const token = createSessionTokenWithSecret(user, 'logout_secret', 3600, 'dev_race_1');
      let resolveSlowMe!: (res: Response) => void;

      globalThis.fetch = (async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith('/public/auth/me')) {
          return await new Promise<Response>((resolve) => {
            resolveSlowMe = resolve;
          });
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }) as typeof fetch;

      const mePromise = cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_race_1' });
      await new Promise((r) => setTimeout(r, 20));

      const req = new NextRequest('http://127.0.0.1:3210/api/auth/logout', {
        method: 'POST',
        headers: {
          host: '127.0.0.1:3210',
          origin: 'http://127.0.0.1:3210',
          cookie: `${SESSION_COOKIE_NAME}=${token}; ${DEVICE_COOKIE_NAME}=dev_race_1`,
        },
      });
      const logoutRes = await logoutPost(req);
      assert.equal(logoutRes.status, 200);

      // Now release slow /me response AFTER logout completed
      resolveSlowMe(
        new Response(JSON.stringify({ user, deviceId: 'dev_race_1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
      await mePromise;

      // Subsequent offline check must NOT see stale cached user
      globalThis.fetch = (async () => {
        throw new TypeError('Offline');
      }) as typeof fetch;
      const afterLogoutOffline = await cloudGatewayGetMeDetailed(token, {
        expectedDeviceId: 'dev_race_1',
      });
      assert.equal(afterLogoutOffline.user, null);
    });
  });
});
