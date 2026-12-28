import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  createGlobalPendingGradesFlusher,
  flushPendingGradingAttempts,
  submitAndReconcileExamAttempt,
} from '../src/lib/exam-grading-client.ts';
import {
  dedupeExamHistoryByAttemptId,
  loadPendingGradingAttempts,
  type StorageLike,
} from '../src/lib/offline-pending-grades.ts';
import {
  getOtaCatalogJsonPath,
  getOtaFilesDir,
  getOtaPacksDir,
  hashOtaUserId,
  invalidateOtaPackCache,
  purgeUserOtaPacks,
  readInstalledOtaPack,
  resolveOtaLocalFilePath,
} from '../src/lib/exam-ota-store.server.ts';
import type { ExamAttemptSummary, ExamQuestion } from '../src/types/exam.ts';

const require = createRequire(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const {
  deriveUserPartitionHash,
  resolveUserPartitionDir,
} = require(path.join(REPO_ROOT, 'electron', 'durable-storage.js'));
const { createStorageAndVaultIpc } = require(path.join(REPO_ROOT, 'electron', 'ipc-storage.js'));

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('F12: Offline paid exam submit queues PendingGradingAttempt (no fake 0/100) and reconnect grades idempotently', async () => {
  const storage = createMemoryStorage();
  const offlineFetch: typeof fetch = async () => {
    throw new TypeError('Network unreachable');
  };

  const outcome = await submitAndReconcileExamAttempt({
    examId: 'toeic-ai-600-t1-lc',
    examTitle: 'WordNest TOEIC 600 Bộ 1 LC',
    answers: { 'toeic-ai-600-t1-lc_q1': 'C' },
    mode: 'mock',
    elapsedSec: 900,
    questions: [],
    isCustomExam: false,
    fetchImpl: offlineFetch,
    storage,
  });

  assert.equal(outcome.kind, 'queued_offline');
  const queued = loadPendingGradingAttempts(storage);
  assert.equal(queued.length, 1);
  assert.equal(queued[0].status, 'pending_online_grade');
  assert.equal(queued[0].elapsedSec, 900);

  // Reconnect with authoritative server grading response
  let history: ExamAttemptSummary[] = [];
  const onlineFetch: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body || '{}'));
    return new Response(
      JSON.stringify({
        ok: true,
        attemptId: body.attemptId,
        summary: {
          id: body.attemptId,
          examId: 'toeic-ai-600-t1-lc',
          examTitle: 'WordNest TOEIC 600 Bộ 1 LC',
          track: 'toeic_lr',
          mode: 'mock',
          correctCount: 80,
          totalCount: 100,
          scoreLabel: 'TOEIC Listening ~420/495',
          numericScore: 420,
          durationSec: 900,
          skillBreakdown: {},
          createdAt: new Date().toISOString(),
        },
        mistakes: [],
        perQuestionCorrect: {},
        answerKeys: { '1': 'C' },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const flushRes = await flushPendingGradingAttempts({
    storage,
    fetchImpl: onlineFetch,
    onGraded: (res) => {
      history = dedupeExamHistoryByAttemptId(history, res.summary);
      // Simulate duplicate retry delivery -> must NOT duplicate history row
      history = dedupeExamHistoryByAttemptId(history, res.summary);
    },
  });

  assert.equal(flushRes.graded.length, 1);
  assert.equal(loadPendingGradingAttempts(storage).length, 0);
  assert.equal(history.length, 1);
  assert.equal(history[0].correctCount, 80);
});

test('F12: Post-expiry reconnect receiving 403 PLAN_EXPIRED_RENEW_REQUIRED preserves PendingGradingAttempt', async () => {
  const storage = createMemoryStorage();
  const offlineFetch: typeof fetch = async () => {
    throw new TypeError('Offline');
  };
  await submitAndReconcileExamAttempt({
    examId: 'toeic-ai-750-t1-rc',
    examTitle: 'WordNest TOEIC 750 Bộ 1 RC',
    answers: { 'toeic-ai-750-t1-rc_q101': 'B' },
    mode: 'mock',
    elapsedSec: 1200,
    questions: [],
    isCustomExam: false,
    fetchImpl: offlineFetch,
    storage,
  });

  const expiredFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        ok: false,
        code: 'PLAN_EXPIRED_RENEW_REQUIRED',
        error: 'Gói trả phí đã hết hạn.',
      }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );

  const flushRes = await flushPendingGradingAttempts({
    storage,
    fetchImpl: expiredFetch,
  });

  assert.equal(flushRes.graded.length, 0);
  assert.equal(flushRes.expired.length, 1);
  const preserved = loadPendingGradingAttempts(storage);
  assert.equal(preserved.length, 1, 'Pending attempt MUST NOT be silently discarded on 403 expiry');
  assert.equal(preserved[0].status, 'plan_expired_renew_required');
});

