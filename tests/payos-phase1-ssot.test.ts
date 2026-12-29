import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { computeNextExpirationIsoWorker } from '../cloudflare/d1-worker/src/helpers.ts';
import { ensureSchema } from '../cloudflare/d1-worker/src/schema.ts';
import type { D1Database, D1PreparedStatement } from '../cloudflare/d1-worker/src/types.ts';
import type { CouponRecord } from '../src/lib/commercial-db.server.ts';
import { BILLING_SKUS } from '../src/lib/billing-catalog.ts';
import {
  BILLING_SKUS as PAYOS_BILLING_SKUS,
  calculateCouponDiscount,
  computeNextExpirationIso,
  computePayosDataSignature,
  generatePayosOrderCode,
  getBillingSku,
  signPayosPaymentRequest,
  verifyPayosWebhookSignature,
} from '../src/lib/payos.server.ts';
import {
  buildPayosDataCanonical,
  buildPayosPaymentRequestCanonical,
  buildPayosTransferContent,
  calculateCouponDiscountCore,
  classifyPayosLiveQueryResponse,
  classifyPayosWebhookPayload,
  computeNextExpirationIsoCore,
  computePayosDataSignatureWeb,
  detectSelfStudyToProPlanSwitch,
  generatePayosOrderCodeWeb,
  getSharedBillingSku,
  parsePayosStatusAmountPaid,
  parsePayosWebhookAmount,
  parseStrictPayosAmount,
  PAYOS_API_BASE_URL,
  PAYOS_ORDER_CODE_MAX_RETRIES,
  PAYOS_PLAN_LABELS_VI,
  SHARED_BILLING_SKUS,
  signPayosPaymentRequestWeb,
  verifyPayosWebhookSignatureWeb,
  type SharedCouponLike,
} from '../src/lib/shared-payos-core.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function createInMemoryD1Adapter(sqlite: DatabaseSync): D1Database {
  interface InternalStmt extends D1PreparedStatement {
    _execSync(): { success: boolean; meta: { changes: number } };
  }

  const makePrepared = (sql: string, bindings: unknown[] = []): InternalStmt => ({
    bind(...values: unknown[]) {
      return makePrepared(sql, values);
    },
    async first<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(bindings as never[])) as T | undefined;
      return row ?? null;
    },
    async all<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(sql);
      const results = stmt.all(...(bindings as never[])) as T[];
      return { results };
    },
    _execSync() {
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(bindings as never[]));
      return {
        success: true,
        meta: { changes: Number(info.changes ?? 0) },
      };
    },
    async run() {
      return this._execSync();
    },
  });

  return {
    prepare(sql: string) {
      return makePrepared(sql);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]) {
      const results: T[] = [];
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        for (const s of statements) {
          results.push((s as InternalStmt)._execSync() as unknown as T);
        }
        sqlite.exec('COMMIT');
        return results;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

test('Phase 1 SSOT: SHARED_BILLING_SKUS matches billing-catalog.ts & payos.server.ts with zero drift', () => {
  assert.strictEqual(PAYOS_BILLING_SKUS, BILLING_SKUS);

  const sharedKeys = Object.keys(SHARED_BILLING_SKUS).sort();
  const catalogKeys = Object.keys(BILLING_SKUS).sort();
  assert.deepEqual(catalogKeys, sharedKeys);

  for (const key of sharedKeys as Array<keyof typeof SHARED_BILLING_SKUS>) {
    const core = SHARED_BILLING_SKUS[key];
    const ui = BILLING_SKUS[key];
    assert.equal(ui.id, core.id);
    assert.equal(ui.name, core.name);
    assert.equal(ui.planTier, core.planTier);
    assert.equal(ui.durationDays, core.durationDays);
    assert.equal(ui.amountVnd, core.amountVnd);
    assert.equal(Boolean(ui.testOnly), Boolean(core.testOnly));
  }

  // Prototype-pollution & unknown SKU safety
  assert.equal(getSharedBillingSku(''), null);
  assert.equal(getSharedBillingSku('__proto__'), null);
  assert.equal(getSharedBillingSku('constructor'), null);
  assert.equal(getSharedBillingSku('toString'), null);
  assert.equal(getSharedBillingSku('nonexistent_sku'), null);

  // Test-only SKU gating
  assert.equal(getSharedBillingSku('pro_test_2k'), null);
  assert.equal(getSharedBillingSku('pro_test_2k', { allowTestSku: false }), null);
  assert.equal(getSharedBillingSku('pro_test_2k', { allowTestSku: true })?.amountVnd, 2_000);

  // Next.js getBillingSku preserves exact NODE_ENV & WORDNEST_ENABLE_2K_TEST_SKU gating
  const prevNodeEnv = process.env.NODE_ENV;
  const prevEnable2k = process.env.WORDNEST_ENABLE_2K_TEST_SKU;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.WORDNEST_ENABLE_2K_TEST_SKU;
    assert.equal(getBillingSku('pro_test_2k'), null);
    assert.equal(getBillingSku('pro_month')?.amountVnd, 69_000);

    process.env.WORDNEST_ENABLE_2K_TEST_SKU = '1';
    assert.equal(getBillingSku('pro_test_2k')?.amountVnd, 2_000);

    // Non-production environments continue to allow pro_test_2k (L3 backward compatibility)
    (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
    delete process.env.WORDNEST_ENABLE_2K_TEST_SKU;
    assert.equal(getBillingSku('pro_test_2k')?.amountVnd, 2_000);
  } finally {
    if (prevNodeEnv === undefined) {
      delete (process.env as Record<string, string | undefined>).NODE_ENV;
    } else {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
    if (prevEnable2k === undefined) {
      delete process.env.WORDNEST_ENABLE_2K_TEST_SKU;
    } else {
      process.env.WORDNEST_ENABLE_2K_TEST_SKU = prevEnable2k;
    }
  }
});

test('Phase 1 SSOT: Coupon discount math & validation match between core and Next.js', () => {
  const nowIso = '2026-12-27T12:00:00.000Z';
  const mkCoupon = (overrides: Partial<SharedCouponLike>): SharedCouponLike => ({
    code: 'TEST10',
    kind: 'percent',
    discountValue: 10,
    maxUses: 5,
    usedCount: 0,
    active: true,
    expiresAt: '2027-01-01T00:00:00.000Z',
    ...overrides,
  });

  // Null coupon
  assert.deepEqual(calculateCouponDiscountCore(149_000, null, nowIso), {
    discountVnd: 0,
    finalAmountVnd: 149_000,
  });

  // Inactive / expired / exhausted / club_activation
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ active: false }), nowIso).error || '',
    /tạm ngưng/
  );
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ expiresAt: '2026-12-27T11:59:59.000Z' }), nowIso)
      .error || '',
    /hết hạn/
  );
  assert.equal(
    calculateCouponDiscountCore(149_000, mkCoupon({ expiresAt: nowIso }), nowIso).error,
    undefined
  );
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ usedCount: 5, maxUses: 5 }), nowIso).error || '',
    /hết lượt/
  );
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ kind: 'club_activation' }), nowIso).error || '',
    /Mã kích hoạt CLB/
  );

  // Percent clamping (normal, 100%, >100%, negative)
  assert.deepEqual(calculateCouponDiscountCore(149_000, mkCoupon({ discountValue: 20 }), nowIso), {
    discountVnd: 29_800,
    finalAmountVnd: 119_200,
  });
  assert.deepEqual(calculateCouponDiscountCore(59_000, mkCoupon({ discountValue: 100 }), nowIso), {
    discountVnd: 59_000,
    finalAmountVnd: 0,
  });
  assert.deepEqual(calculateCouponDiscountCore(59_000, mkCoupon({ discountValue: 250 }), nowIso), {
    discountVnd: 59_000,
    finalAmountVnd: 0,
  });
  assert.deepEqual(calculateCouponDiscountCore(59_000, mkCoupon({ discountValue: -15 }), nowIso), {
    discountVnd: 0,
    finalAmountVnd: 59_000,
  });

  // Fixed VND clamping (normal, >base, negative)
  assert.deepEqual(
    calculateCouponDiscountCore(149_000, mkCoupon({ kind: 'fixed_vnd', discountValue: 30_000 }), nowIso),
    { discountVnd: 30_000, finalAmountVnd: 119_000 }
  );
  assert.deepEqual(
    calculateCouponDiscountCore(59_000, mkCoupon({ kind: 'fixed_vnd', discountValue: 200_000 }), nowIso),
    { discountVnd: 59_000, finalAmountVnd: 0 }
  );
  assert.deepEqual(
    calculateCouponDiscountCore(59_000, mkCoupon({ kind: 'fixed_vnd', discountValue: -5_000 }), nowIso),
    { discountVnd: 0, finalAmountVnd: 59_000 }
  );

  // M3: Timezone-aware expiration comparison (VN +07:00 & US -05:00 offsets vs UTC nowIso)
  const utcNow = '2026-12-27T14:00:00.000Z';
  // 20:00+07:00 == 13:00Z < 14:00Z -> MUST reject as expired (prevents +7h string comparison bypass)
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ expiresAt: '2026-12-27T20:00:00+07:00' }), utcNow)
      .error || '',
    /hết hạn/
  );
  // 21:00+07:00 == 14:00Z === utcNow -> valid at exact boundary
  assert.equal(
    calculateCouponDiscountCore(149_000, mkCoupon({ expiresAt: '2026-12-27T21:00:00+07:00' }), utcNow)
      .error,
    undefined
  );
  // 10:00-05:00 == 15:00Z > 14:00Z -> valid
  assert.equal(
    calculateCouponDiscountCore(149_000, mkCoupon({ expiresAt: '2026-12-27T10:00:00-05:00' }), utcNow)
      .error,
    undefined
  );
  // Malformed expiresAt -> fail-closed
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ expiresAt: 'not-a-real-date' }), utcNow).error || '',
    /không hợp lệ/
  );

  // M3: Unknown coupon kind MUST fail-closed (never silently fall through to fixed_vnd)
  assert.match(
    calculateCouponDiscountCore(
      149_000,
      mkCoupon({ kind: 'bogus_kind' as unknown as SharedCouponLike['kind'], discountValue: 50_000 }),
      utcNow
    ).error || '',
    /Loại mã giảm giá không hợp lệ/
  );

  // M3: NaN / Infinity / invalid maxUses / invalid usedCount / NaN discountValue MUST fail-closed
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ usedCount: Number.NaN }), utcNow).error || '',
    /hết lượt/
  );
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ maxUses: Number.NaN }), utcNow).error || '',
    /hết lượt/
  );
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ maxUses: 0, usedCount: 0 }), utcNow).error || '',
    /hết lượt/
  );
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ usedCount: -1, maxUses: 5 }), utcNow).error || '',
    /hết lượt/
  );
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ discountValue: Number.NaN }), utcNow).error || '',
    /Giá trị giảm giá/
  );
  assert.match(
    calculateCouponDiscountCore(149_000, mkCoupon({ discountValue: Number.POSITIVE_INFINITY }), utcNow)
      .error || '',
    /Giá trị giảm giá/
  );

  // M3/M5: Base amount edge cases & rounding boundaries
  assert.deepEqual(calculateCouponDiscountCore(0, mkCoupon({ discountValue: 50 }), utcNow), {
    discountVnd: 0,
    finalAmountVnd: 0,
  });
  assert.deepEqual(calculateCouponDiscountCore(-1000, mkCoupon({ discountValue: 50 }), utcNow), {
    discountVnd: 0,
    finalAmountVnd: 0,
  });
  assert.deepEqual(calculateCouponDiscountCore(Number.NaN, null, utcNow), {
    discountVnd: 0,
    finalAmountVnd: 0,
  });
  assert.deepEqual(calculateCouponDiscountCore(59_000, mkCoupon({ discountValue: 33 }), utcNow), {
    discountVnd: 19_470,
    finalAmountVnd: 39_530,
  });

  // Parity with Next.js payos.server.ts export
  const activeCoupon: CouponRecord = {
    code: 'TEST10',
    kind: 'fixed_vnd',
    discountValue: 19_000,
    grantPlanTier: null,
    grantDurationDays: null,
    clubName: null,
    maxUses: 5,
    usedCount: 0,
    active: true,
    expiresAt: '2027-01-01T00:00:00.000Z',
    createdBy: 'admin',
    createdAt: nowIso,
  };
  assert.deepEqual(
    calculateCouponDiscount(59_000, activeCoupon),
    calculateCouponDiscountCore(59_000, activeCoupon)
  );
});

