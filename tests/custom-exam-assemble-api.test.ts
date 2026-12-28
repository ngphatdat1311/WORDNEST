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
const { POST: assemblePost } = await import('../src/app/api/custom-exam/assemble/route.ts');

async function withLocalUsers<T>(fn: (tokens: { freeCookie: string; paidCookie: string }) => Promise<T>): Promise<T> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-assemble-api-'));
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
      username: 'free_assembler',
      displayName: 'Free Assembler',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
    });
    const paidUser = await dbCreateUser({
      username: 'paid_assembler',
      displayName: 'Paid Assembler',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
      planTier: 'pro',
      planExpiresAt: new Date(Date.now() + 86400_000 * 30).toISOString(),
    });
    await dbRegisterDevice({ userId: freeUser.id, deviceId: 'dev_free', userAgent: 'WordNest-Test/1.0' });
    await dbRegisterDevice({ userId: paidUser.id, deviceId: 'dev_paid', userAgent: 'WordNest-Test/1.0' });
    const freeTok = createSessionToken(freeUser, undefined, 'dev_free');
    const paidTok = createSessionToken(paidUser, undefined, 'dev_paid');
    return await fn({
      freeCookie: `${SESSION_COOKIE_NAME}=${freeTok}`,
      paidCookie: `${SESSION_COOKIE_NAME}=${paidTok}`,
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

test('POST /api/custom-exam/assemble rejects unauthenticated requests with 401', async () => {
  await withLocalUsers(async () => {
    const req = new NextRequest('http://localhost:3000/api/custom-exam/assemble', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify({ action: 'assemble', examMode: 'mock', config: { questionCount: 15 } }),
    });
    const res = await assemblePost(req);
    assert.equal(res.status, 401);
  });
});

test('POST /api/custom-exam/assemble enforces free tier 15-question cap, strips answers in mock mode, and preserves Part 6 atomic passages', async () => {
  await withLocalUsers(async ({ freeCookie, paidCookie }) => {
    const freeReq = new NextRequest('http://localhost:3000/api/custom-exam/assemble', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        origin: 'http://localhost:3000',
        cookie: freeCookie,
      },
      body: JSON.stringify({
        action: 'assemble',
        examMode: 'mock',
        config: { mode: 'random', formatFilter: 'all', questionCount: 30, seed: 42 },
      }),
    });
    const freeRes = await assemblePost(freeReq);
    assert.equal(freeRes.status, 200);
    assert.match(freeRes.headers.get('cache-control') || '', /private, no-store/i);
    const freeData = await freeRes.json();
    assert.equal(freeData.ok, true);
    assert.equal(freeData.paper.questions.length, 15);
    for (const q of freeData.paper.questions) {
      assert.equal(q.correctAnswer, '', 'Mock mode MUST strip correctAnswer');
      assert.equal(q.hasAnswerKey, false);
      assert.equal(q.explanationVi, '', 'Mock mode MUST strip explanationVi');
    }

    const paidReq = new NextRequest('http://localhost:3000/api/custom-exam/assemble', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        origin: 'http://localhost:3000',
        cookie: paidCookie,
      },
      body: JSON.stringify({
        action: 'assemble',
        examMode: 'mock',
        config: { mode: 'random', formatFilter: 'part6_cloze', questionCount: 20, seed: 99 },
      }),
    });
    const paidRes = await assemblePost(paidReq);
    assert.equal(paidRes.status, 200);
    const paidData = await paidRes.json();
    assert.equal(paidData.paper.questions.length, 20);
    const byPassage = new Map<string, number>();
    for (const q of paidData.paper.questions) {
      assert.ok(q.passageId, 'Part 6 question must belong to a passage');
      byPassage.set(q.passageId, (byPassage.get(q.passageId) || 0) + 1);
    }
    for (const count of byPassage.values()) {
      assert.equal(count, 4, 'Every Part 6 passage must remain atomic (4 questions)');
    }
  });
});
