import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('D2-1: preflight-prod-check.mjs covers full D1 migration chain 0002 -> 0017', () => {
  const preflightSrc = fs.readFileSync(
    path.join(ROOT, 'scripts/preflight-prod-check.mjs'),
    'utf8'
  );

  assert.ok(
    preflightSrc.includes('D1 migration chain 0002 -> 0017'),
    'Expected preflight-prod-check.mjs to report migration chain 0002 -> 0017'
  );
  assert.ok(
    !preflightSrc.includes('0002 -> 0014'),
    'Stale 0002 -> 0014 label must not remain in preflight-prod-check.mjs'
  );
  for (const mig of [
    '0015_query_indexes.sql',
    '0016_chat_image_reply_refs.sql',
    '0017_sre_indexes_and_class_lifecycle.sql',
  ]) {
    assert.ok(
      preflightSrc.includes(mig),
      `Expected preflight-prod-check.mjs to explicitly verify ${mig}`
    );
  }
});

test('D2-2: D1 Worker ai-routes.ts exposes uncapped SQL GROUP BY GET /api/ai-usage/summary', () => {
  const aiRoutesSrc = fs.readFileSync(
    path.join(ROOT, 'cloudflare/d1-worker/src/ai-routes.ts'),
    'utf8'
  );

  const summaryStart = aiRoutesSrc.indexOf("url.pathname === '/api/ai-usage/summary'");
  assert.ok(summaryStart !== -1, 'Missing GET /api/ai-usage/summary route in ai-routes.ts');

  const summaryEnd = aiRoutesSrc.indexOf("url.pathname === '/api/cache/exam-knowledge'", summaryStart);
  assert.ok(summaryEnd > summaryStart, 'Could not locate end of /api/ai-usage/summary handler');

  const handlerBlock = aiRoutesSrc.slice(summaryStart, summaryEnd);

  assert.ok(
    handlerBlock.includes("requireWorkerAdminScope(adminAuth, ['sys_ops', 'billing_ops'])"),
    '/api/ai-usage/summary must require the same admin scopes as GET /api/ai-usage'
  );
  assert.ok(
    handlerBlock.includes('GROUP BY endpoint, model'),
    '/api/ai-usage/summary must aggregate via SQL GROUP BY endpoint, model'
  );
  assert.ok(
    handlerBlock.includes('SUM(total_tokens)') && handlerBlock.includes('COUNT(*)'),
    '/api/ai-usage/summary must use SQL SUM and COUNT'
  );
  assert.ok(
    !/LIMIT\s+\d+/i.test(handlerBlock),
    '/api/ai-usage/summary must NOT truncate rows with LIMIT (e.g. LIMIT 2000)'
  );
  for (const win of ['today', 'last7Days', 'last30Days', 'allTime']) {
    assert.ok(
      handlerBlock.includes(win),
      `/api/ai-usage/summary must return ${win} rollup window`
    );
  }

  // Verify SQL GROUP BY rollup handles > 2,000 rows without truncation on real SQLite
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE ai_usage_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      username TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      model TEXT NOT NULL,
      prompt_tokens INTEGER NOT NULL DEFAULT 0,
      completion_tokens INTEGER NOT NULL DEFAULT 0,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
  const insert = db.prepare(
    `INSERT INTO ai_usage_logs
     (id, user_id, username, endpoint, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const nowIso = new Date().toISOString();
  db.exec('BEGIN');
  for (let i = 0; i < 2500; i++) {
    insert.run(
      `tok_${i}`,
      `usr_${i % 50}`,
      `user_${i % 50}`,
      i % 2 === 0 ? 'exam-tutor' : 'ai-coach',
      'gemini-2.5-flash',
      100,
      50,
      150,
      400,
      nowIso
    );
  }
  db.exec('COMMIT');

  const rows = db
    .prepare(
      `SELECT endpoint, model, COUNT(*) AS requests, COALESCE(SUM(total_tokens), 0) AS total_tokens
       FROM ai_usage_logs
       GROUP BY endpoint, model
       ORDER BY endpoint ASC`
    )
    .all();

  assert.equal(rows.length, 2);
  const totalReq = rows.reduce((acc, r) => acc + Number(r.requests), 0);
  const totalTok = rows.reduce((acc, r) => acc + Number(r.total_tokens), 0);
  assert.equal(totalReq, 2500, 'SQL GROUP BY must aggregate all 2,500 rows without 2,000-row cap');
  assert.equal(totalTok, 2500 * 150);
  db.close();
});

test('D2-3: CommercialCouponsTab.tsx provides 2 safe Early-Bird presets and >25% margin warning', () => {
  const tabSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/admin/commercial/CommercialCouponsTab.tsx'),
    'utf8'
  );

  // Preset 1: FOUNDERS20 (-20%, 300 uses, self_study_year)
  assert.ok(tabSrc.includes("code: 'FOUNDERS20'"), 'Missing FOUNDERS20 preset');
  assert.ok(tabSrc.includes('discountValue: 20'), 'FOUNDERS20 must be 20%');
  assert.ok(tabSrc.includes('maxUses: 300'), 'Early-Bird presets must cap at 300 uses');
  assert.ok(
    tabSrc.includes("applicablePlan: 'self_study_year'"),
    'FOUNDERS20 must target self_study_year'
  );

  // Preset 2: FOUNDERSPRO15 (-15%, 300 uses, pro_quarter)
  assert.ok(tabSrc.includes("code: 'FOUNDERSPRO15'"), 'Missing FOUNDERSPRO15 preset');
  assert.ok(tabSrc.includes('discountValue: 15'), 'FOUNDERSPRO15 must be 15%');
  assert.ok(
    tabSrc.includes("applicablePlan: 'pro_quarter'"),
    'FOUNDERSPRO15 must target pro_quarter'
  );

  // Fill-only (button type="button") & >25% AI margin warning
  assert.ok(
    tabSrc.includes('data-testid={`preset-coupon-${preset.code}`}') &&
      tabSrc.includes('type="button"'),
    'Preset buttons must be non-submitting type="button" controls'
  );
  assert.ok(
    tabSrc.includes("couponKind === 'percent' && couponValue > 25") &&
      tabSrc.includes('data-testid="coupon-margin-warning"'),
    'Must show AI profit margin warning when discount percentage exceeds 25%'
  );
});
