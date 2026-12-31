import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import * as sharedAuth from '../src/lib/shared-auth-core.ts';
import * as authCrypto from '../src/lib/auth/auth-crypto.server.ts';
import * as adminTotp from '../src/lib/admin-totp.server.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function countLines(relPath: string): number {
  return readFile(relPath).split(/\r?\n/).length;
}

describe('Đợt Fix 15 — Modular Decomposition (T1-03) & Shared Auth Core (T1-06)', () => {
  it('T1-03: reduces line counts of DictationPlayerStudio, exam-tutor route, and auth-db.server below strict caps', () => {
    const dictationLines = countLines('src/components/dictation/DictationPlayerStudio.tsx');
    const tutorLines = countLines('src/app/api/exam-tutor/route.ts');
    const authDbLines = countLines('src/lib/auth-db.server.ts');

    assert.ok(
      dictationLines < 1150,
      `Expected DictationPlayerStudio.tsx < 1150 lines, got ${dictationLines}`
    );
    assert.ok(
      tutorLines < 850,
      `Expected src/app/api/exam-tutor/route.ts < 850 lines, got ${tutorLines}`
    );
    assert.ok(
      authDbLines < 1050,
      `Expected src/lib/auth-db.server.ts < 1050 lines, got ${authDbLines}`
    );
  });

  it('T1-03: verifies all modular subdirectories exist with 0 explicit `any` and 0 `@ts-ignore`', () => {
    const requiredFiles = [
      'src/lib/shared-auth-core.ts',
      'src/lib/auth/auth-types.ts',
      'src/lib/auth/auth-storage.server.ts',
      'src/lib/auth/d1-client.server.ts',
      'src/lib/auth/local-auth-db.server.ts',
      'src/lib/auth/offline-auth.server.ts',
      'src/lib/auth/cloud-gateway.server.ts',
      'src/lib/auth/distributed-rate-limit.server.ts',
      'src/lib/auth/auth-crypto.server.ts',
      'src/lib/auth/auth-devices.server.ts',
      'src/lib/auth/auth-progress.server.ts',
      'src/lib/exam-tutor/tutor-prompt.server.ts',
      'src/lib/exam-tutor/tutor-stream.server.ts',
      'src/lib/exam-tutor/tutor-offline.server.ts',
      'src/components/dictation/studio/dictation-studio-types.ts',
      'src/components/dictation/studio/useYouTubeDictationPlayer.ts',
      'src/components/dictation/studio/useVietsubPipeline.ts',
      'src/components/dictation/studio/DictationHeaderBar.tsx',
      'src/components/dictation/studio/DictationTypingArea.tsx',
      'src/components/dictation/studio/DictationTranscriptDrawer.tsx',
      'src/lib/auth-db.server.ts',
      'src/app/api/exam-tutor/route.ts',
      'src/components/dictation/DictationPlayerStudio.tsx',
    ];

    const forbiddenAnyRegex = /(?::\s*any\b|\bas\s+any\b|<any>)/;
    const forbiddenTsIgnoreRegex = /@ts-(?:ignore|nocheck)/;

    for (const rel of requiredFiles) {
      const abs = path.join(REPO_ROOT, rel);
      assert.ok(fs.existsSync(abs), `Missing required modular file: ${rel}`);
      const content = fs.readFileSync(abs, 'utf8');
      assert.equal(
        forbiddenAnyRegex.test(content),
        false,
        `File ${rel} must not use explicit 'any'`
      );
      assert.equal(
        forbiddenTsIgnoreRegex.test(content),
        false,
        `File ${rel} must not use @ts-ignore / @ts-nocheck`
      );
    }
  });

  it('T1-06: shared-auth-core.ts has 0 node:* imports and is directly imported by both Next.js auth & Cloudflare D1 Worker', () => {
    const sharedCoreSrc = readFile('src/lib/shared-auth-core.ts');
    assert.equal(
      /from\s+['"]node:/.test(sharedCoreSrc),
      false,
      'shared-auth-core.ts must NEVER import any node:* built-in module'
    );
    assert.equal(
      /\bBuffer\./.test(sharedCoreSrc),
      false,
      'shared-auth-core.ts must be 100% Web-standard (no Node Buffer usage)'
    );

    const authCryptoSrc = readFile('src/lib/auth/auth-crypto.server.ts');
    assert.ok(
      authCryptoSrc.includes("from '../shared-auth-core.ts'"),
      'Next.js auth-crypto.server.ts must import directly from shared-auth-core.ts'
    );

    const d1WorkerSrc = readFile('cloudflare/d1-worker/src/index.ts');
    assert.ok(
      d1WorkerSrc.includes("from '../../../src/lib/shared-auth-core.ts'"),
      'Cloudflare D1 Worker must import directly from shared-auth-core.ts'
    );
  });

  it('T1-06: PBKDF2-SHA256 hash/verify works in Web Crypto AND verifies synchronously in Node auth-crypto alongside legacy scrypt$', async () => {
    const pbkdf2Hash = await sharedAuth.hashPasswordPbkdf2('WordNest@SuperSecret99', 20_000);
    assert.ok(pbkdf2Hash.startsWith('pbkdf2_sha256$20000$'));

    // Web Crypto verify
    assert.equal(await sharedAuth.verifyPasswordPbkdf2('WordNest@SuperSecret99', pbkdf2Hash), true);
    assert.equal(await sharedAuth.verifyPasswordPbkdf2('WrongPassword!', pbkdf2Hash), false);
    assert.equal(await sharedAuth.verifyPasswordPbkdf2('WordNest@SuperSecret99', 'invalid$hash'), false);

    // Cross-runtime: Node auth-crypto verifies PBKDF2 hash created by shared-auth-core / D1 Worker
    assert.equal(authCrypto.verifyPassword('WordNest@SuperSecret99', pbkdf2Hash), true);
    assert.equal(authCrypto.verifyPassword('WrongPassword!', pbkdf2Hash), false);

    // Legacy Node scrypt$ remains 100% supported
    const scryptHash = authCrypto.hashPassword('LegacyUserPass!2026');
    assert.ok(scryptHash.startsWith('scrypt$'));
    assert.equal(authCrypto.verifyPassword('LegacyUserPass!2026', scryptHash), true);
    assert.equal(authCrypto.verifyPassword('WrongPass', scryptHash), false);
  });

  it('T1-06: HMAC-SHA256 session tokens (wn1.<payload>.<sig> & legacy <payload>.<sig>) are cross-compatible between Web Crypto and Node, rejecting tamper/expiry', async () => {
    const secret = 'super-strong-shared-secret-at-least-32-chars!!';
    const sampleHash = await sharedAuth.hashPasswordPbkdf2('Pass#1234', 15_000);

    // Password version fingerprint must match byte-for-byte between Web Crypto & Node
    const webPv = await sharedAuth.computePasswordVersionAsync(sampleHash);
    const nodePv = authCrypto.computePasswordVersion(sampleHash);
    assert.equal(webPv, nodePv);
    assert.equal(webPv.length, 12);

    const expFuture = Math.floor(Date.now() / 1000) + 3600;
    const wn1Token = await sharedAuth.signSessionTokenAsync(
      {
        uid: 'usr_123',
        u: 'minhanh',
        role: 'learner',
        pv: webPv,
        did: 'dev_abc999',
        exp: expFuture,
      },
      secret,
      { versioned: true }
    );
    assert.ok(wn1Token.startsWith('wn1.'));

    // Verify in shared-auth-core (Web Crypto)
    const webVerified = await sharedAuth.verifySessionTokenAsync(wn1Token, secret);
    assert.ok(webVerified);
    assert.equal(webVerified.uid, 'usr_123');
    assert.equal(webVerified.pv, webPv);
    assert.equal(webVerified.did, 'dev_abc999');

    // Verify the exact same wn1. token in Node auth-crypto
    const nodeVerified = authCrypto.verifySessionTokenWithSecret(wn1Token, secret);
    assert.ok(nodeVerified);
    assert.equal(nodeVerified.uid, 'usr_123');
    assert.equal(nodeVerified.pv, webPv);
    assert.equal(nodeVerified.did, 'dev_abc999');

    // Tamper & downgrade & wrong secret & expiry rejection
    const withoutPrefix = wn1Token.slice('wn1.'.length);
    assert.equal(await sharedAuth.verifySessionTokenAsync(withoutPrefix, secret), null);
    assert.equal(await sharedAuth.verifySessionTokenAsync(`${wn1Token}x`, secret), null);
    assert.equal(await sharedAuth.verifySessionTokenAsync(wn1Token, 'wrong-secret'), null);

    const expiredToken = await sharedAuth.signSessionTokenAsync(
      {
        uid: 'usr_123',
        u: 'minhanh',
        role: 'learner',
        exp: Math.floor(Date.now() / 1000) - 10,
      },
      secret
    );
    assert.equal(await sharedAuth.verifySessionTokenAsync(expiredToken, secret), null);

    // Legacy 2-part Node token verifies cleanly in Web Crypto shared-auth-core
    const nodeLegacyToken = authCrypto.createSessionTokenWithSecret(
      {
        id: 'usr_admin',
        username: 'admin',
        displayName: 'Admin',
        role: 'admin',
        passwordHash: sampleHash,
        disabled: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      secret,
      3600,
      'dev_node_1'
    );
    const verifiedLegacyByWeb = await sharedAuth.verifySessionTokenAsync(nodeLegacyToken, secret);
    assert.ok(verifiedLegacyByWeb);
    assert.equal(verifiedLegacyByWeb.uid, 'usr_admin');
    assert.equal(verifiedLegacyByWeb.pv, webPv);
    assert.equal(verifiedLegacyByWeb.did, 'dev_node_1');
  });

  it('T1-06: RFC 6238 TOTP, Base32, Recovery PBKDF2, Constant-Time Compare & AES-256-GCM match across runtimes', async () => {
    // RFC 6238 SHA-1 official test vectors
    const asciiBytes = new TextEncoder().encode('12345678901234567890');
    const rfcSecret = sharedAuth.encodeBase32(asciiBytes);
    assert.equal(rfcSecret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    assert.deepEqual(sharedAuth.decodeBase32(rfcSecret), asciiBytes);

    assert.equal(await sharedAuth.generateTotpCodeAsync(rfcSecret, 59 * 1000), '287082');
    assert.equal(await sharedAuth.generateTotpCodeAsync(rfcSecret, 1111111109 * 1000), '081804');
    // Byte-for-byte parity with Node admin-totp.server.ts
    assert.equal(
      await sharedAuth.generateTotpCodeAsync(rfcSecret, 1_760_000_000_000),
      adminTotp.generateTotpCode(rfcSecret, 1_760_000_000_000)
    );

    const uri = sharedAuth.buildOtpAuthUri('admin', rfcSecret, 'WordNest Admin');
    assert.ok(uri.startsWith('otpauth://totp/WordNest%20Admin:admin?secret=GEZDGNBVGY3TQOJQ'));

    // ±1 step clock skew & replay guard
    const nowMs = 1_760_000_000_000;
    const prevCode = await sharedAuth.generateTotpCodeAsync(rfcSecret, nowMs - 30_000);
    const farCode = await sharedAuth.generateTotpCodeAsync(rfcSecret, nowMs - 120_000);
    const replayMap = new Map<string, number>();

    const okPrev = await sharedAuth.verifyTotpCodeAsync(rfcSecret, prevCode, {
      nowMs,
      replayMap,
      userIdForReplayGuard: 'usr_admin',
    });
    assert.equal(okPrev.valid, true);

    const replayFail = await sharedAuth.verifyTotpCodeAsync(rfcSecret, prevCode, {
      nowMs,
      replayMap,
      userIdForReplayGuard: 'usr_admin',
    });
    assert.equal(replayFail.valid, false);
    assert.equal(replayFail.replayed, true);

    const farFail = await sharedAuth.verifyTotpCodeAsync(rfcSecret, farCode, { nowMs });
    assert.equal(farFail.valid, false);

    // Recovery code PBKDF2
    const recHash = await sharedAuth.hashRecoveryCodePbkdf2('AB34-CD56', 15_000);
    assert.ok(recHash.startsWith('rec_pbkdf2$15000$'));
    assert.equal(await sharedAuth.verifyRecoveryCodePbkdf2('ab34cd56', recHash), true);
    assert.equal(await sharedAuth.verifyRecoveryCodePbkdf2('ZZZZ-9999', recHash), false);

    // Constant-time compare
    assert.equal(sharedAuth.constantTimeEqualStrings('alpha-123', 'alpha-123'), true);
    assert.equal(sharedAuth.constantTimeEqualStrings('alpha-123', 'alpha-124'), false);
    assert.equal(sharedAuth.constantTimeEqualStrings('short', 'longer'), false);

    // AES-256-GCM cross-runtime interoperability (Web Crypto <-> Node crypto)
    const keyMaterial = 'wordnest-rotation-key-2026-secret';
    const webCipher = await sharedAuth.encryptSecretAtRestWeb('AIzaSyCrossRuntimeSecretKey123', keyMaterial);
    assert.ok(webCipher.startsWith('enc:v1:'));
    assert.equal(
      authCrypto.decryptSecretWithMaterials(webCipher, [keyMaterial]),
      'AIzaSyCrossRuntimeSecretKey123'
    );

    const nodeCipher = authCrypto.encryptSecretWithMaterials('TOTP_SECRET_BASE32_VALUE', [keyMaterial]);
    assert.equal(
      await sharedAuth.decryptSecretAtRestWeb(nodeCipher, [keyMaterial]),
      'TOTP_SECRET_BASE32_VALUE'
    );

    // Shared normalizers & public user projection (never leaks secrets)
    assert.equal(sharedAuth.normalizeUsername('  MinhAnh_99  '), 'minhanh_99');
    assert.equal(sharedAuth.normalizeEmail('  User@WordNest.VN '), 'user@wordnest.vn');
    const pub = sharedAuth.toPublicAuthUser({
      id: 'u1',
      username: 'admin',
      displayName: 'Admin',
      role: 'admin',
      disabled: false,
      totpEnabled: true,
      totpSecret: 'SUPER_SECRET',
      totpRecoveryHashes: ['h1', 'h2'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }) as unknown as Record<string, unknown>;
    assert.equal(pub.totpEnabled, true);
    assert.equal(pub.totpRecoveryCount, 2);
    assert.equal('totpSecret' in pub, false);
    assert.equal('totpRecoveryHashes' in pub, false);
  });
});
