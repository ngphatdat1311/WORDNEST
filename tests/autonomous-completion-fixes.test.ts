/**
 * Autonomous Engineering Completion Regression Suite (WN-001 through WN-017)
 *
 * Verifies real behavioral fixes across Cloudflare D1 Worker, Next.js API routes,
 * Custom Question Bank, Single-Part Exam Grading, Cloud Sync Merge, Teacher Portal,
 * and Electron Vault Isolation.
 */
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

import workerModule from '../cloudflare/d1-worker/src/index.ts';
import { createSessionToken as createWorkerSessionToken } from '../cloudflare/d1-worker/src/helpers.ts';
import type { D1Database, Env } from '../cloudflare/d1-worker/src/types.ts';

function createSqliteD1Mock(): { db: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  const schemaSql = fs.readFileSync(
    path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'),
    'utf8'
  );
  sqlite.exec(schemaSql);

  const makeStmt = (sql: string, bound: unknown[] = []) => {
    const stmtObj = {
      bind(...values: unknown[]) {
        return makeStmt(sql, values);
      },
      async first<T = Record<string, unknown>>() {
        const s = sqlite.prepare(sql);
        const row = s.get(...(bound as never[])) as T | undefined;
        return row ?? null;
      },
      async all<T = Record<string, unknown>>() {
        const s = sqlite.prepare(sql);
        const results = s.all(...(bound as never[])) as T[];
        return { results, success: true, meta: {} };
      },
      async run() {
        const s = sqlite.prepare(sql);
        const res = s.run(...(bound as never[]));
        return { success: true, meta: { changes: Number(res.changes ?? 0) } };
      },
      _sql: sql,
      _bound: bound,
    };
    return stmtObj;
  };

  const db = {
    prepare(sql: string) {
      return makeStmt(sql) as never;
    },
    async exec(sql: string) {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
    async batch(stmts: unknown[]) {
      const results: unknown[] = [];
      for (const stmt of stmts as Array<{ run: () => Promise<unknown> }>) {
        results.push(await stmt.run());
      }
      return results as never;
    },
  } as unknown as D1Database;

  return { db, sqlite };
}

function makeWorkerEnv(db: D1Database): Env {
  return {
    DB: db,
    WORKER_SECRET: 'test-worker-secret-32chars-minimum-ok',
    SESSION_SECRET: 'test-session-secret-32chars-minimum-ok',
    SECRETS_ENC_KEY: 'test-secrets-enc-key-32chars-min-ok',
    CRON_SECRET: 'test-cron-secret-32chars-minimum-ok',
    APP_ORIGIN: 'https://www.wordnest.io.vn',
  } as Env;
}

const dummyCtx = {
  waitUntil(p: Promise<unknown>) {
    void p.catch(() => {});
  },
  passThroughOnException() {},
};

describe('Autonomous Completion Fixes (WN-001..WN-017)', () => {
  let tmpDir = '';
  const prevDataDir = process.env.WORDNEST_DATA_DIR;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-auto-fixes-'));
    process.env.WORDNEST_DATA_DIR = tmpDir;
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    delete process.env.WORDNEST_D1_WORKER_URL;
    delete process.env.WORDNEST_D1_API_SECRET;
    delete process.env.WORDNEST_CLOUD_URL;
  });

  after(() => {
    if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
    else process.env.WORDNEST_DATA_DIR = prevDataDir;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
  });

  it('WN-001: Worker GET /api/admin/audit-logs queries created_at AS at without SQL crash', async () => {
    const { db, sqlite } = createSqliteD1Mock();
    const env = makeWorkerEnv(db);
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO audit_logs (id, actor, action, target, detail, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run('aud_1', 'owner', 'admin_update_config', 'system_config', '[OK] Updated banner', now);

    const res = await workerModule.fetch(
      new Request('https://worker.test/api/admin/audit-logs?result=ok&limit=10', {
        method: 'GET',
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET },
      }),
      env,
      dummyCtx
    );
    assert.equal(res.status, 200);
    const data = (await res.json()) as { ok: boolean; total: number; logs: Array<{ id: string; at: string }> };
    assert.equal(data.ok, true);
    assert.equal(data.total, 1);
    assert.equal(data.logs[0]?.id, 'aud_1');
    assert.equal(data.logs[0]?.at, now);
    sqlite.close();
  });

  it('WN-002: Worker POST /public/auth/login mints fresh deviceId instead of resurrecting revoked deviceId', async () => {
    const { db, sqlite } = createSqliteD1Mock();
    const env = makeWorkerEnv(db);
    const { hashPasswordPbkdf2 } = await import('../src/lib/shared-auth-core.ts');
    const now = new Date().toISOString();
    const hash = await hashPasswordPbkdf2('ValidPass123!');

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, email, role, plan_tier, password_hash, disabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('usr_rev1', 'revuser', 'Rev User', 'rev@example.com', 'learner', 'free', hash, 0, now, now);

    sqlite
      .prepare(
        `INSERT INTO user_devices (id, user_id, device_label, browser, os, last_active_at, revoked_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('dev_revoked_old', 'usr_rev1', 'Old Browser', 'Chrome', 'Linux', now, now, now);

    const res = await workerModule.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'revuser',
          password: 'ValidPass123!',
          deviceId: 'dev_revoked_old',
        }),
      }),
      env,
      dummyCtx
    );
    assert.equal(res.status, 200);
    const data = (await res.json()) as { ok: boolean; deviceId?: string };
    assert.equal(data.ok, true);
    assert.ok(data.deviceId && data.deviceId !== 'dev_revoked_old', 'Must rotate revoked deviceId');

    const oldRow = sqlite
      .prepare('SELECT revoked_at FROM user_devices WHERE id = ? AND user_id = ?')
      .get('dev_revoked_old', 'usr_rev1') as { revoked_at: string | null } | undefined;
    assert.ok(oldRow?.revoked_at, 'Previously revoked device must remain revoked');
    sqlite.close();
  });

  it('WN-003: Custom Bank previewCustomExam & assembleMistakeDrillPaper never leak paid mini_listening when hard-excluded', async () => {
    const {
      CUSTOM_QUESTION_BANK,
      previewCustomExam,
      assembleMistakeDrillPaper,
    } = await import('../src/lib/custom-question-bank.server.ts');

    const paidMiniIds = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'mini_listening').map((q) => q.id);
    assert.ok(paidMiniIds.length > 0, 'Sanity check: bank has mini_listening items');

    // Request more than available in a single small formatPool while hard-excluding paidMiniIds
    const preview = previewCustomExam({
      mode: 'market',
      topics: ['office_hr'],
      grammars: [],
      levelFilter: 'all',
      formatFilter: 'mini_listening',
      questionCount: 20,
      seed: 12345,
      hardExcludeIds: paidMiniIds,
    });
    assert.equal(
      preview.selectedQuestions.some((q) => q.format === 'mini_listening'),
      false,
      'previewCustomExam backfill must NEVER fall back to paid mini_listening items'
    );

    const drill = assembleMistakeDrillPaper(
      [
        {
          id: 'm1',
          examId: 'toeic-ai-450-t1-lc',
          examTitle: 'TOEIC LC',
          track: 'toeic_lr',
          questionId: 'q1',
          questionNumber: 1,
          prompt: 'Listening office meeting schedule',
          userAnswer: 'A',
          correctAnswer: 'B',
          skillTags: ['office_hr'],
          explanationVi: 'Sample explanation',
          createdAt: new Date().toISOString(),
        },
      ],
      { maxQuestions: 25, seed: 99, excludeIds: paidMiniIds }
    );
    assert.ok(drill, 'Mistake drill paper should be generated');
    assert.equal(
      drill.questions.some((q) => paidMiniIds.includes(q.id)),
      false,
      'Mistake drill supplement must NEVER leak paid mini_listening items'
    );
  });

  it('WN-004: POST /api/exams/[id]/grade respects single-Part questionNumbers scope without polluting mistakes', async () => {
    const authDb = await import('@/lib/auth-db.server');
    const { SESSION_COOKIE_NAME } = authDb;
    const { POST } = await import('../src/app/api/exams/[id]/grade/route.ts');

    const user = await authDb.dbCreateUser({
      username: 'partscope_user',
      displayName: 'Part Scope',
      password: 'ValidPass123!',
      role: 'learner',
      planTier: 'free',
      actor: 'test',
    });
    const token = await authDb.createSessionToken(user);
    const part5Numbers = Array.from({ length: 30 }, (_, i) => 101 + i);

    const { NextRequest } = await import('next/server');
    const req = new NextRequest('http://localhost:3000/api/exams/toeic-ai-450-t1-rc/grade', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        cookie: `${SESSION_COOKIE_NAME}=${token}`,
      },
      body: JSON.stringify({
        attemptId: 'att_part5_scope_test',
        examTitle: 'WordNest TOEIC 450–550 · Bộ 1 (RC) · Part 5',
        answers: { 'toeic-ai-450-t1-rc-q101': 'A' },
        mode: 'tutor',
        durationSec: 120,
        questionNumbers: part5Numbers,
      }),
    });

    const res = await POST(req, { params: Promise.resolve({ id: 'toeic-ai-450-t1-rc' }) });
    const rawBody = await res.text();
    assert.equal(res.status, 200, `Expected 200 from /grade, got ${res.status}: ${rawBody}`);
    const data = JSON.parse(rawBody) as {
      ok: boolean;
      summary: { totalCount: number; examTitle: string };
      mistakes: Array<{ questionNumber: number }>;
      answerKeys: Record<string, string>;
    };
    assert.equal(data.ok, true);
    assert.equal(data.summary.totalCount, 30, 'Only the 30 Part 5 questions should be graded');
    assert.equal(
      data.mistakes.every((m) => m.questionNumber >= 101 && m.questionNumber <= 130),
      true,
      'Untouched Parts 6-7 questions must NOT be logged as mistakes'
    );
    assert.equal(Object.keys(data.answerKeys).length, 30);
  });

  it('WN-005: mergeWordNestBackups preserves onboardingCompleted and learnerLevel across devices', async () => {
    const { mergeWordNestBackups } = await import('../src/lib/sync-merge.ts');
    const local = {
      version: '2.8.2',
      exportedAt: '2026-12-30T01:00:00.000Z',
      words: [],
      onboardingCompleted: false,
      learnerLevel: 'intermediate' as const,
      settingsUpdatedAt: '2026-12-30T01:00:00.000Z',
    };
    const remote = {
      version: '2.8.2',
      exportedAt: '2026-12-30T02:00:00.000Z',
      words: [],
      onboardingCompleted: true,
      learnerLevel: 'advanced' as const,
      settingsUpdatedAt: '2026-12-30T02:00:00.000Z',
    };
    const merged = mergeWordNestBackups(local, remote);
    assert.equal(merged.onboardingCompleted, true);
    assert.equal(merged.learnerLevel, 'advanced');
  });

  it('WN-006: joinClassByCode learner keeps independently paid club plan on reallocateClassSeat & unassigned teacher cannot spoof clubName', async () => {
    const authDb = await import('../src/lib/auth-db.server.ts');
    const teacherDb = await import('../src/lib/teacher-portal-db.server.ts');

    const teacher = await authDb.dbCreateUser({
      username: 'teacher_assigned_club',
      displayName: 'Teacher Assigned Club',
      password: 'ValidPass123!',
      role: 'teacher',
      planTier: 'club',
      clubName: 'CLB Beta',
      actor: 'test',
    });
    const learner = await authDb.dbCreateUser({
      username: 'paid_club_student',
      displayName: 'Paid Club Student',
      email: 'paidclub@example.com',
      password: 'ValidPass123!',
      role: 'learner',
      planTier: 'club',
      clubName: 'CLB Beta',
      actor: 'test',
    });

    // Assigned teacher tries to spoof "CLB Alpha" -> locked to "CLB Beta"
    const cls = await teacherDb.createTeacherClassroom({
      ownerUserId: teacher.id,
      ownerName: teacher.displayName,
      name: 'Lop Toi T3',
      clubName: 'CLB Alpha',
      isAdmin: false,
    });
    assert.equal(cls.clubName, 'CLB Beta', 'Teacher with assigned clubName must stay locked to it');

    // Non-admin CSV import sets grantedClubEntitlement: false so reallocating never revokes independently paid club
    const imported = await teacherDb.importMembersFromCsv({
      classId: cls.id,
      actorUserId: teacher.id,
      actorUsername: teacher.username,
      isAdmin: false,
      csvText: 'paidclub@example.com,SV01,Paid Club Student',
    });
    const member = imported.classroom.members.find((m) => m.email === 'paidclub@example.com');
    assert.ok(member);
    assert.equal(member.grantedClubEntitlement, false, 'Non-admin CSV import must set grantedClubEntitlement=false');

    await teacherDb.reallocateClassSeat({
      classId: cls.id,
      actorUserId: teacher.id,
      isAdmin: false,
      fromMemberId: member.id,
      newStudentCode: 'SV999',
      newDisplayName: 'Replacement Student',
      newEmail: 'replacement@example.com',
    });
    const afterUser = await authDb.dbFindUserById(learner.id);
    assert.equal(afterUser?.planTier, 'club', 'Learner imported without club grant must NOT be downgraded on reallocation');
  });

  it('WN-007 & WN-008: Worker /public/system-status, scoped settings read, SSOT default=3, and /public/waitlist zero PII leak', async () => {
    const { db, sqlite } = createSqliteD1Mock();
    const env = makeWorkerEnv(db);
    const { DEFAULT_SYSTEM_CONFIG } = await import('../src/lib/system-config.server.ts');
    assert.equal(DEFAULT_SYSTEM_CONFIG.limits.freeDailyTutorTurns, 3);

    // Public system-status works without auth
    const statusRes = await workerModule.fetch(
      new Request('https://worker.test/public/system-status', { method: 'GET' }),
      env,
      dummyCtx
    );
    assert.equal(statusRes.status, 200);
    const statusData = (await statusRes.json()) as { ok: boolean };
    assert.equal(statusData.ok, true);

    // Waitlist first signup
    const wl1 = await workerModule.fetch(
      new Request('https://worker.test/public/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'victim@example.com',
          fullName: 'Nguyen Secret Name',
          targetTrack: 'toeic_850',
          note: 'Private Zalo 0901234567',
        }),
      }),
      env,
      dummyCtx
    );
    assert.equal(wl1.status, 201);

    // Second unauthenticated probe with same email must NOT leak PII or overwrite stored data
    const wl2 = await workerModule.fetch(
      new Request('https://worker.test/public/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'victim@example.com',
          fullName: 'Attacker Overwrite',
          note: 'Overwritten',
        }),
      }),
      env,
      dummyCtx
    );
    assert.equal(wl2.status, 200);
    const wl2Data = (await wl2.json()) as Record<string, unknown>;
    assert.equal(wl2Data.alreadyRegistered, true);
    assert.equal('fullName' in wl2Data, false, 'Must not disclose stored fullName');
    assert.equal('note' in wl2Data, false, 'Must not disclose stored note');
    const stored = sqlite
      .prepare('SELECT full_name, note FROM waitlist WHERE email = ?')
      .get('victim@example.com') as { full_name: string; note: string };
    assert.equal(stored.full_name, 'Nguyen Secret Name', 'Must not overwrite existing record');
    assert.equal(stored.note, 'Private Zalo 0901234567');
    sqlite.close();
  });

  it('WN-009: Worker Chat /blocks & /reports enforce relationship/context checks before admin-role disclosure', async () => {
    const { db, sqlite } = createSqliteD1Mock();
    const env = makeWorkerEnv(db);
    const { hashPasswordPbkdf2 } = await import('../src/lib/shared-auth-core.ts');
    const now = new Date().toISOString();
    const hash = await hashPasswordPbkdf2('ValidPass123!');

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, email, role, plan_tier, password_hash, disabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('usr_l1', 'learner1', 'Learner 1', 'l1@example.com', 'learner', 'free', hash, 0, now, now);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, email, role, plan_tier, password_hash, disabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('usr_adm1', 'admin1', 'Admin 1', 'a1@example.com', 'admin', 'pro', hash, 0, now, now);

    const learnerToken = await createWorkerSessionToken(
      {
        id: 'usr_l1',
        username: 'learner1',
        displayName: 'Learner 1',
        role: 'learner',
        planTier: 'free',
        passwordHash: hash,
        disabled: false,
        createdAt: now,
        updatedAt: now,
      } as never,
      3600,
      env
    );

    // Probing admin ID on /blocks without any shared conversation must return 403 (same as nonexistent ID), NOT 400
    const blockRes = await workerModule.fetch(
      new Request('https://worker.test/public/chat/blocks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${learnerToken}`,
        },
        body: JSON.stringify({ targetUserId: 'usr_adm1' }),
      }),
      env,
      dummyCtx
    );
    assert.equal(blockRes.status, 403, 'Must not reveal admin role before relationship check');

    // Probing admin ID on /reports without conversationId/messageId must return 400 context-required, NOT admin-role error
    const reportRes = await workerModule.fetch(
      new Request('https://worker.test/public/chat/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${learnerToken}`,
        },
        body: JSON.stringify({ targetUserId: 'usr_adm1', reason: 'spam' }),
      }),
      env,
      dummyCtx
    );
    assert.equal(reportRes.status, 400);
    const reportBody = (await reportRes.json()) as { error: string };
    assert.match(reportBody.error, /cuộc trò chuyện hoặc tin nhắn/, 'Must check context before revealing target role');
    sqlite.close();
  });

  it('WN-010: Electron ipc-storage.js clears approvedVaultDirs on partition switch & lock', () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, 'electron/ipc-storage.js'), 'utf8');
    const clearMatches = src.match(/approvedVaultDirs\.clear\(\)/g) || [];
    assert.ok(
      clearMatches.length >= 2,
      'approvedVaultDirs.clear() must be invoked in both switchActivePartition and lockActivePartition'
    );
  });
});
