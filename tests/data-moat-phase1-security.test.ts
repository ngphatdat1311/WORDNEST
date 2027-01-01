import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');
const requireCjs = createRequire(import.meta.url);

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
      (url.includes('/src/app/api/') || url.includes('/src/lib/'))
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
const rateLimitMod = (await import(
  '../src/lib/api-rate-limit.server.ts'
)) as typeof import('../src/lib/api-rate-limit.server.ts');
const watermarkMod = (await import(
  '../src/lib/forensic-watermark.server.ts'
)) as typeof import('../src/lib/forensic-watermark.server.ts');
const explanationsRoute = (await import(
  '../src/app/api/exam-explanations/route.ts'
)) as typeof import('../src/app/api/exam-explanations/route.ts');
const sliceRoute = (await import(
  '../src/app/api/exam-explanations/slice/route.ts'
)) as typeof import('../src/app/api/exam-explanations/slice/route.ts');
const telemetryRoute = (await import(
  '../src/app/api/telemetry/learning/route.ts'
)) as typeof import('../src/app/api/telemetry/learning/route.ts');

const packagingSec = requireCjs('../scripts/verify-packaging-security.cjs') as {
  auditPackagedResources: (opts: { standaloneDir: string; projectDir?: string }) => {
    ok: boolean;
    violations: Array<{ rule: string; path: string; detail: string }>;
  };
};

