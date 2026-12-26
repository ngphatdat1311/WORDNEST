import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import worker from '../cloudflare/d1-worker/src/index.ts';
import { syncAuthProgressConflictFree } from '../src/lib/offline-sync-queue.ts';
import { mergeWordNestBackups } from '../src/lib/sync-merge.ts';
import type {
  PlacementProfile,
  RoadmapProgressState,
  SwGradingHistoryItem,
  WordNestBackupV1,
} from '../src/types/wordnest.ts';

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
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/app/api/') ||
        url.includes('/src/lib/') ||
        url.includes('/src/store/'))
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
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const authDb = (await import('../src/lib/auth-db.server.ts')) as typeof import('../src/lib/auth-db.server.ts');
const progressRoute = (await import(
  '../src/app/api/auth/progress/route.ts'
)) as typeof import('../src/app/api/auth/progress/route.ts');
const { useWordNestStore } = (await import(
  '../src/store/useWordNestStore.ts'
)) as typeof import('../src/store/useWordNestStore.ts');
const cloudSync = (await import(
  '../src/lib/cloud-sync.ts'
)) as typeof import('../src/lib/cloud-sync.ts');

const SAMPLE_PLACEMENT: PlacementProfile = {
  score: 12,
  total: 15,
  listeningCorrect: 4,
  listeningTotal: 5,
  vocabCorrect: 4,
  vocabTotal: 5,
  grammarCorrect: 4,
  grammarTotal: 5,
  estimatedCefr: 'B2',
  estimatedBandLabel: 'TOEIC 700-800',
  recommendedTrack: 'toeic_750',
  adviceVi: 'Tập trung Part 3-4 và Part 7 đọc nhanh.',
  takenAt: '2026-12-26T08:00:00.000Z',
};

const SAMPLE_ROADMAP: RoadmapProgressState = {
  currentWeekByTrack: { toeic_750: 4, foundation: 2 },
  completedWeeksByTrack: { toeic_750: [1, 2, 3], foundation: [1] },
  dailyCompletedByDate: { '2026-12-26': ['vocab', 'exam'] },
};

const SAMPLE_SW_ITEM: SwGradingHistoryItem = {
  id: 'sw_1',
  skill: 'writing',
  promptId: 'toeic-w-1',
  taskLabel: 'Email phản hồi khách hàng',
  topic: 'Customer Support',
  questionOrPrompt: 'Respond to the customer request.',
  userSubmission: 'Dear Ms. Lee, thank you for your message.',
  wordCount: 8,
  estimatedBand: 7.0,
  criteria: {
    c1Label: 'Task Response',
    c1: 7.0,
    c2Label: 'Coherence',
    c2: 7.0,
    c3Label: 'Lexical',
    c3: 6.5,
    c4Label: 'Grammar',
    c4: 7.5,
  },
  mentorReplyVi: 'Bài viết mạch lạc và lịch sự.',
  createdAt: '2026-12-26T09:00:00.000Z',
};

function makeBackup(words: Array<{ id: string; word: string }>): WordNestBackupV1 {
  return {
    version: '2.8.2',
    exportedAt: new Date().toISOString(),
    words: words.map((w) => ({
      id: w.id,
      word: w.word,
      phonetic: '',
      meaning: `Nghĩa của ${w.word}`,
      example: '',
      type: 'noun' as const,
      category: 'TOEIC',
      level: 'medium' as const,
      mastery: 1,
      known: 1,
      seen: 1,
      folderIds: [],
      addedAt: '2026-12-26',
      updatedAt: '2026-12-26T09:00:00.000Z',
    })),
    folders: [],
    trash: [],
    deletedItems: [],
    streak: {
      count: 3,
      lastDate: '2026-12-26',
      history: { '2026-12-26': 5 },
      freezes: 1,
      frozenDates: [],
    },
    quizStats: { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 },
    airCombatStats: { gamesPlayed: 0, bestScore: 0, bestWave: 0, bestWpm: 0, totalDestroyed: 0 },
    customLessons: [],
    dictationProgress: {},
    examHistory: [],
    examMistakes: [],
    savedExamIds: [],
  };
}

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

  const db = {
    prepare(query: string) {
      let boundValues: unknown[] = [];
      return {
        bind(...values: unknown[]) {
          boundValues = values;
          return this;
        },
        async all<T = Record<string, unknown>>() {
          const stmt = sqlite.prepare(query);
          return {
            results: stmt.all(...(boundValues as Array<string | number | null>)) as T[],
          };
        },
        async first<T = Record<string, unknown>>() {
          const stmt = sqlite.prepare(query);
          const row = stmt.get(...(boundValues as Array<string | number | null>)) as T | undefined;
          return row ?? null;
        },
        async run() {
          const stmt = sqlite.prepare(query);
          const info = stmt.run(...(boundValues as Array<string | number | null>));
          return {
            success: true,
            meta: { changes: Number(info.changes ?? 0) },
          };
        },
      };
    },
    async batch(statements: Array<{ run: () => Promise<unknown> }>) {
      const results: unknown[] = [];
      for (const s of statements) {
        results.push(await s.run());
      }
      return results;
    },
  };

  return { sqlite, db };
}