test('Phase 1 SSOT: Expiration calculation (3-way parity) & Policy PA3 self_study -> pro detector', () => {
  const nowMs = Date.parse('2026-12-27T00:00:00.000Z');
  const futureExp = '2027-06-27T00:00:00.000Z';
  const pastExp = '2026-12-01T00:00:00.000Z';

  // 1. Free -> Pro (30 days from now)
  const expectedFromNow = new Date(nowMs + 30 * 86_400_000).toISOString();
  assert.equal(computeNextExpirationIsoCore('free', null, 'pro', 30, nowMs), expectedFromNow);
  assert.equal(computeNextExpirationIso('free', null, 'pro', 30, nowMs), expectedFromNow);
  assert.equal(computeNextExpirationIsoWorker('free', null, 'pro', 30, nowMs), expectedFromNow);

  // 2. Active Pro -> Pro (stacks on top of futureExp)
  const expectedStacked = new Date(Date.parse(futureExp) + 90 * 86_400_000).toISOString();
  assert.equal(computeNextExpirationIsoCore('pro', futureExp, 'pro', 90, nowMs), expectedStacked);
  assert.equal(computeNextExpirationIso('pro', futureExp, 'pro', 90, nowMs), expectedStacked);
  assert.equal(computeNextExpirationIsoWorker('pro', futureExp, 'pro', 90, nowMs), expectedStacked);

  // 3. Expired Pro -> Pro (resets to nowMs), exact boundary, invalid date, non-positive/NaN duration
  assert.equal(computeNextExpirationIsoCore('pro', pastExp, 'pro', 30, nowMs), expectedFromNow);
  assert.equal(
    computeNextExpirationIsoCore('pro', new Date(nowMs).toISOString(), 'pro', 30, nowMs),
    expectedFromNow
  );
  assert.equal(
    computeNextExpirationIsoCore('pro', 'not-a-valid-date', 'pro', 30, nowMs),
    expectedFromNow
  );
  assert.equal(
    computeNextExpirationIsoCore('free', null, 'pro', 0, nowMs),
    new Date(nowMs + 1 * 86_400_000).toISOString()
  );
  assert.equal(
    computeNextExpirationIsoCore('free', null, 'pro', -5, nowMs),
    new Date(nowMs + 1 * 86_400_000).toISOString()
  );
  assert.equal(
    computeNextExpirationIsoCore('free', null, 'pro', Number.NaN, nowMs),
    expectedFromNow
  );
  // Phase 2 hardening: invalid nowMs (NaN / Infinity) must never throw RangeError
  assert.ok(
    Number.isFinite(Date.parse(computeNextExpirationIsoCore('free', null, 'pro', 30, Number.NaN)))
  );
  assert.ok(
    Number.isFinite(
      Date.parse(computeNextExpirationIsoCore('pro', futureExp, 'pro', 30, Number.POSITIVE_INFINITY))
    )
  );
  assert.equal(
    detectSelfStudyToProPlanSwitch({
      currentPlanTier: 'self_study',
      currentExpiresAt: futureExp,
      targetPlanTier: 'pro',
      nowMs: Number.NaN,
    }).requiresAcknowledgement,
    Date.parse(futureExp) > Date.now()
  );

  // 4. Policy PA3: Active self_study -> Pro keeps existing expiry policy (starts from nowMs)
  // while detectSelfStudyToProPlanSwitch flags mandatory warning & exact remaining days
  assert.equal(
    computeNextExpirationIsoCore('self_study', futureExp, 'pro', 30, nowMs),
    expectedFromNow
  );
  assert.equal(
    computeNextExpirationIsoWorker('self_study', futureExp, 'pro', 30, nowMs),
    expectedFromNow
  );

  const switchCheck = detectSelfStudyToProPlanSwitch({
    currentPlanTier: 'self_study',
    currentExpiresAt: futureExp,
    targetPlanTier: 'pro',
    nowMs,
  });
  assert.equal(switchCheck.requiresAcknowledgement, true);
  assert.equal(switchCheck.remainingDays, 182);

  // Non-trigger cases for PA3 detector
  assert.deepEqual(
    detectSelfStudyToProPlanSwitch({
      currentPlanTier: 'self_study',
      currentExpiresAt: pastExp,
      targetPlanTier: 'pro',
      nowMs,
    }),
    { requiresAcknowledgement: false, remainingDays: 0 }
  );
  assert.deepEqual(
    detectSelfStudyToProPlanSwitch({
      currentPlanTier: 'self_study',
      currentExpiresAt: futureExp,
      targetPlanTier: 'self_study',
      nowMs,
    }),
    { requiresAcknowledgement: false, remainingDays: 0 }
  );
  assert.deepEqual(
    detectSelfStudyToProPlanSwitch({
      currentPlanTier: 'free',
      currentExpiresAt: null,
      targetPlanTier: 'pro',
      nowMs,
    }),
    { requiresAcknowledgement: false, remainingDays: 0 }
  );
});