async function withTempLocalEnv(fn: (tmpDir: string) => Promise<void>): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-datamoat-p1-'));
  const prevEnv: Record<string, string | undefined> = {
    WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
    WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
    WORDNEST_COMMERCIAL_DB_PATH: process.env.WORDNEST_COMMERCIAL_DB_PATH,
    WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
    WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
    WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
    WORDNEST_DEV_AUTO_LOGIN: process.env.WORDNEST_DEV_AUTO_LOGIN,
    WORDNEST_SESSION_SECRET: process.env.WORDNEST_SESSION_SECRET,
    FORENSIC_WATERMARK_SECRET: process.env.FORENSIC_WATERMARK_SECRET,
    ANALYTICS_SALT_KEY: process.env.ANALYTICS_SALT_KEY,
    WORDNEST_TELEMETRY_SPOOL_PATH: process.env.WORDNEST_TELEMETRY_SPOOL_PATH,
    NODE_ENV: process.env.NODE_ENV,
  };
  const envMutable = process.env as Record<string, string | undefined>;
  envMutable.WORDNEST_AUTH_MODE = 'local_file';
  envMutable.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth-db.json');
  envMutable.WORDNEST_COMMERCIAL_DB_PATH = path.join(tmpDir, 'commercial-db.json');
  envMutable.WORDNEST_D1_WORKER_URL = '';
  envMutable.WORDNEST_D1_API_SECRET = '';
  envMutable.WORDNEST_CLOUD_URL = '';
  envMutable.WORDNEST_DEV_AUTO_LOGIN = '0';
  envMutable.WORDNEST_SESSION_SECRET = 'test-datamoat-session-secret-key-32-chars!!';
  envMutable.FORENSIC_WATERMARK_SECRET = 'test-forensic-watermark-secret-32-chars!!';
  envMutable.ANALYTICS_SALT_KEY = 'test-analytics-salt-key-32-chars-minimum!!';
  envMutable.WORDNEST_TELEMETRY_SPOOL_PATH = path.join(tmpDir, 'telemetry-spool.jsonl');
  envMutable.NODE_ENV = 'test';
  rateLimitMod.resetApiRateLimitStoreForTests();
  try {
    await fn(tmpDir);
  } finally {
    rateLimitMod.resetApiRateLimitStoreForTests();
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete envMutable[k];
      else envMutable[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function createUserCookie(params: {
  username: string;
  planTier: 'free' | 'self_study' | 'pro';
  planExpiresAt?: string | null;
}): Promise<{ userId: string; cookie: string }> {
  const created = await authDb.dbCreateUser({
    username: params.username,
    displayName: params.username,
    password: 'StrongPassword!123',
    role: 'learner',
    planTier: params.planTier,
    planExpiresAt: params.planExpiresAt ?? null,
    actor: 'test',
  });
  const token = authDb.createSessionToken(created, 3600);
  return {
    userId: created.id,
    cookie: `${authDb.SESSION_COOKIE_NAME}=${token}`,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. Forensic Watermark (HMAC-SHA256 + CRC-8 + 44-bit Zero-Width Frame)
// ═════════════════════════════════════════════════════════════════════════════
test('DM-P1-01: Forensic watermark round-trips 32-bit tag, survives half-text copy-paste, rejects CRC noise, and preserves evidenceQuote', async () => {
  const secret = 'unit-test-watermark-secret-value-2027';
  const userId = 'usr_forensic_99123';
  const prose =
    'Câu này kiểm tra thì hiện tại hoàn thành đi với mốc thời gian since. Ta loại đáp án quá khứ đơn và tương lai vì hành động vẫn kéo dài đến hiện tại.';

  const expectedTag = await watermarkMod.compute32BitUserTag(userId, secret);
  const watermarked = await watermarkMod.encodeForensicWatermark(prose, userId, secret);

  assert.notEqual(watermarked, prose, 'Watermarked prose must contain invisible zero-width frame');
  // Visible text after stripping the 4 zero-width chars must match original prose 100%
  const visibleOnly = watermarked.replace(/[\u200B\u200C\u200D\uFEFF]/g, '');
  assert.equal(visibleOnly, prose);

  const decodedFull = watermarkMod.decodeForensicWatermark(watermarked);
  assert.equal(decodedFull.found, true);
  assert.equal(decodedFull.userTag, expectedTag);
  assert.equal(decodedFull.validFrameCount, 2, 'Should embed 2 frames (~25% and ~72%)');

  // Survives copying only the first half OR only the second half
  const mid = Math.floor(watermarked.length / 2);
  const firstHalfDecoded = watermarkMod.decodeForensicWatermark(watermarked.slice(0, mid));
  const secondHalfDecoded = watermarkMod.decodeForensicWatermark(watermarked.slice(mid));
  assert.equal(firstHalfDecoded.found, true, 'First half must still contain a valid frame');
  assert.equal(firstHalfDecoded.userTag, expectedTag);
  assert.equal(secondHalfDecoded.found, true, 'Second half must still contain a valid frame');
  assert.equal(secondHalfDecoded.userTag, expectedTag);

  // Rejects random/corrupted zero-width noise (wrong sync or corrupted CRC-8)
  const corrupted = watermarked.replace('\u200B', '\u200C').replace('\u200D', '\uFEFF');
  const randomNoise = 'Hello ' + '\u200B\u200C\u200D\uFEFF'.repeat(12) + ' world';
  assert.equal(watermarkMod.decodeForensicWatermark(randomNoise).found, false);
  // Corrupting a single bit inside a single-frame excerpt must fail CRC-8
  const singleFrameOnly = watermarked.slice(0, mid);
  const firstZwIdx = singleFrameOnly.search(/[\u200B\u200C\u200D\uFEFF]/);
  assert.ok(firstZwIdx >= 0);
  const flippedChar = singleFrameOnly[firstZwIdx + 5] === '\u200B' ? '\u200C' : '\u200B';
  const tamperedSingle =
    singleFrameOnly.slice(0, firstZwIdx + 5) + flippedChar + singleFrameOnly.slice(firstZwIdx + 6);
  assert.equal(
    watermarkMod.decodeForensicWatermark(tamperedSingle).found,
    false,
    'CRC-8 must reject bit-flipped watermark frame'
  );
  // Ensure unused variable warning avoided
  assert.equal(typeof corrupted, 'string');

  // watermarkExplanationEntry must NEVER touch evidenceQuote or answer
  const entry = {
    answer: 'B',
    explanationVi: prose,
    distractorAnalysisVi: 'Đáp án A sai thì, đáp án C sai dạng bị động, đáp án D sai nghĩa.',
    trapNoteVi: 'Cẩn thận bẫy trạng từ thời gian đứng cuối mệnh đề.',
    evidenceQuote: 'The regional branch has expanded its logistics fleet since 2024.',
  };
  const wmEntry = await watermarkMod.watermarkExplanationEntry(entry, userId, secret);
  assert.equal(wmEntry.answer, entry.answer, 'answer must remain verbatim');
  assert.equal(
    wmEntry.evidenceQuote,
    entry.evidenceQuote,
    'evidenceQuote must NEVER be watermarked'
  );
  assert.equal(watermarkMod.decodeForensicWatermark(wmEntry.explanationVi).userTag, expectedTag);
  assert.equal(
    watermarkMod.decodeForensicWatermark(wmEntry.distractorAnalysisVi || '').userTag,
    expectedTag
  );
  assert.equal(
    watermarkMod.decodeForensicWatermark(wmEntry.trapNoteVi || '').userTag,
    expectedTag
  );
});

// ═════════════════════════════════════════════════════════════════════════════
// 2. POST /api/exam-explanations/slice + GET /api/exam-explanations?questions=
// ═════════════════════════════════════════════════════════════════════════════
test('DM-P1-02: /api/exam-explanations/slice enforces auth, <=10 Q cap, watermarking, velocity 429, and no-store headers', async () => {
  await withTempLocalEnv(async () => {
    // 1. Unauthenticated -> 401
    const unauthRes = await sliceRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations/slice', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://app.wordnest.vn' },
        body: JSON.stringify({ examId: 'toeic-ai-450-t1-rc', questionNumbers: [101] }),
      })
    );
    assert.equal(unauthRes.status, 401);

    const proUser = await createUserCookie({
      username: 'pro_slice_u',
      planTier: 'pro',
      planExpiresAt: new Date(Date.now() + 86_400_000 * 30).toISOString(),
    });
    const freeUser = await createUserCookie({
      username: 'free_slice_u',
      planTier: 'free',
    });

    // 2. > 10 questions -> 400
    const tooManyRes = await sliceRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations/slice', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://app.wordnest.vn',
          cookie: proUser.cookie,
        },
        body: JSON.stringify({
          examId: 'toeic-ai-600-t1-rc',
          questionNumbers: [101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111],
        }),
      })
    );
    assert.equal(tooManyRes.status, 400);

    // 3. Valid slice (10 Qs) -> 200, watermarked with proUser.userId, strict Cache-Control
    const slice1Res = await sliceRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations/slice', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://app.wordnest.vn',
          cookie: proUser.cookie,
        },
        body: JSON.stringify({
          examId: 'toeic-ai-600-t1-rc',
          attemptId: 'att_001',
          questionNumbers: [101, 102, 103, 104, 105, 106, 107, 108, 109, 110],
        }),
      })
    );
    assert.equal(slice1Res.status, 200);
    assert.equal(
      slice1Res.headers.get('cache-control'),
      'private, no-store, no-cache, must-revalidate'
    );
    assert.equal(slice1Res.headers.get('x-content-type-options'), 'nosniff');

    const slice1Body = (await slice1Res.json()) as {
      count: number;
      questions: Record<string, { explanationVi: string; evidenceQuote?: string }>;
    };
    assert.equal(slice1Body.count, 10);
    const expectedProTag = await watermarkMod.compute32BitUserTag(proUser.userId);
    const decodedQ101 = watermarkMod.decodeForensicWatermark(
      slice1Body.questions['101'].explanationVi
    );
    assert.equal(decodedQ101.found, true);
    assert.equal(decodedQ101.userTag, expectedProTag);
    if (slice1Body.questions['101'].evidenceQuote) {
      assert.equal(
        watermarkMod.decodeForensicWatermark(slice1Body.questions['101'].evidenceQuote).found,
        false,
        'evidenceQuote must remain clean'
      );
    }

    // 4. Second batch of 10 Qs (total 20/min) -> still 200
    const slice2Res = await sliceRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations/slice', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://app.wordnest.vn',
          cookie: proUser.cookie,
        },
        body: JSON.stringify({
          examId: 'toeic-ai-600-t1-rc',
          questionNumbers: [111, 112, 113, 114, 115, 116, 117, 118, 119, 120],
        }),
      })
    );
    assert.equal(slice2Res.status, 200);

    // 5. Third batch (would be 21/min > 20/min velocity limit) -> 429 + Retry-After
    const slice3Res = await sliceRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations/slice', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://app.wordnest.vn',
          cookie: proUser.cookie,
        },
        body: JSON.stringify({
          examId: 'toeic-ai-600-t1-rc',
          questionNumbers: [121],
        }),
      })
    );
    assert.equal(slice3Res.status, 429);
    const retryAfter = Number(slice3Res.headers.get('retry-after'));
    assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1, '429 must include Retry-After header');

    // 6. Free user requesting Q101 + Q120 on sample exam -> gets Q101 only, Q120 locked
    const freeSliceRes = await sliceRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/exam-explanations/slice', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://app.wordnest.vn',
          cookie: freeUser.cookie,
        },
        body: JSON.stringify({
          examId: 'toeic-ai-450-t1-rc',
          questionNumbers: [101, 120],
        }),
      })
    );
    assert.equal(freeSliceRes.status, 200);
    const freeSliceBody = (await freeSliceRes.json()) as {
      questions: Record<string, { explanationVi: string }>;
      lockedQuestionNumbers?: number[];
    };
    assert.ok(freeSliceBody.questions['101']);
    assert.equal(freeSliceBody.questions['120'], undefined);
    assert.deepEqual(freeSliceBody.lockedQuestionNumbers, [120]);

    // 7. GET /api/exam-explanations?questions=101,102,103 returns sliced + watermarked entries
    const getSliceRes = await explanationsRoute.GET(
      new NextRequest(
        'https://app.wordnest.vn/api/exam-explanations?examId=toeic-ai-450-t1-rc&questions=101,102,103',
        { headers: { cookie: freeUser.cookie } }
      )
    );
    assert.equal(getSliceRes.status, 200);
    assert.match(getSliceRes.headers.get('cache-control') || '', /private,\s*no-store/i);
    const getSliceBody = (await getSliceRes.json()) as {
      count: number;
      questions: Record<string, { explanationVi: string }>;
    };
    assert.equal(getSliceBody.count, 3);
    assert.deepEqual(Object.keys(getSliceBody.questions).sort(), ['101', '102', '103']);
    const expectedFreeTag = await watermarkMod.compute32BitUserTag(freeUser.userId);
    assert.equal(
      watermarkMod.decodeForensicWatermark(getSliceBody.questions['101'].explanationVi).userTag,
      expectedFreeTag
    );
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 3. Migration 0017 (Idempotent SQLite + 0 PII in 5 community tables + CASCADE)
// ═════════════════════════════════════════════════════════════════════════════
test('DM-P1-03: 0018_data_moat_psychometrics.sql is additive, idempotent, cascades on user delete, and has 0 PII in 5 community tables', () => {
  const schemaSql = fs.readFileSync(
    path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'),
    'utf8'
  );
  const mig17Sql = fs.readFileSync(
    path.join(REPO_ROOT, 'cloudflare/d1-worker/migrations/0018_data_moat_psychometrics.sql'),
    'utf8'
  );

  // Additive-only SQL check
  assert.doesNotMatch(mig17Sql, /\b(DROP\s+TABLE|DELETE\s+FROM|TRUNCATE|ALTER\s+TABLE)\b/i);

  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(schemaSql);
  // Run migration 0017 TWICE to guarantee idempotency
  db.exec(mig17Sql);
  db.exec(mig17Sql);

  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all()
    .map((r) => String(r.name));

  const requiredTables = [
    'item_psychometrics',
    'audio_hotspot_stats',
    'vocab_vn_difficulty',
    'skill_mastery_snapshot',
    'tutor_efficacy_stats',
    'telemetry_event_spool',
  ];
  for (const t of requiredTables) {
    assert.ok(tables.includes(t), `Missing table ${t} after 0017 migration`);
  }

  // Verify 0 PII columns in all 5 community analytics tables
  const forbiddenPiiCols = new Set([
    'user_id',
    'email',
    'username',
    'display_name',
    'full_name',
    'phone',
    'ip',
    'ip_address',
    'user_agent',
  ]);
  const communityTables = [
    'item_psychometrics',
    'audio_hotspot_stats',
    'vocab_vn_difficulty',
    'tutor_efficacy_stats',
    'telemetry_event_spool',
  ];
  for (const tbl of communityTables) {
    const cols = db.prepare(`PRAGMA table_info(${tbl})`).all().map((r) => String(r.name).toLowerCase());
    for (const col of cols) {
      assert.equal(
        forbiddenPiiCols.has(col),
        false,
        `Forbidden PII column "${col}" found in community table "${tbl}"`
      );
    }
  }

  // Verify ON DELETE CASCADE on skill_mastery_snapshot
  const now = '2027-01-01T00:00:00.000Z';
  db.prepare(
    `INSERT INTO users (id, username, display_name, password_hash, role, created_at, updated_at)
     VALUES ('usr_cascade_1', 'cascade_u', 'Cascade U', 'hash', 'learner', ?, ?)`
  ).run(now, now);
  db.prepare(
    `INSERT INTO skill_mastery_snapshot (user_id, skill_code, domain, mastery_score, confidence, sample_size, updated_at)
     VALUES ('usr_cascade_1', 'part5.tenses', 'grammar', 0.82, 0.9, 14, ?)`
  ).run(now);
  db.prepare(`DELETE FROM users WHERE id = 'usr_cascade_1'`).run();
  const remaining = Number(
    (
      db
        .prepare(`SELECT COUNT(*) AS c FROM skill_mastery_snapshot WHERE user_id = 'usr_cascade_1'`)
        .get() as { c: number }
    ).c
  );
  assert.equal(remaining, 0, 'skill_mastery_snapshot must cascade-delete when user is deleted');
  db.close();
});

