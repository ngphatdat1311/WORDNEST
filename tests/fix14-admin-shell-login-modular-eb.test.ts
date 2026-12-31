import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  escapeCsvCell,
  formatShortTime,
} from '../src/components/admin/commercial/commercial-shared.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function lineCountOf(relPath: string): number {
  return readRel(relPath).split('\n').length;
}

test('Fix 14 (T1-03): Refactored entry files stay strictly within target size budgets', () => {
  const budgets: Array<{ file: string; maxLines: number }> = [
    { file: 'src/components/AdminPortalShell.tsx', maxLines: 1200 },
    { file: 'src/components/admin/AdminCommercialCockpit.tsx', maxLines: 500 },
    { file: 'src/components/LoginGate.tsx', maxLines: 600 },
    { file: 'src/components/AppShell.tsx', maxLines: 1050 },
  ];

  for (const { file, maxLines } of budgets) {
    const lines = lineCountOf(file);
    assert.ok(
      lines < maxLines,
      `Expected ${file} to be < ${maxLines} lines after modularization, got ${lines}`
    );
  }
});

test('Fix 14 (T1-03): All modular directories and domain modules exist and are wired via next/dynamic', () => {
  const requiredFiles = [
    // AdminPortalShell domain tabs
    'src/components/admin/tabs/admin-types.ts',
    'src/components/admin/tabs/AdminOverviewTab.tsx',
    'src/components/admin/tabs/AdminUsersTab.tsx',
    'src/components/admin/tabs/AdminAiKeysTab.tsx',
    'src/components/admin/tabs/AdminTelemetryTab.tsx',
    'src/components/admin/tabs/AdminDatabaseTab.tsx',
    'src/components/admin/tabs/AdminSystemTab.tsx',
    // AdminCommercialCockpit sub-tabs
    'src/components/admin/commercial/commercial-shared.ts',
    'src/components/admin/commercial/CommercialRevenueTab.tsx',
    'src/components/admin/commercial/CommercialCouponsTab.tsx',
    'src/components/admin/commercial/CommercialFeedbackTab.tsx',
    'src/components/admin/commercial/CommercialWaitlistTab.tsx',
    // LoginGate auth flows
    'src/components/auth/LoginPasswordForm.tsx',
    'src/components/auth/RegisterOtpForm.tsx',
    'src/components/auth/ForgotPasswordOtpForm.tsx',
    'src/components/auth/TwoFactorVerifyForm.tsx',
    // AppShell hooks & navigation
    'src/components/shell/useCloudAuthSync.ts',
    'src/components/shell/useDesktopExtensionInbox.ts',
    'src/components/shell/useGlobalShortcuts.ts',
    'src/components/shell/AppShellNavigation.tsx',
  ];

  for (const rel of requiredFiles) {
    assert.equal(
      fs.existsSync(path.join(REPO_ROOT, rel)),
      true,
      `Missing modular file: ${rel}`
    );
  }

  // AdminPortalShell must lazy-load panels, modals, and domain tabs via next/dynamic (ssr: false)
  const adminSrc = readRel('src/components/AdminPortalShell.tsx');
  assert.ok(
    adminSrc.includes("import dynamic from 'next/dynamic'"),
    'AdminPortalShell.tsx must import next/dynamic'
  );
  for (const lazyTarget of [
    'AdminAiPromptPanel',
    'AdminCommercialCockpit',
    'AdminEditUserModal',
    'AdminTwoFactorModal',
    'AdminOverviewTab',
    'AdminUsersTab',
    'AdminAiKeysTab',
    'AdminTelemetryTab',
    'AdminDatabaseTab',
    'AdminSystemTab',
  ]) {
    const pattern = new RegExp(`const\\s+${lazyTarget}\\s*=\\s*dynamic\\s*\\([\\s\\S]*?ssr:\\s*false`);
    assert.equal(
      pattern.test(adminSrc),
      true,
      `AdminPortalShell.tsx must lazy-load ${lazyTarget} with next/dynamic(..., { ssr: false })`
    );
  }

  // AdminCommercialCockpit must lazy-load its 4 sub-tabs
  const cockpitSrc = readRel('src/components/admin/AdminCommercialCockpit.tsx');
  assert.ok(
    cockpitSrc.includes("import dynamic from 'next/dynamic'"),
    'AdminCommercialCockpit.tsx must import next/dynamic'
  );
  for (const subTab of [
    'CommercialRevenueTab',
    'CommercialCouponsTab',
    'CommercialFeedbackTab',
    'CommercialWaitlistTab',
  ]) {
    const pattern = new RegExp(`const\\s+${subTab}\\s*=\\s*dynamic\\s*\\([\\s\\S]*?ssr:\\s*false`);
    assert.equal(
      pattern.test(cockpitSrc),
      true,
      `AdminCommercialCockpit.tsx must lazy-load ${subTab} with next/dynamic(..., { ssr: false })`
    );
  }
});

