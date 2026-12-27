import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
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
    if (
      url.startsWith('file://') &&
      (url.endsWith('.ts') || url.endsWith('.tsx')) &&
      (url.includes('/src/components/') ||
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
          jsx: ts.JsxEmit.ReactJSX,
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

const { syncTwoWayWithSupabase } = (await import(
  '../src/lib/cloud-sync.ts'
)) as typeof import('../src/lib/cloud-sync.ts');
const {
  mergeArcadeSync,
  mergeWordNestBackups,
} = (await import('../src/lib/sync-merge.ts')) as typeof import('../src/lib/sync-merge.ts');
const {
  clearExamDraft,
  exportExamDraftTombstones,
  exportExamDraftsMap,
  saveExamDraft,
  SIDECAR_DATA_CHANGED_EVENT,
} = (await import(
  '../src/lib/exam-draft-storage.ts'
)) as typeof import('../src/lib/exam-draft-storage.ts');
const {
  recordArcadeScore,
  recordArcadeSessionProgress,
} = (await import('../src/lib/vocab-arcade.ts')) as typeof import('../src/lib/vocab-arcade.ts');
const {
  exportSwDraftsMap,
  saveSwDraft,
  SW_DRAFT_SYNC_MAX_CHARS,
  SW_DRAFT_SYNC_MAX_ENTRIES,
} = (await import('../src/lib/sw-draft-storage.ts')) as typeof import('../src/lib/sw-draft-storage.ts');
const { recordSeenBankQuestionIds } = (await import(
  '../src/lib/custom-bank-history.ts'
)) as typeof import('../src/lib/custom-bank-history.ts');
const {
  readOfflineSyncMeta,
} = (await import(
  '../src/lib/offline-sync-queue.ts'
)) as typeof import('../src/lib/offline-sync-queue.ts');
const {
  createAuthProgressSyncController,
  hasLearningDataChanged,
  hydrateUserProgressWithIsolation,
} = (await import(
  '../src/components/shell/useCloudAuthSync.ts'
)) as typeof import('../src/components/shell/useCloudAuthSync.ts');
const { useWordNestStore } = (await import(
  '../src/store/useWordNestStore.ts'
)) as typeof import('../src/store/useWordNestStore.ts');
const { dbSaveUserProgress } = (await import(
  '../src/lib/auth/auth-progress.server.ts'
)) as typeof import('../src/lib/auth/auth-progress.server.ts');
const {
  PROVISIONAL_MAX_PROGRESS_BYTES,
  ProgressPayloadTooLargeError,
  invalidateLocalAuthDbCache,
  summarizeProgressPayload,
} = (await import(
  '../src/lib/auth/auth-storage.server.ts'
)) as typeof import('../src/lib/auth/auth-storage.server.ts');
const { ProgressConflictError } = (await import(
  '../src/lib/auth/auth-types.ts'
)) as typeof import('../src/lib/auth/auth-types.ts');
import type { CloudSyncConfig, WordNestBackupV1 } from '../src/types/wordnest.ts';

function makeWordBackup(words: string[]): WordNestBackupV1 {
  return {
    version: '2.8.2',
    exportedAt: '2026-12-27T10:00:00.000Z',
    words: words.map((w, i) => ({
      id: `w_${w}_${i}`,
      word: w,
      phonetic: '',
      meaning: `Nghĩa ${w}`,
      example: '',
      type: 'noun' as const,
      category: 'TOEIC',
      level: 'medium' as const,
      mastery: 1,
      known: 1,
      seen: 1,
      folderIds: [],
      addedAt: '2026-12-27',
      updatedAt: '2026-12-27T10:00:00.000Z',
    })),
    folders: [],
    trash: [],
    deletedItems: [],
  };
}

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    storage: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
    },
  };
}

