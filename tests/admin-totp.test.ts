import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-admin-2fa-test-'));
const dbFile = path.join(tmpDir, 'auth-db.json');

process.env.WORDNEST_AUTH_DB_PATH = dbFile;
delete process.env.WORDNEST_D1_WORKER_URL;
delete process.env.WORDNEST_D1_API_SECRET;
delete process.env.WORDNEST_ADMIN_PASSWORD;

const totp = await import('../src/lib/admin-totp.server.ts');
const authDb = await import('../src/lib/auth-db.server.ts');

describe('Admin-Only TOTP 2FA (RFC 6238 Authenticator & Recovery Codes)', () => {
  before(() => {
    if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
  });

  after(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('matches official RFC 6238 SHA-1 test vector for Google Authenticator compatibility', () => {
    // RFC 6238 test secret ASCII "12345678901234567890" -> Base32 GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
    const rfcSecret = totp.encodeBase32(Buffer.from('12345678901234567890', 'ascii'));
    assert.equal(rfcSecret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    // At t = 59s, RFC 6238 8-digit SHA1 value is 94287082 -> 6-digit is 287082
    assert.equal(totp.generateTotpCode(rfcSecret, 59 * 1000), '287082');
    // At t = 1111111109s, RFC 6238 8-digit SHA1 value is 07081804 -> 6-digit is 081804
    assert.equal(totp.generateTotpCode(rfcSecret, 1111111109 * 1000), '081804');
  });

  it('verifies ±1 step clock skew, blocks replays, and generates offline QR data URL', async () => {
    const secret = totp.generateTotpSecret();
    assert.equal(secret.length, 32);

    const uri = totp.buildOtpAuthUri('admin', secret, 'WordNest Admin');
    assert.ok(uri.startsWith('otpauth://totp/WordNest%20Admin:admin?secret='));

    const qr = await totp.generateTotpQrDataUrl(uri);
    assert.ok(qr.startsWith('data:image/png;base64,'));

    const nowMs = 1_760_000_000_000;
    const currentCode = totp.generateTotpCode(secret, nowMs);
    const prevStepCode = totp.generateTotpCode(secret, nowMs - 30_000);
    const farOldCode = totp.generateTotpCode(secret, nowMs - 120_000);

    // Previous 30s step succeeds within ±1 window
    assert.equal(totp.verifyTotpCode(secret, prevStepCode, { nowMs }).valid, true);
    // 120s old fails
    assert.equal(totp.verifyTotpCode(secret, farOldCode, { nowMs }).valid, false);

    // Replay guard blocks immediate reuse of the exact same step
    const first = totp.verifyTotpCode(secret, currentCode, {
      nowMs,
      userIdForReplayGuard: 'usr_admin_replay',
    });
    assert.equal(first.valid, true);
    const second = totp.verifyTotpCode(secret, currentCode, {
      nowMs,
      userIdForReplayGuard: 'usr_admin_replay',
    });
    assert.equal(second.valid, false);
    assert.equal(second.replayed, true);
    totp.clearTotpReplayGuard('usr_admin_replay');
  });

  it('generates and consumes single-use backup recovery codes safely', () => {
    const codes = totp.generateRecoveryCodes(8);
    assert.equal(codes.length, 8);
    assert.ok(codes.every((c) => /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(c)));

    const hashes = codes.map((c) => totp.hashRecoveryCode(c));
    // Valid match (case-insensitive & hyphen-optional)
    const firstUse = totp.verifyAndConsumeRecoveryCode(codes[2].toLowerCase().replace('-', ''), hashes);
    assert.equal(firstUse.valid, true);
    assert.equal(firstUse.remainingHashes.length, 7);

    // Reusing the consumed recovery code fails
    const reuse = totp.verifyAndConsumeRecoveryCode(codes[2], firstUse.remainingHashes);
    assert.equal(reuse.valid, false);
    assert.equal(reuse.remainingHashes.length, 7);
  });

  it('persists Admin-only 2FA without leaking secrets and blocks learners from enabling 2FA', async () => {
    const admin = await authDb.dbFindUserByUsername('admin');
    const learner = await authDb.dbFindUserByUsername('hocvien1');
    assert.ok(admin && learner);

    // Learners must NEVER be allowed to enable Admin 2FA
    await assert.rejects(
      () =>
        authDb.dbEnableAdminTotp({
          userId: learner.id,
          actor: 'admin',
          secret: totp.generateTotpSecret(),
          recoveryHashes: [],
        }),
      /Chỉ tài khoản Quản trị viên/
    );

    const secret = totp.generateTotpSecret();
    const hashes = totp.generateRecoveryCodes(8).map((c) => totp.hashRecoveryCode(c));
    const enabled = await authDb.dbEnableAdminTotp({
      userId: admin.id,
      actor: 'admin',
      secret,
      recoveryHashes: hashes,
    });
    assert.equal(enabled.totpEnabled, true);

    // Public user projection must NEVER expose totpSecret or totpRecoveryHashes
    const pub = authDb.toPublicUser(enabled) as unknown as Record<string, unknown>;
    assert.equal(pub.totpEnabled, true);
    assert.equal(pub.totpRecoveryCount, 8);
    assert.equal('totpSecret' in pub, false);
    assert.equal('totpRecoveryHashes' in pub, false);

    // Signed challenge & setup tokens reject tampering
    const challengeToken = authDb.createTwoFactorChallengeToken(enabled, true);
    const verifiedChallenge = authDb.verifyTwoFactorChallengeToken(challengeToken);
    assert.ok(verifiedChallenge);
    assert.equal(verifiedChallenge.uid, admin.id);
    assert.equal(authDb.verifyTwoFactorChallengeToken(`${challengeToken}tamper`), null);

    const setupToken = authDb.createTwoFactorSetupToken(enabled, secret);
    const verifiedSetup = authDb.verifyTwoFactorSetupToken(setupToken);
    assert.ok(verifiedSetup);
    assert.equal(verifiedSetup.secret, secret);

    // Disable cleanly
    const disabled = await authDb.dbDisableAdminTotp({ userId: admin.id, actor: 'admin' });
    assert.equal(disabled.totpEnabled, false);
    assert.equal(disabled.totpSecret, null);
    assert.equal(authDb.toPublicUser(disabled).totpEnabled, false);
  });
});
