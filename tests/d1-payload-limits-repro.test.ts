import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../cloudflare/d1-worker/src/index.ts';
import {
  createSessionToken,
  mapUserRow,
  resetInMemorySecurityCaches,
} from '../cloudflare/d1-worker/src/helpers.ts';
import {
  PROVISIONAL_MAX_PROGRESS_BYTES,
  type D1Database,
  type D1PreparedStatement,
  type Env,
  type ExecutionContext,
} from '../cloudflare/d1-worker/src/types.ts';
import { hashPasswordPbkdf2 } from '../src/lib/shared-auth-core.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SCHEMA_SQL = fs.readFileSync(
  path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql'),
  'utf8'
);

function buildPayloadOfExactApproxBytes(targetBytes: number): { blob: string; words: string[] } {
  const overhead = Buffer.byteLength(JSON.stringify({ blob: '', words: ['probe'] }), 'utf8');
  const fillLen = Math.max(0, targetBytes - overhead);
  return { blob: 'p'.repeat(fillLen), words: ['probe'] };
}

function createSqliteD1WithWriteCounter(sqlite: DatabaseSync) {
  let progressWriteCount = 0;

  interface InternalStmt extends D1PreparedStatement {
    _execSync(): { success: boolean; meta: { changes: number } };
  }

  const makePrepared = (sql: string, bindings: unknown[] = []): InternalStmt => ({
    bind(...values: unknown[]) {
      return makePrepared(sql, values);
    },
    async first<T = Record<string, unknown>>() {
      const row = sqlite.prepare(sql).get(...(bindings as never[])) as T | undefined;
      return row ?? null;
    },
    async all<T = Record<string, unknown>>() {
      const results = sqlite.prepare(sql).all(...(bindings as never[])) as T[];
      return { results };
    },
    _execSync() {
      if (/user_progress/i.test(sql)) {
        progressWriteCount += 1;
      }
      const info = sqlite.prepare(sql).run(...(bindings as never[]));
      return { success: true, meta: { changes: Number(info.changes ?? 0) } };
    },
    async run() {
      return this._execSync();
    },
  });

  const db: D1Database = {
    prepare: (sql) => makePrepared(sql),
    async batch<T = unknown>(stmts: D1PreparedStatement[]) {
      const out: T[] = [];
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        for (const s of stmts) out.push((s as InternalStmt)._execSync() as unknown as T);
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };

  return {
    db,
    getProgressWriteCount: () => progressWriteCount,
    resetProgressWriteCount: () => {
      progressWriteCount = 0;
    },
  };
}

test('MR-15 Repro (SQLite .bind()): empirical writes & reads at 100 KB, 500 KB, 900 KB, 1.5 MB, 1.9 MB, and 2.0 MB', () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec('PRAGMA foreign_keys = ON;');
    sqlite.exec(SCHEMA_SQL);
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, created_at, updated_at)
         VALUES ('u_repro', 'repro_user', 'Repro', 'learner', 'hash', ?, ?)`
      )
      .run(now, now);

    const sizes: Array<{ label: string; bytes: number }> = [
      { label: '100 KB', bytes: 100 * 1024 },
      { label: '500 KB', bytes: 500 * 1024 },
      { label: '900 KB', bytes: 900 * 1024 },
      { label: '1.5 MB', bytes: Math.round(1.5 * 1024 * 1024) },
      { label: '1.9 MB', bytes: Math.round(1.9 * 1024 * 1024) },
      { label: '2.0 MB', bytes: 2 * 1024 * 1024 },
    ];

    const upsertStmt = sqlite.prepare(
      `INSERT INTO user_progress (user_id, payload_json, words_count, exams_count, lessons_count, streak_count, payload_bytes, updated_at)
       VALUES (?, ?, 1, 0, 0, 0, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         payload_json = excluded.payload_json,
         payload_bytes = excluded.payload_bytes,
         updated_at = excluded.updated_at`
    );
    const readStmt = sqlite.prepare(
      'SELECT payload_json, payload_bytes FROM user_progress WHERE user_id = ?'
    );

    for (const s of sizes) {
      const payload = buildPayloadOfExactApproxBytes(s.bytes);
      const serialized = JSON.stringify(payload);
      const actualBytes = Buffer.byteLength(serialized, 'utf8');
      assert.equal(actualBytes, s.bytes, `Payload builder mismatch for ${s.label}`);

      upsertStmt.run('u_repro', serialized, actualBytes, now);

      const row = readStmt.get('u_repro') as { payload_json: string; payload_bytes: number };
      assert.equal(row.payload_bytes, s.bytes, `Stored payload_bytes mismatch at ${s.label}`);
      assert.equal(
        Buffer.byteLength(row.payload_json, 'utf8'),
        s.bytes,
        `Round-trip payload_json byte length mismatch at ${s.label}`
      );
      const parsed = JSON.parse(row.payload_json) as { blob: string; words: string[] };
      assert.equal(parsed.blob.length, payload.blob.length);
      assert.deepEqual(parsed.words, ['probe']);
    }
  } finally {
    sqlite.close();
  }
});

test('MR-15 Repro (Worker HTTP 413): accepts <= 900 KB and rejects > 900 KB (901 KB, 1.5 MB, 2.0 MB) BEFORE DB write', async () => {
  resetInMemorySecurityCaches();
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(SCHEMA_SQL);
  const adapter = createSqliteD1WithWriteCounter(sqlite);

  const env: Env = {
    DB: adapter.db,
    WORKER_SECRET: 'test_worker_secret_repro_413_1234',
  };
  const ctx: ExecutionContext = { waitUntil() {} };

  try {
    const now = new Date().toISOString();
    const passHash = await hashPasswordPbkdf2('Pass1234!', 10_000);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, created_at, updated_at)
         VALUES ('u_w413', 'w413_user', 'W413', 'learner', ?, ?, ?)`
      )
      .run(passHash, now, now);
    const row = sqlite.prepare("SELECT * FROM users WHERE id = 'u_w413'").get() as Record<
      string,
      unknown
    >;
    const token = await createSessionToken(mapUserRow(row), 3600, env);

    // Accepted sizes: 100 KB, 500 KB, exact 900 KB
    let expectedUpdatedAt: string | null = null;
    for (const allowedBytes of [100 * 1024, 500 * 1024, PROVISIONAL_MAX_PROGRESS_BYTES]) {
      const payload = buildPayloadOfExactApproxBytes(allowedBytes);
      const res = await worker.fetch(
        new Request('https://worker.test/public/progress', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ payload, expectedUpdatedAt }),
        }),
        env,
        ctx
      );
      assert.equal(res.status, 200, `Expected 200 for ${allowedBytes} bytes`);
      const json = (await res.json()) as { ok: boolean; progress: { updatedAt: string; payloadBytes: number } };
      assert.equal(json.ok, true);
      assert.equal(json.progress.payloadBytes, allowedBytes);
      expectedUpdatedAt = json.progress.updatedAt;
    }

    // Rejected sizes: 900 KB + 1 byte, 901 KB, 1.5 MB, 2.0 MB
    for (const blockedBytes of [
      PROVISIONAL_MAX_PROGRESS_BYTES + 1,
      901 * 1024,
      Math.round(1.5 * 1024 * 1024),
      2 * 1024 * 1024,
    ]) {
      adapter.resetProgressWriteCount();
      const payload = buildPayloadOfExactApproxBytes(blockedBytes);
      const res = await worker.fetch(
        new Request('https://worker.test/public/progress', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ payload, expectedUpdatedAt }),
        }),
        env,
        ctx
      );
      assert.equal(res.status, 413, `Expected 413 for ${blockedBytes} bytes`);
      const json = (await res.json()) as { code?: string; maxBytes?: number };
      assert.equal(json.code, 'PAYLOAD_TOO_LARGE');
      assert.equal(json.maxBytes, PROVISIONAL_MAX_PROGRESS_BYTES);
      assert.equal(
        adapter.getProgressWriteCount(),
        0,
        `Rejected ${blockedBytes}-byte payload MUST NOT invoke user_progress DB writes`
      );
    }
  } finally {
    sqlite.close();
  }
});

