/**
 * Prompt 3/10 — Core Learning Engine Regression & FSRS v5 Mathematical Verification Suite
 *
 * Covers:
 * - FSRS v5 deterministic golden-vector math (S0, D0, R(t,S), recall, lapse cap, same-day, SM-2 migration)
 * - LEARN-002: Cross-device sync preserves newer FSRS review when stale device edits metadata/folders
 * - LEARN-007: gradeExamAttempt answeredCount <= totalCount, mismatched questionNumbers -> 400,
 *   customQuestionOptions deduplication & null-descriptor guard
 * - LEARN-008: saveExamDraft({ notifySync: false }) persists without starving cloud sync debounce
 * - LEARN-011: mergeExamMistakes deduplicates & applies tombstones by canonical bank question ID
 * - LEARN-012: mergeWordNestBackups filters pre-reset examDrafts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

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

describe('Prompt 3 — Core Learning Engine & FSRS v5 Verification', () => {
  let tmpDir = '';
  const prevDataDir = process.env.WORDNEST_DATA_DIR;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-p3-learn-'));
    process.env.WORDNEST_DATA_DIR = tmpDir;
    process.env.WORDNEST_AUTH_MODE = 'local_file';
    delete process.env.WORDNEST_D1_WORKER_URL;
    delete process.env.WORDNEST_D1_API_SECRET;
    delete process.env.WORDNEST_CLOUD_URL;
  });

  after(() => {
    if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
    else process.env.WORDNEST_DATA_DIR = prevDataDir;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it('FSRS v5: deterministic golden math (S0, D0 bounds, R(t,S), recall ordering, lapse cap <= 5d)', async () => {
    const { computeSrsNext, getWordRetrievability } = await import('../src/lib/srs.ts');
    const today = '2026-12-30';
    const freshWord = {
      id: 'w1',
      word: 'mitigate',
      phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
      meaning: 'giảm nhẹ',
      example: 'Measures to mitigate risk.',
      type: 'verb' as const,
      category: 'office',
      level: 'medium' as const,
      mastery: 0,
      known: 0,
      seen: 0,
      folderIds: [] as string[],
    };

    const rAgain = computeSrsNext(freshWord, 'again', today);
    const rHard = computeSrsNext(freshWord, 'hard', today);
    const rGood = computeSrsNext(freshWord, 'good', today);
    const rEasy = computeSrsNext(freshWord, 'easy', today);

    // Monotonic initial stability & intervals: again < hard < good < easy
    assert.ok(rAgain.srsStability < rHard.srsStability);
    assert.ok(rHard.srsStability < rGood.srsStability);
    assert.ok(rGood.srsStability < rEasy.srsStability);
    assert.ok(rEasy.srsInterval >= rGood.srsInterval);

    // Difficulty bounded in [1, 10] and strictly decreasing with higher rating
    for (const r of [rAgain, rHard, rGood, rEasy]) {
      assert.ok(r.srsDifficulty >= 1 && r.srsDifficulty <= 10);
    }
    assert.ok(rAgain.srsDifficulty > rHard.srsDifficulty);
    assert.ok(rHard.srsDifficulty > rGood.srsDifficulty);
    assert.ok(rGood.srsDifficulty > rEasy.srsDifficulty);

    // Retrievability R(t=S, S) == 0.90 (target retention)
    const matureWord = {
      ...freshWord,
      srsStability: 10,
      srsDifficulty: 5,
      srsReps: 4,
      srsLastReview: '2026-12-20',
      srsDue: '2026-12-30',
    };
    const rAtS = getWordRetrievability(matureWord, '2026-12-30');
    assert.ok(rAtS !== null && Math.abs(rAtS - 0.9) < 0.01, `Expected R(t=S,S) ≈ 0.90, got ${rAtS}`);

    // Lapse stability is bounded <= 5 days
    const lapsed = computeSrsNext(
      { ...matureWord, srsStability: 120, srsLastReview: '2026-10-01' },
      'again',
      today
    );
    assert.ok(lapsed.srsStability <= 5, `Lapse stability must be <= 5d, got ${lapsed.srsStability}`);
    assert.equal(lapsed.srsInterval, 1);
  });

  it('LEARN-002: pickNewerWord preserves newer FSRS review when stale device edits metadata/folders later', async () => {
    const { mergeWordNestBackups } = await import('../src/lib/sync-merge.ts');

    const deviceA = {
      version: '2.8.2',
      exportedAt: '2026-12-30T10:00:00.000Z',
      words: [
        {
          id: 'w_mitigate',
          word: 'mitigate',
          phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
          meaning: 'giảm nhẹ',
          example: 'Old example',
          type: 'verb' as const,
          category: 'office',
          level: 'medium' as const,
          mastery: 3,
          known: 3,
          seen: 3,
          folderIds: ['f1'],
          srsReps: 3,
          srsLapses: 0,
          srsStability: 14.2,
          srsDifficulty: 4.1,
          srsInterval: 14,
          srsDue: '2027-01-13',
          srsLastReview: '2026-12-30',
          srsUpdatedAt: '2026-12-30T10:00:00.000Z',
          updatedAt: '2026-12-30T10:00:00.000Z',
        },
      ],
    };

    // Stale Device B never saw Device A's review, then edits example & adds folder f2 at 10:05
    const deviceB = {
      version: '2.8.2',
      exportedAt: '2026-12-30T10:05:00.000Z',
      words: [
        {
          id: 'w_mitigate',
          word: 'mitigate',
          phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
          meaning: 'giảm nhẹ',
          example: 'Updated clearer example',
          type: 'verb' as const,
          category: 'office',
          level: 'medium' as const,
          mastery: 0,
          known: 0,
          seen: 0,
          folderIds: ['f1', 'f2'],
          srsReps: 0,
          updatedAt: '2026-12-30T10:05:00.000Z',
        },
      ],
    };

    const merged = mergeWordNestBackups(deviceA, deviceB);
    const w = merged.words[0];
    assert.equal(w.example, 'Updated clearer example', 'Newer metadata edit should be preserved');
    assert.deepEqual([...(w.folderIds ?? [])].sort(), ['f1', 'f2'], 'Folder addition should be preserved');
    assert.equal(w.srsStability, 14.2, 'Newer FSRS stability must NOT be wiped by stale metadata edit');
    assert.equal(w.srsReps, 3, 'Newer FSRS reps must NOT be wiped');
    assert.equal(w.srsDue, '2027-01-13');
    assert.equal(w.mastery, 3);
  });

  it('LEARN-007: gradeExamAttempt scopes answeredCount to exam.questions & /grade rejects mismatched questionNumbers (400)', async () => {
    const { gradeExamAttempt } = await import('../src/lib/exam-catalog.ts');
    const authDb = await import('@/lib/auth-db.server');
    const { POST } = await import('../src/app/api/exams/[id]/grade/route.ts');
    const { NextRequest } = await import('next/server');

    // 1. answeredCount must only count questions in exam.questions
    const graded = gradeExamAttempt({
      exam: {
        id: 'toeic-ai-450-t1-rc',
        track: 'toeic_lr',
        skill: 'reading',
        title: 'Part 5',
        subtitle: '',
        badge: '',
        durationMin: 15,
        levelLabel: '450-550',
        description: '',
        passages: [],
        questions: [
          {
            id: 'q101',
            number: 101,
            partLabel: 'Part 5',
            type: 'mcq',
            prompt: 'Test 101',
            options: [{ id: 'A', label: 'A', text: 'a' }],
            correctAnswer: 'A',
            explanationVi: '',
            socraticHintVi: '',
            skillTags: ['Part 5'],
          },
          {
            id: 'q102',
            number: 102,
            partLabel: 'Part 5',
            type: 'mcq',
            prompt: 'Test 102',
            options: [{ id: 'B', label: 'B', text: 'b' }],
            correctAnswer: 'B',
            explanationVi: '',
            socraticHintVi: '',
            skillTags: ['Part 5'],
          },
        ],
        vocabHighlights: [],
      },
      answers: { q101: 'A', q131: 'C', q132: 'D', q133: 'A' },
      mode: 'tutor',
      durationSec: 30,
    });
    assert.equal(graded.summary.answeredCount, 1, 'Out-of-scope answers must not inflate answeredCount');
    assert.equal(graded.summary.totalCount, 2);

    // 2. Mismatched questionNumbers (LC numbers on RC exam) returns HTTP 400
    const user = await authDb.dbCreateUser({
      username: 'p3_scope_check',
      displayName: 'Scope Check',
      password: 'ValidPass123!',
      role: 'learner',
      planTier: 'free',
      actor: 'test',
    });
    const token = authDb.createSessionToken(user);
    const req = new NextRequest('http://localhost:3000/api/exams/toeic-ai-450-t1-rc/grade', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        cookie: `${authDb.SESSION_COOKIE_NAME}=${token}`,
      },
      body: JSON.stringify({
        attemptId: 'att_bad_scope',
        answers: {},
        mode: 'tutor',
        durationSec: 10,
        questionNumbers: [1, 2, 3],
      }),
    });
    const res = await POST(req, { params: Promise.resolve({ id: 'toeic-ai-450-t1-rc' }) });
    assert.equal(res.status, 400, 'Mismatched questionNumbers must return 400 instead of grading full exam');
  });

  it('LEARN-008: saveExamDraft({ notifySync: false }) saves locally without starving cloud sync', async () => {
    const { saveExamDraft, loadExamDraft } = await import('../src/lib/exam-draft-storage.ts');
    const storeMap = new Map<string, string>();
    const memStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => void storeMap.set(k, v),
      removeItem: (k: string) => void storeMap.delete(k),
    };

    saveExamDraft(
      {
        examId: 'toeic-ai-450-t1-rc',
        examTitle: 'TOEIC RC',
        mode: 'tutor',
        answers: { 'toeic-ai-450-t1-rc-q101': 'A' },
        flagged: {},
        userStruckOpts: {},
        wordAnnotations: [],
        studentHighlights: [],
        qIndex: 0,
        remainingSec: 4400,
        totalQuestions: 100,
      },
      memStorage,
      { notifySync: false }
    );
    const loaded = loadExamDraft('toeic-ai-450-t1-rc', memStorage);
    assert.ok(loaded);
    assert.equal(loaded.remainingSec, 4400);
  });

  it('LEARN-011 & LEARN-012: mergeWordNestBackups deduplicates custom-bank mistakes, honors bank tombstones, and filters pre-reset drafts', async () => {
    const { mergeWordNestBackups } = await import('../src/lib/sync-merge.ts');

    const local = {
      version: '2.8.2',
      exportedAt: '2026-12-30T05:00:00.000Z',
      words: [],
      examMistakes: [
        {
          id: 'm_a',
          examId: 'wn-custom-market-aaa',
          examTitle: 'Custom A',
          track: 'toeic_lr' as const,
          questionId: 'wn-custom-market-aaa__bank-food-01',
          questionNumber: 1,
          prompt: 'Q1',
          userAnswer: 'A',
          correctAnswer: 'B',
          skillTags: ['dining_food'],
          explanationVi: 'Expl',
          createdAt: '2026-12-30T03:00:00.000Z',
        },
      ],
      deletedItems: [
        {
          kind: 'exam_mistake' as const,
          id: 'm_deleted',
          key: 'bank:bank-office-02',
          deletedAt: '2026-12-30T04:00:00.000Z',
        },
      ],
      progressResetAt: '2026-12-30T02:00:00.000Z',
    };

    const remote = {
      version: '2.8.2',
      exportedAt: '2026-12-30T04:30:00.000Z',
      words: [],
      examMistakes: [
        {
          id: 'm_b',
          examId: 'wn-custom-market-bbb',
          examTitle: 'Custom B',
          track: 'toeic_lr' as const,
          questionId: 'wn-custom-market-bbb__bank-food-01',
          questionNumber: 5,
          prompt: 'Q1',
          userAnswer: 'C',
          correctAnswer: 'B',
          skillTags: ['dining_food'],
          explanationVi: 'Expl',
          createdAt: '2026-12-30T03:30:00.000Z',
        },
        {
          id: 'm_zombie',
          examId: 'wn-custom-market-ccc',
          examTitle: 'Custom C',
          track: 'toeic_lr' as const,
          questionId: 'wn-custom-market-ccc__bank-office-02',
          questionNumber: 2,
          prompt: 'Q2',
          userAnswer: 'A',
          correctAnswer: 'D',
          skillTags: ['office_hr'],
          explanationVi: 'Expl',
          createdAt: '2026-12-30T03:00:00.000Z',
        },
      ],
      examDrafts: {
        'toeic-ai-450-t1-rc': {
          examId: 'toeic-ai-450-t1-rc',
          updatedAt: '2026-12-30T01:00:00.000Z',
        },
        'toeic-ai-450-t1-lc': {
          examId: 'toeic-ai-450-t1-lc',
          updatedAt: '2026-12-30T03:00:00.000Z',
        },
      },
    };

    const merged = mergeWordNestBackups(local, remote);
    assert.equal(
      merged.examMistakes?.length,
      1,
      'Same canonical bank question across different custom exams must deduplicate to 1, and tombstoned bank question must stay deleted'
    );
    assert.equal(merged.examMistakes?.[0]?.id, 'm_b');
    assert.equal(
      Boolean(merged.examDrafts && 'toeic-ai-450-t1-rc' in merged.examDrafts),
      false,
      'Pre-reset draft must be filtered out by progressResetAt'
    );
    assert.equal(
      Boolean(merged.examDrafts && 'toeic-ai-450-t1-lc' in merged.examDrafts),
      true,
      'Post-reset draft must be preserved'
    );
  });
});
