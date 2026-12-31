import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, describe, it } from 'node:test';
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

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-wave3-priv-'));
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

const { POLICY_VERSION } = await import('../src/lib/app-config.ts');
const authDb = await import('../src/lib/auth-db.server.ts');
const commercialDb = await import('../src/lib/commercial-db.server.ts');
const sharedAuthCore = await import('../src/lib/shared-auth-core.ts');
const exportRoute = await import('../src/app/api/auth/export/route.ts');
const deleteRoute = await import('../src/app/api/auth/account/delete/route.ts');
const registerVerifyRoute = await import('../src/app/api/auth/register/verify/route.ts');
const workerMod = await import('../cloudflare/d1-worker/src/index.ts');
const workerDefault = workerMod.default;

function createSqliteD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  const schemaSql = fs.readFileSync(
    path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'),
    'utf8'
  );
  sqlite.exec(schemaSql);

  const makePrepared = (sql: string, params: unknown[] = []) => ({
    bind(...args: unknown[]) {
      return makePrepared(sql, args);
    },
    async first<T = Record<string, unknown>>() {
      const row = sqlite.prepare(sql).get(...(params as never[]));
      return (row as T) ?? null;
    },
    async all<T = Record<string, unknown>>() {
      const rows = sqlite.prepare(sql).all(...(params as never[]));
      return { results: rows as T[], success: true };
    },
    async run() {
      const info = sqlite.prepare(sql).run(...(params as never[]));
      return {
        success: true,
        meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
      };
    },
    _execSync() {
      const info = sqlite.prepare(sql).run(...(params as never[]));
      return {
        success: true,
        meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
      };
    },
  });

  const db = {
    prepare(sql: string) {
      return makePrepared(sql);
    },
    async batch(stmts: Array<{ _execSync: () => unknown }>) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const out = stmts.map((s) => s._execSync());
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };

  return { sqlite, db };
}

function readRel(rel: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
}

