import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import type {
  DictationLesson,
  PlacementProfile,
  RoadmapProgressState,
  WordItem,
} from '../src/types/wordnest.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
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
      (url.includes('/src/lib/') || url.includes('/src/store/'))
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

const storeMod = (await import(
  '../src/store/useWordNestStore.ts'
)) as typeof import('../src/store/useWordNestStore.ts');
const secretMod = (await import(
  '../src/store/secret-storage.ts'
)) as typeof import('../src/store/secret-storage.ts');

function createMockWebStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      map.set(key, String(value));
    },
    removeItem(key: string): void {
      map.delete(key);
    },
    clear(): void {
      map.clear();
    },
    keys(): string[] {
      return Array.from(map.keys());
    },
  };
}

function withMockBrowserStorages<T>(
  fn: (storages: {
    localStorage: ReturnType<typeof createMockWebStorage>;
    sessionStorage: ReturnType<typeof createMockWebStorage>;
  }) => T
): T {
  const localStorage = createMockWebStorage();
  const sessionStorage = createMockWebStorage();
  const scope = globalThis as unknown as {
    localStorage?: unknown;
    sessionStorage?: unknown;
  };
  const prevLocalDescriptor = Object.getOwnPropertyDescriptor(scope, 'localStorage');
  const prevSessionDescriptor = Object.getOwnPropertyDescriptor(scope, 'sessionStorage');

  Object.defineProperty(scope, 'localStorage', {
    value: localStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(scope, 'sessionStorage', {
    value: sessionStorage,
    configurable: true,
    writable: true,
  });

  try {
    return fn({ localStorage, sessionStorage });
  } finally {
    if (prevLocalDescriptor) {
      Object.defineProperty(scope, 'localStorage', prevLocalDescriptor);
    } else {
      delete scope.localStorage;
    }
    if (prevSessionDescriptor) {
      Object.defineProperty(scope, 'sessionStorage', prevSessionDescriptor);
    } else {
      delete scope.sessionStorage;
    }
  }
}

const SAMPLE_PLACEMENT: PlacementProfile = {
  score: 13,
  total: 15,
  listeningCorrect: 4,
  listeningTotal: 5,
  vocabCorrect: 5,
  vocabTotal: 5,
  grammarCorrect: 4,
  grammarTotal: 5,
  estimatedCefr: 'B2',
  estimatedBandLabel: 'TOEIC 750+',
  recommendedTrack: 'toeic_750',
  adviceVi: 'Luyện tốc độ Part 7.',
  takenAt: '2026-12-26T10:00:00.000Z',
};

const SAMPLE_ROADMAP: RoadmapProgressState = {
  currentWeekByTrack: { toeic_750: 3 },
  completedWeeksByTrack: { toeic_750: [1, 2] },
  dailyCompletedByDate: { '2026-12-26': ['vocab', 'listening'] },
};

describe('Fix 12 (T1-03): Zustand Slice Architecture for useWordNestStore', () => {
  it('keeps src/store/useWordNestStore.ts concise (< 400 lines) and splits into 6 domain slices + types', () => {
    const storePath = path.join(SRC_ROOT, 'store', 'useWordNestStore.ts');
    const storeSrc = fs.readFileSync(storePath, 'utf8');
    const lineCount = storeSrc.split('\n').length;

    assert.ok(
      lineCount < 400,
      `Expected useWordNestStore.ts to be < 400 lines as composition root, got ${lineCount}`
    );

    const requiredSliceFiles = [
      'types.ts',
      'uiSlice.ts',
      'vocabSlice.ts',
      'dictationSlice.ts',
      'examSlice.ts',
      'roadmapSlice.ts',
      'settingsSlice.ts',
    ];
    for (const file of requiredSliceFiles) {
      const fullPath = path.join(SRC_ROOT, 'store', 'slices', file);
      assert.equal(fs.existsSync(fullPath), true, `Missing store slice file: src/store/slices/${file}`);
    }

    assert.equal(typeof storeMod.useWordNestStore, 'function');
    assert.equal(typeof storeMod.useStoreHydrated, 'function');
  });

  it('preserves cross-slice interactions, Free plan guards (100 words / 5 lessons), FSRS reviews, and tombstones', () => {
    const store = storeMod.useWordNestStore;
    store.setState({
      activeTab: 'home',
      theme: 'light',
      activePlanTier: 'free',
      words: [],
      folders: [],
      trash: [],
      deletedItems: [],
      customLessons: [],
      dictationProgress: {},
      examHistory: [],
      examMistakes: [],
      savedExamIds: [],
      streak: { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] },
      roadmapProgress: {
        currentWeekByTrack: {},
        completedWeeksByTrack: {},
        dailyCompletedByDate: {},
      },
      toast: null,
    });

    // UI slice
    store.getState().setActiveTab('exam');
    assert.equal(store.getState().activeTab, 'exam');
    store.getState().toggleTheme();
    assert.equal(store.getState().theme, 'dark');

    // Vocab slice + FSRS + Roadmap cross-slice update
    const added = store.getState().addWord({ word: 'resilient', meaning: 'kiên cường' });
    assert.equal(added.ok, true);
    assert.ok(added.word);
    store.getState().reviewWordSrs(added.word.id, 'good');
    const reviewed = store.getState().words.find((w) => w.id === added.word!.id);
    assert.ok(reviewed?.srsDue, 'reviewWordSrs must schedule next FSRS srsDue');
    assert.ok(store.getState().streak.count >= 1, 'reviewWordSrs must record streak activity');

    // Dictation slice 5-lesson Free guard
    const makeLesson = (idx: number): DictationLesson => ({
      id: `fix12_yt_${idx}`,
      youtubeId: `yt12_${idx}`,
      sourceType: 'youtube',
      title: `Fix12 Lesson ${idx}`,
      channel: 'WordNest',
      category: 'custom',
      level: 'medium',
      durationSec: 60,
      thumbnail: '',
      segments: [],
      isCustom: true,
      addedAt: new Date().toISOString(),
    });
    for (let i = 1; i <= 5; i++) {
      assert.equal(store.getState().addCustomLesson(makeLesson(i)), true);
    }
    assert.equal(store.getState().addCustomLesson(makeLesson(6)), false);

    // Exam slice saved_exam tombstone
    assert.equal(store.getState().toggleSavedExam('toeic-ai-600-t1-rc'), true);
    assert.equal(store.getState().toggleSavedExam('toeic-ai-600-t1-rc'), false);
    assert.ok(
      store
        .getState()
        .deletedItems.some((t) => t.kind === 'saved_exam' && t.id === 'toeic-ai-600-t1-rc')
    );

    // Cleanup timer if any toast was scheduled
    store.getState().clearToast();
  });
});

describe('Fix 12 (T1-04): Secret Separation & Legacy v3.0.0 Rehydration Migration', () => {
  it('strips geminiApiKey, accessToken, refreshToken, and supabaseAnonKey from partialize() while keeping all learning fields & isolated secret storage', () => {
    withMockBrowserStorages(({ localStorage, sessionStorage }) => {
      secretMod.clearClientSecrets();
      const store = storeMod.useWordNestStore;

      store.setState({
        dailyMinutes: 45,
        studyGoalTrack: 'toeic_750',
        placementProfile: SAMPLE_PLACEMENT,
        roadmapProgress: SAMPLE_ROADMAP,
        seenTours: { home_v1: true },
        starterChecklistDismissed: true,
        settingsUpdatedAt: '2026-12-26T10:15:00.000Z',
      });

      store.getState().updateCloudSync({
        enabled: true,
        autoSync: true,
        authMode: 'account',
        supabaseUrl: 'https://demo.supabase.co',
        supabaseAnonKey: 'sb-anon-secret-fix12',
        syncCode: 'WN-CODE-1',
        userEmail: 'learner@wordnest.vn',
        userId: 'usr-fix12',
        accessToken: 'eyJ-access-secret-fix12',
        refreshToken: 'refresh-secret-fix12',
        geminiApiKey: 'AIzaSySecretKeyFix1234567890',
        lastSyncedAt: '2026-12-26T10:20:00.000Z',
      });

      // Runtime state keeps full credentials for Cô My BYOK & Cloud Sync
      const runtimeCloudSync = store.getState().cloudSync;
      assert.equal(runtimeCloudSync.geminiApiKey, 'AIzaSySecretKeyFix1234567890');
      assert.equal(runtimeCloudSync.supabaseAnonKey, 'sb-anon-secret-fix12');
      assert.equal(runtimeCloudSync.accessToken, 'eyJ-access-secret-fix12');
      assert.equal(runtimeCloudSync.refreshToken, 'refresh-secret-fix12');

      // Persistent BYOK secrets stored ONLY in isolated localStorage key (never OAuth tokens!)
      const rawPersistent = localStorage.getItem(secretMod.CLIENT_SECRETS_STORAGE_KEY);
      assert.ok(rawPersistent, 'wordnest-client-secrets-v1 must exist in localStorage');
      assert.equal(rawPersistent.includes('AIzaSySecretKeyFix1234567890'), true);
      assert.equal(rawPersistent.includes('sb-anon-secret-fix12'), true);
      assert.equal(rawPersistent.includes('eyJ-access-secret-fix12'), false);
      assert.equal(rawPersistent.includes('refresh-secret-fix12'), false);

      // OAuth session tokens stored ONLY in sessionStorage
      const rawSession = sessionStorage.getItem(secretMod.SESSION_SECRETS_STORAGE_KEY);
      assert.ok(rawSession, 'wordnest-session-secrets-v1 must exist in sessionStorage');
      assert.equal(rawSession.includes('eyJ-access-secret-fix12'), true);
      assert.equal(rawSession.includes('refresh-secret-fix12'), true);

      // partialize() for wordnest-v2-storage preserves all 6 Fix 09 fields + metadata, but strips ALL secrets
      const persistOpts = store.persist.getOptions();
      assert.ok(persistOpts.partialize);
      const partial = persistOpts.partialize(store.getState()) as Record<string, unknown>;
      const serialized = JSON.stringify(partial);

      assert.equal(serialized.includes('AIzaSySecretKeyFix1234567890'), false);
      assert.equal(serialized.includes('eyJ-access-secret-fix12'), false);
      assert.equal(serialized.includes('refresh-secret-fix12'), false);
      assert.equal(serialized.includes('sb-anon-secret-fix12'), false);

      const persistedCloudSync = partial.cloudSync as Record<string, unknown>;
      assert.equal(persistedCloudSync.enabled, true);
      assert.equal(persistedCloudSync.supabaseUrl, 'https://demo.supabase.co');
      assert.equal(persistedCloudSync.userEmail, 'learner@wordnest.vn');
      assert.equal(persistedCloudSync.lastSyncedAt, '2026-12-26T10:20:00.000Z');
      assert.equal(persistedCloudSync.supabaseAnonKey, '');
      assert.equal('geminiApiKey' in persistedCloudSync, false);
      assert.equal('accessToken' in persistedCloudSync, false);
      assert.equal('refreshToken' in persistedCloudSync, false);

      // All 6 Fix 09 learning fields remain intact in partialize()
      assert.equal(partial.dailyMinutes, 45);
      assert.equal(partial.studyGoalTrack, 'toeic_750');
      assert.deepEqual(partial.placementProfile, SAMPLE_PLACEMENT);
      assert.deepEqual(partial.roadmapProgress, SAMPLE_ROADMAP);
      assert.deepEqual(partial.seenTours, { home_v1: true });
      assert.equal(partial.starterChecklistDismissed, true);
      assert.equal(partial.settingsUpdatedAt, '2026-12-26T10:15:00.000Z');

      // exportBackup() must NEVER contain geminiApiKey, OAuth tokens, or supabaseAnonKey
      const backupJson = JSON.stringify(store.getState().exportBackup());
      assert.equal(backupJson.includes('AIzaSySecretKeyFix1234567890'), false);
      assert.equal(backupJson.includes('eyJ-access-secret-fix12'), false);
      assert.equal(backupJson.includes('refresh-secret-fix12'), false);
      assert.equal(backupJson.includes('sb-anon-secret-fix12'), false);
      assert.equal(backupJson.includes('cloudSync'), false);
    });
  });

  it('auto-migrates legacy v3.0.0 wordnest-v2-storage blob secrets into secret-storage without losing FSRS/exam/dictation/roadmap data', () => {
    withMockBrowserStorages(({ localStorage, sessionStorage }) => {
      secretMod.clearClientSecrets();
      const store = storeMod.useWordNestStore;
      const persistOpts = store.persist.getOptions();
      assert.ok(persistOpts.merge);

      const legacyFsrsWord: WordItem = {
        id: 'w_fsrs_keep',
        word: 'ubiquitous',
        phonetic: '/juːˈbɪk.wɪ.təs/',
        meaning: 'có mặt khắp nơi',
        example: 'Smartphones are ubiquitous today.',
        type: 'adj',
        category: 'TOEIC',
        level: 'hard',
        mastery: 2,
        known: 4,
        seen: 5,
        folderIds: [],
        addedAt: '2026-12-01',
        srsDue: '2026-12-30',
        srsInterval: 14,
        srsEase: 2.5,
        srsReps: 4,
        srsStability: 14.2,
        srsDifficulty: 4.8,
        srsLastReview: '2026-12-16',
      };

      const legacyV300Blob = {
        theme: 'dark' as const,
        words: [legacyFsrsWord],
        dictationProgress: {
          'curated-1': {
            lessonId: 'curated-1',
            completedSegmentIds: ['s1', 's2'],
            lastSegmentIndex: 2,
            lastPracticedAt: '2026-12-26T09:00:00.000Z',
            accuracySum: 192,
            attempts: 2,
          },
        },
        examHistory: [
          {
            id: 'att_legacy_1',
            examId: 'toeic-ai-600-t1-rc',
            examTitle: 'WordNest TOEIC 600 · Bộ 1',
            category: 'toeic',
            mode: 'exam',
            correct: 82,
            total: 100,
            percentage: 82,
            scoreLabel: '82/100',
            durationSec: 3600,
            completedAt: '2026-12-25T10:00:00.000Z',
          },
        ],
        roadmapProgress: SAMPLE_ROADMAP,
        cloudSync: {
          enabled: true,
          autoSync: true,
          supabaseUrl: 'https://legacy.supabase.co',
          supabaseAnonKey: 'legacy-anon-key-v300',
          syncCode: 'LEGACY-99',
          userEmail: 'legacy@wordnest.vn',
          accessToken: 'legacy-oauth-access-v300',
          refreshToken: 'legacy-oauth-refresh-v300',
          geminiApiKey: 'AIzaSyLegacyV300UserKey999',
          lastSyncedAt: '2026-12-25T11:00:00.000Z',
        },
      };

      const freshDefault = {
        ...store.getState(),
        words: [],
        dictationProgress: {},
        examHistory: [],
        roadmapProgress: {
          currentWeekByTrack: {},
          completedWeeksByTrack: {},
          dailyCompletedByDate: {},
        },
        cloudSync: {
          enabled: false,
          autoSync: false,
          supabaseUrl: '',
          supabaseAnonKey: '',
          syncCode: '',
          lastSyncedAt: null,
        },
      };

      const rehydrated = persistOpts.merge(legacyV300Blob, freshDefault);

      // 1. Secrets migrated into isolated storage buckets
      const migratedLocal = JSON.parse(
        localStorage.getItem(secretMod.CLIENT_SECRETS_STORAGE_KEY) || '{}'
      ) as Record<string, string>;
      assert.equal(migratedLocal.geminiApiKey, 'AIzaSyLegacyV300UserKey999');
      assert.equal(migratedLocal.supabaseAnonKey, 'legacy-anon-key-v300');
      assert.equal(migratedLocal.accessToken, undefined);
      assert.equal(migratedLocal.refreshToken, undefined);

      const migratedSession = JSON.parse(
        sessionStorage.getItem(secretMod.SESSION_SECRETS_STORAGE_KEY) || '{}'
      ) as Record<string, string>;
      assert.equal(migratedSession.accessToken, 'legacy-oauth-access-v300');
      assert.equal(migratedSession.refreshToken, 'legacy-oauth-refresh-v300');

      // 2. Runtime RAM state retains all migrated credentials seamlessly
      assert.equal(rehydrated.cloudSync.geminiApiKey, 'AIzaSyLegacyV300UserKey999');
      assert.equal(rehydrated.cloudSync.supabaseAnonKey, 'legacy-anon-key-v300');
      assert.equal(rehydrated.cloudSync.accessToken, 'legacy-oauth-access-v300');
      assert.equal(rehydrated.cloudSync.refreshToken, 'legacy-oauth-refresh-v300');

      // 3. Zero loss of FSRS, exam, dictation, or roadmap data
      assert.equal(rehydrated.words.length, 1);
      assert.equal(rehydrated.words[0]?.srsStability, 14.2);
      assert.equal(rehydrated.words[0]?.srsDifficulty, 4.8);
      assert.equal(rehydrated.words[0]?.srsDue, '2026-12-30');
      assert.equal(rehydrated.examHistory.length, 1);
      assert.equal(rehydrated.examHistory[0]?.id, 'att_legacy_1');
      assert.deepEqual(rehydrated.dictationProgress['curated-1']?.completedSegmentIds, ['s1', 's2']);
      assert.deepEqual(rehydrated.roadmapProgress, SAMPLE_ROADMAP);

      // 4. Next cold reload from a stripped wordnest-v2-storage blob still hydrates secrets from isolated storage
      const strippedNextBlob = JSON.parse(JSON.stringify(persistOpts.partialize!(rehydrated)));
      assert.equal('geminiApiKey' in strippedNextBlob.cloudSync, false);
      const reloaded = persistOpts.merge(strippedNextBlob, freshDefault);
      assert.equal(reloaded.cloudSync.geminiApiKey, 'AIzaSyLegacyV300UserKey999');
      assert.equal(reloaded.cloudSync.supabaseAnonKey, 'legacy-anon-key-v300');
      assert.equal(reloaded.cloudSync.accessToken, 'legacy-oauth-access-v300');
      assert.equal(reloaded.cloudSync.refreshToken, 'legacy-oauth-refresh-v300');

      // 5. Clearing secrets via updateCloudSync cleans up isolated storage keys
      store.getState().updateCloudSync({
        geminiApiKey: '',
        supabaseAnonKey: '',
        accessToken: '',
        refreshToken: '',
      });
      assert.equal(localStorage.getItem(secretMod.CLIENT_SECRETS_STORAGE_KEY), null);
      assert.equal(sessionStorage.getItem(secretMod.SESSION_SECRETS_STORAGE_KEY), null);
    });
  });
});

describe('Fix 12 (T9-09): AppShell Zustand Selector Optimization', () => {
  it('does not iterate s.words or allocate Object.keys(s.dictationProgress) inside useWordNestStore selectors', () => {
    const appShellPath = path.join(SRC_ROOT, 'components', 'AppShell.tsx');
    const src = fs.readFileSync(appShellPath, 'utf8');

    assert.equal(
      /useWordNestStore\s*\(\s*\(s\)\s*=>\s*\{[\s\S]*?for\s*\(\s*const\s+w\s+of\s+s\.words\s*\)/.test(
        src
      ),
      false,
      'AppShell.tsx must not run `for (const w of s.words)` inside a useWordNestStore selector'
    );

    assert.equal(
      /useWordNestStore\s*\([\s\S]*?Object\.keys\(\s*s\.dictationProgress\s*\)/.test(src),
      false,
      'AppShell.tsx must not call Object.keys(s.dictationProgress) inside a useWordNestStore selector'
    );

    assert.equal(
      /const\s+words\s*=\s*useWordNestStore\(\(s\)\s*=>\s*s\.words\)/.test(src),
      true,
      'AppShell.tsx should subscribe directly to s.words reference'
    );

    assert.equal(
      /const\s+srsDueCount\s*=\s*useMemo\s*\(/.test(src),
      true,
      'AppShell.tsx should compute srsDueCount via useMemo'
    );

    assert.equal(
      /const\s+effectiveStreak\s*=\s*useMemo\s*\(\s*\(\)\s*=>\s*getEffectiveStreakCount\(streak\)\s*,\s*\[streak\]\s*\)/.test(
        src
      ),
      true,
      'AppShell.tsx should compute effectiveStreak via useMemo([streak])'
    );

    assert.equal(
      /const\s+hasStarterActivity\s*=\s*useMemo\s*\(/.test(src),
      true,
      'AppShell.tsx should compute hasStarterActivity via useMemo'
    );
  });
});
