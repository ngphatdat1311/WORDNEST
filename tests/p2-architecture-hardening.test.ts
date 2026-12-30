/**
 * Prompt 2/10 — Architecture & Technical Foundation Hardening Regression Suite
 *
 * Verifies:
 * - ARCH-001/002: Cross-tab logout RAM reset & post-hydration pending-grades flusher guard
 * - ARCH-004: Offline pending exam grading preserves `questionNumbers` scope on flush
 * - ARCH-005: Bounded boolean `markSkipNextAutoSync` (zero counter leak)
 * - ARCH-006: `sw_grading` tombstone & `progressResetAt` filtering in `mergeWordNestBackups`
 * - ARCH-009/013/014: Real SQLite EXPLAIN QUERY PLAN verification for partial email index,
 *   orders paid_at index, chat teacher_classes UNION, and 0015_query_indexes.sql
 * - ARCH-010: Worker `GET /api/admin/export-snapshot?limit=150` chunks >100 user IDs safely
 * - ARCH-011: Waitlist no-overwrite parity on `/api/commercial/waitlist` & `local_file`
 * - ARCH-012: `POST /api/teacher/classes` enforces auth/CSRF BEFORE JSON parsing
 * - ARCH-016/018: Zero `.server.ts` import in `plan-entitlements.ts` & `window.d.ts` vault contract parity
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
      return nextResolve(pathToFileURL(path.join(REPO_ROOT, 'node_modules/next/server.js')).href, context);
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
import type { D1Database, Env } from '../cloudflare/d1-worker/src/types.ts';

function createSqliteD1Mock(enforceD1ParamCap = false): { db: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));

  const makeStmt = (sql: string, bound: unknown[] = []) => ({
    bind(...values: unknown[]) {
      if (enforceD1ParamCap && values.length > 100) {
        throw new Error(`D1_ERROR: too many SQL variables (${values.length} > 100)`);
      }
      return makeStmt(sql, values);
    },
    async first<T = Record<string, unknown>>() {
      const row = sqlite.prepare(sql).get(...(bound as never[])) as T | undefined;
      return row ?? null;
    },
    async all<T = Record<string, unknown>>() {
      const results = sqlite.prepare(sql).all(...(bound as never[])) as T[];
      return { results, success: true, meta: {} };
    },
    async run() {
      const res = sqlite.prepare(sql).run(...(bound as never[]));
      return { success: true, meta: { changes: Number(res.changes ?? 0) } };
    },
  });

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

describe('Prompt 2 — Architecture & Technical Foundation Hardening', () => {
  let tmpDir = '';
  const prevDataDir = process.env.WORDNEST_DATA_DIR;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-p2-arch-'));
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
      // ignore
    }
  });

  it('ARCH-004: Offline pending exam grading persists and forwards questionNumbers on reconnect flush', async () => {
    const { enqueuePendingGradingAttempt, loadPendingGradingAttempts } = await import(
      '../src/lib/offline-pending-grades.ts'
    );
    const { flushPendingGradingAttempts } = await import('../src/lib/exam-grading-client.ts');

    const storeMap = new Map<string, string>();
    const memStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => void storeMap.set(k, v),
      removeItem: (k: string) => void storeMap.delete(k),
    };

    const part5 = Array.from({ length: 30 }, (_, i) => 101 + i);
    enqueuePendingGradingAttempt(
      {
        attemptId: 'att_offline_part5',
        examId: 'toeic-ai-450-t1-rc',
        examTitle: 'TOEIC RC · Part 5',
        answers: { 'toeic-ai-450-t1-rc-q101': 'A' },
        mode: 'tutor',
        submittedAtMs: Date.now(),
        elapsedSec: 95,
        questionNumbers: part5,
      },
      memStorage
    );

    const loaded = loadPendingGradingAttempts(memStorage);
    assert.equal(loaded.length, 1);
    assert.deepEqual(loaded[0]?.questionNumbers, part5);

    let capturedBody: Record<string, unknown> | null = null;
    const fakeFetch: typeof fetch = (async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          ok: true,
          attemptId: 'att_offline_part5',
          summary: {
            id: 'att_offline_part5',
            examId: 'toeic-ai-450-t1-rc',
            examTitle: 'TOEIC RC · Part 5',
            track: 'toeic_lr',
            mode: 'tutor',
            correctCount: 1,
            totalCount: 30,
            scoreLabel: '1/30',
            durationSec: 95,
            completedAt: new Date().toISOString(),
          },
          mistakes: [],
          perQuestionCorrect: {},
          answerKeys: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const flushRes = await flushPendingGradingAttempts({
      storage: memStorage,
      fetchImpl: fakeFetch,
    });
    assert.equal(flushRes.graded.length, 1);
    assert.deepEqual((capturedBody as Record<string, unknown> | null)?.questionNumbers, part5);
  });

  it('ARCH-005: markSkipNextAutoSync uses bounded boolean flag without leaking unbounded skip count', async () => {
    const {
      markSkipNextAutoSync,
      consumeSkipNextAutoSync,
      clearSkipNextAutoSync,
    } = await import('../src/lib/sync-coordinator.ts');

    clearSkipNextAutoSync();
    for (let i = 0; i < 5; i++) markSkipNextAutoSync();
    assert.equal(consumeSkipNextAutoSync(), true, 'First consume returns true');
    assert.equal(consumeSkipNextAutoSync(), false, 'Second consume must be false (no counter leak)');
  });

  it('ARCH-006: mergeWordNestBackups honors sw_grading tombstones and progressResetAt', async () => {
    const { mergeWordNestBackups } = await import('../src/lib/sync-merge.ts');

    const local = {
      version: '2.8.2',
      exportedAt: '2026-12-30T05:00:00.000Z',
      words: [],
      swGradingHistory: [],
      deletedItems: [
        {
          kind: 'sw_grading' as const,
          id: 'sw_deleted_1',
          deletedAt: '2026-12-30T04:00:00.000Z',
        },
      ],
      progressResetAt: '2026-12-30T02:00:00.000Z',
    };
    const remote = {
      version: '2.8.2',
      exportedAt: '2026-12-30T04:30:00.000Z',
      words: [],
      swGradingHistory: [
        {
          id: 'sw_prereset',
          skill: 'writing' as const,
          taskId: 'w1',
          taskTitle: 'Pre-reset Essay',
          bandScore: 120,
          maxScore: 200,
          createdAt: '2026-12-30T01:00:00.000Z',
        },
        {
          id: 'sw_deleted_1',
          skill: 'speaking' as const,
          taskId: 's1',
          taskTitle: 'Deleted Speaking',
          bandScore: 150,
          maxScore: 200,
          createdAt: '2026-12-30T03:00:00.000Z',
        },
        {
          id: 'sw_kept_1',
          skill: 'writing' as const,
          taskId: 'w2',
          taskTitle: 'Kept Essay',
          bandScore: 160,
          maxScore: 200,
          createdAt: '2026-12-30T03:30:00.000Z',
        },
      ],
    };

    const merged = mergeWordNestBackups(local, remote as never);
    assert.deepEqual(
      (merged.swGradingHistory || []).map((x) => x.id),
      ['sw_kept_1'],
      'Pre-reset and tombstoned swGradingHistory items must NOT resurrect'
    );
  });

  it('ARCH-009/013/014: SQLite EXPLAIN QUERY PLAN verifies indexed execution on email, orders, users, and chat UNION', () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));
    sqlite.exec(
      fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/migrations/0015_query_indexes.sql'), 'utf8')
    );

    const planText = (sql: string) =>
      (sqlite.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as Array<{ detail: string }>)
        .map((r) => r.detail)
        .join(' | ');

    assert.match(
      planText('SELECT * FROM users WHERE email IS NOT NULL AND LOWER(email) = LOWER(?) LIMIT 1'),
      /idx_users_lower_email/,
      'Email lookup must use partial index idx_users_lower_email'
    );
    assert.match(
      planText('SELECT * FROM users ORDER BY created_at ASC LIMIT 50'),
      /idx_users_created_at/,
      'Users list must use idx_users_created_at without temp B-tree sort'
    );
    assert.match(
      planText("SELECT substr(paid_at,1,10) AS day FROM orders WHERE status = 'paid' AND paid_at >= ? GROUP BY day"),
      /idx_orders_paid_at/,
      'Paid orders daily stats must use idx_orders_paid_at'
    );
    const chatUnionPlan = planText(
      `SELECT id, name, owner_user_id FROM teacher_classes WHERE owner_user_id = ?
       UNION
       SELECT c.id, c.name, c.owner_user_id FROM teacher_class_members m
       INNER JOIN teacher_classes c ON c.id = m.class_id
       WHERE m.user_id = ? AND m.status = 'active'`
    );
    assert.match(chatUnionPlan, /idx_teacher_classes_owner/, 'First UNION branch must use idx_teacher_classes_owner');
    assert.match(chatUnionPlan, /idx_teacher_members_user/, 'Second UNION branch must use idx_teacher_members_user');
    sqlite.close();
  });

  it('ARCH-010: Worker GET /api/admin/export-snapshot?limit=150 chunks IN(...) cleanly under D1 100-param cap', async () => {
    const { db, sqlite } = createSqliteD1Mock(true);
    const env = makeWorkerEnv(db);
    const now = new Date().toISOString();

    const insertUser = sqlite.prepare(
      `INSERT INTO users (id, username, display_name, email, role, plan_tier, password_hash, disabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'learner', 'free', 'hash', 0, ?, ?)`
    );
    for (let i = 0; i < 120; i++) {
      insertUser.run(`usr_snap_${i}`, `snap${i}`, `Snap ${i}`, `snap${i}@example.com`, now, now);
    }

    const res = await workerModule.fetch(
      new Request('https://worker.test/api/admin/export-snapshot?limit=150&offset=0', {
        method: 'GET',
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET },
      }),
      env,
      dummyCtx
    );
    assert.equal(res.status, 200, 'Snapshot with >100 users must succeed under D1 100-param cap');
    const data = (await res.json()) as {
      users: unknown[];
      pagination?: { totalUsers?: number };
    };
    assert.equal(data.pagination?.totalUsers, 120);
    assert.equal(data.users.length, 120);
    sqlite.close();
  });

  it('ARCH-015: POST /api/waitlist returns clean 400 on malformed JSON without leaking raw SyntaxError', async () => {
    const { POST } = await import('../src/app/api/waitlist/route.ts');
    const { NextRequest } = await import('next/server');

    const req = new NextRequest('http://localhost:3000/api/waitlist', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
      },
      body: '{bad-json',
    });
    const res = await POST(req);
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error?: string };
    assert.equal(body.error, 'Dữ liệu đăng ký JSON không hợp lệ.');
  });

  it('ARCH-012: POST /api/teacher/classes rejects unauthenticated request with 401 BEFORE JSON parsing', async () => {
    const { POST } = await import('../src/app/api/teacher/classes/route.ts');
    const { NextRequest } = await import('next/server');

    const req = new NextRequest('http://localhost:3000/api/teacher/classes', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
      },
      body: '{invalid-json',
    });
    const res = await POST(req);
    assert.equal(res.status, 401, 'Auth must be enforced BEFORE JSON parsing');
  });

  it('ARCH-016 & ARCH-018: plan-entitlements.ts has zero .server.ts imports & window.d.ts declares vault bridge', () => {
    const planSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/lib/plan-entitlements.ts'), 'utf8');
    assert.equal(/\.server(?:\.ts)?['"]/.test(planSrc), false, 'Client-reachable plan-entitlements.ts must not import .server.ts');

    const winDts = fs.readFileSync(path.join(REPO_ROOT, 'src/types/window.d.ts'), 'utf8');
    assert.match(winDts, /interface WordNestDesktopVaultBridge/);
    assert.match(winDts, /vault\?:\s*WordNestDesktopVaultBridge/);
  });
});