test('Phase 1 SSOT: Web Crypto PayOS v2 HMAC-SHA256 signing & verification match Node crypto byte-for-byte', async () => {
  const checksumKey = 'test_payos_v2_checksum_key_9876543210';

  // 1. OrderCode generator safety (including epoch wrap, negative, NaN & Infinity — L1)
  for (const ts of [0, 1000, 9_000_000_000, -5000, Number.NaN, Number.POSITIVE_INFINITY, Date.now()]) {
    const code = generatePayosOrderCodeWeb(ts);
    assert.match(code, /^[1-9]\d{9}$/, `orderCode "${code}" must be 10 digits with no leading zero`);
    assert.equal(String(Number(code)), code);
    assert.ok(Number(code) < Number.MAX_SAFE_INTEGER);
  }
  assert.ok(PAYOS_ORDER_CODE_MAX_RETRIES >= 3);
  assert.match(generatePayosOrderCode(), /^[1-9]\d{9}$/);
  assert.equal(buildPayosTransferContent('1234567890'), 'WORDNEST 1234567890');
  assert.equal(buildPayosTransferContent('12345678901234567890').length, 25);

  // M5: Independent PayOS v2 Golden HMAC-SHA256 Vectors (computed independently via Python hmac/hashlib)
  const goldenKey = 'payos_golden_checksum_key_v2_2026';

  // Golden Vector 1: Official PayOS v2 payment request signature
  const goldenReqParams = {
    amount: 149_000,
    cancelUrl: 'https://wordnest.vn/bang-gia?cancelled=1700000123',
    description: 'WORDNEST 1700000123',
    orderCode: 1700000123,
    returnUrl: 'https://wordnest.vn/bang-gia?paid=1700000123',
  };
  const GOLDEN_V1_HEX = '14b1cfb9a5b0563bb4383353a7bd4122a4a2efdaa46e56186bb0c67db3edb8da';
  assert.equal(await signPayosPaymentRequestWeb(goldenReqParams, goldenKey), GOLDEN_V1_HEX);
  assert.equal(signPayosPaymentRequest(goldenReqParams, goldenKey), GOLDEN_V1_HEX);

  // Golden Vector 2: Official PayOS v2 webhook data signature (sorted keys + null/undefined/'null'/'undefined')
  const goldenWebhookData: Record<string, unknown> = {
    transactionDateTime: '2026-12-27 10:30:00',
    orderCode: 1700000123,
    amount: 59000,
    description: 'WORDNEST 1700000123',
    accountNumber: '12345678',
    reference: 'FT2636100001',
    currency: 'VND',
    paymentLinkId: 'plink_golden_01',
    code: '00',
    desc: 'success',
    counterAccountBankId: null,
    counterAccountBankName: 'null',
    counterAccountName: undefined,
    counterAccountNumber: 'undefined',
    virtualAccountName: '',
    virtualAccountNumber: '',
  };
  const GOLDEN_V2_HEX = 'b659bc6901d8776fbcf52f750e443f2587ff11777b32a3ea557c6c5f3283de5f';
  assert.equal(await computePayosDataSignatureWeb(goldenWebhookData, goldenKey), GOLDEN_V2_HEX);
  assert.equal(computePayosDataSignature(goldenWebhookData, goldenKey), GOLDEN_V2_HEX);
  assert.equal(await verifyPayosWebhookSignatureWeb(goldenWebhookData, GOLDEN_V2_HEX, goldenKey), true);
  assert.equal(verifyPayosWebhookSignature(goldenWebhookData, GOLDEN_V2_HEX, goldenKey), true);

  // Golden Vector 3: Vietnamese UTF-8 accented characters parity between Web TextEncoder & Node Buffer
  const goldenUtf8Data: Record<string, unknown> = {
    orderCode: 1700000999,
    description: 'Thanh toán gói Tự Học 1 năm',
    amount: 149000,
    code: '00',
  };
  const GOLDEN_V3_HEX = '5fc9fe68a7ef703df7195733560de4c9a54de92b8cc20940036b468d1eef2b45';
  assert.equal(await computePayosDataSignatureWeb(goldenUtf8Data, goldenKey), GOLDEN_V3_HEX);
  assert.equal(computePayosDataSignature(goldenUtf8Data, goldenKey), GOLDEN_V3_HEX);
  assert.equal(await verifyPayosWebhookSignatureWeb(goldenUtf8Data, GOLDEN_V3_HEX, goldenKey), true);
  assert.equal(verifyPayosWebhookSignature(goldenUtf8Data, GOLDEN_V3_HEX, goldenKey), true);

  // 2. Payment Request signing parity
  const reqParams = {
    amount: 149_000,
    cancelUrl: 'https://wordnest.vn/bang-gia?cancelled=1234567890',
    description: 'WORDNEST 1234567890',
    orderCode: 1234567890,
    returnUrl: 'https://wordnest.vn/bang-gia?paid=1234567890',
  };
  assert.equal(
    buildPayosPaymentRequestCanonical(reqParams),
    'amount=149000&cancelUrl=https://wordnest.vn/bang-gia?cancelled=1234567890&description=WORDNEST 1234567890&orderCode=1234567890&returnUrl=https://wordnest.vn/bang-gia?paid=1234567890'
  );
  const nodeReqSig = signPayosPaymentRequest(reqParams, checksumKey);
  const webReqSig = await signPayosPaymentRequestWeb(reqParams, checksumKey);
  assert.equal(webReqSig, nodeReqSig);
  assert.match(webReqSig, /^[0-9a-f]{64}$/);

  // 3. Webhook data signing & verification parity (with null/undefined/'null'/'undefined' & nested objects)
  const webhookData: Record<string, unknown> = {
    transactionDateTime: '2026-12-27 10:30:00',
    orderCode: 1234567890,
    amount: 59000,
    description: 'WORDNEST 1234567890',
    accountNumber: '12345678',
    reference: 'FT2636100001',
    currency: 'VND',
    paymentLinkId: 'plink_abc123',
    code: '00',
    desc: 'success',
    counterAccountBankId: null,
    counterAccountBankName: 'null',
    counterAccountName: undefined,
    counterAccountNumber: 'undefined',
    virtualAccountName: '',
    virtualAccountNumber: '',
  };

  const canonical = buildPayosDataCanonical(webhookData);
  assert.ok(canonical.includes('counterAccountBankId=&'));
  assert.ok(canonical.includes('counterAccountBankName=&'));
  assert.ok(canonical.includes('counterAccountName=&'));
  assert.ok(canonical.includes('counterAccountNumber=&'));

  const nodeDataSig = computePayosDataSignature(webhookData, checksumKey);
  const webDataSig = await computePayosDataSignatureWeb(webhookData, checksumKey);
  assert.equal(webDataSig, nodeDataSig);

  // Valid signature (lowercase, uppercase + padded spaces)
  assert.equal(verifyPayosWebhookSignature(webhookData, nodeDataSig, checksumKey), true);
  assert.equal(await verifyPayosWebhookSignatureWeb(webhookData, webDataSig, checksumKey), true);
  assert.equal(
    await verifyPayosWebhookSignatureWeb(webhookData, `  ${webDataSig.toUpperCase()}  `, checksumKey),
    true
  );

  // Nested object key ordering is deterministic regardless of property insertion order
  const nestedA = { orderCode: 1, meta: { b: 2, a: 1 }, items: [{ z: 9, a: 3 }] };
  const nestedB = { items: [{ a: 3, z: 9 }], meta: { a: 1, b: 2 }, orderCode: 1 };
  assert.equal(
    await computePayosDataSignatureWeb(nestedA, checksumKey),
    await computePayosDataSignatureWeb(nestedB, checksumKey)
  );

  // Rejection cases & M2 runtime type-guard parity (Next.js vs Worker MUST never throw on bad types)
  assert.equal(
    await verifyPayosWebhookSignatureWeb({ ...webhookData, amount: 2000 }, webDataSig, checksumKey),
    false
  );
  assert.equal(
    await verifyPayosWebhookSignatureWeb(webhookData, '0'.repeat(64), checksumKey),
    false
  );
  assert.equal(
    await verifyPayosWebhookSignatureWeb(webhookData, 'not-a-hex-signature', checksumKey),
    false
  );
  assert.equal(
    await verifyPayosWebhookSignatureWeb(webhookData, webDataSig, 'wrong_checksum_key'),
    false
  );
  assert.equal(await verifyPayosWebhookSignatureWeb(webhookData, '', checksumKey), false);

  const malformedInputs: Array<[unknown, unknown, unknown]> = [
    [webhookData, 12345, checksumKey],
    [webhookData, { sig: webDataSig }, checksumKey],
    [webhookData, null, checksumKey],
    [webhookData, undefined, checksumKey],
    [webhookData, true, checksumKey],
    [webhookData, webDataSig, 12345],
    [webhookData, webDataSig, null],
    [null, webDataSig, checksumKey],
    [[], webDataSig, checksumKey],
    ['not-an-object', webDataSig, checksumKey],
  ];
  for (const [badData, badSig, badKey] of malformedInputs) {
    assert.equal(
      await verifyPayosWebhookSignatureWeb(
        badData as Record<string, unknown>,
        badSig as string,
        badKey as string
      ),
      false
    );
    assert.equal(
      verifyPayosWebhookSignature(
        badData as Record<string, unknown>,
        badSig as string,
        badKey as string
      ),
      false
    );
  }
});

