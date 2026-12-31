import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  GEMINI_DEEP_MODELS,
  GEMINI_FAST_MODELS,
  GEMINI_LITE_MODELS,
  GEMINI_MULTIMODAL_MODELS,
  isAiEcoModeActive,
  resolveEffectiveModelChain,
} from '../src/lib/ai-models.ts';
import {
  distributedRateLimitCheck,
  distributedRateLimitRecord,
  resetDistributedRateLimitsForTests,
} from '../src/lib/auth/distributed-rate-limit.server.ts';
import {
  commercialConsumeQuotaIfBelowLimit,
  commercialListUserQuotas,
  commercialRefundQuota,
  invalidateLocalCommercialDbCache,
} from '../src/lib/commercial-db.server.ts';

const REPO_ROOT = process.cwd();

const SIX_HOT_ROUTES = [
  'src/app/api/auth/register/verify/route.ts',
  'src/app/api/auth/forgot-password/reset/route.ts',
  'src/app/api/billing/checkout/route.ts',
  'src/app/api/billing/redeem/route.ts',
  'src/app/api/admin/export-csv/route.ts',
  'src/app/api/exam-tutor/route.ts',
] as const;

function withIsolatedLocalEnv<T>(fn: () => Promise<T>): Promise<T> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-b2-test-'));
  const snapshot = {
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_AI_ECO_MODE: process.env.WORDNEST_AI_ECO_MODE,
  };

  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  delete process.env.WORDNEST_D1_WORKER_URL;
  delete process.env.WORDNEST_D1_API_SECRET;
  delete process.env.WORDNEST_CLOUD_URL;
  delete process.env.WORDNEST_AI_ECO_MODE;
  invalidateLocalCommercialDbCache();
  resetDistributedRateLimitsForTests();

  return fn().finally(() => {
    for (const [key, value] of Object.entries(snapshot)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    invalidateLocalCommercialDbCache();
    resetDistributedRateLimitsForTests();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
}

test('B2-01: all 6 sensitive hot routes are wired to distributedRateLimitCheck and exam-tutor stays under 850 lines', () => {
  for (const relPath of SIX_HOT_ROUTES) {
    const absPath = path.join(REPO_ROOT, relPath);
    const source = fs.readFileSync(absPath, 'utf8');
    assert.match(
      source,
      /distributedRateLimitCheck/,
      `${relPath} must call distributedRateLimitCheck`
    );
    assert.match(
      source,
      /distributedRateLimitRecord/,
      `${relPath} must record distributed D1 counters via distributedRateLimitRecord`
    );
    assert.match(
      source,
      /status:\s*429/,
      `${relPath} must return HTTP 429 when rate-limited`
    );
  }

  const examTutorLines = fs
    .readFileSync(path.join(REPO_ROOT, 'src/app/api/exam-tutor/route.ts'), 'utf8')
    .split('\n').length;
  assert.ok(
    examTutorLines < 850,
    `src/app/api/exam-tutor/route.ts must stay < 850 lines (got ${examTutorLines})`
  );
});

test('B2-02: distributedRateLimitCheck falls back cleanly to local_memory in local_file mode', async () => {
  await withIsolatedLocalEnv(async () => {
    const first = await distributedRateLimitCheck({
      scope: 'b2_test_scope',
      key: 'user-1',
      limit: 2,
      windowSec: 60,
    });
    assert.equal(first.allowed, true);
    assert.equal(first.backend, 'local_memory');

    await distributedRateLimitRecord({
      scope: 'b2_test_scope',
      key: 'user-1',
      limit: 2,
      windowSec: 60,
    });
    await distributedRateLimitRecord({
      scope: 'b2_test_scope',
      key: 'user-1',
      limit: 2,
      windowSec: 60,
    });

    const blocked = await distributedRateLimitCheck({
      scope: 'b2_test_scope',
      key: 'user-1',
      limit: 2,
      windowSec: 60,
    });
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.backend, 'local_memory');
    assert.ok((blocked.retryAfterSec ?? 0) >= 1);
  });
});

test('B2-03: resolveEffectiveModelChain Auto-Eco Switch prioritizes GEMINI_LITE_MODELS when active', async () => {
  await withIsolatedLocalEnv(async () => {
    assert.equal(isAiEcoModeActive(), false);
    assert.deepEqual(resolveEffectiveModelChain('deep'), GEMINI_DEEP_MODELS);
    assert.deepEqual(resolveEffectiveModelChain('fast'), GEMINI_FAST_MODELS);
    assert.deepEqual(resolveEffectiveModelChain('multimodal'), GEMINI_MULTIMODAL_MODELS);
    assert.deepEqual(resolveEffectiveModelChain('lite'), GEMINI_LITE_MODELS);

    // Explicit ecoMode: true puts GEMINI_LITE_MODELS first without duplicates
    const ecoDeep = resolveEffectiveModelChain('deep', { ecoMode: true });
    assert.deepEqual(ecoDeep.slice(0, GEMINI_LITE_MODELS.length), [...GEMINI_LITE_MODELS]);
    assert.equal(new Set(ecoDeep).size, ecoDeep.length);
    assert.ok(ecoDeep.includes('gemini-3.8-flash'), 'deep fallback should remain after lite models');

    // Budget utilization >= 80% auto-enables Eco Switch; 79% keeps normal deep chain
    assert.deepEqual(resolveEffectiveModelChain('deep', { budgetUtilizationRatio: 0.79 }), GEMINI_DEEP_MODELS);
    const budgetEco = resolveEffectiveModelChain('deep', { budgetUtilizationRatio: 0.8 });
    assert.deepEqual(budgetEco.slice(0, GEMINI_LITE_MODELS.length), [...GEMINI_LITE_MODELS]);

    // Env WORDNEST_AI_ECO_MODE=1 activates Eco Switch when ecoMode option is omitted
    process.env.WORDNEST_AI_ECO_MODE = '1';
    assert.equal(isAiEcoModeActive(), true);
    const envEco = resolveEffectiveModelChain('deep');
    assert.deepEqual(envEco.slice(0, GEMINI_LITE_MODELS.length), [...GEMINI_LITE_MODELS]);

    // Explicit ecoMode: false overrides env flag
    assert.deepEqual(resolveEffectiveModelChain('deep', { ecoMode: false }), GEMINI_DEEP_MODELS);
  });
});

test('B2-04: commercialRefundQuota safely decrements usedCount in local_file mode with idempotency and zero floor', async () => {
  await withIsolatedLocalEnv(async () => {
    const userId = 'u_local_refund_test';
    const periodKey = '2026-12-31';
    const metric = 'tutor_turns' as const;

    // Refund when nothing was consumed yet -> no-op, never negative
    const emptyRefund = await commercialRefundQuota({
      userId,
      periodKey,
      metric,
      delta: 1,
      refundId: 'ref-empty-1',
    });
    assert.equal(emptyRefund.refunded, false);
    assert.equal(emptyRefund.usedCount, 0);

    // Consume 3 turns
    const c1 = await commercialConsumeQuotaIfBelowLimit({
      userId,
      periodKey,
      metric,
      delta: 3,
      maxLimit: 10,
    });
    assert.equal(c1.consumed, true);
    assert.equal(c1.usedCount, 3);

    // Refund 1 turn -> decrements to 2
    const r1 = await commercialRefundQuota({
      userId,
      periodKey,
      metric,
      delta: 1,
      refundId: 'ref-turn-1',
    });
    assert.equal(r1.refunded, true);
    assert.equal(r1.usedCount, 2);

    // Duplicate refundId -> idempotent, does not double-refund
    const r1Dup = await commercialRefundQuota({
      userId,
      periodKey,
      metric,
      delta: 1,
      refundId: 'ref-turn-1',
    });
    assert.equal(r1Dup.refunded, false);
    assert.equal(r1Dup.duplicate, true);
    assert.equal(r1Dup.usedCount, 2);

    // Oversized delta clamps safely to 0 (non-negative)
    const rClamp = await commercialRefundQuota({
      userId,
      periodKey,
      metric,
      delta: 5,
      refundId: 'ref-clamp-1',
    });
    assert.equal(rClamp.refunded, true);
    assert.equal(rClamp.usedCount, 0);

    // Persisted value matches 0
    const quotas = await commercialListUserQuotas(userId);
    const entry = quotas.find((q) => q.periodKey === periodKey && q.metric === metric);
    assert.ok(entry);
    assert.equal(entry.usedCount, 0);
  });
});