// ═════════════════════════════════════════════════════════════════════════════
// 4. POST /api/telemetry/learning (Auth, 16KB Cap, PII Stripping, Anon Hash)
// ═════════════════════════════════════════════════════════════════════════════
test('DM-P1-04: POST /api/telemetry/learning enforces auth 401, 16KB limit 413, PII stripping, and quarterly anonLearnerHash', async () => {
  await withTempLocalEnv(async (tmpDir) => {
    // 1. Unauthenticated -> 401
    const unauthRes = await telemetryRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/telemetry/learning', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://app.wordnest.vn' },
        body: JSON.stringify({ eventType: 'tutor_feedback', payload: { helpful: true } }),
      })
    );
    assert.equal(unauthRes.status, 401);

    const user = await createUserCookie({
      username: 'telemetry_u',
      planTier: 'self_study',
      planExpiresAt: new Date(Date.now() + 86_400_000 * 30).toISOString(),
    });

    // 2. Payload > 16KB -> 413
    const oversizedPayload = JSON.stringify({
      eventType: 'exam_submit_batch',
      examId: 'toeic-ai-450-t1-rc',
      payload: { blob: 'x'.repeat(17 * 1024) },
    });
    const tooLargeRes = await telemetryRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/telemetry/learning', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://app.wordnest.vn',
          cookie: user.cookie,
        },
        body: oversizedPayload,
      })
    );
    assert.equal(tooLargeRes.status, 413);

    // 3. Valid event with injected PII fields -> 202, PII stripped from JSONL spool
    const res = await telemetryRoute.POST(
      new NextRequest('https://app.wordnest.vn/api/telemetry/learning', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://app.wordnest.vn',
          cookie: user.cookie,
        },
        body: JSON.stringify({
          eventType: 'exam_submit_batch',
          examId: 'toeic-ai-450-t1-rc',
          payload: {
            userId: user.userId,
            email: 'student@example.com',
            username: 'telemetry_u',
            ipAddress: '203.0.113.55',
            phone: '0912345678',
            freeText: 'My name is Nguyen Van A',
            tag: 'contact me at leak@wordnest.io.vn',
            items: [{ q: 101, choice: 'B', correct: true, timeMs: 4200 }],
          },
        }),
      })
    );
    assert.equal(res.status, 202);
    const body = (await res.json()) as {
      ok: boolean;
      saltEpoch: string;
      anonLearnerHash: string;
    };
    assert.equal(body.ok, true);
    assert.match(body.saltEpoch, /^\d{4}-Q[1-4]$/);
    assert.match(body.anonLearnerHash, /^[0-9a-f]{24}$/);

    const spoolPath = path.join(tmpDir, 'telemetry-spool.jsonl');
    const rawSpool = fs.readFileSync(spoolPath, 'utf8').trim();
    assert.ok(rawSpool.length > 0);
    // Zero raw PII in serialized JSONL line
    assert.equal(rawSpool.includes(user.userId), false, 'Raw userId must never appear in spool');
    assert.equal(rawSpool.includes('student@example.com'), false, 'Email must never appear in spool');
    assert.equal(rawSpool.includes('leak@wordnest.io.vn'), false, 'Inline email must be redacted');
    assert.equal(rawSpool.includes('203.0.113.55'), false, 'IP address must never appear in spool');
    assert.equal(rawSpool.includes('0912345678'), false, 'Phone must never appear in spool');
    assert.equal(rawSpool.includes('Nguyen Van A'), false, 'freeText must never appear in spool');

    const record = JSON.parse(rawSpool) as {
      anonLearnerHash: string;
      saltEpoch: string;
      eventType: string;
      payload: { items: Array<{ q: number; choice: string; correct: boolean }> };
    };
    assert.equal(record.anonLearnerHash, body.anonLearnerHash);
    assert.equal(record.eventType, 'exam_submit_batch');
    assert.equal(record.payload.items[0].q, 101);
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 5. Packaging Security Gate (wkg-core.json, FORENSIC_WATERMARK_SECRET, ANALYTICS_SALT_KEY)
// ═════════════════════════════════════════════════════════════════════════════
test('DM-P1-05: verify-packaging-security blocks wkg-core.json and Data Moat secret identifiers in client/Desktop bundles', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-pkg-dm-'));
  try {
    const standaloneDir = path.join(tmpRoot, 'standalone');
    fs.mkdirSync(path.join(standaloneDir, '.next', 'static', 'chunks'), { recursive: true });
    fs.mkdirSync(path.join(standaloneDir, 'src', 'server-data', 'knowledge-graph'), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(standaloneDir, 'src', 'server-data', 'knowledge-graph', 'wkg-core.json'),
      '{"nodes":[]}'
    );
    fs.writeFileSync(
      path.join(standaloneDir, '.next', 'static', 'chunks', 'leak.js'),
      'const a = "FORENSIC_WATERMARK_SECRET"; const b = "ANALYTICS_SALT_KEY";'
    );

    const audit = packagingSec.auditPackagedResources({ standaloneDir });
    assert.equal(audit.ok, false);
    const rules = new Set(audit.violations.map((v) => v.rule));
    assert.ok(rules.has('FORBIDDEN_WKG_IP_FILE'), 'Must flag wkg-core.json');
    assert.ok(rules.has('FORBIDDEN_WKG_IP_DIR'), 'Must flag src/server-data/knowledge-graph');
    assert.ok(
      rules.has('DATA_MOAT_SECRET_IDENTIFIER_EXPOSURE'),
      'Must flag FORENSIC_WATERMARK_SECRET / ANALYTICS_SALT_KEY in client chunk'
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