test('Fix 14 (T3-07): ErrorBoundary isolates LoginGate, AdminPortalShell, all global modals, and per-tab VocabHubView sub-tabs', () => {
  const appShellSrc = readRel('src/components/AppShell.tsx');

  // 1. LoginGate wrapped in ErrorBoundary
  assert.equal(
    /<ErrorBoundary[^>]*>[\s\S]*?<LoginGate\b[\s\S]*?<\/ErrorBoundary>/.test(appShellSrc),
    true,
    'AppShell.tsx must wrap LoginGate in <ErrorBoundary>'
  );

  // 2. AdminPortalShell wrapped in ErrorBoundary
  assert.equal(
    /<ErrorBoundary[^>]*>[\s\S]*?<AdminPortalShell\b[\s\S]*?<\/ErrorBoundary>/.test(appShellSrc),
    true,
    'AppShell.tsx must wrap AdminPortalShell in <ErrorBoundary>'
  );

  // 3. Global modals/overlays individually isolated in ErrorBoundary
  for (const modalComponent of [
    'CommandPalette',
    'WordLookupPopover',
    'OnboardingWizard',
    'QuickHelpModal',
    'AccountProfileModal',
    'GuidedTourOverlay',
    'UpdateNoticeModal',
  ]) {
    const modalPattern = new RegExp(
      `<ErrorBoundary[^>]*>[\\s\\S]*?<${modalComponent}\\b[\\s\\S]*?<\\/ErrorBoundary>`
    );
    assert.equal(
      modalPattern.test(appShellSrc),
      true,
      `AppShell.tsx must isolate global modal <${modalComponent}> inside <ErrorBoundary>`
    );
  }

  // 4. AppShell main content ErrorBoundary keys directly on activeTab (NOT shared 'vocab' string)
  assert.equal(
    appShellSrc.includes("key={isVocabTab ? 'vocab' : activeTab}"),
    false,
    'AppShell.tsx must not reuse a single "vocab" ErrorBoundary key across all 6 vocab sub-tabs'
  );
  assert.equal(
    /<ErrorBoundary\s+key=\{activeTab\}/.test(appShellSrc),
    true,
    'AppShell.tsx must key main content ErrorBoundary on activeTab'
  );

  // 5. VocabHubView wraps all 6 sub-tabs (flashcard, wordlist, quiz, spelling, game, add) + decks in per-sub-tab ErrorBoundary
  const vocabHubSrc = readRel('src/components/VocabHubView.tsx');
  assert.ok(
    vocabHubSrc.includes("import { ErrorBoundary } from './ErrorBoundary'"),
    'VocabHubView.tsx must import ErrorBoundary'
  );
  assert.equal(
    /<ErrorBoundary[\s\S]*?key=\{[\s\S]*?activeTab[\s\S]*?\}[\s\S]*?<FlashcardView\s*\/>[\s\S]*?<WordlistView\s*\/>[\s\S]*?<QuizView\s*\/>[\s\S]*?<SpellingView\s*\/>[\s\S]*?<VocabArcadeView\s*\/>[\s\S]*?<AddWordView\s*\/>[\s\S]*?<\/ErrorBoundary>/.test(
      vocabHubSrc
    ),
    true,
    'VocabHubView.tsx must wrap all 6 vocab sub-tabs inside a keyed ErrorBoundary that resets on sub-tab switch'
  );
});

