import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import worker, {
  ensureSchema,
  resetInMemorySecurityCaches,
} from '../cloudflare/d1-worker/src/index.ts';
import * as sharedAuth from '../src/lib/shared-auth-core.ts';
import * as authDb from '../src/lib/auth-db.server.ts';
import * as commercialDb from '../src/lib/commercial-db.server.ts';
import * as adminCommercial from '../src/lib/admin-commercial.server.ts';
import {
  getMediaBaseUrl,
  isR2EligibleMediaPath,
  resolveMediaUrl,
} from '../src/lib/media-url.ts';
import {
  buildR2CorsConfig,
  configureR2BucketCors,
  R2_DEFAULT_CACHE_CONTROL,
  R2_IMMUTABLE_CACHE_CONTROL,
  resolveCacheControlForKey,
  uploadWithRetry,
} from '../scripts/upload-media-to-r2.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createSqliteD1Adapter(opts?: { initCoreTables?: boolean }) {
  const sqlite = new DatabaseSync(':memory:');
  if (opts?.initCoreTables !== false) {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        disabled INTEGER NOT NULL DEFAULT 0,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        totp_enabled INTEGER NOT NULL DEFAULT 0,
        totp_secret TEXT,
        totp_recovery_hashes TEXT,
        email TEXT,
        email_verified INTEGER NOT NULL DEFAULT 0,
        google_sub TEXT,
        plan_tier TEXT NOT NULL DEFAULT 'free',
        plan_expires_at TEXT,
        club_name TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_login_at TEXT
      );
      CREATE TABLE IF NOT EXISTS user_progress (
        user_id TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        words_count INTEGER NOT NULL DEFAULT 0,
        exams_count INTEGER NOT NULL DEFAULT 0,
        lessons_count INTEGER NOT NULL DEFAULT 0,
        streak_count INTEGER NOT NULL DEFAULT 0,
        payload_bytes INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        detail TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  let prepareCalls = 0;
  const makeStmt = (sql: string, bound: unknown[] = []) => {
    const execRun = () => {
      const res = sqlite.prepare(sql).run(...(bound as never[]));
      return { success: true, meta: { changes: Number(res.changes || 0) } };
    };
    const execAll = <T = Record<string, unknown>>() => {
      const rows = sqlite.prepare(sql).all(...(bound as never[])) as T[];
      return { results: rows, success: true };
    };
    const execFirst = <T = Record<string, unknown>>() => {
      const row = sqlite.prepare(sql).get(...(bound as never[])) as T | undefined;
      return row ?? null;
    };
    return {
      _execRun: execRun,
      bind(...values: unknown[]) {
        return makeStmt(sql, values);
      },
      async first<T = Record<string, unknown>>() {
        return execFirst<T>();
      },
      async all<T = Record<string, unknown>>() {
        return execAll<T>();
      },
      async run() {
        return execRun();
      },
    };
  };

  return {
    sqlite,
    getPrepareCalls: () => prepareCalls,
    db: {
      prepare(sql: string) {
        prepareCalls += 1;
        return makeStmt(sql);
      },
      async batch(stmts: Array<{ _execRun?: () => unknown; run: () => Promise<unknown> }>) {
        const out = [];
        for (const s of stmts) {
          out.push(s._execRun ? s._execRun() : await s.run());
        }
        return out;
      },
    },
  };
}

