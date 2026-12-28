import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const require = createRequire(import.meta.url);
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

const { createOfflineSealerBridge } = require(
  path.join(REPO_ROOT, 'electron', 'offline-sealer-bridge.js')
);
const {
  BOOTSTRAP_SYMBOL,
  installOneTimeBootstrapClosure,
} = require(path.join(REPO_ROOT, 'electron', 'standalone-bootstrap.cjs'));

const {
  DEFAULT_OFFLINE_IDENTITY_TTL_MS,
  DEFAULT_OFFLINE_PAID_GRACE_TTL_MS,
  DEFAULT_RAM_OFFLINE_GRACE_MS,
  cloudGatewayGetMeDetailed,
  configureOfflineAuthRuntime,
  getOfflineAuthDiagnostics,
  resetOfflineAuthRuntimeForTests,
  revokeOfflineAuthSession,
} = (await import(
  '../src/lib/auth/auth-storage.server.ts'
)) as typeof import('../src/lib/auth/auth-storage.server.ts');
const { createSessionTokenWithSecret } = (await import(
  '../src/lib/auth/auth-crypto.server.ts'
)) as typeof import('../src/lib/auth/auth-crypto.server.ts');
import type { PublicAuthUser } from '../src/lib/auth/auth-types.ts';

const CLOUD_URL = 'https://cloud-bridge-e2e.test';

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
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
      decipher.setAuthTag(buf.subarray(12, 28));
      return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
    },
  };
}

