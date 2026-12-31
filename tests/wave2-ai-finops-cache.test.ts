import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildCachedTutorResponse,
  buildTutorQaCacheKey,
  clearTutorQaCache,
  createTutorQaCache,
  getTutorQaCacheEntry,
  TUTOR_QA_CACHE_MAX_ENTRIES,
  TUTOR_QA_CACHE_TTL_MS,
  wrapGeminiStreamForQaCache,
} from '../src/lib/tutor-qa-cache.server.ts';
import {
  classifyAiModelPricingGroup,
  estimateAiEventCost,
  getAdminTelemetrySummary,
  getAiModelPricingTable,
  invalidateLocalTelemetryCache,
  recordAiTokenUsage,
  roundEstimatedUsd,
  roundEstimatedVnd,
} from '../src/lib/telemetry.server.ts';
import {
  dbCreateUser,
  invalidateLocalAuthDbCache,
} from '../src/lib/auth-db.server.ts';

describe('Wave 2A — Turn 1 Tutor QA Cache (LRU + TTL + NDJSON Tap)', () => {
  it('only builds cache keys for Turn 1 standard prompts on WordNest exclusive exams', () => {
    const baseInput = {
      examId: 'toeic-ai-450-t1-rc',
      examOrigin: 'ai_generated',
      isCustomPdf: false,
      isClientCustomExam: false,
      questionNumber: 101,
      referencedQuestionNumbers: [101],
      chatHistoryLength: 0,
      backendMode: 'auto' as const,
      personaId: 'mai' as const,
      pedagogy: 'direct' as const,
      trigger: 'student_ask' as const,
      speedProfile: 'fast' as const,
      suppressAnswerReveal: false,
      userAnswer: 'B',
      studentMessage: 'Giải thích câu này giúp mình',
      hasPdfAttachment: false,
    };

    const key1 = buildTutorQaCacheKey(baseInput);
    assert.ok(key1, 'Expected valid Turn 1 cache key for exclusive WordNest exam');
    assert.match(key1, /^v1\|toeic-ai-450-t1-rc\|q101\|.*\|explain$/);

    // Default empty message on after_answer is eligible
    const keyDefault = buildTutorQaCacheKey({
      ...baseInput,
      trigger: 'after_answer',
      studentMessage: '',
    });
    assert.ok(keyDefault);
    assert.match(keyDefault, /\|default$/);

    // Turn 2+ (chatHistoryLength > 0) MUST bypass cache
    assert.equal(buildTutorQaCacheKey({ ...baseInput, chatHistoryLength: 2 }), null);

    // Free-form or quoted student questions MUST bypass cache
    assert.equal(
      buildTutorQaCacheKey({
        ...baseInput,
        studentMessage: 'Tại sao không dùng "implementing" thay vì "implemented" ở đây?',
      }),
      null
    );

    // Asking about a different question number MUST bypass cache
    assert.equal(
      buildTutorQaCacheKey({
        ...baseInput,
        referencedQuestionNumbers: [101, 105],
      }),
      null
    );

    // Non-exclusive / custom PDF / client custom exam MUST bypass cache
    assert.equal(
      buildTutorQaCacheKey({
        ...baseInput,
        examId: 'ets-2024-t1-rc',
        examOrigin: 'official_book',
      }),
      null
    );
    assert.equal(buildTutorQaCacheKey({ ...baseInput, isCustomPdf: true }), null);
    assert.equal(buildTutorQaCacheKey({ ...baseInput, isClientCustomExam: true }), null);
  });

  it('enforces LRU eviction and TTL expiration deterministically', () => {
    assert.equal(TUTOR_QA_CACHE_MAX_ENTRIES, 300);
    assert.equal(TUTOR_QA_CACHE_TTL_MS, 6 * 60 * 60 * 1000);

    let fakeNow = 1_700_000_000_000;
    const cache = createTutorQaCache({
      maxEntries: 2,
      ttlMs: 10_000,
      now: () => fakeNow,
    });

    const samplePayload = (label: string) => ({
      actions: [{ type: 'speak' as const, text: label }],
      summaryText: label,
      voiceScript: label,
      replyChips: ['Hỏi thêm'],
      provider: 'gemini-stream:gemini-3.5-flash-lite',
    });

    cache.set('k1', samplePayload('Ans 1'));
    cache.set('k2', samplePayload('Ans 2'));
    // Refresh k1 so k2 becomes least-recently-used
    assert.equal(cache.get('k1')?.summaryText, 'Ans 1');

    // Adding k3 should evict k2 (not k1)
    cache.set('k3', samplePayload('Ans 3'));
    assert.equal(cache.get('k2'), null);
    assert.equal(cache.get('k1')?.summaryText, 'Ans 1');
    assert.equal(cache.get('k3')?.summaryText, 'Ans 3');
    assert.equal(cache.getStats().evictions, 1);

    // Advance clock past TTL -> entry expires
    fakeNow += 11_000;
    assert.equal(cache.get('k1'), null);
    assert.equal(cache.get('k3'), null);
    assert.equal(cache.size(), 0);
  });

  it('emits cached NDJSON stream with cached:true and only caches clean Gemini done events', async () => {
    clearTutorQaCache();

    // 1. Clean Gemini stream gets captured by wrapGeminiStreamForQaCache
    const enc = new TextEncoder();
    const cleanLines =
      [
        JSON.stringify({ type: 'delta', text: 'Đáp án đúng là A.' }),
        JSON.stringify({ type: 'clause', text: 'Đáp án đúng là A.' }),
        JSON.stringify({
          type: 'done',
          actions: [{ type: 'speak', text: 'Đáp án đúng là A.' }],
          summaryText: 'Đáp án đúng là A.',
          voiceScript: 'Đáp án đúng là A.',
          replyChips: ['Giải thích thêm'],
          provider: 'gemini-stream:gemini-3.5-flash-lite',
          latencyMs: 920,
        }),
      ].join('\n') + '\n';

    const cleanRes = new Response(enc.encode(cleanLines), {
      status: 200,
      headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8' },
    });
    const wrappedClean = wrapGeminiStreamForQaCache(cleanRes, 'test-clean-key');
    const passthroughText = await wrappedClean.text();
    assert.equal(passthroughText, cleanLines);

    const cached = getTutorQaCacheEntry('test-clean-key');
    assert.ok(cached, 'Expected clean Gemini stream to be stored in Turn 1 cache');
    assert.equal(cached.summaryText, 'Đáp án đúng là A.');

    // 2. Cached NDJSON response includes cached: true and valid NDJSON frames
    const hitRes = buildCachedTutorResponse(cached, 4, true);
    assert.equal(hitRes.status, 200);
    const hitLines = (await hitRes.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as Record<string, unknown>);
    const doneFrame = hitLines.find((f) => f.type === 'done');
    assert.ok(doneFrame);
    assert.equal(doneFrame.cached, true);
    assert.equal(doneFrame.provider, 'gemini-stream:gemini-3.5-flash-lite');

    // 3. Offline Coach fallback stream MUST NOT be cached
    const offlineLines =
      JSON.stringify({
        type: 'done',
        actions: [{ type: 'speak', text: 'Offline fallback' }],
        summaryText: 'Offline fallback',
        replyChips: [],
        provider: 'offline-coach',
        fallbackReason: 'gemini-stream-http-429',
        latencyMs: 50,
      }) + '\n';
    const offlineRes = new Response(enc.encode(offlineLines), { status: 200 });
    await wrapGeminiStreamForQaCache(offlineRes, 'test-offline-key').text();
    assert.equal(getTutorQaCacheEntry('test-offline-key'), null);

    clearTutorQaCache();
  });
});

