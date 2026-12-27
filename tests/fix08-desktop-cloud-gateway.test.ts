import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import worker from '../cloudflare/d1-worker/src/index.ts';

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
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://')) {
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
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/app/api/auth/') || url.endsWith('/src/lib/auth-session.server.ts'))
    ) {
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
        shortCircuit: true,
        source: transpiled.outputText,
      };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const authDb = (await import('../src/lib/auth-db.server.ts')) as typeof import('../src/lib/auth-db.server.ts');
const commercialDb = (await import(
  '../src/lib/commercial-db.server.ts'
)) as typeof import('../src/lib/commercial-db.server.ts');
const quotaGuard = (await import(
  '../src/lib/ai-quota-guard.server.ts'
)) as typeof import('../src/lib/ai-quota-guard.server.ts');
const authSession = (await import(
  '../src/lib/auth-session.server.ts'
)) as typeof import('../src/lib/auth-session.server.ts');
const loginRoute = (await import(
  '../src/app/api/auth/login/route.ts'
)) as typeof import('../src/app/api/auth/login/route.ts');

function createSqliteD1Adapter() {
  const sqlite = new DatabaseSync(':memory:');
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
    db: {
      prepare(sql: string) {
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

function decodeTokenPayload(token: string): Record<string, unknown> {
  const [data] = token.split('.');
  return JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as Record<string, unknown>;
}

describe('Đợt Fix 8 — Desktop Zero-Secret Cloud Gateway Mode (T5-02 & T8-02)', () => {
  it('supports email login, device cap eviction, Cô My/Aoede quota, self-update profile, feedback, orders, atomic club redeem & waitlist without WORKER_SECRET', async () => {
    const { sqlite, db } = createSqliteD1Adapter();
    const nowIso = new Date().toISOString();
    const futureExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, email, email_verified, plan_tier, plan_expires_at, club_name, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, 0, ?, 1, ?, ?, ?, ?, ?)`
      )
      .run(
        'usr_learner_a',
        'minhanh',
        'Minh Anh',
        'learner',
        authDb.hashPassword('MinhAnh@2026'),
        'minhanh.toeic@wordnest.vn',
        'pro',
        futureExpiry,
        'CLB TOEIC HUST',
        nowIso,
        nowIso
      );

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, email, email_verified, plan_tier, plan_expires_at, club_name, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, 0, ?, 1, ?, ?, ?, ?, ?)`
      )
      .run(
        'usr_learner_b',
        'boblearner',
        'Bob Learner',
        'learner',
        authDb.hashPassword('BobPass@2026'),
        'bob.learner@wordnest.vn',
        'free',
        null,
        null,
        nowIso,
        nowIso
      );

    const env = {
      DB: db,
      WORKER_SECRET: 'worker-secret-stays-only-on-cloudflare-edge-99999',
    };
    const pendingTasks: Promise<unknown>[] = [];
    const ctx = {
      waitUntil(p: Promise<unknown>) {
        pendingTasks.push(p);
      },
    };

    const server = http.createServer(async (req, res) => {
      try {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
        const bodyBuf = Buffer.concat(chunks);
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (typeof v === 'string') headers.set(k, v);
        }
        const webReq = new Request(`http://127.0.0.1${req.url || '/'}`, {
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

    const prevEnv = {
      WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
      WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
      WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
      WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
      WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    };

    try {
      // Exact Electron Desktop Zero-Secret Cloud Gateway configuration
      process.env.WORDNEST_CLOUD_URL = baseUrl;
      delete process.env.WORDNEST_D1_WORKER_URL;
      delete process.env.WORDNEST_D1_API_SECRET;
      delete process.env.WORDNEST_AUTH_MODE;
      delete process.env.WORDNEST_AUTH_DB_PATH;
      quotaGuard.resetAoedeTurnDedupeForTests();
      authDb.invalidateCloudMeCache();

      assert.equal(authDb.isCloudGatewayMode(), true);
      assert.equal(authDb.getStorageMode(), 'cloudflare_d1');
      assert.equal(authDb.getD1Config(), null);

      // ─── 1. EMAIL LOGIN + `did` + FULL `/public/auth/me` FIELDS ────────────
      const loginA = await authDb.cloudGatewayLogin({
        username: 'MINHANH.TOEIC@WORDNEST.VN',
        password: 'MinhAnh@2026',
        rememberMe: true,
        deviceId: 'dev_desktop_a1',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Electron/32.0 WordNest/3.0',
      });
      assert.equal(loginA.requiresTwoFactor, undefined);
      if (loginA.requiresTwoFactor) throw new Error('Unexpected 2FA');
      assert.equal(loginA.user.id, 'usr_learner_a');
      assert.equal(loginA.user.email, 'minhanh.toeic@wordnest.vn');
      assert.equal(loginA.user.planTier, 'pro');
      assert.equal(loginA.user.clubName, 'CLB TOEIC HUST');
      assert.equal(loginA.deviceId, 'dev_desktop_a1');

      const payloadA = decodeTokenPayload(loginA.sessionToken);
      assert.equal(payloadA.did, 'dev_desktop_a1');

      const meA = await authDb.cloudGatewayGetMeDetailed(loginA.sessionToken);
      assert.equal(meA.deviceEvicted, false);
      assert.equal(meA.deviceId, 'dev_desktop_a1');
      assert.equal(meA.user?.planTier, 'pro');
      assert.equal(meA.user?.planExpiresAt, futureExpiry);
      assert.equal(meA.user?.clubName, 'CLB TOEIC HUST');
      assert.equal(meA.user?.email, 'minhanh.toeic@wordnest.vn');

      // Also verify Next.js POST /api/auth/login route forwards deviceId & userAgent and sets cookies
      const loginReq = new NextRequest('http://127.0.0.1:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Electron/32.0',
          Origin: 'http://127.0.0.1:3000',
          Host: '127.0.0.1:3000',
        },
        body: JSON.stringify({
          username: 'minhanh.toeic@wordnest.vn',
          password: 'MinhAnh@2026',
          rememberMe: true,
        }),
      });
      const loginRouteRes = await loginRoute.POST(loginReq);
      assert.equal(loginRouteRes.status, 200);
      assert.ok(loginRouteRes.cookies.get(authDb.SESSION_COOKIE_NAME)?.value);
      assert.ok(loginRouteRes.cookies.get(authDb.DEVICE_COOKIE_NAME)?.value);

      // ─── 2. CÔ MY & AOEDE QUOTA GUARD (T5-02 + R2-CRIT-1) + ANTI-IDOR ──────
      // In Cloud Gateway mode, Next.js performs read-only prechecks (0 mutations) and
      // Cloudflare Worker `POST /public/ai/gemini` is the sole post-success deduction authority.
      let currentTokenA = loginA.sessionToken;
      authDb.setRequestBearerToken(currentTokenA);

      const tutorCheck = await quotaGuard.checkAndConsumeTutorQuota(loginA.user);
      assert.equal(tutorCheck.allowed, true);
      assert.equal(tutorCheck.used, 0, 'Cloud Gateway precheck must be read-only (no double deduction)');
      assert.equal(tutorCheck.limit, 600);

      const aoede1 = await quotaGuard.evaluateAndConsumeAoedePolicy(loginA.user, {
        turnId: 'desktop-turn-01',
      });
      assert.equal(aoede1.allowAoede, true);
      assert.equal(aoede1.aoedeUsed, 0, 'Cloud Gateway Aoede precheck must be read-only');
      assert.equal(aoede1.aoedeLimit, 200);

      // Same turnId must deduplicate and still succeed via /public/commercial/quota GET
      const aoede1Clause2 = await quotaGuard.evaluateAndConsumeAoedePolicy(loginA.user, {
        turnId: 'desktop-turn-01',
      });
      assert.equal(aoede1Clause2.allowAoede, true);
      assert.equal(aoede1Clause2.aoedeUsed, 0);
      assert.equal(aoede1Clause2.deduplicatedByTurnId, true);

      const liveSummary = await quotaGuard.getUserLiveTutorQuotaSummary(loginA.user);
      assert.equal(liveSummary.used, 0);
      assert.equal(liveSummary.aoedeUsed, 0);

      // Learner B logs in on Device 1 and attempts quota IDOR + hits free limit atomically
      const loginB1 = await authDb.cloudGatewayLogin({
        username: 'bob.learner@wordnest.vn',
        password: 'BobPass@2026',
        rememberMe: true,
        deviceId: 'dev_b_1',
        userAgent: 'Mozilla/5.0 (Linux) Chrome/130.0',
      });
      if (loginB1.requiresTwoFactor) throw new Error('Unexpected 2FA');

      // Forged `userId: usr_learner_a` in body MUST be ignored by Worker and applied only to usr_learner_b
      const idorQuotaRes = await fetch(`${baseUrl}/public/commercial/quota`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${loginB1.sessionToken}`,
        },
        body: JSON.stringify({
          userId: 'usr_learner_a',
          periodKey: '2026-12-26',
          metric: 'tutor_turns',
          delta: 1,
        }),
      });
      assert.equal(idorQuotaRes.status, 200);
      const aRowOnDec26 = sqlite
        .prepare("SELECT used_count FROM quota_counters WHERE user_id = 'usr_learner_a' AND period_key = '2026-12-26'")
        .get() as { used_count?: number } | undefined;
      assert.equal(aRowOnDec26, undefined, 'Learner B MUST NOT mutate Learner A quota row');
      const bRowOnDec26 = sqlite
        .prepare("SELECT used_count FROM quota_counters WHERE user_id = 'usr_learner_b' AND period_key = '2026-12-26'")
        .get() as { used_count?: number } | undefined;
      assert.equal(bRowOnDec26?.used_count, 1);

      // Atomic maxLimit concurrency for Free user (5 turns/day): 8 parallel calls -> at most 5 consumed total
      authDb.setRequestBearerToken(loginB1.sessionToken);
      const parallelFreeTurns = await Promise.all(
        Array.from({ length: 8 }, () =>
          commercialDb.commercialConsumeQuotaIfBelowLimit({
            userId: 'usr_learner_b',
            periodKey: '2026-12-27',
            metric: 'tutor_turns',
            maxLimit: 5,
            delta: 1,
          })
        )
      );
      const consumedCount = parallelFreeTurns.filter((r) => r.consumed).length;
      assert.equal(consumedCount, 5);

      // ─── 3. DEVICE MANAGEMENT & 3RD DEVICE EVICTION (`401 deviceEvicted`) ──
      const loginB2 = await authDb.cloudGatewayLogin({
        username: 'boblearner',
        password: 'BobPass@2026',
        rememberMe: true,
        deviceId: 'dev_b_2',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605',
      });
      if (loginB2.requiresTwoFactor) throw new Error('Unexpected 2FA');

      // 3rd device login MUST evict device #1 (dev_b_1)
      const loginB3 = await authDb.cloudGatewayLogin({
        username: 'bob.learner@wordnest.vn',
        password: 'BobPass@2026',
        rememberMe: true,
        deviceId: 'dev_b_3',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) Electron/32.0',
      });
      if (loginB3.requiresTwoFactor) throw new Error('Unexpected 2FA');

      // Device #1 MUST receive 401 + deviceEvicted: true
      const evictedMeRes = await fetch(`${baseUrl}/public/auth/me`, {
        headers: { Authorization: `Bearer ${loginB1.sessionToken}` },
      });
      assert.equal(evictedMeRes.status, 401);
      const evictedMeJson = (await evictedMeRes.json()) as { deviceEvicted?: boolean };
      assert.equal(evictedMeJson.deviceEvicted, true);

      // Next.js resolveAuthenticatedSession propagates deviceEvicted: true in Cloud Gateway mode
      authDb.invalidateCloudMeCache(loginB1.sessionToken);
      const evictedReq = new NextRequest('http://127.0.0.1:3000/api/auth/me', {
        headers: { Cookie: `${authDb.SESSION_COOKIE_NAME}=${loginB1.sessionToken}` },
      });
      const resolvedEvicted = await authSession.resolveAuthenticatedSession(evictedReq);
      assert.equal(resolvedEvicted.user, null);
      assert.equal(resolvedEvicted.deviceEvicted, true);

      // Device #3 lists active devices (2 devices: dev_b_3 and dev_b_2) and revokes dev_b_2
      authDb.setRequestBearerToken(loginB3.sessionToken);
      const bDevices = await authDb.dbListUserDevices('usr_learner_b');
      assert.equal(bDevices.length, 2);
      assert.ok(bDevices.some((d) => d.id === 'dev_b_3'));
      assert.ok(bDevices.some((d) => d.id === 'dev_b_2'));
      assert.ok(!bDevices.some((d) => d.id === 'dev_b_1'));

      // Cross-tenant isolation: Learner B cannot revoke Learner A's device
      const crossRevoke = await authDb.dbRevokeUserDevice({
        userId: 'usr_learner_b',
        deviceId: 'dev_desktop_a1',
        actor: 'boblearner',
      });
      assert.equal(crossRevoke.removed, false);

      // Revoke own device #2
      const revokeB2 = await authDb.dbRevokeUserDevice({
        userId: 'usr_learner_b',
        deviceId: 'dev_b_2',
        actor: 'boblearner',
      });
      assert.equal(revokeB2.removed, true);
      assert.equal(revokeB2.devices.length, 1);
      assert.equal(revokeB2.devices[0].id, 'dev_b_3');

      // Device #2 token is now immediately evicted (401 deviceEvicted)
      const evictedB2Res = await fetch(`${baseUrl}/public/auth/me`, {
        headers: { Authorization: `Bearer ${loginB2.sessionToken}` },
      });
      assert.equal(evictedB2Res.status, 401);
      assert.equal(((await evictedB2Res.json()) as { deviceEvicted?: boolean }).deviceEvicted, true);

      // ─── 4. SELF-UPDATE PROFILE & PASSWORD (`PATCH /public/account/profile`) ─
      authDb.setRequestBearerToken(currentTokenA);
      const renameRes = await authDb.dbSelfUpdateAccount({
        userId: 'usr_learner_a',
        displayName: 'Minh Anh Pro',
      });
      assert.equal(renameRes.passwordChanged, false);
      assert.equal(renameRes.user.displayName, 'Minh Anh Pro');

      // Wrong currentPassword must fail cleanly
      await assert.rejects(
        () =>
          authDb.dbSelfUpdateAccount({
            userId: 'usr_learner_a',
            currentPassword: 'WrongPassword!',
            newPassword: 'MinhAnhNew@2026',
          }),
        /Mật khẩu hiện tại chưa chính xác/
      );

      // Valid password change issues refreshedSessionToken preserving `did`
      const oldTokenA = currentTokenA;
      const pwChangeRes = await authDb.dbSelfUpdateAccount({
        userId: 'usr_learner_a',
        displayName: 'Minh Anh 990',
        currentPassword: 'MinhAnh@2026',
        newPassword: 'MinhAnhNew@2026',
      });
      assert.equal(pwChangeRes.passwordChanged, true);
      assert.equal(pwChangeRes.user.displayName, 'Minh Anh 990');
      assert.ok(pwChangeRes.refreshedSessionToken);

      const refreshedPayload = decodeTokenPayload(pwChangeRes.refreshedSessionToken!);
      assert.equal(refreshedPayload.did, 'dev_desktop_a1', 'refreshedSessionToken MUST preserve did');

      // Old token MUST be immediately rejected
      const oldMeRes = await fetch(`${baseUrl}/public/auth/me`, {
        headers: { Authorization: `Bearer ${oldTokenA}` },
      });
      assert.equal(oldMeRes.status, 401);

      // New token works immediately!
      currentTokenA = pwChangeRes.refreshedSessionToken!;
      authDb.setRequestBearerToken(currentTokenA);
      const freshMeA = await authDb.cloudGatewayGetMe(currentTokenA);
      assert.equal(freshMeA?.displayName, 'Minh Anh 990');

      // ─── 5. QUESTION FEEDBACK (`POST /public/feedback`) + ANTI-SPOOFING ───
      const savedFb = await commercialDb.commercialCreateQuestionFeedback({
        userId: 'usr_admin', // Even if caller passes spoofed userId/username
        username: 'admin',
        examId: 'wn-toeic-600-s1-rc',
        examTitle: 'WordNest TOEIC 600 · Bộ 1 RC',
        questionId: 'q105',
        questionNumber: 105,
        reason: 'typo_display',
        note: 'Thiếu dấu chấm cuối câu.',
      });
      assert.equal(savedFb.userId, 'usr_learner_a');
      assert.equal(savedFb.username, 'minhanh');

      const fbRow = sqlite
        .prepare('SELECT user_id, username, exam_id FROM question_feedback WHERE id = ?')
        .get(savedFb.id) as { user_id: string; username: string; exam_id: string } | undefined;
      assert.equal(fbRow?.user_id, 'usr_learner_a');
      assert.equal(fbRow?.username, 'minhanh');
      assert.equal(fbRow?.exam_id, 'wn-toeic-600-s1-rc');

      // ─── 6. ORDERS ISOLATION & ATOMIC CLUB CODE REDEMPTION ─────────────────
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES (?, ?, ?, 'pro', 30, 59000, 0, 59000, 'paid', 'payos', ?, ?)`
        )
        .run('ord_a_1', 'WN_ORD_A_001', 'usr_learner_a', nowIso, nowIso);
      sqlite
        .prepare(
          `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
           VALUES (?, ?, ?, 'self_study', 30, 29000, 0, 29000, 'pending', 'payos', ?, ?)`
        )
        .run('ord_b_1', 'WN_ORD_B_001', 'usr_learner_b', nowIso, nowIso);
      sqlite
        .prepare(
          `INSERT INTO coupons (code, kind, discount_value, grant_plan_tier, grant_duration_days, club_name, max_uses, used_count, active, expires_at, created_by, created_at)
           VALUES ('CLB-HUST-2026', 'club_activation', 0, 'club', 60, 'CLB Anh Văn Bách Khoa', 1, 0, 1, ?, 'admin', ?)`
        )
        .run(futureExpiry, nowIso);

      authDb.setRequestBearerToken(currentTokenA);
      const aOrders = await commercialDb.commercialListUserOrders('usr_learner_a');
      assert.equal(aOrders.length, 1);
      assert.equal(aOrders[0].orderCode, 'WN_ORD_A_001');

      const ownOrder = await commercialDb.commercialGetOrderByCode('WN_ORD_A_001');
      assert.equal(ownOrder?.orderCode, 'WN_ORD_A_001');

      // Learner A MUST NOT see Learner B's order
      const otherOrder = await commercialDb.commercialGetOrderByCode('WN_ORD_B_001');
      assert.equal(otherOrder, null);

      // Atomic club code redemption race: 2 users compete for 1-use code -> strictly 1 winner
      const [redeemA, redeemB] = await Promise.all([
        fetch(`${baseUrl}/public/billing/redeem-club`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentTokenA}`,
          },
          body: JSON.stringify({ code: 'clb-hust-2026' }),
        }),
        fetch(`${baseUrl}/public/billing/redeem-club`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${loginB3.sessionToken}`,
          },
          body: JSON.stringify({ code: 'CLB-HUST-2026' }),
        }),
      ]);
      const statuses = [redeemA.status, redeemB.status].sort((x, y) => x - y);
      assert.deepEqual(statuses, [200, 409], 'Single-use club code MUST allow strictly 1 winner');

      const couponRow = sqlite
        .prepare("SELECT used_count FROM coupons WHERE code = 'CLB-HUST-2026'")
        .get() as { used_count: number };
      assert.equal(couponRow.used_count, 1);

      const winnerId = redeemA.status === 200 ? 'usr_learner_a' : 'usr_learner_b';
      const winnerRow = sqlite
        .prepare('SELECT plan_tier, club_name FROM users WHERE id = ?')
        .get(winnerId) as { plan_tier: string; club_name: string };
      assert.equal(winnerRow.plan_tier, 'club');
      assert.equal(winnerRow.club_name, 'CLB Anh Văn Bách Khoa');

      // Also test helper commercialRedeemClubCodeCloudGateway with a fresh club code
      sqlite
        .prepare(
          `INSERT INTO coupons (code, kind, discount_value, grant_plan_tier, grant_duration_days, club_name, max_uses, used_count, active, expires_at, created_by, created_at)
           VALUES ('CLB-NEU-2026', 'club_activation', 0, 'club', 30, 'CLB TOEIC NEU', 2, 0, 1, ?, 'admin', ?)`
        )
        .run(futureExpiry, nowIso);
      authDb.setRequestBearerToken(loginB3.sessionToken);
      const gwRedeem = await commercialDb.commercialRedeemClubCodeCloudGateway('CLB-NEU-2026');
      assert.equal(gwRedeem.ok, true);
      assert.equal(gwRedeem.planTier, 'club');
      assert.equal(gwRedeem.clubName, 'CLB TOEIC NEU');

      // ─── 7. PUBLIC WAITLIST (`POST /public/waitlist`) ANONYMOUS + DEDUPE ───
      authDb.setRequestBearerToken(undefined);
      const wl1 = await commercialDb.commercialAddWaitlistEntry({
        email: 'Founders.Test@WordNest.vn',
        fullName: 'Người Dùng Mới',
        targetTrack: 'toeic_750',
        source: 'desktop',
      });
      assert.equal(wl1.alreadyRegistered, false);
      assert.equal(wl1.entry.email, 'founders.test@wordnest.vn');

      const wl2 = await commercialDb.commercialAddWaitlistEntry({
        email: 'founders.test@wordnest.vn',
        fullName: 'Người Dùng Mới Updated',
        targetTrack: 'toeic_850',
        source: 'desktop',
      });
      assert.equal(wl2.alreadyRegistered, true);

      // ─── 8. STRICT ADMIN ROUTE ISOLATION (LEARNER STILL BLOCKED 403) ───────
      const adminOnlyPaths = [
        '/api/commercial/quota?userId=usr_learner_a&periodKey=2026-12-26&metric=tutor_turns',
        '/api/commercial/devices/usr_learner_a',
        '/api/commercial/question-feedback',
        '/api/commercial/orders',
        '/api/users',
        '/api/admin/overview',
      ];
      for (const p of adminOnlyPaths) {
        const res = await fetch(`${baseUrl}${p}`, {
          headers: { Authorization: `Bearer ${currentTokenA}` },
        });
        assert.equal(res.status, 403, `Learner token MUST still be rejected with 403 on ${p}`);
      }

      await Promise.allSettled(pendingTasks);
    } finally {
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      authDb.setRequestBearerToken(undefined);
      authDb.invalidateCloudMeCache();
      authDb.invalidateD1UsersCache();
      quotaGuard.resetAoedeTurnDedupeForTests();
      sqlite.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
