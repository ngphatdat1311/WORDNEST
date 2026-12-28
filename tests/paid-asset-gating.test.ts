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
const { isPaidGatedMediaPath, resolveMediaUrl } = await import('../src/lib/media-url.ts');
const { proxy } = await import('../src/proxy.ts');
const { GET: assetGet, HEAD: assetHead } = await import('../src/app/api/exam-pack-asset/route.ts');

test('Paid asset relocation: 0 paid TOEIC assets or mini-lc clips remain in public/, all 160 exist in src/server-data/exam-assets/', () => {
  const root = process.cwd();
  const freeTex = new Set(['toeic-ai-450-t1-lc.tex', 'toeic-ai-450-t1-rc.tex']);
  const pubTex = fs.readdirSync(path.join(root, 'public', 'exams-latex')).filter((f) => f.startsWith('toeic-ai-'));
  assert.deepEqual(pubTex.sort(), Array.from(freeTex).sort());

  const pubMp3 = fs.readdirSync(path.join(root, 'public', 'exam-audio')).filter((f) => f.startsWith('toeic-ai-'));
  assert.deepEqual(pubMp3, ['toeic-ai-450-t1-lc.mp3']);

  const pubMiniLc = fs.readdirSync(path.join(root, 'public', 'audio')).filter((f) => f.startsWith('mini-lc-'));
  assert.equal(pubMiniLc.length, 0);

  const srvTex = fs.readdirSync(path.join(root, 'src', 'server-data', 'exam-assets', 'exams-latex'));
  const srvMp3 = fs.readdirSync(path.join(root, 'src', 'server-data', 'exam-assets', 'exam-audio'));
  const srvTr = fs.readdirSync(path.join(root, 'src', 'server-data', 'exam-assets', 'exams-transcripts'));
  const srvImg = fs.readdirSync(path.join(root, 'src', 'server-data', 'exam-assets', 'exam-images'));
  const srvMini = fs.readdirSync(path.join(root, 'src', 'server-data', 'exam-assets', 'audio'));
  assert.equal(srvTex.length, 22);
  assert.equal(srvMp3.length, 11);
  assert.equal(srvTr.length, 11);
  assert.equal(srvImg.length, 66);
  assert.equal(srvMini.length, 50);
});

test('src/proxy.ts returns 404 no-store for paid static paths & mini-lc, and allows free samples + covers', () => {
  const blockedPaths = [
    '/exams-latex/toeic-ai-600-t1-lc.tex',
    '/exam-audio/toeic-ai-600-t1-lc.mp3',
    '/exams-transcripts/toeic-ai-600-t1-lc.json',
    '/exam-images/toeic-ai-600-t1-lc-q1.jpg',
    '/audio/mini-lc-01.mp3',
    '/exam-explanations/toeic-ai-600-t1-lc.json',
  ];
  for (const p of blockedPaths) {
    const res = proxy(new NextRequest(`http://localhost:3000${p}`));
    assert.equal(res.status, 404, `Expected 404 for ${p}`);
    assert.match(res.headers.get('cache-control') || '', /no-store/i);
  }

  const allowedPaths = [
    '/exams-latex/toeic-ai-450-t1-lc.tex',
    '/exams-latex/toeic-ai-450-t1-rc.tex',
    '/exam-audio/toeic-ai-450-t1-lc.mp3',
    '/exams-transcripts/toeic-ai-450-t1-lc.json',
    '/exam-images/toeic-ai-450-t1-lc-q1.jpg',
    '/exam-covers/toeic-ai-600-t1.jpg',
    '/audio/dictation-toeic-01.mp3',
  ];
  for (const p of allowedPaths) {
    const res = proxy(new NextRequest(`http://localhost:3000${p}`));
    assert.notEqual(res.status, 404, `Expected pass-through for ${p}`);
  }
});

test('src/lib/media-url.ts routes paid assets to /api/exam-pack-asset and NEVER to unsigned public R2', () => {
  const paidAudio = resolveMediaUrl('/exam-audio/toeic-ai-600-t1-lc.mp3', 'https://media.wordnest.vn');
  assert.equal(paidAudio, '/api/exam-pack-asset?path=exam-audio%2Ftoeic-ai-600-t1-lc.mp3');
  assert.equal(isPaidGatedMediaPath('/audio/mini-lc-01.mp3'), true);
  assert.equal(
    resolveMediaUrl('/audio/mini-lc-01.mp3', 'https://media.wordnest.vn'),
    '/api/exam-pack-asset?path=audio%2Fmini-lc-01.mp3'
  );

  assert.equal(
    resolveMediaUrl('/exam-covers/toeic-ai-600-t1.jpg', 'https://media.wordnest.vn'),
    'https://media.wordnest.vn/exam-covers/toeic-ai-600-t1.jpg'
  );
  assert.equal(isPaidGatedMediaPath('/exam-audio/toeic-ai-450-t1-lc.mp3'), false);
});

