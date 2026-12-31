import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import robots from '../src/app/robots.ts';
import { getPublicAppOrigin, getPublicSiteOrigin } from '../src/lib/app-config.ts';
import { R2_ALLOWED_CORS_ORIGINS } from '../scripts/upload-media-to-r2.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('P7: Staging wrangler.toml PAYOS_RETURN_BASE_URL points to Staging Worker, not Next.js or Production', () => {
  const wranglerText = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/wrangler.toml'), 'utf8');
  const stagingBlock = wranglerText.slice(wranglerText.indexOf('[env.staging]'));
  const returnBaseMatch = stagingBlock.match(/PAYOS_RETURN_BASE_URL\s*=\s*"([^"]+)"/);
  assert.ok(returnBaseMatch, 'PAYOS_RETURN_BASE_URL must be defined in [env.staging.vars]');
  const returnBase = returnBaseMatch[1];
  assert.ok(
    returnBase.includes('wordnest-d1-api-staging') && returnBase.includes('.workers.dev'),
    `PAYOS_RETURN_BASE_URL must point to Staging Worker so /public/billing/return resolves, got: ${returnBase}`
  );
  assert.ok(
    !returnBase.includes('https://wordnest.io.vn'),
    'PAYOS_RETURN_BASE_URL must never point to Production'
  );
});

test('P7: Worker PayOS CAS retry supports Admin manual-fulfill rescue while automated webhook preserves MEDIUM-5', () => {
  const payosFiles = [
    path.join(ROOT, 'cloudflare/d1-worker/src/payos-routes.ts'),
    path.join(ROOT, 'cloudflare/d1-worker/src/payos/payos-webhook.ts'),
    path.join(ROOT, 'cloudflare/d1-worker/src/payos/payos-fulfill.ts'),
  ];
  const payosSrc = payosFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  assert.doesNotMatch(
    payosSrc,
    /actor:\s*'worker_payos_webhook'[\s\S]{0,120}allowRescueFromExpired:\s*true/,
    'handlePayosWebhookRoute must NOT auto-revive expired/cancelled orders (MEDIUM-5)'
  );
  assert.match(
    payosSrc,
    /params\.allowRescueFromExpired === true[\s\S]{0,120}freshOrder\?\.status === 'expired'/,
    'CAS retry loop must support rescuing expired/cancelled orders when Admin passes allowRescueFromExpired: true'
  );
});

test('P7: R2 public CORS origins include https://staging.wordnest.io.vn', () => {
  assert.ok(
    R2_ALLOWED_CORS_ORIGINS.includes('https://staging.wordnest.io.vn'),
    'R2_ALLOWED_CORS_ORIGINS must include https://staging.wordnest.io.vn for Range 206 audio'
  );
});

