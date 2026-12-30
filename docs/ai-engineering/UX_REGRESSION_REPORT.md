# WORDNEST — UX & Cross-Platform Regression Report (Prompt 7/10)

**Date:** 2026-12-30
**Status:** **PASS**

---

## 1. Issue Register & Implemented Fixes (`UX-001` .. `UX-014`)

| ID | Priority | Category | Files Modified | Status |
|---|---|---|---|---|
| `UX-001` | P1 | Accessibility (WCAG 2.4.7) | `src/app/globals.css` | **FIXED** — Unlayered `:focus-visible` rule restores keyboard focus ring across 80+ inputs using Tailwind v4 `outline-none` |
| `UX-002` | P1 | Navigation / Account Isolation | `src/components/AppShell.tsx`, `src/components/shell/useCloudAuthSync.ts` | **FIXED** — Resets transient shell/modal/tour/chat UI states on `authenticatedUserId` change & always resets `activeTab` to `'home'` on logout |
| `UX-003` | P1 | Role-Based Mobile Nav | `src/components/AppShell.tsx`, `src/components/shell/AppShellNavigation.tsx` | **FIXED** — Added role-gated `/giao-vien` (`Lớp học / CLB`) link to Mobile "Thêm" bottom sheet for `teacher`/`club_leader`/`admin` |
| `UX-004` | P1 | Dark-Mode Contrast (WCAG 1.4.3) | `src/app/globals.css`, `src/components/exam/InlineAnswerDock.tsx` | **FIXED** — Added `--teal-text` light-paper override, replaced hardcoded `bg-white`/`#374151`/`#E5E7EB` with tokens, tuned 4 Dark/Admin tokens to `>= 4.5:1` |
| `UX-005` | P1 | Form Accessibility (WCAG 1.3.1/4.1.2) | `src/components/AccountProfileModal.tsx` | **FIXED** — Added `aria-label` to 3 password fields + `role="alert"` / `role="status"` & `var(--red-text)` on feedback |
| `UX-006` | P1 | TOEIC Exam Resilience | `src/components/exam/studio/useExamPaperResources.ts`, `src/components/exam/ExamStudio.tsx`, `src/components/exam/studio/ExamReturnToDraftBanner.tsx` | **FIXED** — Added `latexError` + `retryLatex()` + `ExamPaperStatusCard`; stopped falling back to empty `PdfExamViewer` when `!hasPdfSource` |
| `UX-007` | P1 | Flashcard Keyboard A11y | `src/components/FlashcardView.tsx` | **FIXED** — Added `e.stopPropagation()` + `role="button"` guard so Tab + `Enter`/`Space` flips once instead of double-toggling |
| `UX-008` | P1 | PWA Offline Launch | `public/sw.js` | **FIXED** — Precaches anonymous `'/?app=1'` (`credentials: 'omit'`), preserves it on logout cache clear, and prefers `'/?app=1'` on offline fallback |
| `UX-009` | P1 | Electron Desktop Resilience | `electron/window.js`, `electron/main.js` | **FIXED** — Added `computeInitialWindowBounds` display clamping, `did-fail-load`/`render-process-gone` recovery, and Win/Linux `Ctrl+R`/`F5` reload shortcuts |
| `UX-010` | P2 | Landmarks & Skip-to-Content | `src/components/AppShell.tsx`, `src/components/AdminPortalShell.tsx`, `src/components/LoginGate.tsx` | **FIXED** — Added Skip-to-Content links (`#main-content`), `<main id="main-content">`, and semantic `<header>`/`<main>`/`<footer>` on `LoginGate` |
| `UX-011` | P2 | Mobile Responsive (`320px–390px`) | `InlineAnswerDock.tsx`, `SpeakingWritingStudio.tsx`, `HomeView.tsx`, `DictationTypingArea.tsx`, `AppShellNavigation.tsx` | **FIXED** — Resolved overflow/clipping on audio bar, S&W 3-tab bar, Streak Freeze popover, dictation `ch` inputs, and Mobile "More" sheet height |
| `UX-012` | P2 | Modal & Admin Drawer A11y | `src/components/AdminPortalShell.tsx`, `src/components/ui/Modal.tsx`, `src/components/admin/AdminGlobalSearchModal.tsx` | **FIXED** — Mobile drawer dialog A11y + Escape + `44px` trigger + section persistence; `Modal.tsx` LIFO Escape; `AdminGlobalSearchModal` focus trap |
| `UX-013` | P2 | Compatibility & Input Guards | `src/components/DictationView.tsx`, `src/components/exam/WordPaperEditor.tsx` | **FIXED** — Safari `< 17.4` timeout via shared `combineAbortSignals`/`createTimeoutAbortSignal`; `isContentEditable` guard in `WordPaperEditor` |
| `UX-014` | P2 | Multi-Viewport E2E | `scripts/e2e-verify.mjs` | **FIXED** — Expanded E2E to all 7 viewports (`320`–`1920`), added Mobile Exam overflow check, and read app version dynamically from `package.json` |

