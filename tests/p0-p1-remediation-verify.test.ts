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

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-p0-p1-remed-'));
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
const authStorage = await import('../src/lib/auth/auth-storage.server.ts');
const commercialDb = await import('../src/lib/commercial-db.server.ts');
const teacherDb = await import('../src/lib/teacher-portal-db.server.ts');
const sharedAuthCore = await import('../src/lib/shared-auth-core.ts');
const { mergeWordNestBackups } = await import('../src/lib/sync-merge.ts');
const { useWordNestStore } = await import('../src/store/useWordNestStore.ts');

const adminUsersRoute = await import('../src/app/api/admin/users/route.ts');
const adminUserIdRoute = await import('../src/app/api/admin/users/[id]/route.ts');

const workerMod = await import('../cloudflare/d1-worker/src/index.ts');
const workerDefault = workerMod.default;
const workerSchema = await import('../cloudflare/d1-worker/src/schema.ts');

function createQueryCountingD1Adapter(sqlite: DatabaseSync) {
  let queryCount = 0;
  const makePrepared = (sql: string, params: unknown[] = []) => ({
    bind(...args: unknown[]) {
      return makePrepared(sql, args);
    },
    async first<T = Record<string, unknown>>() {
      queryCount += 1;
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(params as never[]));
      return (row as T) ?? null;
    },
    async all<T = Record<string, unknown>>() {
      queryCount += 1;
      const stmt = sqlite.prepare(sql);
      const rows = stmt.all(...(params as never[]));
      return { results: rows as T[], success: true };
    },
    async run() {
      queryCount += 1;
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(params as never[]));
      return {
        success: true,
        meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
      };
    },
    _execSync() {
      queryCount += 1;
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(params as never[]));
      return {
        success: true,
        meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
      };
    },
  });

  return {
    getQueryCount: () => queryCount,
    resetQueryCount: () => {
      queryCount = 0;
    },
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
        try {
          sqlite.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw err;
      }
    },
  };
}

function makeReq(
  pathname: string,
  opts?: { method?: string; cookie?: string; body?: unknown; headers?: Record<string, string> }
): NextRequestInstance {
  const method = opts?.method || 'GET';
  const headers = new Headers(opts?.headers || {});
  headers.set('host', 'localhost:3000');
  if (method !== 'GET' && method !== 'HEAD') {
    headers.set('origin', 'http://localhost:3000');
  }
  if (opts?.cookie) {
    headers.set('cookie', opts.cookie);
  }
  let bodyStr: string | undefined;
  if (opts?.body !== undefined) {
    headers.set('content-type', 'application/json');
    bodyStr = JSON.stringify(opts.body);
  }
  return new NextRequest(`http://localhost:3000${pathname}`, {
    method,
    headers,
    body: bodyStr,
  });
}

function makeSessionCookie(user: Parameters<typeof authDb.createSessionToken>[0]): string {
  const tok = authDb.createSessionToken(user, 3600);
  return `${authDb.SESSION_COOKIE_NAME}=${tok}`;
}

async function createWorkerEnv() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  const schemaSql = fs.readFileSync(
    path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'),
    'utf8'
  );
  sqlite.exec(schemaSql);
  const db = createQueryCountingD1Adapter(sqlite);
  const env = {
    DB: db as never,
    WORKER_SECRET: 'test-worker-secret-0123456789abcdef',
    SESSION_SECRET: 'test-session-secret-0123456789abcdef',
  };
  const ctx = {
    waitUntil(p: Promise<unknown>) {
      void p.catch(() => {});
    },
  };
  return { sqlite, db, env, ctx };
}

