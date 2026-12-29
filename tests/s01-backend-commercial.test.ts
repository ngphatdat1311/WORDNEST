import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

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
    if (url.startsWith('file://') && url.endsWith('.ts') && url.includes('/src/')) {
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

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-s01-be-'));
const origEnv = {
  WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
  WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
  WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
  WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
  WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
  WORDNEST_SESSION_SECRET: process.env.WORDNEST_SESSION_SECRET,
};

process.env.WORDNEST_AUTH_MODE = 'local_file';
process.env.WORDNEST_DATA_DIR = TMP_DIR;
process.env.WORDNEST_D1_WORKER_URL = '';
process.env.WORDNEST_D1_API_SECRET = '';
process.env.WORDNEST_CLOUD_URL = '';
process.env.WORDNEST_SESSION_SECRET = 's01-be-session-secret-key-32bytes-min';

const sharedPayos = await import('../src/lib/shared-payos-core.ts');
const commercialDb = await import('../src/lib/commercial-db.server.ts');
const teacherDb = await import('../src/lib/teacher-portal-db.server.ts');
const authDb = await import('../src/lib/auth-db.server.ts');
const syncMerge = await import('../src/lib/sync-merge.ts');
const waitlistRoute = await import('../src/app/api/waitlist/route.ts');
const workerMod = await import('../cloudflare/d1-worker/src/index.ts');
const worker = workerMod.default;

function createSqliteD1(sqlite: DatabaseSync) {
  function makeStatement(sql: string, params: unknown[] = []) {
    return {
      bind(...nextParams: unknown[]) {
        return makeStatement(sql, nextParams);
      },
      async first<T = Record<string, unknown>>() {
        return (sqlite.prepare(sql).get(...(params as [])) as T | undefined) ?? null;
      },
      async all<T = Record<string, unknown>>() {
        return { results: sqlite.prepare(sql).all(...(params as [])) as T[], success: true, meta: {} };
      },
      async run() {
        const isSelect = /^\s*SELECT\b/i.test(sql);
        if (isSelect) {
          const rows = sqlite.prepare(sql).all(...(params as []));
          return { success: true, results: rows, meta: { changes: 0, last_row_id: 0 } };
        }
        const info = sqlite.prepare(sql).run(...(params as []));
        return {
          success: true,
          results: [],
          meta: { changes: Number(info.changes ?? 0), last_row_id: Number(info.lastInsertRowid ?? 0) },
        };
      },
    };
  }
  return {
    prepare(sql: string) {
      return makeStatement(sql);
    },
    async batch(statements: Array<{ run: () => Promise<unknown> }>) {
      const out = [];
      for (const s of statements) out.push(await s.run());
      return out;
    },
    async exec(sql: string) {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
  };
}

after(() => {
  for (const [k, v] of Object.entries(origEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
});

describe('S01 Backend & Commercial Hardening', () => {
  it('PROD-02: POST /api/waitlist persists B2B quote note, fullName, and targetTrack cleanly', async () => {
    const req = new NextRequest('http://localhost:3000/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
      body: JSON.stringify({
        email: 'clb-toeic@example.edu.vn',
        fullName: 'CLB Tiếng Anh Bách Khoa',
        targetTrack: 'club_50',
        source: 'b2b_quote',
        note: 'Cần báo giá 50 học viên, xuất hóa đơn VAT, Zalo: 0912345678',
      }),
    });
    const res = await waitlistRoute.POST(req);
    assert.equal(res.status, 201);

    const list = await commercialDb.commercialListWaitlist();
    const found = list.find((w) => w.email === 'clb-toeic@example.edu.vn');
    assert.ok(found);
    assert.equal(found.fullName, 'CLB Tiếng Anh Bách Khoa');
    assert.equal(found.targetTrack, 'club_50');
    assert.match(found.note || '', /50 học viên/);
  });

  it('BE-04: detectPlanTierSwitch guards destructive cross-tier downgrades (pro/club -> self_study) and pro <-> club switches', () => {
    const futureIso = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
    const proToSelf = sharedPayos.detectPlanTierSwitch('pro', futureIso, 'self_study');
    assert.equal(proToSelf.requiresConfirmation, true);
    assert.equal(proToSelf.isDowngrade, true);
    assert.ok(proToSelf.remainingDays >= 19);

    const clubToSelf = sharedPayos.detectPlanTierSwitch('club', futureIso, 'self_study');
    assert.equal(clubToSelf.requiresConfirmation, true);
    assert.equal(clubToSelf.isDowngrade, true);

    const proToClub = sharedPayos.detectPlanTierSwitch('pro', futureIso, 'club');
    assert.equal(proToClub.requiresConfirmation, true);
    assert.equal(proToClub.isDowngrade, false);

    const sameTier = sharedPayos.detectPlanTierSwitch('pro', futureIso, 'pro');
    assert.equal(sameTier.requiresConfirmation, false);
  });

  it('BE-05: Worker POST /api/commercial/quota supports D1 turnId deduplication for Aoede multi-clause replies', async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));
    const now = new Date().toISOString();
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, password_hash, role, plan_tier, created_at, updated_at)
         VALUES ('usr_be05', 'user_be05', 'User BE05', 'hash', 'learner', 'free', ?, ?)`
      )
      .run(now, now);
    const env = {
      DB: createSqliteD1(sqlite),
      WORKER_SECRET: 'worker-secret-be05-test-1234567890abcdef',
    };
    const headers = {
      'Content-Type': 'application/json',
      'X-WordNest-Worker-Secret': env.WORKER_SECRET,
    };

    // Clause 1 consumes 1/1
    const r1 = await worker.fetch(
      new Request('https://worker.example/api/commercial/quota', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          userId: 'usr_be05',
          periodKey: '2026-12-29',
          metric: 'aoede_turns',
          maxLimit: 1,
          delta: 1,
          turnId: 'turn_multi_1',
        }),
      }),
      env as never,
      { waitUntil() {} } as never
    );
    assert.equal(r1.status, 200);
    const j1 = (await r1.json()) as { consumed?: boolean; usedCount?: number };
    assert.equal(j1.consumed, true);
    assert.equal(j1.usedCount, 1);

    // Clause 2 with SAME turnId is deduplicated & allowed (still 1/1!)
    const r2 = await worker.fetch(
      new Request('https://worker.example/api/commercial/quota', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          userId: 'usr_be05',
          periodKey: '2026-12-29',
          metric: 'aoede_turns',
          maxLimit: 1,
          delta: 1,
          turnId: 'turn_multi_1',
        }),
      }),
      env as never,
      { waitUntil() {} } as never
    );
    assert.equal(r2.status, 200);
    const j2 = (await r2.json()) as { consumed?: boolean; usedCount?: number; deduplicated?: boolean };
    assert.equal(j2.consumed, true);
    assert.equal(j2.usedCount, 1);
    assert.equal(j2.deduplicated, true);

    // Brand-new turnId exceeds 1/1 limit -> blocked
    const r3 = await worker.fetch(
      new Request('https://worker.example/api/commercial/quota', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          userId: 'usr_be05',
          periodKey: '2026-12-29',
          metric: 'aoede_turns',
          maxLimit: 1,
          delta: 1,
          turnId: 'turn_new_2',
        }),
      }),
      env as never,
      { waitUntil() {} } as never
    );
    assert.equal(r3.status, 200);
    const j3 = (await r3.json()) as { consumed?: boolean; usedCount?: number };
    assert.equal(j3.consumed, false);
    assert.equal(j3.usedCount, 1);
  });

  it('BE-02 & BE-07: Non-admin teacher clubName is locked to assigned club & reallocateClassSeat blocks duplicate active email', async () => {
    const teacher = await authDb.dbCreateUser({
      username: 'teacher_be02',
      displayName: 'Cô Lan',
      password: 'TeacherPass#2026',
      role: 'teacher',
      actor: 'admin',
    });
    await authDb.dbUpdateUser({
      userId: teacher.id,
      clubName: 'CLB Thật A',
      actor: 'admin',
      actorId: 'admin',
    });

    // Rogue attempt to create class impersonating 'CLB Khác B' must be locked to 'CLB Thật A'
    const cls = await teacherDb.createTeacherClassroom({
      ownerUserId: teacher.id,
      ownerName: teacher.displayName,
      name: 'Lớp TOEIC 600',
      clubName: 'CLB Khác B',
      isAdmin: false,
    });
    assert.equal(cls.clubName, 'CLB Thật A');

    // Import 2 students & verify reallocateClassSeat rejects duplicate active email
    const imported = await teacherDb.importMembersFromCsv({
      classId: cls.id,
      actorUserId: teacher.id,
      actorUsername: teacher.username,
      isAdmin: false,
      csvText: 'an@example.com,SV01,An Nguyen\nbinh@example.com,SV02,Binh Tran',
    });
    const m1 = imported.classroom.members.find((m) => m.email === 'an@example.com');
    assert.ok(m1);

    await assert.rejects(
      () =>
        teacherDb.reallocateClassSeat({
          classId: cls.id,
          actorUserId: teacher.id,
          isAdmin: false,
          fromMemberId: m1.id,
          newDisplayName: 'Binh Duplicate',
          newEmail: 'binh@example.com',
          newStudentCode: 'SV03',
        }),
      /đã đang có ghế hoạt động/i
    );
  });

  it('BE-08: Re-saving an exam overrides older saved_exam tombstone instead of deleting for 90 days', () => {
    const base = {
      schemaVersion: 1 as const,
      exportedAt: '2026-12-29T10:00:00.000Z',
      words: [],
      folders: [],
      customLessons: [],
      examHistory: [],
      examMistakes: [],
      activityLog: [],
    };
    const remoteWithOldTombstone = {
      ...base,
      savedExamIds: [],
      settingsUpdatedAt: '2026-12-29T08:00:00.000Z',
      deletedItems: [{ kind: 'saved_exam' as const, id: 'toeic-ai-450-t1-lc', deletedAt: '2026-12-29T08:00:00.000Z' }],
    };
    const localReSaved = {
      ...base,
      savedExamIds: ['toeic-ai-450-t1-lc'],
      settingsUpdatedAt: '2026-12-29T09:00:00.000Z',
      deletedItems: [],
    };
    const merged = syncMerge.mergeWordNestBackups(localReSaved, remoteWithOldTombstone);
    assert.deepEqual(merged.savedExamIds, ['toeic-ai-450-t1-lc']);
  });

  it('BE-09 & SEC-10: local_file enforces per-user coupon redemption uniqueness & hashOtpCode uses keyed HMAC', async () => {
    const h1 = commercialDb.hashOtpCode('user@example.com', 'register', '123456');
    const prevSecret = process.env.WORDNEST_SESSION_SECRET;
    process.env.WORDNEST_SESSION_SECRET = 'different-hmac-key-for-sec10-test-32bytes';
    const h2 = commercialDb.hashOtpCode('user@example.com', 'register', '123456');
    process.env.WORDNEST_SESSION_SECRET = prevSecret;
    assert.notEqual(h1, h2, 'hashOtpCode must be keyed by server secret (HMAC-SHA256)');

    await commercialDb.commercialCreateCoupon({
      code: 'ONCEUSER100',
      kind: 'percent',
      discountValue: 100,
      maxUses: 5,
      createdBy: 'admin',
    });
    const first = await commercialDb.commercialRedeemCoupon('ONCEUSER100', 'usr_dup_1');
    assert.equal(first.ok, true);
    const secondSameUser = await commercialDb.commercialRedeemCoupon('ONCEUSER100', 'usr_dup_1');
    assert.equal(secondSameUser.ok, false);
    const otherUser = await commercialDb.commercialRedeemCoupon('ONCEUSER100', 'usr_dup_2');
    assert.equal(otherUser.ok, true);
  });
});