describe('MR-07: Client & Server Progress CAS', () => {
  it('hydrateUserProgressWithIsolation sends expectedUpdatedAt via CAS sync (never raw PUT) and auth-progress.server warns on non-CAS legacy write', async () => {
    const ls = makeMemoryStorage();
    const putBodies: Array<Record<string, unknown>> = [];

    useWordNestStore.setState({
      words: makeWordBackup(['local_legacy']).words as never[],
    });

    await hydrateUserProgressWithIsolation({
      user: {
        id: 'u_cas_1',
        username: 'cas_user',
        displayName: 'CAS User',
        role: 'learner',
        disabled: false,
        mustChangePassword: false,
        totpEnabled: false,
        totpRecoveryCount: 0,
        email: 'cas@wordnest.vn',
        emailVerified: true,
        googleSub: null,
        planTier: 'free',
        planExpiresAt: null,
        clubName: null,
        createdAt: '2026-12-27T00:00:00.000Z',
        updatedAt: '2026-12-27T00:00:00.000Z',
        lastLoginAt: null,
      },
      storage: ls.storage,
      applyRemoteBackup: (payload, mode) => {
        useWordNestStore.getState().importBackup(payload, mode);
      },
      fetchImpl: (async (_url: string | URL | Request, init?: RequestInit) => {
        if (init?.method === 'PUT') {
          const parsed = JSON.parse(String(init.body || '{}')) as Record<string, unknown>;
          putBodies.push(parsed);
          return new Response(
            JSON.stringify({ ok: true, updatedAt: '2026-12-27T10:05:00.000Z', wordsCount: 1, examsCount: 0 }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify({ ok: true, updatedAt: null, payload: null }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as typeof fetch,
    });

    assert.equal(putBodies.length, 1);
    assert.equal(
      Object.prototype.hasOwnProperty.call(putBodies[0], 'expectedUpdatedAt'),
      true,
      'First-upgrade migration MUST send expectedUpdatedAt (CAS)'
    );
    assert.equal(putBodies[0].expectedUpdatedAt, null);

    // Server-side CAS + soft warning on legacy non-CAS call
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-cas-srv-'));
    const prevDbPath = process.env.WORDNEST_AUTH_DB_PATH;
    const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
    const prevCloudUrl = process.env.WORDNEST_CLOUD_URL;
    const prevD1Url = process.env.WORDNEST_D1_WORKER_URL;
    const prevWarn = console.warn;
    const warnings: string[] = [];

    try {
      process.env.WORDNEST_AUTH_MODE = 'local_file';
      process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
      delete process.env.WORDNEST_CLOUD_URL;
      delete process.env.WORDNEST_D1_WORKER_URL;
      invalidateLocalAuthDbCache();
      console.warn = (...args: unknown[]) => {
        warnings.push(args.map(String).join(' '));
      };

      const saved1 = await dbSaveUserProgress({
        userId: 'usr_learner_1',
        payload: makeWordBackup(['alpha']),
        expectedUpdatedAt: null,
      });
      assert.equal(warnings.length, 0, 'CAS call with expectedUpdatedAt must NOT log warning');

      // Mismatched expectedUpdatedAt -> throws ProgressConflictError (409)
      await assert.rejects(
        () =>
          dbSaveUserProgress({
            userId: 'usr_learner_1',
            payload: makeWordBackup(['stale']),
            expectedUpdatedAt: '2026-01-01T00:00:00.000Z',
          }),
        (err: unknown) => err instanceof ProgressConflictError && err.status === 409
      );

      // Legacy caller without expectedUpdatedAt -> still succeeds while emitting soft warning
      const savedLegacy = await dbSaveUserProgress({
        userId: 'usr_learner_1',
        payload: makeWordBackup(['alpha', 'legacy_ok']),
      });
      assert.equal(savedLegacy.wordsCount, 2);
      assert.ok(
        warnings.some((w) => w.includes('expectedUpdatedAt omitted')),
        'Legacy non-CAS write must emit soft warning'
      );
      assert.notEqual(savedLegacy.updatedAt, saved1.updatedAt);
    } finally {
      console.warn = prevWarn;
      invalidateLocalAuthDbCache();
      if (prevDbPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
      else process.env.WORDNEST_AUTH_DB_PATH = prevDbPath;
      if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
      else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
      if (prevCloudUrl === undefined) delete process.env.WORDNEST_CLOUD_URL;
      else process.env.WORDNEST_CLOUD_URL = prevCloudUrl;
      if (prevD1Url === undefined) delete process.env.WORDNEST_D1_WORKER_URL;
      else process.env.WORDNEST_D1_WORKER_URL = prevD1Url;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('MR-08: Supabase Two-Way Sync CAS (PATCH + return=representation & POST ignore-duplicates)', () => {
  const baseCfg: CloudSyncConfig = {
    enabled: true,
    autoSync: true,
    authMode: 'account',
    supabaseUrl: 'https://demo.supabase.co',
    supabaseAnonKey: 'anon-key',
    syncCode: '',
    userId: 'uid_supa_1',
    accessToken: 'jwt_valid',
    refreshToken: 'ref_valid',
    lastSyncedAt: null,
  };

  it('uses PATCH with user_id & updated_at CAS filter + Prefer: return=representation, retries on 0-row conflict, and preserves both devices words', async () => {
    const prevFetch = globalThis.fetch;
    const requests: Array<{ url: string; method: string; prefer: string | null }> = [];
    let pullNum = 0;
    let patchNum = 0;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = (init?.method || 'GET').toUpperCase();
      const headers = new Headers(init?.headers);
      requests.push({ url, method, prefer: headers.get('Prefer') });

      if (method === 'GET') {
        pullNum += 1;
        if (pullNum === 1) {
          return new Response(
            JSON.stringify([
              { payload: makeWordBackup(['remote_v1']), updated_at: '2026-12-27T10:00:00.000Z' },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify([
            { payload: makeWordBackup(['remote_v1', 'remote_v2_concurrent']), updated_at: '2026-12-27T10:01:00.000Z' },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (method === 'PATCH') {
        patchNum += 1;
        if (patchNum === 1) {
          // Simulate concurrent update by another device -> 0 rows matched updated_at=eq.T1
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        const body = JSON.parse(String(init?.body || '{}')) as { updated_at: string };
        return new Response(JSON.stringify([{ updated_at: body.updated_at }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      throw new Error(`Unexpected ${method} ${url}`);
    }) as typeof fetch;

    try {
      const res = await syncTwoWayWithSupabase(baseCfg, makeWordBackup(['local_device_word']));
      assert.equal(res.ok, true);
      assert.equal(pullNum, 2, 'Must re-pull after 0-row CAS conflict');
      assert.equal(patchNum, 2, 'Must retry PATCH with updated CAS timestamp');

      const patchReqs = requests.filter((r) => r.method === 'PATCH');
      assert.match(patchReqs[0].url, /user_id=eq\.uid_supa_1&updated_at=eq\.2026-12-27T10%3A00%3A00\.000Z/);
      assert.equal(patchReqs[0].prefer, 'return=representation');
      assert.match(patchReqs[1].url, /user_id=eq\.uid_supa_1&updated_at=eq\.2026-12-27T10%3A01%3A00\.000Z/);

      const mergedWords = (res.mergedPayload?.words || []).map((w) => w.word).sort();
      assert.deepEqual(mergedWords, ['local_device_word', 'remote_v1', 'remote_v2_concurrent']);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  it('uses POST with Prefer: resolution=ignore-duplicates ONLY when pullRes.notFound is true', async () => {
    const prevFetch = globalThis.fetch;
    const seen: Array<{ method: string; prefer: string | null }> = [];

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const method = (init?.method || 'GET').toUpperCase();
      const headers = new Headers(init?.headers);
      seen.push({ method, prefer: headers.get('Prefer') });

      if (method === 'GET') {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (method === 'POST') {
        const body = JSON.parse(String(init?.body || '{}')) as { updated_at: string };
        return new Response(JSON.stringify([{ updated_at: body.updated_at }]), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected method ${method}`);
    }) as typeof fetch;

    try {
      const res = await syncTwoWayWithSupabase(baseCfg, makeWordBackup(['first_ever']));
      assert.equal(res.ok, true);
      const postCall = seen.find((s) => s.method === 'POST');
      assert.ok(postCall, 'Must use POST on initial insert when notFound');
      assert.ok(
        postCall.prefer?.includes('resolution=ignore-duplicates'),
        'Initial insert POST must use Prefer: resolution=ignore-duplicates'
      );
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});

describe('MR-09: Sync Serialization, Monotonic localMutationSeq & Synchronous isApplyingRemote', () => {
  it('serializes concurrent sync calls, preserves pendingMutations > 0 on in-flight edits, and triggers immediate follow-up sync', async () => {
    const mem = makeMemoryStorage();
    let activePuts = 0;
    let maxConcurrentPuts = 0;
    let putCount = 0;
    let serverUpdatedAt: string | null = null;
    let localWords = ['w1'];

    let releaseFirstPut!: () => void;
    const firstPutGate = new Promise<void>((r) => {
      releaseFirstPut = r;
    });
    let firstPutStartedResolve!: () => void;
    const firstPutStarted = new Promise<void>((r) => {
      firstPutStartedResolve = r;
    });

    const controller = createAuthProgressSyncController({
      isEligible: () => true,
      isOnline: () => true,
      storage: mem.storage,
      getLocalSnapshot: () => makeWordBackup(localWords),
      applyMergedLocal: (merged) => {
        localWords = merged.words.map((w) => String(w.word));
      },
      fetchImpl: (async (_url: string | URL | Request, init?: RequestInit) => {
        const method = (init?.method || 'GET').toUpperCase();
        if (method === 'GET') {
          return new Response(
            JSON.stringify({ ok: true, updatedAt: serverUpdatedAt, payload: null }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        putCount += 1;
        activePuts += 1;
        maxConcurrentPuts = Math.max(maxConcurrentPuts, activePuts);
        if (putCount === 1) {
          firstPutStartedResolve();
          await firstPutGate;
        }
        activePuts -= 1;
        serverUpdatedAt = `2026-12-27T10:00:0${putCount}.000Z`;
        return new Response(
          JSON.stringify({ ok: true, updatedAt: serverUpdatedAt, wordsCount: localWords.length, examsCount: 0 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch,
    });

    controller.noteLocalMutation();
    const sync1Promise = controller.runSync();
    await firstPutStarted;

    // Edit happens WHILE PUT #1 is in-flight!
    localWords = ['w1', 'w2_during_inflight_put'];
    const midMeta = controller.noteLocalMutation();
    assert.ok(midMeta.pendingMutations >= 2);

    // Trigger a concurrent runSync() while PUT #1 is still running -> must NOT overlap!
    const sync2Promise = controller.runSync();

    // Release PUT #1
    releaseFirstPut();
    await Promise.all([sync1Promise, sync2Promise]);

    assert.equal(maxConcurrentPuts, 1, 'PUT requests MUST be strictly serialized (single-flight)');
    assert.equal(putCount, 2, 'In-flight edit MUST trigger an immediate follow-up sync PUT #2');
    assert.equal(
      readOfflineSyncMeta(mem.storage).pendingMutations,
      0,
      'pendingMutations drops to 0 only after follow-up sync completes'
    );

    // Synchronous isApplyingRemote guard is NEVER sticky even if callback throws or does 0 changes
    assert.equal(controller.isApplyingRemote(), false);
    assert.throws(() => {
      controller.runWithRemoteGuard(() => {
        assert.equal(controller.isApplyingRemote(), true);
        throw new Error('boom');
      });
    }, /boom/);
    assert.equal(controller.isApplyingRemote(), false, 'isApplyingRemote must reset in finally');
  });
});

describe('MR-11, MR-12, MR-13 & MR-15: Arcade Merge, Draft Tombstones, Auto-Sync Triggers & 900KB Cap', () => {
  it('MR-11: mergeArcadeSync merges real fields (xp, coins, daily, gamesPlayed, lastPlayedAt) and removes phantom fields', () => {
    const mergedSameDay = mergeArcadeSync(
      {
        profile: {
          xp: 120,
          coins: 50,
          totalGamesPlayed: 99,
          bestComboEver: 88,
          daily: {
            date: '2026-12-27',
            gamesPlayed: 2,
            maxCombo: 4,
            correctWords: 10,
            claimedIds: ['q_play2'],
          },
        },
        scoreBoard: {
          wordle: {
            bestScore: 500,
            bestStreak: 6,
            gamesPlayed: 7,
            plays: 99,
            lastPlayedAt: '2026-12-27T08:00:00.000Z',
          },
        },
      },
      {
        profile: {
          xp: 180,
          coins: 40,
          daily: {
            date: '2026-12-27',
            gamesPlayed: 1,
            maxCombo: 7,
            correctWords: 16,
            claimedIds: ['q_combo5', 'q_words15'],
          },
        },
        scoreBoard: {
          wordle: {
            bestScore: 420,
            bestStreak: 9,
            gamesPlayed: 11,
            lastPlayedAt: '2026-12-27T11:30:00.000Z',
          },
        },
      }
    );

    assert.equal(mergedSameDay?.profile?.xp, 180);
    assert.equal(mergedSameDay?.profile?.coins, 50);
    assert.equal('totalGamesPlayed' in (mergedSameDay?.profile || {}), false);
    assert.equal('bestComboEver' in (mergedSameDay?.profile || {}), false);
    const daily = mergedSameDay?.profile?.daily as {
      date: string;
      gamesPlayed: number;
      maxCombo: number;
      correctWords: number;
      claimedIds: string[];
    };
    assert.equal(daily.date, '2026-12-27');
    assert.equal(daily.gamesPlayed, 2);
    assert.equal(daily.maxCombo, 7);
    assert.equal(daily.correctWords, 16);
    assert.deepEqual(daily.claimedIds.sort(), ['q_combo5', 'q_play2', 'q_words15']);

    const wordle = mergedSameDay?.scoreBoard?.wordle;
    assert.equal(wordle?.bestScore, 500);
    assert.equal(wordle?.bestStreak, 9);
    assert.equal(wordle?.gamesPlayed, 11);
    assert.equal(wordle?.lastPlayedAt, '2026-12-27T11:30:00.000Z');
    assert.equal('plays' in (wordle || {}), false);

    // Different daily dates -> newer date wins cleanly
    const mergedNewerDay = mergeArcadeSync(
      { profile: { xp: 10, coins: 5, daily: { date: '2026-12-26', gamesPlayed: 9, maxCombo: 9, correctWords: 30, claimedIds: ['q_play2'] } } },
      { profile: { xp: 20, coins: 8, daily: { date: '2026-12-27', gamesPlayed: 1, maxCombo: 2, correctWords: 3, claimedIds: [] } } }
    );
    assert.equal((mergedNewerDay?.profile?.daily as { date: string }).date, '2026-12-27');
    assert.equal((mergedNewerDay?.profile?.daily as { gamesPlayed: number }).gamesPlayed, 1);
  });

  it('MR-12: examDraftDeletedAt tombstones and examHistory completion suppress deleted/submitted drafts on merge', () => {
    const ls = makeMemoryStorage();
    saveExamDraft(
      {
        examId: 'toeic-ai-450-t1-rc',
        examTitle: 'TOEIC 450 RC',
        mode: 'mock',
        answers: { '101': 'A' },
        flagged: {},
        qIndex: 1,
        remainingSec: 4000,
        totalQuestions: 100,
      },
      ls.storage
    );
    clearExamDraft('toeic-ai-450-t1-rc', ls.storage, { deletedAt: '2026-12-27T12:00:00.000Z' });
    assert.deepEqual(exportExamDraftsMap(ls.storage), {});
    assert.equal(
      exportExamDraftTombstones(ls.storage)['toeic-ai-450-t1-rc'],
      '2026-12-27T12:00:00.000Z'
    );

    const merged = mergeWordNestBackups(
      {
        words: [],
        examDraftDeletedAt: { 'toeic-ai-450-t1-rc': '2026-12-27T12:00:00.000Z' },
        examHistory: [
          {
            id: 'att_submitted',
            examId: 'toeic-ai-600-t1-lc',
            examTitle: 'TOEIC 600 LC',
            track: 'toeic_lr',
            mode: 'mock',
            correctCount: 80,
            totalCount: 100,
            scoreLabel: '400',
            numericScore: 400,
            durationSec: 2500,
            skillBreakdown: {},
            completedAt: '2026-12-27T11:00:00.000Z',
          },
        ],
      },
      {
        words: [],
        examDrafts: {
          'toeic-ai-450-t1-rc': {
            examId: 'toeic-ai-450-t1-rc',
            updatedAt: '2026-12-27T10:00:00.000Z', // older than tombstone -> MUST NOT resurrect
          },
          'toeic-ai-600-t1-lc': {
            examId: 'toeic-ai-600-t1-lc',
            updatedAt: '2026-12-27T10:30:00.000Z', // older than completedAt -> MUST NOT resurrect
          },
          'toeic-ai-750-t1-rc': {
            examId: 'toeic-ai-750-t1-rc',
            updatedAt: '2026-12-27T13:00:00.000Z', // active newer draft -> MUST survive
          },
        },
      }
    );

    assert.equal(merged.examDrafts?.['toeic-ai-450-t1-rc'], undefined, 'Tombstoned draft must not resurrect');
    assert.equal(merged.examDrafts?.['toeic-ai-600-t1-lc'], undefined, 'Submitted exam draft must not resurrect');
    assert.ok(merged.examDrafts?.['toeic-ai-750-t1-rc'], 'Unrelated active draft must survive');
  });

  it('MR-13: detects all 7 missing Zustand keys, dispatches sidecar events, and syncs capped swPromptDrafts + customBankHistory', () => {
    const baseState = useWordNestStore.getState();
    const sevenKeys = [
      ['swGradingHistory', [...baseState.swGradingHistory]],
      ['savedExamIds', [...baseState.savedExamIds, 'e1']],
      ['teacherSettings', { ...baseState.teacherSettings }],
      ['studyGoalTrack', 'toeic_900'],
      ['dailyMinutes', 45],
      ['seenTours', { home_v1: true }],
      ['starterChecklistDismissed', !baseState.starterChecklistDismissed],
    ] as const;

    for (const [key, nextVal] of sevenKeys) {
      const nextState = { ...baseState, [key]: nextVal };
      assert.equal(
        hasLearningDataChanged(nextState, baseState),
        true,
        `hasLearningDataChanged MUST detect changes to "${key}"`
      );
    }

    // Sidecar DOM events & capped export/merge
    const ls = makeMemoryStorage();
    const events: string[] = [];
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: ls.storage,
      dispatchEvent: (ev: { type?: string; detail?: { source?: string } }) => {
        if (ev?.type === SIDECAR_DATA_CHANGED_EVENT) {
          events.push(String(ev.detail?.source || 'unknown'));
        }
        return true;
      },
    };

    try {
      saveExamDraft({
        examId: 'toeic-ai-450-t1-lc',
        examTitle: 'Test',
        mode: 'tutor',
        answers: { '1': 'A' },
        flagged: {},
        qIndex: 0,
        remainingSec: 2700,
        totalQuestions: 100,
      });
      recordArcadeScore('wordle', 250, 3);
      recordArcadeSessionProgress(250, 3);
      for (let i = 0; i < 25; i++) {
        saveSwDraft('writing', `p_${i}`, 'x'.repeat(SW_DRAFT_SYNC_MAX_CHARS + 500));
      }
      recordSeenBankQuestionIds(['cb_1', 'cb_2', 'cb_3']);

      assert.ok(events.includes('exam-draft'), 'exam-draft-storage must emit sidecar change event');
      assert.ok(events.includes('vocab-arcade'), 'vocab-arcade must emit sidecar change event');
      assert.ok(events.includes('sw-draft'), 'sw-draft-storage must emit sidecar change event');
      assert.ok(events.includes('custom-bank-history'), 'custom-bank-history must emit sidecar change event');

      const cappedSw = exportSwDraftsMap();
      assert.equal(Object.keys(cappedSw).length, SW_DRAFT_SYNC_MAX_ENTRIES);
      for (const rec of Object.values(cappedSw)) {
        assert.ok(rec.text.length <= SW_DRAFT_SYNC_MAX_CHARS);
      }

      const backup = useWordNestStore.getState().exportBackup() as {
        swPromptDrafts?: Record<string, unknown>;
        customBankHistory?: { recentIds: string[]; sessionsCompleted: number };
      };
      assert.equal(Object.keys(backup.swPromptDrafts || {}).length, SW_DRAFT_SYNC_MAX_ENTRIES);
      assert.deepEqual(backup.customBankHistory?.recentIds, ['cb_1', 'cb_2', 'cb_3']);
    } finally {
      if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
      else (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it('MR-15: enforces provisional 900 KB cap with typed ProgressPayloadTooLargeError (code PAYLOAD_TOO_LARGE, status 413)', () => {
    assert.equal(PROVISIONAL_MAX_PROGRESS_BYTES, 900 * 1024);

    // Payload safely under 900 KB passes
    const okSummary = summarizeProgressPayload({ words: [], note: 'a'.repeat(10_000) });
    assert.ok(okSummary.payloadBytes < PROVISIONAL_MAX_PROGRESS_BYTES);

    // Payload exceeding 900 KB throws typed 413 PAYLOAD_TOO_LARGE error
    const oversized = { words: [], blob: 'z'.repeat(920 * 1024) };
    assert.throws(
      () => summarizeProgressPayload(oversized),
      (err: unknown) =>
        err instanceof ProgressPayloadTooLargeError &&
        err.code === 'PAYLOAD_TOO_LARGE' &&
        err.status === 413 &&
        err.maxBytes === 900 * 1024 &&
        err.payloadBytes > 900 * 1024
    );
  });
});
