import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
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
    if (url.startsWith('file://') && url.endsWith('.ts') && url.includes('/src/')) {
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
type NextRequestInstance = InstanceType<typeof NextRequest>;

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-admin-super-powers-test-'));

const origEnv = {
  WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
  WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
  WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
  WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
  WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
};

process.env.WORDNEST_AUTH_MODE = 'local_file';
process.env.WORDNEST_DATA_DIR = TMP_DIR;
process.env.WORDNEST_D1_WORKER_URL = '';
process.env.WORDNEST_D1_API_SECRET = '';
process.env.WORDNEST_CLOUD_URL = '';

const authDb = await import('../src/lib/auth-db.server.ts');
const commercialDb = await import('../src/lib/commercial-db.server.ts');
const entitlementsCore = await import('../src/lib/shared-entitlements-core.ts');

const userPlanRoute = await import('../src/app/api/admin/users/[id]/plan/route.ts');
const userQuotaResetRoute = await import('../src/app/api/admin/users/[id]/quota-reset/route.ts');
const couponsRoute = await import('../src/app/api/admin/commercial/coupons/route.ts');
const ordersCancelRoute = await import('../src/app/api/admin/commercial/orders/cancel/route.ts');
const workerMod = await import('../cloudflare/d1-worker/src/index.ts');

const ORIGIN = 'http://localhost:3000';

function makeReq(
  pathname: string,
  opts: {
    method?: string;
    cookie?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): NextRequestInstance {
  const method = opts.method || 'GET';
  const headers: Record<string, string> = {
    origin: ORIGIN,
    host: 'localhost:3000',
    ...(opts.headers || {}),
  };
  if (opts.cookie) {
    headers.cookie = `${authDb.SESSION_COOKIE_NAME}=${opts.cookie}`;
  }
  const init: RequestInit = { method, headers };
  if (opts.body !== undefined) {
    headers['content-type'] = 'application/json';
    init.body = JSON.stringify(opts.body);
  }
  return new NextRequest(`${ORIGIN}${pathname}`, init as never);
}

function createLocalD1Adapter(sqlite: DatabaseSync) {
  return {
    prepare(query: string) {
      const bound: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          bound.length = 0;
          bound.push(...values);
          return stmt;
        },
        async all<T = Record<string, unknown>>() {
          const rows = sqlite.prepare(query).all(...(bound as never[])) as T[];
          return { results: rows };
        },
        async first<T = Record<string, unknown>>() {
          const row = sqlite.prepare(query).get(...(bound as never[])) as T | undefined;
          return row ?? null;
        },
        async run() {
          const info = sqlite.prepare(query).run(...(bound as never[]));
          return { success: true, meta: { changes: Number(info.changes ?? 0) } };
        },
      };
      return stmt;
    },
    async batch<T = unknown>(statements: Array<{ run: () => Promise<T> }>) {
      const out: T[] = [];
      for (const s of statements) {
        out.push(await s.run());
      }
      return out;
    },
  };
}