function makeProUser(planExpiresAt: string | null): PublicAuthUser {
  const created = '2026-12-01T00:00:00.000Z';
  return {
    id: 'usr_e2e_1',
    username: 'e2e_pro',
    displayName: 'E2E Pro',
    role: 'learner',
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpRecoveryCount: 0,
    email: 'e2e@wordnest.vn',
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

function makeSignedTokenForNow(user: PublicAuthUser, nowMs: number, ttlSec: number, deviceId: string): string {
  const realNow = Date.now;
  Date.now = () => nowMs;
  try {
    return createSessionTokenWithSecret(user, 'worker_secret_e2e_test', ttlSec, deviceId);
  } finally {
    Date.now = realNow;
  }
}

async function withCloudEnv<T>(fn: () => Promise<T>): Promise<T> {
  const saved = {
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
    WORDNEST_INSTALL_SALT: process.env.WORDNEST_INSTALL_SALT,
  };
  const origFetch = globalThis.fetch;
  process.env.WORDNEST_CLOUD_URL = CLOUD_URL;
  delete process.env.WORDNEST_AUTH_MODE;
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  delete process.env.WORDNEST_INSTALL_SALT;
  resetOfflineAuthRuntimeForTests();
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

describe('W2A-S1: Offline Auth Bridge E2E (Loopback Sealer, D6 TTLs, Restart & Replay)', () => {
  it('verifies D6 defaults (7d identity, 72h paid grace, 5m RAM fallback) and enforces paid grace vs identity TTL over real loopback bridge', async () => {
    assert.equal(DEFAULT_OFFLINE_IDENTITY_TTL_MS, 7 * 24 * 60 * 60 * 1000);
    assert.equal(DEFAULT_OFFLINE_PAID_GRACE_TTL_MS, 72 * 60 * 60 * 1000);
    assert.equal(DEFAULT_RAM_OFFLINE_GRACE_MS, 5 * 60 * 1000);

    await withCloudEnv(async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-e2e-d6-'));
      const snapPath = path.join(tmpDir, 'offline-auth-snapshot.enc');
      const metaPath = path.join(tmpDir, 'offline-auth-meta.enc');
      const bridge = createOfflineSealerBridge({
        safeStorage: createMockStrongSafeStorage(),
        snapshotPath: snapPath,
      });

      let nowMs = Date.parse('2026-12-28T00:00:00.000Z');
      try {
        await bridge.start();
        const bootstrap = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: bootstrap.url, token: bootstrap.token });

        configureOfflineAuthRuntime({
          snapshotFilePath: snapPath,
          metaFilePath: metaPath,
          installSalt: 'e2e_salt_d6',
          nowFn: () => nowMs,
        });

        const diag = getOfflineAuthDiagnostics();
        assert.equal(diag.offlineAuthTtlMs, 7 * 24 * 60 * 60 * 1000);
        assert.equal(diag.offlinePaidGraceTtlMs, 72 * 60 * 60 * 1000);
        assert.equal(diag.ramOfflineGraceMs, 5 * 60 * 1000);

        const user = makeProUser(new Date(nowMs + 30 * 86_400_000).toISOString());
        const token = makeSignedTokenForNow(user, nowMs, 14 * 86_400, 'dev_e2e_1');

        // Online verify -> seals snapshot & meta through real loopback bridge
        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ user, deviceId: 'dev_e2e_1' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
          })) as typeof fetch;

        const onlineRes = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_e2e_1' });
        assert.equal(onlineRes.user?.id, user.id);
        assert.equal(onlineRes.offlineMode, false);
        assert.equal(fs.existsSync(snapPath), true);
        assert.equal(fs.existsSync(metaPath), true);
        // One-time bootstrap symbol was consumed and deleted!
        assert.equal((globalThis as Record<symbol, unknown>)[BOOTSTRAP_SYMBOL], undefined);

        // Go offline -> simulate Worker unreachable
        globalThis.fetch = (async () => {
          throw new TypeError('Offline');
        }) as typeof fetch;

        // T + 48h (< 72h paid grace) -> Pro stays active offline
        nowMs += 48 * 60 * 60 * 1000;
        const at48h = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_e2e_1' });
        assert.equal(at48h.offlineMode, true);
        assert.equal(at48h.user?.planTier, 'pro');
        assert.equal(at48h.offlinePaidGraceDisabled, false);

        // T + 80h (> 72h paid grace, < 7d identity) -> Identity stays active, paid tier downgrades to free
        nowMs += 32 * 60 * 60 * 1000;
        const at80h = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_e2e_1' });
        assert.equal(at80h.offlineMode, true);
        assert.equal(at80h.user?.id, user.id);
        assert.equal(at80h.user?.planTier, 'free');
        assert.equal(at80h.offlinePaidGraceDisabled, true);

        // T + 8 days (> 7d identity TTL) -> Fails closed (user: null)
        nowMs += 5 * 24 * 60 * 60 * 1000;
        const at8d = await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_e2e_1' });
        assert.equal(at8d.user, null);
      } finally {
        await bridge.close();
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });

  it('persists across child restart, blocks single-file post-logout replay via sealed meta, and cleans up corrupt 422 snapshots', async () => {
    await withCloudEnv(async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-e2e-restart-'));
      const snapPath = path.join(tmpDir, 'offline-auth-snapshot.enc');
      const metaPath = path.join(tmpDir, 'offline-auth-meta.enc');
      const bridge = createOfflineSealerBridge({
        safeStorage: createMockStrongSafeStorage(),
        snapshotPath: snapPath,
      });

      let nowMs = Date.parse('2026-12-28T00:00:00.000Z');
      try {
        await bridge.start();
        const boot1 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot1.url, token: boot1.token });
        configureOfflineAuthRuntime({
          snapshotFilePath: snapPath,
          metaFilePath: metaPath,
          installSalt: 'e2e_salt_restart',
          nowFn: () => nowMs,
        });

        const user = makeProUser(new Date(nowMs + 30 * 86_400_000).toISOString());
        const token = makeSignedTokenForNow(user, nowMs, 14 * 86_400, 'dev_restart');

        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ user, deviceId: 'dev_restart' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
          })) as typeof fetch;

        await cloudGatewayGetMeDetailed(token, { expectedDeviceId: 'dev_restart' });
        const copiedSnapBeforeLogout = fs.readFileSync(snapPath);

        // Simulate child restart: reset RAM runtime, rotate bridge token, re-bootstrap
        resetOfflineAuthRuntimeForTests();
        const boot2 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot2.url, token: boot2.token });
        configureOfflineAuthRuntime({
          snapshotFilePath: snapPath,
          metaFilePath: metaPath,
          installSalt: 'e2e_salt_restart',
          nowFn: () => nowMs,
        });

        nowMs += 60_000;
        globalThis.fetch = (async () => {
          throw new TypeError('Offline');
        }) as typeof fetch;

        // Hydrates offline session cleanly from disk via loopback bridge
        const afterRestart = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_restart',
        });
        assert.equal(afterRestart.offlineMode, true);
        assert.equal(afterRestart.user?.id, user.id);

        // Logout -> unlinks snapshot and persists bumped logoutGeneration in offline-auth-meta.enc
        const revRes = await revokeOfflineAuthSession({ token, incrementGeneration: true });
        assert.equal(revRes.localRevoked, true);
        assert.equal(revRes.bridgeCleared, true);
        assert.equal(fs.existsSync(snapPath), false);

        // Simulate another restart + attacker restoring ONLY old snapshot.enc (single-file replay)
        resetOfflineAuthRuntimeForTests();
        const boot3 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot3.url, token: boot3.token });
        configureOfflineAuthRuntime({
          snapshotFilePath: snapPath,
          metaFilePath: metaPath,
          installSalt: 'e2e_salt_restart',
          nowFn: () => nowMs,
        });
        fs.writeFileSync(snapPath, copiedSnapBeforeLogout);

        const replayRes = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_restart',
        });
        assert.equal(
          replayRes.user,
          null,
          'Single-file post-logout replay MUST be rejected via sealed offline-auth-meta.enc'
        );

        // Corrupt ciphertext -> bridge returns 422 UNSEAL_FAILED, corrupt file unlinked, fail-closed
        fs.writeFileSync(snapPath, Buffer.from('corrupt-ciphertext-bytes-1234567890'));
        const corruptRes = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_restart',
        });
        assert.equal(corruptRes.user, null);
        assert.equal(fs.existsSync(snapPath), false, 'Corrupt snapshot file must be unlinked');
      } finally {
        await bridge.close();
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });

  it('restores authenticated installSalt from sealed meta on fresh child restart without explicit installSalt, stays fail-closed on missing/corrupt/explicit-mismatch meta, and rejects post-logout replay', async () => {
    await withCloudEnv(async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-e2e-random-salt-'));
      process.env.WORDNEST_DATA_DIR = tmpDir;
      const snapPath = path.join(tmpDir, 'offline-auth-snapshot.enc');
      const metaPath = path.join(tmpDir, 'offline-auth-meta.enc');
      const bridge = createOfflineSealerBridge({
        safeStorage: createMockStrongSafeStorage(),
        snapshotPath: snapPath,
      });

      let nowMs = Date.parse('2026-12-28T00:00:00.000Z');
      try {
        await bridge.start();

        // Child 1: no WORDNEST_INSTALL_SALT, no explicit installSalt in configureOfflineAuthRuntime
        const boot1 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot1.url, token: boot1.token });
        configureOfflineAuthRuntime({ nowFn: () => nowMs });
        const salt1 = getOfflineAuthDiagnostics().installSalt;
        assert.ok(salt1.length >= 16);

        const user = makeProUser(new Date(nowMs + 30 * 86_400_000).toISOString());
        const token = makeSignedTokenForNow(user, nowMs, 14 * 86_400, 'dev_rand_salt');

        globalThis.fetch = (async () =>
          new Response(JSON.stringify({ user, deviceId: 'dev_rand_salt' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', Date: new Date(nowMs).toUTCString() },
          })) as typeof fetch;

        const onlineRes = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_rand_salt',
        });
        assert.equal(onlineRes.user?.id, user.id);
        assert.equal(onlineRes.offlineMode, false);
        assert.equal(fs.existsSync(snapPath), true);
        assert.equal(fs.existsSync(metaPath), true);

        const copiedSnap = fs.readFileSync(snapPath);
        const copiedMeta = fs.readFileSync(metaPath);

        // Go offline
        nowMs += 60_000;
        globalThis.fetch = (async () => {
          throw new TypeError('Offline');
        }) as typeof fetch;

        // Child 2: fresh runtime/child with a fresh random salt and NO explicit installSalt
        resetOfflineAuthRuntimeForTests();
        const boot2 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot2.url, token: boot2.token });
        configureOfflineAuthRuntime({ nowFn: () => nowMs });
        const salt2Initial = getOfflineAuthDiagnostics().installSalt;
        assert.notEqual(
          salt2Initial,
          salt1,
          'Fresh child process must start with a fresh random installSalt'
        );

        const restoredRes = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_rand_salt',
        });
        assert.equal(restoredRes.offlineMode, true);
        assert.equal(restoredRes.user?.id, user.id);
        assert.equal(
          getOfflineAuthDiagnostics().installSalt,
          salt1,
          'Authenticated installSalt must be restored from sealed metadata'
        );

        // Child 3: missing metadata MUST NOT trust snapshot and MUST keep current random salt
        resetOfflineAuthRuntimeForTests();
        const boot3 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot3.url, token: boot3.token });
        configureOfflineAuthRuntime({ nowFn: () => nowMs });
        const salt3Initial = getOfflineAuthDiagnostics().installSalt;
        fs.unlinkSync(metaPath);

        const missingMetaRes = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_rand_salt',
        });
        assert.equal(missingMetaRes.user, null, 'Missing metadata must fail closed');
        assert.equal(
          getOfflineAuthDiagnostics().installSalt,
          salt3Initial,
          'Missing metadata must keep current random installSalt'
        );

        // Child 4: corrupt metadata MUST NOT trust snapshot and MUST keep current random salt
        resetOfflineAuthRuntimeForTests();
        const boot4 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot4.url, token: boot4.token });
        configureOfflineAuthRuntime({ nowFn: () => nowMs });
        const salt4Initial = getOfflineAuthDiagnostics().installSalt;
        fs.writeFileSync(metaPath, Buffer.from('corrupt-meta-ciphertext-bytes'));

        const corruptMetaRes = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_rand_salt',
        });
        assert.equal(corruptMetaRes.user, null, 'Corrupt metadata must fail closed');
        assert.equal(
          getOfflineAuthDiagnostics().installSalt,
          salt4Initial,
          'Corrupt metadata must keep current random installSalt'
        );

        // Restore valid sealed meta + snapshot for explicit-salt & post-logout replay checks
        fs.writeFileSync(metaPath, copiedMeta);
        fs.writeFileSync(snapPath, copiedSnap);

        // Child 5: explicitly configured installSalt via configureOfflineAuthRuntime MUST require equality
        resetOfflineAuthRuntimeForTests();
        const boot5 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot5.url, token: boot5.token });
        configureOfflineAuthRuntime({
          installSalt: 'explicit_runtime_salt_mismatch',
          nowFn: () => nowMs,
        });
        const explicitMismatchRes = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_rand_salt',
        });
        assert.equal(explicitMismatchRes.user, null);
        assert.equal(getOfflineAuthDiagnostics().installSalt, 'explicit_runtime_salt_mismatch');

        // Child 6: explicitly provided WORDNEST_INSTALL_SALT env MUST require equality
        process.env.WORDNEST_INSTALL_SALT = 'explicit_env_salt_mismatch';
        resetOfflineAuthRuntimeForTests();
        const boot6 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot6.url, token: boot6.token });
        configureOfflineAuthRuntime({ nowFn: () => nowMs });
        const envMismatchRes = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_rand_salt',
        });
        assert.equal(envMismatchRes.user, null);
        assert.equal(getOfflineAuthDiagnostics().installSalt, 'explicit_env_salt_mismatch');
        delete process.env.WORDNEST_INSTALL_SALT;

        // Child 7: logout on restarted child (no explicit installSalt) bumps logoutGeneration in meta
        resetOfflineAuthRuntimeForTests();
        const boot7 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot7.url, token: boot7.token });
        configureOfflineAuthRuntime({ nowFn: () => nowMs });
        const revRes = await revokeOfflineAuthSession({ token, incrementGeneration: true });
        assert.equal(revRes.localRevoked, true);
        assert.equal(revRes.bridgeCleared, true);
        assert.equal(fs.existsSync(snapPath), false);
        assert.equal(getOfflineAuthDiagnostics().installSalt, salt1);

        // Child 8: fresh random salt restart + attacker replays pre-logout snapshot -> MUST be rejected
        resetOfflineAuthRuntimeForTests();
        const boot8 = bridge.rotateToken();
        installOneTimeBootstrapClosure({ url: boot8.url, token: boot8.token });
        configureOfflineAuthRuntime({ nowFn: () => nowMs });
        fs.writeFileSync(snapPath, copiedSnap);

        const replayAfterLogoutRes = await cloudGatewayGetMeDetailed(token, {
          expectedDeviceId: 'dev_rand_salt',
        });
        assert.equal(
          replayAfterLogoutRes.user,
          null,
          'Post-logout snapshot replay MUST be rejected even with fresh random salt'
        );
      } finally {
        await bridge.close();
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });
});
