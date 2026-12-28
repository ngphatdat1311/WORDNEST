import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  flushPendingGradingAttempts,
  submitAndReconcileExamAttempt,
} from '../src/lib/exam-grading-client.ts';
import {
  dedupeExamHistoryByAttemptId,
  loadPendingGradingAttempts,
  type StorageLike,
} from '../src/lib/offline-pending-grades.ts';
import {
  getOtaFilesDir,
  purgeUserOtaPacks,
  resolveOtaLocalFilePath,
} from '../src/lib/exam-ota-store.server.ts';
import type { ExamAttemptSummary } from '../src/types/exam.ts';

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