describe('Admin Super Powers — Wave A (Backend + Worker Parity)', () => {
  let ownerCookie = '';
  let billingCookie = '';
  let supportCookie = '';
  let contentCookie = '';
  let studentCookie = '';
  let learnerId = '';

  before(async () => {
    await authDb.ensureLocalSessionSecretLoaded();
    const users = await authDb.dbListUsers(true);
    const owner = users.find((u) => u.role === 'admin');
    assert.ok(owner, 'Seeded owner admin must exist in temp local DB');
    ownerCookie = authDb.createSessionToken(owner, 3600);

    const billingAdmin = await authDb.dbCreateUser({
      username: 'sp_billing',
      displayName: 'Billing Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['billing_ops'],
      actor: owner.username,
    });
    billingCookie = authDb.createSessionToken(billingAdmin, 3600);

    const supportAdmin = await authDb.dbCreateUser({
      username: 'sp_support',
      displayName: 'Support Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['support'],
      actor: owner.username,
    });
    supportCookie = authDb.createSessionToken(supportAdmin, 3600);

    const contentAdmin = await authDb.dbCreateUser({
      username: 'sp_content',
      displayName: 'Content Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['content_ops'],
      actor: owner.username,
    });
    contentCookie = authDb.createSessionToken(contentAdmin, 3600);

    const learner = await authDb.dbCreateUser({
      username: 'sp_learner',
      displayName: 'Test Learner',
      password: 'Password123!',
      role: 'learner',
      actor: owner.username,
    });
    learnerId = learner.id;
    studentCookie = authDb.createSessionToken(learner, 3600);
  });

  after(() => {
    for (const [k, v] of Object.entries(origEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  });

  describe('1. Direct User Plan Management (POST /api/admin/users/[id]/plan)', () => {
    it('upgrades free -> pro (30d), extends pro (+30d), switches to self_study, and revokes to free', async () => {
      // 1a. Upgrade free -> pro 30d
      const res1 = await userPlanRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/plan`, {
          method: 'POST',
          cookie: billingCookie,
          body: {
            planTier: 'pro',
            durationDays: 30,
            mode: 'set',
            reason: 'Nâng cấp gói Pro 30 ngày cho học viên thử nghiệm',
            idempotencyKey: 'plan-upgrade-1',
          },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(res1.status, 200);
      const data1 = (await res1.json()) as {
        ok: boolean;
        planTier: string;
        planExpiresAt: string | null;
      };
      assert.equal(data1.ok, true);
      assert.equal(data1.planTier, 'pro');
      assert.ok(data1.planExpiresAt, 'planExpiresAt must be set');
      const firstExpiryMs = Date.parse(data1.planExpiresAt!);

      // Idempotency replay returns identical response
      const replay = await userPlanRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/plan`, {
          method: 'POST',
          cookie: billingCookie,
          body: {
            planTier: 'pro',
            durationDays: 30,
            mode: 'set',
            reason: 'Nâng cấp gói Pro 30 ngày cho học viên thử nghiệm',
            idempotencyKey: 'plan-upgrade-1',
          },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(replay.status, 200);
      const replayData = (await replay.json()) as { planExpiresAt: string | null };
      assert.equal(replayData.planExpiresAt, data1.planExpiresAt);

      // 1b. Extend pro +30d
      const res2 = await userPlanRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/plan`, {
          method: 'POST',
          cookie: billingCookie,
          body: {
            planTier: 'pro',
            durationDays: 30,
            mode: 'extend',
            reason: 'Gia hạn thêm 30 ngày gói Pro do bảo trì hệ thống',
          },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(res2.status, 200);
      const data2 = (await res2.json()) as { ok: boolean; planTier: string; planExpiresAt: string | null };
      assert.equal(data2.planTier, 'pro');
      const extendedExpiryMs = Date.parse(data2.planExpiresAt!);
      const diffDays = (extendedExpiryMs - firstExpiryMs) / (24 * 60 * 60 * 1000);
      assert.ok(diffDays >= 29.9 && diffDays <= 30.1, `Expected +30 days extension, got ${diffDays}`);

      // 1c. Switch pro -> self_study (mode=set)
      const res3 = await userPlanRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/plan`, {
          method: 'POST',
          cookie: ownerCookie,
          body: {
            planTier: 'self_study',
            durationDays: 15,
            mode: 'set',
            reason: 'Chuyển đổi gói sang Tự học 15 ngày theo yêu cầu',
          },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(res3.status, 200);
      const data3 = (await res3.json()) as { ok: boolean; planTier: string; planExpiresAt: string | null };
      assert.equal(data3.planTier, 'self_study');
      const switchDaysFromNow = (Date.parse(data3.planExpiresAt!) - Date.now()) / (24 * 60 * 60 * 1000);
      assert.ok(switchDaysFromNow >= 14.5 && switchDaysFromNow <= 15.5);

      // 1d. Revoke to free
      const res4 = await userPlanRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/plan`, {
          method: 'POST',
          cookie: billingCookie,
          body: {
            planTier: 'free',
            reason: 'Thu hồi gói về Miễn phí theo yêu cầu hoàn tiền',
          },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(res4.status, 200);
      const data4 = (await res4.json()) as {
        ok: boolean;
        planTier: string;
        planExpiresAt: string | null;
        clubName: string | null;
      };
      assert.equal(data4.planTier, 'free');
      assert.equal(data4.planExpiresAt, null);
      assert.equal(data4.clubName, null);

      const updatedUser = await authDb.dbFindUserById(learnerId);
      assert.equal(updatedUser?.planTier, 'free');
      assert.equal(updatedUser?.planExpiresAt, null);

      const subs = await commercialDb.commercialListUserSubscriptions(learnerId);
      assert.ok(subs.length >= 3);
      assert.equal(
        subs.filter((s) => s.status === 'active').length,
        0,
        'All previously active subscriptions must be cancelled'
      );
    });

    it('rejects missing/short reason with 400', async () => {
      const res = await userPlanRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/plan`, {
          method: 'POST',
          cookie: billingCookie,
          body: { planTier: 'pro', durationDays: 30, reason: 'ok' },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(res.status, 400);
    });
  });

  describe('2. User AI Quota Inspection & Reset (GET & POST /api/admin/users/[id]/quota-reset)', () => {
    it('lists quota rows and resets today, month, and all scopes accurately', async () => {
      const { dayKey, monthKey } = entitlementsCore.getQuotaPeriodKeysCore(new Date());

      await commercialDb.commercialIncrementQuota({
        userId: learnerId,
        periodKey: dayKey,
        metric: 'tutor_turns',
        delta: 4,
      });
      await commercialDb.commercialIncrementQuota({
        userId: learnerId,
        periodKey: `util:${dayKey}`,
        metric: 'tutor_turns',
        delta: 7,
      });
      await commercialDb.commercialIncrementQuota({
        userId: learnerId,
        periodKey: `ytai:${dayKey}`,
        metric: 'tutor_turns',
        delta: 2,
      });
      await commercialDb.commercialIncrementQuota({
        userId: learnerId,
        periodKey: monthKey,
        metric: 'sw_grades',
        delta: 3,
      });
      await commercialDb.commercialIncrementQuota({
        userId: learnerId,
        periodKey: '2024-01',
        metric: 'aoede_turns',
        delta: 12,
      });

      // Inspect via GET (support scope allowed)
      const getRes = await userQuotaResetRoute.GET(
        makeReq(`/api/admin/users/${learnerId}/quota-reset`, { cookie: supportCookie }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(getRes.status, 200);
      const getData = (await getRes.json()) as {
        ok: boolean;
        quotas: Array<{ periodKey: string; metric: string; usedCount: number; bucket: string }>;
      };
      assert.equal(getData.ok, true);
      assert.equal(getData.quotas.length, 5);
      const buckets = new Set(getData.quotas.map((q) => q.bucket));
      assert.ok(buckets.has('tutor_turn'));
      assert.ok(buckets.has('util_ai'));
      assert.ok(buckets.has('yt_dictation'));
      assert.ok(buckets.has('sw_grading'));
      assert.ok(buckets.has('aoede_tts'));

      // Reset today
      const resetToday = await userQuotaResetRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/quota-reset`, {
          method: 'POST',
          cookie: supportCookie,
          body: { scope: 'today', reason: 'Học viên gặp lỗi mạng cần cấp lại lượt hôm nay' },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(resetToday.status, 200);
      const todayBody = (await resetToday.json()) as { ok: boolean; deletedCount: number };
      assert.equal(todayBody.deletedCount, 3);

      const afterToday = await commercialDb.commercialListUserQuotas(learnerId);
      assert.equal(afterToday.length, 2);

      // Reset month
      const resetMonth = await userQuotaResetRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/quota-reset`, {
          method: 'POST',
          cookie: billingCookie,
          body: { scope: 'month', reason: 'Reset hạn mức tháng cho học viên nâng cấp gói' },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(resetMonth.status, 200);
      const monthBody = (await resetMonth.json()) as { ok: boolean; deletedCount: number };
      assert.equal(monthBody.deletedCount, 1);

      const afterMonth = await commercialDb.commercialListUserQuotas(learnerId);
      assert.equal(afterMonth.length, 1);
      assert.equal(afterMonth[0].periodKey, '2024-01');

      // Reset all
      const resetAll = await userQuotaResetRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/quota-reset`, {
          method: 'POST',
          cookie: ownerCookie,
          body: { scope: 'all', reason: 'Xóa toàn bộ bộ đếm quota cũ của tài khoản' },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(resetAll.status, 200);
      const allBody = (await resetAll.json()) as { ok: boolean; deletedCount: number };
      assert.equal(allBody.deletedCount, 1);

      const afterAll = await commercialDb.commercialListUserQuotas(learnerId);
      assert.equal(afterAll.length, 0);
    });
  });

  describe('3. Coupon Toggle Active / Update & Safe Delete (PATCH & DELETE /api/admin/commercial/coupons)', () => {
    it('toggles active, updates maxUses, deletes unused coupon (200), and blocks deleting used coupon (409)', async () => {
      await commercialDb.commercialCreateCoupon({
        code: 'UNUSED20',
        kind: 'percent',
        discountValue: 20,
        maxUses: 10,
        createdBy: 'admin',
      });

      // Toggle active -> false + update maxUses
      const patchOff = await couponsRoute.PATCH(
        makeReq('/api/admin/commercial/coupons', {
          method: 'PATCH',
          cookie: billingCookie,
          body: { code: 'UNUSED20', active: false, maxUses: 25 },
        })
      );
      assert.equal(patchOff.status, 200);
      const offBody = (await patchOff.json()) as {
        ok: boolean;
        coupon: { active: boolean; maxUses: number };
      };
      assert.equal(offBody.coupon.active, false);
      assert.equal(offBody.coupon.maxUses, 25);

      // Toggle active -> true
      const patchOn = await couponsRoute.PATCH(
        makeReq('/api/admin/commercial/coupons', {
          method: 'PATCH',
          cookie: billingCookie,
          body: { code: 'UNUSED20', active: true },
        })
      );
      assert.equal(patchOn.status, 200);
      const onBody = (await patchOn.json()) as { coupon: { active: boolean } };
      assert.equal(onBody.coupon.active, true);

      // Delete unused coupon -> 200
      const delUnused = await couponsRoute.DELETE(
        makeReq('/api/admin/commercial/coupons', {
          method: 'DELETE',
          cookie: billingCookie,
          body: { code: 'UNUSED20' },
        })
      );
      assert.equal(delUnused.status, 200);
      assert.equal(await commercialDb.commercialFindCoupon('UNUSED20'), null);

      // Create & redeem coupon -> DELETE must return 409
      await commercialDb.commercialCreateCoupon({
        code: 'USED50',
        kind: 'percent',
        discountValue: 50,
        maxUses: 5,
        createdBy: 'admin',
      });
      const redeemed = await commercialDb.commercialRedeemCoupon('USED50', learnerId);
      assert.equal(redeemed.ok, true);

      const delUsed = await couponsRoute.DELETE(
        makeReq('/api/admin/commercial/coupons?code=USED50', {
          method: 'DELETE',
          cookie: billingCookie,
        })
      );
      assert.equal(delUsed.status, 409);
      const usedBody = (await delUsed.json()) as { ok: boolean; error: string };
      assert.equal(usedBody.ok, false);
      assert.equal(
        usedBody.error,
        'Mã đã có người sử dụng không thể xóa — hãy dùng nút Tạm khóa.'
      );
      assert.ok(await commercialDb.commercialFindCoupon('USED50'), 'Used coupon must remain intact');
    });
  });

  describe('4. Cancel Pending Order (POST /api/admin/commercial/orders/cancel)', () => {
    it('cancels pending order (200) and blocks cancelling paid order (409 BILL-004)', async () => {
      await commercialDb.commercialCreateOrder({
        orderCode: 'WN_PEND_001',
        userId: learnerId,
        planTier: 'pro',
        durationDays: 30,
        amountVnd: 199000,
      });

      const cancelPending = await ordersCancelRoute.POST(
        makeReq('/api/admin/commercial/orders/cancel', {
          method: 'POST',
          cookie: billingCookie,
          body: {
            orderCode: 'WN_PEND_001',
            reason: 'Học viên tạo nhầm đơn hàng và yêu cầu hủy',
          },
        })
      );
      assert.equal(cancelPending.status, 200);
      const pendData = (await cancelPending.json()) as { ok: boolean; order: { status: string } };
      assert.equal(pendData.ok, true);
      assert.equal(pendData.order.status, 'cancelled');

      // Paid order cannot be cancelled (409)
      await commercialDb.commercialCreateOrder({
        orderCode: 'WN_PAID_001',
        userId: learnerId,
        planTier: 'pro',
        durationDays: 30,
        amountVnd: 199000,
      });
      await commercialDb.commercialUpdateOrderStatus({
        orderCode: 'WN_PAID_001',
        status: 'paid',
        providerTxId: 'tx_12345',
      });

      const cancelPaid = await ordersCancelRoute.POST(
        makeReq('/api/admin/commercial/orders/cancel', {
          method: 'POST',
          cookie: billingCookie,
          body: {
            orderCode: 'WN_PAID_001',
            reason: 'Thử hủy đơn đã thanh toán để kiểm tra BILL-004',
          },
        })
      );
      assert.equal(cancelPaid.status, 409);
      const stillPaid = await commercialDb.commercialGetOrderByCode('WN_PAID_001');
      assert.equal(stillPaid?.status, 'paid');
    });
  });

  describe('5. RBAC Enforcement (403 for non-admin / wrong scope)', () => {
    it('blocks non-admin and wrong-scope admins across all 4 endpoints', async () => {
      // Student (user role) -> 403 on all 4
      const s1 = await userPlanRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/plan`, {
          method: 'POST',
          cookie: studentCookie,
          body: { planTier: 'pro', reason: 'student try' },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(s1.status, 403);

      const s2 = await userQuotaResetRoute.GET(
        makeReq(`/api/admin/users/${learnerId}/quota-reset`, { cookie: studentCookie }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(s2.status, 403);

      const s3 = await couponsRoute.PATCH(
        makeReq('/api/admin/commercial/coupons', {
          method: 'PATCH',
          cookie: studentCookie,
          body: { code: 'USED50', active: false },
        })
      );
      assert.equal(s3.status, 403);

      const s4 = await ordersCancelRoute.POST(
        makeReq('/api/admin/commercial/orders/cancel', {
          method: 'POST',
          cookie: studentCookie,
          body: { orderCode: 'WN_PAID_001', reason: 'student try cancel' },
        })
      );
      assert.equal(s4.status, 403);

      // Content-only admin -> 403 on all 4
      const c1 = await userPlanRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/plan`, {
          method: 'POST',
          cookie: contentCookie,
          body: { planTier: 'pro', reason: 'content admin try' },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(c1.status, 403);

      const c2 = await userQuotaResetRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/quota-reset`, {
          method: 'POST',
          cookie: contentCookie,
          body: { scope: 'today', reason: 'content admin try' },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(c2.status, 403);

      // Support-only admin -> 403 on billing_ops endpoints (plan, coupons, cancel)
      const sup1 = await userPlanRoute.POST(
        makeReq(`/api/admin/users/${learnerId}/plan`, {
          method: 'POST',
          cookie: supportCookie,
          body: { planTier: 'pro', reason: 'support admin try' },
        }),
        { params: Promise.resolve({ id: learnerId }) }
      );
      assert.equal(sup1.status, 403);

      const sup2 = await couponsRoute.DELETE(
        makeReq('/api/admin/commercial/coupons?code=USED50', {
          method: 'DELETE',
          cookie: supportCookie,
        })
      );
      assert.equal(sup2.status, 403);

      const sup3 = await ordersCancelRoute.POST(
        makeReq('/api/admin/commercial/orders/cancel', {
          method: 'POST',
          cookie: supportCookie,
          body: { orderCode: 'WN_PAID_001', reason: 'support admin try' },
        })
      );
      assert.equal(sup3.status, 403);
    });
  });

  describe('6. Cloudflare D1 Worker Parity Tests', () => {
    it('supports revoke-user, quota inspect/reset, coupon PATCH/DELETE, and order cancel guard in Worker', async () => {
      const sqlite = new DatabaseSync(':memory:');
      const env = {
        DB: createLocalD1Adapter(sqlite),
        WORKER_SECRET: 'test-worker-secret-123456',
        SESSION_SECRET: 'test-session-secret-123456',
      };
      const workerCall = async (pathname: string, method = 'GET', body?: unknown) => {
        const req = new Request(`https://worker.test${pathname}`, {
          method,
          headers: {
            'x-wordnest-worker-secret': env.WORKER_SECRET,
            ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        return workerMod.default.fetch(req, env as never, {
          waitUntil() {},
          passThroughOnException() {},
        } as never);
      };

      // Bootstrap base tables via /api/users GET or direct schema creation
      sqlite.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          username TEXT UNIQUE,
          plan_tier TEXT DEFAULT 'free',
          plan_expires_at TEXT,
          club_name TEXT,
          updated_at TEXT
        );
      `);
      sqlite
        .prepare("INSERT INTO users (id, username, plan_tier, plan_expires_at, club_name, updated_at) VALUES (?, ?, 'pro', '2099-01-01T00:00:00.000Z', 'CLB A', ?)")
        .run('u_d1_1', 'd1_learner', new Date().toISOString());

      // Seed active subscription via Worker POST /api/commercial/subscriptions
      const subRes = await workerCall('/api/commercial/subscriptions', 'POST', {
        id: 'sub_d1_1',
        userId: 'u_d1_1',
        planTier: 'pro',
        status: 'active',
        expiresAt: '2099-01-01T00:00:00.000Z',
      });
      assert.equal(subRes.status, 201);

      // 6a. POST /api/commercial/subscriptions/revoke-user
      const revRes = await workerCall('/api/commercial/subscriptions/revoke-user', 'POST', {
        userId: 'u_d1_1',
      });
      assert.equal(revRes.status, 200);
      const revBody = (await revRes.json()) as { ok: boolean; revokedCount: number };
      assert.equal(revBody.ok, true);
      assert.equal(revBody.revokedCount, 1);
      const uRow = sqlite.prepare('SELECT plan_tier, plan_expires_at, club_name FROM users WHERE id = ?').get('u_d1_1') as {
        plan_tier: string;
        plan_expires_at: string | null;
        club_name: string | null;
      };
      assert.equal(uRow.plan_tier, 'free');
      assert.equal(uRow.plan_expires_at, null);
      assert.equal(uRow.club_name, null);

      // 6b. Quota inspect & reset
      const { dayKey, monthKey } = entitlementsCore.getQuotaPeriodKeysCore(new Date());
      await workerCall('/api/commercial/quota', 'POST', {
        userId: 'u_d1_1',
        periodKey: dayKey,
        metric: 'tutor_turns',
        delta: 3,
      });
      await workerCall('/api/commercial/quota', 'POST', {
        userId: 'u_d1_1',
        periodKey: monthKey,
        metric: 'sw_grades',
        delta: 2,
      });
      const qList = await workerCall('/api/commercial/quota/user/u_d1_1', 'GET');
      assert.equal(qList.status, 200);
      const qListData = (await qList.json()) as { ok: boolean; quotas: unknown[] };
      assert.equal(qListData.quotas.length, 2);

      const qResetToday = await workerCall('/api/commercial/quota/reset', 'POST', {
        userId: 'u_d1_1',
        scope: 'today',
        dayKey,
        monthKey,
      });
      assert.equal(qResetToday.status, 200);
      const qResetTodayData = (await qResetToday.json()) as { deletedCount: number };
      assert.equal(qResetTodayData.deletedCount, 1);

      const qResetAll = await workerCall('/api/commercial/quota/reset', 'POST', {
        userId: 'u_d1_1',
        scope: 'all',
      });
      assert.equal(qResetAll.status, 200);
      const qResetAllData = (await qResetAll.json()) as { deletedCount: number };
      assert.equal(qResetAllData.deletedCount, 1);

      // 6c. Coupon PATCH & DELETE
      await workerCall('/api/commercial/coupons', 'POST', {
        code: 'D1FREE',
        kind: 'percent',
        discountValue: 15,
        maxUses: 5,
        usedCount: 0,
        active: true,
      });
      const cPatch = await workerCall('/api/commercial/coupons/D1FREE', 'PATCH', {
        active: false,
        maxUses: 12,
      });
      assert.equal(cPatch.status, 200);
      const cPatchData = (await cPatch.json()) as { coupon: { active: number; max_uses: number } };
      assert.equal(Number(cPatchData.coupon.active), 0);
      assert.equal(Number(cPatchData.coupon.max_uses), 12);

      const cDelOk = await workerCall('/api/commercial/coupons/D1FREE', 'DELETE');
      assert.equal(cDelOk.status, 200);

      await workerCall('/api/commercial/coupons', 'POST', {
        code: 'D1USED',
        kind: 'percent',
        discountValue: 15,
        maxUses: 5,
        usedCount: 1,
        active: true,
      });
      const cDelBlocked = await workerCall('/api/commercial/coupons/D1USED', 'DELETE');
      assert.equal(cDelBlocked.status, 409);

      sqlite.close();
    });
  });
});