describe('Fix 09: Store Persistence (T1-01) & Backup Sanitization (T6-06)', () => {
  it('T1-01: partialize() + merge() round-trip preserves all 6 previously dropped fields & settingsUpdatedAt', () => {
    const store = useWordNestStore;
    store.setState({
      dailyMinutes: 45,
      studyGoalTrack: 'toeic_750',
      placementProfile: SAMPLE_PLACEMENT,
      roadmapProgress: SAMPLE_ROADMAP,
      seenTours: { home_v1: true, exam_v1: true },
      starterChecklistDismissed: true,
      settingsUpdatedAt: '2026-12-26T09:15:00.000Z',
    });

    const persistOpts = store.persist.getOptions();
    assert.ok(persistOpts.partialize, 'persist.partialize must be defined');
    assert.ok(persistOpts.merge, 'persist.merge must be defined');

    const serialized = JSON.stringify(persistOpts.partialize(store.getState()));
    const parsed = JSON.parse(serialized) as Record<string, unknown>;

    assert.equal(parsed.dailyMinutes, 45);
    assert.equal(parsed.studyGoalTrack, 'toeic_750');
    assert.deepEqual(parsed.placementProfile, SAMPLE_PLACEMENT);
    assert.deepEqual(parsed.roadmapProgress, SAMPLE_ROADMAP);
    assert.deepEqual(parsed.seenTours, { home_v1: true, exam_v1: true });
    assert.equal(parsed.starterChecklistDismissed, true);
    assert.equal(parsed.settingsUpdatedAt, '2026-12-26T09:15:00.000Z');

    // Simulate fresh cold start with default values and rehydrate via merge()
    const freshDefault = {
      ...store.getState(),
      dailyMinutes: 30 as const,
      studyGoalTrack: 'toeic_550' as const,
      placementProfile: null,
      roadmapProgress: {
        currentWeekByTrack: {},
        completedWeeksByTrack: {},
        dailyCompletedByDate: {},
      },
      seenTours: {},
      starterChecklistDismissed: false,
      settingsUpdatedAt: undefined,
    };

    const rehydrated = persistOpts.merge(parsed, freshDefault);
    assert.equal(rehydrated.dailyMinutes, 45);
    assert.equal(rehydrated.studyGoalTrack, 'toeic_750');
    assert.deepEqual(rehydrated.placementProfile, SAMPLE_PLACEMENT);
    assert.deepEqual(rehydrated.roadmapProgress, SAMPLE_ROADMAP);
    assert.deepEqual(rehydrated.seenTours, { home_v1: true, exam_v1: true });
    assert.equal(rehydrated.starterChecklistDismissed, true);
    assert.equal(rehydrated.settingsUpdatedAt, '2026-12-26T09:15:00.000Z');
  });

  it('T1-01: exportBackup() -> importBackup() preserves swGradingHistory, placementProfile, roadmapProgress, studyGoalTrack, dailyMinutes, seenTours & starterChecklistDismissed', () => {
    const store = useWordNestStore;
    store.setState({
      words: [],
      dailyGoal: 25,
      dailyMinutes: 45,
      studyGoalTrack: 'toeic_900',
      placementProfile: SAMPLE_PLACEMENT,
      roadmapProgress: SAMPLE_ROADMAP,
      swGradingHistory: [SAMPLE_SW_ITEM],
      seenTours: { home_v1: true, dictation_v1: true },
      starterChecklistDismissed: true,
      settingsUpdatedAt: '2026-12-26T09:30:00.000Z',
    });

    const exported = store.getState().exportBackup();
    assert.equal(exported.studyGoalTrack, 'toeic_900');
    assert.equal(exported.dailyMinutes, 45);
    assert.deepEqual(exported.placementProfile, SAMPLE_PLACEMENT);
    assert.deepEqual(exported.roadmapProgress, SAMPLE_ROADMAP);
    assert.deepEqual(exported.swGradingHistory, [SAMPLE_SW_ITEM]);
    assert.deepEqual(exported.seenTours, { home_v1: true, dictation_v1: true });
    assert.equal(exported.starterChecklistDismissed, true);
    assert.equal(exported.settingsUpdatedAt, '2026-12-26T09:30:00.000Z');

    // Wipe state and restore via replace
    store.setState({
      dailyGoal: 15,
      dailyMinutes: 15,
      studyGoalTrack: 'foundation',
      placementProfile: null,
      roadmapProgress: {
        currentWeekByTrack: {},
        completedWeeksByTrack: {},
        dailyCompletedByDate: {},
      },
      swGradingHistory: [],
      seenTours: {},
      starterChecklistDismissed: false,
      settingsUpdatedAt: undefined,
    });

    store.getState().importBackup(JSON.parse(JSON.stringify(exported)), 'replace');
    let after = store.getState();
    assert.equal(after.studyGoalTrack, 'toeic_900');
    assert.equal(after.dailyMinutes, 45);
    assert.deepEqual(after.placementProfile, SAMPLE_PLACEMENT);
    assert.deepEqual(after.roadmapProgress, SAMPLE_ROADMAP);
    assert.deepEqual(after.swGradingHistory, [SAMPLE_SW_ITEM]);
    assert.deepEqual(after.seenTours, { home_v1: true, dictation_v1: true });
    assert.equal(after.starterChecklistDismissed, true);

    // Wipe again and restore via merge
    store.setState({
      dailyGoal: 15,
      dailyMinutes: 15,
      studyGoalTrack: 'foundation',
      placementProfile: null,
      roadmapProgress: {
        currentWeekByTrack: { foundation: 1 },
        completedWeeksByTrack: {},
        dailyCompletedByDate: {},
      },
      swGradingHistory: [],
      seenTours: { vocab_v1: true },
      starterChecklistDismissed: false,
      settingsUpdatedAt: '2026-12-26T08:00:00.000Z',
    });

    store.getState().importBackup(JSON.parse(JSON.stringify(exported)), 'merge');
    after = store.getState();
    assert.equal(after.studyGoalTrack, 'toeic_900');
    assert.equal(after.dailyMinutes, 45);
    assert.equal(after.dailyGoal, 25);
    assert.deepEqual(after.placementProfile, SAMPLE_PLACEMENT);
    assert.deepEqual(after.roadmapProgress.completedWeeksByTrack.toeic_750, [1, 2, 3]);
    assert.deepEqual(after.swGradingHistory, [SAMPLE_SW_ITEM]);
    assert.deepEqual(after.seenTours, { vocab_v1: true, home_v1: true, dictation_v1: true });
    assert.equal(after.starterChecklistDismissed, true);
  });

  it('T6-06: importBackup() & persist.merge() sanitize corrupted dictationProgress & streak.history safely without NaN or crashes', () => {
    const store = useWordNestStore;
    const corruptedBackup = {
      words: [],
      dictationProgress: {
        'bad-null': null,
        'bad-array': ['not', 'an', 'object'],
        'bad-primitive': 42,
        'corrupt-entry': {
          lessonId: 'corrupt-entry',
          completedSegmentIds: ['seg-1', 123, null, undefined, 'seg-2', 'seg-1'],
          lastSegmentIndex: -9,
          accuracySum: Number.NaN,
          attempts: Number.POSITIVE_INFINITY,
          lastPracticedAt: '',
        },
        'missing-array': {
          completedSegmentIds: 'not-an-array',
          lastSegmentIndex: 3.6,
          accuracySum: 185,
          attempts: 2,
          lastPracticedAt: '2026-12-26T09:00:00.000Z',
        },
      },
      streak: {
        count: Number.NaN,
        lastDate: 'invalid-date',
        freezes: 99,
        frozenDates: ['2026-12-25', 'bad-date', 123],
        history: {
          '2026-12-26': 7.4,
          '2026-12-25': Number.NaN,
          '2026-12-24': -4,
          '2026-12-23': 'abc',
          '2026-12-22': Number.POSITIVE_INFINITY,
          'not-a-date': 12,
        },
      },
    };

    store.getState().importBackup(corruptedBackup, 'replace');
    const st = store.getState();

    // Corrupted entries dropped; surviving entries have clean string arrays and finite >= 0 numbers
    assert.equal(st.dictationProgress['bad-null'], undefined);
    assert.equal(st.dictationProgress['bad-array'], undefined);
    assert.equal(st.dictationProgress['bad-primitive'], undefined);
    assert.deepEqual(st.dictationProgress['corrupt-entry']?.completedSegmentIds, ['seg-1', 'seg-2']);
    assert.equal(st.dictationProgress['corrupt-entry']?.lastSegmentIndex, 0);
    assert.equal(st.dictationProgress['corrupt-entry']?.accuracySum, 0);
    assert.equal(st.dictationProgress['corrupt-entry']?.attempts, 0);
    assert.deepEqual(st.dictationProgress['missing-array']?.completedSegmentIds, []);
    assert.equal(st.dictationProgress['missing-array']?.lastSegmentIndex, 4);

    // Streak history contains ONLY valid YYYY-MM-DD keys with finite non-negative integer counts
    assert.deepEqual(st.streak.history, { '2026-12-26': 7 });
    assert.equal(st.streak.count, 0);
    assert.equal(st.streak.lastDate, null);
    assert.equal(st.streak.freezes, 3);
    assert.deepEqual(st.streak.frozenDates, ['2026-12-25']);

    // Verify persist.merge() also sanitizes corrupted persisted storage
    const persistOpts = store.persist.getOptions();
    const mergedState = persistOpts.merge!(corruptedBackup, store.getState());
    assert.deepEqual(mergedState.streak.history, { '2026-12-26': 7 });
    assert.deepEqual(mergedState.dictationProgress['corrupt-entry']?.completedSegmentIds, [
      'seg-1',
      'seg-2',
    ]);
  });
});

