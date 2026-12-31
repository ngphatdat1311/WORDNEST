import assert from 'node:assert/strict';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { NextRequest as NextRequestType } from 'next/server';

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
        if (fsSync.existsSync(full) && fsSync.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://') &&
      !/\.(?:[cm]?[jt]sx?|json)$/i.test(specifier)
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      for (const ext of ['.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fsSync.existsSync(full) && fsSync.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { NextRequest } = (await import('next/server')) as { NextRequest: typeof NextRequestType };

const TMP_DIR = path.join(os.tmpdir(), `wn-admin-deep-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

const ENV_BACKUP: Record<string, string | undefined> = {};
const ENV_KEYS = [
  'WORDNEST_AUTH_MODE',
  'WORDNEST_DATA_DIR',
  'WORDNEST_D1_WORKER_URL',
  'WORDNEST_D1_API_SECRET',
  'WORDNEST_CLOUD_URL',
  'WORDNEST_SESSION_SECRET',
  'RESEND_API_KEY',
];

function makeReq(url: string, opts: { method?: string; cookie?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {
    origin: 'http://localhost:3000',
    host: 'localhost:3000',
  };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  return new NextRequest(url, {
    method: opts.method || 'GET',
    headers,
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
}

describe('Admin Super Powers Deep — Groups 1, 2 & 3', () => {
  let ownerCookie = '';
  let supportCookie = '';
  let learnerCookie = '';
  let learner1Id = '';
  let learner2Id = '';
  let supportAdminId = '';

  before(async () => {
    await fs.mkdir(TMP_DIR, { recursive: true });
    for (const k of ENV_KEYS) ENV_BACKUP[k] = process.env[k];
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    process.env.WORDNEST_DATA_DIR = TMP_DIR;
    process.env.WORDNEST_D1_WORKER_URL = '';
    process.env.WORDNEST_D1_API_SECRET = '';
    process.env.WORDNEST_CLOUD_URL = '';
    process.env.WORDNEST_SESSION_SECRET = 'test_secret_admin_deep_super_powers_32chars';
    process.env.RESEND_API_KEY = '';

    const authDb = await import('../src/lib/auth-db.server.ts');
    const owner = await authDb.dbCreateUser({
      username: 'deepowner',
      displayName: 'Deep Owner',
      password: 'Password123!',
      role: 'admin',
      email: 'deepowner@wordnest.test',
      adminScopes: ['owner'],
      actor: 'seed',
    });
    const supportAdmin = await authDb.dbCreateUser({
      username: 'deepsupport',
      displayName: 'Deep Support',
      password: 'Password123!',
      role: 'admin',
      email: 'deepsupport@wordnest.test',
      adminScopes: ['support'],
      actor: 'seed',
    });
    supportAdminId = supportAdmin.id;

    const l1 = await authDb.dbCreateUser({
      username: 'deeplearner1',
      displayName: 'Learner One',
      password: 'Password123!',
      role: 'learner',
      email: 'l1@wordnest.test',
      actor: 'seed',
    });
    const l2 = await authDb.dbCreateUser({
      username: 'deeplearner2',
      displayName: 'Learner Two',
      password: 'Password123!',
      role: 'learner',
      email: 'l2@wordnest.test',
      actor: 'seed',
    });
    learner1Id = l1.id;
    learner2Id = l2.id;

    const makeCookie = (u: Parameters<typeof authDb.createSessionToken>[0]) =>
      `${authDb.SESSION_COOKIE_NAME}=${authDb.createSessionToken(u)}`;
    ownerCookie = makeCookie(owner);
    supportCookie = makeCookie(supportAdmin);
    learnerCookie = makeCookie(l1);
  });

  after(async () => {
    for (const k of ENV_KEYS) {
      if (ENV_BACKUP[k] === undefined) delete process.env[k];
      else process.env[k] = ENV_BACKUP[k];
    }
    await fs.rm(TMP_DIR, { recursive: true, force: true });
  });

  it('1. Edits user email, blocks duplicate email (409), verifies email & allows Owner emergency 2FA reset', async () => {
    const { PATCH } = await import('../src/app/api/admin/users/[id]/route.ts');

    // Duplicate email rejected with 409
    const dupRes = await PATCH(
      makeReq(`http://localhost:3000/api/admin/users/${learner1Id}`, {
        method: 'PATCH',
        cookie: ownerCookie,
        body: { email: 'l2@wordnest.test' },
      }),
      { params: Promise.resolve({ id: learner1Id }) }
    );
    assert.equal(dupRes.status, 409);

    // Support admin blocked from manual emailVerified / resetTwoFactor (403)
    const deniedRes = await PATCH(
      makeReq(`http://localhost:3000/api/admin/users/${learner1Id}`, {
        method: 'PATCH',
        cookie: supportCookie,
        body: { emailVerified: true },
      }),
      { params: Promise.resolve({ id: learner1Id }) }
    );
    assert.equal(deniedRes.status, 403);

    // Owner updates email + emailVerified + emergency resetTwoFactor cleanly
    const okRes = await PATCH(
      makeReq(`http://localhost:3000/api/admin/users/${learner1Id}`, {
        method: 'PATCH',
        cookie: ownerCookie,
        body: { email: 'fixed-l1@wordnest.test', emailVerified: true, resetTwoFactor: true },
      }),
      { params: Promise.resolve({ id: learner1Id }) }
    );
    assert.equal(okRes.status, 200);
    const data = (await okRes.json()) as { ok: boolean; user: { email: string; emailVerified: boolean; totpEnabled: boolean } };
    assert.equal(data.ok, true);
    assert.equal(data.user.email, 'fixed-l1@wordnest.test');
    assert.equal(data.user.emailVerified, true);
    assert.equal(data.user.totpEnabled, false);
  });

  it('2. Lists per-user PayOS order history and enforces RBAC', async () => {
    const commercial = await import('../src/lib/commercial-db.server.ts');
    await commercial.commercialCreateOrder({
      orderCode: '99887766',
      userId: learner1Id,
      planTier: 'pro',
      durationDays: 30,
      amountVnd: 69000,
      discountVnd: 0,
      couponCode: null,
      paymentProvider: 'payos',
      checkoutUrl: null,
      qrCode: null,
    });

    const { GET } = await import('../src/app/api/admin/users/[id]/orders/route.ts');
    const forbidden = await GET(
      makeReq(`http://localhost:3000/api/admin/users/${learner1Id}/orders`, { cookie: learnerCookie }),
      { params: Promise.resolve({ id: learner1Id }) }
    );
    assert.equal(forbidden.status, 403);

    const res = await GET(
      makeReq(`http://localhost:3000/api/admin/users/${learner1Id}/orders`, { cookie: supportCookie }),
      { params: Promise.resolve({ id: learner1Id }) }
    );
    assert.equal(res.status, 200);
    const json = (await res.json()) as { ok: boolean; orders: Array<{ orderCode: string }> };
    assert.equal(json.ok, true);
    assert.ok(json.orders.some((o) => o.orderCode === '99887766'));
  });

  it('3. Executes Bulk Plan Grant & Bulk Disable/Enable safely with RBAC', async () => {
    const { POST } = await import('../src/app/api/admin/users/bulk/route.ts');
    const authDb = await import('../src/lib/auth-db.server.ts');

    // Support lacks billing_ops -> 403 on bulk grant_plan
    const denied = await POST(
      makeReq('http://localhost:3000/api/admin/users/bulk', {
        method: 'POST',
        cookie: supportCookie,
        body: {
          userIds: [learner1Id, learner2Id],
          action: 'grant_plan',
          planTier: 'pro',
          durationDays: 14,
          reason: 'Tang goi beta',
        },
      })
    );
    assert.equal(denied.status, 403);

    // Owner bulk grants Pro 14d to 2 learners
    const grantRes = await POST(
      makeReq('http://localhost:3000/api/admin/users/bulk', {
        method: 'POST',
        cookie: ownerCookie,
        body: {
          userIds: [learner1Id, learner2Id],
          action: 'grant_plan',
          planTier: 'pro',
          durationDays: 14,
          mode: 'set',
          reason: 'Tang 14 ngay Pro cho nhom Closed Beta',
        },
      })
    );
    assert.equal(grantRes.status, 200);
    const grantData = (await grantRes.json()) as { ok: boolean; succeededCount: number };
    assert.equal(grantData.succeededCount, 2);
    const u1 = await authDb.dbFindUserById(learner1Id);
    const u2 = await authDb.dbFindUserById(learner2Id);
    assert.equal(u1?.planTier, 'pro');
    assert.equal(u2?.planTier, 'pro');

    // Support bulk disables learner2 (and skips admin target safely)
    const lockRes = await POST(
      makeReq('http://localhost:3000/api/admin/users/bulk', {
        method: 'POST',
        cookie: supportCookie,
        body: {
          userIds: [learner2Id, supportAdminId],
          action: 'disable',
          reason: 'Tam khoa tai khoan nghi van spam',
        },
      })
    );
    assert.equal(lockRes.status, 200);
    const lockData = (await lockRes.json()) as { succeededCount: number; skippedCount: number };
    assert.equal(lockData.succeededCount, 1);
    assert.equal(lockData.skippedCount, 1);
  });

  it('4. Lists all platform classes and deletes a class with mandatory reason', async () => {
    const teacherDb = await import('../src/lib/teacher-portal-db.server.ts');
    const created = await teacherDb.createTeacherClassroom({
      ownerUserId: learner1Id,
      ownerName: 'GV Test',
      name: 'Lop TOEIC 600',
      clubName: 'CLB Demo',
      seatLimit: 25,
    });

    const { GET, DELETE } = await import('../src/app/api/admin/classes/route.ts');
    const listRes = await GET(makeReq('http://localhost:3000/api/admin/classes', { cookie: ownerCookie }));
    assert.equal(listRes.status, 200);
    const listData = (await listRes.json()) as { ok: boolean; classes: Array<{ id: string }> };
    assert.ok(listData.classes.some((c) => c.id === created.id));

    const delRes = await DELETE(
      makeReq('http://localhost:3000/api/admin/classes', {
        method: 'DELETE',
        cookie: ownerCookie,
        body: { classId: created.id, reason: 'Xoa lop thu nghiem sau khi kiem tra' },
      })
    );
    assert.equal(delRes.status, 200);
    const delData = (await delRes.json()) as { ok: boolean; deleted: boolean };
    assert.equal(delData.deleted, true);
  });

  it('5. Waitlist delete + test/broadcast notify + Resend diagnostic email test work cleanly', async () => {
    const commercial = await import('../src/lib/commercial-db.server.ts');
    const { entry } = await commercial.commercialAddWaitlistEntry({
      email: 'founder-test@wordnest.test',
      fullName: 'Founder Tester',
      targetTrack: 'toeic_750',
      source: 'landing',
    });

    const notifyRoute = await import('../src/app/api/admin/commercial/waitlist/notify/route.ts');
    const testNotifyRes = await notifyRoute.POST(
      makeReq('http://localhost:3000/api/admin/commercial/waitlist/notify', {
        method: 'POST',
        cookie: ownerCookie,
        body: {
          mode: 'test',
          testEmail: 'owner@wordnest.test',
          subject: 'Mo ban uu dai Founders',
          message: 'Chao ban, uu dai Early-Bird WordNest da mo hom nay!',
          couponCode: 'FOUNDER300',
        },
      })
    );
    assert.equal(testNotifyRes.status, 200);

    const waitlistRoute = await import('../src/app/api/admin/commercial/waitlist/route.ts');
    const delRes = await waitlistRoute.DELETE(
      makeReq(`http://localhost:3000/api/admin/commercial/waitlist?id=${encodeURIComponent(entry.id)}`, {
        method: 'DELETE',
        cookie: ownerCookie,
      })
    );
    assert.equal(delRes.status, 200);

    const emailTestRoute = await import('../src/app/api/admin/email-test/route.ts');
    const emailRes = await emailTestRoute.POST(
      makeReq('http://localhost:3000/api/admin/email-test', {
        method: 'POST',
        cookie: ownerCookie,
        body: { to: 'owner@wordnest.test' },
      })
    );
    assert.equal(emailRes.status, 200);
    const emailJson = (await emailRes.json()) as { ok: boolean; provider: string };
    assert.equal(emailJson.ok, true);
    assert.equal(emailJson.provider, 'local_dev_preview');
  });
});