---

## 2. Automated Regression Tests Added

- **`tests/p7-ux-cross-platform.test.ts` (4/4 PASS):**
  1. `UX-009`: `computeInitialWindowBounds` clamping (`1366×728`, `1024×640`, `1920×1040`, `null`).
  2. `UX-009`: `createMainWindow` `did-fail-load` / `render-process-gone` recovery, benign `-3` ignore, and Linux/Windows `F5`/`Ctrl+Shift+R` reload shortcuts.
  3. `UX-008`: `public/sw.js` anonymous `'/?app=1'` precache, logout preservation, and offline fallback.
  4. `UX-001/004/005/007/012`: Unlayered `:focus-visible`, WCAG AA contrast tokens, `FlashcardView` `stopPropagation()`, `Modal` LIFO `useModalEscape`, and `AccountProfileModal` password `aria-label`s.

---

## 3. Full Regression Gate Results (Post-Final-Edit)

| Gate | Command | Exit Code | Result |
|---|---|---|---|
| TypeScript (App) | `npx tsc --noEmit` | `0` | **PASS** (0 errors) |
| TypeScript (Worker) | `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit` | `0` | **PASS** (0 errors) |
| ESLint | `npm run lint` | `0` | **PASS** (0 errors, 0 warnings) |
| Unit & Integration Tests | `npm test` | `0` | **PASS** (**844/844**, 117 suites, 0 failed, 0 skipped) |
| Commercial Cleanliness | `npm run verify:commercial` | `0` | **PASS** (24 exclusive exams, 22 whitelisted assets, 0 leaks) |
| TOEIC Validity | `npm run verify:toeic` | `0` | **PASS** (24/24 exams, 0 HardFail, 0 Warn) |
| Prod Preflight | `npm run preflight:prod` | `0` | **PASS** (5/5 checks) |
| Commercial Build | `npm run build:commercial` | `0` | **PASS** (75/75 static pages, 133 chunks clean) |
| Electron Packaging Prep | `npm run build:electron` | `0` | **PASS** (2,679 standalone files scanned, 0 leaks) |
| Multi-Viewport Playwright E2E | `COMMERCIAL_BUILD=true NEXT_PUBLIC_COMMERCIAL_BUILD=true npm run test:e2e` | `0` | **PASS** (**11/11** suites across 7 viewports `320×700`..`1920×1080`, 0 page errors, 0 console errors) |

---

## 4. Known Limitations & Deferred P3 Items

- No visual pixel-diff screenshot baseline exists in the repository yet (verified via live Playwright DOM/layout/overflow/error assertions across 7 viewports; no fabricated visual baseline created).
- Deferred P3 polish: PWA `beforeinstallprompt` / SW update reload toast, WAI-ARIA APG roving arrow-key tablist focus, migrating 25+ hand-rolled modals onto `src/components/ui/Modal.tsx`, Electron bounds persistence, and dedicated Playwright `_electron.launch` CI smoke test.
