import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import worker from '../cloudflare/d1-worker/src/index.ts';
import { createSessionToken as createWorkerSessionToken } from '../cloudflare/d1-worker/src/helpers.ts';
import { joinClassroomAtomicD1 } from '../cloudflare/d1-worker/src/teacher-routes.ts';
import type { Env, ExecutionContext } from '../cloudflare/d1-worker/src/types.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      return nextResolve(pathToFileURL(path.join(REPO_ROOT, 'node_modules/next/server.js')).href, context);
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
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://')) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!fs.existsSync(candidateBase)) {
        for (const ext of ['.ts', '.tsx', '/index.ts']) {
          const full = candidateBase + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

function createMockD1(sqlite: DatabaseSync): Env['DB'] {
  const makeStatement = (sql: string, bound: unknown[] = []) => ({
    bind(...params: unknown[]) {
      return makeStatement(sql, params);
    },
    async first<T = Record<string, unknown>>(): Promise<T | null> {
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(bound as Array<string | number | null | Uint8Array>));
      return (row as T) ?? null;
    },
    async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
      const stmt = sqlite.prepare(sql);
      const rows = stmt.all(...(bound as Array<string | number | null | Uint8Array>));
      return { results: rows as T[] };
    },
    async run(): Promise<{ success: boolean; meta?: { changes?: number } }> {
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(bound as Array<string | number | null | Uint8Array>));
      return { success: true, meta: { changes: Number(info.changes || 0) } };
    },
  });

  return {
    prepare(sql: string) {
      return makeStatement(sql, []);
    },
    async batch(statements: Array<ReturnType<typeof makeStatement>>) {
      const out = [];
      sqlite.exec('BEGIN');
      try {
        for (const s of statements) {
          out.push(await s.run());
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  } as unknown as Env['DB'];
}

function setupAdminWorkerFixture() {
  const sqlite = new DatabaseSync(':memory:');
  const schemaPath = path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql');
  sqlite.exec(fs.readFileSync(schemaPath, 'utf8'));

  const now = new Date().toISOString();
  sqlite
    .prepare(
      `INSERT INTO users (id, username, email, display_name, password_hash, role, admin_scopes, plan_tier, disabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'admin', ?, 'pro', 0, ?, ?)`
    )
    .run('usr_sys_ops', 'sysops@wordnest.vn', 'sysops@wordnest.vn', 'SysOps Admin', 'scrypt$fake', JSON.stringify(['sys_ops']), now, now);

  sqlite
    .prepare(
      `INSERT INTO user_devices (id, user_id, device_label, browser, os, last_active_at, created_at)
       VALUES ('dev_sys_1', 'usr_sys_ops', 'Admin Browser', 'Chrome', 'Linux', ?, ?)`
    )
    .run(now, now);

  const env = {
    DB: createMockD1(sqlite),
    WORKER_SECRET: 'test-worker-secret-p6-0123456789abcdef',
    SESSION_SECRET: 'test-session-secret-p6-0123456789abcdef',
    SECRETS_ENC_KEY: 'test-secrets-enc-key-32chars-min-ok',
  } as unknown as Env;
  const ctx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;

  const sysOpsRow = {
    id: 'usr_sys_ops',
    username: 'sysops@wordnest.vn',
    displayName: 'SysOps Admin',
    role: 'admin' as const,
    passwordHash: 'scrypt$fake',
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpSecret: null,
    totpRecoveryHashes: [],
    email: 'sysops@wordnest.vn',
    emailVerified: true,
    googleSub: null,
    planTier: 'pro' as const,
    planExpiresAt: null,
    clubName: null,
    adminScopes: ['sys_ops'] as Array<'sys_ops'>,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
  };

  return { sqlite, env, ctx, sysOpsRow };
}

describe('Prompt 6/10 — Admin RBAC, System Config, CSV Security & Teacher Portal', () => {
  it('ADM-001 (P1): Worker PUT /api/admin/settings/system_config_v1 blocks non-Owner sys_ops admin_bearer (403)', async () => {
    const { env, ctx, sysOpsRow } = setupAdminWorkerFixture();
    const token = await createWorkerSessionToken(sysOpsRow, 3600, env, 'dev_sys_1');

    const req = new Request('https://worker.test/api/admin/settings/system_config_v1', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        value: { maintenanceMode: { enabled: true, message: 'pwned' } },
      }),
    });
    const res = await worker.fetch(req, env, ctx);
    assert.equal(res.status, 403, 'Non-Owner sys_ops admin_bearer must be blocked from writing system_config_v1 directly');
  });

  it('ADM-002 (P1): dbUpdateUser blocks stripping the sole legacy Owner via { adminScopes: null }', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-p6-owner-'));
    const prevDataDir = process.env.WORDNEST_DATA_DIR;
    const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
    process.env.WORDNEST_DATA_DIR = tmpDir;
    process.env.WORDNEST_AUTH_MODE = 'local_file';

    try {
      const { dbListUsers, dbUpdateUser } = await import('../src/lib/auth-db.server.ts');
      const users = await dbListUsers(true);
      const owner = users.find((u) => u.role === 'admin');
      assert.ok(owner, 'Seeded local_file DB must have an admin owner');

      await assert.rejects(
        () =>
          dbUpdateUser({
            userId: owner.id,
            actorId: owner.id,
            actor: owner.username,
            adminScopes: null,
          }),
        /Owner|Chủ hệ thống|ít nhất 1 tài khoản Admin/,
        'Sole legacy Owner must NOT be stripped to support via adminScopes: null'
      );
    } finally {
      if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
      else process.env.WORDNEST_DATA_DIR = prevDataDir;
      if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
      else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('ADM-003 & ADM-004 (P2): serializeSafeCsvCell neutralizes leading-space formulas & normalizeSystemConfig ignores null/empty limits', async () => {
    const { serializeSafeCsvCell } = await import('../src/app/api/admin/export-csv/route.ts');
    const { normalizeSystemConfig, DEFAULT_SYSTEM_CONFIG } = await import(
      '../src/lib/system-config.server.ts'
    );

    assert.ok(
      serializeSafeCsvCell(' =HYPERLINK("http://evil.test")').startsWith('"\''),
      'Leading space before = must still be neutralized'
    );
    assert.ok(
      serializeSafeCsvCell('\n=1+1').startsWith('"\''),
      'Leading newline before = must still be neutralized'
    );

    const cfg = normalizeSystemConfig(
      { limits: { maxUploadMb: null, freeDailyTutorTurns: '' } },
      DEFAULT_SYSTEM_CONFIG
    );
    assert.equal(cfg.limits.maxUploadMb, DEFAULT_SYSTEM_CONFIG.limits.maxUploadMb);
    assert.equal(cfg.limits.freeDailyTutorTurns, DEFAULT_SYSTEM_CONFIG.limits.freeDailyTutorTurns);
  });

  it('TCH-001 & TCH-003 (P1/P2): parseRosterCsv strips BOM, rejects leading +/- emails, dedupes MSSV & joinClassroomAtomicD1 blocks revoked rejoin', async () => {
    const { parseRosterCsv } = await import('../src/lib/teacher-portal-db.server.ts');

    const csv = [
      '\uFEFFsv1@hust.edu.vn,20230001,Nguyen Van A',
      '+2+3@hust.edu.vn,20230002,Formula Attack',
      '-cmd@hust.edu.vn,20230003,Minus Attack',
      'sv2@hust.edu.vn,20230001,Duplicate MSSV',
      'sv3@hust.edu.vn,20230004,Nguyen Van B',
    ].join('\n');

    const rows = parseRosterCsv(csv);
    assert.equal(rows.length, 2, 'Must keep BOM row 0 & sv3, while rejecting +/- emails and duplicate MSSV');
    assert.equal(rows[0].email, 'sv1@hust.edu.vn');
    assert.equal(rows[1].email, 'sv3@hust.edu.vn');

    const { sqlite, env } = setupAdminWorkerFixture();
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO teacher_classes (id, name, club_name, join_code, owner_user_id, owner_name, seat_limit, created_at, updated_at)
         VALUES ('cls_p6', 'TOEIC K68', 'CLB BK', 'BK68A1', 'usr_sys_ops', 'SysOps Admin', 30, ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO teacher_class_members (id, class_id, student_code, display_name, email, username, user_id, status, seat_assigned_at)
         VALUES ('mem_rev', 'cls_p6', '20239999', 'Revoked Student', 'rev@wordnest.vn', 'rev_stu', 'usr_rev', 'revoked', ?)`
      )
      .run(now);

    const rejoin = await joinClassroomAtomicD1(env.DB, {
      joinCode: 'BK68A1',
      userId: 'usr_rev',
      username: 'rev_stu',
      displayName: 'Revoked Student',
      email: 'rev@wordnest.vn',
    });
    assert.equal(rejoin.ok, false, 'Revoked student must NOT be able to self-rejoin via joinCode');
    assert.equal(rejoin.status, 403);
  });
});
