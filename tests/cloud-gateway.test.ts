import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import worker from '../cloudflare/d1-worker/src/index.ts';
import {
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  hashRecoveryCode,
} from '../src/lib/admin-totp.server.ts';

interface MockUser {
  id: string;
  username: string;
  display_name: string;
  role: string;
  password_hash: string;
  disabled: number;
  must_change_password: number;
  totp_enabled: number;
  totp_secret: string | null;
  totp_recovery_hashes: string | null;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
}

function createMockD1() {
  const users = new Map<string, MockUser>();
  const progress = new Map<string, Record<string, unknown>>();
  const aiKeys = new Map<string, Record<string, unknown>>();
  const aiUsage: Array<Record<string, unknown>> = [];
  const auditLogs: Array<Record<string, unknown>> = [];

  function prepare(query: string) {
    let bound: unknown[] = [];
    const q = query.replace(/\s+/g, ' ').trim();
    const stmt = {
      bind(...values: unknown[]) {
        bound = values;
        return stmt;
      },
      async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
        if (q.startsWith('PRAGMA table_info(users)')) {
          return {
            results: [
              { name: 'id' },
              { name: 'totp_enabled' },
              { name: 'totp_secret' },
              { name: 'totp_recovery_hashes' },
            ] as T[],
          };
        }
        if (q.includes('FROM users')) {
          return { results: Array.from(users.values()) as unknown as T[] };
        }
        if (q.includes('FROM user_progress')) {
          return { results: Array.from(progress.values()) as unknown as T[] };
        }
        if (q.includes('FROM audit_logs')) {
          return { results: [...auditLogs].reverse() as unknown as T[] };
        }
        if (q.includes('FROM ai_keys WHERE enabled = 1')) {
          return {
            results: Array.from(aiKeys.values()).filter((k) => Number(k.enabled) === 1) as unknown as T[],
          };
        }
        if (q.includes('FROM ai_keys')) {
          return { results: Array.from(aiKeys.values()) as unknown as T[] };
        }
        if (q.includes('FROM ai_usage_logs')) {
          return { results: [...aiUsage].reverse() as unknown as T[] };
        }
        return { results: [] };
      },
      async first<T = Record<string, unknown>>(): Promise<T | null> {
        if (q.includes('FROM users WHERE username = ?')) {
          const found = Array.from(users.values()).find((u) => u.username === bound[0]);
          return (found as unknown as T) || null;
        }
        if (q.includes('FROM users WHERE id = ?')) {
          return ((users.get(String(bound[0])) as unknown as T) || null);
        }
        if (q.includes('FROM user_progress WHERE user_id = ?')) {
          return ((progress.get(String(bound[0])) as unknown as T) || null);
        }
        if (q.includes('FROM ai_keys WHERE id = ?')) {
          return ((aiKeys.get(String(bound[0])) as unknown as T) || null);
        }
        return null;
      },
      async run(): Promise<{ success: boolean }> {
        if (q.startsWith('CREATE TABLE') || q.startsWith('ALTER TABLE')) {
          return { success: true };
        }
        if (q.startsWith('INSERT INTO users')) {
          const hasCommercial = bound.length >= 19;
          const rec: MockUser = {
            id: String(bound[0]),
            username: String(bound[1]),
            display_name: String(bound[2]),
            role: String(bound[3]),
            password_hash: String(bound[4]),
            disabled: Number(bound[5]),
            must_change_password: Number(bound[6]),
            totp_enabled: Number(bound[7]),
            totp_secret: bound[8] ? String(bound[8]) : null,
            totp_recovery_hashes: bound[9] ? String(bound[9]) : null,
            created_at: String(hasCommercial ? bound[16] : bound[10]),
            updated_at: String(hasCommercial ? bound[17] : bound[11]),
            last_login_at: (hasCommercial ? bound[18] : bound[12])
              ? String(hasCommercial ? bound[18] : bound[12])
              : null,
          };
          users.set(rec.id, rec);
          return { success: true };
        }
        if (q.startsWith('UPDATE users SET last_login_at = ? WHERE id = ?')) {
          const u = users.get(String(bound[1]));
          if (u) u.last_login_at = String(bound[0]);
          return { success: true };
        }
        if (q.startsWith('UPDATE users SET totp_recovery_hashes = ?')) {
          const u = users.get(String(bound[2]));
          if (u) {
            u.totp_recovery_hashes = String(bound[0]);
            u.updated_at = String(bound[1]);
          }
          return { success: true };
        }
        if (q.startsWith('UPDATE users SET display_name = ?')) {
          const hasCommercial = bound.length >= 17;
          const u = users.get(String(bound[bound.length - 1]));
          if (u) {
            u.display_name = String(bound[0]);
            u.role = String(bound[1]);
            u.password_hash = String(bound[2]);
            u.disabled = Number(bound[3]);
            u.must_change_password = Number(bound[4]);
            u.totp_enabled = Number(bound[5]);
            u.totp_secret = bound[6] ? String(bound[6]) : null;
            u.totp_recovery_hashes = bound[7] ? String(bound[7]) : null;
            u.updated_at = String(hasCommercial ? bound[14] : bound[8]);
            u.last_login_at = (hasCommercial ? bound[15] : bound[9])
              ? String(hasCommercial ? bound[15] : bound[9])
              : null;
          }
          return { success: true };
        }
        if (q.startsWith('DELETE FROM users WHERE id = ?')) {
          users.delete(String(bound[0]));
          return { success: true };
        }
        if (q.startsWith('INSERT INTO user_progress')) {
          progress.set(String(bound[0]), {
            user_id: String(bound[0]),
            payload_json: String(bound[1]),
            words_count: Number(bound[2]),
            exams_count: Number(bound[3]),
            lessons_count: Number(bound[4]),
            streak_count: Number(bound[5]),
            payload_bytes: Number(bound[6]),
            updated_at: String(bound[7]),
          });
          return { success: true };
        }
        if (q.startsWith('DELETE FROM user_progress WHERE user_id = ?')) {
          progress.delete(String(bound[0]));
          return { success: true };
        }
        if (q.startsWith('INSERT INTO audit_logs')) {
          auditLogs.push({
            id: bound[0],
            actor: bound[1],
            action: bound[2],
            target: bound[3],
            detail: bound[4],
            created_at: bound[5],
          });
          return { success: true };
        }
        if (q.startsWith('INSERT INTO ai_keys')) {
          aiKeys.set(String(bound[0]), {
            id: String(bound[0]),
            label: String(bound[1]),
            api_key: String(bound[2]),
            enabled: Number(bound[3]),
            last_status: String(bound[4]),
            last_latency_ms: bound[5],
            last_error: bound[6],
            last_checked_at: bound[7],
            usage_count: Number(bound[8]),
            created_at: String(bound[9]),
            updated_at: String(bound[10]),
          });
          return { success: true };
        }
        if (q.startsWith('UPDATE ai_keys SET usage_count')) {
          const k = aiKeys.get(String(bound[1]));
          if (k) {
            k.usage_count = Number(k.usage_count || 0) + 1;
            k.updated_at = String(bound[0]);
          }
          return { success: true };
        }
        if (
          q.startsWith('INSERT INTO ai_usage_logs') ||
          q.startsWith('INSERT OR REPLACE INTO ai_usage_logs')
        ) {
          aiUsage.push({
            id: bound[0],
            user_id: bound[1],
            username: bound[2],
            endpoint: bound[3],
            model: bound[4],
            prompt_tokens: bound[5],
            completion_tokens: bound[6],
            total_tokens: bound[7],
            latency_ms: bound[8],
            created_at: bound[9],
          });
          return { success: true };
        }
        return { success: true };
      },
    };
    return stmt;
  }

  return {
    db: {
      prepare,
      async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
        const res = [];
        for (const s of stmts) res.push(await s.run());
        return res;
      },
    },
    users,
    progress,
    aiKeys,
    aiUsage,
    auditLogs,
  };
}

