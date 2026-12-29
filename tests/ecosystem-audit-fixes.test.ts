import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      return nextResolve('next/server.js', context);
    }
    if (specifier.startsWith('@/')) {
      const base = path.join(ROOT_DIR, 'src', specifier.slice(2));
      for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
        }
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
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
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-ecosystem-audit-'));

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

const { proxy } = await import('../src/proxy.ts');
const { applyMistakeResolution } = await import('../src/lib/exam-catalog.ts');
const { buildToeicAnalyticsReport } = await import('../src/lib/toeic-analytics.ts');
const { ALL_VOCAB_DECKS, getWarmupVocabReadiness } = await import(
  '../src/lib/vocab-deck-catalog.ts'
);
const { getRecommendedDictationLessons } = await import('../src/lib/dictation-recommendations.ts');
const { computeJourneySummary, GAME_JOURNEY_STAGES, getJourneyRankTitleVi } = await import(
  '../src/lib/game-journey.ts'
);
const { evaluateAndConsumeAoedePolicy, resetAoedeTurnDedupeForTests } = await import(
  '../src/lib/ai-quota-guard.server.ts'
);
const { syncAuthProgressConflictFree } = await import('../src/lib/offline-sync-queue.ts');
const { getPricingComparisonRows, getPricingPlanCards } = await import(
  '../src/lib/billing-catalog.ts'
);
const workerMod = await import('../cloudflare/d1-worker/src/index.ts');
const workerHelpers = await import('../cloudflare/d1-worker/src/helpers.ts');
const workerPayos = await import('../cloudflare/d1-worker/src/payos-routes.ts');
const workerCron = await import('../cloudflare/d1-worker/src/cron.ts');

function createSqliteD1Mock() {
  const sqlite = new DatabaseSync(':memory:');
  const schemaSql = fs.readFileSync(
    path.join(ROOT_DIR, 'cloudflare/d1-worker/schema.sql'),
    'utf8'
  );
  sqlite.exec(schemaSql);

  const db = {
    prepare(sql: string) {
      let bound: unknown[] = [];
      const stmtObj = {
        bind(...args: unknown[]) {
          bound = args;
          return stmtObj;
        },
        async first<T = Record<string, unknown>>() {
          const stmt = sqlite.prepare(sql);
          const row = stmt.get(...(bound as never[])) as T | undefined;
          return row ?? null;
        },
        async all<T = Record<string, unknown>>() {
          const stmt = sqlite.prepare(sql);
          const results = stmt.all(...(bound as never[])) as T[];
          return { results };
        },
        async run() {
          const stmt = sqlite.prepare(sql);
          const info = stmt.run(...(bound as never[]));
          return { success: true, meta: { changes: Number(info.changes || 0) } };
        },
      };
      return stmtObj;
    },
    async batch(statements: Array<{ run(): Promise<unknown> }>) {
      const out = [];
      for (const s of statements) out.push(await s.run());
      return out;
    },
  };

  return { sqlite, db };
}

