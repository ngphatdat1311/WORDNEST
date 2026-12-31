import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionToken, mapUserRow } from '../cloudflare/d1-worker/src/helpers.ts';
import worker from '../cloudflare/d1-worker/src/index.ts';
import type { D1Database, Env, R2Bucket } from '../cloudflare/d1-worker/src/types.ts';

function createMockR2(files: Record<string, Uint8Array>): R2Bucket {
  return {
    async head(key: string) {
      const buf = files[key];
      if (!buf) return null;
      return { key, size: buf.byteLength, httpMetadata: { contentType: 'audio/mpeg' } };
    },
    async get(key: string, options?: { range?: { offset?: number; length?: number } }) {
      const buf = files[key];
      if (!buf) return null;
      const start = options?.range?.offset ?? 0;
      const len = options?.range?.length ?? buf.byteLength - start;
      const slice = buf.subarray(start, start + len);
      const stream = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(slice);
          c.close();
        },
      });
      return {
        key,
        size: buf.byteLength,
        httpMetadata: { contentType: 'audio/mpeg' },
        body: stream,
        async arrayBuffer() {
          return slice.slice().buffer as ArrayBuffer;
        },
      };
    },
  };
}

function createMockD1ForUsers(users: Array<Record<string, unknown>>): D1Database {
  const byId = new Map(users.map((u) => [String(u.id), u]));
  return {
    prepare(query: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          args = values;
          return stmt;
        },
        async first<T = Record<string, unknown>>() {
          if (query.includes('FROM users WHERE id =')) {
            return (byId.get(String(args[0])) as T) || null;
          }
          if (query.includes('FROM user_devices')) {
            return ({ id: 'dev_1', user_id: String(args[0]) } as unknown) as T;
          }
          return null;
        },
        async all<T = Record<string, unknown>>() {
          return { results: [] as T[] };
        },
        async run() {
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
    async batch() {
      return [];
    },
  };
}

// helper removed — uses createSessionToken from worker helpers directly

test('Worker Private R2: /public/assets/* & /public/ota/manifest enforce JWT, tier, Range 206/416, 503 unbound, private no-store, 0 answerKeys', async () => {
  const secret = 'test_worker_secret_0123456789abcdef';
  const pwHash = 'pbkdf2$100000$salt$hash';
  const nowIso = new Date().toISOString();
  const futureIso = new Date(Date.now() + 86400_000 * 30).toISOString();

  const users = [
    {
      id: 'u_free',
      username: 'free',
      display_name: 'Free',
      role: 'learner',
      password_hash: pwHash,
      disabled: 0,
      must_change_password: 0,
      totp_enabled: 0,
      totp_secret: null,
      totp_recovery_hashes: '[]',
      email: null,
      email_verified: 0,
      google_sub: null,
      plan_tier: 'free',
      plan_expires_at: null,
      club_name: null,
      created_at: nowIso,
      updated_at: nowIso,
      last_login_at: nowIso,
    },
    {
      id: 'u_paid',
      username: 'paid',
      display_name: 'Paid',
      role: 'learner',
      password_hash: pwHash,
      disabled: 0,
      must_change_password: 0,
      totp_enabled: 0,
      totp_secret: null,
      totp_recovery_hashes: '[]',
      email: null,
      email_verified: 0,
      google_sub: null,
      plan_tier: 'pro',
      plan_expires_at: futureIso,
      club_name: null,
      created_at: nowIso,
      updated_at: nowIso,
      last_login_at: nowIso,
    },
  ];

  const payload = new Uint8Array(4096);
  for (let i = 0; i < payload.length; i++) payload[i] = i % 251;

  const db = createMockD1ForUsers(users);
  const r2 = createMockR2({
    'exam-audio/toeic-ai-600-t1-lc.mp3': payload,
    'exam-audio/toeic-ai-450-t1-lc.mp3': payload,
    'audio/mini-lc-01.mp3': payload,
  });
  const env: Env = { DB: db, WORKER_SECRET: secret, EXAM_ASSETS: r2 };
  const ctx = { waitUntil() {} };

  const freeToken = await createSessionToken(mapUserRow(users[0]), 3600, env, 'dev_1');
  const paidToken = await createSessionToken(mapUserRow(users[1]), 3600, env, 'dev_1');

  // 1. Unauthenticated -> 401
  const unauthRes = await worker.fetch(
    new Request('https://worker.test/public/assets/exam-audio/toeic-ai-600-t1-lc.mp3'),
    env,
    ctx
  );
  assert.equal(unauthRes.status, 401);

  // 2. Free user -> 403 on paid audio & mini-lc
  const freePaidRes = await worker.fetch(
    new Request('https://worker.test/public/assets/exam-audio/toeic-ai-600-t1-lc.mp3', {
      headers: { Authorization: `Bearer ${freeToken}` },
    }),
    env,
    ctx
  );
  assert.equal(freePaidRes.status, 403);
  assert.match(freePaidRes.headers.get('cache-control') || '', /private, no-store/i);

  const freeMiniRes = await worker.fetch(
    new Request('https://worker.test/public/assets/audio/mini-lc-01.mp3', {
      headers: { Authorization: `Bearer ${freeToken}` },
    }),
    env,
    ctx
  );
  assert.equal(freeMiniRes.status, 403);

  // 3. Free user -> 200 on free sample
  const freeSampleRes = await worker.fetch(
    new Request('https://worker.test/public/assets/exam-audio/toeic-ai-450-t1-lc.mp3', {
      headers: { Authorization: `Bearer ${freeToken}` },
    }),
    env,
    ctx
  );
  assert.equal(freeSampleRes.status, 200);

  // 4. Paid user -> Range 206 & 416 & HEAD with private, no-store
  const rangeRes = await worker.fetch(
    new Request('https://worker.test/public/assets/exam-audio/toeic-ai-600-t1-lc.mp3', {
      headers: { Authorization: `Bearer ${paidToken}`, Range: 'bytes=100-199' },
    }),
    env,
    ctx
  );
  assert.equal(rangeRes.status, 206);
  assert.equal(rangeRes.headers.get('content-range'), 'bytes 100-199/4096');
  assert.equal(rangeRes.headers.get('content-length'), '100');
  assert.match(rangeRes.headers.get('cache-control') || '', /private, no-store/i);
  assert.equal(rangeRes.headers.get('vary'), 'Authorization');
  const rangeBytes = new Uint8Array(await rangeRes.arrayBuffer());
  assert.equal(rangeBytes.length, 100);
  assert.equal(rangeBytes[0], 100);

  const badRange = await worker.fetch(
    new Request('https://worker.test/public/assets/exam-audio/toeic-ai-600-t1-lc.mp3', {
      headers: { Authorization: `Bearer ${paidToken}`, Range: 'bytes=99999-100000' },
    }),
    env,
    ctx
  );
  assert.equal(badRange.status, 416);

  // 5. Unbound R2 -> 503 fail-closed
  const unboundRes = await worker.fetch(
    new Request('https://worker.test/public/assets/exam-audio/toeic-ai-600-t1-lc.mp3', {
      headers: { Authorization: `Bearer ${paidToken}` },
    }),
    { DB: db, WORKER_SECRET: secret },
    ctx
  );
  assert.equal(unboundRes.status, 503);

  // 6. GET /public/ota/manifest filters by tier and emits ZERO answerKeys
  const freeManifestRes = await worker.fetch(
    new Request('https://worker.test/public/ota/manifest', {
      headers: { Authorization: `Bearer ${freeToken}` },
    }),
    env,
    ctx
  );
  assert.equal(freeManifestRes.status, 200);
  const freeManifest = await freeManifestRes.json();
  assert.equal(freeManifest.exams.length, 2);
  assert.equal('answerKeys' in freeManifest, false);

  const paidManifestRes = await worker.fetch(
    new Request('https://worker.test/public/ota/manifest', {
      headers: { Authorization: `Bearer ${paidToken}` },
    }),
    env,
    ctx
  );
  assert.equal(paidManifestRes.status, 200);
  const paidManifest = await paidManifestRes.json();
  assert.equal(paidManifest.exams.length, 28);
  assert.equal('answerKeys' in paidManifest, false);
});
