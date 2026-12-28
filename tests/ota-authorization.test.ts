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
const { GET: catalogGet } = await import('../src/app/api/exam-catalog/route.ts');
const { GET: updatesGet, POST: updatesPost } = await import('../src/app/api/exam-updates/route.ts');
const { buildPublicOtaMetadataPack } = await import('../scripts/publish-exam-pack.mjs');

test('MR-03: publish-exam-pack metadata bundle and GET /api/exam-catalog emit ZERO answerKeys and ZERO correctAnswer', async () => {
  const pack = buildPublicOtaMetadataPack(process.cwd());
  assert.equal('answerKeys' in pack.otaCatalog, false, 'ota-catalog.json must NEVER include answerKeys');
  assert.equal(
    pack.assets.some((a: string) => a.includes('toeic-ai-600-t1-lc.tex') || a.includes('mini-lc-')),
    false,
    'Public OTA pack must NEVER include paid exam assets'
  );

  const catRes = await catalogGet(new NextRequest('http://localhost:3000/api/exam-catalog'));
  assert.equal(catRes.status, 200);
  assert.match(catRes.headers.get('cache-control') || '', /private, no-store/i);
  const body = await catRes.json();
  const serialized = JSON.stringify(body);
  assert.equal(serialized.includes('answerKeys'), false);
  assert.equal(/"correctAnswer"\s*:\s*"[A-D]"/.test(serialized), false);
});

test('MR-28: Web non-admin POST /api/exam-updates -> 403; Desktop free -> 403; Desktop paid -> canOtaSync true', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-ota-auth-'));
  const prevDataDir = process.env.WORDNEST_DATA_DIR;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  const prevElectron = process.env.WORDNEST_ELECTRON_APP;
  const prevCloud = process.env.WORDNEST_CLOUD_URL;
  const prevD1 = process.env.WORDNEST_D1_WORKER_URL;
  process.env.WORDNEST_DATA_DIR = tmpDir;
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  delete process.env.WORDNEST_CLOUD_URL;
  delete process.env.WORDNEST_D1_WORKER_URL;

  try {
    await ensureLocalSessionSecretLoaded();
    const freeUser = await dbCreateUser({
      username: 'ota_free',
      displayName: 'OTA Free',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
    });
    const paidUser = await dbCreateUser({
      username: 'ota_paid',
      displayName: 'OTA Paid',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
      planTier: 'pro',
      planExpiresAt: new Date(Date.now() + 86400_000 * 30).toISOString(),
    });
    const adminUser = await dbCreateUser({
      username: 'ota_admin',
      displayName: 'OTA Admin',
      password: 'Password123!',
      role: 'admin',
      actor: 'test',
    });
    await dbRegisterDevice({ userId: freeUser.id, deviceId: 'dev_f', userAgent: 'WordNest-Test/1.0' });
    await dbRegisterDevice({ userId: paidUser.id, deviceId: 'dev_p', userAgent: 'WordNest-Test/1.0' });
    await dbRegisterDevice({ userId: adminUser.id, deviceId: 'dev_a', userAgent: 'WordNest-Test/1.0' });
    const freeCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(freeUser, undefined, 'dev_f')}`;
    const paidCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(paidUser, undefined, 'dev_p')}`;
    const adminCookie = `${SESSION_COOKIE_NAME}=${createSessionToken(adminUser, undefined, 'dev_a')}`;

    delete process.env.WORDNEST_ELECTRON_APP;
    const webGetRes = await updatesGet(
      new NextRequest('http://localhost:3000/api/exam-updates', { headers: { cookie: paidCookie } })
    );
    const webGetBody = await webGetRes.json();
    assert.equal(webGetBody.canOtaSync, false);

    const webAdminGetRes = await updatesGet(
      new NextRequest('http://localhost:3000/api/exam-updates', { headers: { cookie: adminCookie } })
    );
    const webAdminGetBody = await webAdminGetRes.json();
    assert.equal(webAdminGetBody.canOtaSync, true);

    const webLearnerPost = await updatesPost(
      new NextRequest('http://localhost:3000/api/exam-updates', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', cookie: paidCookie },
      })
    );
    assert.equal(webLearnerPost.status, 403);

    process.env.WORDNEST_ELECTRON_APP = '1';
    const deskFreeGet = await updatesGet(
      new NextRequest('http://localhost:3000/api/exam-updates', { headers: { cookie: freeCookie } })
    );
    assert.equal((await deskFreeGet.json()).canOtaSync, false);

    const deskFreePost = await updatesPost(
      new NextRequest('http://localhost:3000/api/exam-updates', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', cookie: freeCookie },
      })
    );
    assert.equal(deskFreePost.status, 403);

    const deskPaidGet = await updatesGet(
      new NextRequest('http://localhost:3000/api/exam-updates', { headers: { cookie: paidCookie } })
    );
    assert.equal((await deskPaidGet.json()).canOtaSync, true);
  } finally {
    if (prevDataDir === undefined) delete process.env.WORDNEST_DATA_DIR;
    else process.env.WORDNEST_DATA_DIR = prevDataDir;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    if (prevElectron === undefined) delete process.env.WORDNEST_ELECTRON_APP;
    else process.env.WORDNEST_ELECTRON_APP = prevElectron;
    if (prevCloud !== undefined) process.env.WORDNEST_CLOUD_URL = prevCloud;
    if (prevD1 !== undefined) process.env.WORDNEST_D1_WORKER_URL = prevD1;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('publish:exams npm script includes required --confirm-public-metadata-only confirmation flag', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
    scripts?: Record<string, string>;
  };
  const script = pkg.scripts?.['publish:exams'] || '';
  assert.match(script, /scripts\/publish-exam-pack\.mjs/);
  assert.match(script, /--upload/);
  assert.match(script, /--confirm-public-metadata-only/);
});