describe('Wave 2A — Telemetry FinOps Cost Estimation (USD & VND)', () => {
  it('classifies flash-lite, flash, and tts/aoede pricing groups and computes USD/VND with env override', () => {
    assert.equal(classifyAiModelPricingGroup('gemini-3.5-flash-lite', 'exam-tutor'), 'flash-lite');
    assert.equal(classifyAiModelPricingGroup('gemini-flash-lite-latest', 'ai-coach'), 'flash-lite');
    assert.equal(classifyAiModelPricingGroup('gemini-3.8-flash', 'exam-tutor'), 'flash');
    assert.equal(classifyAiModelPricingGroup('gemini-3.8-flash-lite-tts', 'tutor-tts'), 'tts');
    assert.equal(classifyAiModelPricingGroup('aoede-voice', 'tutor-tts'), 'tts');

    const customPricing = getAiModelPricingTable({
      WORDNEST_USD_TO_VND_RATE: '26000',
      WORDNEST_PRICE_FLASH_LITE_INPUT_USD_PER_1M: '0.10',
      WORDNEST_PRICE_FLASH_LITE_OUTPUT_USD_PER_1M: '0.40',
      WORDNEST_PRICE_FLASH_INPUT_USD_PER_1M: '0.30',
      WORDNEST_PRICE_FLASH_OUTPUT_USD_PER_1M: '2.50',
      WORDNEST_PRICE_TTS_INPUT_USD_PER_1M: '0.50',
      WORDNEST_PRICE_TTS_OUTPUT_USD_PER_1M: '10.00',
    });

    // 1M input + 1M output on flash-lite => $0.50 => 13,000 VND
    const liteCost = estimateAiEventCost(
      {
        model: 'gemini-3.5-flash-lite',
        endpoint: 'exam-tutor',
        promptTokens: 1_000_000,
        completionTokens: 1_000_000,
      },
      customPricing
    );
    assert.equal(liteCost.pricingGroup, 'flash-lite');
    assert.equal(roundEstimatedUsd(liteCost.costUsd), 0.5);
    assert.equal(roundEstimatedVnd(liteCost.costVnd), 13_000);

    // 500k input + 200k output on flash => $0.15 + $0.50 = $0.65 => 16,900 VND
    const flashCost = estimateAiEventCost(
      {
        model: 'gemini-3.8-flash',
        endpoint: 'exam-tutor',
        promptTokens: 500_000,
        completionTokens: 200_000,
      },
      customPricing
    );
    assert.equal(flashCost.pricingGroup, 'flash');
    assert.equal(roundEstimatedUsd(flashCost.costUsd), 0.65);
    assert.equal(roundEstimatedVnd(flashCost.costVnd), 16_900);

    // 100k input + 100k output on tts => $0.05 + $1.00 = $1.05 => 27,300 VND
    const ttsCost = estimateAiEventCost(
      {
        model: 'gemini-3.8-flash-lite-tts',
        endpoint: 'tutor-tts',
        promptTokens: 100_000,
        completionTokens: 100_000,
      },
      customPricing
    );
    assert.equal(ttsCost.pricingGroup, 'tts');
    assert.equal(roundEstimatedUsd(ttsCost.costUsd), 1.05);
    assert.equal(roundEstimatedVnd(ttsCost.costVnd), 27_300);
  });

  it('exposes estimatedCostUsd & estimatedCostVnd in getAdminTelemetrySummary while preserving existing fields', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'wordnest-wave2a-finops-'));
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

      const created = await dbCreateUser({
        username: 'finops_learner',
        password: 'TestPassword123!',
        displayName: 'FinOps Learner',
        role: 'learner',
        actor: 'system_test',
      });

      await recordAiTokenUsage({
        userId: created.id,
        username: created.username,
        endpoint: 'exam-tutor',
        model: 'gemini-3.5-flash-lite',
        promptTokens: 200_000,
        completionTokens: 100_000,
        latencyMs: 650,
      });
      await recordAiTokenUsage({
        userId: created.id,
        username: created.username,
        endpoint: 'tutor-tts',
        model: 'gemini-3.8-flash-lite-tts',
        promptTokens: 10_000,
        completionTokens: 20_000,
        latencyMs: 420,
      });

      const summary = await getAdminTelemetrySummary();
      assert.equal(summary.tokens.allTime.requests, 2);
      assert.equal(summary.tokens.allTime.totalTokens, 330_000);
      assert.ok(summary.tokens.allTime.estimatedCostUsd > 0);
      assert.ok(summary.tokens.allTime.estimatedCostVnd > 0);
      assert.equal(
        summary.tokens.today.estimatedCostUsd,
        summary.tokens.allTime.estimatedCostUsd
      );
      assert.equal(
        summary.tokens.last7Days.estimatedCostVnd,
        summary.tokens.allTime.estimatedCostVnd
      );

      const userRow = summary.tokens.byUser.find((u) => u.userId === created.id);
      assert.ok(userRow);
      assert.ok(userRow.estimatedCostUsd > 0);
      assert.ok(userRow.estimatedCostVnd > 0);

      const ttsEp = summary.tokens.byEndpoint.find((e) => e.endpoint === 'tutor-tts');
      assert.ok(ttsEp);
      assert.ok(ttsEp.estimatedCostUsd > 0);
      assert.ok(ttsEp.estimatedCostVnd > 0);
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
