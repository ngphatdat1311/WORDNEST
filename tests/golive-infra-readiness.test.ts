import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import {
  MAX_PROGRESS_BYTES_UPPER_BOUND,
  PROVISIONAL_MAX_PROGRESS_BYTES,
  resolveMaxProgressBytes as resolveWorkerMaxProgressBytes,
} from '../cloudflare/d1-worker/src/types.ts';
import {
  SESSION_COOKIE_NAME,
  cloudGatewaySaveProgress,
  createSessionToken,
  getD1EndpointUrl,
  isCloudGatewayMode,
  type AuthUserRecord,
  type PublicAuthUser,
} from '../src/lib/auth-db.server.ts';
import {
  ProgressPayloadTooLargeError,
  resolveMaxProgressBytes as resolveNextMaxProgressBytes,
} from '../src/lib/auth/auth-storage.server.ts';
import {
  createVietQrCheckout,
  isLegacyDirectPayosBlockedInProduction,
  redeemClubActivationCode,
  shouldUseWorkerBillingGateway,
} from '../src/lib/payos.server.ts';
import {
  R2_PRIVATE_CACHE_CONTROL,
  listR2CommercialMediaFiles,
  listR2PrivateExamAssetFiles,
  parseR2UploadTarget,
} from '../scripts/upload-media-to-r2.mjs';
import {
  collectCommercialAllowedRelativePaths,
  findThirdPartyAssetsInDir,
  scrubThirdPartyAssetsInDir,
} from '../scripts/verify-commercial-clean.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      const nextServerEntry = path.join(REPO_ROOT, 'node_modules', 'next', 'server.js');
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
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/app/api/') || url.endsWith('/src/lib/auth-session.server.ts'))
    ) {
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
      return { format: 'module', shortCircuit: true, source: transpiled.outputText };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const { GET: getOrderStatusRoute } = (await import(
  '../src/app/api/billing/orders/[orderCode]/route.ts'
)) as typeof import('../src/app/api/billing/orders/[orderCode]/route.ts');

function withEnv<T>(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<T> | T
): Promise<T> | T {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    prev[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }
  const restore = () => {
    for (const key of Object.keys(overrides)) {
      if (prev[key] === undefined) delete process.env[key];
      else process.env[key] = prev[key];
    }
  };
  try {
    const result = fn();
    if (result && typeof (result as Promise<T>).then === 'function') {
      return (result as Promise<T>).finally(restore);
    }
    restore();
    return result;
  } catch (err) {
    restore();
    throw err;
  }
}

test('P0-1: Web production cloudflare_d1 mode routes PayOS checkout, poll, and club redeem via Worker /public/billing/* instead of 503', async () => {
  const workerBase = 'https://wordnest-d1-api.golive-test.workers.dev';
  const sessionSecret = 'golive-test-session-secret-at-least-32-chars-long';
  const nowIso = new Date().toISOString();
  const sampleUser: PublicAuthUser = {
    id: 'usr_web_prod_1',
    username: 'learner_web',
    displayName: 'Learner Web',
    role: 'learner',
    disabled: false,
    mustChangePassword: false,
    totpEnabled: false,
    totpRecoveryCount: 0,
    email: 'learner@wordnest.vn',
    emailVerified: true,
    googleSub: null,
    planTier: 'free',
    planExpiresAt: null,
    clubName: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    lastLoginAt: nowIso,
  };

  const sampleUserRecord: AuthUserRecord = {
    ...sampleUser,
    passwordHash: 'pbkdf2$1000$salt$hash',
  };

  const originalFetch = globalThis.fetch;
  const calledUrls: string[] = [];

  try {
    await withEnv(
      {
        NODE_ENV: 'production',
        WORDNEST_AUTH_MODE: 'cloudflare_d1',
        WORDNEST_D1_WORKER_URL: workerBase,
        WORDNEST_D1_API_SECRET: 'worker-secret-64-chars-long-value-for-web-prod-test-1234567890',
        WORDNEST_SESSION_SECRET: sessionSecret,
        WORDNEST_CLOUD_URL: undefined,
        WORDNEST_ALLOW_LEGACY_DIRECT_PAYOS: undefined,
      },
      async () => {
        // Confirm we are strictly in Web cloudflare_d1 mode (NOT Desktop Cloud Gateway mode)
        assert.equal(isCloudGatewayMode(), false);
        assert.equal(getD1EndpointUrl(), workerBase);
        assert.equal(isLegacyDirectPayosBlockedInProduction(), true);

        const sessionToken = createSessionToken(sampleUserRecord);
        assert.equal(shouldUseWorkerBillingGateway(sessionToken), true);
        assert.equal(shouldUseWorkerBillingGateway(undefined), false);

        globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
          calledUrls.push(`${init?.method || 'GET'} ${url}`);

          if (url === `${workerBase}/public/billing/checkout` && init?.method === 'POST') {
            assert.equal(
              (init.headers as Record<string, string>)?.Authorization,
              `Bearer ${sessionToken}`
            );
            return new Response(
              JSON.stringify({
                ok: true,
                instantActivated: false,
                order: {
                  id: 'ord_web_1',
                  orderCode: '1700099999',
                  userId: sampleUser.id,
                  planTier: 'pro',
                  durationDays: 30,
                  amountVnd: 149000,
                  discountVnd: 0,
                  finalAmountVnd: 149000,
                  couponCode: null,
                  status: 'pending',
                  paymentProvider: 'payos',
                  providerTxId: null,
                  checkoutUrl: 'https://pay.payos.vn/web/demo',
                  qrCode: '00020101021238570010A000000727',
                  paidAt: null,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                },
                qrCode: '00020101021238570010A000000727',
                checkoutUrl: 'https://pay.payos.vn/web/demo',
                transferContent: 'WORDNEST 1700099999',
                bankInfo: {
                  bankName: 'MB Bank',
                  accountNumber: '0123456789',
                  accountName: 'WORDNEST',
                },
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          }

          if (url === `${workerBase}/public/billing/redeem-club` && init?.method === 'POST') {
            assert.equal(
              (init.headers as Record<string, string>)?.Authorization,
              `Bearer ${sessionToken}`
            );
            return new Response(
              JSON.stringify({
                ok: true,
                planTier: 'club',
                clubName: 'CLB Bách Khoa',
                expiresAt: '2027-06-01T00:00:00.000Z',
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          }

          if (url === `${workerBase}/public/billing/orders/1700099999`) {
            assert.equal(
              (init?.headers as Record<string, string>)?.Authorization,
              `Bearer ${sessionToken}`
            );
            return new Response(
              JSON.stringify({
                ok: true,
                paid: true,
                order: {
                  id: 'ord_web_1',
                  orderCode: '1700099999',
                  userId: sampleUser.id,
                  planTier: 'pro',
                  durationDays: 30,
                  amountVnd: 149000,
                  discountVnd: 0,
                  finalAmountVnd: 149000,
                  couponCode: null,
                  status: 'paid',
                  paymentProvider: 'payos',
                  providerTxId: 'tx_1700099999',
                  checkoutUrl: null,
                  qrCode: null,
                  paidAt: nowIso,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                },
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          }

          // Auth lookup inside GET /api/billing/orders/[orderCode]
          if (url.startsWith(`${workerBase}/api/users/lookup?id=`)) {
            return new Response(
              JSON.stringify({
                ok: true,
                user: sampleUserRecord,
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          }

          return new Response(JSON.stringify({ ok: false, error: `Unexpected URL: ${url}` }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          });
        }) as typeof fetch;

        // 1. Checkout succeeds via Worker instead of 503
        const checkoutRes = await createVietQrCheckout({
          user: sampleUser,
          skuId: 'pro_month',
          appOrigin: 'https://app.wordnest.vn',
          bearerToken: sessionToken,
        });
        assert.equal(checkoutRes.ok, true);
        assert.equal(checkoutRes.order?.orderCode, '1700099999');
        assert.ok(checkoutRes.qrDataUrl?.startsWith('data:image/png;base64,'));

        // 2. Club redeem succeeds via Worker instead of 503
        const redeemRes = await redeemClubActivationCode({
          user: sampleUser,
          code: 'CLB-BK-2026',
          bearerToken: sessionToken,
        });
        assert.equal(redeemRes.ok, true);
        assert.equal(redeemRes.planTier, 'club');
        assert.equal(redeemRes.clubName, 'CLB Bách Khoa');

        // 3. Order poll route forwards through Worker /public/billing/orders/:orderCode
        const pollReq = new NextRequest('https://app.wordnest.vn/api/billing/orders/1700099999', {
          method: 'GET',
          headers: { cookie: `${SESSION_COOKIE_NAME}=${sessionToken}` },
        });
        const pollRes = await getOrderStatusRoute(pollReq, {
          params: Promise.resolve({ orderCode: '1700099999' }),
        });
        assert.equal(pollRes.status, 200);
        const pollJson = (await pollRes.json()) as { ok?: boolean; paid?: boolean; order?: { status?: string } };
        assert.equal(pollJson.ok, true);
        assert.equal(pollJson.paid, true);
        assert.equal(pollJson.order?.status, 'paid');

        // 4. Without bearerToken in production, legacy direct-D1 path still fails closed with 503
        const blockedRes = await createVietQrCheckout({
          user: sampleUser,
          skuId: 'pro_month',
          appOrigin: 'https://app.wordnest.vn',
        });
        assert.equal(blockedRes.ok, false);
        assert.equal(blockedRes.httpStatus, 503);
        assert.equal(blockedRes.code, 'LEGACY_PAYOS_DISABLED_IN_PRODUCTION');

        assert.ok(calledUrls.includes(`POST ${workerBase}/public/billing/checkout`));
        assert.ok(calledUrls.includes(`POST ${workerBase}/public/billing/redeem-club`));
        assert.ok(calledUrls.includes(`GET ${workerBase}/public/billing/orders/1700099999`));
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('P0-2: upload-media-to-r2.mjs supports public (19 files), private (160 paid files), and all dry-run targets', () => {
  assert.equal(parseR2UploadTarget([]), 'public');
  assert.equal(parseR2UploadTarget(['--target', 'private']), 'private');
  assert.equal(parseR2UploadTarget(['--target=all']), 'all');
  assert.throws(() => parseR2UploadTarget(['--target', 'invalid']), /Invalid --target/);

  const publicFiles = listR2CommercialMediaFiles();
  assert.equal(publicFiles.length, 19);

  const privateFiles = listR2PrivateExamAssetFiles();
  assert.equal(privateFiles.length, 160);
  assert.equal(privateFiles.filter((f) => f.key.startsWith('audio/')).length, 50);
  assert.equal(privateFiles.filter((f) => f.key.startsWith('exam-audio/')).length, 11);
  assert.equal(privateFiles.filter((f) => f.key.startsWith('exam-images/')).length, 66);
  assert.equal(privateFiles.filter((f) => f.key.startsWith('exams-latex/')).length, 22);
  assert.equal(privateFiles.filter((f) => f.key.startsWith('exams-transcripts/')).length, 11);
  for (const f of privateFiles) {
    assert.equal(f.cacheControl, R2_PRIVATE_CACHE_CONTROL);
  }

  const publicDry = execFileSync(
    process.execPath,
    ['--experimental-strip-types', 'scripts/upload-media-to-r2.mjs', '--dry-run'],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  );
  assert.match(publicDry, /bucket "wordnest-media" \(19 files/);

  const privateDry = execFileSync(
    process.execPath,
    ['--experimental-strip-types', 'scripts/upload-media-to-r2.mjs', '--target', 'private', '--dry-run'],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  );
  assert.match(privateDry, /bucket "wordnest-exam-assets-private" \(160 files/);
  assert.match(privateDry, /Cache-Control: private, no-store, max-age=0/);
  assert.ok(!privateDry.includes('CORS SET'), 'Private R2 bucket must never configure public CORS');

  const allDry = execFileSync(
    process.execPath,
    ['--experimental-strip-types', 'scripts/upload-media-to-r2.mjs', '--target', 'all', '--dry-run'],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  );
  assert.match(allDry, /bucket "wordnest-media" \(19 files/);
  assert.match(allDry, /bucket "wordnest-exam-assets-private" \(160 files/);
});

test('P0-3: next.config.ts traces /api/exam-explanations for Web builds and excludes it for Electron builds', async () => {
  const webConfigMod = await withEnv(
    {
      WORDNEST_ELECTRON_BUILD: undefined,
      WORDNEST_ELECTRON_APP: undefined,
      ELECTRON_RUN_AS_NODE: undefined,
    },
    async () => {
      const m = await import(`../next.config.ts?web=${Date.now()}`);
      return m.default;
    }
  );
  assert.deepEqual(webConfigMod.outputFileTracingIncludes?.['/api/exam-explanations'], [
    './src/server-data/exam-explanations/**/*',
  ]);

  const electronConfigMod = await withEnv(
    {
      WORDNEST_ELECTRON_BUILD: '1',
    },
    async () => {
      const m = await import(`../next.config.ts?electron=${Date.now()}`);
      return m.default;
    }
  );
  assert.equal(electronConfigMod.outputFileTracingIncludes?.['/api/exam-explanations'], undefined);
});

test('P1-1: verify-commercial-clean.mjs blocks paid assets & leaked mini-lc audio while preserving free dictation/placement audio', () => {
  const allowed = collectCommercialAllowedRelativePaths();
  assert.equal(allowed.size, 22);
  // Paid exam assets MUST NOT be whitelisted for public/
  assert.equal(allowed.has('exams-latex/toeic-ai-600-t1-lc.tex'), false);
  assert.equal(allowed.has('exam-audio/toeic-ai-600-t1-lc.mp3'), false);
  assert.equal(allowed.has('exam-images/toeic-ai-850-t3-lc-q1.jpg'), false);
  assert.equal(allowed.has('exams-transcripts/toeic-ai-750-t3-lc.json'), false);
  // Covers & free sample assets ARE whitelisted
  assert.equal(allowed.has('exam-covers/toeic-ai-850-t3.jpg'), true);
  assert.equal(allowed.has('exams-latex/toeic-ai-450-t1-lc.tex'), true);
  assert.equal(allowed.has('exams-latex/toeic-ai-450-t1-rc.tex'), true);
  assert.equal(allowed.has('exam-audio/toeic-ai-450-t1-lc.mp3'), true);

  const tmpPub = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-p1-scrub-'));
  try {
    fs.mkdirSync(path.join(tmpPub, 'audio'), { recursive: true });
    fs.mkdirSync(path.join(tmpPub, 'exams-latex'), { recursive: true });
    fs.writeFileSync(path.join(tmpPub, 'audio', 'dictation-toeic-01.mp3'), 'free-dictation');
    fs.writeFileSync(path.join(tmpPub, 'audio', 'placement-l1.mp3'), 'free-placement');
    fs.writeFileSync(path.join(tmpPub, 'audio', 'mini-lc-bank-food-24.mp3'), 'leaked-paid-mini-lc');
    fs.writeFileSync(path.join(tmpPub, 'exams-latex', 'toeic-ai-600-t1-lc.tex'), 'leaked-paid-tex');
    fs.writeFileSync(path.join(tmpPub, 'exams-latex', 'toeic-ai-450-t1-lc.tex'), 'free-sample-tex');

    const beforeLeaks = findThirdPartyAssetsInDir(tmpPub).sort();
    assert.deepEqual(beforeLeaks, [
      'audio/mini-lc-bank-food-24.mp3',
      'exams-latex/toeic-ai-600-t1-lc.tex',
    ]);

    const scrubRes = scrubThirdPartyAssetsInDir(tmpPub);
    assert.equal(scrubRes.removedCount, 2);
    assert.deepEqual(findThirdPartyAssetsInDir(tmpPub), []);
    assert.equal(fs.existsSync(path.join(tmpPub, 'audio', 'dictation-toeic-01.mp3')), true);
    assert.equal(fs.existsSync(path.join(tmpPub, 'audio', 'placement-l1.mp3')), true);
    assert.equal(fs.existsSync(path.join(tmpPub, 'exams-latex', 'toeic-ai-450-t1-lc.tex')), true);
  } finally {
    fs.rmSync(tmpPub, { recursive: true, force: true });
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
    description: string;
    scripts: Record<string, string>;
  };
  assert.ok(pkg.description.includes('12 Bộ Đề Thực Chiến độc quyền 2.400 câu'));
  assert.ok(
    pkg.scripts['build:commercial'].includes(
      'verify-client-bundle-clean.mjs --chunks-dir .next/static/chunks'
    )
  );
  assert.ok(pkg.scripts['upload:r2:private']);
  assert.ok(pkg.scripts['upload:r2:all']);
  assert.ok(pkg.scripts['verify:bundle']);
  assert.ok(pkg.scripts['verify:toeic']);
});

test('P2-1: D9 MAX_PROGRESS_BYTES upper bound parity (<= 5MB) and Worker 413 maxBytes propagation', async () => {
  assert.equal(MAX_PROGRESS_BYTES_UPPER_BOUND, 5 * 1024 * 1024);

  // Worker rejects > 5MB overrides cleanly (falls back to 900KB provisional default)
  assert.equal(
    resolveWorkerMaxProgressBytes({ MAX_PROGRESS_BYTES: String(6 * 1024 * 1024) }),
    PROVISIONAL_MAX_PROGRESS_BYTES
  );
  // Worker accepts exact 5MB ceiling
  assert.equal(
    resolveWorkerMaxProgressBytes({ MAX_PROGRESS_BYTES: String(5 * 1024 * 1024) }),
    5 * 1024 * 1024
  );
  // Parity with Next.js resolver
  await withEnv({ WORDNEST_MAX_PROGRESS_BYTES: String(6 * 1024 * 1024) }, () => {
    assert.equal(resolveNextMaxProgressBytes(), PROVISIONAL_MAX_PROGRESS_BYTES);
  });

  // cloudGatewaySaveProgress prefers Worker-returned body.maxBytes on HTTP 413
  const originalFetch = globalThis.fetch;
  try {
    await withEnv(
      {
        WORDNEST_AUTH_MODE: undefined,
        WORDNEST_D1_API_SECRET: undefined,
        WORDNEST_D1_WORKER_URL: undefined,
        WORDNEST_CLOUD_URL: 'https://wordnest-d1-api.golive-cap.workers.dev',
        WORDNEST_MAX_PROGRESS_BYTES: undefined,
      },
      async () => {
        globalThis.fetch = (async () =>
          new Response(
            JSON.stringify({
              ok: false,
              code: 'PAYLOAD_TOO_LARGE',
              maxBytes: 256 * 1024,
              error: 'Payload exceeds 256KB Worker cap',
            }),
            { status: 413, headers: { 'Content-Type': 'application/json' } }
          )) as typeof fetch;

        await assert.rejects(
          () => cloudGatewaySaveProgress({ words: ['hello'] }, 'bearer_token_test'),
          (err: unknown) =>
            err instanceof ProgressPayloadTooLargeError && err.maxBytes === 256 * 1024
        );
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