describe('Fix 09: Cloud Sync Safety (T8-06) & Optimistic Concurrency', () => {
  it('T8-06: syncAuthProgressConflictFree ABORTS on 500/503/429 GET with 0 PUT calls (never wipes Cloud)', async () => {
    for (const badStatus of [500, 503, 429]) {
      let putCount = 0;
      const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
        if (init?.method === 'PUT') {
          putCount++;
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        return new Response(JSON.stringify({ error: `Server error ${badStatus}` }), {
          status: badStatus,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as unknown as typeof fetch;

      const res = await syncAuthProgressConflictFree({
        getLocalSnapshot: () => makeBackup([]),
        applyMergedLocal: () => {
          throw new Error('Must not apply merged state when GET fails');
        },
        fetchImpl: mockFetch,
        isOnline: true,
      });

      assert.equal(res.ok, false, `Status ${badStatus} must fail safely`);
      assert.equal(putCount, 0, `Status ${badStatus} must NEVER trigger PUT`);
    }
  });

  it('T8-06: syncAuthProgressConflictFree auto-recovers on 409 Conflict by re-merging Device A + Device B and retrying PUT', async () => {
    let localState = makeBackup([
      { id: 'w-shared', word: 'alpha' },
      { id: 'w-dev-a', word: 'gamma' },
    ]);

    const initialServer = makeBackup([{ id: 'w-shared', word: 'alpha' }]);
    const serverAfterDeviceB = makeBackup([
      { id: 'w-shared', word: 'alpha' },
      { id: 'w-dev-b', word: 'beta' },
    ]);

    let putAttempts = 0;
    const expectedSeen: Array<string | null | undefined> = [];
    let finalServerPayload: WordNestBackupV1 | null = null;

    const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      if (!init || !init.method || init.method === 'GET') {
        return new Response(
          JSON.stringify({
            ok: true,
            updatedAt: '2026-12-26T09:00:00.000Z',
            payload: initialServer,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      putAttempts++;
      const body = JSON.parse(String(init.body || '{}')) as {
        payload: WordNestBackupV1;
        expectedUpdatedAt?: string | null;
      };
      expectedSeen.push(body.expectedUpdatedAt);

      if (putAttempts === 1) {
        // Simulate Device B winning the race right before Device A's PUT arrived
        return new Response(
          JSON.stringify({
            error: 'Dữ liệu trên máy chủ vừa được thiết bị khác cập nhật.',
            conflict: true,
            updatedAt: '2026-12-26T09:00:05.000Z',
            payload: serverAfterDeviceB,
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        );
      }

      assert.equal(body.expectedUpdatedAt, '2026-12-26T09:00:05.000Z');
      finalServerPayload = body.payload;
      return new Response(
        JSON.stringify({
          ok: true,
          updatedAt: '2026-12-26T09:00:06.000Z',
          wordsCount: body.payload.words.length,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    const res = await syncAuthProgressConflictFree({
      getLocalSnapshot: () => localState,
      applyMergedLocal: (merged) => {
        localState = merged;
      },
      fetchImpl: mockFetch,
      isOnline: true,
    });

    assert.equal(res.ok, true);
    assert.equal(res.mergedRemote, true);
    assert.equal(putAttempts, 2);
    assert.deepEqual(expectedSeen, ['2026-12-26T09:00:00.000Z', '2026-12-26T09:00:05.000Z']);
    assert.ok(finalServerPayload);
    const finalWords = (finalServerPayload as WordNestBackupV1).words.map((w) => w.word).sort();
    assert.deepEqual(finalWords, ['alpha', 'beta', 'gamma']);
    assert.deepEqual(localState.words.map((w) => w.word).sort(), ['alpha', 'beta', 'gamma']);
  });

  it('T8-06: /api/auth/progress route + local_file DB enforces expectedUpdatedAt and returns 409 Conflict with latest payload', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-fix09-progress-'));
    const prevDbPath = process.env.WORDNEST_AUTH_DB_PATH;
    const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
    process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
    process.env.WORDNEST_AUTH_MODE = 'local_file';

    try {
      const learner = await authDb.dbFindUserByUsername('hocvien1');
      assert.ok(learner, 'Seeded learner hocvien1 must exist');
      const token = authDb.createSessionToken(learner);
      const authHeaders = {
        Cookie: `${authDb.SESSION_COOKIE_NAME}=${token}`,
        'Content-Type': 'application/json',
      };

      // Initial write with expectedUpdatedAt: null succeeds
      const firstPut = await progressRoute.PUT(
        new NextRequest('http://localhost:3000/api/auth/progress', {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({
            payload: makeBackup([{ id: 'w1', word: 'initial' }]),
            expectedUpdatedAt: null,
          }),
        })
      );
      assert.equal(firstPut.status, 200);
      const firstData = (await firstPut.json()) as { updatedAt: string };
      assert.ok(firstData.updatedAt);

      // Device B updates using T1 -> succeeds with T2
      const secondPut = await progressRoute.PUT(
        new NextRequest('http://localhost:3000/api/auth/progress', {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({
            payload: makeBackup([
              { id: 'w1', word: 'initial' },
              { id: 'w2', word: 'from-device-b' },
            ]),
            expectedUpdatedAt: firstData.updatedAt,
          }),
        })
      );
      assert.equal(secondPut.status, 200);
      const secondData = (await secondPut.json()) as { updatedAt: string };
      assert.notEqual(secondData.updatedAt, firstData.updatedAt);

      // Stale Device A tries to write with T1 -> rejected with 409 + latest payload & T2!
      const stalePut = await progressRoute.PUT(
        new NextRequest('http://localhost:3000/api/auth/progress', {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({
            payload: makeBackup([
              { id: 'w1', word: 'initial' },
              { id: 'w3', word: 'from-device-a' },
            ]),
            expectedUpdatedAt: firstData.updatedAt,
          }),
        })
      );
      assert.equal(stalePut.status, 409);
      const conflictData = (await stalePut.json()) as {
        conflict: boolean;
        updatedAt: string;
        payload: WordNestBackupV1;
      };
      assert.equal(conflictData.conflict, true);
      assert.equal(conflictData.updatedAt, secondData.updatedAt);
      assert.deepEqual(
        conflictData.payload.words.map((w) => w.word).sort(),
        ['from-device-b', 'initial']
      );

      // Backward compatibility: omitting expectedUpdatedAt still succeeds
      const legacyPut = await progressRoute.PUT(
        new NextRequest('http://localhost:3000/api/auth/progress', {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({
            payload: makeBackup([{ id: 'w1', word: 'legacy-client' }]),
          }),
        })
      );
      assert.equal(legacyPut.status, 200);
    } finally {
      if (prevDbPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
      else process.env.WORDNEST_AUTH_DB_PATH = prevDbPath;
      if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
      else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('T8-06: Cloudflare D1 Worker enforces atomic expectedUpdatedAt on both PUT /api/progress/:userId and PUT /public/progress', async () => {
    const { sqlite, db } = createSqliteD1Adapter();
    try {
      const workerSecret = 'test-worker-secret-fix09';
      const sessionSecret = 'test-session-secret-fix09';
      const env = {
        DB: db,
        WORKER_SECRET: workerSecret,
        SESSION_SECRET: sessionSecret,
      } as unknown as Parameters<typeof worker.fetch>[1];
      const ctx = { waitUntil: () => {} } as unknown as Parameters<typeof worker.fetch>[2];

      // Seed a learner user in SQLite for /public/progress bearer auth
      const userId = 'u_fix09';
      const passwordHash = authDb.hashPassword('WordNest@2026');
      sqlite
        .prepare(
          `INSERT INTO users (id, username, display_name, role, password_hash, disabled, must_change_password, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)`
        )
        .run(
          userId,
          'fix09user',
          'Fix 09 User',
          'learner',
          passwordHash,
          '2026-12-26T00:00:00.000Z',
          '2026-12-26T00:00:00.000Z'
        );

      // Login via /public/auth/login to obtain a real Worker bearer token
      const loginRes = await worker.fetch(
        new Request('https://worker.test/public/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'fix09user', password: 'WordNest@2026' }),
        }),
        env,
        ctx
      );
      assert.equal(loginRes.status, 200);
      const loginData = (await loginRes.json()) as { sessionToken: string };
      assert.ok(loginData.sessionToken);

      // 1. PUT /public/progress with expectedUpdatedAt: null inserts cleanly
      const pubFirst = await worker.fetch(
        new Request('https://worker.test/public/progress', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${loginData.sessionToken}`,
          },
          body: JSON.stringify({
            payload: makeBackup([{ id: 'w1', word: 'cloud-first' }]),
            expectedUpdatedAt: null,
          }),
        }),
        env,
        ctx
      );
      assert.equal(pubFirst.status, 200);
      const pubFirstData = (await pubFirst.json()) as { progress: { updatedAt: string } };
      const t1 = pubFirstData.progress.updatedAt;

      // 2. Duplicate insert with expectedUpdatedAt: null must return 409 with latest payload
      const pubDupNull = await worker.fetch(
        new Request('https://worker.test/public/progress', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${loginData.sessionToken}`,
          },
          body: JSON.stringify({
            payload: makeBackup([{ id: 'w2', word: 'race-overwrite' }]),
            expectedUpdatedAt: null,
          }),
        }),
        env,
        ctx
      );
      assert.equal(pubDupNull.status, 409);
      const dupBody = (await pubDupNull.json()) as {
        conflict: boolean;
        updatedAt: string;
        payload: WordNestBackupV1;
      };
      assert.equal(dupBody.conflict, true);
      assert.equal(dupBody.updatedAt, t1);
      assert.equal(dupBody.payload.words[0]?.word, 'cloud-first');

      // 3. Direct /api/progress/:userId atomic UPDATE with wrong expectedUpdatedAt -> 409
      const apiConflict = await worker.fetch(
        new Request(`https://worker.test/api/progress/${userId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-WordNest-Worker-Secret': workerSecret,
          },
          body: JSON.stringify({
            payloadJson: JSON.stringify(makeBackup([{ id: 'w3', word: 'stale-api' }])),
            wordsCount: 1,
            expectedUpdatedAt: '2026-01-01T00:00:00.000Z',
          }),
        }),
        env,
        ctx
      );
      assert.equal(apiConflict.status, 409);

      // 4. Direct /api/progress/:userId atomic UPDATE with matching t1 -> 200
      const apiOk = await worker.fetch(
        new Request(`https://worker.test/api/progress/${userId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-WordNest-Worker-Secret': workerSecret,
          },
          body: JSON.stringify({
            payloadJson: JSON.stringify(makeBackup([{ id: 'w4', word: 'atomic-win' }])),
            wordsCount: 1,
            expectedUpdatedAt: t1,
          }),
        }),
        env,
        ctx
      );
      assert.equal(apiOk.status, 200);
      const apiOkData = (await apiOk.json()) as { ok: boolean; updatedAt: string };
      assert.equal(apiOkData.ok, true);
      assert.notEqual(apiOkData.updatedAt, t1);
    } finally {
      sqlite.close();
    }
  });
});

describe('Fix 09: Sync Merge Enhancements & Supabase SessionStorage (T8-10)', () => {
  it('T8-10: respects tombstones for savedExamIds and examMistakes (store actions + mergeWordNestBackups)', () => {
    const store = useWordNestStore;
    store.setState({
      savedExamIds: ['single:wn-toeic-450-1-lc', 'single:wn-toeic-600-1-rc'],
      examMistakes: [
        {
          id: 'm_del_1',
          examId: 'wn-toeic-450-1-lc',
          examTitle: 'WordNest TOEIC 450 Bộ 1 LC',
          track: 'toeic_lr',
          questionId: 'q15',
          questionNumber: 15,
          prompt: 'Q15',
          userAnswer: 'A',
          correctAnswer: 'B',
          skillTags: ['part2'],
          explanationVi: 'Giải thích mẫu',
          createdAt: '2026-12-25T10:00:00.000Z',
        },
      ],
      deletedItems: [],
    });

    // User on Device A unsaves an exam and clears a mistake -> tombstones recorded
    const stillSaved = store.getState().toggleSavedExam('single:wn-toeic-450-1-lc');
    assert.equal(stillSaved, false);
    store.getState().clearExamMistake('m_del_1');

    const deviceABackup = store.getState().exportBackup();
    assert.ok(
      deviceABackup.deletedItems?.some(
        (t) => t.kind === 'saved_exam' && t.id === 'single:wn-toeic-450-1-lc'
      ),
      'Unsaving exam must record a saved_exam tombstone'
    );
    assert.ok(
      deviceABackup.deletedItems?.some(
        (t) => t.kind === 'exam_mistake' && t.key === 'wn-toeic-450-1-lc:q15'
      ),
      'Clearing mistake must record an exam_mistake tombstone'
    );

    // Stale Device B still has both items from before deletion
    const deviceBBackup: WordNestBackupV1 = {
      words: [],
      savedExamIds: ['single:wn-toeic-450-1-lc', 'single:wn-toeic-600-1-rc', 'single:wn-toeic-750-1-lc'],
      examMistakes: [
        {
          id: 'm_del_1',
          examId: 'wn-toeic-450-1-lc',
          examTitle: 'WordNest TOEIC 450 Bộ 1 LC',
          track: 'toeic_lr',
          questionId: 'q15',
          questionNumber: 15,
          prompt: 'Q15',
          userAnswer: 'A',
          correctAnswer: 'B',
          skillTags: ['part2'],
          explanationVi: 'Giải thích mẫu',
          createdAt: '2026-12-25T10:00:00.000Z',
        },
      ],
    };

    const merged = mergeWordNestBackups(deviceABackup, deviceBBackup);
    assert.deepEqual(
      merged.savedExamIds?.sort(),
      ['single:wn-toeic-600-1-rc', 'single:wn-toeic-750-1-lc']
    );
    assert.equal(merged.examMistakes?.length, 0, 'Cleared mistake must NOT resurrect from stale Device B');

    // If user later misses q15 again with a newer timestamp -> newer mistake wins & tombstone prunes
    const laterMistakeBackup: WordNestBackupV1 = {
      words: [],
      examMistakes: [
        {
          id: 'm_new_1',
          examId: 'wn-toeic-450-1-lc',
          examTitle: 'WordNest TOEIC 450 Bộ 1 LC',
          track: 'toeic_lr',
          questionId: 'q15',
          questionNumber: 15,
          prompt: 'Q15',
          userAnswer: 'C',
          correctAnswer: 'B',
          skillTags: ['part2'],
          explanationVi: 'Sai lại lần 2',
          createdAt: new Date(Date.now() + 60_000).toISOString(),
        },
      ],
    };
    const mergedLater = mergeWordNestBackups(merged, laterMistakeBackup);
    assert.equal(mergedLater.examMistakes?.length, 1);
    assert.equal(mergedLater.examMistakes?.[0]?.id, 'm_new_1');
    assert.equal(
      mergedLater.deletedItems?.some((t) => t.kind === 'exam_mistake' && t.key === 'wn-toeic-450-1-lc:q15'),
      false
    );
  });

  it('T8-10: mergeWordNestBackups honors settingsUpdatedAt & merges roadmap/placement/swGradingHistory/tours/checklist', () => {
    const local: WordNestBackupV1 = {
      words: [],
      dailyGoal: 15,
      dailyMinutes: 15,
      studyGoalTrack: 'toeic_550',
      teacherSettings: { pedagogy: 'socratic', voiceRate: 1.0 },
      settingsUpdatedAt: '2026-12-25T10:00:00.000Z',
      placementProfile: { ...SAMPLE_PLACEMENT, score: 8, takenAt: '2026-12-20T08:00:00.000Z' },
      roadmapProgress: {
        currentWeekByTrack: { toeic_750: 2 },
        completedWeeksByTrack: { toeic_750: [1] },
        dailyCompletedByDate: { '2026-12-26': ['vocab'] },
      },
      swGradingHistory: [SAMPLE_SW_ITEM],
      seenTours: { home_v1: true, exam_v1: false },
      starterChecklistDismissed: false,
    };

    const remote: WordNestBackupV1 = {
      words: [],
      dailyGoal: 40,
      dailyMinutes: 45,
      studyGoalTrack: 'toeic_900',
      teacherSettings: { pedagogy: 'direct', companionLevel: 'active' },
      settingsUpdatedAt: '2026-12-26T12:00:00.000Z',
      placementProfile: { ...SAMPLE_PLACEMENT, score: 14, takenAt: '2026-12-26T10:00:00.000Z' },
      roadmapProgress: {
        currentWeekByTrack: { toeic_750: 5, toeic_900: 2 },
        completedWeeksByTrack: { toeic_750: [2, 3], toeic_900: [1] },
        dailyCompletedByDate: { '2026-12-26': ['exam', 'listening'] },
      },
      swGradingHistory: [
        { ...SAMPLE_SW_ITEM, id: 'sw_2', createdAt: '2026-12-26T11:00:00.000Z' },
      ],
      seenTours: { exam_v1: true, vocab_v1: true },
      starterChecklistDismissed: true,
    };

    const merged = mergeWordNestBackups(local, remote);
    // Remote had newer settingsUpdatedAt -> remote settings win while retaining non-conflicting local fields
    assert.equal(merged.dailyGoal, 40);
    assert.equal(merged.dailyMinutes, 45);
    assert.equal(merged.studyGoalTrack, 'toeic_900');
    assert.equal(merged.teacherSettings?.pedagogy, 'direct');
    assert.equal(merged.teacherSettings?.voiceRate, 1.0);
    assert.equal(merged.teacherSettings?.companionLevel, 'active');
    assert.equal(merged.settingsUpdatedAt, '2026-12-26T12:00:00.000Z');

    // Placement takes newer takenAt
    assert.equal(merged.placementProfile?.score, 14);
    // Roadmap merges max currentWeek and unions completedWeeks & dailyCompleted
    assert.equal(merged.roadmapProgress?.currentWeekByTrack.toeic_750, 5);
    assert.equal(merged.roadmapProgress?.currentWeekByTrack.toeic_900, 2);
    assert.deepEqual(merged.roadmapProgress?.completedWeeksByTrack.toeic_750, [1, 2, 3]);
    assert.deepEqual(
      merged.roadmapProgress?.dailyCompletedByDate['2026-12-26']?.sort(),
      ['exam', 'listening', 'vocab']
    );
    // swGradingHistory dedups and sorts newest first
    assert.deepEqual(
      merged.swGradingHistory?.map((x) => x.id),
      ['sw_2', 'sw_1']
    );
    // seenTours & starterChecklistDismissed OR boolean
    assert.deepEqual(merged.seenTours, { home_v1: true, exam_v1: true, vocab_v1: true });
    assert.equal(merged.starterChecklistDismissed, true);
  });

  it('T8-10: cloud-sync stores rotated Supabase tokens in sessionStorage (NOT localStorage) and cleans legacy localStorage key', async () => {
    const lsMap = new Map<string, string>([['wordnest-auth-rotated-v1', '{"legacy":true}']]);
    const ssMap = new Map<string, string>();
    const makeWebStorage = (map: Map<string, string>) => ({
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
    });

    const prevWindow = (globalThis as { window?: unknown }).window;
    const prevFetch = globalThis.fetch;
    (globalThis as { window?: unknown }).window = {
      localStorage: makeWebStorage(lsMap),
      sessionStorage: makeWebStorage(ssMap),
    };

    let pushCount = 0;
    globalThis.fetch = (async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes('/rest/v1/wordnest_user_sync')) {
        pushCount++;
        if (pushCount === 1) {
          return new Response(JSON.stringify({ message: 'JWT expired' }), { status: 401 });
        }
        return new Response('', { status: 201 });
      }
      if (u.includes('/auth/v1/token?grant_type=refresh_token')) {
        return new Response(
          JSON.stringify({
            access_token: 'new-access-token-fix09',
            refresh_token: 'new-refresh-token-fix09',
            user: { id: 'uid-1', email: 'test@wordnest.vn' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    }) as unknown as typeof fetch;

    try {
      const res = await cloudSync.pushToSupabase(
        {
          enabled: true,
          authMode: 'account',
          supabaseUrl: 'https://demo.supabase.co',
          supabaseAnonKey: 'anon-key-demo',
          syncCode: '',
          userId: 'uid-1',
          accessToken: 'expired-access-token',
          refreshToken: 'old-refresh-token-fix09',
          lastSyncedAt: null,
        },
        makeBackup([{ id: 'w1', word: 'secure' }])
      );

      assert.equal(res.ok, true);
      assert.equal(res.refreshedAuth?.accessToken, 'new-access-token-fix09');
      assert.equal(
        lsMap.has('wordnest-auth-rotated-v1'),
        false,
        'Rotated token must NOT be persisted in localStorage and legacy key must be cleaned'
      );
      assert.equal(
        ssMap.has('wordnest-auth-rotated-v1'),
        true,
        'Rotated token must be stored ephemerally in sessionStorage'
      );
    } finally {
      globalThis.fetch = prevFetch;
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });
});