test('GET/HEAD /api/exam-pack-asset enforces auth, free vs paid tier, Range 206, 416, and private no-store headers', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-paid-asset-'));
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
      username: 'free_asset_user',
      displayName: 'Free',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
    });
    const paidUser = await dbCreateUser({
      username: 'paid_asset_user',
      displayName: 'Paid',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
      planTier: 'pro',
      planExpiresAt: new Date(Date.now() + 86400_000 * 30).toISOString(),
    });
    await dbRegisterDevice({ userId: freeUser.id, deviceId: 'dev_f', userAgent: 'WordNest-Test/1.0' });
    await dbRegisterDevice({ userId: paidUser.id, deviceId: 'dev_p', userAgent: 'WordNest-Test/1.0' });
    const freeCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(freeUser, undefined, 'dev_f')}`;
    const paidCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(paidUser, undefined, 'dev_p')}`;

    const unauth = await assetGet(
      new NextRequest('http://localhost:3000/api/exam-pack-asset?path=exams-latex/toeic-ai-600-t1-lc.tex')
    );
    assert.equal(unauth.status, 401);

    for (const p of [
      'exams-latex/toeic-ai-600-t1-lc.tex',
      'exam-audio/toeic-ai-600-t1-lc.mp3',
      'audio/mini-lc-01.mp3',
    ]) {
      const r = await assetGet(
        new NextRequest(`http://localhost:3000/api/exam-pack-asset?path=${encodeURIComponent(p)}`, {
          headers: { cookie: freeCookie },
        })
      );
      assert.equal(r.status, 403, `Free user must get 403 for ${p}`);
      assert.match(r.headers.get('cache-control') || '', /private, no-store/i);
    }

    const freeOk = await assetGet(
      new NextRequest('http://localhost:3000/api/exam-pack-asset?path=exams-latex/toeic-ai-450-t1-lc.tex', {
        headers: { cookie: freeCookie },
      })
    );
    assert.equal(freeOk.status, 200);

    const paidTex = await assetGet(
      new NextRequest('http://localhost:3000/api/exam-pack-asset?path=exams-latex/toeic-ai-600-t1-lc.tex', {
        headers: { cookie: paidCookie },
      })
    );
    assert.equal(paidTex.status, 200);
    assert.match(paidTex.headers.get('cache-control') || '', /private, no-store/i);
    assert.match(paidTex.headers.get('vary') || '', /Cookie/i);

    const headRes = await assetHead(
      new NextRequest('http://localhost:3000/api/exam-pack-asset?path=exam-audio/toeic-ai-600-t1-lc.mp3', {
        method: 'HEAD',
        headers: { cookie: paidCookie },
      })
    );
    assert.equal(headRes.status, 200);
    assert.match(headRes.headers.get('cache-control') || '', /private, no-store/i);

    const rangeRes = await assetGet(
      new NextRequest('http://localhost:3000/api/exam-pack-asset?path=exam-audio/toeic-ai-600-t1-lc.mp3', {
        headers: { cookie: paidCookie, range: 'bytes=0-1023' },
      })
    );
    assert.equal(rangeRes.status, 206);
    assert.equal(rangeRes.headers.get('content-length'), '1024');
    assert.match(rangeRes.headers.get('cache-control') || '', /private, no-store/i);

    const badRange = await assetGet(
      new NextRequest('http://localhost:3000/api/exam-pack-asset?path=exam-audio/toeic-ai-600-t1-lc.mp3', {
        headers: { cookie: paidCookie, range: 'bytes=999999999-9999999999' },
      })
    );
    assert.equal(badRange.status, 416);
  } finally {
    if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
    else process.env.WORDNEST_DATA_DIR = prevDataDir;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    if (prevCloud !== undefined) process.env.WORDNEST_CLOUD_URL = prevCloud;
    if (prevD1 !== undefined) process.env.WORDNEST_D1_WORKER_URL = prevD1;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
