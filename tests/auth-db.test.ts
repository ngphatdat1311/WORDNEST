import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-auth-test-'));
const dbFile = path.join(tmpDir, 'auth-db.json');

process.env.WORDNEST_AUTH_DB_PATH = dbFile;
delete process.env.WORDNEST_D1_WORKER_URL;
delete process.env.WORDNEST_D1_API_SECRET;
delete process.env.WORDNEST_ADMIN_PASSWORD;

const authDb = await import('../src/lib/auth-db.server.ts');

describe('Invite-Only Auth & Dual-Mode Database Engine (Cloudflare D1 / Local DB)', () => {
  before(() => {
    if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
  });

  after(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('auto-seeds 1 admin and 3 default learners with salted scrypt password hashes', async () => {
    assert.equal(authDb.getStorageMode(), 'local_file');
    const users = await authDb.dbListUsers();
    assert.equal(users.length, 4);
    assert.deepEqual(
      users.map((u) => `${u.username}:${u.role}`),
      ['admin:admin', 'hocvien1:learner', 'hocvien2:learner', 'hocvien3:learner']
    );

    const admin = users[0];
    assert.ok(admin.passwordHash.startsWith('scrypt$'));
    assert.equal(authDb.verifyPassword('WordNest@2026', admin.passwordHash), true);
    assert.equal(authDb.verifyPassword('wrong-password', admin.passwordHash), false);

    const learner1 = users[1];
    assert.equal(authDb.verifyPassword('wordnest123', learner1.passwordHash), true);
  });

  it('signs and verifies HMAC-SHA256 session tokens and rejects tampered tokens', async () => {
    const admin = await authDb.dbFindUserByUsername('admin');
    assert.ok(admin);
    const token = authDb.createSessionToken(admin);
    const verified = authDb.verifySessionToken(token);
    assert.ok(verified);
    assert.equal(verified.uid, admin.id);
    assert.equal(verified.role, 'admin');

    // Tampered payload or signature must fail
    const [payload, sig] = token.split('.');
    const flippedSig = `${sig[0] === 'A' ? 'B' : 'A'}${sig.slice(1)}`;
    assert.equal(authDb.verifySessionToken(`${payload}x.${sig}`), null);
    assert.equal(authDb.verifySessionToken(`${payload}.${flippedSig}`), null);
    assert.equal(authDb.verifySessionToken('invalid'), null);
  });

  it('enforces admin user CRUD, prevents self-lock/last-admin deletion, and persists progress JSON', async () => {
    const admin = await authDb.dbFindUserByUsername('admin');
    assert.ok(admin);

    // Self-lock must fail
    await assert.rejects(
      () => authDb.dbUpdateUser({ userId: admin.id, actor: 'admin', actorId: admin.id, disabled: true }),
      /Không thể tự khóa/
    );

    // Create 4th learner
    const created = await authDb.dbCreateUser({
      username: 'hocvien4',
      displayName: 'Minh Anh',
      password: 'secret-password',
      role: 'learner',
      actor: 'admin',
    });
    assert.equal(created.username, 'hocvien4');
    assert.equal(authDb.verifyPassword('secret-password', created.passwordHash), true);

    // Duplicate username must fail
    await assert.rejects(
      () =>
        authDb.dbCreateUser({
          username: 'HOCVIEN4',
          displayName: 'Dup',
          password: 'password123',
          role: 'learner',
          actor: 'admin',
        }),
      /đã tồn tại/
    );

    // Save & read progress JSON
    const saved = await authDb.dbSaveUserProgress({
      userId: created.id,
      payload: {
        words: [{ id: 'w1', word: 'resilient' }, { id: 'w2', word: 'pragmatic' }],
        examHistory: [{ id: 'ex1', scoreLabel: '85/100' }],
        streak: { count: 7 },
      },
      actor: 'hocvien4',
    });
    assert.equal(saved.wordsCount, 2);
    assert.equal(saved.examsCount, 1);
    assert.equal(saved.streakCount, 7);

    const overview = await authDb.dbGetAdminOverview();
    assert.equal(overview.totals.totalUsers, 5);
    assert.equal(overview.totals.totalWords, 2);
    assert.equal(overview.totals.totalExams, 1);

    // Reset progress & delete created learner cleanly
    await authDb.dbDeleteUserProgress({ userId: created.id, actor: 'admin' });
    assert.equal(await authDb.dbGetUserProgress(created.id), null);

    await authDb.dbDeleteUser({ userId: created.id, actor: 'admin', actorId: admin.id });
    assert.equal(await authDb.dbFindUserByUsername('hocvien4'), null);
  });

  it('rate-limits brute-force login failures and resets after success', () => {
    const key = '127.0.0.1::admin';
    authDb.clearLoginFailures(key);
    for (let i = 0; i < 12; i++) {
      assert.equal(authDb.checkLoginRateLimit(key).allowed, true);
      authDb.recordLoginFailure(key);
    }
    const blocked = authDb.checkLoginRateLimit(key);
    assert.equal(blocked.allowed, false);
    assert.ok((blocked.retryAfterSec || 0) > 0);

    authDb.clearLoginFailures(key);
    assert.equal(authDb.checkLoginRateLimit(key).allowed, true);
  });

  it('embeds password version fingerprint (pv) to revoke old sessions after password reset & locks username across rotating IPs', async () => {
    const admin = await authDb.dbFindUserByUsername('admin');
    const learner = await authDb.dbFindUserByUsername('hocvien1');
    assert.ok(admin && learner);

    const oldToken = authDb.createSessionToken(learner);
    const oldPayload = authDb.verifySessionToken(oldToken);
    assert.ok(oldPayload?.pv);
    assert.equal(oldPayload.pv, authDb.computePasswordVersion(learner.passwordHash));

    // Admin changes learner's password -> pv must diverge immediately so old 90-day cookies are revoked
    const updated = await authDb.dbUpdateUser({
      userId: learner.id,
      actor: 'admin',
      actorId: admin.id,
      newPassword: 'NewStrongPassword!99',
    });
    assert.notEqual(oldPayload.pv, authDb.computePasswordVersion(updated.passwordHash));

    // Restore original fixture password
    await authDb.dbUpdateUser({
      userId: learner.id,
      actor: 'admin',
      actorId: admin.id,
      newPassword: 'wordnest123',
    });

    // Username-scoped brute-force lock works even if attacker spoofs different IPs
    authDb.clearUsernameLoginFailures('victim_user');
    for (let i = 0; i < 20; i++) {
      assert.equal(authDb.checkUsernameLoginRateLimit('victim_user').allowed, true);
      authDb.recordUsernameLoginFailure('victim_user');
    }
    assert.equal(authDb.checkUsernameLoginRateLimit('victim_user').allowed, false);
    authDb.clearUsernameLoginFailures('victim_user');
    assert.equal(authDb.checkUsernameLoginRateLimit('victim_user').allowed, true);
  });

  it('enforces IP-wide credential-stuffing rate limit, serializes concurrent local writes, and protects DB file permissions (0600)', async () => {
    // IP-wide rate limit across rotating usernames
    const ipKey = '198.51.100.42';
    authDb.clearLoginFailures(`ip::${ipKey}`);
    for (let i = 0; i < 24; i++) {
      assert.equal(authDb.checkIpLoginRateLimit(ipKey).allowed, true);
      authDb.recordIpLoginFailure(ipKey);
    }
    assert.equal(authDb.checkIpLoginRateLimit(ipKey).allowed, false);
    authDb.clearLoginFailures(`ip::${ipKey}`);

    // Concurrent local progress writes must not overwrite/drop each other
    const users = await authDb.dbListUsers();
    const learners = users.filter((u) => u.role === 'learner').slice(0, 3);
    assert.equal(learners.length, 3);
    await Promise.all(
      learners.map((u, idx) =>
        authDb.dbSaveUserProgress({
          userId: u.id,
          payload: { words: Array.from({ length: idx + 1 }, (_, i) => ({ id: `w_${i}` })) },
          actor: u.username,
        })
      )
    );
    for (let idx = 0; idx < learners.length; idx++) {
      const rec = await authDb.dbGetUserProgress(learners[idx].id);
      assert.equal(rec?.wordsCount, idx + 1);
    }

    // Export records audit log
    const snap = await authDb.dbExportFullSnapshot('admin');
    assert.equal(snap.schema, 'wordnest-admin-db-snapshot-v1');
    const ov = await authDb.dbGetAdminOverview();
    assert.ok(ov.auditLogs.some((l) => l.action === 'export_db'));

    // POSIX file permissions must be 0600 on Linux/macOS
    if (process.platform !== 'win32') {
      const mode = fs.statSync(dbFile).mode & 0o777;
      assert.equal(mode, 0o600);
    }
  });
});
