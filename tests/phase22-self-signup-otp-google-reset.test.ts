import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  computePasswordVersion,
  createSessionToken,
  dbFindUserByEmail,
  verifyPassword,
  verifySessionToken,
} from '../src/lib/auth-db.server.ts';
import {
  completeEmailRegistration,
  completePasswordResetByEmail,
  findOrCreateGoogleUser,
  generateUniqueUsernameFromEmail,
  isValidEmailAddress,
} from '../src/lib/auth-self-signup.server.ts';
import {
  commercialCreateOtp,
  commercialVerifyOtp,
  generateSixDigitOtp,
} from '../src/lib/commercial-db.server.ts';
import {
  buildWordNestOtpEmailHtml,
  checkAndRecordOtpSendRate,
  resetOtpRateBucketsForTests,
  sendWordNestOtpEmail,
} from '../src/lib/email-resend.server.ts';

test('Phase 22: Resend branded Vietnamese OTP email template, local preview & anti-spam rate limit', async () => {
  const tplReg = buildWordNestOtpEmailHtml({
    code: '482910',
    purpose: 'register',
    displayName: 'Minh Anh',
  });
  assert.match(tplReg.subject, /482910/);
  assert.match(tplReg.html, /WordNest/);
  assert.match(tplReg.html, /482910/);
  assert.match(tplReg.html, /10 phút/);

  const tplReset = buildWordNestOtpEmailHtml({
    code: '905112',
    purpose: 'reset_password',
  });
  assert.match(tplReset.subject, /đặt lại mật khẩu/i);
  assert.match(tplReset.html, /905112/);

  const prevResend = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  try {
    const devSend = await sendWordNestOtpEmail({
      to: 'test@wordnest.vn',
      code: '123456',
      purpose: 'register',
    });
    assert.equal(devSend.delivered, true);
    assert.equal(devSend.provider, 'local_dev_preview');
    assert.equal(devSend.devOtpPreview, '123456');
  } finally {
    if (prevResend !== undefined) process.env.RESEND_API_KEY = prevResend;
  }

  resetOtpRateBucketsForTests();
  for (let i = 0; i < 5; i++) {
    assert.equal(checkAndRecordOtpSendRate('ip:1.2.3.4').allowed, true);
  }
  const blocked = checkAndRecordOtpSendRate('ip:1.2.3.4');
  assert.equal(blocked.allowed, false);
  assert.ok((blocked.retryAfterSec || 0) > 0);
});

test('Phase 22: Email OTP self-signup, duplicate email guard, forgot password session revocation & Google OAuth linking', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-phase22-'));
  const prevDbPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';

  try {
    assert.equal(isValidEmailAddress('minh.anh@gmail.com'), true);
    assert.equal(isValidEmailAddress('invalid-email'), false);

    // 1. Self-signup via Email OTP
    const regOtp = generateSixDigitOtp();
    await commercialCreateOtp({ email: 'minhanh@gmail.com', purpose: 'register', code: regOtp });
    const regCheck = await commercialVerifyOtp({
      email: 'minhanh@gmail.com',
      purpose: 'register',
      code: regOtp,
    });
    assert.equal(regCheck.ok, true);

    const user1 = await completeEmailRegistration({
      email: 'minhanh@gmail.com',
      displayName: 'Nguyễn Minh Anh',
      password: 'MyFirstPassword123',
    });
    assert.equal(user1.email, 'minhanh@gmail.com');
    assert.equal(user1.emailVerified, true);
    assert.equal(user1.planTier, 'free');
    assert.equal(user1.role, 'learner');

    // Duplicate email registration must fail
    await assert.rejects(
      () =>
        completeEmailRegistration({
          email: 'MINHANH@gmail.com',
          displayName: 'Duplicate',
          password: 'AnotherPassword123',
        }),
      /Email này đã được đăng ký/
    );

    // Same email prefix on another domain generates unique username cleanly
    const nextUsername = await generateUniqueUsernameFromEmail('minhanh@outlook.com');
    assert.notEqual(nextUsername, user1.username);
    assert.match(nextUsername, /^minhanh_\d+$/);

    // 2. Forgot password revokes old session tokens immediately via passwordVersion (pv)
    const oldSessionToken = createSessionToken(user1, 3600);
    const oldPayload = verifySessionToken(oldSessionToken);
    assert.ok(oldPayload && oldPayload.pv === computePasswordVersion(user1.passwordHash));

    const resetOtp = generateSixDigitOtp();
    await commercialCreateOtp({
      email: 'minhanh@gmail.com',
      purpose: 'reset_password',
      code: resetOtp,
    });
    const resetVerify = await commercialVerifyOtp({
      email: 'minhanh@gmail.com',
      purpose: 'reset_password',
      code: resetOtp,
    });
    assert.equal(resetVerify.ok, true);

    const updated = await completePasswordResetByEmail({
      email: 'minhanh@gmail.com',
      newPassword: 'BrandNewPassword999',
    });
    assert.equal(verifyPassword('BrandNewPassword999', updated.passwordHash), true);
    assert.equal(verifyPassword('MyFirstPassword123', updated.passwordHash), false);
    assert.notEqual(
      oldPayload?.pv,
      computePasswordVersion(updated.passwordHash),
      'Old session pv MUST NOT match after password reset'
    );

    // 3. Google OAuth links existing email user without creating duplicate
    const linkedGoogle = await findOrCreateGoogleUser({
      googleSub: 'google_111222333',
      email: 'minhanh@gmail.com',
      displayName: 'Nguyễn Minh Anh',
    });
    assert.equal(linkedGoogle.isNewUser, false);
    assert.equal(linkedGoogle.user.id, user1.id);
    assert.equal(linkedGoogle.user.googleSub, 'google_111222333');

    // 4. Brand-new Google user creates verified learner automatically
    const brandNewGoogle = await findOrCreateGoogleUser({
      googleSub: 'google_999888777',
      email: 'quocbao.toeic@gmail.com',
      displayName: 'Trần Quốc Bảo',
    });
    assert.equal(brandNewGoogle.isNewUser, true);
    assert.equal(brandNewGoogle.user.email, 'quocbao.toeic@gmail.com');
    assert.equal(brandNewGoogle.user.planTier, 'free');

    const returningGoogle = await findOrCreateGoogleUser({
      googleSub: 'google_999888777',
      email: 'quocbao.toeic@gmail.com',
    });
    assert.equal(returningGoogle.isNewUser, false);
    assert.equal(returningGoogle.user.id, brandNewGoogle.user.id);

    const byEmail = await dbFindUserByEmail('quocbao.toeic@gmail.com');
    assert.equal(byEmail?.id, brandNewGoogle.user.id);
  } finally {
    if (prevDbPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevDbPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
