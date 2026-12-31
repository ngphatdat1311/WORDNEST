import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAsyncJsonFileStore } from '../src/lib/async-json-store.server.ts';
import {
  createSessionToken,
  dbCreateUser,
  dbFindUserById,
  dbFindUserByUsername,
  dbListUsers,
  dbSaveUserProgress,
  ensureLocalSessionSecretLoaded,
  getLocalAuthDbCacheStats,
  invalidateLocalAuthDbCache,
  verifySessionToken,
} from '../src/lib/auth-db.server.ts';
import {
  commercialCreateOrder,
  commercialGetQuotaCount,
  commercialIncrementQuota,
  commercialListAllOrders,
  getLocalCommercialDbCacheStats,
  invalidateLocalCommercialDbCache,
} from '../src/lib/commercial-db.server.ts';
import {
  getAdminTelemetrySummary,
  getLocalTelemetryCacheStats,
  invalidateLocalTelemetryCache,
  recordAiTokenUsage,
} from '../src/lib/telemetry.server.ts';

const ROOT = process.cwd();

async function readSrc(relPath: string): Promise<string> {
  return fs.readFile(path.join(ROOT, relPath), 'utf8');
}

async function withTempLocalDbEnv<T>(fn: (tmpDir: string) => Promise<T>): Promise<T> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wn-fix26-'));
  const prevEnv = {
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_TELEMETRY_DB_PATH: process.env.WORDNEST_TELEMETRY_DB_PATH,
    WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_SESSION_SECRET: process.env.WORDNEST_SESSION_SECRET,
  };

  process.env.WORDNEST_AUTH_MODE = 'local_file';
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth-db.json');
  process.env.WORDNEST_TELEMETRY_DB_PATH = path.join(tmpDir, 'telemetry.json');
  process.env.WORDNEST_DATA_DIR = tmpDir;
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  delete process.env.WORDNEST_CLOUD_URL;
  delete process.env.WORDNEST_SESSION_SECRET;
  invalidateLocalAuthDbCache();
  invalidateLocalCommercialDbCache();
  invalidateLocalTelemetryCache();

  try {
    return await fn(tmpDir);
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    invalidateLocalAuthDbCache();
    invalidateLocalCommercialDbCache();
    invalidateLocalTelemetryCache();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

describe('Fix26 (T9-01): Zero framer-motion on First Load / & CSS reduced-motion parity', () => {
  it('AppShell, SplashIntro, and LoginGate do not import framer-motion', async () => {
    const files = [
      'src/components/AppShell.tsx',
      'src/components/SplashIntro.tsx',
      'src/components/LoginGate.tsx',
    ];
    for (const rel of files) {
      const content = await readSrc(rel);
      assert.doesNotMatch(
        content,
        /from\s+['"]framer-motion['"]/,
        `${rel} must not statically import framer-motion`
      );
      assert.doesNotMatch(
        content,
        /\bMotionConfig\b/,
        `${rel} must not wrap First Load in MotionConfig`
      );
    }

    const splashSrc = await readSrc('src/components/SplashIntro.tsx');
    assert.match(
      splashSrc,
      /prefers-reduced-motion:\s*reduce/,
      'SplashIntro must honor prefers-reduced-motion via matchMedia'
    );

    // Components that still use framer-motion preserve reduced-motion locally
    const flashcardSrc = await readSrc('src/components/FlashcardView.tsx');
    assert.match(flashcardSrc, /<MotionConfig\s+reducedMotion="user">/);
    const avatarSrc = await readSrc('src/components/exam/TeacherAvatar.tsx');
    assert.match(avatarSrc, /<MotionConfig\s+reducedMotion="user">/);
  });
});

describe('Fix26 (T9-02): Code Splitting & No Idle Background Prefetch Storm', () => {
  it('useGlobalShortcuts removes idle-time warmCoreTabs prefetch while keeping hover/focus prefetchTabView', async () => {
    const src = await readSrc('src/components/shell/useGlobalShortcuts.ts');
    assert.match(src, /export function prefetchTabView\(/);
    assert.doesNotMatch(src, /warmCoreTabs/);
    assert.doesNotMatch(src, /requestIdleCallback/);
  });

  it('ExamStudio lazy-loads PdfExamViewer via next/dynamic and passes viewerRef imperative handle', async () => {
    const studioSrc = await readSrc('src/components/exam/ExamStudio.tsx');
    assert.match(studioSrc, /const\s+PdfExamViewer\s*=\s*dynamic\(/);
    assert.match(studioSrc, /viewerRef=\{pdfViewerRef\}/);
    assert.doesNotMatch(studioSrc, /import\s*\{[^}]*\bPdfExamViewer\b[^}]*\}\s*from\s*['"]\.\/PdfExamViewer['"]/);

    const pdfTypesSrc = await readSrc('src/components/exam/pdf/pdf-types.ts');
    assert.match(pdfTypesSrc, /viewerRef\?:\s*React\.Ref<PdfExamViewerHandle>/);

    const viewerSrc = await readSrc('src/components/exam/PdfExamViewer.tsx');
    assert.match(viewerSrc, /useImperativeHandle\(\s*viewerRef\b/);
    assert.match(viewerSrc, /useImperativeHandle\(\s*ref\b/);
  });

  it('VocabArcadeView lazy-loads all 6 mini-games via next/dynamic', async () => {
    const src = await readSrc('src/components/VocabArcadeView.tsx');
    const games = [
      'AirCombatView',
      'MatchRushGame',
      'VocabBossBattleGame',
      'WordBombGame',
      'WordleVocabGame',
      'WordScrambleGame',
    ];
    for (const game of games) {
      assert.match(
        src,
        new RegExp(`const\\s+${game}\\s*=\\s*dynamic\\(`),
        `VocabArcadeView must lazy-load ${game} via next/dynamic`
      );
      assert.doesNotMatch(
        src,
        new RegExp(`import\\s*\\{[^}]*\\b${game}\\b[^}]*\\}\\s*from`),
        `VocabArcadeView must not statically import ${game}`
      );
    }
  });

  it('ExamView lazy-loads CustomExamBuilderPanel & ExamWarmupModal, and AdminPortalShell lazy-loads AdminCommercialCockpit', async () => {
    const examViewSrc = await readSrc('src/components/ExamView.tsx');
    assert.match(examViewSrc, /const\s+CustomExamBuilderPanel\s*=\s*dynamic\(/);
    assert.match(examViewSrc, /const\s+ExamWarmupModal\s*=\s*dynamic\(/);

    const adminShellSrc = await readSrc('src/components/AdminPortalShell.tsx');
    assert.match(adminShellSrc, /const\s+AdminCommercialCockpit\s*=\s*dynamic\(/);
  });
});

describe('Fix26 (T9-06): Zero Synchronous Disk I/O in Local DBs & Exam Knowledge', () => {
  it('server storage modules contain zero fs.*Sync calls', async () => {
    const serverFiles = [
      'src/lib/async-json-store.server.ts',
      'src/lib/auth/auth-storage.server.ts',
      'src/lib/auth/d1-client.server.ts',
      'src/lib/auth/local-auth-db.server.ts',
      'src/lib/auth/offline-auth.server.ts',
      'src/lib/auth/cloud-gateway.server.ts',
      'src/lib/auth/distributed-rate-limit.server.ts',
      'src/lib/commercial-db.server.ts',
      'src/lib/telemetry.server.ts',
      'src/lib/exam-knowledge.server.ts',
    ];
    const forbiddenSyncPattern =
      /\bfs\.(?:readFileSync|writeFileSync|renameSync|existsSync|mkdirSync|chmodSync|statSync|unlinkSync)\b/;

    for (const rel of serverFiles) {
      const content = await readSrc(rel);
      assert.doesNotMatch(
        content,
        forbiddenSyncPattern,
        `${rel} must not use synchronous fs.*Sync calls`
      );
    }
  });

  it('createAsyncJsonFileStore hits mtime cache on unchanged reads, isolates clones, and invalidates on external disk edits', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wn-fix26-store-'));
    try {
      const filePath = path.join(tmpDir, 'store.json');
      const store = createAsyncJsonFileStore<{ count: number; items: string[] }>();

      const missing = await store.read(filePath);
      assert.equal(missing.exists, false);

      await store.writeAtomic(filePath, { count: 1, items: ['a'] }, { pretty: true });

      // Check POSIX 0o600 permissions
      if (process.platform !== 'win32') {
        const st = await fs.stat(filePath);
        assert.equal(st.mode & 0o777, 0o600);
      }

      // Read right after atomic write should be a cache hit
      const first = await store.read(filePath);
      assert.equal(first.exists, true);
      if (!first.exists) throw new Error('expected exists');
      assert.equal(first.fromCache, true);
      assert.deepEqual(first.value, { count: 1, items: ['a'] });

      // Mutating returned value must NOT corrupt cached value
      first.value.items.push('mutated');
      const second = await store.read(filePath);
      assert.equal(second.exists, true);
      if (!second.exists) throw new Error('expected exists');
      assert.equal(second.fromCache, true);
      assert.deepEqual(second.value, { count: 1, items: ['a'] });

      // External modification on disk must bust mtime/size cache immediately
      await fs.writeFile(filePath, JSON.stringify({ count: 99, items: ['external', 'fresh'] }), 'utf8');
      const third = await store.read(filePath);
      assert.equal(third.exists, true);
      if (!third.exists) throw new Error('expected exists');
      assert.equal(third.fromCache, false);
      assert.deepEqual(third.value, { count: 99, items: ['external', 'fresh'] });

      // Subsequent unchanged read hits cache again
      const fourth = await store.read(filePath);
      assert.equal(fourth.exists, true);
      if (!fourth.exists) throw new Error('expected exists');
      assert.equal(fourth.fromCache, true);
      assert.ok(store.getStats().hits >= 3);

      // No leftover .tmp files
      const entries = await fs.readdir(tmpDir);
      assert.equal(entries.filter((e) => e.endsWith('.tmp')).length, 0);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('handles high-concurrency atomic writes cleanly across auth, commercial, and telemetry local DBs', async () => {
    await withTempLocalDbEnv(async (tmpDir) => {
      // 1. Concurrent Auth DB user creations + progress writes
      const userPromises = Array.from({ length: 12 }, (_, idx) =>
        dbCreateUser({
          username: `concurrent_u${idx}`,
          displayName: `User ${idx}`,
          password: 'Password123!',
          role: 'learner',
          actor: 'admin',
        })
      );
      const createdUsers = await Promise.all(userPromises);
      assert.equal(createdUsers.length, 12);

      // Parallel progress saves across those users
      await Promise.all(
        createdUsers.map((u, idx) =>
          dbSaveUserProgress({
            userId: u.id,
            payload: { words: Array.from({ length: idx + 1 }, (_, j) => ({ id: `w_${j}` })) },
          })
        )
      );

      const authStatsBefore = getLocalAuthDbCacheStats();
      const allUsers = await dbListUsers();
      for (const u of createdUsers) {
        assert.ok(allUsers.some((row) => row.id === u.id), `Missing user ${u.username}`);
      }
      const found = await dbFindUserByUsername('concurrent_u5');
      assert.ok(found);
      const foundById = await dbFindUserById(found.id);
      assert.equal(foundById?.username, 'concurrent_u5');
      assert.ok(
        getLocalAuthDbCacheStats().hits > authStatsBefore.hits,
        'Repeated local auth DB reads should hit mtime cache'
      );

      // Cold-start session secret reload after cache clear
      const token = createSessionToken(found, 3600);
      invalidateLocalAuthDbCache();
      await ensureLocalSessionSecretLoaded();
      const verified = verifySessionToken(token);
      assert.equal(verified?.uid, found.id);

      // 2. Concurrent Commercial DB quota increments + order writes
      const quotaRuns = Array.from({ length: 15 }, () =>
        commercialIncrementQuota({
          userId: found.id,
          periodKey: '2026-12-26',
          metric: 'tutor_turns',
          delta: 1,
        })
      );
      const orderRuns = Array.from({ length: 8 }, (_, idx) =>
        commercialCreateOrder({
          orderCode: `WN26CONC${idx}`,
          userId: found.id,
          planTier: 'pro',
          durationDays: 30,
          amountVnd: 199000,
          discountVnd: 0,
          paymentProvider: 'payos',
        })
      );
      await Promise.all([...quotaRuns, ...orderRuns]);

      const commStatsBefore = getLocalCommercialDbCacheStats();
      const finalQuota = await commercialGetQuotaCount({
        userId: found.id,
        periodKey: '2026-12-26',
        metric: 'tutor_turns',
      });
      assert.equal(finalQuota, 15, 'All 15 concurrent quota increments must be preserved');
      const orders = await commercialListAllOrders();
      assert.equal(orders.length, 8, 'All 8 concurrent orders must be preserved');
      assert.ok(
        getLocalCommercialDbCacheStats().hits > commStatsBefore.hits,
        'Repeated commercial DB reads should hit mtime cache'
      );

      // 3. Concurrent Telemetry event writes
      await Promise.all(
        Array.from({ length: 15 }, (_, idx) =>
          recordAiTokenUsage({
            userId: found.id,
            username: found.username,
            endpoint: 'exam-tutor',
            model: 'gemini-2.5-flash',
            promptTokens: 100 + idx,
            completionTokens: 50,
            latencyMs: 120,
          })
        )
      );

      const telStatsBefore = getLocalTelemetryCacheStats();
      const summary1 = await getAdminTelemetrySummary();
      const summary2 = await getAdminTelemetrySummary();
      assert.equal(summary1.tokens.allTime.requests, 15);
      assert.equal(summary2.tokens.allTime.requests, 15);
      assert.ok(
        getLocalTelemetryCacheStats().hits > telStatsBefore.hits,
        'Repeated telemetry reads should hit mtime cache'
      );

      // Verify zero stray .tmp files & valid JSON on disk
      const files = await fs.readdir(tmpDir);
      assert.equal(files.filter((f) => f.endsWith('.tmp')).length, 0);
      for (const f of files.filter((name) => name.endsWith('.json'))) {
        const raw = await fs.readFile(path.join(tmpDir, f), 'utf8');
        assert.doesNotThrow(() => JSON.parse(raw), `${f} must be valid JSON after concurrent writes`);
      }
    });
  });
});