describe('Wave 3 Privacy & Legal Enforcement (PRIV-01, PRIV-02, PRIV-06, LEGAL-02, LEGAL-10)', () => {
  after(() => {
    for (const [k, v] of Object.entries(origEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  });

  it('PRIV-01/LEGAL-02/LEGAL-10: UI components enforce unchecked consent checkboxes & order summary', () => {
    const billing = readRel('src/components/BillingCheckoutModal.tsx');
    assert.match(billing, /data-testid="billing-order-summary"/);
    assert.match(billing, /data-testid="billing-terms-checkbox"/);
    assert.match(billing, /data-testid="billing-club-terms-checkbox"/);
    assert.match(billing, /Không tự động gia hạn/);
    assert.match(billing, /disabled=\{!acceptedTerms \|\| loading\}/);
    assert.match(billing, /disabled=\{!acceptedClubTerms \|\| redeemingClub\}/);
    assert.match(billing, /const \[acceptedTerms, setAcceptedTerms\] = useState\(false\);/);
    assert.match(billing, /const \[acceptedClubTerms, setAcceptedClubTerms\] = useState\(false\);/);

    const reg = readRel('src/components/auth/RegisterOtpForm.tsx');
    assert.match(reg, /POLICY_VERSION/);
    assert.match(reg, /data-testid="register-privacy-checkbox"/);
    assert.match(reg, /acceptedPrivacyPolicy:\s*true/);
    assert.match(reg, /privacyPolicyVersion:\s*POLICY_VERSION/);
    assert.match(reg, /đủ 16 tuổi/);
    assert.match(reg, /const \[acceptedPolicy, setAcceptedPolicy\] = useState\(false\);/);

    const loginForm = readRel('src/components/auth/LoginPasswordForm.tsx');
    assert.match(loginForm, /data-testid="google-oauth-legal-note"/);
    assert.match(loginForm, /\/dieu-khoan/);
    assert.match(loginForm, /\/chinh-sach-bao-mat/);

    const waitlist = readRel('src/components/marketing/EarlyBirdWaitlistCard.tsx');
    assert.match(waitlist, /data-testid="waitlist-privacy-checkbox"/);
    assert.match(waitlist, /disabled=\{submitting \|\| !acceptedPolicy\}/);
    assert.match(waitlist, /const \[acceptedPolicy, setAcceptedPolicy\] = useState\(false\);/);

    const profile = readRel('src/components/AccountProfileModal.tsx');
    assert.match(profile, /data-testid="profile-privacy-rights-section"/);
    assert.match(profile, /data-testid="profile-export-data-btn"/);
    assert.match(profile, /data-testid="profile-open-delete-account-btn"/);
    assert.match(profile, /data-testid="delete-account-dialog"/);
    assert.match(profile, /XOA TAI KHOAN/);
  });

  it('PRIV-01: POST /api/auth/register/verify rejects explicit acceptedPrivacyPolicy: false without consuming OTP', async () => {
    const email = 'consent_check@example.com';
    await commercialDb.commercialCreateOtp({ email, purpose: 'register', code: '246810' });

    const reqFalse = new NextRequest('http://localhost:3000/api/auth/register/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
        Host: 'localhost:3000',
      },
      body: JSON.stringify({
        email,
        code: '246810',
        displayName: 'Consent Tester',
        password: 'StrongPassword123!',
        acceptedPrivacyPolicy: false,
      }),
    });
    const resFalse = await registerVerifyRoute.POST(reqFalse);
    assert.equal(resFalse.status, 400);

    // Same OTP must still work when acceptedPrivacyPolicy: true
    const reqTrue = new NextRequest('http://localhost:3000/api/auth/register/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
        Host: 'localhost:3000',
      },
      body: JSON.stringify({
        email,
        code: '246810',
        displayName: 'Consent Tester',
        password: 'StrongPassword123!',
        acceptedPrivacyPolicy: true,
        privacyPolicyVersion: POLICY_VERSION,
      }),
    });
    const resTrue = await registerVerifyRoute.POST(reqTrue);
    assert.equal(resTrue.status, 201);
  });

  it('PRIV-06: GET /api/auth/export returns full safe personal JSON without secrets', async () => {
    const unauthRes = await exportRoute.GET(new NextRequest('http://localhost:3000/api/auth/export'));
    assert.equal(unauthRes.status, 401);

    const user = await authDb.dbCreateUser({
      username: 'export_learner',
      displayName: 'Export Learner',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
      email: 'export_learner@example.com',
      emailVerified: true,
      googleSub: 'google_sub_secret_123',
      planTier: 'pro',
    });
    await authDb.dbTouchUserDevice({
      userId: user.id,
      deviceId: 'dev_export_1',
      userAgent: 'Mozilla/5.0 Chrome/130.0',
    });
    await authDb.dbSaveUserProgress({
      userId: user.id,
      payload: { words: [{ word: 'abandon' }], examHistory: [], streak: { count: 4 } },
      expectedUpdatedAt: null,
    });
    const token = authDb.createSessionToken(user, 3600, 'dev_export_1');

    const res = await exportRoute.GET(
      new NextRequest('http://localhost:3000/api/auth/export', {
        headers: { cookie: `${authDb.SESSION_COOKIE_NAME}=${token}` },
      })
    );
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-disposition') || '', /attachment; filename="wordnest-personal-data-\d{4}-\d{2}-\d{2}\.json"/);
    assert.match(res.headers.get('cache-control') || '', /no-store/);

    const rawJson = await res.text();
    assert.ok(!rawJson.includes('passwordHash'));
    assert.ok(!rawJson.includes('totpSecret'));
    assert.ok(!rawJson.includes('google_sub_secret_123'));

    const parsed = JSON.parse(rawJson) as {
      policyVersion: string;
      account: { id: string; email: string; googleLinked: boolean };
      devices: Array<{ id: string }>;
      progress: { wordsCount: number; data: { words: Array<{ word: string }> } };
    };
    assert.equal(parsed.policyVersion, POLICY_VERSION);
    assert.equal(parsed.account.id, user.id);
    assert.equal(parsed.account.email, 'export_learner@example.com');
    assert.equal(parsed.account.googleLinked, true);
    assert.equal(parsed.devices.length, 1);
    assert.equal(parsed.progress.wordsCount, 1);
    assert.equal(parsed.progress.data.words[0].word, 'abandon');
  });

  it('PRIV-02 (local_file): POST /api/auth/account/delete enforces phrase, identity proof, sole-owner guard & anonymizes', async () => {
    // 1. Create sole active owner -> blocked 409
    const localUsers = await authDb.dbListUsers(true);
    const seedAdmin = localUsers.find((u) => u.role === 'admin' && !u.disabled)!;
    const adminPass = 'TempAdmin@2026!';
    const updatedAdmin = await authDb.dbUpdateUser({
      userId: seedAdmin.id,
      actor: seedAdmin.username,
      actorId: seedAdmin.id,
      newPassword: adminPass,
      adminScopes: ['owner'],
    });
    const adminTok = authDb.createSessionToken(updatedAdmin, 3600);
    const adminDelRes = await deleteRoute.POST(
      new NextRequest('http://localhost:3000/api/auth/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          Host: 'localhost:3000',
          cookie: `${authDb.SESSION_COOKIE_NAME}=${adminTok}`,
        },
        body: JSON.stringify({ confirmation: 'XOA TAI KHOAN', password: adminPass }),
      })
    );
    assert.equal(adminDelRes.status, 409);

    // 2. Password learner
    const learner = await authDb.dbCreateUser({
      username: 'self_del_local',
      displayName: 'Self Del Local',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
      email: 'self_del_local@example.com',
    });
    await authDb.dbTouchUserDevice({
      userId: learner.id,
      deviceId: 'dev_del_local',
      userAgent: 'Mozilla/5.0',
    });
    await authDb.dbSaveUserProgress({
      userId: learner.id,
      payload: { words: [{ word: 'verify' }] },
      expectedUpdatedAt: null,
    });
    const learnerTok = authDb.createSessionToken(learner, 3600, 'dev_del_local');

    // Wrong phrase -> 400
    const badPhraseRes = await deleteRoute.POST(
      new NextRequest('http://localhost:3000/api/auth/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          Host: 'localhost:3000',
          cookie: `${authDb.SESSION_COOKIE_NAME}=${learnerTok}`,
        },
        body: JSON.stringify({ confirmation: 'SAI', password: 'Password123!' }),
      })
    );
    assert.equal(badPhraseRes.status, 400);

    // Wrong password -> 400
    const badPassRes = await deleteRoute.POST(
      new NextRequest('http://localhost:3000/api/auth/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          Host: 'localhost:3000',
          cookie: `${authDb.SESSION_COOKIE_NAME}=${learnerTok}`,
        },
        body: JSON.stringify({ confirmation: 'XOA TAI KHOAN', password: 'WrongPassword' }),
      })
    );
    assert.equal(badPassRes.status, 400);

    // Valid delete -> 200, anonymized, progress & devices gone, cookies cleared
    const okRes = await deleteRoute.POST(
      new NextRequest('http://localhost:3000/api/auth/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          Host: 'localhost:3000',
          cookie: `${authDb.SESSION_COOKIE_NAME}=${learnerTok}`,
        },
        body: JSON.stringify({ confirmation: 'XOA TAI KHOAN', password: 'Password123!' }),
      })
    );
    assert.equal(okRes.status, 200);
    const setCookie = okRes.headers.get('set-cookie') || '';
    assert.match(setCookie, /Max-Age=0/i);

    const afterRec = await authDb.dbFindUserById(learner.id);
    assert.ok(afterRec);
    assert.equal(afterRec.disabled, true);
    assert.equal(afterRec.email, null);
    assert.equal(afterRec.displayName, 'Tài khoản đã xóa');
    assert.match(afterRec.username, /^deleted_[a-f0-9]{12}$/);
    assert.equal(await authDb.dbGetUserProgress(learner.id), null);
    assert.equal((await authDb.dbListUserDevices(learner.id)).length, 0);

    // 3. Google-linked learner confirms with XOA TAI KHOAN + email
    const gUser = await authDb.dbCreateUser({
      username: 'google_del_user',
      displayName: 'Google User',
      password: 'RandomLongPassword!999',
      role: 'learner',
      actor: 'google_oauth',
      email: 'google_del@example.com',
      emailVerified: true,
      googleSub: 'gsub_999',
    });
    const gTok = authDb.createSessionToken(gUser, 3600);
    const gRes = await deleteRoute.POST(
      new NextRequest('http://localhost:3000/api/auth/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3000',
          Host: 'localhost:3000',
          cookie: `${authDb.SESSION_COOKIE_NAME}=${gTok}`,
        },
        body: JSON.stringify({ confirmation: 'XOA TAI KHOAN', confirmEmail: 'google_del@example.com' }),
      })
    );
    assert.equal(gRes.status, 200);
    const gAfter = await authDb.dbFindUserById(gUser.id);
    assert.equal(gAfter?.googleSub, null);
    assert.equal(gAfter?.email, null);
    assert.equal(gAfter?.disabled, true);
  });

  it('PRIV-02 (D1 Worker): POST /public/account/delete & DELETE /api/users/:id purge all 6 PII tables while preserving orders', async () => {
    const { sqlite, db } = createSqliteD1();
    const env = {
      DB: db,
      WORKER_SECRET: 'wave3_worker_secret_1234567890',
      SESSION_SECRET: 'wave3_session_secret_1234567890',
    };
    const ctx = { waitUntil: (p: Promise<unknown>) => { void p; } };
    const now = new Date().toISOString();
    const ownerHash = await sharedAuthCore.hashPasswordPbkdf2('OwnerPass123!');
    const buyerHash = await sharedAuthCore.hashPasswordPbkdf2('BuyerPass123!');
    const cleanHash = await sharedAuthCore.hashPasswordPbkdf2('CleanPass123!');

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, email, email_verified, google_sub, plan_tier, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, 1, ?, ?, ?, ?)`
      )
      .run('usr_owner', 'owner_w3', 'Owner W3', 'admin', ownerHash, 'owner_w3@example.com', null, 'free', now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, email, email_verified, google_sub, plan_tier, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, 1, ?, ?, ?, ?)`
      )
      .run('usr_buyer', 'buyer_w3', 'Buyer Name', 'learner', buyerHash, 'buyer_w3@example.com', 'gsub_buyer', 'pro', now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, email, email_verified, google_sub, plan_tier, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, 1, ?, ?, ?, ?)`
      )
      .run('usr_clean', 'clean_w3', 'Clean Name', 'learner', cleanHash, 'clean_w3@example.com', null, 'free', now, now);

    // Seed protected order + all PII tables for usr_buyer
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_keep_w3', 'WN3001', 'usr_buyer', 'pro', 30, 99000, 0, 99000, 'paid', 'payos', ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
         VALUES ('usr_buyer', '{"words":[]}', 0, 0, 0, 0, 12, ?)`
      )
      .run(now);
    sqlite
      .prepare(
        `INSERT INTO user_devices (id, user_id, device_label, browser, os, last_active_at, created_at)
         VALUES ('dev_b1', 'usr_buyer', 'Chrome', 'Chrome', 'Linux', ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO email_otps (id, email, purpose, code_hash, expires_at, created_at)
         VALUES ('otp_b1', 'BUYER_W3@example.com', 'register', 'hash', ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO waitlist (id, email, full_name, created_at)
         VALUES ('wl_b1', 'buyer_w3@example.com', 'Buyer Name', ?)`
      )
      .run(now);
    sqlite
      .prepare(
        `INSERT INTO ai_usage_logs (id, user_id, username, endpoint, model, created_at)
         VALUES ('ai_b1', 'usr_buyer', 'buyer_w3', '/api/exam-tutor', 'flash', ?)`
      )
      .run(now);
    sqlite
      .prepare(
        `INSERT INTO question_feedback (id, user_id, username, exam_id, reason, note, created_at)
         VALUES ('fb_b1', 'usr_buyer', 'buyer_w3', 'toeic-1', 'typo_display', 'typo', ?)`
      )
      .run(now);
    sqlite
      .prepare(
        `INSERT INTO teacher_classes (id, owner_user_id, owner_name, name, club_name, join_code, created_at, updated_at)
         VALUES ('cls_1', 'usr_owner', 'Owner W3', 'Class 1', 'Club 1', 'ABC123', ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO teacher_class_members (id, class_id, student_code, display_name, email, username, user_id, status, seat_assigned_at)
         VALUES ('mem_b1', 'cls_1', 'S1', 'Buyer Name', 'BUYER_W3@example.com', 'buyer_w3', 'usr_buyer', 'active', ?)`
      )
      .run(now);

    // Seed clean user leftovers for DELETE /api/users/:id
    sqlite
      .prepare(
        `INSERT INTO ai_usage_logs (id, user_id, username, endpoint, model, created_at)
         VALUES ('ai_c1', 'usr_clean', 'clean_w3', '/api/exam-tutor', 'flash', ?)`
      )
      .run(now);
    sqlite
      .prepare(
        `INSERT INTO email_otps (id, email, purpose, code_hash, expires_at, created_at)
         VALUES ('otp_c1', 'CLEAN_W3@example.com', 'register', 'hash', ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO waitlist (id, email, full_name, created_at)
         VALUES ('wl_c1', 'clean_w3@example.com', 'Clean Name', ?)`
      )
      .run(now);
    sqlite
      .prepare(
        `INSERT INTO question_feedback (id, user_id, username, exam_id, reason, note, created_at)
         VALUES ('fb_c1', 'usr_clean', 'clean_w3', 'toeic-1', 'other', 'note', ?)`
      )
      .run(now);
    sqlite
      .prepare(
        `INSERT INTO teacher_class_members (id, class_id, student_code, display_name, email, username, user_id, status, seat_assigned_at)
         VALUES ('mem_c1', 'cls_1', 'S2', 'Clean Name', 'CLEAN_W3@example.com', 'clean_w3', NULL, 'revoked', ?)`
      )
      .run(now);

    // Login owner & buyer
    const loginBuyer = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'buyer_w3', password: 'BuyerPass123!' }),
      }),
      env as never,
      ctx as never
    );
    const { sessionToken: buyerTok } = (await loginBuyer.json()) as { sessionToken: string };

    // Self-delete buyer via /public/account/delete (succeeds even with paid order!)
    const selfDelRes = await workerDefault.fetch(
      new Request('https://worker.test/public/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${buyerTok}`,
        },
        body: JSON.stringify({ confirmation: 'XOA TAI KHOAN', confirmEmail: 'buyer_w3@example.com' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(selfDelRes.status, 200);

    // Old JWT is immediately rejected (403 disabled / 401 rotated pv)
    const meAfter = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/me', {
        headers: { Authorization: `Bearer ${buyerTok}` },
      }),
      env as never,
      ctx as never
    );
    assert.ok(meAfter.status === 401 || meAfter.status === 403);

    // Verify orders preserved, password_hash rotated, & all PII wiped/anonymized
    assert.ok(sqlite.prepare("SELECT id FROM orders WHERE id = 'ord_keep_w3'").get());
    const buyerRow = sqlite.prepare("SELECT username, display_name, email, google_sub, password_hash, disabled FROM users WHERE id = 'usr_buyer'").get() as Record<string, unknown>;
    assert.match(String(buyerRow.username), /^deleted_[a-f0-9]{12}$/);
    assert.equal(buyerRow.display_name, 'Tài khoản đã xóa');
    assert.equal(buyerRow.email, null);
    assert.equal(buyerRow.google_sub, null);
    assert.notEqual(buyerRow.password_hash, buyerHash);
    assert.equal(buyerRow.disabled, 1);
    assert.equal(sqlite.prepare("SELECT 1 FROM user_progress WHERE user_id = 'usr_buyer'").get(), undefined);
    assert.equal(sqlite.prepare("SELECT 1 FROM user_devices WHERE user_id = 'usr_buyer'").get(), undefined);
    assert.equal(sqlite.prepare("SELECT 1 FROM email_otps WHERE id = 'otp_b1'").get(), undefined);
    assert.equal(sqlite.prepare("SELECT 1 FROM waitlist WHERE id = 'wl_b1'").get(), undefined);
    assert.equal(sqlite.prepare("SELECT 1 FROM ai_usage_logs WHERE id = 'ai_b1'").get(), undefined);
    assert.equal((sqlite.prepare("SELECT username FROM question_feedback WHERE id = 'fb_b1'").get() as { username: string }).username, 'deleted');
    const memB1 = sqlite.prepare("SELECT display_name, email, username, status FROM teacher_class_members WHERE id = 'mem_b1'").get() as Record<string, unknown>;
    assert.equal(memB1.display_name, 'Tài khoản đã xóa');
    assert.equal(memB1.email, '');
    assert.equal(memB1.username, 'deleted');
    assert.equal(memB1.status, 'revoked');

    // Owner self-delete blocked 409
    const ownerAnonRes = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_owner/anonymize', {
        method: 'POST',
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET },
      }),
      env as never,
      ctx as never
    );
    assert.equal(ownerAnonRes.status, 409);

    // Admin DELETE /api/users/:id cleans all 6 PII tables for usr_clean
    const adminDelClean = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_clean', {
        method: 'DELETE',
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET },
      }),
      env as never,
      ctx as never
    );
    assert.equal(adminDelClean.status, 200);
    assert.equal(sqlite.prepare("SELECT 1 FROM users WHERE id = 'usr_clean'").get(), undefined);
    assert.equal(sqlite.prepare("SELECT 1 FROM ai_usage_logs WHERE id = 'ai_c1'").get(), undefined);
    assert.equal(sqlite.prepare("SELECT 1 FROM email_otps WHERE id = 'otp_c1'").get(), undefined);
    assert.equal(sqlite.prepare("SELECT 1 FROM waitlist WHERE id = 'wl_c1'").get(), undefined);
    assert.equal((sqlite.prepare("SELECT username FROM question_feedback WHERE id = 'fb_c1'").get() as { username: string }).username, 'deleted');
    const memC1 = sqlite.prepare("SELECT display_name, email, username FROM teacher_class_members WHERE id = 'mem_c1'").get() as Record<string, unknown>;
    assert.equal(memC1.display_name, 'Tài khoản đã xóa');
    assert.equal(memC1.email, '');
    assert.equal(memC1.username, 'deleted');
  });
});