test('D3: purgeUserOtaPacks deletes ONLY target user partition and leaves other users isolated', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-ota-purge-'));
  const prevDataDir = process.env.WORDNEST_DATA_DIR;
  process.env.WORDNEST_DATA_DIR = tmpDir;
  try {
    const fileA = resolveOtaLocalFilePath('exams-latex/toeic-ai-600-t1-lc.tex', 'user_A')!;
    const fileB = resolveOtaLocalFilePath('exams-latex/toeic-ai-600-t1-lc.tex', 'user_B')!;
    fs.mkdirSync(path.dirname(fileA), { recursive: true });
    fs.mkdirSync(path.dirname(fileB), { recursive: true });
    fs.writeFileSync(fileA, 'paid tex user A');
    fs.writeFileSync(fileB, 'paid tex user B');

    assert.equal(fs.existsSync(fileA), true);
    assert.equal(fs.existsSync(fileB), true);

    const purged = purgeUserOtaPacks('user_A');
    assert.equal(purged.ok, true);
    assert.equal(fs.existsSync(getOtaFilesDir('user_A')), false);
    assert.equal(fs.existsSync(fileB), true, 'User B partition must remain untouched');
  } finally {
    if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
    else process.env.WORDNEST_DATA_DIR = prevDataDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('W2A Cross-Module (S2 + S3): Electron WORDNEST_DATA_DIR/auth-data aligns OTA per-user dir & hash with S2 partition, normal logout purges exact paid OTA dir, and delete-local-data removes it too', async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-s2-s3-align-'));
  const prevDataDir = process.env.WORDNEST_DATA_DIR;
  const prevUserDataDir = process.env.WORDNEST_USER_DATA_DIR;
  const userId = 'learner_align_42';

  // Simulate Electron embedded-server.js env: WORDNEST_DATA_DIR=<userData>/auth-data
  process.env.WORDNEST_DATA_DIR = path.join(userDataDir, 'auth-data');
  delete process.env.WORDNEST_USER_DATA_DIR;
  invalidateOtaPackCache();

  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  const syncHandlers = new Map<string, (...args: unknown[]) => unknown>();
  const mockIpcMain = {
    handle: (ch: string, fn: (...args: unknown[]) => unknown) => handlers.set(ch, fn),
    on: (ch: string, fn: (...args: unknown[]) => unknown) => syncHandlers.set(ch, fn),
  };
  const trustedEvent = { senderFrame: { url: 'http://127.0.0.1:3210/' } };

  const storageIpc = createStorageAndVaultIpc({
    ipcMain: mockIpcMain,
    app: {
      getPath: (key: string) => (key === 'userData' ? userDataDir : path.join(userDataDir, key)),
      getVersion: () => '3.2.0',
    },
    dialog: {},
    shell: {},
    safeStorage: { isEncryptionAvailable: () => false },
    isTrustedIpcSender: () => true,
  });
  storageIpc.registerStorageHandlers();

  try {
    const s2UidHash = deriveUserPartitionHash(userId);
    const otaUidHash = hashOtaUserId(userId);
    assert.equal(otaUidHash, s2UidHash, 'OTA hash must strictly match S2 64-char SHA-256 partition hash');
    assert.equal(otaUidHash.length, 64);

    const expectedPacksDir = path.join(resolveUserPartitionDir(userDataDir, s2UidHash), 'exam-packs');
    assert.equal(getOtaPacksDir(userId), expectedPacksDir);

    // Also verify with explicit WORDNEST_USER_DATA_DIR set
    process.env.WORDNEST_USER_DATA_DIR = userDataDir;
    assert.equal(getOtaPacksDir(userId), expectedPacksDir);

    // Mount active S2 partition & write both learning data + paid OTA exam pack
    const mountRes = (await handlers.get('wordnest:partition-set-active')!(trustedEvent, s2UidHash)) as {
      ok: boolean;
    };
    assert.equal(mountRes.ok, true);

    const setRes = await handlers.get('wordnest:storage-set')!(
      trustedEvent,
      'wordnest-v2-storage',
      JSON.stringify({ state: { words: [{ id: 'w1', word: 'align' }] }, version: 2 })
    );
    assert.equal(setRes, true);

    const otaTexPath = resolveOtaLocalFilePath('exams-latex/toeic-ai-600-t1-lc.tex', userId)!;
    const otaCatalogPath = getOtaCatalogJsonPath(userId);
    fs.mkdirSync(path.dirname(otaTexPath), { recursive: true });
    fs.writeFileSync(otaTexPath, '\\title{Paid Exam}');
    fs.writeFileSync(
      otaCatalogPath,
      JSON.stringify({ catalogVersion: '2026.12.28-1', updatedAt: '2026-12-28', exams: [] })
    );
    assert.equal(fs.existsSync(otaTexPath), true);
    assert.ok(readInstalledOtaPack(userId));

    // 1. Normal logout -> lockActivePartition({ purgeSecrets: true, purgePaidPacks: true })
    const lockRes = (await handlers.get('wordnest:partition-lock')!(trustedEvent, {
      purgeSecrets: true,
      purgePaidPacks: true,
    })) as { ok: boolean; locked: boolean };
    assert.equal(lockRes.ok, true);
    assert.equal(lockRes.locked, true);
    assert.equal(fs.existsSync(otaTexPath), false, 'Normal logout must purge exact paid OTA asset');
    assert.equal(fs.existsSync(expectedPacksDir), false, 'Normal logout must remove exact exam-packs dir');
    assert.equal(readInstalledOtaPack(userId), null);

    // Learning storage inside S2 partition remains preserved on disk during normal logout
    const userStorageDir = path.join(resolveUserPartitionDir(userDataDir, s2UidHash), 'storage');
    assert.equal(fs.existsSync(userStorageDir), true);

    // 2. Re-download paid OTA pack, then execute delete-local-data -> deleteUserPartition
    fs.mkdirSync(path.dirname(otaTexPath), { recursive: true });
    fs.writeFileSync(otaTexPath, '\\title{Paid Exam 2}');
    assert.equal(fs.existsSync(otaTexPath), true);

    const delRes = (await handlers.get('wordnest:partition-delete')!(trustedEvent, {
      uidHash: s2UidHash,
      confirmDelete: true,
    })) as { ok: boolean };
    assert.equal(delRes.ok, true);
    assert.equal(fs.existsSync(otaTexPath), false, 'delete-local-data must remove paid OTA asset');
    assert.equal(
      fs.existsSync(resolveUserPartitionDir(userDataDir, s2UidHash)),
      false,
      'delete-local-data must remove entire user partition directory'
    );
  } finally {
    if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
    else process.env.WORDNEST_DATA_DIR = prevDataDir;
    if (prevUserDataDir === undefined) delete process.env.WORDNEST_USER_DATA_DIR;
    else process.env.WORDNEST_USER_DATA_DIR = prevUserDataDir;
    invalidateOtaPackCache();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('F12 Regression: Custom exam offline queue persists customQuestionOptions and global shell flusher replays them outside ExamStudio', async () => {
  const storage = createMemoryStorage();
  const offlineFetch: typeof fetch = async () => {
    throw new TypeError('Offline');
  };
  const customQuestions: ExamQuestion[] = [
    {
      id: 'cb_q1',
      number: 1,
      partLabel: 'Part 5',
      type: 'mcq',
      prompt: 'The manager ____ the proposal yesterday.',
      options: [
        { id: 'A', label: 'A', text: 'approved' },
        { id: 'B', label: 'B', text: 'approving' },
        { id: 'C', label: 'C', text: 'approval' },
        { id: 'D', label: 'D', text: 'approves' },
      ],
      correctAnswer: '',
      hasAnswerKey: false,
      skillTags: ['tenses'],
      socraticHintVi: '',
      explanationVi: '',
    },
  ];

  const outcome = await submitAndReconcileExamAttempt({
    examId: 'custom_12345',
    examTitle: 'Đề tự lắp #1',
    answers: { cb_q1: 'A' },
    mode: 'mock',
    elapsedSec: 45,
    questions: customQuestions,
    isCustomExam: true,
    fetchImpl: offlineFetch,
    storage,
  });

  assert.equal(outcome.kind, 'queued_offline');
  const queued = loadPendingGradingAttempts(storage);
  assert.equal(queued.length, 1);
  assert.deepEqual(queued[0].customQuestionOptions, [
    {
      id: 'cb_q1',
      number: 1,
      options: [
        { id: 'A', text: 'approved' },
        { id: 'B', text: 'approving' },
        { id: 'C', text: 'approval' },
        { id: 'D', text: 'approves' },
      ],
    },
  ]);

  // Simulate navigating away from ExamStudio: global shell flusher handles reconnect
  let authenticated = false;
  let online = false;
  const listeners = new Map<string, Set<EventListener>>();
  const mockWindow = {
    addEventListener: (type: string, fn: EventListener) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: EventListener) => {
      listeners.get(type)?.delete(fn);
    },
  };

  let receivedBody: Record<string, unknown> | null = null;
  let gradedCalls = 0;
  const replayFetch: typeof fetch = async (_url, init) => {
    receivedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        ok: true,
        attemptId: receivedBody.attemptId,
        summary: {
          id: receivedBody.attemptId,
          examId: 'custom_12345',
          examTitle: 'Đề tự lắp #1',
          track: 'toeic_lr',
          mode: 'mock',
          correctCount: 1,
          totalCount: 1,
          scoreLabel: '1/1 (100%)',
          numericScore: 100,
          durationSec: 45,
          skillBreakdown: {},
          createdAt: new Date().toISOString(),
        },
        mistakes: [],
        perQuestionCorrect: { cb_q1: true },
        answerKeys: { '1': 'A' },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const flusher = createGlobalPendingGradesFlusher({
    isAuthenticated: () => authenticated,
    isOnline: () => online,
    storage,
    fetchImpl: replayFetch,
    onGraded: () => {
      gradedCalls += 1;
    },
  });
  const detach = flusher.attachOnlineListener(mockWindow as unknown as Window);

  try {
    // Unauthenticated online event must NOT flush
    online = true;
    for (const fn of listeners.get('online') || []) fn(new Event('online'));
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(gradedCalls, 0);
    assert.equal(loadPendingGradingAttempts(storage).length, 1);

    // Authenticated reconnect flushes and forwards exact customQuestionOptions
    authenticated = true;
    await flusher.flushIfReady();
    assert.equal(gradedCalls, 1);
    assert.equal(loadPendingGradingAttempts(storage).length, 0);
    assert.ok(receivedBody);
    assert.deepEqual((receivedBody as Record<string, unknown>).customQuestionOptions, [
      {
        id: 'cb_q1',
        number: 1,
        options: [
          { id: 'A', text: 'approved' },
          { id: 'B', text: 'approving' },
          { id: 'C', text: 'approval' },
          { id: 'D', text: 'approves' },
        ],
      },
    ]);

    // Verify ExamStudio no longer owns the online flush listener and AppShell owns global flushing
    const examStudioSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'components', 'exam', 'ExamStudio.tsx'),
      'utf8'
    );
    const appShellSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'components', 'AppShell.tsx'),
      'utf8'
    );
    assert.equal(examStudioSrc.includes('flushPendingGradingAttempts'), false);
    assert.equal(appShellSrc.includes('createGlobalPendingGradesFlusher'), true);
  } finally {
    detach();
  }
});
