import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { getContextualQuickPrompts } from '../src/lib/tutor-quick-prompts.ts';
import type { UiSlice, WordNestState } from '../src/store/slices/types.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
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
      (url.includes('/src/lib/') || url.includes('/src/store/'))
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
      return {
        format: 'module',
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const { createUiSlice } = (await import(
  pathToFileURL(path.join(SRC_ROOT, 'store/slices/uiSlice.ts')).href
)) as typeof import('../src/store/slices/uiSlice.ts');

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  assert.match(clean, /^[0-9a-fA-F]{6}$/, `Expected 6-digit hex color, got: ${hex}`);
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function wcagContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function extractCssBlockTokens(css: string, selectorRegex: RegExp): Record<string, string> {
  const match = css.match(selectorRegex);
  assert.ok(match && match[1], `Could not find CSS block matching ${selectorRegex}`);
  const tokens: Record<string, string> = {};
  for (const m of match[1].matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    tokens[m[1]] = m[2];
  }
  return tokens;
}

test('T2-05 — WCAG 2.1 contrast ratio for --wood meets >= 4.5:1 on --bg, --wood-soft, and --card in light & dark themes', () => {
  const css = readSrc('src/app/globals.css');

  const lightTokens = extractCssBlockTokens(css, /:root,\s*\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/);
  const darkTokens = extractCssBlockTokens(css, /\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/);

  assert.ok(lightTokens['--wood'], 'Light theme --wood token missing');
  assert.ok(lightTokens['--wood-soft'], 'Light theme --wood-soft token missing');
  assert.ok(lightTokens['--bg'], 'Light theme --bg token missing');
  assert.ok(lightTokens['--card'], 'Light theme --card token missing');

  const lightOnBg = wcagContrastRatio(lightTokens['--wood'], lightTokens['--bg']);
  const lightOnWoodSoft = wcagContrastRatio(lightTokens['--wood'], lightTokens['--wood-soft']);
  const lightOnCard = wcagContrastRatio(lightTokens['--wood'], lightTokens['--card']);

  assert.ok(
    lightOnBg >= 4.5,
    `Light --wood (${lightTokens['--wood']}) on --bg (${lightTokens['--bg']}) contrast ${lightOnBg.toFixed(2)}:1 must be >= 4.5:1`
  );
  assert.ok(
    lightOnWoodSoft >= 4.5,
    `Light --wood (${lightTokens['--wood']}) on --wood-soft (${lightTokens['--wood-soft']}) contrast ${lightOnWoodSoft.toFixed(2)}:1 must be >= 4.5:1`
  );
  assert.ok(
    lightOnCard >= 4.5,
    `Light --wood (${lightTokens['--wood']}) on --card (${lightTokens['--card']}) contrast ${lightOnCard.toFixed(2)}:1 must be >= 4.5:1`
  );

  const darkOnBg = wcagContrastRatio(darkTokens['--wood'], darkTokens['--bg']);
  const darkOnWoodSoft = wcagContrastRatio(darkTokens['--wood'], darkTokens['--wood-soft']);

  assert.ok(
    darkOnBg >= 4.5,
    `Dark --wood (${darkTokens['--wood']}) on --bg (${darkTokens['--bg']}) contrast ${darkOnBg.toFixed(2)}:1 must be >= 4.5:1`
  );
  assert.ok(
    darkOnWoodSoft >= 4.5,
    `Dark --wood (${darkTokens['--wood']}) on --wood-soft (${darkTokens['--wood-soft']}) contrast ${darkOnWoodSoft.toFixed(2)}:1 must be >= 4.5:1`
  );

  // Ensure no light-surface views drop opacity on --wood text
  for (const file of [
    'src/components/marketing/PricingInteractive.tsx',
    'src/components/DictationView.tsx',
    'src/components/VocabHubView.tsx',
    'src/app/gioi-thieu/page.tsx',
  ]) {
    const src = readSrc(file);
    assert.doesNotMatch(
      src,
      /text-\[var\(--wood\)\]\/\d+/,
      `${file} should not lower opacity on var(--wood) text`
    );
  }
});

test('T2-02 — BillingCheckoutModal & AccountProfileModal render overlay via createPortal(..., document.body) with SSR guard', () => {
  const billingSrc = readSrc('src/components/BillingCheckoutModal.tsx');
  assert.match(billingSrc, /import\s*\{\s*createPortal\s*\}\s*from\s*['"]react-dom['"]/);
  assert.match(billingSrc, /typeof\s+document\s*===\s*['"]undefined['"]/);
  assert.match(billingSrc, /return\s+createPortal\(/);
  assert.match(billingSrc, /,\s*document\.body\s*\);/);
  assert.match(billingSrc, /className="fixed inset-0 m-0/);

  const profileSrc = readSrc('src/components/AccountProfileModal.tsx');
  assert.match(profileSrc, /import\s*\{\s*createPortal\s*\}\s*from\s*['"]react-dom['"]/);
  assert.match(profileSrc, /typeof\s+document\s*===\s*['"]undefined['"]/);
  assert.match(profileSrc, /return\s+createPortal\(/);
  assert.match(profileSrc, /,\s*document\.body\s*\);/);
});

test('T2-03 — Critical Mobile tap targets meet >= 40-44px across marketing, shell, home, and exam studio', () => {
  const marketingChrome = readSrc('src/components/marketing/MarketingChrome.tsx');
  assert.match(marketingChrome, /min-h-\[40px\][\s\S]*Vào học ngay/);
  assert.match(marketingChrome, /Mobile sub-nav strip[\s\S]*min-h-\[40px\] inline-flex items-center/);

  const pricing = readSrc('src/components/marketing/PricingInteractive.tsx');
  assert.match(pricing, /pricing-cta-\$\{plan\.id\}[\s\S]*min-h-\[44px\]/);

  const shellNav = readSrc('src/components/shell/AppShellNavigation.tsx');
  assert.match(shellNav, /mobile-quick-help-btn[\s\S]*w-10 h-10 min-w-\[40px\] min-h-\[40px\]/);
  assert.match(shellNav, /mobile-account-profile-btn[\s\S]*w-10 h-10 min-w-\[40px\] min-h-\[40px\]/);

  const homeView = readSrc('src/components/HomeView.tsx');
  assert.match(homeView, /daily-mission-toggle-\$\{mission\.key\}[\s\S]*min-w-\[44px\] min-h-\[44px\]/);
  assert.match(homeView, /daily-mission-go-\$\{mission\.key\}[\s\S]*min-h-\[40px\]/);

  const examHeader = readSrc('src/components/exam/studio/ExamHeaderBar.tsx');
  assert.match(examHeader, /min-w-\[40px\] min-h-\[40px\][\s\S]*Quay lại danh sách đề/);
  assert.match(examHeader, /onSubmitExam[\s\S]*min-h-\[40px\]/);

  const answerDock = readSrc('src/components/exam/InlineAnswerDock.tsx');
  assert.match(answerDock, /min-w-\[44px\] min-h-\[40px\]/);
  assert.match(answerDock, /data-question-audio-btn[\s\S]*min-w-\[40px\] min-h-\[40px\]/);

  const listeningBar = readSrc('src/components/exam/ListeningAudioBar.tsx');
  assert.match(listeningBar, /unified-audio-play[\s\S]*min-w-\[40px\] min-h-\[40px\]/);
  assert.match(listeningBar, /exam-audio-speed-select[\s\S]*min-h-\[40px\]/);
});

test('T2-04 — Mobile Bottom Nav hides while ExamStudio is active, resets cleanly on exit/tab-switch, and audio bar stays single-row', () => {
  // 1. Live unit verification of uiSlice examStudioActive state machine
  let sliceState = {} as WordNestState;
  const set = (partial: unknown) => {
    const patch = typeof partial === 'function' ? (partial as (s: WordNestState) => Partial<WordNestState>)(sliceState) : (partial as Partial<WordNestState>);
    sliceState = { ...sliceState, ...patch };
  };
  const get = () => sliceState;
  const ui: UiSlice = createUiSlice(set as never, get, {} as never);
  sliceState = { ...sliceState, ...ui };

  assert.equal(sliceState.examStudioActive, false);
  sliceState.setActiveTab('exam');
  sliceState.setExamStudioActive(true);
  assert.equal(sliceState.activeTab, 'exam');
  assert.equal(sliceState.examStudioActive, true);

  // FE-02: Switching tab away from 'exam' preserves examStudioActive so keep-mounted custom drills/answers
  // are never lost, while hideMobileBottomNav (activeTab === 'exam' && examStudioActive) keeps nav visible on other tabs.
  sliceState.setActiveTab('home');
  assert.equal(sliceState.examStudioActive, true);

  // Re-entering exam studio & exiting cleanly via setExamStudioActive(false)
  sliceState.setActiveTab('exam');
  sliceState.setExamStudioActive(true);
  assert.equal(sliceState.examStudioActive, true);
  sliceState.setExamStudioActive(false);
  assert.equal(sliceState.examStudioActive, false);

  // 2. Verify AppShell + ExamStudio integration
  const appShell = readSrc('src/components/AppShell.tsx');
  assert.match(appShell, /const hideMobileBottomNav = activeTab === 'exam' && examStudioActive;/);
  assert.match(appShell, /\{!hideMobileBottomNav && \(\s*<MobileBottomNav/);

  const examStudio = readSrc('src/components/exam/ExamStudio.tsx');
  assert.match(examStudio, /setExamStudioActive\(true\)/);
  assert.match(examStudio, /setExamStudioActive\(false\)/);
  assert.doesNotMatch(examStudio, /fixed top-14 bottom-16/);
  assert.match(examStudio, /fixed top-14 bottom-0/);
  assert.match(examStudio, /--wn-paper-width/);

  // 3. Verify WordPaperEditor mobile collapsible tools + no-clip horizontal part filter
  const wordPaper = readSrc('src/components/exam/WordPaperEditor.tsx');
  assert.match(wordPaper, /data-testid="mobile-paper-tools-toggle"/);
  assert.match(wordPaper, /data-testid="part-filter-bar"[\s\S]*overflow-x-auto no-scrollbar/);

  // 4. Verify ListeningAudioBar keeps 1.0x speed + Script on the same single flex-nowrap row
  const listeningBar = readSrc('src/components/exam/ListeningAudioBar.tsx');
  assert.match(listeningBar, /flex items-center justify-between gap-1\.5 sm:gap-2 w-full min-w-0 flex-nowrap/);
});

test('T2-06 — Eliminates ugly text truncation in BillingCheckoutModal, LoginGate auth inputs, Admin sidebar, and Cô My prompt chips', () => {
  // 1. BillingCheckoutModal header does not truncate title
  const billingSrc = readSrc('src/components/BillingCheckoutModal.tsx');
  assert.doesNotMatch(billingSrc, /id="billing-checkout-title"[^>]*truncate/);
  assert.match(billingSrc, /VietQR 24\/7/);

  // 2. Auth form placeholders stay concise for 390px mobile inputs
  const loginForm = readSrc('src/components/auth/LoginPasswordForm.tsx');
  assert.doesNotMatch(loginForm, /tenban@gmail\.com hoặc tên đăng nhập/);
  assert.match(loginForm, /placeholder="Email hoặc tên đăng nhập"/);

  const regForm = readSrc('src/components/auth/RegisterOtpForm.tsx');
  assert.match(regForm, /placeholder="email@gmail\.com"/);

  const forgotForm = readSrc('src/components/auth/ForgotPasswordOtpForm.tsx');
  assert.match(forgotForm, /placeholder="email@gmail\.com"/);

  // 3. Admin sidebar label is concise & wraps cleanly without truncate clipping
  const adminShell = readSrc('src/components/AdminPortalShell.tsx');
  const adminChrome = readSrc('src/components/admin/AdminShellChrome.tsx');
  assert.match(adminShell, /label:\s*'Khóa Gemini chung'/);
  assert.match(adminChrome, /whitespace-normal leading-tight/);

  // 4. Cô My quick-prompt chips use a single-row horizontal scroll strip (Co My v2) and stay concise
  const chatInputBar = readSrc('src/components/exam/studio/TutorChatInputBar.tsx');
  assert.match(chatInputBar, /flex-nowrap items-center gap-1\.5 overflow-x-auto no-scrollbar/);
  assert.match(chatInputBar, /shrink-0 whitespace-nowrap/);
  assert.doesNotMatch(chatInputBar, /scroll-fade-x/);

  for (const qNum of [2, 15, 45, 80, 105, 135, 185]) {
    const prompts = getContextualQuickPrompts({
      questionNumber: qNum,
      examId: qNum <= 100 ? 'toeic-ai-600-t2-lc' : 'toeic-ai-600-t2-rc',
    });
    assert.equal(prompts.length, 3);
    for (const p of prompts) {
      assert.ok(
        p.length <= 34,
        `Quick prompt "${p}" (${p.length} chars) should stay concise (<= 34 chars) to avoid clipping`
      );
    }
  }
});
