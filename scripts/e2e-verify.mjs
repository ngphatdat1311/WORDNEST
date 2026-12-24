import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const standaloneServer = path.join(rootDir, '.next', 'standalone', 'server.js');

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

async function run() {
  const standaloneStatic = path.join(rootDir, '.next', 'standalone', '.next', 'static');
  if (!fs.existsSync(standaloneServer) || !fs.existsSync(standaloneStatic)) {
    throw new Error(
      'Standalone build or static assets missing. Run `npm run build:electron` before `npm run test:e2e`.'
    );
  }

  const executablePath = findChromeExecutable();
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const tmpAuthDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-e2e-auth-'));
  const tmpAuthDb = path.join(tmpAuthDir, 'auth-db.json');

  let serverStderr = '';
  const serverProc = spawn(process.execPath, [standaloneServer], {
    cwd: path.join(rootDir, '.next', 'standalone'),
    env: {
      ...process.env,
      HOSTNAME: '127.0.0.1',
      PORT: String(port),
      WORDNEST_DATA_DIR: tmpAuthDir,
      WORDNEST_AUTH_DB_PATH: tmpAuthDb,
      WORDNEST_D1_WORKER_URL: '',
      WORDNEST_D1_API_SECRET: '',
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  serverProc.stderr?.on('data', (chunk) => {
    serverStderr = (serverStderr + chunk.toString()).slice(-2000);
  });

  let browser;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    await waitForServer(baseUrl, serverProc, () => serverStderr);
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
        // Ignore expected external YouTube / network errors in offline/sandbox environments
        if (allowExpected401 && text.includes('401')) return;
        if (!text.includes('youtube.com') && !text.includes('favicon')) {
          consoleErrors.push(text);
        }
      }
    });

    // 0. Cinematic Splash Intro (natural auto-dissolve, NO skip button!) + Hard Invite-Only Login Gate
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    const splash = page.locator('[data-testid="splash-intro"]');
    await splash.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(
      await page.getByRole('button', { name: /Bỏ qua/i }).count(),
      0,
      'Splash intro must not show a clunky Skip button'
    );
    await splash.waitFor({ state: 'hidden', timeout: 6000 });

    const loginGate = page.locator('[data-testid="login-gate"]');
    await loginGate.waitFor({ state: 'visible', timeout: 8000 });
    assert.equal(
      await page.getByRole('button', { name: /Đăng ký|Tạo tài khoản/i }).count(),
      0,
      'Login gate must NOT expose any public Sign-Up button'
    );
    await page.fill('#wn-login-username', 'admin');
    await page.fill('#wn-login-password', 'wrongpass123');
    allowExpected401 = true;
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await page.getByText(/không đúng/i).waitFor({ timeout: 5000 });
    allowExpected401 = false;

    await page.fill('#wn-login-password', 'WordNest@2026');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await loginGate.waitFor({ state: 'hidden', timeout: 10000 });

    // Admin must land DIRECTLY in dedicated Admin Portal (ZERO learning tabs / ZERO onboarding!)
    await page.locator('[data-testid="admin-portal"]').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('[data-testid="admin-user-row-hocvien1"]').waitFor({ timeout: 8000 });
    await page.locator('[data-testid="admin-user-row-hocvien3"]').waitFor({ timeout: 5000 });
    assert.equal(
      await page.getByRole('button', { name: /Flashcard SRS/i }).count(),
      0,
      'Admin account must NOT see learner Flashcard sidebar'
    );
    assert.equal(
      await page.getByText('Chào mừng đến WordNest · Bước 1/3').count(),
      0,
      'Admin account must NOT see learner Onboarding Wizard'
    );

    // Logout Admin -> login as Learner (hocvien1) to verify the full Learner Workspace!
    await page.getByRole('button', { name: 'Đăng xuất' }).first().click();
    await loginGate.waitFor({ state: 'visible', timeout: 8000 });
    await page.fill('#wn-login-username', 'hocvien1');
    await page.fill('#wn-login-password', 'wordnest123');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await loginGate.waitFor({ state: 'hidden', timeout: 10000 });
    console.log('PASS [1/9] Cinematic Splash Intro, Dedicated Admin Portal & Learner Login Gate verified');

    // 1. Fresh load -> Onboarding Wizard appears
    await page.getByText('Chào mừng đến WordNest · Bước 1/3').waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: /Tiếp tục/ }).click();
    await page.getByText('Chào mừng đến WordNest · Bước 2/3').waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: /Tiếp tục/ }).click();
    await page.getByText('Chào mừng đến WordNest · Bước 3/3').waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: 'Vào Trang chủ' }).click();
    await page.getByText('Chào mừng đến WordNest · Bước 3/3').waitFor({ state: 'hidden', timeout: 5000 });
    console.log('PASS [2/9] Onboarding Wizard 3-step flow & starter pack import');

    // 2. Navigate across all core tabs on Desktop
    await page.getByRole('button', { name: /Flashcard/i }).first().click();
    await page.getByText(/Việt → Anh/).waitFor({ timeout: 10000 });

    // 3. Flashcard FSRS v5 flip & rate
    await page.keyboard.press('Space');
    await page.getByText(/FSRS/).first().waitFor({ timeout: 5000 });
    const goodBtn = page.getByRole('button', { name: /^Tốt/ });
    await goodBtn.waitFor({ timeout: 5000 });
    await goodBtn.click();
    console.log('PASS [3/9] Flashcard FSRS v5 flip, retrievability badge & rating');

    // Check EVERY secondary tab renders cleanly (no silent skips!)
    for (const label of [
      /Luyện Đề/i,
      /Quiz Trắc Nghiệm/i,
      /Luyện Chính Tả/i,
      /Đấu Trường Game|Không Chiến/i,
      /Từ Điển Cá Nhân/i,
      /Thêm Từ Mới/i,
      /Tiến Độ & Đồng Bộ/i,
    ]) {
      const btn = page.getByRole('button', { name: label }).first();
      await btn.waitFor({ state: 'visible', timeout: 5000 });
      await btn.click();
      await page.waitForTimeout(250);
    }
    // Verify Onboarding re-launcher exists in Progress view
    await page.getByRole('button', { name: 'Thiết lập lại lộ trình' }).waitFor({ timeout: 8000 });
    console.log('PASS [4/9] All secondary code-split tabs render cleanly');

    // 4. Command Palette (Ctrl+K) — also verify typing "1" in Quiz does not leak through modal
    await page.getByRole('button', { name: /Quiz Trắc Nghiệm/i }).first().click();
    await page.getByText('Câu 1').waitFor({ timeout: 5000 });
    await page.keyboard.press('Control+k');
    const paletteInput = page.getByPlaceholder(/Tìm từ vựng|Tìm kiếm|Tra nhanh/i).first();
    await paletteInput.waitFor({ timeout: 5000 });
    await paletteInput.fill('1');
    await page.keyboard.press('Escape');
    assert.equal(
      await page.getByRole('button', { name: /Câu tiếp theo/ }).count(),
      0,
      'Typing "1" in CommandPalette must NOT answer Quiz behind the modal'
    );
    console.log('PASS [5/9] Command Palette (Ctrl+K) opens, searches & isolates shortcuts');

    // 5. Dictation Library -> Lazy-load curated lesson JSON -> Studio + Per-Word Editable Inline Typing + Unikey Guard
    await page.getByRole('button', { name: /Nghe YouTube/i }).first().click();
    const firstLessonCard = page.locator('[data-testid="lesson-card"]').first();
    await firstLessonCard.waitFor({ timeout: 10000 });
    await firstLessonCard.click();
    await page.getByRole('button', { name: /Tập trung|Thoát tập trung/i }).waitFor({ timeout: 10000 });
    const fullModeBtn = page.getByRole('button', { name: /Gõ full/i }).first();
    await fullModeBtn.waitFor({ timeout: 5000 });
    await fullModeBtn.click();
    const word0 = page.locator('input[data-full-word-idx="0"]');
    const word1 = page.locator('input[data-full-word-idx="1"]');
    await word0.waitFor({ timeout: 5000 });
    // Test Unikey Telex Auto-English Guard + independent per-word editing (edit word 0 without losing word 1)
    await word0.fill('hỉ');
    assert.equal(await word0.inputValue(), 'hir', 'Unikey Auto-English Guard should recover hỉ -> hir');
    await word1.fill('bag');
    await word0.click();
    await word0.fill('on');
    assert.equal(await word1.inputValue(), 'bag', 'Editing word 0 must preserve word 1 untouched');
    console.log('PASS [6/9] Dictation per-word inline editing & Unikey Auto-English Guard');

    // 6. Word · LaTeX Exam Studio (ETS 2024 RC Test 1) + (A)-(D) option text + unkeyed honest banner
    await page.getByRole('button', { name: /Luyện Đề/i }).first().click();
    const firstExamCard = page.locator('[data-testid="exam-card"]').first();
    await firstExamCard.waitFor({ timeout: 10000 });
    const examSearch = page.getByPlaceholder(/Tìm đề|tìm kiếm/i).first();
    if (await examSearch.isVisible().catch(() => false)) {
      await examSearch.fill('ETS TOEIC 2024 — Reading');
      await page.waitForTimeout(300);
    }
    const targetExamCard = page
      .locator('[data-testid="exam-card"]')
      .filter({ hasText: /ETS TOEIC 2024 — Reading.*Test 1/i })
      .first();
    await targetExamCard.waitFor({ timeout: 10000 });
    await targetExamCard.getByRole('button', { name: /Học kèm AI/i }).click();
    // Verify crisp LaTeX-rendered Word Paper + Word Ribbon tools + full (A)-(D) option text (C1)
    await page.getByText(/Former Sendai Company CEO Ken Nakata/i).first().waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: /In đậm/i }).waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: /Toàn màn hình/i }).waitFor({ timeout: 5000 });
    const q101Block = page.locator('[data-question-number="101"]').first();
    await q101Block.waitFor({ timeout: 10000 });
    const q101Text = await q101Block.innerText();
    assert.ok(
      q101Text.includes('himself') && q101Text.includes('his'),
      `Expected Q101 option texts (A)-(D) to be visible on paper, got: ${q101Text}`
    );
    // Library exams must NOT expose forbidden Gemini LaTeX typesetting button (C3)
    const aiTypesetCount = await page.getByRole('button', { name: /AI dàn trang LaTeX/i }).count();
    assert.equal(aiTypesetCount, 0, 'Library Drive exam must not render AI dàn trang LaTeX button');
    // Tick official correct answer B ("his") on Question 101 and verify real official book grading!
    await q101Block.getByRole('button', { name: /^B\b/ }).first().click();
    await page.getByRole('button', { name: /Nộp bài \(1\/100\)/ }).waitFor({ timeout: 5000 });
    // Submit and verify authentic official ETS 2024 RC Test 1 key grades 1/100 accurately!
    await page.getByRole('button', { name: /Nộp bài \(1\/100\)/ }).click();
    await page.getByText(/Đúng\s*1\/100/i).first().waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: /Quay lại danh sách đề/i }).click();
    console.log('PASS [7/9] Word/LaTeX Paper + (A)-(D) options + real official book key grading pass cleanly');

    // 7. IELTS Speaking & Writing 1-1 AI Coach Studio
    await page.getByRole('button', { name: /Speaking/i }).first().click();
    await page.getByText(/Kèm 1-1 IELTS Speaking & Writing cùng Thầy Tấn Tài/i).waitFor({ timeout: 8000 });
    await page.getByText(/IELTS Speaking Part 1/i).first().waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: /Writing 1-1/i }).click();
    await page.getByText(/IELTS Writing Task 2/i).first().waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: /Quay lại Phòng Đề/i }).click();
    await page.locator('[data-testid="exam-card"]').first().waitFor({ timeout: 5000 });
    console.log('PASS [8/9] IELTS Speaking & Writing 1-1 Studio renders & switches cleanly');

    // 8. Mobile responsive check (390x844) + Dark mode toggle + zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /Trang chủ/i }).first().click();
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    assert.ok(
      overflow.scrollW <= overflow.clientW + 2,
      `Mobile horizontal overflow detected: scrollWidth=${overflow.scrollW} > clientWidth=${overflow.clientW}`
    );

    const themeBtn = page
      .getByRole('button', { name: /Đổi chế độ sáng tối|Đổi giao diện sáng\/tối/i })
      .first();
    await themeBtn.waitFor({ state: 'visible', timeout: 5000 });
    const beforeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await themeBtn.click();
    await page.waitForTimeout(150);
    const afterTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert.notEqual(beforeTheme, afterTheme, 'Theme toggle did not switch data-theme attribute');
    console.log('PASS [9/9] Mobile 390px layout (0 horizontal overflow) & Theme toggle');

    assert.equal(pageErrors.length, 0, `Uncaught page errors:\n${pageErrors.join('\n')}`);
    assert.equal(consoleErrors.length, 0, `Console errors:\n${consoleErrors.join('\n')}`);
    console.log('\nALL 9 PLAYWRIGHT E2E SUITES PASSED (0 page errors, 0 console errors)');
  } finally {
    if (browser) await browser.close();
    serverProc.kill('SIGTERM');
    fs.rmSync(tmpAuthDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
