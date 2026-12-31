import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      return nextResolve(
        pathToFileURL(path.join(REPO_ROOT, 'node_modules/next/server.js')).href,
        context
      );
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
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      if (!fs.existsSync(base)) {
        for (const ext of ['.ts', '.tsx']) {
          if (fs.existsSync(base + ext)) {
            return nextResolve(pathToFileURL(base + ext).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && url.endsWith('.json')) {
      return {
        format: 'module',
        source: `export default ${fs.readFileSync(fileURLToPath(url), 'utf8')};`,
        shortCircuit: true,
      };
    }
    if (
      url.startsWith('file://') &&
      url.endsWith('.ts') &&
      (url.includes('/src/app/api/') || url.endsWith('/src/proxy.ts') || url.includes('/src/lib/'))
    ) {
      const filePath = fileURLToPath(url);
      const transpiled = ts.transpileModule(fs.readFileSync(filePath, 'utf8'), {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          verbatimModuleSyntax: false,
        },
      });
      return { format: 'module', source: transpiled.outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const { NextRequest } = (await import('next/server')) as typeof import('next/server');
const {
  applyMaintenanceEnvOverride,
  buildMaintenanceHtmlResponse,
  buildMaintenanceJsonResponse,
  computeRetryAfterSeconds,
  DEFAULT_MAINTENANCE_CONFIG,
  DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE,
  DEFAULT_MAINTENANCE_MESSAGE_UPDATING,
  DEFAULT_MAINTENANCE_TITLE_MAINTENANCE,
  DEFAULT_MAINTENANCE_TITLE_UPDATING,
  isMaintenanceActiveNow,
  isMaintenanceAllowlistedPath,
  isMaintenanceScheduledUpcoming,
  isWorkerPublicMaintenanceAllowlisted,
  normalizeMaintenanceConfig,
  parseMaintenanceEnvOverride,
  resolveMaintenanceTitle,
  toPublicMaintenanceStatus,
} = await import('../src/lib/maintenance-mode.ts');
const { SESSION_COOKIE_NAME, signSessionTokenAsync } = await import(
  '../src/lib/shared-auth-core.ts'
);
const { proxy, resetProxyMaintenanceCache } = await import('../src/proxy.ts');

test('Allowlist: keeps payment webhooks, health, system-status, admin, auth, /bao-tri, /admin and static assets 100% open', () => {
  const mustAllow = [
    '/api/billing/payos/webhook',
    '/webhooks/payos',
    '/api/admin',
    '/api/admin/system-config',
    '/api/admin/users',
    '/api/auth/login',
    '/api/auth/me',
    '/api/auth/verify-2fa',
    '/api/health',
    '/health',
    '/api/system-status',
    '/public/system-status',
    '/public/auth/login',
    '/bao-tri',
    '/bao-tri/',
    '/admin',
    '/admin/',
    '/_next/static/chunk.js',
    '/favicon.ico',
    '/icon.svg',
    '/icons/icon-192.png',
    '/manifest.json',
    '/sw.js',
    '/robots.txt',
  ];

  for (const p of mustAllow) {
    assert.equal(
      isMaintenanceAllowlistedPath(p),
      true,
      `Expected ${p} to be allowlisted during maintenance`
    );
  }

  const mustBlock = [
    '/',
    '/bang-gia',
    '/giao-vien',
    '/api/progress',
    '/api/exam-tutor',
    '/api/billing/payos/checkout',
    '/api/chat/conversations',
    '/public/progress',
    '/public/ai/gemini',
    '/public/billing/checkout',
  ];

  for (const p of mustBlock) {
    assert.equal(
      isMaintenanceAllowlistedPath(p),
      false,
      `Expected ${p} NOT to be allowlisted during maintenance`
    );
  }

  // Worker public allowlist check
  assert.equal(isWorkerPublicMaintenanceAllowlisted('/public/system-status'), true);
  assert.equal(isWorkerPublicMaintenanceAllowlisted('/public/auth/login'), true);
  assert.equal(isWorkerPublicMaintenanceAllowlisted('/public/billing/return'), true);
  assert.equal(isWorkerPublicMaintenanceAllowlisted('/public/billing/return/cancel'), true);
  assert.equal(isWorkerPublicMaintenanceAllowlisted('/public/progress'), false);
  assert.equal(isWorkerPublicMaintenanceAllowlisted('/public/ai/gemini'), false);
});

test('Env kill-switch: supports updating, maintenance, boolean flags, message & ETA overrides', () => {
  assert.equal(parseMaintenanceEnvOverride({ WORDNEST_MAINTENANCE_MODE: '' }), null);
  assert.equal(parseMaintenanceEnvOverride({ WORDNEST_MAINTENANCE_MODE: '0' }), null);
  assert.equal(parseMaintenanceEnvOverride({ WORDNEST_MAINTENANCE_MODE: 'false' }), null);
  assert.equal(parseMaintenanceEnvOverride({ WORDNEST_MAINTENANCE_MODE: 'off' }), null);

  const eta = '2027-01-15T10:30:00.000Z';
  const updating = applyMaintenanceEnvOverride(DEFAULT_MAINTENANCE_CONFIG, {
    WORDNEST_MAINTENANCE_MODE: 'updating',
    WORDNEST_MAINTENANCE_MESSAGE: 'Đang nâng cấp bộ đề mới.',
    WORDNEST_MAINTENANCE_ETA: eta,
  });
  assert.equal(updating.enabled, true);
  assert.equal(updating.mode, 'updating');
  assert.equal(updating.message, 'Đang nâng cấp bộ đề mới.');
  assert.equal(updating.estimatedEndAt, eta);
  assert.equal(updating.startsAt, null);
  assert.equal(resolveMaintenanceTitle(updating), DEFAULT_MAINTENANCE_TITLE_UPDATING);

  const maint = applyMaintenanceEnvOverride(DEFAULT_MAINTENANCE_CONFIG, {
    WORDNEST_MAINTENANCE_MODE: '1',
  });
  assert.equal(maint.enabled, true);
  assert.equal(maint.mode, 'maintenance');
  assert.equal(maint.message, DEFAULT_MAINTENANCE_MESSAGE_MAINTENANCE);
  assert.equal(resolveMaintenanceTitle(maint), DEFAULT_MAINTENANCE_TITLE_MAINTENANCE);
});

test('Updating vs Maintenance distinction & HTTP 503 response headers', async () => {
  const nowMs = Date.parse('2027-01-01T10:00:00.000Z');
  const updatingCfg = normalizeMaintenanceConfig({
    enabled: true,
    mode: 'updating',
    title: '',
    message: DEFAULT_MAINTENANCE_MESSAGE_UPDATING,
    estimatedEndAt: '2027-01-01T10:15:00.000Z',
  });
  assert.equal(computeRetryAfterSeconds(updatingCfg, nowMs), 900);

  const res = buildMaintenanceJsonResponse(updatingCfg, nowMs);
  assert.equal(res.status, 503);
  assert.equal(res.headers.get('Retry-After'), '900');
  assert.equal(res.headers.get('Cache-Control'), 'private, no-store, max-age=0');
  assert.equal(res.headers.get('X-WordNest-Maintenance'), 'updating');

  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, false);
  assert.equal(body.code, 'SYSTEM_MAINTENANCE');
  assert.equal(body.mode, 'updating');
  assert.equal(body.title, DEFAULT_MAINTENANCE_TITLE_UPDATING);
  assert.equal(body.retryAfterSec, 900);

  // HTML response builder returns direct 503 + safe escaped HTML
  const xssCfg = normalizeMaintenanceConfig({
    enabled: true,
    mode: 'maintenance',
    title: '<script>alert(1)</script>',
    message: 'Đang bảo trì <img src=x onerror=alert(1)>',
    estimatedEndAt: '2027-01-01T10:15:00.000Z',
  });
  const htmlRes = buildMaintenanceHtmlResponse(xssCfg, nowMs);
  assert.equal(htmlRes.status, 503);
  assert.equal(htmlRes.headers.get('Retry-After'), '900');
  assert.equal(htmlRes.headers.get('Cache-Control'), 'private, no-store, max-age=0');
  assert.match(htmlRes.headers.get('Content-Type') || '', /text\/html/i);
  const htmlText = await htmlRes.text();
  assert.equal(htmlText.includes('<script>alert(1)</script>'), false);
  assert.equal(htmlText.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true);
  assert.equal(htmlText.includes('/admin'), true);
});

test('Scheduled upcoming vs active maintenance window evaluation', () => {
  const nowMs = Date.parse('2027-01-01T10:00:00.000Z');
  const upcomingCfg = normalizeMaintenanceConfig({
    enabled: true,
    mode: 'updating',
    startsAt: '2027-01-01T10:05:00.000Z',
    estimatedEndAt: '2027-01-01T10:25:00.000Z',
  });
  assert.equal(isMaintenanceScheduledUpcoming(upcomingCfg, nowMs), true);
  assert.equal(isMaintenanceActiveNow(upcomingCfg, nowMs), false);

  const pubUpcoming = toPublicMaintenanceStatus(upcomingCfg, nowMs);
  assert.equal(pubUpcoming.upcoming, true);
  assert.equal(pubUpcoming.active, false);

  // Once startsAt has passed, it flips to active=true, upcoming=false
  const afterStartMs = Date.parse('2027-01-01T10:05:01.000Z');
  assert.equal(isMaintenanceScheduledUpcoming(upcomingCfg, afterStartMs), false);
  assert.equal(isMaintenanceActiveNow(upcomingCfg, afterStartMs), true);

  const pubActive = toPublicMaintenanceStatus(upcomingCfg, afterStartMs);
  assert.equal(pubActive.upcoming, false);
  assert.equal(pubActive.active, true);
});

test('Backward compatibility: legacy { enabled, message, allowAdminBypass } normalizes cleanly and never leaks sensitive fields', () => {
  const legacyRaw = {
    enabled: true,
    message: 'Hệ thống đang bảo trì định kỳ.',
    allowAdminBypass: false,
    updatedBy: 'secret_admin',
  };
  const normalized = normalizeMaintenanceConfig(legacyRaw);
  assert.equal(normalized.enabled, true);
  assert.equal(normalized.mode, 'maintenance');
  assert.equal(normalized.message, 'Hệ thống đang bảo trì định kỳ.');
  assert.equal(normalized.allowAdminBypass, true, 'Admin bypass must stay fail-safe true');
  assert.equal(normalized.estimatedEndAt, null);
  assert.equal(normalized.startsAt, null);

  const pub = toPublicMaintenanceStatus(normalized) as unknown as Record<string, unknown>;
  assert.equal('allowAdminBypass' in pub, false, 'Must never expose allowAdminBypass');
  assert.equal('updatedBy' in pub, false, 'Must never expose updatedBy');
  assert.equal(pub.active, true);
  assert.equal(pub.upcoming, false);
});

test('src/proxy.ts enforces fail-closed 503 for business API & Web, allows allowlist + verified Admin cookie, preserves static asset 404 guard', async () => {
  const prevMode = process.env.WORDNEST_MAINTENANCE_MODE;
  const prevSecret = process.env.WORDNEST_SESSION_SECRET;
  const testSecret = 'test-maintenance-proxy-session-secret-0123456789abcdef';

  try {
    process.env.WORDNEST_MAINTENANCE_MODE = 'updating';
    process.env.WORDNEST_SESSION_SECRET = testSecret;
    resetProxyMaintenanceCache();

    // 1. Static exam asset guard stays synchronous & returns 404
    const staticBlocked = proxy(
      new NextRequest('http://localhost:3000/exam-explanations/toeic-ai-450-t1-lc.json')
    );
    assert.equal('then' in staticBlocked, false, 'Static exam asset guard must remain synchronous');
    assert.equal((staticBlocked as Response).status, 404);

    // 2. Allowlisted PayOS webhook, health, admin, /bao-tri pass through
    for (const p of ['/api/billing/payos/webhook', '/api/health', '/api/system-status', '/bao-tri', '/admin']) {
      const res = await proxy(new NextRequest(`http://localhost:3000${p}`));
      assert.notEqual(res.status, 503, `Allowlisted ${p} must not return 503`);
    }

    // 3. Unauthenticated business API returns 503 JSON + Retry-After + no-store
    const apiBlocked = await proxy(new NextRequest('http://localhost:3000/api/progress'));
    assert.equal(apiBlocked.status, 503);
    assert.ok(apiBlocked.headers.get('Retry-After'));
    assert.equal(apiBlocked.headers.get('Cache-Control'), 'private, no-store, max-age=0');
    assert.equal(apiBlocked.headers.get('X-WordNest-Maintenance'), 'updating');
    const apiJson = (await apiBlocked.json()) as Record<string, unknown>;
    assert.equal(apiJson.code, 'SYSTEM_MAINTENANCE');
    assert.equal(apiJson.mode, 'updating');

    // 4. Unauthenticated Web page returns direct HTTP 503 HTML + Retry-After + private no-store (never rewrite 200)
    const webBlocked = await proxy(new NextRequest('http://localhost:3000/bang-gia'));
    assert.equal(webBlocked.status, 503);
    assert.ok(webBlocked.headers.get('Retry-After'));
    assert.equal(webBlocked.headers.get('Cache-Control'), 'private, no-store, max-age=0');
    assert.equal(webBlocked.headers.get('X-WordNest-Maintenance'), 'updating');
    assert.match(webBlocked.headers.get('Content-Type') || '', /text\/html/i);
    assert.equal(webBlocked.headers.get('x-middleware-rewrite'), null);
    const webHtml = await webBlocked.text();
    assert.equal(webHtml.includes('data-testid="maintenance-screen"'), true);
    assert.equal(webHtml.includes('href="/admin"'), true);

    // 5. Learner cookie is still blocked (fail-closed)
    const learnerToken = await signSessionTokenAsync(
      {
        uid: 'u_learner_1',
        u: 'learner1',
        role: 'learner',
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
      testSecret
    );
    const learnerReq = new NextRequest('http://localhost:3000/api/progress', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${learnerToken}` },
    });
    const learnerRes = await proxy(learnerReq);
    assert.equal(learnerRes.status, 503, 'Learner session must remain blocked during maintenance');

    // 6. Verified Admin cookie bypasses maintenance cleanly
    const adminToken = await signSessionTokenAsync(
      {
        uid: 'u_admin_1',
        u: 'admin',
        role: 'admin',
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
      testSecret
    );
    const adminReq = new NextRequest('http://localhost:3000/api/progress', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    });
    const adminRes = await proxy(adminReq);
    assert.notEqual(adminRes.status, 503, 'Verified Admin session must bypass maintenance');
  } finally {
    if (prevMode === undefined) delete process.env.WORDNEST_MAINTENANCE_MODE;
    else process.env.WORDNEST_MAINTENANCE_MODE = prevMode;
    if (prevSecret === undefined) delete process.env.WORDNEST_SESSION_SECRET;
    else process.env.WORDNEST_SESSION_SECRET = prevSecret;
    resetProxyMaintenanceCache();
  }
});
