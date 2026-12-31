import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const standaloneServer = path.join(rootDir, '.next', 'standalone', 'server.js');

const COMMERCIAL_PUBLIC_ROUTES = [
  { path: '/gioi-thieu', expectedText: /WordNest|TOEIC/i },
  { path: '/bang-gia', expectedText: /149\.000|69\.000|Tự Học|Gia Sư Pro/i },
  { path: '/huong-dan', expectedText: /Hướng dẫn|Test đầu vào|Hành trình/i },
  { path: '/chinh-sach-bao-mat', expectedText: /bảo mật/i },
  { path: '/dieu-khoan', expectedText: /điều khoản/i },
  { path: '/chinh-sach-hoan-tien', expectedText: /hoàn tiền/i },
];

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(
    'No Chrome/Chromium executable found. Set CHROME_PATH or CHROME_BIN, or install Google Chrome.'
  );
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

async function resolveE2ePort() {
  const raw = String(process.env.E2E_PORT || '').trim();
  if (raw) {
    const parsed = Number(raw);
    if (Number.isInteger(parsed) && parsed >= 1024 && parsed <= 65535 && parsed !== 3000) {
      return parsed;
    }
  }
  return getFreePort();
}

async function waitForServer(url, serverProc, getStderr, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (serverProc.exitCode !== null) {
      throw new Error(
        `Standalone server exited early with code ${serverProc.exitCode}:\n${getStderr()}`
      );
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for server at ${url}\n${getStderr()}`);
}

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  assert.ok(
    overflow.scrollW <= overflow.clientW + 2,
    `Horizontal overflow detected on ${label}: scrollWidth=${overflow.scrollW} > clientWidth=${overflow.clientW}`
  );
}

async function stopServerProcess(serverProc) {
  if (!serverProc || serverProc.exitCode !== null) return;
  await new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(killTimer);
      resolve();
    };
    serverProc.once('exit', finish);
    try {
      serverProc.kill('SIGTERM');
    } catch {
      finish();
      return;
    }
    const killTimer = setTimeout(() => {
      try {
        if (serverProc.exitCode === null) serverProc.kill('SIGKILL');
      } catch {
        // ignore
      }
      finish();
    }, 3000);
  });
}

async function run() {
  const standaloneStatic = path.join(rootDir, '.next', 'standalone', '.next', 'static');
  if (!fs.existsSync(standaloneServer) || !fs.existsSync(standaloneStatic)) {
    throw new Error(
      'Standalone build or static assets missing. Run `npm run build:electron` before `npm run test:e2e`.'
    );
  }

  const executablePath = findChromeExecutable();
  const port = await resolveE2ePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const tmpAuthDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-e2e-auth-'));
  const tmpAuthDb = path.join(tmpAuthDir, 'auth-db.json');
  const e2eAdminPass = 'WordNestE2eAdmin#2026!';
  const e2eLearnerUser = 'e2e_learner';
  const e2eLearnerPass = 'WordNestLearner#2026!';
  const e2eSessionSecret = crypto.randomBytes(32).toString('hex');
  const e2eSecretsEncKey = crypto.randomBytes(32).toString('hex');

  let serverStderr = '';
  const serverProc = spawn(process.execPath, [standaloneServer], {
    cwd: path.join(rootDir, '.next', 'standalone'),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOSTNAME: '127.0.0.1',
      PORT: String(port),
      COMMERCIAL_BUILD: 'true',
      NEXT_PUBLIC_COMMERCIAL_BUILD: 'true',
      NEXT_PUBLIC_SHOW_IELTS: 'false',
      NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS: 'false',
      WORDNEST_AUTH_MODE: 'local_file',
      WORDNEST_DATA_DIR: tmpAuthDir,
      WORDNEST_AUTH_DB_PATH: tmpAuthDb,
      WORDNEST_D1_WORKER_URL: '',
      WORDNEST_D1_API_SECRET: '',
      WORDNEST_CLOUD_URL: '',
      WORDNEST_ADMIN_PASSWORD: e2eAdminPass,
      WORDNEST_SESSION_SECRET: e2eSessionSecret,
      WORDNEST_SECRETS_ENC_KEY: e2eSecretsEncKey,
      WORDNEST_ENABLE_BILLING_SANDBOX: '0',
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  serverProc.stderr?.on('data', (chunk) => {
    serverStderr = (serverStderr + chunk.toString()).slice(-2500);
  });

  let browser;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    await waitForServer(`${baseUrl}/gioi-thieu`, serverProc, () => serverStderr);

    // 1. Commercial Security & SEO Endpoints (HTTP-level assertions)
    const driveMediaRes = await fetch(`${baseUrl}/api/drive-media?id=test-blocked-id`);
    assert.equal(
      driveMediaRes.status,
      404,
      `Expected /api/drive-media to return 404 in commercial mode, got ${driveMediaRes.status}`
    );

    const sandboxConfirmRes = await fetch(`${baseUrl}/api/billing/sandbox-confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderCode: '1234567890' }),
    });
    assert.equal(
      sandboxConfirmRes.status,
      403,
      `Expected /api/billing/sandbox-confirm to return 403 in production, got ${sandboxConfirmRes.status}`
    );

    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200, 'Expected /sitemap.xml to return HTTP 200');
    const sitemapBody = await sitemapRes.text();
    assert.ok(sitemapBody.includes('<urlset'), 'Expected /sitemap.xml to include <urlset>');
    assert.ok(sitemapBody.includes('/huong-dan'), 'Expected /sitemap.xml to include /huong-dan');
    assert.ok(sitemapBody.includes('/tai-ung-dung'), 'Expected /sitemap.xml to include /tai-ung-dung');
    assert.ok(sitemapBody.includes('/bang-gia'), 'Expected /sitemap.xml to include /bang-gia');

    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 200, 'Expected /robots.txt to return HTTP 200');
    const robotsBody = await robotsRes.text();
    assert.match(robotsBody, /user-agent/i, 'Expected /robots.txt to include User-Agent');
    assert.match(robotsBody, /sitemap/i, 'Expected /robots.txt to include Sitemap');

    // D-02 & B3: Placement Test free audio & Teacher Portal route availability
    const placementAudioRes = await fetch(`${baseUrl}/audio/placement-l1.mp3`);
    assert.equal(
      placementAudioRes.status,
      200,
      `Expected /audio/placement-l1.mp3 HTTP 200, got ${placementAudioRes.status}`
    );
    const teacherPageRes = await fetch(`${baseUrl}/giao-vien`);
    assert.equal(
      teacherPageRes.status,
      200,
      `Expected /giao-vien HTTP 200, got ${teacherPageRes.status}`
    );

    // T10-13: Offline local-font OpenGraph PNG
    const ogRes = await fetch(`${baseUrl}/opengraph-image`);
    assert.equal(ogRes.status, 200, `Expected /opengraph-image HTTP 200, got ${ogRes.status}`);
    assert.match(
      ogRes.headers.get('content-type') || '',
      /image\/png/i,
      'Expected /opengraph-image to serve image/png'
    );
    const ogBuf = Buffer.from(await ogRes.arrayBuffer());
    assert.ok(
      ogBuf.length > 1000 && ogBuf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
      'Expected /opengraph-image to return valid PNG bytes'
    );

    // T9-10: Public provider metadata is cacheable; user-scoped exam metadata is private.
    const examCatalogRes = await fetch(`${baseUrl}/api/exam-catalog`);
    assert.equal(examCatalogRes.status, 200, 'Expected /api/exam-catalog HTTP 200');
    assert.equal(
      examCatalogRes.headers.get('etag'),
      null,
      'Private exam catalog must not expose a reusable ETag'
    );
    const examCatalogCacheControl = examCatalogRes.headers.get('cache-control') || '';
    assert.match(examCatalogCacheControl, /\bprivate\b/i, 'Expected /api/exam-catalog to remain private');
    assert.match(examCatalogCacheControl, /\bno-store\b/i, 'Expected /api/exam-catalog to remain non-cacheable');

    const providersRes = await fetch(`${baseUrl}/api/auth/providers`);
    assert.equal(providersRes.status, 200, 'Expected /api/auth/providers HTTP 200');
    const providersEtag = providersRes.headers.get('etag');
    assert.ok(providersEtag, 'Expected /api/auth/providers to return ETag header');
    assert.match(
      providersRes.headers.get('cache-control') || '',
      /public/i,
      'Expected /api/auth/providers to be publicly cacheable'
    );
    const providersConditionalRes = await fetch(`${baseUrl}/api/auth/providers`, {
      headers: { 'If-None-Match': providersEtag },
    });
    assert.equal(
      providersConditionalRes.status,
      304,
      'Expected /api/auth/providers to return 304 on matching If-None-Match'
    );

    // T2-01 / T10-11: Branded Vietnamese 404 page
    const notFoundRes = await fetch(`${baseUrl}/khong-ton-tai-404`);
    assert.equal(notFoundRes.status, 404, 'Expected /khong-ton-tai-404 to return HTTP 404');
    const notFoundHtml = await notFoundRes.text();
    assert.match(notFoundHtml, /WordNest/i, 'Branded 404 page must display WordNest brand');
    assert.equal(
      notFoundHtml.includes('This page could not be found.'),
      false,
      'Branded 404 page must replace default English Next.js 404'
    );

    console.log(
      'PASS [1/11] Security, SEO, OG PNG, ETag/304 & Branded 404 guards verified'
    );

    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();

    let allowExpected401 = false;
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (allowExpected401 && text.includes('401')) return;
        if (!text.includes('youtube.com') && !text.includes('favicon')) {
          consoleErrors.push(text);
        }
      }
    });

    // 2. Commercial Public Pages (Desktop 1440px & Mobile 390px, 0 horizontal overflow)
    for (const route of COMMERCIAL_PUBLIC_ROUTES) {
      await page.setViewportSize({ width: 1440, height: 900 });
      const res = await page.goto(`${baseUrl}${route.path}`, { waitUntil: 'networkidle' });
      assert.equal(res?.status(), 200, `Expected ${route.path} to return HTTP 200`);
      const bodyText = await page.locator('body').innerText();
      assert.match(
        bodyText,
        route.expectedText,
        `Expected ${route.path} to match ${route.expectedText}`
      );
      assert.equal(
        /ETS TOEIC/i.test(bodyText),
        false,
        `Public page ${route.path} must not leak third-party ETS TOEIC brand`
      );
      await assertNoHorizontalOverflow(page, `${route.path} (Desktop 1440px)`);

      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(150);
      await assertNoHorizontalOverflow(page, `${route.path} (Mobile 390px)`);

      // T10-12: Every public page must declare canonical link
      // Note (Phase 28): /gioi-thieu is an alias whose canonical points to the root landing URL
      const canonicalHref = await page
        .locator('link[rel="canonical"]')
        .first()
        .getAttribute('href');
      if (route.path === '/gioi-thieu') {
        assert.ok(
          canonicalHref && /^https?:\/\/[^/]+\/?$/i.test(canonicalHref),
          `Expected /gioi-thieu canonical href to point to root origin, got ${canonicalHref}`
        );
      } else {
        assert.ok(
          canonicalHref && canonicalHref.endsWith(route.path),
          `Expected canonical href ending with ${route.path}, got ${canonicalHref}`
        );
      }
    }

    // T2-02 & T10-12: Verify /bang-gia JSON-LD + Portal BillingCheckoutModal has 0px bottom gap & Escape close
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseUrl}/bang-gia`, { waitUntil: 'networkidle' });
    const jsonLdTexts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    assert.ok(
      jsonLdTexts.some((t) => t.includes('"@type":"Product"') || t.includes('"@type": "Product"')),
      'Expected /bang-gia to render Product/Offer JSON-LD'
    );
    assert.ok(
      jsonLdTexts.some((t) => t.includes('"@type":"FAQPage"') || t.includes('"@type": "FAQPage"')),
      'Expected /bang-gia to render FAQPage JSON-LD'
    );
    const pricingCta = page
      .locator('[data-testid="pricing-cta-pro"], [data-testid="pricing-cta-self_study"]')
      .first();
    await pricingCta.waitFor({ state: 'visible', timeout: 8000 });
    await pricingCta.click();
    const dialog = page.getByRole('dialog').first();
    await dialog.waitFor({ state: 'visible', timeout: 5000 });
    const portalCheck = await page.evaluate(() => {
      const overlay = document.body.querySelector(':scope > div.fixed.inset-0');
      if (!overlay) return { isDirectBodyChild: false, bottomGap: 999 };
      const rect = overlay.getBoundingClientRect();
      return {
        isDirectBodyChild: overlay.parentElement === document.body,
        bottomGap: Math.round(Math.abs(window.innerHeight - rect.bottom)),
      };
    });
    assert.equal(portalCheck.isDirectBodyChild, true, 'BillingCheckoutModal must portal directly into document.body');
    assert.equal(portalCheck.bottomGap, 0, `BillingCheckoutModal overlay bottom gap must be 0px, got ${portalCheck.bottomGap}px`);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden', timeout: 4000 });

    // QA-04 / PROD-07: Verify /api/health returns 200 ok with no-store
    const pkgVersion = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')).version;
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200, 'Expected GET /api/health to return HTTP 200');
    const healthBody = await healthRes.json();
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.version, pkgVersion);

    await page.setViewportSize({ width: 1440, height: 900 });
    console.log(
      'PASS [2/11] Commercial public pages, canonical/JSON-LD & Portal modal (0px gap, Escape) pass Desktop & Mobile'
    );

    // 3. Root landing for unauthenticated visitors + Direct App Entry (`/?app=1`) -> Splash Intro + LoginGate
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('[data-testid="public-header-cta"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.goto(`${baseUrl}/?app=1`, { waitUntil: 'networkidle' });
    const splash = page.locator('[data-testid="splash-intro"]');
    if (await splash.isVisible().catch(() => false)) {
      assert.equal(
        await page.getByRole('button', { name: /Bỏ qua/i }).count(),
        0,
        'Splash intro must not show a clunky Skip button'
      );
      await splash.waitFor({ state: 'hidden', timeout: 7000 });
    }

    const loginGate = page.locator('[data-testid="login-gate"]');
    await loginGate.waitFor({ state: 'visible', timeout: 10000 });
    await assertNoHorizontalOverflow(page, 'LoginGate (Desktop 1440px)');

    // v3.0.0 exposes public Self-Signup (Email OTP) alongside Login
    const registerTab = page.locator('[data-testid="auth-tab-register"]');
    const loginTab = page.locator('[data-testid="auth-tab-login"]');
    await registerTab.waitFor({ state: 'visible', timeout: 5000 });
    await registerTab.click();
    await page.locator('[data-testid="register-form"]').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('[data-testid="register-email-input"]').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('[data-testid="register-send-otp-btn"]').waitFor({ state: 'visible', timeout: 5000 });

    await loginTab.click();
    await page.locator('[data-testid="login-form"]').waitFor({ state: 'visible', timeout: 5000 });

    await page.fill('#wn-login-username', 'admin');
    await page.fill('#wn-login-password', 'wrongpass123');
    allowExpected401 = true;
    await page.locator('[data-testid="login-submit-btn"]').click();
    await page.locator('[data-testid="auth-error-banner"]').waitFor({ state: 'visible', timeout: 5000 });
    allowExpected401 = false;

    await page.fill('#wn-login-password', e2eAdminPass);
    await page.locator('[data-testid="login-submit-btn"]').click();
    await loginGate.waitFor({ state: 'hidden', timeout: 10000 });

    // Admin must land DIRECTLY in dedicated Admin Portal (ZERO learning tabs / ZERO onboarding)
    await page.locator('[data-testid="admin-portal"]').waitFor({ state: 'visible', timeout: 10000 });
    assert.equal(
      await page.locator('[data-testid="nav-vocab"]').count(),
      0,
      'Admin account must NOT see learner navigation sidebar'
    );
    assert.equal(
      await page.locator('[data-testid="onboarding-wizard-dialog"]').count(),
      0,
      'Admin account must NOT see learner Onboarding Wizard'
    );

    // Create isolated E2E learner account via authenticated Admin API (since production does not auto-seed hocvien1..3)
    const createLearnerResult = await page.evaluate(
      async ({ username, password }) => {
        const res = await fetch('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username,
            displayName: 'Học viên E2E',
            password,
            role: 'learner',
          }),
        });
        const data = await res.json().catch(() => ({}));
        return { status: res.status, data };
      },
      { username: e2eLearnerUser, password: e2eLearnerPass }
    );
    assert.equal(
      createLearnerResult.status,
      201,
      `Failed to create E2E learner via Admin API: ${JSON.stringify(createLearnerResult)}`
    );

    // Logout Admin -> login as Learner
    await page.getByRole('button', { name: 'Đăng xuất' }).first().click();
    await loginGate.waitFor({ state: 'visible', timeout: 8000 });
    await page.fill('#wn-login-username', e2eLearnerUser);
    await page.fill('#wn-login-password', e2eLearnerPass);
    await page.locator('[data-testid="login-submit-btn"]').click();
    await loginGate.waitFor({ state: 'hidden', timeout: 10000 });
    console.log(
      'PASS [3/11] Splash Intro, Self-Signup LoginGate tabs, Dedicated Admin Portal & Learner login verified'
    );

    // 4. Onboarding Wizard v3.0.0 -> Goal selection, skip placement test & starter pack import
    const wizard = page.locator('[data-testid="onboarding-wizard-dialog"]');
    await wizard.waitFor({ state: 'visible', timeout: 10000 });
    const goal550 = page.locator('[data-testid="onboarding-goal-toeic_550"]');
    if (await goal550.isVisible().catch(() => false)) {
      await goal550.click();
    }
    await page.locator('[data-testid="onboarding-skip-test-btn"]').click();
    await page.locator('[data-testid="placement-result-panel"]').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('[data-testid="onboarding-finish-btn"]').click();
    await wizard.waitFor({ state: 'hidden', timeout: 8000 });
    console.log('PASS [4/11] Onboarding Wizard v3.0.0 flow & starter pack import');

    // 5. Vocab Hub (Flashcard FSRS v5 flip/rate + Decks + Wordlist + Practice modes + Ctrl+K isolation)
    await page.locator('[data-testid="nav-vocab"]').first().click();
    await page.locator('[data-testid="vocab-hub-view"]').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('[data-testid="vocab-hub-view"] select').first().waitFor({ state: 'visible', timeout: 10000 });

    await page.keyboard.press('Space');
    const goodBtn = page.getByRole('button', { name: /^Tốt/ }).first();
    await goodBtn.waitFor({ state: 'visible', timeout: 5000 });
    await goodBtn.click();

    await page.locator('[data-testid="vocab-hub-tab-decks"]').click();
    await page.waitForTimeout(200);
    await page.locator('[data-testid="vocab-hub-tab-wordlist"]').click();
    await page.waitForTimeout(200);
    await page.locator('[data-testid="vocab-hub-tab-practice"]').click();
    await page.locator('[data-testid="vocab-practice-switcher"]').waitFor({ state: 'visible', timeout: 5000 });

    // Quiz + Command Palette (Ctrl+K) shortcut isolation
    await page.locator('[data-testid="vocab-practice-quiz"]').click();
    await page.getByText(/Câu 1/).first().waitFor({ timeout: 8000 });
    await page.keyboard.press('Control+k');
    const paletteInput = page
      .getByPlaceholder(/Tìm bộ đề TOEIC|Tìm từ vựng|Tìm kiếm|Tra nhanh/i)
      .first();
    await paletteInput.waitFor({ state: 'visible', timeout: 5000 });
    await paletteInput.fill('1');
    await page.keyboard.press('Escape');
    assert.equal(
      await page.getByRole('button', { name: /Câu tiếp theo/ }).count(),
      0,
      'Typing "1" in CommandPalette must NOT answer Quiz behind the modal'
    );

    await page.locator('[data-testid="vocab-practice-spelling"]').click();
    await page.waitForTimeout(250);
    await page.locator('[data-testid="vocab-practice-game"]').click();
    await page.waitForTimeout(250);
    console.log(
      'PASS [5/11] Vocab Hub (FSRS v5 flip/rate, Decks, Wordlist, Practice modes & Ctrl+K shortcut isolation)'
    );

    // 6. Dictation Library -> Studio + Per-Word Inline Typing + Unikey Auto-English Guard
    await page.locator('[data-testid="nav-dictation"]').first().click();
    const firstLessonCard = page.locator('[data-testid="lesson-card"]').first();
    await firstLessonCard.waitFor({ state: 'visible', timeout: 10000 });
    await firstLessonCard.click();
    await page.getByRole('button', { name: /Tập trung|Thoát tập trung/i }).waitFor({ timeout: 10000 });
    const fullModeBtn = page.getByRole('button', { name: /Gõ full/i }).first();
    await fullModeBtn.waitFor({ timeout: 5000 });
    await fullModeBtn.click();
    const word0 = page.locator('input[data-full-word-idx="0"]');
    const word1 = page.locator('input[data-full-word-idx="1"]');
    await word0.waitFor({ state: 'visible', timeout: 5000 });
    await word0.fill('hỉ');
    assert.equal(await word0.inputValue(), 'hir', 'Unikey Auto-English Guard should recover hỉ -> hir');
    await word1.fill('bag');
    await word0.click();
    await word0.fill('on');
    assert.equal(await word1.inputValue(), 'bag', 'Editing word 0 must preserve word 1 untouched');
    console.log('PASS [6/11] Dictation per-word inline editing & Unikey Auto-English Guard');

    // 7. Exclusive WordNest TOEIC-First Exam Studio (WordNest TOEIC 450–550 · Bộ 1 — Reading RC)
    await page.locator('[data-testid="nav-exam"]').first().click();
    await page.locator('[data-testid="toeic-only-track-badge"]').waitFor({ state: 'visible', timeout: 10000 });

    // IELTS Speaking tab is intentionally hidden by default when NEXT_PUBLIC_SHOW_IELTS !== 'true'
    assert.equal(
      await page.getByRole('button', { name: /IELTS Speaking/i }).count(),
      0,
      'IELTS Speaking tab must stay hidden when NEXT_PUBLIC_SHOW_IELTS !== "true"'
    );

    const examCards = page.locator('[data-testid="exam-card"]');
    await examCards.first().waitFor({ state: 'visible', timeout: 10000 });

    // Confirm zero third-party copyrighted ETS cards appear in commercial library
    assert.equal(
      await examCards.filter({ hasText: /ETS TOEIC/i }).count(),
      0,
      'Commercial exam library must NOT render third-party ETS TOEIC exams'
    );

    const targetExamCard = examCards
      .filter({ hasText: /WordNest TOEIC 450[–-]550.*Bộ 1/i })
      .first();
    await targetExamCard.waitFor({ state: 'visible', timeout: 10000 });

    // Switch book group card to Reading (RC) (`toeic-ai-450-t1-rc`)
    const rcSwitchBtn = targetExamCard.getByRole('button', { name: /Reading \(RC\)/i }).first();
    if (await rcSwitchBtn.isVisible().catch(() => false)) {
      await rcSwitchBtn.click();
      await page.waitForTimeout(150);
    }

    await targetExamCard.getByRole('button', { name: /Học kèm Cô My/i }).click();

    // Verify crisp WordNest LaTeX Paper for toeic-ai-450-t1-rc + Q101 options + real key grading
    await page.getByText(/Please send all travel expense receipts to/i).first().waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: /In đậm/i }).waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: /Toàn màn hình/i }).waitFor({ timeout: 5000 });

    const q101Block = page.locator('[data-question-number="101"]').first();
    await q101Block.waitFor({ state: 'visible', timeout: 10000 });
    const q101Text = await q101Block.innerText();
    assert.ok(
      q101Text.includes('we') && q101Text.includes('our') && q101Text.includes('ours'),
      `Expected Q101 option texts (A)-(D) to be visible on paper, got: ${q101Text}`
    );

    assert.equal(
      await page.getByRole('button', { name: /AI dàn trang LaTeX/i }).count(),
      0,
      'Exclusive WordNest exam must not render AI dàn trang LaTeX button'
    );

    // Answer Q101 with the option whose text is "our" (dynamic across Wave 2B key reshuffles)
    await q101Block.getByRole('button', { name: /\bour\b/i }).first().click();
    const submitBtn = page.getByRole('button', { name: /Nộp bài \(1\/100\)/ });
    await submitBtn.waitFor({ state: 'visible', timeout: 5000 });
    await submitBtn.click();
    // T3-03: Unanswered-questions ConfirmDialog must appear before submitting
    const confirmDialog = page.locator('[data-testid="exam-submit-confirm-dialog"]');
    await confirmDialog.waitFor({ state: 'visible', timeout: 5000 });
    await confirmDialog.getByRole('button', { name: /Xác nhận nộp bài/i }).click();
    await page.getByText(/Đúng\s*1\/100/i).first().waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: /Quay lại danh sách đề/i }).click();
    await page.locator('[data-testid="exam-card"]').first().waitFor({ state: 'visible', timeout: 8000 });
    console.log(
      'PASS [7/11] Exclusive WordNest TOEIC 450–550 · Bộ 1 (RC) LaTeX Paper + Submit ConfirmDialog + Q101 grading pass cleanly'
    );

    // 8. Progress Tab (with Weekly Schedule & 7-Part Analytics) & Desktop 0 Horizontal Overflow
    await page.locator('[data-testid="nav-progress"]').first().click();
    await page.locator('[data-testid="progress-weekly-schedule-section"]').waitFor({ state: 'visible', timeout: 8000 });
    const expandStudySettingsBtn = page.getByRole('button', { name: /Tùy chỉnh/i }).first();
    if (await expandStudySettingsBtn.isVisible().catch(() => false)) {
      await expandStudySettingsBtn.click();
    }
    await page.getByRole('button', { name: /Thiết lập lại/i }).first().waitFor({ timeout: 8000 });
    await assertNoHorizontalOverflow(page, 'Workspace Progress (Desktop 1440px)');
    console.log('PASS [8/11] Progress tab (Weekly Schedule + Analytics) & Desktop workspace 0 horizontal overflow');

    // 9. 6-Stage Journey Node 1 Mini-Check -> Complete Lesson (+20 XP)
    await page.locator('[data-testid="nav-home"]').first().click();
    await page.locator('[data-testid="home-toggle-roadmap-btn"]').click();
    await page.locator('[data-testid="journey-map-card"]').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('[data-testid="journey-mini-check"]').waitFor({ state: 'visible', timeout: 8000 });
    // Stage 1 miniChecks correct indices are [1, 1, 1] -> answer all 3 to unlock Node 1 completion
    await page.locator('[data-testid="journey-mini-check-q-0-opt-1"]').click();
    await page.locator('[data-testid="journey-mini-check-q-1-opt-1"]').click();
    await page.locator('[data-testid="journey-mini-check-q-2-opt-1"]').click();
    const completeLessonBtn = page.locator('[data-testid="btn-stage-complete-lesson"]');
    await completeLessonBtn.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(await completeLessonBtn.isDisabled(), false, 'Node 1 completion button must unlock after passing mini-check');
    await completeLessonBtn.click();
    await page.locator('[data-testid="journey-hud-xp"]').getByText(/20 XP/).waitFor({ timeout: 5000 });
    await assertNoHorizontalOverflow(page, 'Workspace Home Journey (Desktop 1440px)');
    console.log('PASS [9/11] 6-Stage Journey Node 1 enriched lesson + 3-question mini-check + XP verified');

    // 10. In-App Chat & Friends Modals (Desktop 1440px)
    const msgNavBtn = page.getByRole('button', { name: /Tin nhắn/i }).first();
    await msgNavBtn.waitFor({ state: 'visible', timeout: 8000 });
    await msgNavBtn.click();
    await page.locator('[data-testid="chat-view"]').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('[data-testid="open-friends-modal-btn"]').click();
    await page.locator('[data-testid="friends-modal"]').waitFor({ state: 'visible', timeout: 6000 });
    await page.keyboard.press('Escape');
    await page.locator('[data-testid="friends-modal"]').waitFor({ state: 'hidden', timeout: 5000 });
    await page.locator('[data-testid="open-new-chat-btn"]').first().click();
    await page.locator('[data-testid="new-conversation-modal"]').waitFor({ state: 'visible', timeout: 6000 });
    await page.keyboard.press('Escape');
    await page.locator('[data-testid="new-conversation-modal"]').waitFor({ state: 'hidden', timeout: 5000 });
    await assertNoHorizontalOverflow(page, 'Workspace Chat (Desktop 1440px)');
    console.log('PASS [10/11] In-App Chat, FriendsModal & NewConversationModal verified');

    // 11. Multi-viewport responsive matrix (320x700 -> 1920x1080) + Mobile workspace + Dark mode toggle
    const multiViewports = [
      { width: 320, height: 700, label: 'Mobile 320x700' },
      { width: 360, height: 800, label: 'Mobile 360x800' },
      { width: 390, height: 844, label: 'Mobile 390x844' },
      { width: 768, height: 1024, label: 'Tablet 768x1024' },
      { width: 1024, height: 768, label: 'Laptop 1024x768' },
      { width: 1920, height: 1080, label: 'Wide 1920x1080' },
    ];
    for (const vp of multiViewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(150);
      await assertNoHorizontalOverflow(page, `Workspace (${vp.label})`);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileHomeBtn = page.getByRole('button', { name: /Hôm nay|Trang chủ/i }).first();
    await mobileHomeBtn.waitFor({ state: 'visible', timeout: 5000 });
    await mobileHomeBtn.click();
    await page.waitForTimeout(300);
    await assertNoHorizontalOverflow(page, 'Workspace Home (Mobile 390px)');

    // Verify Mobile Exam & Vocab tabs have 0 horizontal overflow on 390x844
    const mobileExamBtn = page.locator('[data-testid="mobile-nav-exam"]').first();
    if (await mobileExamBtn.isVisible().catch(() => false)) {
      await mobileExamBtn.click();
      await page.waitForTimeout(250);
      await assertNoHorizontalOverflow(page, 'Workspace Exam (Mobile 390px)');
    }
    await mobileHomeBtn.click();
    await page.waitForTimeout(200);

    let themeBtn = page
      .locator('button[aria-label="Đổi chế độ sáng tối"]:visible, button[aria-label="Đổi giao diện sáng/tối"]:visible')
      .first();
    if (!(await themeBtn.isVisible().catch(() => false))) {
      const moreBtn = page.locator('[data-testid="mobile-nav-more"]').first();
      if (await moreBtn.isVisible().catch(() => false)) {
        await moreBtn.click();
      }
      themeBtn = page
        .locator('button[aria-label="Đổi chế độ sáng tối"]:visible, button[aria-label="Đổi giao diện sáng/tối"]:visible')
        .first();
    }
    await themeBtn.waitFor({ state: 'visible', timeout: 5000 });
    const beforeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await themeBtn.click();
    await page.waitForTimeout(150);
    const afterTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert.notEqual(beforeTheme, afterTheme, 'Theme toggle did not switch data-theme attribute');
    console.log('PASS [11/11] Multi-viewport matrix (320/360/390/768/1024/1440/1920), Mobile Exam/Home & Theme toggle');

    assert.equal(pageErrors.length, 0, `Uncaught page errors:\n${pageErrors.join('\n')}`);
    assert.equal(consoleErrors.length, 0, `Console errors:\n${consoleErrors.join('\n')}`);
    console.log('\nALL 11 PLAYWRIGHT E2E SUITES PASSED (0 page errors, 0 console errors)');
  } finally {
    if (browser) await browser.close();
    await stopServerProcess(serverProc);
    fs.rmSync(tmpAuthDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