describe('P0 & P1 Backend Remediation Verification', () => {
  before(async () => {
    await authStorage.ensureLocalSessionSecretLoaded();
  });

  after(() => {
    for (const [k, v] of Object.entries(origEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  });

  it('1. [P0 Progress Reset] Local reset, cloud merge, reload, multi-device sync, post-reset newer edits & replace backup', () => {
    const T0 = '2026-12-28T08:00:00.000Z';
    const T1 = '2026-12-28T10:00:00.000Z';
    const T2 = '2026-12-28T11:00:00.000Z';
    const T3 = '2026-12-28T12:00:00.000Z';

    const richPreResetBackup = {
      version: '2.8.2',
      exportedAt: T0,
      words: [
        {
          id: 'w1',
          word: 'allocate',
          meaning: 'phân bổ',
          mastery: 4,
          seen: 10,
          known: 9,
          srsReps: 5,
          srsLastReview: T0,
          addedAt: T0,
          updatedAt: T0,
        },
        {
          id: 'w2',
          word: 'benchmark',
          meaning: 'chuẩn mực',
          mastery: 3,
          seen: 6,
          known: 5,
          srsReps: 3,
          srsLastReview: T0,
          addedAt: T0,
          updatedAt: T0,
        },
      ],
      streak: { count: 14, lastDate: '2026-12-28', history: { '2026-12-28': 20 }, freezes: 2, frozenDates: [] },
      quizStats: { totalGames: 9, totalQuestions: 90, totalCorrect: 81, bestScore: 100 },
      airCombatStats: { gamesPlayed: 4, bestScore: 500, bestWave: 5, bestWpm: 60, totalDestroyed: 80 },
      dictationProgress: {
        lesson_1: {
          lessonId: 'lesson_1',
          completedSegmentIds: ['s1', 's2'],
          lastSegmentIndex: 2,
          lastPracticedAt: T0,
          accuracySum: 190,
          attempts: 2,
        },
      },
      examHistory: [
        {
          id: 'att_old',
          examId: 'toeic-ai-450-t1-rc',
          examTitle: 'Bộ 1 RC',
          track: 'toeic_lr' as const,
          mode: 'mock' as const,
          correctCount: 80,
          totalCount: 100,
          scoreLabel: '400/495',
          numericScore: 400,
          skillBreakdown: {},
          durationSec: 1200,
          completedAt: T0,
        },
      ],
      examMistakes: [
        {
          id: 'm_old',
          examId: 'toeic-ai-450-t1-rc',
          examTitle: 'Bộ 1 RC',
          track: 'toeic_lr' as const,
          questionId: 'q101',
          questionNumber: 101,
          prompt: 'Old Q',
          userAnswer: 'A',
          correctAnswer: 'B',
          skillTags: ['tenses'],
          explanationVi: 'Old exp',
          createdAt: T0,
        },
      ],
      roadmapProgress: {
        currentWeekByTrack: { toeic_550: 4 },
        completedWeeksByTrack: { toeic_550: [1, 2, 3] },
        dailyCompletedByDate: { '2026-12-28': ['vocab'] as Array<'vocab'> },
      },
    };

    // Seed Zustand store with rich pre-reset data, then call resetLearningProgress()
    useWordNestStore.getState().importBackup(richPreResetBackup, 'replace');
    assert.equal(useWordNestStore.getState().examHistory.length, 1);
    assert.equal(useWordNestStore.getState().streak.count, 14);

    useWordNestStore.getState().resetLearningProgress();
    const afterReset = useWordNestStore.getState();
    assert.ok(afterReset.progressResetAt, 'resetLearningProgress must record progressResetAt');
    assert.equal(afterReset.streak.count, 0);
    assert.equal(afterReset.quizStats.totalGames, 0);
    assert.equal(afterReset.airCombatStats.gamesPlayed, 0);
    assert.equal(Object.keys(afterReset.dictationProgress).length, 0);
    assert.equal(afterReset.examHistory.length, 0);
    assert.equal(afterReset.examMistakes.length, 0);
    assert.deepEqual(afterReset.roadmapProgress.completedWeeksByTrack, {});
    assert.equal(afterReset.words[0].mastery, 0);

    // (a) Simulate Cloud Sync merge right after reset against stale remote D1 backup
    const localSnapshotAfterReset = useWordNestStore.getState().exportBackup();
    assert.ok(localSnapshotAfterReset.progressResetAt);
    const mergedWithStaleRemote = mergeWordNestBackups(localSnapshotAfterReset, richPreResetBackup);
    assert.equal(mergedWithStaleRemote.progressResetAt, localSnapshotAfterReset.progressResetAt);
    assert.equal(mergedWithStaleRemote.streak?.count, 0, 'Old streak must NOT resurrect');
    assert.equal(mergedWithStaleRemote.quizStats?.totalGames, 0, 'Old quizStats must NOT resurrect');
    assert.equal(mergedWithStaleRemote.airCombatStats?.gamesPlayed, 0, 'Old airCombatStats must NOT resurrect');
    assert.equal(Object.keys(mergedWithStaleRemote.dictationProgress || {}).length, 0, 'Old dictation must NOT resurrect');
    assert.equal((mergedWithStaleRemote.examHistory || []).length, 0, 'Old examHistory must NOT resurrect');
    assert.equal((mergedWithStaleRemote.examMistakes || []).length, 0, 'Old examMistakes must NOT resurrect');
    assert.deepEqual(mergedWithStaleRemote.roadmapProgress?.completedWeeksByTrack || {}, {}, 'Old roadmap must NOT resurrect');
    for (const w of mergedWithStaleRemote.words) {
      assert.equal(w.mastery, 0, `Word ${w.word} SRS must stay reset`);
      assert.equal(w.seen, 0);
    }

    // (b) Multi-device: Device B (offline pre-reset) pulls remote reset snapshot -> gets wiped cleanly
    const deviceBAfterPull = mergeWordNestBackups(richPreResetBackup, localSnapshotAfterReset);
    assert.equal(deviceBAfterPull.streak?.count, 0);
    assert.equal((deviceBAfterPull.examHistory || []).length, 0);
    assert.equal((deviceBAfterPull.examMistakes || []).length, 0);
    assert.equal(Object.keys(deviceBAfterPull.dictationProgress || {}).length, 0);
    assert.equal(deviceBAfterPull.progressResetAt, localSnapshotAfterReset.progressResetAt);

    // (c) Conflict with NEWER post-reset changes on BOTH Device A (reset-aware) & Device B (offline pre-reset)
    const deviceAPostReset = {
      ...localSnapshotAfterReset,
      words: localSnapshotAfterReset.words.map((w) => ({ ...w, updatedAt: T1 })),
      progressResetAt: T1,
      streak: { count: 2, lastDate: '2026-12-29', history: { '2026-12-29': 10 }, freezes: 1, frozenDates: [] },
      quizStats: { totalGames: 1, totalQuestions: 10, totalCorrect: 9, bestScore: 90 },
      examHistory: [
        {
          id: 'att_new_a',
          examId: 'toeic-ai-450-t1-lc',
          examTitle: 'Bộ 1 LC',
          track: 'toeic_lr' as const,
          mode: 'mock' as const,
          correctCount: 75,
          totalCount: 100,
          scoreLabel: '375/495',
          numericScore: 375,
          skillBreakdown: {},
          durationSec: 900,
          completedAt: T2,
        },
      ],
    };
    const deviceBOfflineWithNewStudy = {
      ...richPreResetBackup,
      words: [
        richPreResetBackup.words[0], // stale T0 -> must be stripped to mastery 0
        {
          ...richPreResetBackup.words[1],
          mastery: 5,
          seen: 12,
          known: 11,
          srsReps: 6,
          srsLastReview: T3,
          updatedAt: T3, // studied AFTER T1 -> must be preserved!
        },
      ],
      examHistory: [
        richPreResetBackup.examHistory[0], // stale T0 -> must be dropped
        {
          id: 'att_new_b',
          examId: 'toeic-ai-600-t1-rc',
          examTitle: 'Bộ 600 RC',
          track: 'toeic_lr' as const,
          mode: 'mock' as const,
          correctCount: 88,
          totalCount: 100,
          scoreLabel: '440/495',
          numericScore: 440,
          skillBreakdown: {},
          durationSec: 1000,
          completedAt: T3, // completed AFTER T1 -> must be preserved!
        },
      ],
    };

    const mergedConflict = mergeWordNestBackups(deviceAPostReset, deviceBOfflineWithNewStudy);
    assert.equal(mergedConflict.progressResetAt, T1);
    assert.equal(mergedConflict.streak?.count, 2, 'Keep Device A post-reset streak, ignore Device B pre-reset 14');
    assert.equal(mergedConflict.quizStats?.totalGames, 1, 'Keep Device A post-reset quizStats, ignore pre-reset 9');
    const mergedExamIds = (mergedConflict.examHistory || []).map((e) => e.id).sort();
    assert.deepEqual(mergedExamIds, ['att_new_a', 'att_new_b'], 'Drop stale att_old, keep BOTH newer post-reset exams');
    const wAlloc = mergedConflict.words.find((w) => w.word === 'allocate');
    const wBench = mergedConflict.words.find((w) => w.word === 'benchmark');
    assert.equal(wAlloc?.mastery, 0, 'Pre-reset word SRS must remain reset');
    assert.equal(wBench?.mastery, 5, 'Post-reset studied word on offline device must survive');

    // (d) Reload / replace backup resets omitted slices instead of retaining stale state
    useWordNestStore.getState().importBackup(richPreResetBackup, 'replace');
    assert.equal(useWordNestStore.getState().examHistory.length, 1);
    useWordNestStore.getState().importBackup({ version: '2.8.2', words: [] }, 'replace');
    assert.equal(useWordNestStore.getState().examHistory.length, 0);
    assert.equal(useWordNestStore.getState().examMistakes.length, 0);
    assert.equal(useWordNestStore.getState().streak.count, 0);
  });

  it('2. [P0 Migration 0005/0009/0011] Verifies Worker runtime admin_scopes auto-add, 0005 drop hazard, and 0011 idempotency on temp SQLite', async () => {
    // (a) Prove Worker `ensureUsers2faColumns` literally adds `admin_scopes` on a pre-0009 table
    const workerTestDb = new DatabaseSync(':memory:');
    workerTestDb.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'learner')),
        password_hash TEXT NOT NULL,
        disabled INTEGER NOT NULL DEFAULT 0,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_login_at TEXT
      );
    `);
    const adapter = createQueryCountingD1Adapter(workerTestDb);
    await workerSchema.ensureUsers2faColumns(adapter as never);
    const colsAfterWorker = workerTestDb
      .prepare('PRAGMA table_info(users)')
      .all()
      .map((r) => String((r as { name: string }).name));
    assert.ok(colsAfterWorker.includes('admin_scopes'), 'Worker ensureUsers2faColumns must auto-add admin_scopes');

    // (b) Prove the out-of-order hazard: running 0005 AFTER Worker already added admin_scopes drops admin_scopes!
    workerTestDb
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, admin_scopes, created_at, updated_at)
         VALUES ('usr_s', 'sup', 'Support', 'admin', 'h', '["support"]', '2026-12-28T00:00:00Z', '2026-12-28T00:00:00Z')`
      )
      .run();
    const sql0005 = fs.readFileSync(
      path.join(REPO_ROOT, 'cloudflare/d1-worker/migrations/0005_expand_user_roles.sql'),
      'utf8'
    );
    workerTestDb.exec(sql0005);
    const colsAfterOutOfOrder0005 = workerTestDb
      .prepare('PRAGMA table_info(users)')
      .all()
      .map((r) => String((r as { name: string }).name));
    assert.equal(
      colsAfterOutOfOrder0005.includes('admin_scopes'),
      false,
      'Confirmed hazard: running 0005 after admin_scopes exists drops admin_scopes column'
    );
    workerTestDb.close();

    // (c) Fresh schema.sql + idempotent 0011_operational_indexes.sql re-run
    const freshDb = new DatabaseSync(':memory:');
    freshDb.exec(fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));
    const sql0011 = fs.readFileSync(
      path.join(REPO_ROOT, 'cloudflare/d1-worker/migrations/0011_operational_indexes.sql'),
      'utf8'
    );
    freshDb.exec(sql0011);
    freshDb.exec(sql0011); // idempotent 2nd run
    const idxNames = freshDb
      .prepare("SELECT name FROM sqlite_master WHERE type='index'")
      .all()
      .map((r) => String((r as { name: string }).name));
    assert.ok(idxNames.includes('idx_email_otps_created_at'));
    assert.ok(idxNames.includes('idx_user_devices_revoked_at'));
    assert.ok(idxNames.includes('idx_orders_status_provider_updated'));
    assert.ok(idxNames.includes('idx_teacher_members_lower_email'));
    freshDb.close();
  });

  it('3. [P0 Account Deletion Safety Guard] Blocks hard-delete (409 + audit) for users with orders, classes, class_group chats, or chat reports; allows clean delete', async () => {
    const { sqlite, env, ctx } = await createWorkerEnv();
    const now = new Date().toISOString();
    const passHash = await sharedAuthCore.hashPasswordPbkdf2('Password123!');

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, admin_scopes, created_at, updated_at)
         VALUES ('usr_owner', 'owner_del', 'Owner', 'admin', ?, 0, '["owner"]', ?, ?),
                ('usr_paid', 'paid_buyer', 'Buyer', 'learner', ?, 0, NULL, ?, ?),
                ('usr_teacher', 'tch_owner', 'Teacher', 'teacher', ?, 0, NULL, ?, ?),
                ('usr_clean', 'clean_usr', 'Clean', 'learner', ?, 0, NULL, ?, ?)`
      )
      .run(passHash, now, now, passHash, now, now, passHash, now, now, passHash, now, now);

    // Give usr_paid a paid order
    sqlite
      .prepare(
        `INSERT INTO orders (id, order_code, user_id, plan_tier, duration_days, amount_vnd, discount_vnd, final_amount_vnd, status, payment_provider, created_at, updated_at)
         VALUES ('ord_keep', '900001', 'usr_paid', 'pro', 30, 59000, 0, 59000, 'paid', 'payos', ?, ?)`
      )
      .run(now, now);

    // Give usr_teacher an owned class + created class_group chat room
    sqlite
      .prepare(
        `INSERT INTO teacher_classes (id, name, club_name, owner_user_id, owner_name, join_code, seat_limit, created_at, updated_at)
         VALUES ('cls_keep', 'TOEIC 650', 'CLB A', 'usr_teacher', 'Teacher', 'KEEP01', 30, ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO chat_conversations (id, kind, class_id, title, created_by, created_at, updated_at)
         VALUES ('conv_cls_keep', 'class_group', 'cls_keep', 'TOEIC 650', 'usr_teacher', ?, ?)`
      )
      .run(now, now);

    // Give usr_clean non-FK leftovers that should be cleaned up on safe delete
    sqlite
      .prepare(
        `INSERT INTO used_totp_codes (user_id, step, expires_at, created_at) VALUES ('usr_clean', 123, ?, ?)`
      )
      .run(now, now);

    const loginRes = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'owner_del', password: 'Password123!' }),
      }),
      env as never,
      ctx as never
    );
    const { sessionToken: ownerTok } = (await loginRes.json()) as { sessionToken: string };

    // Negative 1: User with paid order is BLOCKED 409 and order remains intact
    const delPaid = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_paid', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${ownerTok}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(delPaid.status, 409);
    const delPaidBody = (await delPaid.json()) as { code?: string; protectedCounts?: { orders: number } };
    assert.equal(delPaidBody.code, 'USER_DELETE_PROTECTED_DATA');
    assert.equal(delPaidBody.protectedCounts?.orders, 1);
    assert.ok(sqlite.prepare("SELECT id FROM orders WHERE id = 'ord_keep'").get(), 'Order must NOT be deleted');

    // Negative 2: Teacher with owned class & class_group chat is BLOCKED 409
    const delTeacher = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_teacher', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${ownerTok}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(delTeacher.status, 409);
    const delTchBody = (await delTeacher.json()) as {
      code?: string;
      protectedCounts?: { ownedClasses: number; createdClassGroupChats: number };
    };
    assert.equal(delTchBody.code, 'USER_DELETE_PROTECTED_DATA');
    assert.equal(delTchBody.protectedCounts?.ownedClasses, 1);
    assert.equal(delTchBody.protectedCounts?.createdClassGroupChats, 1);
    assert.ok(
      sqlite.prepare("SELECT id FROM chat_conversations WHERE id = 'conv_cls_keep'").get(),
      'Class group chat must NOT be wiped'
    );

    // Audit log recorded DENIED entries
    const deniedAudits = sqlite
      .prepare("SELECT detail FROM audit_logs WHERE action = 'delete_user'")
      .all() as Array<{ detail: string }>;
    assert.ok(deniedAudits.some((a) => a.detail.includes('[DENIED]') && a.detail.includes('paid_buyer')));

    // Positive: Clean user with zero protected records CAN still be deleted cleanly
    const delClean = await workerDefault.fetch(
      new Request('https://worker.test/api/users/usr_clean', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${ownerTok}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(delClean.status, 200);
    assert.equal(sqlite.prepare("SELECT id FROM users WHERE id = 'usr_clean'").get(), undefined);
    assert.equal(
      sqlite.prepare("SELECT user_id FROM used_totp_codes WHERE user_id = 'usr_clean'").get(),
      undefined,
      'Non-FK leftovers must be purged'
    );

    // Local-file Next.js parity check: DELETE /api/admin/users/[id] blocks 409 when local order exists
    const ownerLocal = await authDb.dbCreateUser({
      username: 'owner_local_del',
      displayName: 'Owner Local',
      password: 'Password123!',
      role: 'admin',
      adminScopes: ['owner'],
      actor: 'system',
    });
    const buyerLocal = await authDb.dbCreateUser({
      username: 'buyer_local_del',
      displayName: 'Buyer Local',
      password: 'Password123!',
      role: 'learner',
      actor: 'system',
    });
    await commercialDb.commercialCreateOrder({
      orderCode: '888001',
      userId: buyerLocal.id,
      planTier: 'pro',
      durationDays: 30,
      amountVnd: 59000,
      discountVnd: 0,
      paymentProvider: 'payos',
    });
    const localDelRes = await adminUserIdRoute.DELETE(
      makeReq(`/api/admin/users/${buyerLocal.id}`, {
        method: 'DELETE',
        cookie: makeSessionCookie(ownerLocal),
        body: { reason: 'Kiểm thử chốt chặn xóa tài khoản có đơn hàng' },
      }),
      { params: Promise.resolve({ id: buyerLocal.id }) }
    );
    assert.equal(localDelRes.status, 409);
    const localDelBody = (await localDelRes.json()) as { code?: string };
    assert.equal(localDelBody.code, 'USER_DELETE_PROTECTED_DATA');
    assert.ok(await authDb.dbFindUserById(buyerLocal.id), 'Local buyer account must NOT be deleted');

    // Also verify teacher-owned local class blocks deletion
    const tchLocal = await authDb.dbCreateUser({
      username: 'tch_local_del',
      displayName: 'Teacher Local',
      password: 'Password123!',
      role: 'teacher',
      actor: 'system',
    });
    await teacherDb.createTeacherClassroom({
      ownerUserId: tchLocal.id,
      ownerName: tchLocal.displayName,
      name: 'Local Protected Class',
      clubName: 'CLB Local',
      seatLimit: 10,
      isAdmin: false,
    });
    const localTchDel = await adminUserIdRoute.DELETE(
      makeReq(`/api/admin/users/${tchLocal.id}`, {
        method: 'DELETE',
        cookie: makeSessionCookie(ownerLocal),
        body: { reason: 'Kiểm thử chặn xóa giáo viên còn lớp' },
      }),
      { params: Promise.resolve({ id: tchLocal.id }) }
    );
    assert.equal(localTchDel.status, 409);
  });

  it('4. [P1 Performance] Chat listConversationsD1 & Teacher hydrateClassrooms run in O(1) batched queries (eliminating N+1 storm)', async () => {
    const { sqlite, db, env, ctx } = await createWorkerEnv();
    const now = new Date().toISOString();
    const passHash = await sharedAuthCore.hashPasswordPbkdf2('Password123!');

    // Create 1 main actor + 20 peers + 20 conversations (mix of direct friends + 2 class_groups)
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, created_at, updated_at)
         VALUES ('usr_actor', 'chat_actor', 'Actor', 'teacher', ?, 0, ?, ?)`
      )
      .run(passHash, now, now);

    for (let i = 1; i <= 20; i++) {
      const pid = `usr_peer_${String(i).padStart(2, '0')}`;
      const cid = `conv_${String(i).padStart(2, '0')}`;
      const pairKey = ['usr_actor', pid].sort().join('::');
      sqlite
        .prepare(
          `INSERT INTO users (id, username, display_name, role, password_hash, disabled, created_at, updated_at)
           VALUES (?, ?, ?, 'learner', ?, 0, ?, ?)`
        )
        .run(pid, `peer_${i}`, `Peer ${i}`, passHash, now, now);
      sqlite
        .prepare(
          `INSERT INTO chat_friendships (pair_key, user_low_id, user_high_id, created_by, created_at)
           VALUES (?, ?, ?, 'usr_actor', ?)`
        )
        .run(pairKey, ...['usr_actor', pid].sort(), now);
      sqlite
        .prepare(
          `INSERT INTO chat_conversations (id, kind, direct_key, title, created_by, last_message_id, last_message_preview, last_message_sender_id, last_message_at, created_at, updated_at)
           VALUES (?, 'direct', ?, ?, 'usr_actor', ?, 'Hello', ?, ?, ?, ?)`
        )
        .run(cid, `direct::${pairKey}`, `Peer ${i}`, `msg_${i}`, pid, now, now, now);
      sqlite
        .prepare(
          `INSERT INTO chat_participants (conversation_id, user_id, member_role, joined_at)
           VALUES (?, 'usr_actor', 'teacher', ?), (?, ?, 'member', ?)`
        )
        .run(cid, now, cid, pid, now);
      sqlite
        .prepare(
          `INSERT INTO chat_messages (id, conversation_id, sender_id, body, created_at)
           VALUES (?, ?, ?, 'Hi there', ?)`
        )
        .run(`msg_${i}`, cid, pid, now);
    }

    // Create 12 classrooms for Teacher N+1 check
    for (let i = 1; i <= 12; i++) {
      const clsId = `cls_perf_${String(i).padStart(2, '0')}`;
      sqlite
        .prepare(
          `INSERT INTO teacher_classes (id, name, club_name, owner_user_id, owner_name, join_code, seat_limit, created_at, updated_at)
           VALUES (?, ?, 'CLB Perf', 'usr_actor', 'Actor', ?, 30, ?, ?)`
        )
        .run(clsId, `Class ${i}`, `PRF${String(i).padStart(3, '0')}`, now, now);
      sqlite
        .prepare(
          `INSERT INTO teacher_assignments (id, class_id, title, exam_id, target_label, due_at, created_at)
           VALUES (?, ?, 'HW 1', 'toeic-ai-450-t1-rc', '100Q', '2027-01-10', ?)`
        )
        .run(`asg_${i}`, clsId, now);
    }

    // Login actor & warm schema once before counting queries
    const loginRes = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'chat_actor', password: 'Password123!' }),
      }),
      env as never,
      ctx as never
    );
    const { sessionToken } = (await loginRes.json()) as { sessionToken: string };
    // Warm ensureSchema cache once
    await workerDefault.fetch(
      new Request('https://worker.test/public/chat/conversations?summary=1', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      }),
      env as never,
      ctx as never
    );

    // Measure exact D1 query count for listing ALL 20 conversations
    db.resetQueryCount();
    const convRes = await workerDefault.fetch(
      new Request('https://worker.test/public/chat/conversations', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      }),
      env as never,
      ctx as never
    );
    const chatQueries = db.getQueryCount();
    assert.equal(convRes.status, 200);
    const convBody = (await convRes.json()) as {
      conversations: Array<{ unreadCount: number; canSend: boolean; peer?: { relationLabel?: string } }>;
      totalUnread: number;
    };
    assert.equal(convBody.conversations.length, 20);
    assert.equal(convBody.totalUnread, 20);
    assert.ok(convBody.conversations.every((c) => c.unreadCount === 1 && c.canSend === true));
    assert.ok(
      chatQueries <= 12,
      `Expected O(1) batched Chat queries (<= 12) for 20 conversations, got ${chatQueries}`
    );

    // Measure exact D1 query count for listing ALL 12 teacher classrooms
    db.resetQueryCount();
    const clsRes = await workerDefault.fetch(
      new Request('https://worker.test/api/teacher/classes?includeAll=1', {
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET },
      }),
      env as never,
      ctx as never
    );
    const teacherQueries = db.getQueryCount();
    assert.equal(clsRes.status, 200);
    const clsBody = (await clsRes.json()) as { classes: Array<{ assignments: unknown[] }> };
    assert.equal(clsBody.classes.length, 12);
    assert.ok(clsBody.classes.every((c) => c.assignments.length === 1));
    assert.ok(
      teacherQueries <= 5,
      `Expected O(1) batched Teacher hydration queries (<= 5) for 12 classes, got ${teacherQueries}`
    );
  });

  it('5. [P1 Pagination] Worker GET /api/users & Next.js GET /api/admin/users support backward-compatible limit/offset pagination', async () => {
    const { sqlite, env, ctx } = await createWorkerEnv();
    const now = new Date().toISOString();
    const passHash = await sharedAuthCore.hashPasswordPbkdf2('Password123!');

    for (let i = 1; i <= 5; i++) {
      sqlite
        .prepare(
          `INSERT INTO users (id, username, display_name, role, password_hash, disabled, created_at, updated_at)
           VALUES (?, ?, ?, 'learner', ?, 0, ?, ?)`
        )
        .run(`usr_pg_${i}`, `pg_u_${i}`, `Page U ${i}`, passHash, `2026-12-28T00:00:0${i}Z`, now);
    }

    const page1Res = await workerDefault.fetch(
      new Request('https://worker.test/api/users?fields=public&limit=2&offset=1', {
        headers: { 'X-WordNest-Worker-Secret': env.WORKER_SECRET },
      }),
      env as never,
      ctx as never
    );
    assert.equal(page1Res.status, 200);
    const page1 = (await page1Res.json()) as {
      users: Array<{ username: string }>;
      total: number;
      limit: number;
      offset: number;
      hasMore: boolean;
    };
    assert.equal(page1.total, 5);
    assert.equal(page1.limit, 2);
    assert.equal(page1.offset, 1);
    assert.equal(page1.hasMore, true);
    assert.deepEqual(
      page1.users.map((u) => u.username),
      ['pg_u_2', 'pg_u_3']
    );

    // Next.js local_file GET /api/admin/users?limit=2&offset=0
    const ownerLocal = await authDb.dbFindUserByUsername('owner_local_del');
    assert.ok(ownerLocal);
    const nextPageRes = await adminUsersRoute.GET(
      makeReq('/api/admin/users?limit=2&offset=0', { cookie: makeSessionCookie(ownerLocal!) })
    );
    assert.equal(nextPageRes.status, 200);
    const nextPage = (await nextPageRes.json()) as {
      ok: boolean;
      users: unknown[];
      total: number;
      limit: number;
      offset: number;
      hasMore: boolean;
    };
    assert.equal(nextPage.ok, true);
    assert.equal(nextPage.users.length, 2);
    assert.equal(nextPage.limit, 2);
    assert.equal(nextPage.offset, 0);
    assert.ok(nextPage.total >= 3);
    assert.equal(nextPage.hasMore, true);
  });

  it('6. [P0 Worker 2FA Fail-Closed + P1 Distributed D1 TOTP Replay] Fails closed (503) on corrupt/missing Admin TOTP secret & blocks cross-instance TOTP replay via /api/admin/totp/consume', async () => {
    const { sqlite, env, ctx } = await createWorkerEnv();
    const now = new Date().toISOString();
    const passHash = await sharedAuthCore.hashPasswordPbkdf2('AdminSecret#2026');

    // (a) Admin with totp_enabled=1 but NULL totp_secret -> MUST fail-closed 503 (never issue session token)
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, totp_enabled, totp_secret, admin_scopes, created_at, updated_at)
         VALUES ('usr_adm_broken2fa', 'adm_broken', 'Broken 2FA', 'admin', ?, 0, 1, NULL, '["owner"]', ?, ?),
                ('usr_adm_ok2fa', 'adm_ok2fa', 'Good 2FA', 'admin', ?, 0, 1, 'JBSWY3DPEHPK3PXP', '["owner"]', ?, ?),
                ('usr_adm_other', 'adm_other', 'Other Admin', 'admin', ?, 0, 0, NULL, '["support"]', ?, ?)`
      )
      .run(passHash, now, now, passHash, now, now, passHash, now, now);

    const brokenRes = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'adm_broken', password: 'AdminSecret#2026' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(brokenRes.status, 503, 'Worker /public/auth/login MUST fail closed with 503 when totp_enabled=1 and secret unavailable');
    const brokenBody = (await brokenRes.json()) as { code?: string; sessionToken?: string };
    assert.equal(brokenBody.code, 'ADMIN_2FA_SECRET_UNAVAILABLE');
    assert.equal(brokenBody.sessionToken, undefined);

    // (b) Admin with valid totp_secret still receives requiresTwoFactor challenge
    const ok2faRes = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'adm_ok2fa', password: 'AdminSecret#2026' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(ok2faRes.status, 200);
    const ok2faBody = (await ok2faRes.json()) as { requiresTwoFactor?: boolean; sessionToken?: string };
    assert.equal(ok2faBody.requiresTwoFactor, true);
    assert.equal(ok2faBody.sessionToken, undefined);

    // (c) Distributed D1 TOTP replay guard via POST /api/admin/totp/consume
    const step = Math.floor(Date.now() / 30_000);
    const firstConsume = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/totp/consume', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WordNest-Worker-Secret': env.WORKER_SECRET,
        },
        body: JSON.stringify({ userId: 'usr_adm_ok2fa', step }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(firstConsume.status, 200);
    assert.deepEqual(await firstConsume.json(), { ok: true, replayed: false });

    // Replaying the same step (or older step) from another serverless instance MUST be rejected
    const replayConsume = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/totp/consume', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WordNest-Worker-Secret': env.WORKER_SECRET,
        },
        body: JSON.stringify({ userId: 'usr_adm_ok2fa', step }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(replayConsume.status, 200);
    assert.deepEqual(await replayConsume.json(), { ok: false, replayed: true });

    // Cross-admin admin_bearer attempt MUST be denied 403
    const otherLogin = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'adm_other', password: 'AdminSecret#2026' }),
      }),
      env as never,
      ctx as never
    );
    const otherToken = ((await otherLogin.json()) as { sessionToken: string }).sessionToken;
    const crossConsume = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/totp/consume', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${otherToken}`,
        },
        body: JSON.stringify({ userId: 'usr_adm_ok2fa', step: step + 1 }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(crossConsume.status, 403);

    // DELETE clears replay state (e.g. after 2FA disable) so future step works cleanly
    const delConsume = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/totp/consume', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'X-WordNest-Worker-Secret': env.WORKER_SECRET,
        },
        body: JSON.stringify({ userId: 'usr_adm_ok2fa' }),
      }),
      env as never,
      ctx as never
    );
    assert.equal(delConsume.status, 200);
    const rowsLeft = sqlite
      .prepare('SELECT COUNT(*) AS c FROM used_totp_codes WHERE user_id = ?')
      .get('usr_adm_ok2fa') as { c: number };
    assert.equal(rowsLeft.c, 0);
  });

  it('7. [Backup Export RBAC & Secret Hygiene + Serverless Hygiene] export-snapshot requires owner scope, strips secrets, and static code guards remain intact', async () => {
    const { sqlite, env, ctx } = await createWorkerEnv();
    const now = new Date().toISOString();
    const passHash = await sharedAuthCore.hashPasswordPbkdf2('BackupCheck#2026');

    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, disabled, totp_enabled, totp_secret, admin_scopes, created_at, updated_at)
         VALUES ('usr_exp_owner', 'exp_owner', 'Exp Owner', 'admin', ?, 0, 0, NULL, '["owner"]', ?, ?),
                ('usr_exp_sup', 'exp_sup', 'Exp Support', 'admin', ?, 0, 0, NULL, '["support"]', ?, ?)`
      )
      .run(passHash, now, now, passHash, now, now);

    // Non-owner admin MUST get 403 on GET /api/admin/export-snapshot
    const supLogin = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'exp_sup', password: 'BackupCheck#2026' }),
      }),
      env as never,
      ctx as never
    );
    const supToken = ((await supLogin.json()) as { sessionToken: string }).sessionToken;
    const deniedExp = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/export-snapshot', {
        headers: { Authorization: `Bearer ${supToken}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(deniedExp.status, 403);

    // Owner gets 200 with NO passwordHash, totpSecret, or ai_keys leaked
    const ownerLogin = await workerDefault.fetch(
      new Request('https://worker.test/public/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'exp_owner', password: 'BackupCheck#2026' }),
      }),
      env as never,
      ctx as never
    );
    const ownerToken = ((await ownerLogin.json()) as { sessionToken: string }).sessionToken;
    const okExp = await workerDefault.fetch(
      new Request('https://worker.test/api/admin/export-snapshot', {
        headers: { Authorization: `Bearer ${ownerToken}` },
      }),
      env as never,
      ctx as never
    );
    assert.equal(okExp.status, 200);
    const rawExp = await okExp.text();
    assert.ok(!rawExp.includes('passwordHash'), 'export-snapshot must never expose passwordHash');
    assert.ok(!rawExp.includes('totpSecret'), 'export-snapshot must never expose totpSecret');
    assert.ok(!rawExp.includes('enc:v1:'), 'export-snapshot must never expose encrypted secrets');

    // Verify question-reports skips local disk write in cloudflare_d1 mode & requireAdminUser bypasses cache by default
    const qrSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/app/api/question-reports/route.ts'), 'utf8');
    assert.ok(qrSrc.includes("getStorageMode() === 'local_file'"));
    const sessionSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/lib/auth-session.server.ts'), 'utf8');
    assert.ok(sessionSrc.includes('bypassCache: options?.bypassCache ?? true'));
  });
});