function findLocalWranglerBinary(): string {
  const whichRes = spawnSync('which', ['wrangler'], { encoding: 'utf8' });
  if (whichRes.status === 0 && whichRes.stdout.trim()) {
    return whichRes.stdout.trim();
  }
  const localBin = path.join(REPO_ROOT, 'node_modules', '.bin', 'wrangler');
  if (fs.existsSync(localBin)) return localBin;

  const npxCacheRoot = path.join(os.homedir(), '.npm', '_npx');
  if (fs.existsSync(npxCacheRoot)) {
    for (const entry of fs.readdirSync(npxCacheRoot)) {
      const candidate = path.join(npxCacheRoot, entry, 'node_modules', '.bin', 'wrangler');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return '';
}

test('MR-15 Repro (wrangler d1 export / d1 execute --file 100 KB inline SQL limit)', (t) => {
  // Check ONLY whether a local `wrangler` binary is already installed (PATH, node_modules, or local npx cache).
  // NEVER auto-download packages from the network.
  const wranglerPath = findLocalWranglerBinary();

  if (!wranglerPath) {
    t.skip(
      'BLOCKED ON WRANGLER AVAILABILITY: no local `wrangler` binary found; skipping live `wrangler d1 export` / `d1 execute --file` repro.'
    );
    return;
  }

  const tmpSrc = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-mr15-src-'));
  const tmpDst = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-mr15-dst-'));
  try {
    const cfg = [
      'name = "mr15-repro"',
      'compatibility_date = "2026-01-01"',
      '[[d1_databases]]',
      'binding = "DB"',
      'database_name = "mr15-repro-db"',
      'database_id = "00000000-0000-0000-0000-000000000000"',
    ].join('\n');
    fs.writeFileSync(path.join(tmpSrc, 'wrangler.toml'), cfg);
    fs.writeFileSync(path.join(tmpDst, 'wrangler.toml'), cfg);

    const schemaPath = path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql');
    const bootstrap = spawnSync(
      wranglerPath,
      ['d1', 'execute', 'mr15-repro-db', '--local', '--file', schemaPath],
      { cwd: tmpSrc, encoding: 'utf8', timeout: 30_000 }
    );
    assert.equal(bootstrap.status, 0, `Schema bootstrap failed: ${bootstrap.stderr}`);

    const now = new Date().toISOString();
    const sqlEsc = (s: string) => `'${s.replace(/'/g, "''")}'`;

    // 1. 80 KB inline SQL payload (< 100 KB D1 SQLite statement limit) MUST succeed & round-trip via export/restore
    const payload80 = JSON.stringify({ pad: 'a'.repeat(80 * 1024) });
    const sql80Path = path.join(tmpSrc, 'insert80.sql');
    fs.writeFileSync(
      sql80Path,
      [
        `INSERT INTO users (id, username, display_name, password_hash, role, plan_tier, created_at, updated_at) VALUES ('u_80', 'u_80', 'U80', 'h', 'learner', 'free', '${now}', '${now}');`,
        `INSERT INTO user_progress (user_id, payload_json, words_count, lessons_count, exams_count, updated_at) VALUES ('u_80', ${sqlEsc(payload80)}, 10, 0, 0, '${now}');`,
      ].join('\n')
    );
    const ins80 = spawnSync(
      wranglerPath,
      ['d1', 'execute', 'mr15-repro-db', '--local', '--file', sql80Path],
      { cwd: tmpSrc, encoding: 'utf8', timeout: 30_000 }
    );
    assert.equal(ins80.status, 0, `Expected 80 KB inline SQL to succeed: ${ins80.stderr}`);

    const exportPath = path.join(tmpSrc, 'export.sql');
    const expRes = spawnSync(
      wranglerPath,
      ['d1', 'export', 'mr15-repro-db', '--local', '--output', exportPath],
      { cwd: tmpSrc, encoding: 'utf8', timeout: 30_000 }
    );
    assert.equal(expRes.status, 0, `Expected wrangler d1 export --local to succeed: ${expRes.stderr}`);
    assert.ok(fs.existsSync(exportPath) && fs.statSync(exportPath).size > 80 * 1024);

    const restoreRes = spawnSync(
      wranglerPath,
      ['d1', 'execute', 'mr15-repro-db', '--local', '--file', exportPath],
      { cwd: tmpDst, encoding: 'utf8', timeout: 30_000 }
    );
    assert.equal(restoreRes.status, 0, `Expected 80 KB export restore to succeed: ${restoreRes.stderr}`);

    // 2. 105 KB inline SQL statement (> 100 KB D1 SQLite statement limit) confirms MR-15 SQLITE_TOOBIG hypothesis:
    //    DR recovery for rows > 100 KB MUST use `wrangler d1 time-travel restore` (storage-level snapshot).
    const payload105 = JSON.stringify({ pad: 'b'.repeat(105 * 1024) });
    const sql105Path = path.join(tmpSrc, 'insert105.sql');
    fs.writeFileSync(
      sql105Path,
      `INSERT OR REPLACE INTO user_progress (user_id, payload_json, words_count, lessons_count, exams_count, updated_at) VALUES ('u_80', ${sqlEsc(payload105)}, 10, 0, 0, '${now}');\n`
    );
    const ins105 = spawnSync(
      wranglerPath,
      ['d1', 'execute', 'mr15-repro-db', '--local', '--file', sql105Path],
      { cwd: tmpSrc, encoding: 'utf8', timeout: 30_000 }
    );
    assert.notEqual(ins105.status, 0, 'Expected 105 KB inline SQL statement to hit D1 100 KB limit');
    assert.match(ins105.stderr, /SQLITE_TOOBIG|statement too long/i);
  } finally {
    fs.rmSync(tmpSrc, { recursive: true, force: true });
    fs.rmSync(tmpDst, { recursive: true, force: true });
  }
});
