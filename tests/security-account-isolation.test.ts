import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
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

const { useWordNestStore } = (await import(
  '../src/store/useWordNestStore.ts'
)) as typeof import('../src/store/useWordNestStore.ts');
const {
  CLIENT_SECRETS_STORAGE_KEY,
  SESSION_SECRETS_STORAGE_KEY,
  readClientSecrets,
  writeClientSecrets,
} = (await import('../src/store/secret-storage.ts')) as typeof import('../src/store/secret-storage.ts');
const {
  STATIC_EXAM_EXPLANATIONS,
  registerStaticExamExplanations,
} = (await import(
  '../src/lib/exam-static-explanations.ts'
)) as typeof import('../src/lib/exam-static-explanations.ts');
const {
  LAST_AUTH_UID_STORAGE_KEY,
  PENDING_EXAM_GRADES_STORAGE_KEY,
  executeBoundedLogout,
  hydrateUserProgressWithIsolation,
  purgeLocalUserSessionData,
} = (await import(
  '../src/components/shell/useCloudAuthSync.ts'
)) as typeof import('../src/components/shell/useCloudAuthSync.ts');
const { DEFAULT_TEACHER_SETTINGS } = (await import(
  '../src/lib/teacher-defaults.ts'
)) as typeof import('../src/lib/teacher-defaults.ts');
import type { PublicAuthUser } from '../src/lib/auth/auth-types.ts';

function createMemoryWebStorage() {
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

function makeUser(id: string, username: string): PublicAuthUser {
  const now = '2026-12-27T10:00:00.000Z';
  return {
    id,
    username,
    displayName: `User ${username}`,
    role: 'learner',
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpRecoveryCount: 0,
    email: `${username}@wordnest.vn`,
    emailVerified: true,
    googleSub: null,
    planTier: 'pro',
    planExpiresAt: '2027-12-27T10:00:00.000Z',
    clubName: null,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };
}

function installBrowserEnvironment() {
  const ls = createMemoryWebStorage();
  const ss = createMemoryWebStorage();
  const swMessages: unknown[] = [];
  const desktopRemovedStorageKeys: string[] = [];
  const desktopRemovedPdfIds: string[] = [];

  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  const fakeWindow = {
    localStorage: ls.storage,
    sessionStorage: ss.storage,
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
    wordnestDesktop: {
      storage: {
        getItemSync: () => null,
        setItem: async () => true,
        setItemSync: () => true,
        removeItem: async (k: string) => {
          desktopRemovedStorageKeys.push(k);
        },
      },
      pdfExams: {
        list: async () => [{ id: 'pdf_user_a', pdfStorageId: 'blob_user_a' }],
        remove: async (id: string) => {
          desktopRemovedPdfIds.push(id);
        },
      },
    },
  };

  (globalThis as { window?: unknown }).window = fakeWindow;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      onLine: true,
      serviceWorker: {
        controller: {
          postMessage: (msg: unknown, transfer?: unknown[]) => {
            swMessages.push(msg);
            const port = Array.isArray(transfer) ? (transfer[0] as { postMessage?: (d: unknown) => void }) : null;
            if (port && typeof port.postMessage === 'function') {
              port.postMessage({ ok: true, type: 'CLEAR_USER_CACHES_DONE' });
            }
          },
        },
        getRegistration: async () => ({
          active: {
            postMessage: (msg: unknown, transfer?: unknown[]) => {
              swMessages.push(msg);
              const port = Array.isArray(transfer) ? (transfer[0] as { postMessage?: (d: unknown) => void }) : null;
              if (port && typeof port.postMessage === 'function') {
                port.postMessage({ ok: true, type: 'CLEAR_USER_CACHES_DONE' });
              }
            },
          },
        }),
      },
    },
  });

  return {
    ls,
    ss,
    swMessages,
    desktopRemovedStorageKeys,
    desktopRemovedPdfIds,
    restore: () => {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
      if (prevNavigator) {
        Object.defineProperty(globalThis, 'navigator', prevNavigator);
      } else {
        delete (globalThis as { navigator?: unknown }).navigator;
      }
    },
  };
}

