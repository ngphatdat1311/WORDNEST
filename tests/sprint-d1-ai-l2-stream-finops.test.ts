import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  clearTutorQaCache,
  getTutorQaCacheEntry,
  readPersistentTutorQaCache,
  setTutorQaCacheEntry,
  toPersistentTutorQaCacheKey,
  TUTOR_QA_CACHE_TTL_MS,
  TUTOR_QA_L2_KIND,
  TUTOR_QA_L2_TIMEOUT_MS,
  writePersistentTutorQaCache,
} from '../src/lib/tutor-qa-cache.server.ts';
import {
  getAdminTelemetrySummary,
  HEAVY_USER_MONTHLY_COST_WARN_VND,
  invalidateLocalTelemetryCache,
  recordAiTokenUsage,
} from '../src/lib/telemetry.server.ts';
import {
  dbCreateUser,
  invalidateLocalAuthDbCache,
} from '../src/lib/auth-db.server.ts';

describe('Sprint D1 — Two-Tier Turn 1 Tutor QA Cache (RAM L1 + Cloudflare D1 L2)', () => {
  it('enforces 1.2s L2 timeout constant and keeps persistent keys <= 140 chars', () => {
    assert.equal(TUTOR_QA_L2_TIMEOUT_MS, 1200);
    assert.equal(TUTOR_QA_L2_KIND, 'tutor_qa_v1');

    const shortKey = 'v1|toeic-ai-450-t1-rc|q101|mai|direct|student_ask|fast|sr0|ans:NONE|explain';
    const shortD1Key = toPersistentTutorQaCacheKey(shortKey);
    assert.equal(shortD1Key, `tutor_qa:${shortKey}`);
    assert.ok(shortD1Key.length <= 140);

    const longKey = `v1|${'x'.repeat(200)}|q101|explain`;
    const hashedD1Key = toPersistentTutorQaCacheKey(longKey);
    assert.ok(hashedD1Key.startsWith('tutor_qa:h:'));
    assert.ok(hashedD1Key.length <= 140);
    assert.equal(hashedD1Key, toPersistentTutorQaCacheKey(longKey));
  });

  it('is 100% fail-safe in local_file mode when D1 is unconfigured', async () => {
    const envKeys = [
      'WORDNEST_AUTH_MODE',
      'WORDNEST_D1_WORKER_URL',
      'WORDNEST_D1_API_SECRET',
      'WORDNEST_CLOUD_URL',
    ] as const;
    const prevEnv: Record<string, string | undefined> = {};
    for (const k of envKeys) prevEnv[k] = process.env[k];

    try {
      process.env.WORDNEST_AUTH_MODE = 'local_file';
      process.env.WORDNEST_D1_WORKER_URL = '';
      process.env.WORDNEST_D1_API_SECRET = '';
      process.env.WORDNEST_CLOUD_URL = '';
      clearTutorQaCache();

      const miss = await readPersistentTutorQaCache('v1|toeic-ai-450-t1-rc|q101|explain');
      assert.equal(miss, null);

      const wrote = await writePersistentTutorQaCache('v1|toeic-ai-450-t1-rc|q101|explain', {
        actions: [{ type: 'speak', text: 'Đáp án A.' }],
        summaryText: 'Đáp án A.',
        voiceScript: 'Đáp án A.',
        replyChips: ['Hỏi thêm'],
        provider: 'gemini-stream:gemini-3.5-flash-lite',
      });
      assert.equal(wrote, false);

      // L1 RAM still works seamlessly when populated
      setTutorQaCacheEntry('v1|toeic-ai-450-t1-rc|q101|explain', {
        actions: [{ type: 'speak', text: 'L1 Hit' }],
        summaryText: 'L1 Hit',
        voiceScript: 'L1 Hit',
        replyChips: [],
        provider: 'gemini-stream:gemini-3.5-flash-lite',
      });
      const hit = await readPersistentTutorQaCache('v1|toeic-ai-450-t1-rc|q101|explain');
      assert.ok(hit);
      assert.equal(hit.summaryText, 'L1 Hit');
    } finally {
      clearTutorQaCache();
      for (const k of envKeys) {
        if (prevEnv[k] === undefined) delete process.env[k];
        else process.env[k] = prevEnv[k];
      }
    }
  });

  it('reads/writes L2 D1 cache and backfills L1 RAM on L2 hit, failing safely on errors', async () => {
    const envKeys = [
      'WORDNEST_AUTH_MODE',
      'WORDNEST_D1_WORKER_URL',
      'WORDNEST_D1_API_SECRET',
      'WORDNEST_CLOUD_URL',
    ] as const;
    const prevEnv: Record<string, string | undefined> = {};
    for (const k of envKeys) prevEnv[k] = process.env[k];
    const origFetch = globalThis.fetch;

    try {
      process.env.WORDNEST_AUTH_MODE = 'cloudflare_d1';
      process.env.WORDNEST_D1_WORKER_URL = 'https://d1-mock.wordnest.test';
      process.env.WORDNEST_D1_API_SECRET = 'test-secret-123456';
      process.env.WORDNEST_CLOUD_URL = '';
      clearTutorQaCache();

      const fakeNow = 1_750_000_000_000;
      let fetchCalls = 0;
      let lastPutBody: Record<string, unknown> | null = null;

      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        fetchCalls++;
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (init?.method === 'PUT' && url.includes('/api/cache/exam-knowledge')) {
          lastPutBody = JSON.parse(String(init.body || '{}')) as Record<string, unknown>;
          return Response.json({ ok: true });
        }
        if (url.includes('expired-key')) {
          return Response.json({
            ok: true,
            value: {
              actions: [{ type: 'speak', text: 'Expired' }],
              summaryText: 'Expired',
              voiceScript: 'Expired',
              replyChips: [],
              provider: 'gemini-stream:gemini-3.5-flash-lite',
              cachedAt: fakeNow - TUTOR_QA_CACHE_TTL_MS - 10_000,
            },
          });
        }
        if (url.includes('error-key')) {
          throw new Error('Simulated D1 timeout');
        }
        return Response.json({
          ok: true,
          value: {
            actions: [{ type: 'speak', text: 'L2 D1 Cached Answer' }],
            summaryText: 'L2 D1 Cached Answer',
            voiceScript: 'L2 D1 Cached Answer',
            replyChips: ['Giải thích thêm'],
            provider: 'gemini-stream:gemini-3.5-flash-lite',
            cachedAt: fakeNow - 60_000,
          },
        });
      }) as typeof globalThis.fetch;

      // 1. L2 write succeeds and sends expected kind
      const okPut = await writePersistentTutorQaCache('v1|toeic-ai-450-t1-rc|q102|explain', {
        actions: [{ type: 'speak', text: 'L2 Write' }],
        summaryText: 'L2 Write',
        voiceScript: 'L2 Write',
        replyChips: [],
        provider: 'gemini-stream:gemini-3.5-flash-lite',
      });
      assert.equal(okPut, true);
      assert.ok(lastPutBody);
      assert.equal(lastPutBody['kind'], 'tutor_qa_v1');

      // 2. L2 read hits D1 and backfills L1 RAM
      const key = 'v1|toeic-ai-450-t1-rc|q103|explain';
      const l2Hit = await readPersistentTutorQaCache(key, { now: () => fakeNow });
      assert.ok(l2Hit);
      assert.equal(l2Hit.summaryText, 'L2 D1 Cached Answer');
      assert.ok(getTutorQaCacheEntry(key), 'Expected L2 hit to backfill L1 RAM');

      // Subsequent read MUST hit L1 RAM without issuing another fetch
      const callsBeforeL1 = fetchCalls;
      const l1HitAgain = await readPersistentTutorQaCache(key, { now: () => fakeNow });
      assert.ok(l1HitAgain);
      assert.equal(fetchCalls, callsBeforeL1);

      // 3. Expired L2 entry returns null
      const expired = await readPersistentTutorQaCache('expired-key', { now: () => fakeNow });
      assert.equal(expired, null);

      // 4. Network error returns null fail-safely
      const failed = await readPersistentTutorQaCache('error-key', { now: () => fakeNow });
      assert.equal(failed, null);
    } finally {
      globalThis.fetch = origFetch;
      clearTutorQaCache();
      for (const k of envKeys) {
        if (prevEnv[k] === undefined) delete process.env[k];
        else process.env[k] = prevEnv[k];
      }
    }
  });
});

