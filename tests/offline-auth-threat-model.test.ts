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
const {
  FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER,
  cloudGatewayGetMeDetailed,
  configureOfflineAuthRuntime,
  getOfflineAuthDiagnostics,
  resetOfflineAuthRuntimeForTests,
  revokeOfflineAuthSession,
} = (await import(
  '../src/lib/auth/auth-storage.server.ts'
)) as typeof import('../src/lib/auth/auth-storage.server.ts');
import type { OfflineSnapshotSealer } from '../src/lib/auth/auth-storage.server.ts';
const { resolveAuthenticatedSession } = (await import(
  '../src/lib/auth-session.server.ts'
)) as typeof import('../src/lib/auth-session.server.ts');
const { DEVICE_COOKIE_NAME, SESSION_COOKIE_NAME } = (await import(
  '../src/lib/auth/auth-types.ts'
)) as typeof import('../src/lib/auth/auth-types.ts');
const { createSessionTokenWithSecret } = (await import(
  '../src/lib/auth/auth-crypto.server.ts'
)) as typeof import('../src/lib/auth/auth-crypto.server.ts');
const { resolveEffectivePlanTier } = (await import(
  '../src/lib/plan-entitlements.ts'
)) as typeof import('../src/lib/plan-entitlements.ts');
import type { PublicAuthUser } from '../src/lib/auth/auth-types.ts';

const CLOUD_URL = 'https://cloud-threat-model.test';

function makeMockAesSealer(): OfflineSnapshotSealer & {
  rotateCount: number;
  sealCount: number;
  unsealCount: number;
  setAvailable: (v: boolean) => void;
} {
  let available = true;
  let key = crypto.randomBytes(32);
  const sealer = {
    rotateCount: 0,
    sealCount: 0,
    unsealCount: 0,
    setAvailable(v: boolean) {
      available = v;
    },
    async isAvailable(): Promise<boolean> {
      return available;
    },
    async seal(plaintextUtf8: string): Promise<Buffer> {
      sealer.sealCount += 1;
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const enc = Buffer.concat([cipher.update(plaintextUtf8, 'utf8'), cipher.final()]);
      const tag = cipher.getAuthTag();
      return Buffer.concat([iv, tag, enc]);
    },
    async unseal(ciphertext: Buffer): Promise<string> {
      sealer.unsealCount += 1;
      if (ciphertext.length < 29) throw new Error('Malformed ciphertext');
      const iv = ciphertext.subarray(0, 12);
      const tag = ciphertext.subarray(12, 28);
      const enc = ciphertext.subarray(28);
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
    },
    async rotateOrClear(): Promise<void> {
      sealer.rotateCount += 1;
      key = crypto.randomBytes(32);
    },
  };
  return sealer;
}

function makeProUser(planExpiresAt: string | null): PublicAuthUser {
  const created = '2026-12-01T00:00:00.000Z';
  return {
    id: 'usr_offline_1',
    username: 'offline_pro',
    displayName: 'Offline Pro',
    role: 'learner',
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpRecoveryCount: 0,
    email: 'offline@wordnest.vn',
    emailVerified: true,
    googleSub: null,
    planTier: 'pro',
    planExpiresAt,
    clubName: null,
    createdAt: created,
    updatedAt: created,
    lastLoginAt: created,
  };
}

function makeSignedTokenForNow(
  user: PublicAuthUser,
  nowMs: number,
  ttlSec: number,
  deviceId = 'dev_bound_1'
): string {
  const realNow = Date.now;
  Date.now = () => nowMs;
  try {
    return createSessionTokenWithSecret(user, 'worker_secret_test_only', ttlSec, deviceId);
  } finally {
    Date.now = realNow;
  }
}