async function startWorkerHttpServer(
  env: Record<string, unknown>,
  onRequest?: (method: string, reqUrl: string) => void
) {
  const pendingTasks: Promise<unknown>[] = [];
  const ctx = {
    waitUntil(p: Promise<unknown>) {
      pendingTasks.push(p);
    },
  };

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = req.url || '/';
      onRequest?.(req.method || 'GET', reqUrl);
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      const bodyBuf = Buffer.concat(chunks);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === 'string') headers.set(k, v);
      }
      const webReq = new Request(`http://127.0.0.1${reqUrl}`, {
        method: req.method,
        headers,
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : bodyBuf,
      });
      const webRes = await worker.fetch(webReq, env as never, ctx);
      res.statusCode = webRes.status;
      webRes.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await webRes.arrayBuffer()));
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: String(err) }));
    }
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    pendingTasks,
    async close() {
      await Promise.allSettled(pendingTasks);
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

describe('Đợt Fix 21 — D1 Worker Modularization, Scale/Drift Fixes & R2 Media Security', () => {
  it('T1-03: D1 Worker is modularized with thin index.ts (<= 400 lines), shared-auth-core import, 0 any/@ts-ignore, and working fetch/scheduled', async () => {
    const workerSrcDir = path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'src');
    const requiredModules = [
      'index.ts',
      'types.ts',
      'schema.ts',
      'helpers.ts',
      'auth-routes.ts',
      'ai-routes.ts',
      'public-routes.ts',
      'commercial-routes.ts',
      'admin-routes.ts',
      'cron.ts',
    ];
    const forbiddenAnyRe = /(?::\s*any\b|\bas\s+any\b|<any>)/;
    const forbiddenTsIgnoreRe = /@ts-(?:ignore|nocheck)/;

    for (const file of requiredModules) {
      const fullPath = path.join(workerSrcDir, file);
      assert.ok(fs.existsSync(fullPath), `Missing worker module: ${file}`);
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.equal(forbiddenAnyRe.test(content), false, `${file} must not contain explicit any`);
      assert.equal(forbiddenTsIgnoreRe.test(content), false, `${file} must not contain @ts-ignore`);
    }

    const indexSrc = fs.readFileSync(path.join(workerSrcDir, 'index.ts'), 'utf8');
    const indexLines = indexSrc.split(/\r?\n/).length;
    assert.ok(indexLines <= 400, `Expected cloudflare/d1-worker/src/index.ts <= 400 lines, got ${indexLines}`);
    assert.ok(
      indexSrc.includes("from '../../../src/lib/shared-auth-core.ts'"),
      'index.ts must preserve direct import from shared-auth-core.ts'
    );
    assert.equal(typeof worker.fetch, 'function');
    assert.equal(typeof worker.scheduled, 'function');

    const { sqlite, db } = createSqliteD1Adapter();
    try {
      const healthRes = await worker.fetch(
        new Request('https://worker.test/health'),
        { DB: db, WORKER_SECRET: 'test-secret-1234567890' } as never,
        { waitUntil() {} }
      );
      assert.equal(healthRes.status, 200);
      const healthJson = (await healthRes.json()) as { ok?: boolean; cloudGateway?: boolean };
      assert.equal(healthJson.ok, true);
      assert.equal(healthJson.cloudGateway, true);

      // Verify scheduled() cleans expired security rows and invokes reconcile endpoint
      await ensureSchema(db as never);
      const pastIso = new Date(Date.now() - 60_000).toISOString();
      sqlite
        .prepare('INSERT INTO used_totp_codes (user_id, step, expires_at, created_at) VALUES (?, ?, ?, ?)')
        .run('u_old', 12345, pastIso, pastIso);
      sqlite
        .prepare('INSERT INTO rate_limit_counters (rate_key, count, reset_at, updated_at) VALUES (?, ?, ?, ?)')
        .run('old_key', 5, Date.now() - 10_000, pastIso);

      let reconcileCalled = false;
      const mockApp = http.createServer((req, res) => {
        if (req.method === 'POST' && req.url === '/api/billing/reconcile') {
          reconcileCalled = req.headers['x-wordnest-cron-secret'] === 'cron-secret-xyz';
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
          return;
        }
        res.writeHead(404);
        res.end();
      });
      await new Promise<void>((resolve) => mockApp.listen(0, '127.0.0.1', resolve));
      const appAddr = mockApp.address();
      assert.ok(appAddr && typeof appAddr === 'object');
      try {
        await worker.scheduled(
          { cron: '*/5 * * * *' },
          {
            DB: db,
            WORKER_SECRET: 'test-secret-1234567890',
            APP_RECONCILE_URL: `http://127.0.0.1:${appAddr.port}/api/billing/reconcile`,
            CRON_SECRET: 'cron-secret-xyz',
          } as never
        );
      } finally {
        await new Promise<void>((resolve) => mockApp.close(() => resolve()));
      }

      assert.equal(reconcileCalled, true, 'scheduled() must call PayOS reconcile endpoint');
      const totpRem = sqlite.prepare('SELECT COUNT(*) AS c FROM used_totp_codes').get() as { c: number };
      const rlRem = sqlite.prepare('SELECT COUNT(*) AS c FROM rate_limit_counters').get() as { c: number };
      assert.equal(totpRem.c, 0, 'scheduled() must purge expired used_totp_codes');
      assert.equal(rlRem.c, 0, 'scheduled() must purge expired rate_limit_counters');
    } finally {
      sqlite.close();
    }
  });

  it('T8-09: schema.sql matches every table created by ensureSchema() including composite PK on user_devices', async () => {
    const schemaSql = fs.readFileSync(
      path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql'),
      'utf8'
    );
    const sqlDb = new DatabaseSync(':memory:');
    const { sqlite: runtimeDb, db: runtimeAdapter } = createSqliteD1Adapter();
    try {
      sqlDb.exec(schemaSql);
      await ensureSchema(runtimeAdapter as never);

      const getTables = (dbInst: DatabaseSync) =>
        (
          dbInst
            .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
            .all() as Array<{ name: string }>
        ).map((r) => r.name);

      const schemaTables = new Set(getTables(sqlDb));
      const runtimeTables = getTables(runtimeDb);

      for (const tbl of runtimeTables) {
        assert.ok(
          schemaTables.has(tbl),
          `Table "${tbl}" created by ensureSchema() is missing from cloudflare/d1-worker/schema.sql`
        );
      }

      // Verify user_devices composite PK (user_id, id) in schema.sql
      const devInfo = sqlDb.prepare('PRAGMA table_info(user_devices)').all() as Array<{
        name: string;
        pk: number;
      }>;
      const pkCols = devInfo.filter((c) => c.pk > 0).map((c) => c.name);
      assert.deepEqual(pkCols.sort(), ['id', 'user_id']);
    } finally {
      sqlDb.close();
      runtimeDb.close();
    }
  });

  it('T8-09: cold-start DDL race deduplicates concurrent ensureSchema() calls and clears in-flight promise on error for retry', async () => {
    const { sqlite, db, getPrepareCalls } = createSqliteD1Adapter();
    try {
      await Promise.all([
        ensureSchema(db as never),
        ensureSchema(db as never),
        ensureSchema(db as never),
      ]);
      const callsAfterFirstBatch = getPrepareCalls();
      assert.ok(callsAfterFirstBatch > 0);
      // Subsequent call is cached in WeakSet -> 0 extra prepares
      await ensureSchema(db as never);
      assert.equal(getPrepareCalls(), callsAfterFirstBatch);
    } finally {
      sqlite.close();
    }

    // Transient failure on first attempt must clear in-flight map so next call retries and succeeds
    const { sqlite: retrySqlite, db: realDb } = createSqliteD1Adapter();
    let failFirst = true;
    const flakyDb = {
      prepare(sql: string) {
        if (failFirst) {
          failFirst = false;
          throw new Error('Simulated transient D1 cold-start error');
        }
        return realDb.prepare(sql);
      },
      batch: realDb.batch,
    };
    try {
      await assert.rejects(() => ensureSchema(flakyDb as never), /Simulated transient D1/);
      await ensureSchema(flakyDb as never);
      const tables = (
        retrySqlite
          .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = 'used_totp_codes'")
          .all() as Array<{ name: string }>
      ).map((r) => r.name);
      assert.deepEqual(tables, ['used_totp_codes']);
    } finally {
      retrySqlite.close();
    }
  });

  it('T8-09: GET /api/commercial/orders/stats & buildAdminCommercialDashboard stay 100% accurate beyond 300 orders', async () => {
    const { sqlite, db } = createSqliteD1Adapter();
    await ensureSchema(db as never);
    const workerSecret = 'direct-d1-worker-secret-test-99999';
    const fixedNowMs = Date.parse('2026-12-26T10:00:00.000Z');
    const nowIso = new Date(fixedNowMs).toISOString();

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, email, plan_tier, created_at, updated_at)
         VALUES ('usr_buyer', 'buyer01', 'Buyer 01', 'learner', ?, 'buyer01@wordnest.vn', 'pro', ?, ?)`
      )
      .run(authDb.hashPassword('BuyerPass@2026'), nowIso, nowIso);

    const insertOrder = sqlite.prepare(
      `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, paid_at, created_at, updated_at)
       VALUES (?, ?, 'usr_buyer', ?, 30, ?, 0, ?, ?, 'payos', ?, ?, ?)`
    );

    let expectedAllTime = 0;
    let expectedToday = 0;
    let expected7d = 0;
    let expected30d = 0;

    // 310 PAID orders + 10 PENDING + 5 CANCELLED = 325 total (> 300 LIMIT!)
    for (let i = 1; i <= 325; i++) {
      const code = `WN_STAT_${String(i).padStart(4, '0')}`;
      const id = `ord_stat_${i}`;
      if (i <= 5) {
        // Paid today (VN day)
        const ts = new Date(fixedNowMs - i * 60_000).toISOString();
        insertOrder.run(id, code, 'pro', 59000, 59000, 'paid', ts, ts, ts);
        expectedAllTime += 59000;
        expectedToday += 59000;
        expected7d += 59000;
        expected30d += 59000;
      } else if (i <= 15) {
        // Paid 3 days ago
        const ts = new Date(fixedNowMs - 3 * 24 * 60 * 60 * 1000 - i * 1000).toISOString();
        insertOrder.run(id, code, 'self_study', 29000, 29000, 'paid', ts, ts, ts);
        expectedAllTime += 29000;
        expected7d += 29000;
        expected30d += 29000;
      } else if (i <= 35) {
        // Paid 15 days ago
        const ts = new Date(fixedNowMs - 15 * 24 * 60 * 60 * 1000 - i * 1000).toISOString();
        insertOrder.run(id, code, 'club', 49000, 49000, 'paid', ts, ts, ts);
        expectedAllTime += 49000;
        expected30d += 49000;
      } else if (i <= 310) {
        // Paid 45 days ago (older than 30d and pushed past LIMIT 300!)
        const ts = new Date(fixedNowMs - 45 * 24 * 60 * 60 * 1000 - i * 1000).toISOString();
        insertOrder.run(id, code, 'pro', 59000, 59000, 'paid', ts, ts, ts);
        expectedAllTime += 59000;
      } else if (i <= 320) {
        // Pending
        const ts = new Date(fixedNowMs - 2 * 60_000 - i * 1000).toISOString();
        insertOrder.run(id, code, 'pro', 59000, 59000, 'pending', null, ts, ts);
      } else {
        // Cancelled
        const ts = new Date(fixedNowMs - 2 * 60_000 - i * 1000).toISOString();
        insertOrder.run(id, code, 'self_study', 29000, 29000, 'cancelled', null, ts, ts);
      }
    }

    const srv = await startWorkerHttpServer({ DB: db, WORKER_SECRET: workerSecret });
    const prevEnv = {
      WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
      WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
      WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
      WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    };

    try {
      process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
      process.env.WORDNEST_D1_WORKER_URL = srv.baseUrl;
      process.env.WORDNEST_D1_API_SECRET = workerSecret;
      delete process.env.WORDNEST_CLOUD_URL;
      authDb.invalidateD1UsersCache();

      // Default list stays safely paginated at 300 rows, while offset=300 fetches remaining 25
      const page1 = await commercialDb.commercialListAllOrders({ limit: 300, offset: 0 });
      const page2 = await commercialDb.commercialListAllOrders({ limit: 100, offset: 300 });
      assert.equal(page1.length, 300);
      assert.equal(page2.length, 25);

      const stats = await commercialDb.commercialGetOrdersStats(fixedNowMs);
      assert.equal(stats.totalOrdersCount, 325);
      assert.equal(stats.paidOrdersCount, 310);
      assert.equal(stats.pendingOrdersCount, 10);
      assert.equal(stats.cancelledOrdersCount, 5);
      assert.equal(stats.todayVnd, expectedToday);
      assert.equal(stats.last7dVnd, expected7d);
      assert.equal(stats.last30dVnd, expected30d);
      assert.equal(stats.allTimeVnd, expectedAllTime);
      assert.equal(stats.byPlanTier.pro.paidCount, 280);
      assert.equal(stats.byPlanTier.self_study.paidCount, 10);
      assert.equal(stats.byPlanTier.club.paidCount, 20);

      // Admin dashboard uses unbounded stats while showing paginated order table
      const dashboard = await adminCommercial.buildAdminCommercialDashboard(fixedNowMs);
      assert.equal(dashboard.orders.length, 300);
      assert.equal(dashboard.revenue.paidOrdersCount, 310);
      assert.equal(dashboard.revenue.pendingOrdersCount, 10);
      assert.equal(dashboard.revenue.allTimeVnd, expectedAllTime);
      assert.equal(dashboard.revenue.todayVnd, expectedToday);
      assert.equal(dashboard.revenue.last7dVnd, expected7d);
      assert.equal(dashboard.revenue.last30dVnd, expected30d);
    } finally {
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      authDb.invalidateD1UsersCache();
      await srv.close();
      sqlite.close();
    }
  });

  it('T9-05 + T8-09: indexed user lookups eliminate SELECT * full-table scans, export-snapshot eliminates N+1, and Direct D1 password change returns valid refreshedSessionToken', async () => {
    const { sqlite, db } = createSqliteD1Adapter();
    await ensureSchema(db as never);
    const workerSecret = 'direct-d1-worker-secret-lookup-99999';
    const nowIso = new Date().toISOString();

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, email, email_verified, google_sub, plan_tier, created_at, updated_at)
         VALUES ('usr_admin_1', 'admin', 'Quản trị viên', 'admin', ?, 'admin@wordnest.vn', 1, NULL, 'pro', ?, ?)`
      )
      .run(authDb.hashPassword('AdminPass@2026'), nowIso, nowIso);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, email, email_verified, google_sub, plan_tier, created_at, updated_at)
         VALUES ('usr_idx_1', 'lananh', 'Lan Anh', 'learner', ?, 'lananh@wordnest.vn', 1, 'google-sub-lananh-001', 'pro', ?, ?)`
      )
      .run(authDb.hashPassword('LanAnh@2026'), nowIso, nowIso);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, email, email_verified, google_sub, plan_tier, created_at, updated_at)
         VALUES ('usr_idx_2', 'minhquan', 'Minh Quân', 'learner', ?, 'minhquan@wordnest.vn', 1, 'google-sub-quan-002', 'free', ?, ?)`
      )
      .run(authDb.hashPassword('Quan@2026'), nowIso, nowIso);

    sqlite
      .prepare(
        `INSERT INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
         VALUES ('usr_idx_1', '{"words":[{"id":"w1"}],"examHistory":[]}', 1, 0, 0, 5, 38, ?)`
      )
      .run(nowIso);
    sqlite
      .prepare(
        `INSERT INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
         VALUES ('usr_idx_2', '{"words":[],"examHistory":[{"id":"e1"}]}', 0, 1, 0, 2, 40, ?)`
      )
      .run(nowIso);

    const requestLog: string[] = [];
    const srv = await startWorkerHttpServer(
      { DB: db, WORKER_SECRET: workerSecret },
      (method, reqUrl) => {
        requestLog.push(`${method} ${reqUrl}`);
      }
    );

    const prevEnv = {
      WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
      WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
      WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
      WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
      WORDNEST_SESSION_SECRET: process.env.WORDNEST_SESSION_SECRET,
    };

    try {
      process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
      process.env.WORDNEST_D1_WORKER_URL = srv.baseUrl;
      process.env.WORDNEST_D1_API_SECRET = workerSecret;
      process.env.WORDNEST_SESSION_SECRET = 'test-session-secret-separate-32-chars-ok';
      delete process.env.WORDNEST_CLOUD_URL;
      authDb.invalidateD1UsersCache();

      // 1. All 4 indexed lookups MUST use `/api/users/lookup?...` and NEVER `GET /api/users`
      const byId = await authDb.dbFindUserById('usr_idx_1');
      assert.equal(byId?.username, 'lananh');

      const byEmail = await authDb.dbFindUserByEmail('MINHQUAN@WordNest.VN');
      assert.equal(byEmail?.id, 'usr_idx_2');

      const byUsername = await authDb.dbFindUserByUsername('LanAnh');
      assert.equal(byUsername?.id, 'usr_idx_1');

      const byGoogle = await authDb.dbFindUserByGoogleSub('google-sub-quan-002');
      assert.equal(byGoogle?.id, 'usr_idx_2');

      const fullTableCalls = requestLog.filter((r) => r === 'GET /api/users');
      assert.equal(fullTableCalls.length, 0, 'Indexed lookups must NEVER trigger full-table GET /api/users');

      // Direct REST alias routes & public projection
      const headers = { 'X-WordNest-Worker-Secret': workerSecret };
      const byIdRes = await fetch(`${srv.baseUrl}/api/users/by-id/usr_idx_1?fields=public`, { headers });
      assert.equal(byIdRes.status, 200);
      const byIdBody = (await byIdRes.json()) as { user: Record<string, unknown> };
      assert.equal(byIdBody.user.username, 'lananh');
      assert.equal('passwordHash' in byIdBody.user, false);
      assert.equal('totpSecret' in byIdBody.user, false);

      const byEmailRes = await fetch(`${srv.baseUrl}/api/users/by-email/lananh%40wordnest.vn`, { headers });
      assert.equal(((await byEmailRes.json()) as { user: { id: string } }).user.id, 'usr_idx_1');

      const byUserRes = await fetch(`${srv.baseUrl}/api/users/by-username/minhquan`, { headers });
      assert.equal(((await byUserRes.json()) as { user: { id: string } }).user.id, 'usr_idx_2');

      const byGoogleRes = await fetch(`${srv.baseUrl}/api/users/by-google/google-sub-lananh-001`, { headers });
      assert.equal(((await byGoogleRes.json()) as { user: { id: string } }).user.id, 'usr_idx_1');

      // 2. Batch export snapshot uses 1 request (`/api/admin/export-snapshot`) and 0 N+1 `/api/progress/:id` calls
      requestLog.length = 0;
      const snapshot = (await authDb.dbExportFullSnapshot('admin')) as {
        schema: string;
        users: Array<Record<string, unknown>>;
        progressByUsername: Record<string, unknown>;
        totals: { totalUsers: number; totalWords: number; totalExams: number };
      };
      assert.equal(snapshot.schema, 'wordnest-admin-db-snapshot-v1');
      assert.equal(snapshot.totals.totalUsers, 3);
      assert.equal(snapshot.totals.totalWords, 1);
      assert.equal(snapshot.totals.totalExams, 1);
      assert.ok(snapshot.progressByUsername.lananh);
      assert.ok(snapshot.progressByUsername.minhquan);
      assert.equal('passwordHash' in snapshot.users[0], false);
      assert.equal(
        requestLog.filter((r) => r.startsWith('GET /api/admin/export-snapshot')).length,
        1
      );
      assert.equal(
        requestLog.filter((r) => r.startsWith('GET /api/progress/')).length,
        0,
        'Batch export must NOT issue N+1 GET /api/progress/:userId requests'
      );

      // 3. Direct D1 Admin self-password-change returns valid _refreshedSessionToken matching new passwordVersion
      const updatedAdmin = await authDb.dbUpdateUser({
        userId: 'usr_admin_1',
        actor: 'admin',
        actorId: 'usr_admin_1',
        newPassword: 'AdminNewPassword@2026!',
      });
      assert.ok(
        updatedAdmin._refreshedSessionToken,
        'Direct D1 self-password-change MUST mint _refreshedSessionToken'
      );
      const verifiedPayload = authDb.verifySessionToken(updatedAdmin._refreshedSessionToken);
      assert.ok(verifiedPayload);
      assert.equal(verifiedPayload.uid, 'usr_admin_1');
      assert.equal(verifiedPayload.pv, authDb.computePasswordVersion(updatedAdmin.passwordHash));

      // 4. Consistent return values on Direct D1 vs local_file (devices, feedback, waitlist)
      const missingRevoke = await authDb.dbRevokeUserDevice({
        userId: 'usr_idx_1',
        deviceId: 'dev_does_not_exist',
        actor: 'lananh',
      });
      assert.equal(missingRevoke.removed, false);

      await authDb.dbTouchUserDevice({
        userId: 'usr_idx_1',
        deviceId: 'dev_real_1',
        userAgent: 'Chrome Windows',
      });
      const realRevoke = await authDb.dbRevokeUserDevice({
        userId: 'usr_idx_1',
        deviceId: 'dev_real_1',
        actor: 'lananh',
      });
      assert.equal(realRevoke.removed, true);

      const missingFb = await commercialDb.commercialUpdateQuestionFeedback({
        id: 'qfb_nonexistent',
        status: 'resolved',
        resolvedBy: 'admin',
      });
      assert.equal(missingFb, false);

      const createdFb = await commercialDb.commercialCreateQuestionFeedback({
        userId: 'usr_idx_1',
        username: 'lananh',
        examId: 'toeic-ai-600-t1-rc',
        questionNumber: 101,
        reason: 'typo_display',
        note: 'Test',
      });
      const resolvedFb = await commercialDb.commercialUpdateQuestionFeedback({
        id: createdFb.id,
        status: 'resolved',
        resolvedBy: 'admin',
      });
      assert.equal(resolvedFb, true);

      const wlFirst = await commercialDb.commercialAddWaitlistEntry({
        email: 'direct.waitlist@wordnest.vn',
        fullName: 'Test User',
      });
      assert.equal(wlFirst.alreadyRegistered, false);
      const wlSecond = await commercialDb.commercialAddWaitlistEntry({
        email: 'direct.waitlist@wordnest.vn',
        fullName: 'Test User 2',
      });
      assert.equal(wlSecond.alreadyRegistered, true);
    } finally {
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      authDb.invalidateD1UsersCache();
      await srv.close();
      sqlite.close();
    }
  });

  it('T8-16 + T8-09: POST /public/ai/usage generates server-side UUID without overwriting existing logs, and TOTP replay persists in D1 across RAM resets', async () => {
    const { sqlite, db } = createSqliteD1Adapter();
    await ensureSchema(db as never);
    const workerSecret = 'worker-secret-security-test-99999';
    const nowIso = new Date().toISOString();
    const adminTotpSecret = sharedAuth.generateTotpSecretWeb();
    const encTotpSecret = await sharedAuth.encryptSecretAtRestWeb(adminTotpSecret, workerSecret);

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, totp_enabled, totp_secret, email, created_at, updated_at)
         VALUES ('usr_admin_2fa', 'admin2fa', 'Admin 2FA', 'admin', ?, 1, ?, 'admin2fa@wordnest.vn', ?, ?)`
      )
      .run(await sharedAuth.hashPasswordPbkdf2('Admin2fa@2026', 15_000), encTotpSecret, nowIso, nowIso);

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, email, created_at, updated_at)
         VALUES ('usr_attacker', 'attacker', 'Attacker', 'learner', ?, 'attacker@wordnest.vn', ?, ?)`
      )
      .run(await sharedAuth.hashPasswordPbkdf2('Attacker@2026', 15_000), nowIso, nowIso);

    // Seed an existing AI usage log belonging to another user
    sqlite
      .prepare(
        `INSERT INTO ai_usage_logs (id, user_id, username, endpoint, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, created_at)
         VALUES ('tok_victim_001', 'usr_admin_2fa', 'admin2fa', 'exam-tutor', 'gemini-3.5-flash', 500, 400, 900, 120, ?)`
      )
      .run(nowIso);

    const env = { DB: db, WORKER_SECRET: workerSecret };
    const ctx = { waitUntil() {} };

    try {
      // 1. T8-16: Learner attempts to overwrite `tok_victim_001` via POST /public/ai/usage
      const loginAttacker = await worker.fetch(
        new Request('https://worker.test/public/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'attacker', password: 'Attacker@2026' }),
        }),
        env as never,
        ctx
      );
      assert.equal(loginAttacker.status, 200);
      const { sessionToken: attackerToken } = (await loginAttacker.json()) as { sessionToken: string };

      const usageRes = await worker.fetch(
        new Request('https://worker.test/public/ai/usage', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${attackerToken}`,
          },
          body: JSON.stringify({
            id: 'tok_victim_001',
            endpoint: 'exam-tutor',
            model: 'gemini-3.5-flash-lite',
            promptTokens: 1,
            completionTokens: 1,
            totalTokens: 2,
          }),
        }),
        env as never,
        ctx
      );
      assert.equal(usageRes.status, 201);
      const usageBody = (await usageRes.json()) as { ok?: boolean; id?: string };
      assert.equal(usageBody.ok, true);
      assert.ok(usageBody.id && usageBody.id.startsWith('tok_'));
      assert.notEqual(usageBody.id, 'tok_victim_001', 'Server MUST ignore client-supplied id');

      // Victim log must remain 100% untouched
      const victimRow = sqlite
        .prepare("SELECT user_id, total_tokens FROM ai_usage_logs WHERE id = 'tok_victim_001'")
        .get() as { user_id: string; total_tokens: number } | undefined;
      assert.equal(victimRow?.user_id, 'usr_admin_2fa');
      assert.equal(victimRow?.total_tokens, 900);

      // 2. T8-09: TOTP replay protection MUST persist in D1 SQLite even after RAM cache reset
      const loginAdmin1 = await worker.fetch(
        new Request('https://worker.test/public/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'admin2fa', password: 'Admin2fa@2026' }),
        }),
        env as never,
        ctx
      );
      const { challengeToken: challenge1 } = (await loginAdmin1.json()) as { challengeToken: string };
      const totpCode = await sharedAuth.generateTotpCodeAsync(adminTotpSecret);

      const verify1 = await worker.fetch(
        new Request('https://worker.test/public/auth/verify-2fa', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ challengeToken: challenge1, code: totpCode }),
        }),
        env as never,
        ctx
      );
      assert.equal(verify1.status, 200);

      // Simulate Cloudflare isolate cold restart (wipe all RAM caches!)
      resetInMemorySecurityCaches();

      // Replaying the exact same TOTP code MUST STILL BE BLOCKED by D1 `used_totp_codes`
      const loginAdmin2 = await worker.fetch(
        new Request('https://worker.test/public/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'admin2fa', password: 'Admin2fa@2026' }),
        }),
        env as never,
        ctx
      );
      const { challengeToken: challenge2 } = (await loginAdmin2.json()) as { challengeToken: string };
      const verifyReplay = await worker.fetch(
        new Request('https://worker.test/public/auth/verify-2fa', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ challengeToken: challenge2, code: totpCode }),
        }),
        env as never,
        ctx
      );
      assert.equal(verifyReplay.status, 401);
      const replayJson = (await verifyReplay.json()) as { error?: string };
      assert.match(replayJson.error || '', /vừa được sử dụng/i);
    } finally {
      resetInMemorySecurityCaches();
      sqlite.close();
    }
  });

  it('T8-11: src/lib/media-url.ts enforces strict HTTPS, blocks http/javascript/data/traversal, and scripts/upload-media-to-r2.mjs provides CORS, safe Cache-Control & 3x exponential retry', async () => {
    // 1. getMediaBaseUrl strict HTTPS validation
    assert.equal(getMediaBaseUrl('https://media.wordnest.vn/'), 'https://media.wordnest.vn');
    assert.equal(getMediaBaseUrl('https://media.wordnest.vn/assets/'), 'https://media.wordnest.vn/assets');
    assert.equal(getMediaBaseUrl('http://media.wordnest.vn'), '', 'Must reject insecure http:// base URL');
    assert.equal(getMediaBaseUrl('javascript:alert(1)'), '');
    assert.equal(getMediaBaseUrl('data:text/html,hi'), '');
    assert.equal(getMediaBaseUrl('https://user:pass@media.wordnest.vn'), '');
    assert.equal(getMediaBaseUrl('https://media.wordnest.vn/a/../b'), '');

    // 2. isR2EligibleMediaPath blocks traversal
    assert.equal(isR2EligibleMediaPath('/exam-audio/toeic-ai-600-t2-lc.mp3'), false);
    assert.equal(isR2EligibleMediaPath('/exam-audio/../../etc/passwd'), false);
    assert.equal(isR2EligibleMediaPath('/exam-images/%2e%2e/secret.jpg'), false);
    assert.equal(isR2EligibleMediaPath('/exam-covers/..\\secret.jpg'), false);
    assert.equal(isR2EligibleMediaPath('//evil.com/exam-audio/a.mp3'), false);

    // 3. resolveMediaUrl security & fallback
    assert.equal(
      resolveMediaUrl('/exam-audio/toeic-ai-600-t2-lc.mp3', 'https://media.wordnest.vn/'),
      '/api/exam-pack-asset?path=exam-audio%2Ftoeic-ai-600-t2-lc.mp3'
    );
    assert.equal(
      resolveMediaUrl('/exam-audio/toeic-ai-600-t2-lc.mp3', 'http://media.wordnest.vn'),
      '/api/exam-pack-asset?path=exam-audio%2Ftoeic-ai-600-t2-lc.mp3',
      'Paid audio must stay behind the authenticated asset route'
    );
    assert.equal(resolveMediaUrl('http://evil.example/audio.mp3'), undefined);
    assert.equal(resolveMediaUrl('javascript:alert(1)'), undefined);
    assert.equal(resolveMediaUrl('data:text/html,<script>alert(1)</script>'), undefined);
    assert.equal(resolveMediaUrl('//evil.example/exam-audio/a.mp3'), undefined);
    assert.equal(resolveMediaUrl('/exam-audio/../../etc/passwd', 'https://media.wordnest.vn'), undefined);
    assert.equal(
      resolveMediaUrl('https://media.wordnest.vn/exam-images/q1.jpg'),
      'https://media.wordnest.vn/exam-images/q1.jpg'
    );

    // 4. R2 upload script CORS, Cache-Control, and 3x exponential backoff retry
    const cors = buildR2CorsConfig();
    assert.equal(cors.rules.length, 1);
    assert.deepEqual(cors.rules[0].allowed.origins, [
      'https://wordnest.io.vn',
      'https://www.wordnest.io.vn',
      'https://staging.wordnest.io.vn',
      'https://wordnest.vn',
      'https://app.wordnest.vn',
      'http://localhost:3000',
    ]);
    assert.deepEqual(cors.rules[0].allowed.methods, ['GET', 'HEAD']);
    assert.ok(cors.rules[0].allowed.headers.includes('Range'));
    assert.ok(cors.rules[0].exposeHeaders.includes('Content-Range'));
    assert.ok(cors.rules[0].exposeHeaders.includes('Accept-Ranges'));
    assert.ok(cors.rules[0].exposeHeaders.includes('Content-Length'));

    const dryCors = configureR2BucketCors('wordnest-media', { dryRun: true });
    assert.deepEqual(dryCors.rules[0].allowed.origins, cors.rules[0].allowed.origins);

    // Unhashed keys must NOT use immutable; versioned/hashed keys may use immutable
    assert.equal(
      resolveCacheControlForKey('exam-audio/toeic-ai-600-t2-lc.mp3'),
      R2_DEFAULT_CACHE_CONTROL
    );
    assert.ok(!resolveCacheControlForKey('exam-audio/toeic-ai-600-t2-lc.mp3').includes('immutable'));
    assert.equal(
      resolveCacheControlForKey('v2/exam-audio/toeic-ai-600-t2-lc.mp3'),
      R2_IMMUTABLE_CACHE_CONTROL
    );
    assert.equal(
      resolveCacheControlForKey('exam-audio/toeic-ai-600.a1b2c3d4.mp3'),
      R2_IMMUTABLE_CACHE_CONTROL
    );

    // Exponential backoff retry (succeeds on 3rd attempt)
    const sleepDelays: number[] = [];
    let attempts = 0;
    const retryResult = await uploadWithRetry(
      () => {
        attempts += 1;
        if (attempts < 3) throw new Error(`transient fail #${attempts}`);
        return 'uploaded-ok';
      },
      {
        maxAttempts: 3,
        baseDelayMs: 500,
        sleepFn: async (ms: number) => {
          sleepDelays.push(ms);
        },
      }
    );
    assert.equal(retryResult, 'uploaded-ok');
    assert.equal(attempts, 3);
    assert.deepEqual(sleepDelays, [500, 1000]);

    // Exhausted retries propagate final error
    let failAttempts = 0;
    await assert.rejects(
      () =>
        uploadWithRetry(
          () => {
            failAttempts += 1;
            throw new Error('permanent R2 error');
          },
          {
            maxAttempts: 3,
            baseDelayMs: 100,
            sleepFn: async () => {},
          }
        ),
      /permanent R2 error/
    );
    assert.equal(failAttempts, 3);
  });
});
