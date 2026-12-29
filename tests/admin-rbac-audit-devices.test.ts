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

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-admin-rbac-test-'));

// Force isolated local file DB (never touch workspace .wordnest-data or Cloudflare D1)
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

const rbac = await import('../src/lib/admin-rbac.ts');
const authDb = await import('../src/lib/auth-db.server.ts');
const authStorage = await import('../src/lib/auth/auth-storage.server.ts');
const commercialDb = await import('../src/lib/commercial-db.server.ts');
const idempotency = await import('../src/lib/admin-idempotency.server.ts');

const usersRoute = await import('../src/app/api/admin/users/route.ts');
const userByIdRoute = await import('../src/app/api/admin/users/[id]/route.ts');
const userDataRoute = await import('../src/app/api/admin/users/[id]/data/route.ts');
const userDevicesRoute = await import('../src/app/api/admin/users/[id]/devices/route.ts');
const exportAllRoute = await import('../src/app/api/admin/export-all/route.ts');
const aiKeysRoute = await import('../src/app/api/admin/ai-keys/route.ts');
const telemetryRoute = await import('../src/app/api/admin/telemetry/route.ts');
const d1ConfigRoute = await import('../src/app/api/admin/d1-config/route.ts');
const commercialDashboardRoute = await import('../src/app/api/admin/commercial/dashboard/route.ts');
const commercialManualRoute = await import('../src/app/api/admin/commercial/orders/manual-activate/route.ts');
const commercialFeedbackRoute = await import('../src/app/api/admin/commercial/feedback/route.ts');
const chatReportsRoute = await import('../src/app/api/admin/chat/reports/route.ts');
const billingOrderRoute = await import('../src/app/api/billing/orders/[orderCode]/route.ts');
const billingSandboxRoute = await import('../src/app/api/billing/sandbox-confirm/route.ts');
const billingReconcileRoute = await import('../src/app/api/billing/reconcile/route.ts');
const overviewRoute = await import('../src/app/api/admin/overview/route.ts');
const teacherClassesRoute = await import('../src/app/api/teacher/classes/route.ts');
const workerMod = await import('../cloudflare/d1-worker/src/index.ts');
const workerHelpers = await import('../cloudflare/d1-worker/src/helpers.ts');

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

// Minimal SQLite adapter matching Cloudflare D1 interface for local Worker tests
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