function withCloudEnv<T>(fn: () => Promise<T>): Promise<T> {
  const saved = {
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
  };
  process.env.WORDNEST_CLOUD_URL = CLOUD_URL;
  delete process.env.WORDNEST_AUTH_MODE;
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  const origFetch = globalThis.fetch;

  return fn().finally(() => {
    globalThis.fetch = origFetch;
    resetOfflineAuthRuntimeForTests();
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
}

describe('MR-14: Offline Auth Continuity — All 6 Threat-Model Pillars & Sealer Interface', () => {
  it('Pillar 1 (Fail-Closed Default): unavailable native sealer NEVER writes snapshot to disk and falls back to bounded RAM-only grace', async () => {
    await withCloudEnv(async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-failclosed-'));
      const snapFile = path.join(tmpDir, 'offline-auth.bin');
      let nowMs = Date.parse('2026-12-27T10:00:00.000Z');

      try {
        assert.equal(await FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER.isAvailable(), false);
        await assert.rejects(() => FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER.seal('secret'), /fail-closed/i);
        await assert.rejects(() => FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER.unseal(Buffer.from('x')), /fail-closed/i);

        configureOfflineAuthRuntime({
          sealer: FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER,
          snapshotFilePath: snapFile,
          ramOfflineGraceMs: 5 * 60 * 1000,
          nowFn: () => nowMs,
        });

        const user = makeProUser(new Date(nowMs + 7 * 86_400_000).toISOString());
        const token = makeSignedTokenForNow(user, nowMs, 3600, 'dev_1');

        // Online 200 -> populates RAM cache only, NEVER writes disk file
        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ user, deviceId: 'dev_1' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
          })) as typeof fetch;

        const onlineRes = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_1' });
        assert.equal(onlineRes.user?.id, user.id);
        assert.equal(onlineRes.offlineMode, false);
        assert.equal(fs.existsSync(snapFile), false, 'Fail-closed sealer MUST NEVER write snapshot file to disk');
        assert.equal(getOfflineAuthDiagnostics().hasInMemorySealedSnapshot, false);

        // Offline within RAM grace (2 minutes later) -> succeeds in offlineMode
        nowMs += 2 * 60 * 1000;
        globalThis.fetch = (async () => {
          throw new TypeError('Offline');
        }) as typeof fetch;
        const ramGraceRes = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_1' });
        assert.equal(ramGraceRes.user?.id, user.id);
        assert.equal(ramGraceRes.offlineMode, true);

        // Offline past RAM grace (10 minutes later) -> fails closed (`user: null`)
        nowMs += 10 * 60 * 1000;
        const expiredRamRes = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_1' });
        assert.equal(expiredRamRes.user, null);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });

  it('Pillar 2 (Device Binding): sealed snapshot enforces userId, deviceId, SHA-256(token), installSalt, and ciphertext integrity', async () => {
    await withCloudEnv(async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-binding-'));
      const snapFile = path.join(tmpDir, 'offline-auth.bin');
      const sealer = makeMockAesSealer();
      let nowMs = Date.parse('2026-12-27T10:00:00.000Z');

      try {
        configureOfflineAuthRuntime({
          sealer,
          snapshotFilePath: snapFile,
          installSalt: 'install_salt_machine_A',
          offlineAuthTtlMs: 6 * 60 * 60 * 1000,
          nowFn: () => nowMs,
        });

        const user = makeProUser(new Date(nowMs + 7 * 86_400_000).toISOString());
        const tokenA = makeSignedTokenForNow(user, nowMs, 12 * 3600, 'dev_A');
        const tokenOther = makeSignedTokenForNow(user, nowMs, 12 * 3600, 'dev_A') + 'x';

        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ user, deviceId: 'dev_A' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
          })) as typeof fetch;

        await cloudGatewayGetMeDetailed(tokenA, { expectedDeviceId: 'dev_A' });
        assert.equal(sealer.sealCount, 1);
        assert.equal(fs.existsSync(snapFile), true);
        // Verify disk file is encrypted ciphertext (contains zero plaintext user/email strings)
        const rawDisk = fs.readFileSync(snapFile).toString('utf8');
        assert.equal(rawDisk.includes('offline@wordnest.vn'), false);

        // Move past 15s online cache TTL and go offline
        nowMs += 60 * 1000;
        globalThis.fetch = (async () => {
          throw new TypeError('Offline');
        }) as typeof fetch;

        // Matching token + deviceId + installSalt -> OK offline
        const okRes = await cloudGatewayGetMeDetailed(tokenA, { expectedDeviceId: 'dev_A' });
        assert.equal(okRes.user?.id, user.id);
        assert.equal(okRes.offlineMode, true);

        // Wrong deviceId -> REJECTED
        const wrongDeviceRes = await cloudGatewayGetMeDetailed(tokenA, { expectedDeviceId: 'dev_B' });
        assert.equal(wrongDeviceRes.user, null);

        // Wrong token (SHA-256 mismatch) -> REJECTED
        const wrongTokenRes = await cloudGatewayGetMeDetailed(tokenOther, { expectedDeviceId: 'dev_A' });
        assert.equal(wrongTokenRes.user, null);

        // Different installSalt (copied to another machine) -> REJECTED
        configureOfflineAuthRuntime({ installSalt: 'install_salt_machine_B' });
        const wrongSaltRes = await cloudGatewayGetMeDetailed(tokenA, { expectedDeviceId: 'dev_A' });
        assert.equal(wrongSaltRes.user, null);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });

  it('Pillar 3 (Auth Continuity vs Paid Entitlement): continuity caps at min(verifiedAt + offlineAuthTtlMs, tokenExpMs) while expired planExpiresAt downgrades to free offline', async () => {
    await withCloudEnv(async () => {
      const sealer = makeMockAesSealer();
      let nowMs = Date.parse('2026-12-27T10:00:00.000Z');

      configureOfflineAuthRuntime({
        sealer,
        offlineAuthTtlMs: 6 * 60 * 60 * 1000, // 6h provisional configurable TTL
        installSalt: 'salt_p3',
        nowFn: () => nowMs,
      });

      // Pro subscription expires in 1 hour, token expires in 3 hours (< 6h offlineAuthTtlMs)
      const user = makeProUser(new Date(nowMs + 1 * 60 * 60 * 1000).toISOString());
      const token = makeSignedTokenForNow(user, nowMs, 3 * 3600, 'dev_p3');

      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ user, deviceId: 'dev_p3' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
        })) as typeof fetch;

      await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p3' });

      // Go offline at T + 2h: planExpiresAt (T+1h) is EXPIRED, but auth continuity (min(T+6h, T+3h) = T+3h) is STILL VALID!
      nowMs += 2 * 60 * 60 * 1000;
      globalThis.fetch = (async () => {
        throw new TypeError('Offline');
      }) as typeof fetch;

      const midRes = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p3' });
      assert.equal(midRes.offlineMode, true);
      assert.equal(midRes.user?.id, user.id, 'Auth continuity stays active before min(TTL, tokenExp)');
      assert.equal(midRes.user?.planTier, 'free', 'Expired paid entitlement MUST downgrade to free offline');
      assert.equal(resolveEffectivePlanTier(midRes.user, nowMs), 'free');

      // Advance to T + 3h + 1m (past tokenExpMs, even though still inside 6h offlineAuthTtlMs) -> auth continuity MUST expire!
      nowMs += 61 * 60 * 1000;
      const expiredRes = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p3' });
      assert.equal(expiredRes.user, null, 'Auth continuity MUST expire at min(verifiedAt + ttl, tokenExpMs)');
    });
  });

  it('Pillar 4 (401/403 vs 5xx): 5xx preserves valid offline session (auth-session surfaces offlineMode: true), while 401/403 wipes RAM + sealed snapshot immediately', async () => {
    await withCloudEnv(async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-p4-'));
      const snapFile = path.join(tmpDir, 'offline-auth.bin');
      const sealer = makeMockAesSealer();
      let nowMs = Date.parse('2026-12-27T10:00:00.000Z');

      try {
        configureOfflineAuthRuntime({
          sealer,
          snapshotFilePath: snapFile,
          offlineAuthTtlMs: 4 * 60 * 60 * 1000,
          installSalt: 'salt_p4',
          nowFn: () => nowMs,
        });

        const user = makeProUser(new Date(nowMs + 7 * 86_400_000).toISOString());
        const token = makeSignedTokenForNow(user, nowMs, 12 * 3600, 'dev_p4');

        // 1. Online 200
        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ user, deviceId: 'dev_p4' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
          })) as typeof fetch;

        await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p4' });
        assert.equal(fs.existsSync(snapFile), true);

        // 2. Worker returns HTTP 503 -> resolveAuthenticatedSession MUST preserve session and surface offlineMode: true
        nowMs += 60 * 1000;
        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ error: 'Worker 503 outage' }), { status: 503 })) as typeof fetch;

        const req = new NextRequest('http://127.0.0.1:3210/api/auth/me', {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${token}; ${DEVICE_COOKIE_NAME}=dev_p4` },
        });
        const session503 = await resolveAuthenticatedSession(req);
        assert.equal(session503.user?.id, user.id);
        assert.equal(session503.offlineMode, true);
        assert.equal(session503.deviceEvicted, false);
        assert.equal(fs.existsSync(snapFile), true, '5xx MUST NOT delete valid sealed snapshot');

        // 3. Worker returns HTTP 401 deviceEvicted -> MUST immediately wipe RAM, delete file, call rotateOrClear()
        nowMs += 60 * 1000;
        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ error: 'Evicted', deviceEvicted: true }), { status: 401 })) as typeof fetch;

        const session401 = await resolveAuthenticatedSession(req);
        assert.equal(session401.user, null);
        assert.equal(session401.deviceEvicted, true);
        assert.equal(session401.offlineMode, false);
        assert.equal(fs.existsSync(snapFile), false, '401 MUST immediately delete sealed snapshot file');
        assert.ok(sealer.rotateCount >= 1, '401 MUST invoke sealer.rotateOrClear()');

        // 4. Subsequent offline check after 401 -> MUST stay logged out (`user: null`)
        globalThis.fetch = (async () => {
          throw new TypeError('Offline');
        }) as typeof fetch;
        const afterRevokeOffline = await resolveAuthenticatedSession(req);
        assert.equal(afterRevokeOffline.user, null);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });

  it('Pillar 5 (logoutGeneration Anti-Replay): replaying a pre-logout copied sealed blob is rejected', async () => {
    await withCloudEnv(async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-p5-'));
      const snapFile = path.join(tmpDir, 'offline-auth.bin');
      // Use a sealer with a STATIC key (worst-case attacker scenario where OS key wasn't rotated yet)
      // to prove `logoutGeneration` alone blocks replay even if decryption still succeeds!
      const staticKey = crypto.randomBytes(32);
      const staticKeySealer: OfflineSnapshotSealer = {
        isAvailable: async () => true,
        seal: async (pt) => {
          const iv = crypto.randomBytes(12);
          const c = crypto.createCipheriv('aes-256-gcm', staticKey, iv);
          const enc = Buffer.concat([c.update(pt, 'utf8'), c.final()]);
          return Buffer.concat([iv, c.getAuthTag(), enc]);
        },
        unseal: async (ct) => {
          const d = crypto.createDecipheriv('aes-256-gcm', staticKey, ct.subarray(0, 12));
          d.setAuthTag(ct.subarray(12, 28));
          return Buffer.concat([d.update(ct.subarray(28)), d.final()]).toString('utf8');
        },
        rotateOrClear: async () => {},
      };

      let nowMs = Date.parse('2026-12-27T10:00:00.000Z');
      try {
        configureOfflineAuthRuntime({
          sealer: staticKeySealer,
          snapshotFilePath: snapFile,
          offlineAuthTtlMs: 4 * 60 * 60 * 1000,
          installSalt: 'salt_p5',
          nowFn: () => nowMs,
        });

        const user = makeProUser(new Date(nowMs + 7 * 86_400_000).toISOString());
        const token = makeSignedTokenForNow(user, nowMs, 12 * 3600, 'dev_p5');

        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ user, deviceId: 'dev_p5' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
          })) as typeof fetch;

        await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p5' });
        const copiedBlobBeforeLogout = fs.readFileSync(snapFile);
        const genBefore = getOfflineAuthDiagnostics().logoutGeneration;

        // Explicit logout increments logoutGeneration and wipes disk file
        await revokeOfflineAuthSession({ token, incrementGeneration: true });
        assert.equal(getOfflineAuthDiagnostics().logoutGeneration, genBefore + 1);
        assert.equal(fs.existsSync(snapFile), false);

        // Attacker restores copied sealed blob back onto disk and goes offline
        fs.writeFileSync(snapFile, copiedBlobBeforeLogout);
        nowMs += 60 * 1000;
        globalThis.fetch = (async () => {
          throw new TypeError('Offline');
        }) as typeof fetch;

        const replayRes = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p5' });
        assert.equal(
          replayRes.user,
          null,
          'Replayed pre-logout sealed blob MUST be rejected by logoutGeneration mismatch'
        );
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });

  it('Pillar 6 (Anti-Clock-Rollback Anomaly Detection): rolling wall clock backward disables offline paid grace and restores only after fresh online verify', async () => {
    await withCloudEnv(async () => {
      const sealer = makeMockAesSealer();
      let nowMs = Date.parse('2026-12-27T10:00:00.000Z');

      configureOfflineAuthRuntime({
        sealer,
        offlineAuthTtlMs: 12 * 60 * 60 * 1000,
        clockRollbackToleranceMs: 60 * 1000, // 1 min tolerance
        installSalt: 'salt_p6',
        nowFn: () => nowMs,
      });

      const user = makeProUser(new Date(nowMs + 5 * 60 * 60 * 1000).toISOString());
      const token = makeSignedTokenForNow(user, nowMs, 24 * 3600, 'dev_p6');

      // 1. Online verify at T0 (10:00)
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ user, deviceId: 'dev_p6' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
        })) as typeof fetch;
      await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p6' });

      // 2. Normal offline check at T0 + 1h (11:00) -> Pro paid grace still works
      nowMs += 60 * 60 * 1000;
      globalThis.fetch = (async () => {
        throw new TypeError('Offline');
      }) as typeof fetch;
      const normalOffline = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p6' });
      assert.equal(normalOffline.offlineMode, true);
      assert.equal(normalOffline.clockAnomalyDetected, false);
      assert.equal(normalOffline.user?.planTier, 'pro');

      // 3. User rolls system clock BACKWARD by 3 hours (to 08:00 < lastServerUtcMs & maxObservedWallClockMs)
      nowMs -= 3 * 60 * 60 * 1000;
      const rollbackOffline = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p6' });
      assert.equal(rollbackOffline.offlineMode, true);
      assert.equal(rollbackOffline.clockAnomalyDetected, true, 'Clock rollback must be flagged');
      assert.equal(rollbackOffline.offlinePaidGraceDisabled, true, 'Offline paid grace must be disabled');
      assert.equal(
        rollbackOffline.user?.planTier,
        'free',
        'Clock rollback anomaly MUST downgrade offline paid tier to free'
      );

      // 4. Online reconnect with authoritative server clock (11:05) clears anomaly and restores Pro
      nowMs = Date.parse('2026-12-27T11:05:00.000Z');
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ user, deviceId: 'dev_p6' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
        })) as typeof fetch;
      const onlineRecovered = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_p6' });
      assert.equal(onlineRecovered.offlineMode, false);
      assert.equal(onlineRecovered.user?.planTier, 'pro');
      assert.equal(getOfflineAuthDiagnostics().clockRollbackDetected, false);
    });
  });

  it('Documents Wave 2A C1 (loopback sealer bridge) and C4 (same-UID process.env / pipe boundary) specification comments in offline-auth.server.ts', () => {
    const src = fs.readFileSync(
      path.join(REPO_ROOT, 'src/lib/auth/offline-auth.server.ts'),
      'utf8'
    );
    assert.match(src, /\[C1\][\s\S]*127\.0\.0\.1[\s\S]*timingSafeEqual[\s\S]*Origin[\s\S]*16 KB/);
    assert.match(src, /\[C4\][\s\S]*process\.env[\s\S]*pipe/);
  });
});
