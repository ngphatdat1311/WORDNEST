import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  dbFindUserByUsername,
  toPublicUser,
} from '../src/lib/auth-db.server.ts';
import {
  commercialCreateCoupon,
  commercialListUserSubscriptions,
} from '../src/lib/commercial-db.server.ts';
import { buildWordNestReceiptEmailHtml } from '../src/lib/email-resend.server.ts';
import {
  calculateCouponDiscount,
  computePayosDataSignature,
  createVietQrCheckout,
  fulfillPaidOrderOnce,
  redeemClubActivationCode,
  signPayosPaymentRequest,
  verifyPayosWebhookSignature,
} from '../src/lib/payos.server.ts';

test('Phase 25: PayOS HMAC-SHA256 signing & webhook signature verification reject tampered payloads', () => {
  const checksumKey = 'test_payos_checksum_key_2027_secret';
  const reqSig = signPayosPaymentRequest(
    {
      amount: 149000,
      cancelUrl: 'https://wordnest.vn/bang-gia?cancelled=123',
      description: 'WORDNEST 1234567890',
      orderCode: 1234567890,
      returnUrl: 'https://wordnest.vn/bang-gia?paid=123',
    },
    checksumKey
  );
  assert.match(reqSig, /^[a-f0-9]{64}$/);

  const webhookData = {
    orderCode: 1234567890,
    amount: 149000,
    description: 'WORDNEST 1234567890',
    reference: 'FT26360123456',
    transactionDateTime: '2026-12-26 13:30:00',
    currency: 'VND',
  };
  const validSig = computePayosDataSignature(webhookData, checksumKey);
  assert.equal(verifyPayosWebhookSignature(webhookData, validSig, checksumKey), true);

  // Tampered amount MUST fail signature verification
  assert.equal(
    verifyPayosWebhookSignature({ ...webhookData, amount: 2000 }, validSig, checksumKey),
    false
  );
  // Tampered signature MUST fail
  assert.equal(
    verifyPayosWebhookSignature(webhookData, '0'.repeat(64), checksumKey),
    false
  );

  // Branded Vietnamese receipt email HTML
  const receipt = buildWordNestReceiptEmailHtml({
    displayName: 'Nguyễn Minh Anh',
    orderCode: '1234567890',
    planLabel: 'Gia Sư Pro',
    finalAmountVnd: 149000,
    expiresAtIso: '2027-03-26T00:00:00.000Z',
  });
  assert.match(receipt.subject, /#1234567890/);
  assert.match(receipt.html, /149\.000đ/);
  assert.match(receipt.html, /Nguyễn Minh Anh/);
});

test('Phase 25: VietQR checkout with coupon, idempotent anti-double-stacking fulfillment & Club code redemption', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-phase25-'));
  const prevDbPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  const prevPayosClient = process.env.PAYOS_CLIENT_ID;
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  delete process.env.PAYOS_CLIENT_ID;

  try {
    const hv3 = await dbFindUserByUsername('hocvien3');
    const hv2 = await dbFindUserByUsername('hocvien2');
    assert.ok(hv3 && hv2);

    // 1. Create 20% Founders coupon & check discount calculation
    const founderCoupon = await commercialCreateCoupon({
      code: 'FOUNDER20',
      kind: 'percent',
      discountValue: 20,
      maxUses: 100,
      createdBy: 'admin',
    });
    const disc = calculateCouponDiscount(149_000, founderCoupon);
    assert.equal(disc.discountVnd, 29_800);
    assert.equal(disc.finalAmountVnd, 119_200);

    // 2. Create VietQR checkout with coupon in local sandbox mode
    const checkout = await createVietQrCheckout({
      user: toPublicUser(hv3),
      skuId: 'pro_quarter',
      couponCode: 'founder20',
      appOrigin: 'http://localhost:3000',
    });
    assert.equal(checkout.ok, true);
    assert.equal(checkout.sandboxMode, true);
    assert.ok(checkout.order && checkout.qrDataUrl?.startsWith('data:image/png;base64,'));
    assert.equal(checkout.order.finalAmountVnd, 143_200);

    // 3. First fulfillment unlocks Pro & sets expiry cleanly
    const firstFulfill = await fulfillPaidOrderOnce({
      orderCode: checkout.order.orderCode,
      providerTxId: 'FT_PAYOS_001',
      actor: 'payos_webhook',
    });
    assert.equal(firstFulfill.ok, true);
    assert.equal(firstFulfill.alreadyPaid, false);

    const hv3AfterFirst = await dbFindUserByUsername('hocvien3');
    assert.equal(hv3AfterFirst?.planTier, 'pro');
    const firstExpiry = hv3AfterFirst?.planExpiresAt;
    assert.ok(firstExpiry);

    // 4. Duplicate PayOS webhook MUST NOT double-stack days or duplicate subscription!
    const duplicateFulfill = await fulfillPaidOrderOnce({
      orderCode: checkout.order.orderCode,
      providerTxId: 'FT_PAYOS_001',
      actor: 'payos_webhook',
    });
    assert.equal(duplicateFulfill.ok, true);
    assert.equal(duplicateFulfill.alreadyPaid, true);

    const hv3AfterDup = await dbFindUserByUsername('hocvien3');
    assert.equal(hv3AfterDup?.planExpiresAt, firstExpiry, 'Expiry must not double-stack');
    const subs = await commercialListUserSubscriptions(hv3.id);
    assert.equal(subs.length, 1, 'Must have exactly 1 subscription row');

    // 5. Club activation code redemption (single-use cap enforced)
    await commercialCreateCoupon({
      code: 'CLB-BK-2027',
      kind: 'club_activation',
      discountValue: 100,
      grantPlanTier: 'club',
      grantDurationDays: 30,
      clubName: 'CLB Tiếng Anh Bách Khoa',
      maxUses: 1,
      createdBy: 'admin',
    });

    const redeem1 = await redeemClubActivationCode({
      user: toPublicUser(hv2),
      code: 'clb-bk-2027',
    });
    assert.equal(redeem1.ok, true);
    assert.equal(redeem1.planTier, 'club');
    assert.equal(redeem1.clubName, 'CLB Tiếng Anh Bách Khoa');

    const hv2After = await dbFindUserByUsername('hocvien2');
    assert.equal(hv2After?.planTier, 'club');
    assert.equal(hv2After?.clubName, 'CLB Tiếng Anh Bách Khoa');

    // Second redemption attempt blocked
    const redeem2 = await redeemClubActivationCode({
      user: toPublicUser(hv3),
      code: 'CLB-BK-2027',
    });
    assert.equal(redeem2.ok, false);
    assert.match(redeem2.error || '', /hết lượt/);
  } finally {
    if (prevDbPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevDbPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    if (prevPayosClient !== undefined) process.env.PAYOS_CLIENT_ID = prevPayosClient;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