test('P7: robots.ts blocks search engine indexing on Vercel preview and staging domains', () => {
  const prevVercelEnv = process.env.VERCEL_ENV;
  const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    process.env.VERCEL_ENV = 'preview';
    process.env.NEXT_PUBLIC_SITE_URL = 'https://wordnest.io.vn';
    const previewRobots = robots();
    assert.deepEqual(previewRobots.rules, [{ userAgent: '*', disallow: '/' }]);
    assert.equal(previewRobots.sitemap, undefined);

    process.env.VERCEL_ENV = 'production';
    process.env.NEXT_PUBLIC_SITE_URL = 'https://staging.wordnest.io.vn';
    const stagingRobots = robots();
    assert.deepEqual(stagingRobots.rules, [{ userAgent: '*', disallow: '/' }]);

    process.env.VERCEL_ENV = 'production';
    process.env.NEXT_PUBLIC_SITE_URL = 'https://wordnest.io.vn';
    const prodRobots = robots();
    assert.ok(typeof prodRobots.sitemap === 'string' && prodRobots.sitemap.endsWith('/sitemap.xml'));
  } finally {
    if (prevVercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = prevVercelEnv;
    if (prevSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl;
  }
});

test('P7: getPublicAppOrigin & getPublicSiteOrigin honor WORDNEST_APP_URL and Vercel Preview URL', () => {
  const saved = {
    WORDNEST_APP_URL: process.env.WORDNEST_APP_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    VERCEL_ENV: process.env.VERCEL_ENV,
    VERCEL_URL: process.env.VERCEL_URL,
  };
  try {
    delete process.env.WORDNEST_APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    process.env.VERCEL_ENV = 'preview';
    process.env.VERCEL_URL = 'wordnest-staging-123.vercel.app';
    assert.equal(getPublicAppOrigin(), 'https://wordnest-staging-123.vercel.app');
    assert.equal(getPublicSiteOrigin(), 'https://wordnest-staging-123.vercel.app');

    process.env.WORDNEST_APP_URL = 'https://staging.wordnest.io.vn/';
    assert.equal(getPublicAppOrigin(), 'https://staging.wordnest.io.vn');
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test('P7: Electron RUNTIME_ENV_ALLOWLIST permits WORDNEST_APP_URL and NEXT_PUBLIC_APP_URL for Staging Web-Auth', () => {
  const embedded = fs.readFileSync(path.join(ROOT, 'electron/embedded-server.js'), 'utf8');
  assert.ok(embedded.includes("'WORDNEST_APP_URL'"), 'RUNTIME_ENV_ALLOWLIST must include WORDNEST_APP_URL');
  assert.ok(embedded.includes("'NEXT_PUBLIC_APP_URL'"), 'RUNTIME_ENV_ALLOWLIST must include NEXT_PUBLIC_APP_URL');
});

test('P7: Auth hardening contracts (Google OAuth device check + timingSafeEqual, password reset validation order, device cookie rotation)', () => {
  const googleCb = fs.readFileSync(path.join(ROOT, 'src/app/api/auth/google/callback/route.ts'), 'utf8');
  assert.ok(googleCb.includes('crypto.timingSafeEqual'), 'Google OAuth callback must compare state in constant time');
  assert.ok(googleCb.includes('dbIsDeviceActive(user.id, existingDeviceId)'), 'Google OAuth callback must verify device active status before reusing');
  assert.ok(googleCb.includes('if (!existingDeviceId || existingDeviceId !== deviceId)'), 'Google OAuth callback must update rotated DEVICE_COOKIE_NAME');

  const loginRoute = fs.readFileSync(path.join(ROOT, 'src/app/api/auth/login/route.ts'), 'utf8');
  assert.ok(loginRoute.includes('if (!existingDeviceId || existingDeviceId !== deviceId)'), 'Password login must update rotated DEVICE_COOKIE_NAME');

  const twoFaRoute = fs.readFileSync(path.join(ROOT, 'src/app/api/auth/login/verify-2fa/route.ts'), 'utf8');
  assert.ok(twoFaRoute.includes('if (!existingDeviceId || existingDeviceId !== deviceId)'), '2FA login must update rotated DEVICE_COOKIE_NAME');

  const resetRoute = fs.readFileSync(path.join(ROOT, 'src/app/api/auth/forgot-password/reset/route.ts'), 'utf8');
  const validPwdIdx = resetRoute.indexOf('isValidPassword(newPassword)');
  const verifyOtpIdx = resetRoute.indexOf('commercialVerifyOtp(');
  assert.ok(validPwdIdx > 0 && verifyOtpIdx > 0 && validPwdIdx < verifyOtpIdx, 'Password reset must validate newPassword BEFORE consuming one-time OTP');
});

test('P7: Direct-D1 AI quota refunds cover tutor-tts, tutor-companion (all 5 modes), and youtube/transcript', () => {
  const tutorTts = fs.readFileSync(path.join(ROOT, 'src/app/api/tutor-tts/route.ts'), 'utf8');
  assert.ok(tutorTts.includes('await refundQuotaIfConsumed(voicePolicy.consumptionReceipt)'), 'tutor-tts must refund Aoede quota on Gemini TTS fallback');

  const companion = fs.readFileSync(path.join(ROOT, 'src/app/api/tutor-companion/route.ts'), 'utf8');
  const refundCount = (companion.match(/refundQuotaIfConsumed\(/g) || []).length;
  assert.ok(refundCount >= 16, `Expected >= 16 refundQuotaIfConsumed calls across all 5 tutor-companion modes, found ${refundCount}`);

  const yt = fs.readFileSync(path.join(ROOT, 'src/app/api/youtube/transcript/route.ts'), 'utf8');
  assert.ok(yt.includes("payload.transcriptSource !== 'ai-audio'"), 'youtube/transcript must refund if non-AI transcript served after forceAi consumption');
});