test('Phase 1 SSOT: PayOS webhook & live status classifiers strictly separate transient errors from EXPIRED', () => {
  // Webhook ping (orderCode === 123)
  assert.deepEqual(
    classifyPayosWebhookPayload({ code: '00', success: true, data: { orderCode: 123, code: '00' } }),
    { kind: 'ping' }
  );

  // Valid paid webhook
  assert.deepEqual(
    classifyPayosWebhookPayload({
      code: '00',
      success: true,
      data: { orderCode: 1234567890, code: '00', amount: 59000, reference: 'FT999' },
    }),
    { kind: 'paid', orderCode: '1234567890', paidAmountVnd: 59000, providerTxId: 'FT999' }
  );

  // Non-paid / failed webhook
  assert.equal(
    classifyPayosWebhookPayload({
      code: '00',
      success: false,
      data: { orderCode: 1234567890, code: '00', amount: 59000 },
    }).kind,
    'ignored'
  );
  assert.equal(
    classifyPayosWebhookPayload({
      code: '01',
      success: true,
      data: { orderCode: 1234567890, code: '00', amount: 59000 },
    }).kind,
    'ignored'
  );

  // M4: Strict amount parser — accepts finite numbers & trimmed numeric strings, rejects booleans/whitespace/objects
  assert.equal(parseStrictPayosAmount(59000), 59000);
  assert.equal(parseStrictPayosAmount(0), 0);
  assert.equal(parseStrictPayosAmount('59000'), 59000);
  assert.equal(parseStrictPayosAmount('  149000  '), 149000);
  for (const invalidAmt of [
    -1,
    -59000,
    '-59000',
    '-0.5',
    true,
    false,
    '',
    '   ',
    '\t\n',
    null,
    undefined,
    {},
    [],
    '59000vnd',
    'Infinity',
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ]) {
    assert.ok(
      Number.isNaN(parseStrictPayosAmount(invalidAmt)),
      `Expected NaN for invalid amount: ${String(invalidAmt)}`
    );
  }

  // Strict schema separation: Webhook reads ONLY `data.amount`; GET status reads ONLY `data.amountPaid`
  assert.equal(parsePayosWebhookAmount({ amount: 59000 }), 59000);
  assert.ok(Number.isNaN(parsePayosWebhookAmount({ amountPaid: 59000 })), 'Webhook must NOT fallback to amountPaid');
  assert.ok(Number.isNaN(parsePayosWebhookAmount({})), 'Webhook missing amount must return NaN');
  assert.equal(parsePayosStatusAmountPaid({ amountPaid: 59000, amount: 59000 }), 59000);
  assert.ok(Number.isNaN(parsePayosStatusAmountPaid({ amount: 59000 })), 'GET status must NOT fallback to amount');
  assert.ok(Number.isNaN(parsePayosStatusAmountPaid({})), 'GET status missing amountPaid must return NaN');

  // M4: Webhook classifier edge cases (array data, non-primitive orderCode, paymentLinkId fallback, invalid amount -> NaN)
  assert.deepEqual(
    classifyPayosWebhookPayload({
      code: '00',
      success: true,
      data: [] as unknown as Record<string, unknown>,
    }),
    { kind: 'ignored', reason: 'missing_data' }
  );
  assert.deepEqual(
    classifyPayosWebhookPayload({
      code: '00',
      success: true,
      data: { orderCode: { bad: 1 }, code: '00', amount: 59000 },
    }),
    { kind: 'ignored', reason: 'missing_order_code' }
  );
  assert.deepEqual(
    classifyPayosWebhookPayload({
      code: '00',
      success: true,
      data: { orderCode: '1234567890', code: '00', amount: ' 59000 ', paymentLinkId: 'plink_fb_1' },
    }),
    { kind: 'paid', orderCode: '1234567890', paidAmountVnd: 59000, providerTxId: 'plink_fb_1' }
  );
  for (const badWebhookAmount of [undefined, null, '', '   ', true, false, {}, []]) {
    const parsed = classifyPayosWebhookPayload({
      code: '00',
      success: true,
      data: { orderCode: 1234567890, code: '00', amount: badWebhookAmount },
    });
    assert.equal(parsed.kind, 'paid');
    if (parsed.kind === 'paid') {
      assert.ok(
        Number.isNaN(parsed.paidAmountVnd),
        `Webhook amount ${String(badWebhookAmount)} MUST fail-closed to NaN`
      );
    }
  }

  // Live query classifier — all confirmed statuses
  assert.deepEqual(
    classifyPayosLiveQueryResponse(200, {
      code: '00',
      data: { id: 'plink_1', status: 'PAID', amountPaid: 59000, amount: 59000 },
    }),
    { kind: 'PAID', providerTxId: 'plink_1', amountPaid: 59000, httpStatus: 200, payosCode: '00' }
  );
  for (const status of ['PENDING', 'PROCESSING', 'UNDERPAID', 'CANCELLED', 'EXPIRED'] as const) {
    const out = classifyPayosLiveQueryResponse(200, {
      code: '00',
      data: { id: 'plink_x', status, amountPaid: 0 },
    });
    assert.equal(out.kind, status);
    assert.equal(out.amountPaid, 0);
  }

  // M1: Fail-closed amountPaid — NEVER falls back to requested `amount` when `amountPaid` is missing/null/malformed!
  for (const badAmountPaid of [undefined, null, '', '   ', true, false, {}, []]) {
    const paidNoAmt = classifyPayosLiveQueryResponse(200, {
      code: '00',
      data: { id: 'plink_no_amt', status: 'PAID', amount: 59000, amountPaid: badAmountPaid },
    });
    assert.equal(paidNoAmt.kind, 'PAID');
    assert.ok(
      Number.isNaN(paidNoAmt.amountPaid),
      `PAID with amountPaid=${String(badAmountPaid)} MUST return NaN (never fallback to amount=59000)`
    );

    const underpaidNoAmt = classifyPayosLiveQueryResponse(200, {
      code: '00',
      data: { id: 'plink_up_no_amt', status: 'UNDERPAID', amount: 59000, amountPaid: badAmountPaid },
    });
    assert.equal(underpaidNoAmt.kind, 'UNDERPAID');
    assert.ok(Number.isNaN(underpaidNoAmt.amountPaid));
  }
  const realUnderpaid = classifyPayosLiveQueryResponse(200, {
    code: '00',
    data: { id: 'plink_up', status: 'UNDERPAID', amount: 59000, amountPaid: 10000 },
  });
  assert.equal(realUnderpaid.kind, 'UNDERPAID');
  assert.equal(realUnderpaid.amountPaid, 10000);
  const paidStrAmt = classifyPayosLiveQueryResponse(200, {
    code: '00',
    data: { id: 'plink_str', status: 'PAID', amount: 59000, amountPaid: ' 59000 ' },
  });
  assert.equal(paidStrAmt.amountPaid, 59000);

  // NOT_FOUND cases (never EXPIRED — strictly verified HTTP 404 or PayOS code '101')
  assert.equal(classifyPayosLiveQueryResponse(404, { code: '101', desc: 'Not found' }).kind, 'NOT_FOUND');
  assert.equal(classifyPayosLiveQueryResponse(200, { code: '101', desc: 'Not exist' }).kind, 'NOT_FOUND');
  // MEDIUM-1: Unverified non-'00' code '231' MUST map to API_ERROR (never NOT_FOUND / never auto-expire!)
  assert.equal(classifyPayosLiveQueryResponse(200, { code: '231', desc: 'Payment request already exists' }).kind, 'API_ERROR');

  // Transient API / auth / malformed payload errors MUST map to API_ERROR, NEVER EXPIRED
  assert.equal(classifyPayosLiveQueryResponse(401, { code: '401', desc: 'Unauthorized' }).kind, 'API_ERROR');
  assert.equal(classifyPayosLiveQueryResponse(403, { code: '403', desc: 'Forbidden' }).kind, 'API_ERROR');
  assert.equal(classifyPayosLiveQueryResponse(500, null).kind, 'API_ERROR');
  assert.equal(classifyPayosLiveQueryResponse(502, { code: '502', desc: 'Bad Gateway' }).kind, 'API_ERROR');
  assert.equal(classifyPayosLiveQueryResponse(429, { code: '429', desc: 'Rate limited' }).kind, 'API_ERROR');
  assert.equal(classifyPayosLiveQueryResponse(200, { code: '00', data: null }).kind, 'API_ERROR');
  assert.equal(
    classifyPayosLiveQueryResponse(200, {
      code: '00',
      data: [] as unknown as Record<string, unknown>,
    }).kind,
    'API_ERROR'
  );
  assert.equal(
    classifyPayosLiveQueryResponse(200, [] as unknown as { code?: unknown }).kind,
    'API_ERROR'
  );
  assert.equal(
    classifyPayosLiveQueryResponse(200, { code: '00', data: { status: 'UNKNOWN_FUTURE_STATUS' } }).kind,
    'API_ERROR'
  );

  // Constants sanity
  assert.equal(PAYOS_API_BASE_URL, 'https://api-merchant.payos.vn');
  assert.equal(PAYOS_PLAN_LABELS_VI.pro, 'Gia Sư Pro');
});