test('Fix 14 (Security): CSV formula injection neutralization is preserved in commercial-shared.ts and CSV export sub-tabs', () => {
  // Runtime verification of escapeCsvCell
  assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
  assert.equal(escapeCsvCell('+1+1'), `"'+1+1"`);
  assert.equal(escapeCsvCell('-2+3'), `"'-2+3"`);
  assert.equal(escapeCsvCell('@SUM(A1:A2)'), `"'@SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('\t=1+1'), `"'\t=1+1"`);
  assert.equal(escapeCsvCell('\r+2'), `"'\r+2"`);
  assert.equal(escapeCsvCell('  =HYPERLINK("http://evil")'), `"'  =HYPERLINK(""http://evil"")"`);
  assert.equal(escapeCsvCell('learner@wordnest.vn'), '"learner@wordnest.vn"');
  assert.equal(formatShortTime(null), '—');
  assert.equal(formatShortTime('not-a-date'), '—');

  // Verify CSV export sub-tabs import & invoke escapeCsvCell
  const couponsSrc = readRel('src/components/admin/commercial/CommercialCouponsTab.tsx');
  const waitlistSrc = readRel('src/components/admin/commercial/CommercialWaitlistTab.tsx');
  assert.ok(couponsSrc.includes('escapeCsvCell'), 'CommercialCouponsTab must use escapeCsvCell');
  assert.ok(waitlistSrc.includes('escapeCsvCell'), 'CommercialWaitlistTab must use escapeCsvCell');
});

test('Fix 14 (E2E Stability): Critical data-testid anchors remain intact across modular auth & shell files', () => {
  const authBundle = [
    readRel('src/components/LoginGate.tsx'),
    readRel('src/components/auth/LoginPasswordForm.tsx'),
    readRel('src/components/auth/RegisterOtpForm.tsx'),
    readRel('src/components/auth/ForgotPasswordOtpForm.tsx'),
    readRel('src/components/auth/TwoFactorVerifyForm.tsx'),
  ].join('\n');

  for (const testId of [
    'login-gate',
    'auth-tab-login',
    'auth-tab-register',
    'auth-tab-forgot',
    'login-form',
    'wn-login-username',
    'wn-login-password',
    'login-submit-btn',
    'register-form',
    'register-email-input',
    'register-send-otp-btn',
    'forgot-form',
    'admin-2fa-step',
    'auth-error-banner',
    'auth-success-banner',
  ]) {
    assert.equal(
      authBundle.includes(testId),
      true,
      `Auth module bundle missing critical selector/testid: ${testId}`
    );
  }

  const adminBundle = [
    readRel('src/components/AdminPortalShell.tsx'),
    readRel('src/components/admin/AdminShellChrome.tsx'),
    readRel('src/components/admin/tabs/AdminOverviewTab.tsx'),
    readRel('src/components/admin/tabs/AdminUsersTab.tsx'),
    readRel('src/components/admin/tabs/AdminAiKeysTab.tsx'),
    readRel('src/components/admin/tabs/AdminTelemetryTab.tsx'),
    readRel('src/components/admin/tabs/AdminDatabaseTab.tsx'),
    readRel('src/components/admin/tabs/AdminSystemTab.tsx'),
  ].join('\n');

  for (const testId of [
    'admin-portal',
    'admin-2fa-header-btn',
    'admin-user-search',
    'admin-ai-keys-panel',
    'admin-telemetry-section',
    'admin-json-editor',
    'admin-system-settings',
  ]) {
    assert.equal(
      adminBundle.includes(testId),
      true,
      `Admin module bundle missing critical testid: ${testId}`
    );
  }

  // Ensure zero `any` or `@ts-ignore` introduced in newly created modular files
  const newDirs = [
    path.join(SRC_ROOT, 'components', 'admin', 'tabs'),
    path.join(SRC_ROOT, 'components', 'admin', 'commercial'),
    path.join(SRC_ROOT, 'components', 'auth'),
    path.join(SRC_ROOT, 'components', 'shell'),
  ];
  for (const dir of newDirs) {
    for (const file of fs.readdirSync(dir)) {
      const content = fs.readFileSync(path.join(dir, file), 'utf8');
      assert.equal(
        /@ts-ignore|@ts-nocheck/.test(content),
        false,
        `Forbidden @ts-ignore/@ts-nocheck in ${path.join(dir, file)}`
      );
      assert.equal(
        /:\s*any\b|\bas\s+any\b/.test(content),
        false,
        `Forbidden explicit any in ${path.join(dir, file)}`
      );
    }
  }
});
