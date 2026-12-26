import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  dbFindUserByUsername,
  dbListUserDevices,
  dbRevokeUserDevice,
  dbSelfUpdateAccount,
  dbTouchUserDevice,
  MAX_ACTIVE_DEVICES_PER_USER,
  parseUserAgentDeviceInfo,
  verifyPassword,
} from '../src/lib/auth-db.server.ts';
import {
  markLocalMutationPending,
  markSyncFailed,
  markSyncSucceeded,
  readOfflineSyncMeta,
  syncAuthProgressConflictFree,
  type StorageLike,
} from '../src/lib/offline-sync-queue.ts';
import type { WordNestBackupV1 } from '../src/types/wordnest.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function makeBackup(words: Array<{ id: string; word: string }>): WordNestBackupV1 {
  return {
    version: '2.9.0',
    exportedAt: new Date().toISOString(),
    words: words.map((w) => ({
      id: w.id,
      word: w.word,
      meaning: `Nghĩa của ${w.word}`,
      type: 'noun' as const,
      ipa: '',
      example: '',
      folderId: null,
      addedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      srs: {
        interval: 1,
        ease: 2.5,
        reps: 1,
        nextReview: Date.now() + 86400_000,
        lastReview: Date.now(),
        lapses: 0,
      },
    })),
    folders: [],
    trash: [],
    deletedItems: [],
    streak: { count: 2, lastDate: '2026-12-26', history: { '2026-12-26': 5 }, freezes: 1, frozenDates: [] },
    quizStats: { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 },
    airCombatStats: { gamesPlayed: 0, bestScore: 0, bestWave: 0, bestWpm: 0, totalDestroyed: 0 },
    customLessons: [],
    dictationProgress: {},
    examHistory: [],
    examMistakes: [],
  };
}

test('Phase 20: Offline sync queue tracks pending edits and clears on success', () => {
  const storage = createMemoryStorage();
  assert.equal(readOfflineSyncMeta(storage).pendingMutations, 0);

  const m1 = markLocalMutationPending(storage, '2026-12-26T08:00:00.000Z');
  assert.equal(m1.pendingMutations, 1);
  const m2 = markLocalMutationPending(storage, '2026-12-26T08:01:00.000Z');
  assert.equal(m2.pendingMutations, 2);

  const failed = markSyncFailed('Mất kết nối Wi-Fi', storage);
  assert.equal(failed.pendingMutations, 2);
  assert.equal(failed.lastError, 'Mất kết nối Wi-Fi');

  const ok = markSyncSucceeded('2026-12-26T08:05:00.000Z', storage);
  assert.equal(ok.pendingMutations, 0);
  assert.equal(ok.lastSyncedAt, '2026-12-26T08:05:00.000Z');
  assert.equal(ok.lastError, null);
});

test('Phase 20: Conflict-free reconnect sync preserves both offline local edits and remote words', async () => {
  const offlineRes = await syncAuthProgressConflictFree({
    getLocalSnapshot: () => makeBackup([{ id: 'w-local', word: 'resilient' }]),
    applyMergedLocal: () => {
      throw new Error('Should not overwrite local while offline');
    },
    isOnline: false,
  });
  assert.equal(offlineRes.ok, false);
  assert.equal(offlineRes.offline, true);

  let appliedLocally: WordNestBackupV1 | null = null;
  let pushedToServer: WordNestBackupV1 | null = null;

  const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    if (!init || !init.method || init.method === 'GET') {
      return new Response(
        JSON.stringify({
          ok: true,
          payload: makeBackup([{ id: 'w-remote', word: 'forecast' }]),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    const body = JSON.parse(String(init.body || '{}')) as { payload: WordNestBackupV1 };
    pushedToServer = body.payload;
    return new Response(
      JSON.stringify({
        ok: true,
        updatedAt: '2026-12-26T08:10:00.000Z',
        wordsCount: body.payload.words?.length ?? 0,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const res = await syncAuthProgressConflictFree({
    getLocalSnapshot: () => makeBackup([{ id: 'w-local', word: 'resilient' }]),
    applyMergedLocal: (merged) => {
      appliedLocally = merged;
    },
    fetchImpl: mockFetch,
    isOnline: true,
  });

  assert.equal(res.ok, true);
  assert.equal(res.mergedRemote, true);
  assert.equal(res.wordsCount, 2);
  assert.ok(appliedLocally, 'Merged backup must be applied locally');
  assert.ok(pushedToServer, 'Merged backup must be pushed to server');

  const mergedWords = ((pushedToServer as WordNestBackupV1).words || []).map((w) => w.word).sort();
  assert.deepEqual(mergedWords, ['forecast', 'resilient']);
});

test('Phase 20: Device tracking (max 2 devices), remote revoke & self-service profile update', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-phase20-'));
  const prevDbPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';

  try {
    const infoWin = parseUserAgentDeviceInfo(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'
    );
    assert.equal(infoWin.deviceLabel, 'Google Chrome · Windows');

    const infoIos = parseUserAgentDeviceInfo(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
    );
    assert.equal(infoIos.deviceLabel, 'Safari · iPhone');

    const learner = await dbFindUserByUsername('hocvien3');
    assert.ok(learner, 'Seeded free learner hocvien3 must exist');

    // Free tier: Touch 3 devices -> max 2 devices retained, oldest evicted
    await dbTouchUserDevice({
      userId: learner.id,
      deviceId: 'dev_1',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0',
    });
    await new Promise((r) => setTimeout(r, 15));
    await dbTouchUserDevice({
      userId: learner.id,
      deviceId: 'dev_2',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari/604.1',
    });
    await new Promise((r) => setTimeout(r, 15));
    const third = await dbTouchUserDevice({
      userId: learner.id,
      deviceId: 'dev_3',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Firefox/130.0',
    });

    assert.equal(third.devices.length, MAX_ACTIVE_DEVICES_PER_USER);
    assert.equal(third.evictedDevice?.id, 'dev_1');

    // Revoke secondary device dev_2
    const revoked = await dbRevokeUserDevice({
      userId: learner.id,
      deviceId: 'dev_2',
      actor: learner.username,
    });
    assert.equal(revoked.removed, true);
    const remaining = await dbListUserDevices(learner.id);
    assert.deepEqual(
      remaining.map((d) => d.id),
      ['dev_3']
    );

    // Self-service display name update
    const renamed = await dbSelfUpdateAccount({
      userId: learner.id,
      displayName: 'Nguyễn Minh Anh',
    });
    assert.equal(renamed.user.displayName, 'Nguyễn Minh Anh');
    assert.equal(renamed.passwordChanged, false);

    // Wrong current password rejected
    await assert.rejects(
      () =>
        dbSelfUpdateAccount({
          userId: learner.id,
          currentPassword: 'wrong-password',
          newPassword: 'NewStrongPassword123',
        }),
      /Mật khẩu hiện tại chưa chính xác/
    );

    // Valid password change updates hash & issues refreshed session token
    const pwChanged = await dbSelfUpdateAccount({
      userId: learner.id,
      currentPassword: 'wordnest123',
      newPassword: 'NewStrongPassword123',
    });
    assert.equal(pwChanged.passwordChanged, true);
    assert.ok(pwChanged.refreshedSessionToken, 'Must issue refreshed session token on password change');

    const freshRecord = await dbFindUserByUsername('hocvien3');
    assert.ok(freshRecord && verifyPassword('NewStrongPassword123', freshRecord.passwordHash));
  } finally {
    if (prevDbPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevDbPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