function seedDirtyUserAState(lsMap: Map<string, string>, ssMap: Map<string, string>) {
  useWordNestStore.setState({
    words: [
      {
        id: 'w_user_a',
        word: 'confidential',
        phonetic: '/ˌkɒn.fɪˈden.ʃəl/',
        meaning: 'bảo mật',
        example: 'Confidential data.',
        type: 'adj',
        category: 'Business',
        level: 'hard',
        mastery: 3,
        known: 10,
        seen: 10,
        folderIds: ['f_a'],
        addedAt: '2026-12-27',
        updatedAt: '2026-12-27T10:00:00.000Z',
      },
    ],
    folders: [{ id: 'f_a', name: 'Private A', createdAt: '2026-12-27T10:00:00.000Z' }],
    dailyGoal: 45,
    studyGoalTrack: 'ielts_65',
    dailyMinutes: 45,
    placementProfile: {
      score: 14,
      total: 15,
      listeningCorrect: 5,
      listeningTotal: 5,
      vocabCorrect: 5,
      vocabTotal: 5,
      grammarCorrect: 4,
      grammarTotal: 5,
      estimatedCefr: 'C1',
      estimatedBandLabel: 'IELTS 7.5',
      recommendedTrack: 'ielts_65',
      adviceVi: 'Giữ vững phong độ.',
      takenAt: '2026-12-27T08:00:00.000Z',
    },
    roadmapProgress: {
      currentWeekByTrack: { ielts_65: 6 },
      completedWeeksByTrack: { ielts_65: [1, 2, 3, 4, 5] },
      dailyCompletedByDate: { '2026-12-27': ['vocab', 'exam'] },
    },
    swGradingHistory: [
      {
        id: 'sw_a',
        skill: 'writing',
        promptId: 'p1',
        taskLabel: 'Task 2',
        topic: 'Tech',
        questionOrPrompt: 'Discuss.',
        userSubmission: 'User A essay',
        estimatedBand: 7.5,
        criteria: { c1Label: 'TR', c1: 7.5, c2Label: 'CC', c2: 7.5, c3Label: 'LR', c3: 7.5, c4Label: 'GRA', c4: 7.5 },
        mentorReplyVi: 'Tốt',
        createdAt: '2026-12-27T09:00:00.000Z',
      },
    ],
    savedExamIds: ['single:toeic-ai-850-t1-lc'],
    teacherSettings: { ...DEFAULT_TEACHER_SETTINGS, pedagogy: 'direct', voiceRate: 1.2 },
    seenTours: { home_v1: true, exam_v1: true },
    starterChecklistDismissed: true,
    onboardingCompleted: true,
    settingsUpdatedAt: '2026-12-27T09:30:00.000Z',
    activePlanTier: 'pro',
    cloudSync: {
      enabled: true,
      autoSync: true,
      authMode: 'account',
      supabaseUrl: 'https://user-a.supabase.co',
      supabaseAnonKey: 'anon_user_a',
      syncCode: 'SECRET-A',
      userId: 'supa_user_a',
      accessToken: 'tok_access_a',
      refreshToken: 'tok_refresh_a',
      geminiApiKey: 'AIzaUserASecretKey',
      lastSyncedAt: '2026-12-27T09:45:00.000Z',
    },
  });

  writeClientSecrets({
    geminiApiKey: 'AIzaUserASecretKey',
    supabaseAnonKey: 'anon_user_a',
    accessToken: 'tok_access_a',
    refreshToken: 'tok_refresh_a',
  });

  lsMap.set('wordnest_exam_drafts_v1', JSON.stringify({ 'toeic-1': { examId: 'toeic-1', answeredCount: 5, answers: { '1': 'A' }, updatedAt: '2026-12-27T09:00:00.000Z' } }));
  lsMap.set('wordnest_exam_draft_tombstones_v1', JSON.stringify({ 'toeic-old': '2026-12-27T08:00:00.000Z' }));
  lsMap.set(PENDING_EXAM_GRADES_STORAGE_KEY, JSON.stringify([{ attemptId: 'att_1', examId: 'toeic-ai-600-t1-rc' }]));
  lsMap.set('wordnest_sw_prompt_drafts_v1', JSON.stringify({ 'writing:p1': { skill: 'writing', promptId: 'p1', text: 'Private draft A', updatedAt: '2026-12-27T09:00:00.000Z' } }));
  lsMap.set('wordnest-arcade-profile-v1', JSON.stringify({ xp: 999, coins: 500, daily: { date: '2026-12-27', gamesPlayed: 5, maxCombo: 10, correctWords: 20, claimedIds: ['q_play2'] } }));
  lsMap.set('wordnest-arcade-scores-v1', JSON.stringify({ wordle: { bestScore: 800, bestStreak: 8, gamesPlayed: 12 } }));
  lsMap.set('wn_custom_bank_seen_v1', JSON.stringify({ recentIds: ['q1', 'q2'], sessionsCompleted: 3, updatedAt: '2026-12-27T09:00:00.000Z' }));
  lsMap.set('wn_offline_sync_meta_v1', JSON.stringify({ pendingMutations: 4, lastModifiedAt: '2026-12-27T09:00:00.000Z', lastSyncedAt: null, lastError: null }));
  lsMap.set('wordnest-auth-rotated-v1', JSON.stringify({ key: 'old', result: { ok: true } }));
  ssMap.set('wordnest-auth-rotated-v1', JSON.stringify({ key: 'old', result: { ok: true } }));
  lsMap.set(LAST_AUTH_UID_STORAGE_KEY, 'user_a');

  registerStaticExamExplanations('toeic-ai-850-t1-lc', {
    16: { explanationVi: 'Paid Pro explanation for Q16' },
  });
}