describe('Sprint D1 — FinOps Heavy User Pro Warning (>= 35,000 VND)', () => {
  it('flags heavyCostAlert=true only when estimatedCostVnd >= 35,000 without blocking learners', async () => {
    assert.equal(HEAVY_USER_MONTHLY_COST_WARN_VND, 35_000);

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wordnest-sprint-d1-finops-'));
    const envKeys = [
      'WORDNEST_AUTH_MODE',
      'WORDNEST_D1_WORKER_URL',
      'WORDNEST_D1_API_SECRET',
      'WORDNEST_CLOUD_URL',
      'WORDNEST_AUTH_DB_PATH',
      'WORDNEST_TELEMETRY_DB_PATH',
    ] as const;
    const prevEnv: Record<string, string | undefined> = {};
    for (const k of envKeys) prevEnv[k] = process.env[k];

    try {
      process.env.WORDNEST_AUTH_MODE = 'local_file';
      process.env.WORDNEST_D1_WORKER_URL = '';
      process.env.WORDNEST_D1_API_SECRET = '';
      process.env.WORDNEST_CLOUD_URL = '';
      process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
      process.env.WORDNEST_TELEMETRY_DB_PATH = path.join(tmpDir, 'telemetry.json');
      invalidateLocalAuthDbCache();
      invalidateLocalTelemetryCache();

      const lightUser = await dbCreateUser({
        username: 'light_pro_user',
        password: 'TestPassword123!',
        displayName: 'Light Pro',
        role: 'learner',
        actor: 'system_test',
      });
      const heavyUser = await dbCreateUser({
        username: 'heavy_pro_user',
        password: 'TestPassword123!',
        displayName: 'Heavy Pro',
        role: 'learner',
        actor: 'system_test',
      });

      // Light user: ~255 VND (< 35,000 VND)
      await recordAiTokenUsage({
        userId: lightUser.id,
        username: lightUser.username,
        endpoint: 'exam-tutor',
        model: 'gemini-3.5-flash-lite',
        promptTokens: 50_000,
        completionTokens: 12_500,
        latencyMs: 500,
      });

      // Heavy user: 200k TTS output tokens => $2.00 => 51,000 VND (>= 35,000 VND)
      await recordAiTokenUsage({
        userId: heavyUser.id,
        username: heavyUser.username,
        endpoint: 'tutor-tts',
        model: 'gemini-3.8-flash-lite-tts',
        promptTokens: 20_000,
        completionTokens: 200_000,
        latencyMs: 420,
      });

      const summary = await getAdminTelemetrySummary();
      assert.equal(summary.dailyQuota.config.enforceBlocking, false);

      const lightRow = summary.tokens.byUser.find((u) => u.userId === lightUser.id);
      const heavyRow = summary.tokens.byUser.find((u) => u.userId === heavyUser.id);

      assert.ok(lightRow);
      assert.ok(heavyRow);
      assert.ok(lightRow.estimatedCostVnd < HEAVY_USER_MONTHLY_COST_WARN_VND);
      assert.equal(lightRow.heavyCostAlert, false);
      assert.ok(heavyRow.estimatedCostVnd >= HEAVY_USER_MONTHLY_COST_WARN_VND);
      assert.equal(heavyRow.heavyCostAlert, true);

      // Verify AdminTelemetryTab renders the amber heavy-cost badge
      const tabSource = await fs.readFile(
        path.join(process.cwd(), 'src/components/admin/tabs/AdminTelemetryTab.tsx'),
        'utf8'
      );
      assert.match(tabSource, /row\.heavyCostAlert/);
      assert.match(tabSource, /Cảnh báo chi phí cao \(≥35k\)/);
    } finally {
      for (const k of envKeys) {
        if (prevEnv[k] === undefined) delete process.env[k];
        else process.env[k] = prevEnv[k];
      }
      invalidateLocalAuthDbCache();
      invalidateLocalTelemetryCache();
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Sprint D1 — Tutor Companion Speaking & Writing NDJSON Streaming', () => {
  it('supports stream:true NDJSON progress + result + done while preserving JSON backward compatibility', async () => {
    const routeSource = await fs.readFile(
      path.join(process.cwd(), 'src/app/api/tutor-companion/route.ts'),
      'utf8'
    );

    assert.match(routeSource, /application\/x-ndjson/);
    assert.match(routeSource, /Cô My đang chấm bài theo tiêu chí chuẩn\.\.\./);
    assert.match(routeSource, /type:\s*'status'/);
    assert.match(routeSource, /type:\s*'result'/);
    assert.match(routeSource, /type:\s*'done'/);
    assert.match(routeSource, /payload\.stream\s*===\s*true/);
    assert.match(routeSource, /if\s*\(wantsStream\)\s*\{\s*return\s+createCompanionNdjsonStreamResponse/);
    // Quota guard and refund invariants remain intact
    assert.match(routeSource, /checkAndConsumeSwGradeQuota/);
    assert.match(routeSource, /refundQuotaIfConsumed/);
    // Backward-compatible JSON branch remains intact when stream is not requested
    assert.match(routeSource, /return\s+NextResponse\.json\(outcome\.data/);
  });
});
