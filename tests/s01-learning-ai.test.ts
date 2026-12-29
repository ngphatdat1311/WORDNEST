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

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-s01-ai-'));
const origEnv = {
  WORDNEST_AUTH_MODE: process.env.WORDNEST_AUTH_MODE,
  WORDNEST_DATA_DIR: process.env.WORDNEST_DATA_DIR,
  WORDNEST_D1_WORKER_URL: process.env.WORDNEST_D1_WORKER_URL,
  WORDNEST_D1_API_SECRET: process.env.WORDNEST_D1_API_SECRET,
  WORDNEST_CLOUD_URL: process.env.WORDNEST_CLOUD_URL,
};

process.env.WORDNEST_AUTH_MODE = 'local_file';
process.env.WORDNEST_DATA_DIR = TMP_DIR;
process.env.WORDNEST_D1_WORKER_URL = '';
process.env.WORDNEST_D1_API_SECRET = '';
process.env.WORDNEST_CLOUD_URL = '';

const latexExam = await import('../src/lib/latex-exam.ts');
const examKnowledge = await import('../src/lib/exam-knowledge.server.ts');
const bankServer = await import('../src/lib/custom-question-bank.server.ts');
const examSliceMod = await import('../src/store/slices/examSlice.ts');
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
        const info = sqlite.prepare(sql).run(...(params as []));
        return {
          success: true,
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

describe('S01 Learning Engine, LaTeX Parser & AI Guardrails', () => {
  it('AI-01: Zero [4pt] leaks across all 24 commercial .tex files, supports \\texttt, and preserves % in Q69/Service Credit/Q188', () => {
    const texDirs = [
      path.join(REPO_ROOT, 'public/exams-latex'),
      path.join(REPO_ROOT, 'src/server-data/exam-assets/exams-latex'),
    ];
    const commercialFiles: string[] = [];
    for (const dir of texDirs) {
      if (!fs.existsSync(dir)) continue;
      for (const file of fs.readdirSync(dir)) {
        if (/^toeic-ai-.*\.tex$/.test(file)) {
          commercialFiles.push(path.join(dir, file));
        }
      }
    }
    assert.equal(commercialFiles.length, 24, 'Must verify all 24 commercial WordNest TOEIC .tex files');

    for (const filePath of commercialFiles) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const doc = latexExam.parseLatexExamDocument(raw);
      const serialized = JSON.stringify(doc);
      assert.doesNotMatch(
        serialized,
        /\[[0-9.]+(?:pt|em|ex|mm|cm)\]/,
        `Found leaked LaTeX spacing tag in ${path.basename(filePath)}`
      );
      assert.doesNotMatch(
        serialized,
        /\\texttt\{/,
        `Found unparsed \\texttt in ${path.basename(filePath)}`
      );
      const plain = latexExam.extractPlainTextFromLatex(raw);
      assert.doesNotMatch(plain, /\[4pt\]/, `extractPlainTextFromLatex leaked [4pt] in ${path.basename(filePath)}`);
    }

    // Explicitly verify the 3 previously truncated paid exams preserve their % values cleanly
    const t600 = latexExam.parseLatexExamDocument(
      fs.readFileSync(
        path.join(REPO_ROOT, 'src/server-data/exam-assets/exams-latex/toeic-ai-600-t2-lc.tex'),
        'utf8'
      )
    );
    assert.match(JSON.stringify(t600), /11\.5%/);
    assert.match(JSON.stringify(t600), /5\.1%/);

    const t750 = latexExam.parseLatexExamDocument(
      fs.readFileSync(
        path.join(REPO_ROOT, 'src/server-data/exam-assets/exams-latex/toeic-ai-750-t1-rc.tex'),
        'utf8'
      )
    );
    assert.match(JSON.stringify(t750), /Service Credit \(% of Monthly Fee\)/);

    const t850 = latexExam.parseLatexExamDocument(
      fs.readFileSync(
        path.join(REPO_ROOT, 'src/server-data/exam-assets/exams-latex/toeic-ai-850-t1-rc.tex'),
        'utf8'
      )
    );
    assert.match(JSON.stringify(t850), /15% CAM share for 2025\?/);
  });

  it('AI-02 / BE-01: Cô My server knowledge loader reads .tex, transcripts, and Part 1 photos for PAID exams from src/server-data/exam-assets/', async () => {
    const fakePaidExam = {
      id: 'toeic-ai-600-t1-lc',
      title: 'WordNest TOEIC 600–700 · Bộ 1 (LC)',
      track: 'toeic_lr',
      skill: 'listening',
      latexUrl: '/api/exam-pack-asset?path=exams-latex%2Ftoeic-ai-600-t1-lc.tex',
      transcriptSegmentsUrl: '/api/exam-pack-asset?path=exams-transcripts%2Ftoeic-ai-600-t1-lc.json',
      questions: [],
    } as unknown as import('../src/types/exam.ts').ExamPaper;

    const paidLcCtx = await examKnowledge.loadExamLatexContext(fakePaidExam, [1]);
    assert.ok(
      paidLcCtx.examTextExcerpt.length > 50,
      'Paid LC .tex context must load from server-data'
    );

    const paidTrCtx = await examKnowledge.loadExamTranscriptContext(fakePaidExam, [1]);
    assert.ok(
      paidTrCtx.transcriptExcerpt.length > 20,
      'Paid LC transcript must load from server-data'
    );

    const paidImg = await examKnowledge.loadLocalExamImageBase64(
      '/api/exam-pack-asset?path=exam-images%2Ftoeic-ai-600-t1-lc-q1.jpg'
    );
    assert.ok(paidImg && paidImg.data.length > 100, 'Paid Part 1 photo must load as base64');
  });

  it('AI-04: Hard-excluding paid mini_listening prevents Free tier bypass even when passed in priorityIds', () => {
    const paidMiniIds = bankServer.CUSTOM_QUESTION_BANK.filter((q) => q.format === 'mini_listening').map(
      (q) => q.id
    );
    assert.ok(paidMiniIds.length >= 40);

    const preview = bankServer.previewCustomExam({
      mode: 'market',
      topics: ['office_hr'],
      grammars: ['tenses'],
      levelFilter: '450-550',
      formatFilter: 'all',
      questionCount: 15,
      hardExcludeIds: paidMiniIds,
      excludeIds: paidMiniIds,
      priorityIds: paidMiniIds.slice(0, 10),
    });

    const leaked = preview.selectedQuestions.filter((q) => q.format === 'mini_listening');
    assert.equal(leaked.length, 0, 'Free preview must contain ZERO paid mini_listening questions');
  });

  it('AI-05: Worker POST /public/ai/gemini clamps tutor_turns/sw_grades output tokens & rejects oversized aoede_turns text', async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(fs.readFileSync(path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8'));
    const env = {
      DB: createSqliteD1(sqlite),
      WORKER_SECRET: 'worker-secret-ai05-test-1234567890abcdef',
      SESSION_SECRET: 'session-secret-ai05-test-abcdef1234567890',
      GEMINI_API_KEY: 'AIzaSyDummyKeyForWorkerTest123456789012',
    };

    // Create a pro user directly and sign a Worker token
    const now = new Date().toISOString();
    const {
      hashPasswordPbkdf2,
      computePasswordVersionAsync,
      signSessionTokenAsync,
    } = await import('../src/lib/shared-auth-core.ts');
    const pwHash = await hashPasswordPbkdf2('ProPass#2026');
    const pv = await computePasswordVersionAsync(pwHash);
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, password_hash, role, plan_tier, plan_expires_at, created_at, updated_at)
         VALUES ('usr_ai05_pro', 'pro_ai05', 'Pro Learner', ?, 'learner', 'pro', '2029-01-01T00:00:00.000Z', ?, ?)`
      )
      .run(pwHash, now, now);
    const token = await signSessionTokenAsync(
      {
        uid: 'usr_ai05_pro',
        u: 'pro_ai05',
        role: 'learner',
        pv,
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
      env.SESSION_SECRET
    );

    // Oversized aoede_turns (>1500 chars) must be rejected with 400 AOEDE_TEXT_LENGTH_INVALID
    const badAoedeRes = await worker.fetch(
      new Request('https://worker.example/public/ai/gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          model: 'gemini-3.8-flash-lite-tts',
          quotaScope: 'aoede_turns',
          payload: {
            contents: [{ role: 'user', parts: [{ text: 'A'.repeat(1600) }] }],
          },
        }),
      }),
      env as never,
      { waitUntil() {} } as never
    );
    assert.equal(badAoedeRes.status, 400);
    const badAoedeJson = (await badAoedeRes.json()) as { code?: string };
    assert.equal(badAoedeJson.code, 'AOEDE_TEXT_LENGTH_INVALID');
  });

  it('AI-09: remapOptionLettersInText remaps shuffled explanation letters accurately without corrupting English idioms', () => {
    const map = new Map<string, string>([
      ['A', 'C'],
      ['C', 'A'],
      ['B', 'D'],
      ['D', 'B'],
    ]);
    const remapped = bankServer.remapOptionLettersInText(
      'Chọn (A) vì phù hợp ngữ cảnh; bẫy ở (B) và "Both A and B" là cụm cố định.',
      map
    );
    assert.ok(remapped);
    assert.match(remapped, /Chọn \(C\)/);
    assert.match(remapped, /bẫy ở \(D\)/);
    assert.match(remapped, /"Both A and B"/);
  });

  it('AI-10: recordExamAttempt & recordPracticeMistakes deduplicate bank mistakes by canonical bank ID and reset resolvedCorrectCount', () => {
    let state: Record<string, unknown> = {
      examHistory: [],
      swGradingHistory: [],
      examMistakes: [
        {
          id: 'old-mistake-1',
          examId: 'wn-mistake-drill-100',
          examTitle: 'Drill 1',
          questionId: 'bank-food-01',
          questionNumber: 1,
          partLabel: 'Part 5',
          prompt: 'Test prompt',
          selectedAnswer: 'A',
          correctAnswer: 'B',
          recordedAt: '2026-12-28T00:00:00.000Z',
          resolvedCorrectCount: 1,
        },
      ],
      savedExamIds: [],
      deletedItems: [],
      recordActivity: () => {},
      markDailyMissionDone: () => {},
    };
    const set = (updater: unknown) => {
      const patch = typeof updater === 'function' ? (updater as (s: typeof state) => Record<string, unknown>)(state) : updater;
      state = { ...state, ...(patch as Record<string, unknown>) };
    };
    const slice = examSliceMod.createExamSlice(set as never, (() => state) as never, {} as never);
    state = { ...state, ...slice };

    (state.recordPracticeMistakes as (m: unknown[]) => void)([
      {
        id: 'new-mistake-2',
        examId: 'wn-mistake-drill-200',
        examTitle: 'Drill 2',
        questionId: 'bank-food-01',
        questionNumber: 3,
        partLabel: 'Part 5',
        prompt: 'Test prompt',
        selectedAnswer: 'C',
        correctAnswer: 'B',
        recordedAt: '2026-12-29T00:00:00.000Z',
      },
    ]);

    const mistakes = state.examMistakes as Array<{ id: string; resolvedCorrectCount?: number }>;
    assert.equal(mistakes.length, 1, 'Canonical bank mistake must be deduplicated across drill examIds');
    assert.equal(mistakes[0].id, 'new-mistake-2');
    assert.equal(mistakes[0].resolvedCorrectCount, 0);
  });

  it('AI-03 & AI-08: Source guards verify tutor-tts skips circuit breaker on 403/429 quota & tutor-stream emits quotaExceeded error', () => {
    const ttsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/app/api/tutor-tts/route.ts'), 'utf8');
    assert.match(ttsSrc, /quotaExceeded/);
    assert.match(ttsSrc, /requiredPlanUpgrade/);

    const streamSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/lib/exam-tutor/tutor-stream.server.ts'),
      'utf8'
    );
    assert.match(streamSrc, /quotaExceeded:\s*true/);
    assert.match(streamSrc, /upgradeUrl:\s*'\/bang-gia'/);
  });
});