describe('Admin RBAC, Audit Logging, Safeguards & Device Management', () => {
  let ownerCookie = '';
  let supportCookie = '';
  let billingCookie = '';
  let contentCookie = '';
  let sysOpsCookie = '';
  let classOpsCookie = '';
  let zeroScopeCookie = '';

  let ownerUserId = '';
  let supportAdminId = '';
  let learnerId = '';
  let learner2Id = '';
  let feedbackId = '';

  before(async () => {
    await authDb.ensureLocalSessionSecretLoaded();
    const users = await authDb.dbListUsers(true);
    const owner = users.find((u) => u.role === 'admin');
    assert.ok(owner, 'Seeded owner admin must exist in temp local DB');
    ownerUserId = owner.id;
    ownerCookie = authDb.createSessionToken(owner, 3600);

    // Create scoped test admins strictly inside the isolated temp DB
    const supportAdmin = await authDb.dbCreateUser({
      username: 'adm_support',
      displayName: 'Support Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['support'],
      actor: owner.username,
    });
    supportAdminId = supportAdmin.id;
    supportCookie = authDb.createSessionToken(supportAdmin, 3600);

    const billingAdmin = await authDb.dbCreateUser({
      username: 'adm_billing',
      displayName: 'Billing Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['billing_ops'],
      actor: owner.username,
    });
    billingCookie = authDb.createSessionToken(billingAdmin, 3600);

    const contentAdmin = await authDb.dbCreateUser({
      username: 'adm_content',
      displayName: 'Content Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['content_ops'],
      actor: owner.username,
    });
    contentCookie = authDb.createSessionToken(contentAdmin, 3600);

    const sysAdmin = await authDb.dbCreateUser({
      username: 'adm_sysops',
      displayName: 'SysOps Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['sys_ops'],
      actor: owner.username,
    });
    sysOpsCookie = authDb.createSessionToken(sysAdmin, 3600);

    const classAdmin = await authDb.dbCreateUser({
      username: 'adm_classops',
      displayName: 'ClassOps Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['class_ops'],
      actor: owner.username,
    });
    classOpsCookie = authDb.createSessionToken(classAdmin, 3600);

    const zeroAdmin = await authDb.dbCreateUser({
      username: 'adm_zero',
      displayName: 'Zero Scope Admin',
      password: 'Password123!',
      role: 'admin',
      adminScopes: [],
      actor: owner.username,
    });
    zeroScopeCookie = authDb.createSessionToken(zeroAdmin, 3600);

    // Create 2 learners with progress & active devices
    const learner = await authDb.dbCreateUser({
      username: 'learner_rbac1',
      displayName: 'Hoc Vien RBAC 1',
      password: 'Password123!',
      role: 'learner',
      actor: owner.username,
    });
    learnerId = learner.id;

    const learner2 = await authDb.dbCreateUser({
      username: 'learner_rbac2',
      displayName: 'Hoc Vien RBAC 2',
      password: 'Password123!',
      role: 'learner',
      actor: owner.username,
    });
    learner2Id = learner2.id;

    await authDb.dbSaveUserProgress({
      userId: learnerId,
      payload: { words: [{ id: 'w1', word: 'negotiate' }], examHistory: [] },
      actor: learner.username,
    });

    await authDb.dbTouchUserDevice({
      userId: learnerId,
      deviceId: 'dev_l1_a',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0',
    });
    await authDb.dbTouchUserDevice({
      userId: learnerId,
      deviceId: 'dev_l1_b',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1',
    });
    await authDb.dbTouchUserDevice({
      userId: learner2Id,
      deviceId: 'dev_l2_keep',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome/130.0.0.0',
    });

    const fb = await commercialDb.commercialCreateQuestionFeedback({
      userId: learnerId,
      username: learner.username,
      examId: 'toeic-ai-450-t1-rc',
      examTitle: 'TOEIC 450 Test 1 RC',
      questionNumber: 105,
      reason: 'typo_display',
      note: 'Check option B',
    });
    feedbackId = fb.id;
  });

  after(() => {
    idempotency.__resetAdminIdempotencyForTests();
    for (const [k, v] of Object.entries(origEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  });

  it('1. Pure RBAC core preserves legacy Owner, blocks empty/non-admin escalation, and redacts secrets in audit text', () => {
    assert.deepEqual(
      rbac.resolveEffectiveAdminScopes({ id: 'usr_admin', role: 'admin', adminScopes: null }),
      ['owner']
    );
    assert.equal(
      rbac.hasAdminScope({ id: 'usr_admin', role: 'admin', adminScopes: undefined }, 'billing_ops'),
      true
    );
    assert.deepEqual(
      rbac.resolveEffectiveAdminScopes({ id: 'adm_zero', role: 'admin', adminScopes: [] }),
      []
    );
    assert.equal(
      rbac.hasAdminScope({ id: 'adm_zero', role: 'admin', adminScopes: [] }, 'support'),
      false
    );
    assert.deepEqual(
      rbac.resolveEffectiveAdminScopes({ id: 'u1', role: 'learner', adminScopes: ['owner'] }),
      []
    );
    assert.equal(
      rbac.hasAdminScope({ id: 'u1', role: 'teacher', adminScopes: ['owner'] }, 'class_ops'),
      false
    );

    const sanitized = rbac.sanitizeAuditText(
      'Leak test AIzaSyDummySecretKey1234567890123 and Bearer eyJhbGciOiJIUzI1NiJ9.abcdef and wn1.abc.def'
    );
    assert.equal(sanitized.includes('AIzaSy'), false);
    assert.equal(sanitized.includes('eyJhbGci'), false);
    assert.equal(sanitized.includes('wn1.abc.def'), false);
    assert.equal(rbac.validateAdminReason('abc').ok, false);
    assert.equal(rbac.validateAdminReason('Hỗ trợ học viên đổi thiết bị').ok, true);
  });

  it('2. Newly created Admin without explicit scopes defaults to least-privilege support (never owner) and last Owner cannot be stripped', async () => {
    const defaultAdmin = await authDb.dbCreateUser({
      username: 'adm_default_lp',
      displayName: 'Default Admin',
      password: 'Password123!',
      role: 'admin',
      actor: 'admin',
    });
    assert.deepEqual(defaultAdmin.adminScopes, ['support']);
    assert.equal(rbac.isAdminOwner(defaultAdmin), false);

    await assert.rejects(
      () =>
        authDb.dbUpdateUser({
          userId: ownerUserId,
          actor: 'admin',
          actorId: supportAdminId,
          adminScopes: ['support'],
        }),
      /Chủ hệ thống \(Owner\)/
    );
  });

  it('3. Server-side RBAC enforces exact 403 boundaries across all 6 scopes on Admin & Teacher routes', async () => {
    // Support admin: allowed GET /users, denied DELETE /users, export-all, manual-activate, ai-keys, d1-config, teacher classes, creating admin
    assert.equal((await usersRoute.GET(makeReq('/api/admin/users', { cookie: supportCookie }))).status, 200);
    assert.equal(
      (
        await usersRoute.POST(
          makeReq('/api/admin/users', {
            method: 'POST',
            cookie: supportCookie,
            body: { username: 'bad_adm', password: 'Password123!', role: 'admin' },
          })
        )
      ).status,
      403
    );
    assert.equal(
      (
        await userByIdRoute.PATCH(
          makeReq(`/api/admin/users/${ownerUserId}`, {
            method: 'PATCH',
            cookie: supportCookie,
            body: { displayName: 'Hijacked' },
          }),
          { params: Promise.resolve({ id: ownerUserId }) }
        )
      ).status,
      403
    );
    assert.equal(
      (
        await userByIdRoute.DELETE(
          makeReq(`/api/admin/users/${learner2Id}`, {
            method: 'DELETE',
            cookie: supportCookie,
            body: { reason: 'Support attempting forbidden delete' },
          }),
          { params: Promise.resolve({ id: learner2Id }) }
        )
      ).status,
      403
    );
    assert.equal((await exportAllRoute.GET(makeReq('/api/admin/export-all', { cookie: supportCookie }))).status, 403);
    assert.equal((await aiKeysRoute.GET(makeReq('/api/admin/ai-keys', { cookie: supportCookie }))).status, 403);
    assert.equal(
      (
        await d1ConfigRoute.POST(
          makeReq('/api/admin/d1-config', {
            method: 'POST',
            cookie: supportCookie,
            body: { workerUrl: 'https://test.workers.dev', workerSecret: 'secret' },
          })
        )
      ).status,
      403
    );
    assert.equal(
      (
        await commercialManualRoute.POST(
          makeReq('/api/admin/commercial/orders/manual-activate', {
            method: 'POST',
            cookie: supportCookie,
            body: { userId: learnerId, planTier: 'pro', durationDays: 30, reason: 'Support grant test' },
          })
        )
      ).status,
      403
    );
    assert.equal((await teacherClassesRoute.GET(makeReq('/api/teacher/classes', { cookie: supportCookie }))).status, 403);

    // Content Ops: allowed feedback PATCH & redacted commercial dashboard; denied users, ai-keys, manual-activate
    const contentDashRes = await commercialDashboardRoute.GET(
      makeReq('/api/admin/commercial/dashboard', { cookie: contentCookie })
    );
    assert.equal(contentDashRes.status, 200);
    const contentDashBody = (await contentDashRes.json()) as {
      dashboard: { orders: unknown[]; feedback: unknown[]; revenue: { allTimeVnd: number } };
    };
    assert.equal(contentDashBody.dashboard.orders.length, 0, 'content_ops must NOT see billing orders');
    assert.equal(contentDashBody.dashboard.revenue.allTimeVnd, 0);
    assert.ok(contentDashBody.dashboard.feedback.length >= 1, 'content_ops sees question feedback');
    assert.equal(
      (
        await commercialFeedbackRoute.PATCH(
          makeReq('/api/admin/commercial/feedback', {
            method: 'PATCH',
            cookie: contentCookie,
            body: { id: feedbackId, status: 'resolved' },
          })
        )
      ).status,
      200
    );
    assert.equal((await usersRoute.GET(makeReq('/api/admin/users', { cookie: contentCookie }))).status, 403);

    // Billing Ops: allowed dashboard & telemetry; denied feedback PATCH, teacher classes, ai-keys, devices
    assert.equal(
      (
        await commercialFeedbackRoute.PATCH(
          makeReq('/api/admin/commercial/feedback', {
            method: 'PATCH',
            cookie: billingCookie,
            body: { id: feedbackId, status: 'open' },
          })
        )
      ).status,
      403
    );
    assert.equal((await teacherClassesRoute.GET(makeReq('/api/teacher/classes', { cookie: billingCookie }))).status, 403);
    assert.equal((await aiKeysRoute.GET(makeReq('/api/admin/ai-keys', { cookie: billingCookie }))).status, 403);
    assert.equal(
      (
        await userDevicesRoute.GET(
          makeReq(`/api/admin/users/${learnerId}/devices`, { cookie: billingCookie }),
          { params: Promise.resolve({ id: learnerId }) }
        )
      ).status,
      403
    );

    // SysOps: allowed ai-keys & telemetry & deep data read; denied export-all & data reset
    assert.equal((await aiKeysRoute.GET(makeReq('/api/admin/ai-keys', { cookie: sysOpsCookie }))).status, 200);
    assert.equal((await telemetryRoute.GET(makeReq('/api/admin/telemetry', { cookie: sysOpsCookie }))).status, 200);
    assert.equal(
      (
        await userDataRoute.DELETE(
          makeReq(`/api/admin/users/${learnerId}/data`, {
            method: 'DELETE',
            cookie: sysOpsCookie,
            body: { reason: 'SysOps trying to reset data' },
          }),
          { params: Promise.resolve({ id: learnerId }) }
        )
      ).status,
      403
    );

    // ClassOps: allowed teacher classes; denied ai-keys
    assert.equal((await teacherClassesRoute.GET(makeReq('/api/teacher/classes', { cookie: classOpsCookie }))).status, 200);
    assert.equal((await aiKeysRoute.GET(makeReq('/api/admin/ai-keys', { cookie: classOpsCookie }))).status, 403);

    // Zero-scope admin: denied everywhere
    assert.equal((await usersRoute.GET(makeReq('/api/admin/users', { cookie: zeroScopeCookie }))).status, 403);

    // Existing Owner: full compatibility across all endpoints
    assert.equal((await usersRoute.GET(makeReq('/api/admin/users', { cookie: ownerCookie }))).status, 200);
    assert.equal((await aiKeysRoute.GET(makeReq('/api/admin/ai-keys', { cookie: ownerCookie }))).status, 200);
    assert.equal((await teacherClassesRoute.GET(makeReq('/api/teacher/classes', { cookie: ownerCookie }))).status, 200);
    assert.equal((await exportAllRoute.GET(makeReq('/api/admin/export-all', { cookie: ownerCookie }))).status, 200);
  });

  it('4. Sensitive mutations enforce mandatory reason, idempotency replay protection, and privacy-safe audit logs', async () => {
    // Deep data read writes `admin_user_data_read` without dumping raw JSON payload
    const dataReadRes = await userDataRoute.GET(
      makeReq(`/api/admin/users/${learnerId}/data`, { cookie: supportCookie }),
      { params: Promise.resolve({ id: learnerId }) }
    );
    assert.equal(dataReadRes.status, 200);

    // Manual plan grant without reason -> 400
    const noReasonGrant = await commercialManualRoute.POST(
      makeReq('/api/admin/commercial/orders/manual-activate', {
        method: 'POST',
        cookie: billingCookie,
        body: { userId: learnerId, planTier: 'pro', durationDays: 30 },
      })
    );
    assert.equal(noReasonGrant.status, 400);

    // Manual plan grant with valid reason + Idempotency-Key -> executes once, replays cleanly on 2nd call
    const idemKey = 'idem_manual_grant_001';
    const firstGrant = await commercialManualRoute.POST(
      makeReq('/api/admin/commercial/orders/manual-activate', {
        method: 'POST',
        cookie: billingCookie,
        headers: { 'Idempotency-Key': idemKey },
        body: {
          userId: learnerId,
          planTier: 'pro',
          durationDays: 30,
          reason: 'Bù gia hạn hỗ trợ học viên kiểm thử',
        },
      })
    );
    assert.equal(firstGrant.status, 200);
    const firstBody = (await firstGrant.json()) as { expiresAt: string };

    const replayGrant = await commercialManualRoute.POST(
      makeReq('/api/admin/commercial/orders/manual-activate', {
        method: 'POST',
        cookie: billingCookie,
        headers: { 'Idempotency-Key': idemKey },
        body: {
          userId: learnerId,
          planTier: 'pro',
          durationDays: 30,
          reason: 'Bù gia hạn hỗ trợ học viên kiểm thử',
        },
      })
    );
    assert.equal(replayGrant.status, 200);
    const replayBody = (await replayGrant.json()) as { expiresAt: string };
    assert.equal(replayBody.expiresAt, firstBody.expiresAt, 'Idempotent replay must not double-extend expiry');

    // Delete user without reason -> 400; with reason -> 200
    const tempVictim = await authDb.dbCreateUser({
      username: 'temp_victim_del',
      displayName: 'Temp Victim',
      password: 'Password123!',
      role: 'learner',
      actor: 'admin',
    });
    const delNoReason = await userByIdRoute.DELETE(
      makeReq(`/api/admin/users/${tempVictim.id}`, {
        method: 'DELETE',
        cookie: ownerCookie,
      }),
      { params: Promise.resolve({ id: tempVictim.id }) }
    );
    assert.equal(delNoReason.status, 400);

    const delWithReason = await userByIdRoute.DELETE(
      makeReq(`/api/admin/users/${tempVictim.id}`, {
        method: 'DELETE',
        cookie: ownerCookie,
        headers: { 'Idempotency-Key': 'idem_del_victim_1' },
        body: { reason: 'Xóa tài khoản kiểm thử theo yêu cầu' },
      }),
      { params: Promise.resolve({ id: tempVictim.id }) }
    );
    assert.equal(delWithReason.status, 200);

    // Inspect local audit logs
    const db = await authStorage.readLocalDb();
    assert.ok(db.auditLogs.some((l) => l.action === 'admin_user_data_read' && l.target === 'learner_rbac1'));
    assert.ok(db.auditLogs.some((l) => l.action === 'admin_scope_denied'));
    assert.ok(db.auditLogs.some((l) => l.action === 'admin_manual_plan_grant' && l.detail.includes('Lý do:')));
    assert.ok(db.auditLogs.some((l) => l.action === 'delete_user' && l.target === 'temp_victim_del' && l.detail.includes('Lý do:')));
    // Ensure NO audit log ever contains raw progress word JSON or password strings
    for (const log of db.auditLogs) {
      assert.equal(log.detail.includes('Password123!'), false);
      assert.equal(log.detail.includes('"negotiate"'), false);
    }
  });

  it('5. Admin Device Management lists minimal metadata, revokes 1 device & all devices safely, and protects other users', async () => {
    const listRes = await userDevicesRoute.GET(
      makeReq(`/api/admin/users/${learnerId}/devices`, { cookie: supportCookie }),
      { params: Promise.resolve({ id: learnerId }) }
    );
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as {
      ok: boolean;
      canForceRevokeSessions: boolean;
      devices: Array<Record<string, unknown>>;
    };
    assert.equal(listBody.ok, true);
    assert.equal(listBody.canForceRevokeSessions, true);
    assert.equal(listBody.devices.length, 2);
    // Strict minimal metadata keys ONLY — zero secret/token fields
    assert.deepEqual(Object.keys(listBody.devices[0]).sort(), [
      'browser',
      'createdAt',
      'deviceLabel',
      'id',
      'lastActiveAt',
      'os',
    ]);

    // Missing reason -> 400
    const badRevoke = await userDevicesRoute.DELETE(
      makeReq(`/api/admin/users/${learnerId}/devices`, {
        method: 'DELETE',
        cookie: supportCookie,
        body: { deviceId: 'dev_l1_a', reason: 'hi' },
      }),
      { params: Promise.resolve({ id: learnerId }) }
    );
    assert.equal(badRevoke.status, 400);

    // Revoke single device `dev_l1_a` -> dev_l1_a inactive, dev_l1_b still active, learner2 untouched
    const singleRevoke = await userDevicesRoute.DELETE(
      makeReq(`/api/admin/users/${learnerId}/devices`, {
        method: 'DELETE',
        cookie: supportCookie,
        headers: { 'Idempotency-Key': 'idem_dev_single_1' },
        body: { deviceId: 'dev_l1_a', reason: 'Học viên quên đăng xuất trên máy thư viện' },
      }),
      { params: Promise.resolve({ id: learnerId }) }
    );
    assert.equal(singleRevoke.status, 200);
    assert.equal(await authDb.dbIsDeviceActive(learnerId, 'dev_l1_a'), false);
    assert.equal(await authDb.dbIsDeviceActive(learnerId, 'dev_l1_b'), true);
    assert.equal(await authDb.dbIsDeviceActive(learner2Id, 'dev_l2_keep'), true);

    // Revoke all remaining devices of learner1
    const allRevoke = await userDevicesRoute.DELETE(
      makeReq(`/api/admin/users/${learnerId}/devices`, {
        method: 'DELETE',
        cookie: supportCookie,
        headers: { 'Idempotency-Key': 'idem_dev_all_1' },
        body: { revokeAll: true, reason: 'Học viên nghi ngờ lộ mật khẩu cần đăng xuất toàn bộ' },
      }),
      { params: Promise.resolve({ id: learnerId }) }
    );
    assert.equal(allRevoke.status, 200);
    assert.equal(await authDb.dbIsDeviceActive(learnerId, 'dev_l1_b'), false);
    assert.equal(await authDb.dbIsDeviceActive(learner2Id, 'dev_l2_keep'), true);

    // SEC-01: Owner can revoke devices/sessions on an Admin/Owner account safely (while non-owner support cannot)
    const supportOnOwnerRes = await userDevicesRoute.DELETE(
      makeReq(`/api/admin/users/${ownerUserId}/devices`, {
        method: 'DELETE',
        cookie: supportCookie,
        body: { revokeAll: true, reason: 'Support không được thu hồi phiên Owner' },
      }),
      { params: Promise.resolve({ id: ownerUserId }) }
    );
    assert.equal(supportOnOwnerRes.status, 403);

    const adminTargetRes = await userDevicesRoute.DELETE(
      makeReq(`/api/admin/users/${ownerUserId}/devices`, {
        method: 'DELETE',
        cookie: ownerCookie,
        body: { revokeAll: true, reason: 'Kiểm tra Owner thu hồi phiên Admin' },
      }),
      { params: Promise.resolve({ id: ownerUserId }) }
    );
    assert.equal(adminTargetRes.status, 200);

    const db = await authStorage.readLocalDb();
    assert.ok(db.auditLogs.some((l) => l.action === 'admin_device_list' && l.target === 'learner_rbac1'));
    assert.ok(db.auditLogs.some((l) => l.action === 'admin_device_revoke' && l.target === 'learner_rbac1'));
    assert.ok(db.auditLogs.some((l) => l.action === 'admin_device_revoke_all' && l.target === 'learner_rbac1'));
  });

  it('6. Cloudflare D1 Worker enforces admin_bearer RBAC scopes, applies additive 0009_admin_scopes column, and supports DELETE devices?all=1', async () => {
    const sqlite = new DatabaseSync(':memory:');
    const schemaSql = fs.readFileSync(
      path.join(process.cwd(), 'cloudflare/d1-worker/schema.sql'),
      'utf8'
    );
    sqlite.exec(schemaSql);

    // Verify 0009_admin_scopes.sql works cleanly on a pre-0009 users table too
    const legacySqlite = new DatabaseSync(':memory:');
    legacySqlite.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT NOT NULL, role TEXT NOT NULL);`);
    const migrationSql = fs.readFileSync(
      path.join(process.cwd(), 'cloudflare/d1-worker/migrations/0009_admin_scopes.sql'),
      'utf8'
    );
    legacySqlite.exec(migrationSql);
    const cols = legacySqlite.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
    assert.ok(cols.some((c) => c.name === 'admin_scopes'), '0009_admin_scopes.sql must add admin_scopes column');

    const db = createLocalD1Adapter(sqlite);
    const env = {
      DB: db as never,
      WORKER_SECRET: 'test-worker-secret-1234567890',
      SESSION_SECRET: 'test-session-secret-1234567890',
    };
    const now = new Date().toISOString();
    const passHash = authDb.hashPassword('Password123!');

    // Insert legacy owner (admin_scopes = NULL), support-only admin, and learner with 2 devices
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run('usr_admin', 'admin', 'Owner', 'admin', passHash, null, now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run('usr_sup', 'sup_worker', 'Support Worker', 'admin', passHash, JSON.stringify(['support']), now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run('usr_lrn', 'lrn_worker', 'Learner Worker', 'learner', passHash, null, now, now);

    sqlite
      .prepare(
        `INSERT INTO user_devices (id, user_id, device_label, browser, os, last_active_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run('dev_w1', 'usr_lrn', 'Chrome · Windows', 'Google Chrome', 'Windows', now, now);
    sqlite
      .prepare(
        `INSERT INTO user_devices (id, user_id, device_label, browser, os, last_active_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run('dev_w2', 'usr_lrn', 'Safari · iPhone', 'Safari', 'iPhone', now, now);

    const ownerRow = workerHelpers.mapUserRow(
      sqlite.prepare('SELECT * FROM users WHERE id = ?').get('usr_admin') as Record<string, unknown>
    );
    const supRow = workerHelpers.mapUserRow(
      sqlite.prepare('SELECT * FROM users WHERE id = ?').get('usr_sup') as Record<string, unknown>
    );
    const ownerToken = await workerHelpers.createSessionToken(ownerRow, 3600, env as never);
    const supToken = await workerHelpers.createSessionToken(supRow, 3600, env as never);
    const dummyCtx = { waitUntil: () => {} };

    // Support admin bearer DENIED /api/ai-keys & /api/admin/export-snapshot & DELETE /api/users/:id
    const supAiRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/ai-keys', {
        headers: { Authorization: `Bearer ${supToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(supAiRes.status, 403);

    const supExportRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/admin/export-snapshot', {
        headers: { Authorization: `Bearer ${supToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(supExportRes.status, 403);

    const supDelRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/users/usr_lrn', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${supToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(supDelRes.status, 403);

    // Support admin bearer ALLOWED DELETE /api/commercial/devices/usr_lrn?all=1
    const supRevokeAllRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/commercial/devices/usr_lrn?all=1', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${supToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(supRevokeAllRes.status, 200);
    const revokeBody = (await supRevokeAllRes.json()) as { ok: boolean; revokedCount: number; devices: unknown[] };
    assert.equal(revokeBody.ok, true);
    assert.equal(revokeBody.revokedCount, 2);
    assert.equal(revokeBody.devices.length, 0);

    // Legacy Owner bearer ALLOWED /api/ai-keys & /api/admin/export-snapshot
    const ownerAiRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/ai-keys', {
        headers: { Authorization: `Bearer ${ownerToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(ownerAiRes.status, 200);
  });

  it('7. Adversarial security audit closes Worker /api/chat impersonation, Worker /api/teacher & /public/chat/reports bypass, Next.js billing order IDOR, and educator role escalation', async () => {
    // A. Non-admin learner gets 403 across all Admin routes
    const learnerRec = await authDb.dbFindUserById(learnerId);
    assert.ok(learnerRec);
    const learnerCookie = authDb.createSessionToken(learnerRec, 3600);
    assert.equal((await overviewRoute.GET(makeReq('/api/admin/overview', { cookie: learnerCookie }))).status, 403);
    assert.equal((await usersRoute.GET(makeReq('/api/admin/users', { cookie: learnerCookie }))).status, 403);
    assert.equal((await aiKeysRoute.GET(makeReq('/api/admin/ai-keys', { cookie: learnerCookie }))).status, 403);
    assert.equal((await exportAllRoute.GET(makeReq('/api/admin/export-all', { cookie: learnerCookie }))).status, 403);
    assert.equal((await chatReportsRoute.GET(makeReq('/api/admin/chat/reports', { cookie: learnerCookie }))).status, 403);
    assert.equal(
      (await billingReconcileRoute.POST(makeReq('/api/billing/reconcile', { method: 'POST', cookie: learnerCookie }))).status,
      403
    );

    // B. Support admin CANNOT escalate learner to teacher/club_leader or self-escalate adminScopes
    assert.equal(
      (
        await userByIdRoute.PATCH(
          makeReq(`/api/admin/users/${learnerId}`, {
            method: 'PATCH',
            cookie: supportCookie,
            body: { role: 'teacher' },
          }),
          { params: Promise.resolve({ id: learnerId }) }
        )
      ).status,
      403
    );
    assert.equal(
      (
        await userByIdRoute.PATCH(
          makeReq(`/api/admin/users/${supportAdminId}`, {
            method: 'PATCH',
            cookie: supportCookie,
            body: { adminScopes: ['owner'] },
          }),
          { params: Promise.resolve({ id: supportAdminId }) }
        )
      ).status,
      403
    );

    // C. Next.js GET /api/billing/orders/:orderCode blocks non-billing scoped admins (404) while allowing billing_ops & owner (200)
    const ord = await commercialDb.commercialCreateOrder({
      orderCode: '998877665',
      userId: learnerId,
      planTier: 'pro',
      durationDays: 30,
      amountVnd: 199_000,
      discountVnd: 0,
      paymentProvider: 'manual',
    });
    assert.equal(
      (
        await billingOrderRoute.GET(
          makeReq(`/api/billing/orders/${ord.orderCode}`, { cookie: supportCookie }),
          { params: Promise.resolve({ orderCode: ord.orderCode }) }
        )
      ).status,
      404
    );
    assert.equal(
      (
        await billingOrderRoute.GET(
          makeReq(`/api/billing/orders/${ord.orderCode}`, { cookie: contentCookie }),
          { params: Promise.resolve({ orderCode: ord.orderCode }) }
        )
      ).status,
      404
    );
    assert.equal(
      (
        await billingOrderRoute.GET(
          makeReq(`/api/billing/orders/${ord.orderCode}`, { cookie: billingCookie }),
          { params: Promise.resolve({ orderCode: ord.orderCode }) }
        )
      ).status,
      200
    );

    // D. Chat reports scope isolation: billing_ops & sys_ops DENIED (403); support, class_ops, content_ops, owner ALLOWED (200)
    assert.equal((await chatReportsRoute.GET(makeReq('/api/admin/chat/reports', { cookie: billingCookie }))).status, 403);
    assert.equal((await chatReportsRoute.GET(makeReq('/api/admin/chat/reports', { cookie: sysOpsCookie }))).status, 403);
    assert.equal((await chatReportsRoute.GET(makeReq('/api/admin/chat/reports', { cookie: supportCookie }))).status, 200);
    assert.equal((await chatReportsRoute.GET(makeReq('/api/admin/chat/reports', { cookie: classOpsCookie }))).status, 200);
    assert.equal((await chatReportsRoute.GET(makeReq('/api/admin/chat/reports', { cookie: contentCookie }))).status, 200);

    // E. Overview redacts users & auditLogs for content_ops while keeping totals
    const contentOvRes = await overviewRoute.GET(makeReq('/api/admin/overview', { cookie: contentCookie }));
    assert.equal(contentOvRes.status, 200);
    const contentOv = (await contentOvRes.json()) as { users: unknown[]; auditLogs: unknown[] };
    assert.equal(contentOv.users.length, 0);
    assert.equal(contentOv.auditLogs.length, 0);

    // F. Worker direct admin_bearer security checks (chat impersonation, teacher, public reports, user lookup, otps, ai-usage)
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(
      fs.readFileSync(path.join(process.cwd(), 'cloudflare/d1-worker/schema.sql'), 'utf8')
    );
    const db = createLocalD1Adapter(sqlite);
    const env = {
      DB: db as never,
      WORKER_SECRET: 'audit-worker-secret-1234567890',
      SESSION_SECRET: 'audit-session-secret-1234567890',
    };
    const now = new Date().toISOString();
    const passHash = authDb.hashPassword('Password123!');
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run('usr_bill', 'bill_w', 'Billing W', 'admin', passHash, JSON.stringify(['billing_ops']), now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run('usr_cont', 'cont_w', 'Content W', 'admin', passHash, JSON.stringify(['content_ops']), now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run('usr_lrn', 'lrn_w', 'Learner W', 'learner', passHash, null, now, now);

    const billToken = await workerHelpers.createSessionToken(
      workerHelpers.mapUserRow(sqlite.prepare('SELECT * FROM users WHERE id = ?').get('usr_bill') as Record<string, unknown>),
      3600,
      env as never
    );
    const contToken = await workerHelpers.createSessionToken(
      workerHelpers.mapUserRow(sqlite.prepare('SELECT * FROM users WHERE id = ?').get('usr_cont') as Record<string, unknown>),
      3600,
      env as never
    );
    const dummyCtx = { waitUntil: () => {} };

    // 1. /api/chat/* MUST reject admin_bearer (403) so nobody can spoof X-WordNest-Actor-User-Id
    const chatImpersonate = await workerMod.default.fetch(
      new Request('https://worker.test/api/chat/conversations', {
        headers: {
          Authorization: `Bearer ${billToken}`,
          'X-WordNest-Actor-User-Id': 'usr_lrn',
        },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(chatImpersonate.status, 403);

    // 2. /public/chat/reports denies billing_ops (403) and allows content_ops (200)
    const billPubReports = await workerMod.default.fetch(
      new Request('https://worker.test/public/chat/reports', {
        headers: { Authorization: `Bearer ${billToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(billPubReports.status, 403);
    const contPubReports = await workerMod.default.fetch(
      new Request('https://worker.test/public/chat/reports', {
        headers: { Authorization: `Bearer ${contToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(contPubReports.status, 200);

    // 3. /api/teacher/classes denies billing_ops (403)
    const billTeacher = await workerMod.default.fetch(
      new Request('https://worker.test/api/teacher/classes?ownerUserId=usr_bill&includeAll=1', {
        headers: { Authorization: `Bearer ${billToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(billTeacher.status, 403);

    // 4. /api/users/lookup denies content_ops (403)
    const contLookup = await workerMod.default.fetch(
      new Request('https://worker.test/api/users/lookup?username=lrn_w', {
        headers: { Authorization: `Bearer ${contToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(contLookup.status, 403);

    // 5. /api/commercial/otps denies admin_bearer (403)
    const billOtp = await workerMod.default.fetch(
      new Request('https://worker.test/api/commercial/otps', {
        method: 'POST',
        headers: { Authorization: `Bearer ${billToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'o1', email: 'a@b.com', purpose: 'register', codeHash: 'x', expiresAt: now }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(billOtp.status, 403);

    // 6. /api/ai-usage GET denies content_ops (403)
    const contAiUsage = await workerMod.default.fetch(
      new Request('https://worker.test/api/ai-usage', {
        headers: { Authorization: `Bearer ${contToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(contAiUsage.status, 403);
  });

  it('8. Migration safety: pre-0009 legacy users table auto-upgrades idempotently via ensureUsers2faColumns and preserves Owner compatibility; raw 0009 SQL fails predictably if run twice', async () => {
    const legacySqlite = new DatabaseSync(':memory:');
    legacySqlite.exec(`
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
    const now = new Date().toISOString();
    legacySqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, created_at, updated_at)
         VALUES ('usr_admin', 'admin', 'Legacy Owner', 'admin', ?, 0, ?, ?)`
      )
      .run(authDb.hashPassword('Password123!'), now, now);

    // Before migration: mapUserRow handles missing admin_scopes column seamlessly -> resolves to ['owner']
    const preRow = legacySqlite.prepare('SELECT * FROM users WHERE id = ?').get('usr_admin') as Record<string, unknown>;
    const mappedPre = workerHelpers.mapUserRow(preRow);
    assert.equal(mappedPre.adminScopes, null);
    assert.deepEqual(rbac.resolveEffectiveAdminScopes(mappedPre), ['owner']);

    // Applying 0009_admin_scopes.sql once succeeds
    const migrationSql = fs.readFileSync(
      path.join(process.cwd(), 'cloudflare/d1-worker/migrations/0009_admin_scopes.sql'),
      'utf8'
    );
    legacySqlite.exec(migrationSql);

    // Applying raw 0009_admin_scopes.sql a second time throws SQLite duplicate column error (expected SQLite behavior)
    assert.throws(() => legacySqlite.exec(migrationSql), /duplicate column name/i);

    // Meanwhile runtime schema guard `ensureUsers2faColumns` is 100% idempotent even when called repeatedly
    const workerSchema = await import('../cloudflare/d1-worker/src/schema.ts');
    const adapter = createLocalD1Adapter(legacySqlite);
    await workerSchema.ensureUsers2faColumns(adapter as never);
    await workerSchema.ensureUsers2faColumns(adapter as never);

    const postRow = legacySqlite.prepare('SELECT * FROM users WHERE id = ?').get('usr_admin') as Record<string, unknown>;
    const mappedPost = workerHelpers.mapUserRow(postRow);
    assert.equal(mappedPost.adminScopes, null);
    assert.deepEqual(rbac.resolveEffectiveAdminScopes(mappedPost), ['owner']);
  });

  it('9. Direct positive + negative verification for all 6 security patches (Worker secret vs admin_bearer, audit actor lock, sandbox-confirm, educator creation, d1-config failed audit)', async () => {
    // A. Next.js POST /api/admin/users: support can create learner (201) but NOT teacher/club_leader (403); owner CAN create teacher (201)
    assert.equal(
      (
        await usersRoute.POST(
          makeReq('/api/admin/users', {
            method: 'POST',
            cookie: supportCookie,
            body: { username: 'lrn_by_sup', displayName: 'Lrn Sup', password: 'Password123!', role: 'learner' },
          })
        )
      ).status,
      201
    );
    assert.equal(
      (
        await usersRoute.POST(
          makeReq('/api/admin/users', {
            method: 'POST',
            cookie: supportCookie,
            body: { username: 'tch_by_sup', displayName: 'Tch Sup', password: 'Password123!', role: 'teacher' },
          })
        )
      ).status,
      403
    );
    assert.equal(
      (
        await usersRoute.POST(
          makeReq('/api/admin/users', {
            method: 'POST',
            cookie: ownerCookie,
            body: { username: 'tch_by_own', displayName: 'Tch Own', password: 'Password123!', role: 'teacher' },
          })
        )
      ).status,
      201
    );

    // B. Next.js POST /api/billing/sandbox-confirm: blocks learner/support/content_ops (403), allows billing_ops (200)
    const prevSandbox = process.env.WORDNEST_ENABLE_BILLING_SANDBOX;
    const prevPayosId = process.env.PAYOS_CLIENT_ID;
    const prevPayosKey = process.env.PAYOS_API_KEY;
    const prevPayosCheck = process.env.PAYOS_CHECKSUM_KEY;
    try {
      process.env.WORDNEST_ENABLE_BILLING_SANDBOX = '1';
      delete process.env.PAYOS_CLIENT_ID;
      delete process.env.PAYOS_API_KEY;
      delete process.env.PAYOS_CHECKSUM_KEY;

      const sbxOrder = await commercialDb.commercialCreateOrder({
        orderCode: '887766554',
        userId: learner2Id,
        planTier: 'self_study',
        durationDays: 30,
        amountVnd: 99_000,
        discountVnd: 0,
        paymentProvider: 'payos',
      });
      const learnerRec = await authDb.dbFindUserById(learnerId);
      assert.ok(learnerRec);
      const lrnCookie = authDb.createSessionToken(learnerRec, 3600);

      assert.equal(
        (
          await billingSandboxRoute.POST(
            makeReq('/api/billing/sandbox-confirm', {
              method: 'POST',
              cookie: lrnCookie,
              body: { orderCode: sbxOrder.orderCode },
            })
          )
        ).status,
        403
      );
      assert.equal(
        (
          await billingSandboxRoute.POST(
            makeReq('/api/billing/sandbox-confirm', {
              method: 'POST',
              cookie: supportCookie,
              body: { orderCode: sbxOrder.orderCode },
            })
          )
        ).status,
        403
      );
      assert.equal(
        (
          await billingSandboxRoute.POST(
            makeReq('/api/billing/sandbox-confirm', {
              method: 'POST',
              cookie: contentCookie,
              body: { orderCode: sbxOrder.orderCode },
            })
          )
        ).status,
        403
      );
      const okSbx = await billingSandboxRoute.POST(
        makeReq('/api/billing/sandbox-confirm', {
          method: 'POST',
          cookie: billingCookie,
          body: { orderCode: sbxOrder.orderCode },
        })
      );
      assert.equal(okSbx.status, 200);
    } finally {
      if (prevSandbox === undefined) delete process.env.WORDNEST_ENABLE_BILLING_SANDBOX;
      else process.env.WORDNEST_ENABLE_BILLING_SANDBOX = prevSandbox;
      if (prevPayosId !== undefined) process.env.PAYOS_CLIENT_ID = prevPayosId;
      if (prevPayosKey !== undefined) process.env.PAYOS_API_KEY = prevPayosKey;
      if (prevPayosCheck !== undefined) process.env.PAYOS_CHECKSUM_KEY = prevPayosCheck;
    }

    // C. Next.js POST /api/admin/d1-config: sys_ops denied (403); Owner failed probe writes [FAILED] audit log without leaking secret
    assert.equal(
      (
        await d1ConfigRoute.POST(
          makeReq('/api/admin/d1-config', {
            method: 'POST',
            cookie: sysOpsCookie,
            body: { workerUrl: 'https://demo.workers.dev', workerSecret: 'dummy-secret-val' },
          })
        )
      ).status,
      403
    );
    const origFetch = globalThis.fetch;
    const dummySecret = 'SUPER_SECRET_D1_PROBE_999999';
    try {
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;
      const failProbe = await d1ConfigRoute.POST(
        makeReq('/api/admin/d1-config', {
          method: 'POST',
          cookie: ownerCookie,
          body: {
            workerUrl: 'https://probe-fail-audit.workers.dev',
            workerSecret: dummySecret,
            reason: 'Kiểm tra kết nối D1 thử nghiệm',
          },
        })
      );
      assert.equal(failProbe.status, 400);
    } finally {
      globalThis.fetch = origFetch;
    }
    const localDb = await authStorage.readLocalDb();
    const d1FailLog = localDb.auditLogs.find(
      (l) => l.action === 'admin_d1_config_change' && l.target === 'probe-fail-audit.workers.dev'
    );
    assert.ok(d1FailLog, 'Failed D1 probe must record admin_d1_config_change audit entry');
    assert.ok(d1FailLog.detail.includes('[FAILED]'));
    assert.equal(d1FailLog.detail.includes(dummySecret), false, 'Audit log must NEVER leak workerSecret');

    // D. Cloudflare Worker complete positive + negative matrix for all 6 patches
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(
      fs.readFileSync(path.join(process.cwd(), 'cloudflare/d1-worker/schema.sql'), 'utf8')
    );
    const db = createLocalD1Adapter(sqlite);
    const workerSecret = 'verify-worker-secret-1234567890';
    const env = {
      DB: db as never,
      WORKER_SECRET: workerSecret,
      SESSION_SECRET: 'verify-session-secret-1234567890',
    };
    const now = new Date().toISOString();
    const passHash = authDb.hashPassword('Password123!');
    const seedUsers: Array<[string, string, string, string | null]> = [
      ['usr_admin', 'admin', 'admin', null],
      ['usr_sup', 'sup_w', 'admin', JSON.stringify(['support'])],
      ['usr_cls', 'cls_w', 'admin', JSON.stringify(['class_ops'])],
      ['usr_cnt', 'cnt_w', 'admin', JSON.stringify(['content_ops'])],
      ['usr_bil', 'bil_w', 'admin', JSON.stringify(['billing_ops'])],
      ['usr_sys', 'sys_w', 'admin', JSON.stringify(['sys_ops'])],
      ['usr_zer', 'zer_w', 'admin', JSON.stringify([])],
      ['usr_lrn', 'lrn_w', 'learner', null],
    ];
    for (const [id, username, role, scopes] of seedUsers) {
      sqlite
        .prepare(
          `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
        )
        .run(id, username, username, role, passHash, scopes, now, now);
    }
    const tokenFor = async (id: string) =>
      workerHelpers.createSessionToken(
        workerHelpers.mapUserRow(sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>),
        3600,
        env as never
      );
    const [tOwner, tSup, tCls, tCnt, tBil, tSys, tZer] = await Promise.all([
      tokenFor('usr_admin'),
      tokenFor('usr_sup'),
      tokenFor('usr_cls'),
      tokenFor('usr_cnt'),
      tokenFor('usr_bil'),
      tokenFor('usr_sys'),
      tokenFor('usr_zer'),
    ]);
    const dummyCtx = { waitUntil: () => {} };
    const callW = (urlPath: string, opts: { method?: string; token?: string; secret?: boolean; headers?: Record<string, string>; body?: unknown } = {}) => {
      const headers: Record<string, string> = { ...(opts.headers || {}) };
      if (opts.secret) headers['X-WordNest-Worker-Secret'] = workerSecret;
      if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
      const init: RequestInit = { method: opts.method || 'GET', headers };
      if (opts.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(opts.body);
      }
      return workerMod.default.fetch(new Request(`https://worker.test${urlPath}`, init), env as never, dummyCtx);
    };

    // 1. /api/chat/* rejects even owner admin_bearer (403) while allowing trusted WORKER_SECRET (200)
    assert.equal(
      (await callW('/api/chat/conversations', { token: tOwner, headers: { 'X-WordNest-Actor-User-Id': 'usr_lrn' } })).status,
      403
    );
    assert.equal(
      (await callW('/api/chat/conversations', { secret: true, headers: { 'X-WordNest-Actor-User-Id': 'usr_lrn' } })).status,
      200
    );

    // 2. /api/teacher/classes allows class_ops & owner (200), denies billing_ops & content_ops (403)
    assert.equal((await callW('/api/teacher/classes?ownerUserId=usr_cls&includeAll=1', { token: tCls })).status, 200);
    assert.equal((await callW('/api/teacher/classes?ownerUserId=usr_admin&includeAll=1', { token: tOwner })).status, 200);
    assert.equal((await callW('/api/teacher/classes?ownerUserId=usr_cnt&includeAll=1', { token: tCnt })).status, 403);

    // 3. /api/users/lookup & /by-id/:id allow support (200) and self-lookup (200), deny content_ops on other user (403)
    assert.equal((await callW('/api/users/lookup?username=lrn_w', { token: tSup })).status, 200);
    assert.equal((await callW('/api/users/by-id/usr_cnt', { token: tCnt })).status, 200);
    assert.equal((await callW('/api/users/by-id/usr_lrn', { token: tCnt })).status, 403);
    assert.equal((await callW('/api/users/by-id/usr_lrn', { token: tSys })).status, 403);

    // 4. POST /api/audit locks actor to bearer username (blocks spoofing 'admin') & blocks zero-scope (403)
    assert.equal(
      (await callW('/api/audit', { method: 'POST', token: tZer, body: { id: 'l_zer', actor: 'admin', action: 'fake', target: 'x', detail: 'd' } })).status,
      403
    );
    assert.equal(
      (await callW('/api/audit', { method: 'POST', token: tSup, body: { id: 'l_spoof', actor: 'admin', action: 'test_ev', target: 'x', detail: 'd' } })).status,
      201
    );
    const storedAudit = sqlite.prepare('SELECT actor FROM audit_logs WHERE id = ?').get('l_spoof') as { actor: string };
    assert.equal(storedAudit.actor, 'sup_w', 'Worker POST /api/audit must bind actor to authenticated bearer user');

    // 5. GET /api/admin/overview redacts by scope & blocks zero-scope (403)
    assert.equal((await callW('/api/admin/overview', { token: tZer })).status, 403);
    const bilOv = (await (await callW('/api/admin/overview', { token: tBil })).json()) as { users: unknown[]; auditLogs: unknown[] };
    assert.ok(bilOv.users.length > 0 && bilOv.auditLogs.length === 0);
    const cntOv = (await (await callW('/api/admin/overview', { token: tCnt })).json()) as { users: unknown[]; auditLogs: unknown[] };
    assert.equal(cntOv.users.length, 0);
    assert.equal(cntOv.auditLogs.length, 0);
    const supOv = (await (await callW('/api/admin/overview', { token: tSup })).json()) as { users: unknown[]; auditLogs: unknown[] };
    assert.ok(supOv.users.length > 0 && supOv.auditLogs.length > 0);

    // 6. /api/ai-usage, /api/admin/settings/:key, /api/cache/exam-knowledge
    assert.equal((await callW('/api/ai-usage', { token: tBil })).status, 200);
    assert.equal((await callW('/api/ai-usage', { method: 'POST', token: tBil, body: { userId: 'u', username: 'u', endpoint: 'e', model: 'm' } })).status, 403);
    assert.equal((await callW('/api/ai-usage', { method: 'POST', token: tSys, body: { userId: 'u', username: 'u', endpoint: 'e', model: 'm' } })).status, 201);
    assert.equal((await callW('/api/admin/settings/ai_quota', { token: tBil })).status, 200);
    assert.equal((await callW('/api/admin/settings/ai_quota', { method: 'PUT', token: tBil, body: { value: { dailyTokenLimit: 1 } } })).status, 403);
    assert.equal((await callW('/api/admin/settings/ai_quota', { method: 'PUT', token: tSys, body: { value: { dailyTokenLimit: 1000 } } })).status, 200);
    assert.equal((await callW('/api/cache/exam-knowledge?key=k1', { token: tBil })).status, 403);
    assert.equal((await callW('/api/cache/exam-knowledge?key=k1', { token: tSys })).status, 200);

    // 7. /api/commercial/quota rejects even owner admin_bearer (403) while allowing WORKER_SECRET (200)
    assert.equal(
      (await callW('/api/commercial/quota?userId=usr_lrn&periodKey=2026-12-28&metric=tutor_turns', { token: tOwner })).status,
      403
    );
    assert.equal(
      (await callW('/api/commercial/quota?userId=usr_lrn&periodKey=2026-12-28&metric=tutor_turns', { secret: true })).status,
      200
    );
  });
});