describe('MR-04: Cross-Account & Logout Local Session Isolation', () => {
  it('purgeLocalUserSessionData() wipes EVERY Zustand slice, client secrets, all sidecar storage, static explanations, IDB/desktop stores, offline snapshot & SW caches', async () => {
    const env = installBrowserEnvironment();
    try {
      seedDirtyUserAState(env.ls.map, env.ss.map);

      let timersCancelled = false;
      let snapshotRevoked = false;

      await purgeLocalUserSessionData({
        cancelTimers: () => {
          timersCancelled = true;
        },
        clearLastAuthUid: true,
        revokeOfflineSnapshot: async () => {
          snapshotRevoked = true;
        },
      });

      assert.equal(timersCancelled, true, 'Pending sync timers must be cancelled');
      assert.equal(snapshotRevoked, true, 'Offline snapshot revocation must be invoked');

      // 1. Every Zustand slice reset to clean defaults
      const s = useWordNestStore.getState();
      assert.deepEqual(s.words, []);
      assert.deepEqual(s.folders, []);
      assert.equal(s.dailyGoal, 15);
      assert.equal(s.studyGoalTrack, 'toeic_550');
      assert.equal(s.dailyMinutes, 30);
      assert.equal(s.placementProfile, null);
      assert.deepEqual(s.roadmapProgress, {
        currentWeekByTrack: {},
        completedWeeksByTrack: {},
        dailyCompletedByDate: {},
      });
      assert.deepEqual(s.swGradingHistory, []);
      assert.deepEqual(s.savedExamIds, []);
      assert.deepEqual(s.teacherSettings, DEFAULT_TEACHER_SETTINGS);
      assert.deepEqual(s.seenTours, {});
      assert.equal(s.starterChecklistDismissed, false);
      assert.equal(s.onboardingCompleted, false);
      assert.equal(s.settingsUpdatedAt, undefined);
      assert.equal(s.activePlanTier, 'free');
      assert.deepEqual(s.cloudSync, {
        enabled: false,
        autoSync: false,
        supabaseUrl: '',
        supabaseAnonKey: '',
        syncCode: '',
        lastSyncedAt: null,
      });

      // 2. Client secrets cleared
      assert.deepEqual(readClientSecrets(), {});
      assert.equal(env.ls.map.has(CLIENT_SECRETS_STORAGE_KEY), false);
      assert.equal(env.ss.map.has(SESSION_SECRETS_STORAGE_KEY), false);

      // 3. All sidecar keys removed
      for (const k of [
        'wordnest_exam_drafts_v1',
        'wordnest_exam_draft_tombstones_v1',
        PENDING_EXAM_GRADES_STORAGE_KEY,
        'wordnest_sw_prompt_drafts_v1',
        'wordnest-arcade-profile-v1',
        'wordnest-arcade-scores-v1',
        'wn_custom_bank_seen_v1',
        'wn_offline_sync_meta_v1',
        'wordnest-auth-rotated-v1',
        LAST_AUTH_UID_STORAGE_KEY,
      ]) {
        assert.equal(env.ls.map.has(k), false, `localStorage key ${k} must be deleted`);
      }
      assert.equal(env.ss.map.has('wordnest-auth-rotated-v1'), false);

      // 4. In-memory static explanation cache cleared
      assert.equal(Object.keys(STATIC_EXAM_EXPLANATIONS).length, 0);

      // 5. Desktop/IDB stores cleared
      assert.ok(env.desktopRemovedStorageKeys.includes('wordnest-v2-storage'));
      assert.ok(env.desktopRemovedPdfIds.includes('pdf_user_a'));

      // 6. Service Worker received CLEAR_USER_CACHES
      assert.ok(
        env.swMessages.some(
          (m) => typeof m === 'object' && m !== null && (m as { type?: string }).type === 'CLEAR_USER_CACHES'
        ),
        'Service Worker must receive CLEAR_USER_CACHES postMessage'
      );
    } finally {
      env.restore();
    }
  });

  it('account switch (User A -> User B) purges User A BEFORE GET /api/auth/progress and never leaks User A on HTTP 500 or offline', async () => {
    const env = installBrowserEnvironment();
    try {
      // Scenario A: HTTP 500 from GET /api/auth/progress
      seedDirtyUserAState(env.ls.map, env.ss.map);
      const userB = makeUser('user_b', 'learner_b');
      let storeWordsCountWhenFetchCalled = -1;
      let lastUidWhenFetchCalled: string | null = null;

      const res500 = await hydrateUserProgressWithIsolation({
        user: userB,
        applyRemoteBackup: (payload, mode) => {
          useWordNestStore.getState().importBackup(payload, mode);
        },
        fetchImpl: (async () => {
          storeWordsCountWhenFetchCalled = useWordNestStore.getState().words.length;
          lastUidWhenFetchCalled = env.ls.storage.getItem(LAST_AUTH_UID_STORAGE_KEY);
          return new Response(JSON.stringify({ error: 'D1 temporary 500' }), { status: 500 });
        }) as typeof fetch,
      });

      assert.equal(res500.purged, true);
      assert.equal(
        storeWordsCountWhenFetchCalled,
        0,
        'User A state MUST be purged BEFORE calling GET /api/auth/progress'
      );
      assert.equal(
        lastUidWhenFetchCalled,
        'user_b',
        'wn_last_auth_uid is updated ONLY after purge completes'
      );
      assert.equal(useWordNestStore.getState().words.length, 0);
      assert.equal(env.ls.map.has('wordnest_exam_drafts_v1'), false);
      assert.deepEqual(readClientSecrets(), {});

      // Scenario B: Network offline error (fetch throws) during User A -> User C switch
      seedDirtyUserAState(env.ls.map, env.ss.map);
      const userC = makeUser('user_c', 'learner_c');

      const resOffline = await hydrateUserProgressWithIsolation({
        user: userC,
        applyRemoteBackup: (payload, mode) => {
          useWordNestStore.getState().importBackup(payload, mode);
        },
        fetchImpl: (async () => {
          throw new TypeError('Network unreachable (offline)');
        }) as typeof fetch,
      });

      assert.equal(resOffline.purged, true);
      assert.equal(useWordNestStore.getState().words.length, 0);
      assert.equal(useWordNestStore.getState().dailyGoal, 15);
      assert.equal(env.ls.map.has('wordnest-arcade-profile-v1'), false);
      assert.equal(env.ls.storage.getItem(LAST_AUTH_UID_STORAGE_KEY), 'user_c');
    } finally {
      env.restore();
    }
  });

  it('MR-10: importBackup(..., "replace") writes incoming sidecars and clears absent/empty examDrafts & arcade keys', () => {
    const env = installBrowserEnvironment();
    try {
      seedDirtyUserAState(env.ls.map, env.ss.map);

      // 1. Replace with empty backup -> MUST clear all sidecar keys
      useWordNestStore.getState().importBackup(
        {
          version: '2.8.2',
          words: [],
        },
        'replace'
      );
      assert.equal(env.ls.map.has('wordnest_exam_drafts_v1'), false);
      assert.equal(env.ls.map.has('wordnest-arcade-profile-v1'), false);
      assert.equal(env.ls.map.has('wordnest-arcade-scores-v1'), false);
      assert.equal(env.ls.map.has('wordnest_sw_prompt_drafts_v1'), false);
      assert.equal(env.ls.map.has('wn_custom_bank_seen_v1'), false);

      // 2. Replace with populated sidecars -> MUST write them cleanly
      useWordNestStore.getState().importBackup(
        {
          version: '2.8.2',
          words: [],
          examDrafts: {
            'toeic-ai-450-t1-rc': {
              examId: 'toeic-ai-450-t1-rc',
              examTitle: 'TOEIC 450 RC',
              mode: 'mock',
              answers: { '101': 'B' },
              flagged: {},
              qIndex: 1,
              remainingSec: 3600,
              answeredCount: 1,
              totalQuestions: 100,
              updatedAt: '2026-12-27T11:00:00.000Z',
            },
          },
          arcadeSync: {
            profile: { xp: 120, coins: 40, daily: { date: '2026-12-27', gamesPlayed: 1, maxCombo: 3, correctWords: 5, claimedIds: [] } },
            scoreBoard: { wordle: { bestScore: 300, bestStreak: 4, gamesPlayed: 2 } },
          },
        },
        'replace'
      );
      assert.ok(env.ls.map.get('wordnest_exam_drafts_v1')?.includes('toeic-ai-450-t1-rc'));
      assert.ok(env.ls.map.get('wordnest-arcade-profile-v1')?.includes('"xp":120'));
      assert.ok(env.ls.map.get('wordnest-arcade-scores-v1')?.includes('"bestScore":300'));
    } finally {
      env.restore();
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// MR-05: SERVICE WORKER ISOLATION & CACHE POLICY
// ═══════════════════════════════════════════════════════════════════════════════

function createSwSandbox(origin = 'https://wordnest.vn') {
  const swSource = fs.readFileSync(path.join(REPO_ROOT, 'public/sw.js'), 'utf8');
  const listeners = new Map<string, Array<(ev: Record<string, unknown>) => void>>();
  const cacheStore = new Map<string, Map<string, { url: string; res: ReturnType<typeof makeRes> }>>();

  const makeRes = (
    body: string,
    opts?: { status?: number; type?: string; headers?: Record<string, string> }
  ) => {
    const status = opts?.status ?? 200;
    const type = opts?.type ?? 'basic';
    const headers = new Headers(opts?.headers || {});
    return {
      status,
      statusText: status === 200 ? 'OK' : '',
      type,
      headers,
      body,
      text: async () => body,
      clone: () => makeRes(body, { status, type, headers: Object.fromEntries(headers.entries()) }),
    };
  };

  class MockRequest {
    url: string;
    method: string;
    mode: string;
    headers: Headers;
    constructor(
      input: string | { url: string; method?: string; mode?: string; headers?: Headers },
      init?: { method?: string; mode?: string; headers?: Record<string, string> }
    ) {
      const rawUrl = typeof input === 'string' ? input : input.url;
      this.url = new URL(rawUrl, origin).toString();
      this.method = (init?.method || (typeof input === 'string' ? 'GET' : input.method) || 'GET').toUpperCase();
      this.mode = init?.mode || (typeof input === 'string' ? 'cors' : input.mode) || 'cors';
      this.headers = new Headers(init?.headers || {});
    }
  }

  class MockResponse {
    status: number;
    statusText: string;
    type = 'basic';
    headers: Headers;
    body: string;
    constructor(body = '', init?: { status?: number; statusText?: string; headers?: Record<string, string> }) {
      this.body = String(body);
      this.status = init?.status ?? 200;
      this.statusText = init?.statusText ?? '';
      this.headers = new Headers(init?.headers || {});
    }
    text = async () => this.body;
    clone = () => makeRes(this.body, { status: this.status, type: this.type, headers: Object.fromEntries(this.headers.entries()) });
  }

  let fetchImpl: (req: MockRequest | string) => Promise<ReturnType<typeof makeRes>> = async (req) => {
    const u = typeof req === 'string' ? req : req.url;
    return makeRes(`net:${u}`, { headers: { 'content-type': 'text/plain' } });
  };

  const normKey = (key: string | MockRequest) =>
    new URL(typeof key === 'string' ? key : key.url, origin).toString();

  const makeBucket = (name: string) => {
    let bucket = cacheStore.get(name);
    if (!bucket) {
      bucket = new Map();
      cacheStore.set(name, bucket);
    }
    const b = bucket;
    return {
      async add(req: string | MockRequest) {
        const res = await fetchImpl(req);
        if (res.status >= 200 && res.status < 300) {
          b.set(normKey(req), { url: normKey(req), res: res.clone() });
        }
      },
      async put(key: string | MockRequest, res: ReturnType<typeof makeRes>) {
        b.set(normKey(key), { url: normKey(key), res: res.clone() });
      },
      async match(key: string | MockRequest) {
        const entry = b.get(normKey(key));
        return entry ? entry.res.clone() : undefined;
      },
      async keys() {
        return Array.from(b.keys()).map((u) => new MockRequest(u));
      },
      async delete(key: string | MockRequest) {
        return b.delete(normKey(key));
      },
    };
  };

  const sandbox = {
    self: {
      location: new URL(origin),
      addEventListener(type: string, cb: (ev: Record<string, unknown>) => void) {
        const arr = listeners.get(type) || [];
        arr.push(cb);
        listeners.set(type, arr);
      },
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    },
    caches: {
      open: async (name: string) => makeBucket(name),
      keys: async () => Array.from(cacheStore.keys()),
      delete: async (name: string) => cacheStore.delete(name),
      match: async (key: string | MockRequest) => {
        for (const b of cacheStore.values()) {
          const entry = b.get(normKey(key));
          if (entry) return entry.res.clone();
        }
        return undefined;
      },
    },
    fetch: (req: MockRequest | string) => fetchImpl(req),
    Request: MockRequest,
    Response: MockResponse,
    Headers,
    URL,
    Promise,
  };

  vm.runInNewContext(swSource, sandbox, { filename: 'public/sw.js' });

  return {
    cacheStore,
    makeRes,
    setFetch(fn: typeof fetchImpl) {
      fetchImpl = fn;
    },
    async dispatchLifecycle(type: 'install' | 'activate') {
      const waits: Promise<unknown>[] = [];
      for (const cb of listeners.get(type) || []) {
        cb({ waitUntil: (p: Promise<unknown>) => waits.push(Promise.resolve(p)) });
      }
      await Promise.all(waits);
    },
    async dispatchFetch(urlPath: string, opts?: { mode?: string; headers?: Record<string, string> }) {
      const req = new MockRequest(new URL(urlPath, origin).toString(), {
        method: 'GET',
        mode: opts?.mode || 'cors',
        headers: opts?.headers || {},
      });
      let respondPromise: Promise<ReturnType<typeof makeRes>> | null = null;
      const waits: Promise<unknown>[] = [];
      for (const cb of listeners.get('fetch') || []) {
        cb({
          request: req,
          respondWith: (p: Promise<ReturnType<typeof makeRes>>) => {
            respondPromise = Promise.resolve(p);
          },
          waitUntil: (p: Promise<unknown>) => waits.push(Promise.resolve(p)),
        });
      }
      if (!respondPromise) return { intercepted: false };
      const response = await respondPromise;
      await Promise.allSettled(waits);
      return { intercepted: true, response };
    },
    async dispatchMessage(data: unknown) {
      const waits: Promise<unknown>[] = [];
      const replies: unknown[] = [];
      for (const cb of listeners.get('message') || []) {
        cb({
          data,
          waitUntil: (p: Promise<unknown>) => waits.push(Promise.resolve(p)),
          ports: [{ postMessage: (m: unknown) => replies.push(m) }],
        });
      }
      await Promise.all(waits);
      return replies;
    },
  };
}

describe('MR-05 & PR-MED-5: Service Worker v3 Isolation, Media Bypass, Private/No-Store Guard & CLEAR_USER_CACHES', () => {
  it('bumps cache to wordnest-v3-offline-v4, evicts v1/v2/v3 on activate, and excludes exam PDFs, audio, mini-lc, LaTeX, transcripts, images, and keys', async () => {
    const sw = createSwSandbox();
    const v1Map = new Map();
    v1Map.set('https://wordnest.vn/exams-latex/secret.tex', {
      url: 'https://wordnest.vn/exams-latex/secret.tex',
      res: sw.makeRes('old-v1-exam'),
    });
    sw.cacheStore.set('wordnest-v3-offline-v1', v1Map);
    sw.cacheStore.set('wordnest-v3-offline-v2', new Map());
    sw.cacheStore.set('wordnest-v3-offline-v3', new Map());

    await sw.dispatchLifecycle('install');
    await sw.dispatchLifecycle('activate');

    assert.equal(sw.cacheStore.has('wordnest-v3-offline-v1'), false, 'Old v1 cache must be deleted on activate');
    assert.equal(sw.cacheStore.has('wordnest-v3-offline-v2'), false, 'Old v2 cache must be deleted on activate');
    assert.equal(sw.cacheStore.has('wordnest-v3-offline-v3'), false, 'Old v3 cache must be deleted on activate');
    assert.equal(sw.cacheStore.has('wordnest-v3-offline-v4'), true, 'New v4 cache must be active');

    // Exam content & gated media paths MUST NOT be intercepted or cached
    for (const excludedPath of [
      '/exams/paid-exam.pdf',
      '/exam-audio/toeic-ai-600-t1-lc.mp3',
      '/audio/mini-lc-01.mp3',
      '/exams-latex/toeic-ai-600-t1-rc.tex',
      '/exams-transcripts/toeic-ai-600-t1-lc.json',
      '/exam-images/part1-q1.jpg',
      '/exams-keys/toeic-ai-600-t1-rc.json',
      '/exam-explanations/toeic-ai-600-t1-rc.json',
      '/api/auth/me',
    ]) {
      const res = await sw.dispatchFetch(excludedPath);
      assert.equal(
        res.intercepted,
        false,
        `${excludedPath} MUST NOT be intercepted or cached by SW`
      );
    }
  });

  it('NEVER caches any response with Cache-Control private or no-store across all routes', async () => {
    const sw = createSwSandbox();
    sw.setFetch(async (req) => {
      const pathname = new URL(typeof req === 'string' ? req : req.url).pathname;
      if (pathname === '/lessons/private-lesson.json') {
        return sw.makeRes('{"secret":true}', {
          headers: { 'content-type': 'application/json', 'cache-control': 'private, max-age=60' },
        });
      }
      if (pathname === '/_next/static/chunks/no-store-chunk.js') {
        return sw.makeRes('console.log(1)', {
          headers: { 'content-type': 'application/javascript', 'cache-control': 'no-store' },
        });
      }
      return sw.makeRes('<html><body>OK</body></html>', {
        headers: { 'content-type': 'text/html', 'cache-control': 'public, max-age=60' },
      });
    });

    await sw.dispatchFetch('/lessons/private-lesson.json');
    await sw.dispatchFetch('/_next/static/chunks/no-store-chunk.js');

    const bucket = sw.cacheStore.get('wordnest-v3-offline-v4');
    assert.equal(bucket?.has('https://wordnest.vn/lessons/private-lesson.json') ?? false, false);
    assert.equal(
      bucket?.has('https://wordnest.vn/_next/static/chunks/no-store-chunk.js') ?? false,
      false
    );
  });

  it('CLEAR_USER_CACHES message deletes dynamic/navigation/lesson caches while keeping immutable static chunks', async () => {
    const sw = createSwSandbox();
    await sw.dispatchLifecycle('install');

    sw.setFetch(async (req) => {
      const pathname = new URL(typeof req === 'string' ? req : req.url).pathname;
      if (pathname.endsWith('.js')) {
        return sw.makeRes('chunk()', { headers: { 'content-type': 'application/javascript' } });
      }
      if (pathname.startsWith('/lessons/')) {
        return sw.makeRes('{"lesson":1}', { headers: { 'content-type': 'application/json' } });
      }
      return sw.makeRes('<html><body>PAGE</body></html>', {
        headers: { 'content-type': 'text/html' },
      });
    });

    await sw.dispatchFetch('/bang-gia', { mode: 'navigate' });
    await sw.dispatchFetch('/lessons/l1.json');
    await sw.dispatchFetch('/_next/static/chunks/app-hash123.js');

    const bucket = sw.cacheStore.get('wordnest-v3-offline-v4')!;
    assert.equal(bucket.has('https://wordnest.vn/bang-gia'), true);
    assert.equal(bucket.has('https://wordnest.vn/lessons/l1.json'), true);
    assert.equal(bucket.has('https://wordnest.vn/_next/static/chunks/app-hash123.js'), true);

    const replies = await sw.dispatchMessage({ type: 'CLEAR_USER_CACHES' });
    assert.equal((replies[0] as { ok?: boolean; type?: string })?.ok, true);
    assert.equal((replies[0] as { type?: string })?.type, 'CLEAR_USER_CACHES_DONE');

    assert.equal(bucket.has('https://wordnest.vn/bang-gia'), false, 'Navigation HTML must be purged');
    assert.equal(bucket.has('https://wordnest.vn/lessons/l1.json'), false, 'Dynamic lesson cache must be purged');
    assert.equal(bucket.has('https://wordnest.vn/'), false, 'Cached root HTML must be purged');
    assert.equal(
      bucket.has('https://wordnest.vn/_next/static/chunks/app-hash123.js'),
      true,
      'Immutable hashed static chunks may remain'
    );
  });
});

describe('F9: Single-Deadline Parallel Logout (< 4,000 ms under simultaneous hung fetch + hung IPC + silent SW)', () => {
  it('completes local logout in < 4,000 ms even when fetch, Desktop IPC, and Service Worker all hang forever', async () => {
    const env = installBrowserEnvironment();
    try {
      seedDirtyUserAState(env.ls.map, env.ss.map);

      // Silent SW that NEVER replies to CLEAR_USER_CACHES
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          onLine: true,
          serviceWorker: {
            controller: {
              postMessage: () => {
                // Intentionally silent
              },
            },
            getRegistration: async () => null,
          },
        },
      });

      const neverResolve = () => new Promise<never>(() => {});
      let purgeSyncCalled = false;

      const t0 = Date.now();
      const result = await executeBoundedLogout({
        mode: 'normal',
        userId: 'user_a',
        shouldSyncBeforeLogout: true,
        isOnline: true,
        hasPendingMutations: true,
        syncBeforeLogout: neverResolve,
        fetchImpl: neverResolve as unknown as typeof fetch,
        desktopAccountBridge: {
          beginSessionPurgeSync: () => {
            purgeSyncCalled = true;
            return true;
          },
          setActivePartition: neverResolve,
          lockActivePartition: neverResolve,
          deleteUserPartition: neverResolve,
          getActivePartition: neverResolve,
          clearSessionHttpCache: neverResolve,
        },
      });
      const wallMs = Date.now() - t0;

      assert.equal(purgeSyncCalled, true, 'Phase 0 must synchronously invoke beginSessionPurgeSync');
      assert.ok(
        wallMs < 4_000,
        `Single-deadline parallel logout MUST finish in < 4,000 ms even under simultaneous hangs (got ${wallMs} ms)`
      );
      assert.equal(result.fetchTimedOut, true);
      assert.equal(result.desktopIpcTimedOut, true);
      assert.equal(result.swAckTimedOut, true);

      // Local Zustand, secrets, and pending exam grades MUST still be wiped unconditionally
      assert.deepEqual(useWordNestStore.getState().words, []);
      assert.deepEqual(readClientSecrets(), {});
      assert.equal(env.ls.map.has(PENDING_EXAM_GRADES_STORAGE_KEY), false);
      assert.equal(env.ls.map.has(LAST_AUTH_UID_STORAGE_KEY), false);
    } finally {
      env.restore();
    }
  });
});