describe('Comprehensive Ecosystem Audit Fixes (Security, Core Learning Loop & Ops)', () => {
  after(() => {
    for (const [k, v] of Object.entries(origEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  });

  it('D-02: src/proxy.ts allows Placement Test audio (/audio/placement-l1..3.mp3) while blocking paid mini-lc', () => {
    for (const p of ['/audio/placement-l1.mp3', '/audio/placement-l2.mp3', '/audio/placement-l3.mp3']) {
      const res = proxy(new NextRequest(`http://localhost:3000${p}`));
      assert.notEqual(res.status, 404, `Placement audio ${p} must not be blocked`);
    }
    const blocked = proxy(new NextRequest('http://localhost:3000/audio/mini-lc-bank-food-24.mp3'));
    assert.equal(blocked.status, 404);
  });

  it('A-01, A-02, A-03, A-08: Worker enforces admin_bearer field/scope guards, question-feedback content_ops, cache scope, and strips PII on /public/teacher/join', async () => {
    const { sqlite, db } = createSqliteD1Mock();
    const now = new Date().toISOString();
    const env = {
      DB: db,
      WORKER_SECRET: 'test-worker-secret-0123456789abcdef',
      SESSION_SECRET: 'test-session-secret-0123456789abcdef',
    };
    const dummyCtx = { waitUntil() {}, passThroughOnException() {} } as never;

    const pwHash = 'pbkdf2$100000$0011223344556677$8899aabbccddeeff00112233445566778899aabbccddeeff0011223344556677';
    const insertUser = (
      id: string,
      username: string,
      role: string,
      email: string,
      adminScopes: string | null
    ) => {
      sqlite
        .prepare(
          `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, totp_enabled, email, email_verified, plan_tier, admin_scopes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, 0, 1, ?, 1, 'free', ?, ?, ?)`
        )
        .run(id, username, username, role, pwHash, email, adminScopes, now, now);
    };

    insertUser('usr_sup', 'sup_worker', 'admin', 'sup@test.local', JSON.stringify(['support']));
    insertUser('usr_empty', 'empty_worker', 'admin', 'empty@test.local', JSON.stringify([]));
    insertUser('usr_cnt', 'cnt_worker', 'admin', 'cnt@test.local', JSON.stringify(['content_ops']));
    insertUser('usr_bill', 'bill_worker', 'admin', 'bill@test.local', JSON.stringify(['billing_ops']));
    insertUser('usr_tch', 'tch_worker', 'teacher', 'tch@test.local', null);
    insertUser('usr_lrn1', 'lrn_one', 'learner', 'secret-peer@sv.edu.vn', null);
    insertUser('usr_lrn2', 'lrn_two', 'learner', 'joiner@sv.edu.vn', null);

    const makeBearer = async (id: string) => {
      const row = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
      const user = workerHelpers.mapUserRow(row);
      return workerHelpers.createSessionToken(user, 3600, env as never);
    };

    const supToken = await makeBearer('usr_sup');
    const emptyToken = await makeBearer('usr_empty');
    const cntToken = await makeBearer('usr_cnt');
    const billToken = await makeBearer('usr_bill');
    const lrn2Token = await makeBearer('usr_lrn2');

    // A-01: Empty-scope admin CANNOT self-disable 2FA or self-grant pro via PATCH /api/users/:selfId
    const selfTotpRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/users/usr_empty', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${emptyToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ totpEnabled: false, planTier: 'pro' }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(selfTotpRes.status, 403);

    // A-01: Support admin CANNOT grant pro or escalate learner to teacher via PATCH /api/users/:id
    const supGrantProRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/users/usr_lrn1', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${supToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ planTier: 'pro' }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(supGrantProRes.status, 403);

    const supMakeTeacherRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/users/usr_lrn1', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${supToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'teacher' }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(supMakeTeacherRes.status, 403);

    // A-02: /api/commercial/question-feedback ALLOWS content_ops (200) and DENIES billing_ops (403)
    const cntFeedbackRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/commercial/question-feedback', {
        headers: { Authorization: `Bearer ${cntToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(cntFeedbackRes.status, 200);

    const billFeedbackRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/commercial/question-feedback', {
        headers: { Authorization: `Bearer ${billToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(billFeedbackRes.status, 403);

    // A-08: PUT /public/cache/exam-knowledge DENIES empty/support admin (403) and ALLOWS content_ops (200)
    const emptyCacheRes = await workerMod.default.fetch(
      new Request('https://worker.test/public/cache/exam-knowledge', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${emptyToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ key: 'k1', value: { text: 'bad' } }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(emptyCacheRes.status, 403);

    const cntCacheRes = await workerMod.default.fetch(
      new Request('https://worker.test/public/cache/exam-knowledge', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${cntToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ key: 'k1', value: { text: 'ok' } }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(cntCacheRes.status, 200);

    // A-03: POST /public/teacher/join returns minimal classroom metadata and NEVER leaks other members' PII
    sqlite
      .prepare(
        `INSERT INTO teacher_classes (id, owner_user_id, owner_name, name, club_name, join_code, seat_limit, created_at, updated_at)
         VALUES ('cls_1', 'usr_tch', 'Thầy Minh', 'TOEIC 600', 'CLB Anh Văn', 'AB1234', 30, ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO teacher_class_members (id, class_id, user_id, username, display_name, email, student_code, status, seat_assigned_at)
         VALUES ('mem_1', 'cls_1', 'usr_lrn1', 'lrn_one', 'Học viên 1', 'secret-peer@sv.edu.vn', 'SV001', 'active', ?)`
      )
      .run(now);

    const joinRes = await workerMod.default.fetch(
      new Request('https://worker.test/public/teacher/join', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${lrn2Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ joinCode: 'AB1234' }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(joinRes.status, 200);
    const joinBody = (await joinRes.json()) as {
      ok: boolean;
      classroom: Record<string, unknown>;
    };
    assert.equal(joinBody.ok, true);
    assert.equal(joinBody.classroom.id, 'cls_1');
    assert.equal(joinBody.classroom.members, undefined);
    assert.ok(!JSON.stringify(joinBody).includes('secret-peer@sv.edu.vn'));
  });

  it('A-05: evaluateAndConsumeAoedePolicy caps repeated same-turnId clauses at 8 instead of infinite Aoede bypass', async () => {
    resetAoedeTurnDedupeForTests();
    const freeUser = {
      id: 'usr_aoede_cap',
      username: 'aoede_free',
      displayName: 'Free User',
      role: 'learner' as const,
      disabled: false,
      mustChangePassword: false,
      totpEnabled: false,
      totpRecoveryCount: 0,
      email: 'aoede@test.local',
      emailVerified: true,
      googleSub: null,
      hasGoogleLinked: false,
      planTier: 'pro' as const,
      planExpiresAt: '2099-01-01T00:00:00.000Z',
      clubName: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastLoginAt: null,
    };
    const now = new Date('2026-12-28T12:00:00.000Z');
    // 1 initial consume + 7 deduped clauses = 8 allowed clauses for the same turnId
    for (let i = 0; i < 8; i++) {
      const dec = await evaluateAndConsumeAoedePolicy(freeUser, {
        hasValidPersonalKey: false,
        turnId: 'turn-fixed-exploit',
        now,
      });
      assert.equal(dec.allowAoede, true, `Clause ${i + 1} should be allowed`);
    }
    // 9th clause with the same turnId MUST NOT reuse dedupe forever; it must consume a new turn (used=2)
    const ninth = await evaluateAndConsumeAoedePolicy(freeUser, {
      hasValidPersonalKey: false,
      turnId: 'turn-fixed-exploit',
      now,
    });
    assert.equal(ninth.deduplicatedByTurnId, undefined);
    assert.equal(ninth.aoedeUsed, 2);
  });

  it('C-01: applyMistakeResolution matches prefixed custom/boss bank IDs across mistake drills', () => {
    const mistakes = [
      {
        id: 'err_1',
        examId: 'wn-custom-boss-111',
        examTitle: 'Boss Chặng 1',
        track: 'toeic_lr' as const,
        questionId: 'wn-custom-boss-111__bank-food-01',
        questionNumber: 1,
        prompt: 'Sample Q',
        userAnswer: 'A',
        correctAnswer: 'B',
        skillTags: ['toeic_part5'],
        explanationVi: 'Giải thích mẫu',
        createdAt: '2026-12-28T00:00:00.000Z',
      },
    ];
    const pass1 = applyMistakeResolution(mistakes, ['wn-mistake-drill-999__bank-food-01'], {
      examId: 'wn-mistake-drill-999',
      isMistakeDrill: true,
      nowIso: '2026-12-28T01:00:00.000Z',
    });
    assert.equal(pass1.progressedCount, 1);
    assert.equal(pass1.newlyResolvedCount, 0);
    assert.equal(pass1.nextMistakes[0].resolvedCorrectCount, 1);

    const pass2 = applyMistakeResolution(
      pass1.nextMistakes,
      ['wn-mistake-drill-888__bank-food-01'],
      {
        examId: 'wn-mistake-drill-888',
        isMistakeDrill: true,
        nowIso: '2026-12-28T02:00:00.000Z',
      }
    );
    assert.equal(pass2.newlyResolvedCount, 1);
    assert.equal(pass2.nextMistakes[0].resolvedCorrectCount, 2);
    assert.equal(pass2.nextMistakes[0].resolvedAt, '2026-12-28T02:00:00.000Z');
  });

  it('C-03, C-05, C-06, C-07, A-11: single-Part drill forecastBasis, srsStability readiness, business dictation priority, advanced Journey rank, and 403 plan limit sync', async () => {
    // C-03: A 30-question Part 5 single-section attempt must stay drill_estimate, not full_exam
    const part5Only = buildToeicAnalyticsReport({
      examHistory: [
        {
          id: 'att_p5',
          examId: 'toeic-ai-450-t1-rc',
          examTitle: 'Part 5 drill',
          track: 'toeic_lr',
          mode: 'tutor',
          correctCount: 30,
          totalCount: 30,
          scoreLabel: '30/30',
          numericScore: 495,
          durationSec: 600,
          completedAt: '2026-12-28T01:00:00.000Z',
          skillBreakdown: {
            toeic_part5: { correct: 30, total: 30 },
          },
        },
      ],
      examMistakes: [],
      studyGoalTrack: 'toeic_550',
      placementProfile: null,
    });
    assert.equal(part5Only.forecastBasis, 'drill_estimate');

    // C-05: getWarmupVocabReadiness recognizes real FSRS srsStability >= 14
    const readiness = getWarmupVocabReadiness(
      [{ word: 'invoice' }, { word: 'itinerary' }],
      [
        { word: 'invoice', mastery: 1, srsStability: 18 },
        { word: 'itinerary', mastery: 0, srsStability: 2 },
      ]
    );
    assert.equal(readiness.masteredCount, 1);
    assert.equal(readiness.statusByWord['invoice'], 'mastered');
    assert.equal(readiness.statusByWord['itinerary'], 'in_book');

    // C-06: Business TOEIC office audio lessons rank above daily/ted for TOEIC tracks
    const rec = getRecommendedDictationLessons(
      [
        {
          id: 'vid_daily',
          title: 'Daily talk',
          category: 'daily',
          level: 'easy',
          durationSec: 120,
          youtubeId: 'abc',
          transcript: [],
        } as never,
        {
          id: 'toeic-office-01',
          title: 'TOEIC Office 1',
          category: 'business',
          level: 'easy',
          durationSec: 30,
          transcript: [],
        } as never,
      ],
      'toeic_550'
    );
    assert.equal(rec.lessons[0]?.id, 'toeic-office-01');

    // C-07: Advanced learner clearing Stage 6 Boss gets 'Huyền thoại 900+' while clearedCount stays truthful (1)
    assert.equal(getJourneyRankTitleVi(180, 1, 6), 'Huyền thoại 900+');
    const stage6Id = GAME_JOURNEY_STAGES[5].id;
    const summary = computeJourneySummary(
      {
        entryStageOrder: 5,
        xp: 200,
        stages: {
          [stage6Id]: {
            lessonDone: true,
            listeningDone: true,
            practiceDone: true,
            bossCleared: true,
            bossStars: 3,
            bossBestPct: 100,
            bossAttempts: 1,
          },
        },
      },
      'toeic_900'
    );
    assert.equal(summary.clearedCount, 1);
    assert.equal(summary.rankTitleVi, 'Huyền thoại 900+');

    // A-11: HTTP 403 PLAN_LIMIT_EXCEEDED on /api/auth/progress does NOT report unauthorized/session expired
    const fakeFetch = (async (_url: string, init?: RequestInit) => {
      if (!init?.method || init.method === 'GET') {
        return new Response(JSON.stringify({ payload: null, updatedAt: null }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          error: 'Gói Trải Nghiệm giới hạn 100 từ vựng.',
          code: 'PLAN_LIMIT_WORDS',
          upgradeUrl: '/bang-gia',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const syncRes = await syncAuthProgressConflictFree({
      getLocalSnapshot: () => ({ version: 1, exportedAt: new Date().toISOString(), data: {} }) as never,
      applyMergedLocal: () => {},
      fetchImpl: fakeFetch,
    });
    assert.equal(syncRes.ok, false);
    assert.equal(syncRes.unauthorized, undefined);
    assert.match(syncRes.error || '', /100 từ/);
  });

  it('Wave A & B: Worker distributed idempotency, deep internal-health + cron heartbeat, class_group chat RBAC, Resend receipt helper, and Wave 1 TOEIC S&W pricing', async () => {
    const { sqlite, db } = createSqliteD1Mock();
    const now = new Date().toISOString();
    const env = {
      DB: db,
      WORKER_SECRET: 'test-worker-secret-0123456789abcdef',
      SESSION_SECRET: 'test-session-secret-0123456789abcdef',
    };
    const dummyCtx = { waitUntil() {}, passThroughOnException() {} } as never;

    const pwHash =
      'pbkdf2$100000$0011223344556677$8899aabbccddeeff00112233445566778899aabbccddeeff0011223344556677';
    const insertUser = (id: string, username: string, role: string, scopes: string | null) => {
      sqlite
        .prepare(
          `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, totp_enabled, email, email_verified, plan_tier, admin_scopes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, 0, 1, ?, 1, 'free', ?, ?, ?)`
        )
        .run(id, username, username, role, pwHash, `${username}@test.local`, scopes, now, now);
    };
    insertUser('usr_sys', 'sys_adm', 'admin', JSON.stringify(['sys_ops']));
    insertUser('usr_bill', 'bill_adm', 'admin', JSON.stringify(['billing_ops']));
    insertUser('usr_cls', 'cls_adm', 'admin', JSON.stringify(['class_ops']));
    insertUser('usr_tch', 'tch_one', 'teacher', null);

    const makeBearer = async (id: string) => {
      const row = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
      return workerHelpers.createSessionToken(workerHelpers.mapUserRow(row), 3600, env as never);
    };
    const sysToken = await makeBearer('usr_sys');
    const billToken = await makeBearer('usr_bill');
    const clsToken = await makeBearer('usr_cls');

    // A2: Cron writes heartbeat & /api/admin/internal-health reports D1 + cron status
    await workerCron.handleScheduled({ cron: '*/5 * * * *' }, env as never);
    const healthRes = await workerMod.default.fetch(
      new Request('https://worker.test/api/admin/internal-health', {
        headers: { Authorization: `Bearer ${sysToken}` },
      }),
      env as never,
      dummyCtx
    );
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as {
      ok: boolean;
      d1Ok: boolean;
      lastCronRun?: { status?: string };
    };
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.d1Ok, true);
    assert.equal(healthBody.lastCronRun?.status, 'ok');

    // A2: sendWorkerReceiptEmail cleanly skips when RESEND_API_KEY is unset
    const receiptSkip = await workerPayos.sendWorkerReceiptEmail(env as never, {
      to: 'student@sv.edu.vn',
      displayName: 'An',
      orderCode: '991234',
      planTier: 'pro',
      amountVnd: 59000,
      expiresAt: null,
    });
    assert.equal(receiptSkip.sent, false);
    assert.equal(receiptSkip.skipped, true);

    // A4: Distributed D1 idempotency claim -> in_flight -> complete -> replay
    const claim1 = await workerMod.default.fetch(
      new Request('https://worker.test/api/admin/idempotency/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${billToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compositeKey: 'usr_bill::admin_manual_activate::k-1',
          actorId: 'usr_bill',
          scope: 'admin_manual_activate',
        }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(((await claim1.json()) as { kind: string }).kind, 'proceed');

    const claim2 = await workerMod.default.fetch(
      new Request('https://worker.test/api/admin/idempotency/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${billToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compositeKey: 'usr_bill::admin_manual_activate::k-1',
          actorId: 'usr_bill',
          scope: 'admin_manual_activate',
        }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(((await claim2.json()) as { kind: string }).kind, 'in_flight');

    await workerMod.default.fetch(
      new Request('https://worker.test/api/admin/idempotency/release', {
        method: 'POST',
        headers: { Authorization: `Bearer ${billToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compositeKey: 'usr_bill::admin_manual_activate::k-1',
          ok: true,
          statusCode: 200,
          body: { ok: true, granted: true },
        }),
      }),
      env as never,
      dummyCtx
    );

    const claim3 = await workerMod.default.fetch(
      new Request('https://worker.test/api/admin/idempotency/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${billToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compositeKey: 'usr_bill::admin_manual_activate::k-1',
          actorId: 'usr_bill',
          scope: 'admin_manual_activate',
        }),
      }),
      env as never,
      dummyCtx
    );
    const replayBody = (await claim3.json()) as { kind: string; body?: { granted?: boolean } };
    assert.equal(replayBody.kind, 'replay');
    assert.equal(replayBody.body?.granted, true);

    // B1 (Decision 3b): billing_ops Admin CANNOT enter class_group chat; class_ops Admin CAN
    sqlite
      .prepare(
        `INSERT INTO teacher_classes (id, owner_user_id, owner_name, name, club_name, join_code, seat_limit, created_at, updated_at)
         VALUES ('cls_chat_1', 'usr_tch', 'Thầy Hùng', 'TOEIC 750', 'CLB', 'CD5678', 30, ?, ?)`
      )
      .run(now, now);

    const billClassChatRes = await workerMod.default.fetch(
      new Request('https://worker.test/public/chat/conversations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${billToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'class_group', classId: 'cls_chat_1' }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(billClassChatRes.status, 403);

    const clsClassChatRes = await workerMod.default.fetch(
      new Request('https://worker.test/public/chat/conversations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${clsToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'class_group', classId: 'cls_chat_1' }),
      }),
      env as never,
      dummyCtx
    );
    assert.equal(clsClassChatRes.status, 201);

    // A5 (Decision 2a): Wave 1 pricing exposes TOEIC Nói & Viết (15 lượt/tháng) without leaking IELTS,
    // and Wave 1 visible curated vocab (excluding hidden IELTS shelf) genuinely exceeds 2,000 words!
    const wave1VocabWords = ALL_VOCAB_DECKS.filter((d) => d.shelf !== 'ielts').reduce(
      (sum, d) => sum + d.wordCount,
      0
    );
    assert.ok(
      wave1VocabWords >= 2000,
      `Expected Wave 1 visible curated vocab >= 2000 words, got ${wave1VocabWords}`
    );
    const wave1Cards = getPricingPlanCards('monthly', false);
    const proCard = wave1Cards.find((c) => c.id === 'pro');
    assert.ok(proCard?.features.some((f) => /10 lượt chấm TOEIC Nói & Viết/i.test(f)));
    const wave1Rows = getPricingComparisonRows(false);
    const swRow = wave1Rows.find((r) => r.feature === 'Chấm điểm TOEIC Nói & Viết');
    assert.ok(swRow);
    assert.equal(swRow.pro, '10 lượt / tháng');
    assert.equal(swRow.free, '—');
  });
});