test('Phase 1 Worker Compatibility: shared-payos-core.ts & transitive shared-auth-core.ts have zero Node-only or Next-only dependencies', () => {
  for (const relPath of ['src/lib/shared-payos-core.ts', 'src/lib/shared-auth-core.ts']) {
    const fullPath = path.join(REPO_ROOT, relPath);
    const rawSrc = fs.readFileSync(fullPath, 'utf8');
    const executableSrc = rawSrc
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '');

    assert.ok(!/from\s+['"]node:/.test(executableSrc), `${relPath} must not import node:* modules`);
    assert.ok(!/from\s+['"]next\//.test(executableSrc), `${relPath} must not import next/* modules`);
    assert.ok(!/\bBuffer\b/.test(executableSrc), `${relPath} must not rely on Node Buffer`);
    assert.ok(!/\bprocess\./.test(executableSrc), `${relPath} must not read process.*`);
    assert.ok(!/\brequire\s*\(/.test(executableSrc), `${relPath} must not call require()`);
  }

  const workerHelpersSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'src', 'helpers.ts'),
    'utf8'
  );
  assert.ok(
    workerHelpersSrc.includes('shared-payos-core.ts'),
    'Cloudflare Worker helpers.ts must import shared-payos-core.ts directly'
  );
});

test('Phase 1 Migration 0003: Partial Unique Index idx_subscriptions_source_order_unique enforces idempotency without altering users or coupons', async () => {
  const schemaSql = fs.readFileSync(
    path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql'),
    'utf8'
  );
  const migration0003Sql = fs.readFileSync(
    path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'migrations', '0003_subscriptions_source_order_unique.sql'),
    'utf8'
  );
  const executableMigrationSql = migration0003Sql
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();

  // Verify executable migration SQL does NOT alter or recreate users or coupons
  assert.ok(!/\busers\b/i.test(executableMigrationSql), 'Migration 0003 must not touch users table');
  assert.ok(!/\bcoupons\b/i.test(executableMigrationSql), 'Migration 0003 must not touch coupons table');
  assert.ok(
    /^CREATE\s+UNIQUE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_subscriptions_source_order_unique\s+ON\s+subscriptions\(source_order_id\)\s+WHERE\s+source_order_id\s+IS\s+NOT\s+NULL;$/i.test(
      executableMigrationSql.replace(/\s+/g, ' ')
    ),
    `Migration 0003 should contain strictly the single partial unique index statement, got: ${executableMigrationSql}`
  );

  // 1. Test on a legacy production-like DB (pre-0003) + apply migration 0003 twice (idempotent)
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA foreign_keys = ON;');
    // Apply full schema WITHOUT the new index to simulate current production D1 state
    const pre0003Schema = schemaSql.replace(
      /CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_source_order_unique[^\n]*\n?/,
      ''
    );
    db.exec(pre0003Schema);

    const beforeUsersDdl = (
      db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get() as {
        sql: string;
      }
    ).sql;
    const beforeCouponsDdl = (
      db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='coupons'").get() as {
        sql: string;
      }
    ).sql;

    // Apply migration 0003 (twice to verify IF NOT EXISTS idempotency)
    db.exec(migration0003Sql);
    db.exec(migration0003Sql);

    // users & coupons DDL strictly unchanged
    const afterUsersDdl = (
      db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get() as {
        sql: string;
      }
    ).sql;
    const afterCouponsDdl = (
      db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='coupons'").get() as {
        sql: string;
      }
    ).sql;
    assert.equal(afterUsersDdl, beforeUsersDdl);
    assert.equal(afterCouponsDdl, beforeCouponsDdl);

    const now = '2026-12-27T12:00:00.000Z';
    db.prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, plan_tier, created_at, updated_at)
       VALUES ('u1', 'tester1', 'Tester 1', 'learner', 'pbkdf2$1$a$b', 'free', ?, ?)`
    ).run(now, now);

    // Multiple NULL source_order_id rows (e.g. manual grant + club code) MUST be allowed
    db.prepare(
      `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, created_at, updated_at)
       VALUES ('sub_null_1', 'u1', 'club', 'active', ?, ?, NULL, ?, ?)`
    ).run(now, now, now, now);
    db.prepare(
      `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, created_at, updated_at)
       VALUES ('sub_null_2', 'u1', 'pro', 'active', ?, ?, NULL, ?, ?)`
    ).run(now, now, now, now);

    // First paid-order subscription succeeds
    db.prepare(
      `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, created_at, updated_at)
       VALUES ('sub_ord_1', 'u1', 'pro', 'active', ?, ?, 'ord_payos_001', ?, ?)`
    ).run(now, now, now, now);

    // Duplicate non-null source_order_id MUST fail with UNIQUE constraint
    assert.throws(
      () =>
        db
          .prepare(
            `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, created_at, updated_at)
             VALUES ('sub_ord_dup', 'u1', 'pro', 'active', ?, ?, 'ord_payos_001', ?, ?)`
          )
          .run(now, now, now, now),
      /UNIQUE constraint failed/
    );

    // L2 NULL discipline proof: empty string '' is NOT NULL and DOES collide on 2nd insert
    db.prepare(
      `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, created_at, updated_at)
       VALUES ('sub_empty_1', 'u1', 'pro', 'active', ?, ?, '', ?, ?)`
    ).run(now, now, now, now);
    assert.throws(
      () =>
        db
          .prepare(
            `INSERT INTO subscriptions (id, user_id, plan_tier, status, started_at, expires_at, source_order_id, created_at, updated_at)
             VALUES ('sub_empty_2', 'u1', 'pro', 'active', ?, ?, '', ?, ?)`
          )
          .run(now, now, now, now),
      /UNIQUE constraint failed/
    );

    // Verify SQLite uses the partial unique index for source_order_id lookup
    const planRows = db
      .prepare("EXPLAIN QUERY PLAN SELECT 1 FROM subscriptions WHERE source_order_id = 'ord_payos_001'")
      .all() as Array<{ detail?: string }>;
    const planText = planRows.map((r) => String(r.detail || '')).join(' | ');
    assert.ok(
      planText.includes('idx_subscriptions_source_order_unique'),
      `Expected query plan to use idx_subscriptions_source_order_unique, got: ${planText}`
    );

    // L2 Rollback verification: DROP INDEX IF EXISTS cleanly removes the index without data loss
    db.exec('DROP INDEX IF EXISTS idx_subscriptions_source_order_unique;');
    const afterDrop = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='index' AND name='idx_subscriptions_source_order_unique'"
      )
      .get();
    assert.equal(afterDrop, undefined);
    const remainingSubs = db.prepare('SELECT COUNT(*) AS cnt FROM subscriptions').get() as {
      cnt: number;
    };
    assert.equal(remainingSubs.cnt, 4);
  } finally {
    db.close();
  }

  // 2. Verify ensureSchema() in Worker also creates idx_subscriptions_source_order_unique
  const workerDb = new DatabaseSync(':memory:');
  try {
    workerDb.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        disabled INTEGER NOT NULL DEFAULT 0,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_login_at TEXT
      );
    `);
    await ensureSchema(createInMemoryD1Adapter(workerDb));
    const idxRow = workerDb
      .prepare(
        "SELECT name, sql FROM sqlite_master WHERE type='index' AND name='idx_subscriptions_source_order_unique'"
      )
      .get() as { name?: string; sql?: string } | undefined;
    assert.equal(idxRow?.name, 'idx_subscriptions_source_order_unique');
    assert.match(String(idxRow?.sql || ''), /WHERE\s+source_order_id\s+IS\s+NOT\s+NULL/i);
  } finally {
    workerDb.close();
  }
});