describe('Zero-Secret Cloud Gateway (Cloudflare Worker + Next.js Server)', () => {
  it('enforces strict role isolation, 2FA, password revocation, progress scoping, and Gemini proxy without client secrets', async () => {
    const authDb = await import('../src/lib/auth-db.server.ts');
    const keyPool = await import('../src/lib/gemini-key-pool.server.ts');

    const mock = createMockD1();
    const now = new Date().toISOString();
    const adminTotpSecret = generateTotpSecret();
    const recoveryCodes = generateRecoveryCodes(4);

    mock.users.set('usr_admin', {
      id: 'usr_admin',
      username: 'admin',
      display_name: 'Admin',
      role: 'admin',
      password_hash: authDb.hashPassword('AdminPass!2026'),
      disabled: 0,
      must_change_password: 0,
      totp_enabled: 1,
      totp_secret: adminTotpSecret,
      totp_recovery_hashes: JSON.stringify(recoveryCodes.map(hashRecoveryCode)),
      created_at: now,
      updated_at: now,
      last_login_at: null,
    });
    mock.users.set('usr_mac_friend', {
      id: 'usr_mac_friend',
      username: 'banmac',
      display_name: 'Bạn xài Mac',
      role: 'learner',
      password_hash: authDb.hashPassword('MacFriend@123'),
      disabled: 0,
      must_change_password: 0,
      totp_enabled: 0,
      totp_secret: null,
      totp_recovery_hashes: null,
      created_at: now,
      updated_at: now,
      last_login_at: null,
    });
    mock.aiKeys.set('key_pro_1', {
      id: 'key_pro_1',
      label: 'Shared Pro #1',
      api_key: 'AIzaSyTestSecretKeyNeverLeakedToClient1234',
      enabled: 1,
      last_status: 'ok',
      last_latency_ms: 120,
      last_error: null,
      last_checked_at: now,
      usage_count: 0,
      created_at: now,
      updated_at: now,
    });

    const env = {
      DB: mock.db,
      WORKER_SECRET: 'super-secret-worker-key-only-on-cloudflare-999999',
    };
    const pendingTasks: Promise<unknown>[] = [];
    const ctx = {
      waitUntil(p: Promise<unknown>) {
        pendingTasks.push(p);
      },
    };

    // Intercept outbound Google Gemini API call from the Worker so test runs offline & deterministically
    const originalFetch = globalThis.fetch;
    let capturedGeminiKeyHeader = '';
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.startsWith('https://generativelanguage.googleapis.com/')) {
        const hdrs = new Headers(init?.headers);
        capturedGeminiKeyHeader = hdrs.get('x-goog-api-key') || '';
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: 'Hello from proxied Gemini!' }] } }],
            usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 6, totalTokenCount: 16 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    // Spin up a local HTTP server forwarding to our real Cloudflare Worker fetch handler
    const server = http.createServer(async (req, res) => {
      try {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
        const bodyBuf = Buffer.concat(chunks);
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (typeof v === 'string') headers.set(k, v);
        }
        const webReq = new Request(`http://127.0.0.1${req.url || '/'}`, {
          method: req.method,
          headers,
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : bodyBuf,
        });
        const webRes = await worker.fetch(webReq, env as never, ctx);
        res.statusCode = webRes.status;
        webRes.headers.forEach((v, k) => res.setHeader(k, v));
        const out = Buffer.from(await webRes.arrayBuffer());
        res.end(out);
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: String(err) }));
      }
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Configure Next.js server module in ZERO-SECRET Cloud Gateway mode (exact Mac Desktop App state!)
    const prevEnv = {
      WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
      WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
      WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
      WORDNEST_AUTH_DB_PATH: process.env.WORDNEST_AUTH_DB_PATH,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    };

    try {
      process.env.WORDNEST_CLOUD_URL = baseUrl;
      delete process.env.WORDNEST_D1_WORKER_URL;
      delete process.env.WORDNEST_D1_API_SECRET;
      delete process.env.WORDNEST_AUTH_DB_PATH;
      delete process.env.GEMINI_API_KEY;

      assert.equal(authDb.isCloudGatewayMode(), true);
      assert.equal(authDb.getStorageMode(), 'cloudflare_d1');
      assert.equal(authDb.getD1Config(), null);

      // 1. Health check reports cloudGateway: true
      const healthRes = await originalFetch(`${baseUrl}/health`);
      const healthJson = (await healthRes.json()) as { ok: boolean; cloudGateway: boolean };
      assert.equal(healthJson.ok, true);
      assert.equal(healthJson.cloudGateway, true);

      // 2. Learner on Mac logs in with ZERO secrets on their machine!
      const loginRes = await authDb.cloudGatewayLogin({
        username: 'banmac',
        password: 'MacFriend@123',
        rememberMe: true,
      });
      assert.equal(loginRes.requiresTwoFactor, undefined);
      if (loginRes.requiresTwoFactor) throw new Error('Unexpected 2FA for learner');
      assert.equal(loginRes.user.username, 'banmac');
      assert.equal(loginRes.user.role, 'learner');
      const learnerToken = loginRes.sessionToken;
      assert.ok(learnerToken.includes('.'));

      // 3. Learner verifies session & syncs progress strictly scoped to self
      const me = await authDb.cloudGatewayGetMe(learnerToken);
      assert.equal(me?.id, 'usr_mac_friend');

      authDb.setRequestBearerToken(learnerToken);
      const saved = await authDb.dbSaveUserProgress({
        userId: 'usr_mac_friend',
        payload: { words: [{ id: 'w1', word: 'resilient' }], examHistory: [] },
      });
      assert.equal(saved.wordsCount, 1);
      const loaded = await authDb.dbGetUserProgress('usr_mac_friend');
      assert.equal(loaded?.wordsCount, 1);

      // 4. SECURITY: Learner CANNOT access Admin endpoints (/api/users, /api/ai-keys, /api/admin/overview)
      for (const adminPath of ['/api/users', '/api/ai-keys', '/api/admin/overview']) {
        const forbidden = await originalFetch(`${baseUrl}${adminPath}`, {
          headers: { Authorization: `Bearer ${learnerToken}` },
        });
        assert.equal(forbidden.status, 403, `Learner must be blocked (403) from ${adminPath}`);
      }

      // 5. SECURITY: Anonymous caller gets 401 on public protected & admin routes
      for (const protectedPath of ['/public/auth/me', '/public/progress', '/api/users']) {
        const unauth = await originalFetch(`${baseUrl}${protectedPath}`);
        assert.equal(unauth.status, 401, `Anonymous must get 401 on ${protectedPath}`);
      }

      // 6. GEMINI AI PROXY: Learner uses shared Gemini keys WITHOUT ever receiving any API key!
      const resolved = await keyPool.resolveSharedGeminiApiKey(new Headers());
      assert.equal(resolved.apiKey, keyPool.CLOUD_PROXY_KEY_SENTINEL);
      assert.equal(resolved.viaCloudProxy, true);

      const aiRes = await keyPool.fetchGeminiApi({
        model: 'gemini-3.5-flash-lite',
        apiKey: resolved.apiKey,
        bearerToken: resolved.cloudBearerToken,
        body: { contents: [{ role: 'user', parts: [{ text: 'Hi' }] }] },
      });
      assert.equal(aiRes.status, 200);
      const aiJson = (await aiRes.json()) as { candidates: Array<{ content: { parts: Array<{ text: string }> } }> };
      assert.equal(aiJson.candidates[0].content.parts[0].text, 'Hello from proxied Gemini!');
      assert.equal(capturedGeminiKeyHeader, 'AIzaSyTestSecretKeyNeverLeakedToClient1234');

      // 7. SECURITY: SSRF / invalid model names are rejected by Gemini proxy
      const badModelRes = await originalFetch(`${baseUrl}/public/ai/gemini`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${learnerToken}`,
        },
        body: JSON.stringify({ model: '../../evil-host', payload: {} }),
      });
      assert.equal(badModelRes.status, 400);

      // 8. SECURITY: Telemetry anti-spoofing binds usage to learner's own ID even if body lies
      const usageRes = await originalFetch(`${baseUrl}/public/ai/usage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${learnerToken}`,
        },
        body: JSON.stringify({
          userId: 'usr_admin',
          username: 'admin',
          endpoint: 'exam-tutor',
          model: 'gemini-3.5-flash-lite',
          promptTokens: 10,
          completionTokens: 6,
          totalTokens: 16,
        }),
      });
      assert.equal(usageRes.status, 201);
      assert.equal(mock.aiUsage[0]?.user_id, 'usr_mac_friend');
      assert.equal(mock.aiUsage[0]?.username, 'banmac');

      // 9. ADMIN 2FA LOGIN + PASSWORD REVOCATION ON MAC WITHOUT WORKER_SECRET
      const adminStep1 = await authDb.cloudGatewayLogin({
        username: 'admin',
        password: 'AdminPass!2026',
        rememberMe: true,
      });
      assert.equal(adminStep1.requiresTwoFactor, true);
      if (!adminStep1.requiresTwoFactor) throw new Error('Expected 2FA challenge');

      const validTotp = generateTotpCode(adminTotpSecret);
      const adminStep2 = await authDb.cloudGatewayVerify2fa({
        challengeToken: adminStep1.challengeToken,
        code: validTotp,
      });
      assert.equal(adminStep2.user.role, 'admin');
      const adminToken = adminStep2.sessionToken;

      // Admin uses Bearer token (NO WORKER_SECRET) to load Admin Overview & reset learner's password
      authDb.setRequestBearerToken(adminToken);
      const overview = await authDb.dbGetAdminOverview();
      assert.equal(overview.users.length, 2);

      await authDb.dbUpdateUser({
        userId: 'usr_mac_friend',
        actor: 'admin',
        actorId: 'usr_admin',
        newPassword: 'NewMacPassword!99',
      });

      // Learner's old session token MUST be immediately revoked!
      authDb.invalidateCloudMeCache(learnerToken);
      const revokedMe = await authDb.cloudGatewayGetMe(learnerToken);
      assert.equal(revokedMe, null);

      const revokedAi = await originalFetch(`${baseUrl}/public/ai/gemini`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${learnerToken}`,
        },
        body: JSON.stringify({ model: 'gemini-3.5-flash-lite', payload: {} }),
      });
      assert.equal(revokedAi.status, 401);

      await Promise.allSettled(pendingTasks);
    } finally {
      globalThis.fetch = originalFetch;
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      authDb.invalidateCloudMeCache();
      authDb.invalidateD1UsersCache();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
