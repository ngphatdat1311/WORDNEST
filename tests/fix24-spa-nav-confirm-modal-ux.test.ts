import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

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
    if (url.startsWith('file://') && url.endsWith('.ts') && url.includes('/src/lib/')) {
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

const spaUrlMod = (await import(
  pathToFileURL(path.join(SRC_ROOT, 'lib/spa-url-state.ts')).href
)) as typeof import('../src/lib/spa-url-state.ts');

const focusTrapMod = (await import(
  pathToFileURL(path.join(SRC_ROOT, 'lib/use-focus-trap.ts')).href
)) as typeof import('../src/lib/use-focus-trap.ts');

const entitlementsMod = (await import(
  pathToFileURL(path.join(SRC_ROOT, 'lib/plan-entitlements.ts')).href
)) as typeof import('../src/lib/plan-entitlements.ts');

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. T3-04 — SPA URL state helper & /?tab=admin blank-screen prevention
// ═══════════════════════════════════════════════════════════════════════════

test('T3-04 — spa-url-state parses & sanitizes tab, shelf, paper, mode, section=decks, and blocks ?tab=admin when !allowAdmin', () => {
  const {
    parseSpaUrlState,
    buildSpaUrl,
    sanitizeNavTab,
  } = spaUrlMod;

  // 1. Non-admin or Learner mode trying /?tab=admin -> cleanly falls back to home
  const blocked = parseSpaUrlState('?tab=admin', { allowAdmin: false });
  assert.equal(blocked.tab, 'home');
  assert.equal(blocked.wasAdminBlocked, true);

  const defaultBlocked = parseSpaUrlState('?tab=admin');
  assert.equal(defaultBlocked.tab, 'home');
  assert.equal(defaultBlocked.wasAdminBlocked, true);

  // Admin workspace explicitly allowed
  const allowed = parseSpaUrlState('?tab=admin', { allowAdmin: true });
  assert.equal(allowed.tab, 'admin');
  assert.equal(allowed.wasAdminBlocked, false);

  // Unknown tab falls back to home safely
  assert.deepEqual(sanitizeNavTab('unknown_xyz'), { tab: 'home', wasAdminBlocked: false });
  assert.deepEqual(sanitizeNavTab('vocab'), { tab: 'flashcard', wasAdminBlocked: false });

  // 2. Exam shelf & paper + mode deep links
  const examBuilder = parseSpaUrlState('?tab=exam&shelf=builder');
  assert.equal(examBuilder.tab, 'exam');
  assert.equal(examBuilder.examShelf, 'builder');
  assert.equal(examBuilder.examPaperId, null);

  const examCatalogAlias = parseSpaUrlState('?tab=exam&shelf=catalog');
  assert.equal(examCatalogAlias.examShelf, 'library');

  const examPaperMock = parseSpaUrlState('?tab=exam&paper=toeic-ai-450-t1-rc&mode=mock');
  assert.equal(examPaperMock.tab, 'exam');
  assert.equal(examPaperMock.examPaperId, 'toeic-ai-450-t1-rc');
  assert.equal(examPaperMock.examMode, 'mock');

  const examPaperPractice = parseSpaUrlState('?tab=exam&paper=toeic-ai-450-t1-lc&mode=practice');
  assert.equal(examPaperPractice.examPaperId, 'toeic-ai-450-t1-lc');
  assert.equal(examPaperPractice.examMode, 'tutor');

  // 3. VocabHub decks section & alias (?tab=vocab&section=decks or ?tab=flashcard&sub=decks)
  const vocabDecks = parseSpaUrlState('?tab=vocab&section=decks');
  assert.equal(vocabDecks.tab, 'flashcard');
  assert.equal(vocabDecks.vocabSection, 'decks');

  const vocabSubDecks = parseSpaUrlState('?tab=wordlist&sub=decks');
  assert.equal(vocabSubDecks.tab, 'wordlist');
  assert.equal(vocabSubDecks.vocabSection, 'decks');

  // 4. buildSpaUrl preserves unrelated query params and strips stale tab-specific params
  const url1 = buildSpaUrl('/', '?utm_source=zalo&tab=admin', {
    tab: 'admin',
    allowAdmin: false,
  });
  assert.equal(url1, '/?utm_source=zalo', 'Must clean ?tab=admin when !allowAdmin while keeping utm_source');

  const url2 = buildSpaUrl('/', '?utm_source=zalo&tab=exam', {
    tab: 'exam',
    examShelf: 'builder',
  });
  assert.equal(url2, '/?utm_source=zalo&tab=exam&shelf=builder');

  const url3 = buildSpaUrl('/', url2.slice(1), {
    tab: 'exam',
    examPaperId: 'toeic-ai-450-t1-rc',
    examMode: 'mock',
  });
  assert.equal(url3, '/?utm_source=zalo&tab=exam&shelf=builder&paper=toeic-ai-450-t1-rc&mode=mock');

  // Exiting paper removes paper & mode but keeps shelf
  const url4 = buildSpaUrl('/', url3.slice(1), {
    tab: 'exam',
    examPaperId: null,
  });
  assert.equal(url4, '/?utm_source=zalo&tab=exam&shelf=builder');

  // Switching from exam to vocab decks removes exam params cleanly
  const url5 = buildSpaUrl('/', url3.slice(1), {
    tab: 'flashcard',
    vocabSection: 'decks',
  });
  assert.equal(url5, '/?utm_source=zalo&tab=flashcard&section=decks');

  // Switching from vocab decks to home removes all tab & sub params, keeping utm_source
  const url6 = buildSpaUrl('/', url5.slice(1), {
    tab: 'home',
  });
  assert.equal(url6, '/?utm_source=zalo');
});

test('T3-04 — AppShell, useGlobalShortcuts, ExamView & VocabHubView wire URL sync, popstate, and ?tab=admin guard', () => {
  const appShellSrc = readSrc('src/components/AppShell.tsx');
  const shortcutsSrc = readSrc('src/components/shell/useGlobalShortcuts.ts');
  const examViewSrc = readSrc('src/components/ExamView.tsx');
  const vocabHubSrc = readSrc('src/components/VocabHubView.tsx');

  // AppShell never renders a blank canvas when activeTab === 'admin' in learner mode
  assert.match(appShellSrc, /allowAdminTab/);
  assert.match(appShellSrc, /\(activeTab === 'home' \|\| activeTab === 'admin'\) && <HomeView \/>/);

  // useGlobalShortcuts uses spa-url-state helpers & sanitizes ?tab=admin
  assert.match(shortcutsSrc, /from '@\/lib\/spa-url-state'/);
  assert.match(shortcutsSrc, /parseSpaUrlState/);
  assert.match(shortcutsSrc, /syncBrowserUrl/);
  assert.match(shortcutsSrc, /parsed\.wasAdminBlocked/);

  // ExamView syncs shelfMode + paper + mode to URL and handles popstate
  assert.match(examViewSrc, /parseSpaUrlState/);
  assert.match(examViewSrc, /syncBrowserUrl/);
  assert.match(examViewSrc, /window\.addEventListener\('popstate', onPopState\)/);
  assert.match(examViewSrc, /examPaperId/);
  assert.match(examViewSrc, /examShelf/);

  // VocabHubView syncs decksOpen to URL and handles popstate
  assert.match(vocabHubSrc, /parseSpaUrlState/);
  assert.match(vocabHubSrc, /syncBrowserUrl/);
  assert.match(vocabHubSrc, /window\.addEventListener\('popstate', onPopState\)/);
  assert.match(vocabHubSrc, /vocabSection: 'decks'/);
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. T3-05 — AccountProfileModal free fallback fix & Nested Modal Escape stack
// ═══════════════════════════════════════════════════════════════════════════

test('T3-05 — AccountProfileModal never falls back to hardcoded Gia Sư Pro / PRO / 600/600 for Free users', () => {
  const profileSrc = readSrc('src/components/AccountProfileModal.tsx');

  // Hardcoded Pro fallbacks must be completely eliminated
  assert.equal(
    profileSrc.includes('Gia Sư Pro (Bản nội bộ)'),
    false,
    'AccountProfileModal must NOT hardcode "Gia Sư Pro (Bản nội bộ)" fallback'
  );
  assert.equal(
    profileSrc.includes(': 600;'),
    false,
    'AccountProfileModal must NOT default remainingQuota to 600'
  );
  assert.equal(
    profileSrc.includes('plan?.tutorQuotaLimit ?? 600'),
    false,
    'AccountProfileModal must NOT default tutorQuotaLimit to 600'
  );
  assert.equal(
    profileSrc.includes("user.role === 'admin' ? 'ADMIN' : 'PRO'"),
    false,
    'AccountProfileModal must NOT default badgeText to PRO for learners'
  );
  assert.equal(
    profileSrc.includes('plan?.canUsePersonalKey ?? true'),
    false,
    'AccountProfileModal must NOT default canUsePersonalKey to true for free users'
  );

  // Must use resolveEffectivePlanTier + getPlanEntitlements + skeleton + error/retry state
  assert.match(profileSrc, /resolveEffectivePlanTier\(user\)/);
  assert.match(profileSrc, /getPlanEntitlements\(/);
  assert.match(profileSrc, /profile-plan-skeleton/);
  assert.match(profileSrc, /Không thể tải hạn mức AI lúc này/);
  assert.match(profileSrc, /profile-quota-retry-btn/);

  // Verify runtime entitlement resolution for a Free learner user
  const freeTier = entitlementsMod.resolveEffectivePlanTier({
    role: 'learner',
    planTier: 'free',
    planExpiresAt: null,
  });
  const freeSpec = entitlementsMod.getPlanEntitlements(freeTier);
  assert.equal(freeTier, 'free');
  assert.equal(freeSpec.badgeText, 'FREE');
  assert.equal(freeSpec.tutorQuotaLimit, 3);
  assert.equal(freeSpec.canUsePersonalGeminiKey, false);
});

test('T3-05 — Nested Escape modal stack (LIFO) closes ONLY topmost child modal and preserves parent modal', () => {
  const listeners: Array<(e: KeyboardEvent) => void> = [];
  const prevWindow = globalThis.window;

  // Minimal EventTarget shim for window capture-phase listener
  (globalThis as unknown as { window: unknown }).window = {
    addEventListener(type: string, fn: (e: KeyboardEvent) => void) {
      if (type === 'keydown') listeners.push(fn);
    },
    removeEventListener(type: string, fn: (e: KeyboardEvent) => void) {
      if (type === 'keydown') {
        const i = listeners.indexOf(fn);
        if (i !== -1) listeners.splice(i, 1);
      }
    },
  };

  try {
    let parentClosed = 0;
    let childClosed = 0;
    let stopImmediateCalled = false;
    let stopPropCalled = false;

    const unsubParent = focusTrapMod.registerModalEscapeHandler(() => {
      parentClosed += 1;
    });
    const unsubChild = focusTrapMod.registerModalEscapeHandler(() => {
      childClosed += 1;
    });

    const fireEscape = () => {
      stopImmediateCalled = false;
      stopPropCalled = false;
      const evt = {
        key: 'Escape',
        preventDefault() {},
        stopPropagation() {
          stopPropCalled = true;
        },
        stopImmediatePropagation() {
          stopImmediateCalled = true;
        },
      } as unknown as KeyboardEvent;
      for (const fn of [...listeners]) {
        fn(evt);
        if (stopImmediateCalled) break;
      }
    };

    // First Escape: ONLY child closes, parent remains open
    fireEscape();
    assert.equal(childClosed, 1, 'Topmost child modal must close on first Escape');
    assert.equal(parentClosed, 0, 'Parent modal must NOT close when child modal handles Escape');
    assert.equal(stopPropCalled, true);
    assert.equal(stopImmediateCalled, true);

    unsubChild();

    // Second Escape (after child unmounted): parent closes cleanly
    fireEscape();
    assert.equal(parentClosed, 1, 'Parent modal must close on Escape once child is closed');

    unsubParent();
    assert.equal(listeners.length, 0, 'Global Escape listener must clean up when stack empties');
  } finally {
    (globalThis as unknown as { window: unknown }).window = prevWindow;
  }

  // Verify both AccountProfileModal & BillingCheckoutModal & ConfirmDialog use useModalEscape
  const profileSrc = readSrc('src/components/AccountProfileModal.tsx');
  const billingSrc = readSrc('src/components/BillingCheckoutModal.tsx');
  const confirmSrc = readSrc('src/components/ConfirmDialog.tsx');

  assert.match(profileSrc, /useModalEscape\(open && !checkoutOpen, onClose\)/);
  assert.match(billingSrc, /useModalEscape\(open, onClose\)/);
  assert.match(confirmSrc, /useModalEscape\(open && !loading, onCancel\)/);
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. T3-06 — BillingCheckoutModal sync & reset on reopen
// ═══════════════════════════════════════════════════════════════════════════

test('T3-06 — BillingCheckoutModal syncs initialTab/initialSku and resets transient order/error/success state on reopen', () => {
  const billingSrc = readSrc('src/components/BillingCheckoutModal.tsx');

  assert.match(billingSrc, /setTab\(initialTab\)/);
  assert.match(billingSrc, /setSelectedSku\(initialSku\)/);
  assert.match(billingSrc, /setActiveOrder\(null\)/);
  assert.match(billingSrc, /setError\(null\)/);
  assert.match(billingSrc, /setPaidSuccess\(null\)/);
  assert.match(billingSrc, /setLoading\(false\)/);
  assert.match(billingSrc, /setRedeemingClub\(false\)/);
  assert.match(billingSrc, /setCouponCode\(''\)/);
  assert.match(billingSrc, /setClubCode\(''\)/);
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. T3-03 & T3-08 — ConfirmDialog wiring across ExamStudio, Admin & WordlistView
// ═══════════════════════════════════════════════════════════════════════════

test('T3-08 — ConfirmDialog uses createPortal, role="alertdialog", >=40px tap targets, variants, and LIFO Escape', () => {
  const confirmSrc = readSrc('src/components/ConfirmDialog.tsx');

  assert.match(confirmSrc, /createPortal\([\s\S]*document\.body\s*\)/);
  assert.match(confirmSrc, /role="alertdialog"/);
  assert.match(confirmSrc, /aria-modal="true"/);
  assert.match(confirmSrc, /'danger' \| 'warning' \| 'primary'/);
  assert.match(confirmSrc, /min-h-\[40px\]/);
  assert.match(confirmSrc, /useModalEscape/);
  assert.match(confirmSrc, /useDialogA11y/);
});

test('T3-03 — ExamStudio confirms before submitting and before leaving an active Mock Exam (+ beforeunload)', () => {
  const studioSrc = readSrc('src/components/exam/ExamStudio.tsx');
  const modalsSrc = readSrc('src/components/exam/studio/ExamStudioModals.tsx');

  assert.match(modalsSrc, /import \{ ConfirmDialog \} from '\.\.\/\.\.\/ConfirmDialog'/);
  assert.match(modalsSrc, /exam-submit-confirm-dialog/);
  assert.match(modalsSrc, /Tiếp tục làm bài/);
  assert.match(modalsSrc, /Xác nhận nộp bài/);
  assert.match(modalsSrc, /câu trống/);
  assert.match(modalsSrc, /exam-leave-mock-confirm-dialog/);
  assert.match(modalsSrc, /Thoát phòng thi thử/);
  assert.match(studioSrc, /<ExamStudioModals\b/);
  assert.match(studioSrc, /window\.addEventListener\('beforeunload', onBeforeUnload\)/);
  assert.match(studioSrc, /window\.removeEventListener\('beforeunload', onBeforeUnload\)/);
});

test('T3-08 — CommercialRevenueTab confirms before approving orders and manual plan grants/downgrades, and WordlistView confirms before deleting folders', () => {
  const revenueSrc = readSrc('src/components/admin/commercial/CommercialRevenueTab.tsx');
  const wordlistSrc = readSrc('src/components/WordlistView.tsx');

  // Admin CommercialRevenueTab
  assert.match(revenueSrc, /import \{ ConfirmDialog \} from '\.\.\/\.\.\/ConfirmDialog'/);
  assert.match(revenueSrc, /admin-approve-order-confirm-dialog/);
  assert.match(revenueSrc, /Xác nhận duyệt mở gói/);
  assert.match(revenueSrc, /admin-manual-grant-confirm-dialog/);
  assert.match(revenueSrc, /Xác nhận hạ về Trải Nghiệm/);
  assert.match(revenueSrc, /setPendingApproveOrder\(ord\)/);
  assert.match(revenueSrc, /setPendingManualGrant\(/);

  // WordlistView folder deletion confirmation (never deletes folder directly on first click)
  assert.match(wordlistSrc, /import \{ ConfirmDialog \} from '\.\/ConfirmDialog'/);
  assert.match(wordlistSrc, /wordlist-delete-folder-confirm-dialog/);
  assert.match(wordlistSrc, /setDeletingFolder\(activeFolder\)/);
  assert.match(wordlistSrc, /setDeletingFolder\(f\)/);
  assert.equal(
    /onClick=\{\(\) => \{\s*deleteFolderSoft\(/.test(wordlistSrc),
    false,
    'WordlistView must NOT call deleteFolderSoft directly inside button onClick without ConfirmDialog'
  );
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. T3-10 — Skeleton Loading UI replaces blank Loader2 spinners
// ═══════════════════════════════════════════════════════════════════════════

test('T3-10 — LoadingSkeleton replaces blank Loader2 dynamic fallbacks in AppShell, ExamView, VocabHubView & AdminCommercialCockpit', () => {
  const skeletonSrc = readSrc('src/components/LoadingSkeleton.tsx');
  const appShellSrc = readSrc('src/components/AppShell.tsx');
  const examViewSrc = readSrc('src/components/ExamView.tsx');
  const vocabHubSrc = readSrc('src/components/VocabHubView.tsx');
  const cockpitSrc = readSrc('src/components/admin/AdminCommercialCockpit.tsx');

  assert.match(skeletonSrc, /export function PageViewSkeleton/);
  assert.match(skeletonSrc, /export function ExamWorkspaceSkeleton/);
  assert.match(skeletonSrc, /export function VocabHubSkeleton/);
  assert.match(skeletonSrc, /export function AdminCockpitSkeleton/);
  assert.match(skeletonSrc, /animate-pulse/);

  assert.match(appShellSrc, /PageViewSkeleton/);
  assert.match(appShellSrc, /ExamWorkspaceSkeleton/);
  assert.match(appShellSrc, /VocabHubSkeleton/);
  assert.match(appShellSrc, /AdminCockpitSkeleton/);
  assert.equal(appShellSrc.includes('TabLoadingFallback'), false);

  assert.match(examViewSrc, /ExamWorkspaceSkeleton/);
  assert.equal(examViewSrc.includes('StudioLoadingFallback'), false);

  assert.match(vocabHubSrc, /VocabHubSkeleton/);
  assert.equal(vocabHubSrc.includes('SubViewLoading'), false);

  assert.match(cockpitSrc, /AdminCockpitSkeleton/);
  assert.equal(cockpitSrc.includes('SubTabLoading'), false);
});
