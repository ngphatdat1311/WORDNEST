import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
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
      const base = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = base + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file://')) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      if (!fs.existsSync(base)) {
        for (const ext of ['.ts', '.tsx']) {
          if (fs.existsSync(base + ext)) return nextResolve(pathToFileURL(base + ext).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && url.endsWith('.json')) {
      return { format: 'module', source: `export default ${fs.readFileSync(fileURLToPath(url), 'utf8')};`, shortCircuit: true };
    }
    if (url.startsWith('file://') && url.endsWith('.ts') && (url.includes('/src/app/api/') || url.endsWith('/src/proxy.ts') || url.includes('/src/lib/'))) {
      const filePath = fileURLToPath(url);
      const transpiled = ts.transpileModule(fs.readFileSync(filePath, 'utf8'), {
        fileName: filePath,
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: false },
      });
      return { format: 'module', source: transpiled.outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const {
  createSessionToken,
  dbCreateUser,
  dbRegisterDevice,
  ensureLocalSessionSecretLoaded,
  SESSION_COOKIE_NAME,
} = await import('../src/lib/auth-db.server.ts');
const { AI_EXAM_ANSWER_KEYS } = await import('../src/lib/ai-exam-answer-keys.server.ts');
const { POST: gradePost } = await import('../src/app/api/exams/[id]/grade/route.ts');
const { GET: keysGet } = await import('../src/app/api/exams/[id]/keys/route.ts');
const { POST: assemblePost } = await import('../src/app/api/custom-exam/assemble/route.ts');

async function withUsers<T>(fn: (tokens: { freeCookie: string; paidCookie: string }) => Promise<T>): Promise<T> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-server-grade-'));
  const prevDataDir = process.env.WORDNEST_DATA_DIR;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  const prevCloud = process.env.WORDNEST_CLOUD_URL;
  const prevD1 = process.env.WORDNEST_D1_WORKER_URL;
  process.env.WORDNEST_DATA_DIR = tmpDir;
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  delete process.env.WORDNEST_CLOUD_URL;
  delete process.env.WORDNEST_D1_WORKER_URL;

  try {
    await ensureLocalSessionSecretLoaded();
    const freeUser = await dbCreateUser({
      username: 'free_grader',
      displayName: 'Free Grader',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
    });
    const paidUser = await dbCreateUser({
      username: 'paid_grader',
      displayName: 'Paid Grader',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
      planTier: 'self_study',
      planExpiresAt: new Date(Date.now() + 86400_000 * 30).toISOString(),
    });
    await dbRegisterDevice({ userId: freeUser.id, deviceId: 'dev_f', userAgent: 'WordNest-Test/1.0' });
    await dbRegisterDevice({ userId: paidUser.id, deviceId: 'dev_p', userAgent: 'WordNest-Test/1.0' });
    return await fn({
      freeCookie: `${SESSION_COOKIE_NAME}=${createSessionToken(freeUser, undefined, 'dev_f')}`,
      paidCookie: `${SESSION_COOKIE_NAME}=${createSessionToken(paidUser, undefined, 'dev_p')}`,
    });
  } finally {
    if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
    else process.env.WORDNEST_DATA_DIR = prevDataDir;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    if (prevCloud !== undefined) process.env.WORDNEST_CLOUD_URL = prevCloud;
    if (prevD1 !== undefined) process.env.WORDNEST_D1_WORKER_URL = prevD1;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('POST /api/exams/[id]/grade & GET /keys enforce auth, free-tier gating, C-3 ielts-ai-b1 block, and idempotent attemptId', async () => {
  await withUsers(async ({ freeCookie, paidCookie }) => {
    const unauthRes = await gradePost(
      new NextRequest('http://localhost:3000/api/exams/toeic-ai-600-t1-lc/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ answers: {}, mode: 'mock', durationSec: 60 }),
      }),
      { params: Promise.resolve({ id: 'toeic-ai-600-t1-lc' }) }
    );
    assert.equal(unauthRes.status, 401);

    const freePaidRes = await gradePost(
      new NextRequest('http://localhost:3000/api/exams/toeic-ai-600-t1-lc/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin: 'http://localhost:3000', cookie: freeCookie },
        body: JSON.stringify({ answers: {}, mode: 'mock', durationSec: 60 }),
      }),
      { params: Promise.resolve({ id: 'toeic-ai-600-t1-lc' }) }
    );
    assert.equal(freePaidRes.status, 403);
    assert.match(freePaidRes.headers.get('cache-control') || '', /private, no-store/i);
    const freePaidBody = await freePaidRes.json();
    assert.equal(freePaidBody.code, 'PLAN_EXPIRED_RENEW_REQUIRED');

    const freeIeltsKeys = await keysGet(
      new NextRequest('http://localhost:3000/api/exams/ielts-ai-b1/keys', {
        method: 'GET',
        headers: { cookie: freeCookie },
      }),
      { params: Promise.resolve({ id: 'ielts-ai-b1' }) }
    );
    assert.equal(freeIeltsKeys.status, 403);

    const keyMap = AI_EXAM_ANSWER_KEYS['toeic-ai-600-t1-lc'];
    const answers: Record<string, string> = {};
    for (let i = 1; i <= 100; i++) {
      answers[`toeic-ai-600-t1-lc_q${i}`] = i <= 50 ? keyMap[i] : 'Z';
    }
    const gradeRes = await gradePost(
      new NextRequest('http://localhost:3000/api/exams/toeic-ai-600-t1-lc/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin: 'http://localhost:3000', cookie: paidCookie },
        body: JSON.stringify({
          attemptId: 'att_idempotent_12345',
          answers,
          mode: 'mock',
          durationSec: 1800,
        }),
      }),
      { params: Promise.resolve({ id: 'toeic-ai-600-t1-lc' }) }
    );
    assert.equal(gradeRes.status, 200);
    assert.match(gradeRes.headers.get('cache-control') || '', /private, no-store/i);
    const body = await gradeRes.json();
    assert.equal(body.ok, true);
    assert.equal(body.attemptId, 'att_idempotent_12345');
    assert.equal(body.summary.id, 'att_idempotent_12345');
    assert.equal(body.summary.correctCount, 50);
    assert.equal(body.summary.totalCount, 100);
    assert.equal(body.mistakes.length, 50);

    const asmRes = await assemblePost(
      new NextRequest('http://localhost:3000/api/custom-exam/assemble', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin: 'http://localhost:3000', cookie: freeCookie },
        body: JSON.stringify({
          action: 'assemble',
          examMode: 'mock',
          config: { mode: 'random', formatFilter: 'part5', questionCount: 10, seed: 77 },
        }),
      })
    );
    const asmData = await asmRes.json();
    const customExamId = asmData.paper.id;
    const customAnswers: Record<string, string> = {};
    for (const q of asmData.paper.questions) {
      customAnswers[q.id] = 'A';
    }
    const customGradeRes = await gradePost(
      new NextRequest(`http://localhost:3000/api/exams/${customExamId}/grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin: 'http://localhost:3000', cookie: freeCookie },
        body: JSON.stringify({
          attemptId: 'att_custom_1',
          examTitle: asmData.paper.title,
          answers: customAnswers,
          mode: 'mock',
          durationSec: 120,
          customQuestionOptions: asmData.paper.questions.map((q: { id: string; number: number; options: Array<{ id: string; text: string }> }) => ({
            id: q.id,
            number: q.number,
            options: q.options.map((o) => ({ id: o.id, text: o.text })),
          })),
        }),
      }),
      { params: Promise.resolve({ id: customExamId }) }
    );
    assert.equal(customGradeRes.status, 200);
    const customBody = await customGradeRes.json();
    assert.equal(customBody.ok, true);
    assert.equal(customBody.summary.totalCount, 10);
  });
});
