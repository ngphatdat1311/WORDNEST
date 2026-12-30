# WORDNEST — UX/UI, Design System, Navigation & Accessibility Audit (Prompt 7/10)

**Audit Date:** 2026-12-30
**Scope:** Global UX/UI, Design System Consistency, Navigation & Information Architecture, Learning Experience UX, and Accessibility (WCAG 2.2 AA) across `src/app/` and `src/components/`. (`wordnest-social-*` strictly untouched.)

---

## 1. Global UX/UI Audit Summary

| Area | Route / Entry | Primary Action & Clarity | Loading / Empty / Error States | Key Findings |
|---|---|---|---|---|
| Public Landing & Pricing | `/gioi-thieu`, `/bang-gia`, `/huong-dan`, legal pages | Clear CTA, pricing tiers locked to Plan 1 SSOT | Static prerendered, zero hydration issues | Verified clean across Desktop & Mobile; Skip-to-Content target available |
| Authentication | `LoginGate.tsx` | Clear tab switcher (Login / Register / Forgot) | Explicit OTP & error feedback | **Fixed `UX-010`**: converted top/main/footer `<div>` wrappers to semantic `<header>`, `<main id="main-content">`, `<footer>` |
| Learner Shell & Navigation | `AppShell.tsx`, `AppShellNavigation.tsx`, `useCloudAuthSync.ts` | Clear 5-item mobile bottom nav + desktop sidebar | Hydrated splash + offline banner | **Fixed `UX-002`** (account-switch UI state leak), **Fixed `UX-003`** (mobile `/giao-vien` link for Teachers/Club Leaders), **Fixed `UX-010`** (Skip-to-Content `#main-content`), **Fixed `UX-011`** (`max-h-[85dvh]` scroll on Mobile "Thêm" sheet) |
| TOEIC Exam Studio | `ExamStudio.tsx`, `useExamPaperResources.ts`, `InlineAnswerDock.tsx`, `WordPaperEditor.tsx` | Clear paper/OMR/Tutor panes | Loading + error recovery | **Fixed `UX-004`** (dark-mode contrast in `InlineAnswerDock`), **Fixed `UX-006`** (`.tex` error/retry state without dead-end empty PDF viewer), **Fixed `UX-011`** (audio bar `overflow-x-auto`), **Fixed `UX-013`** (`isContentEditable` shortcut guard) |
| Vocabulary & FSRS v5 | `VocabHubView.tsx`, `FlashcardView.tsx`, `QuizView.tsx`, `SpellingView.tsx` | Clear FSRS flip/rate & practice tabs | Explicit empty/done states | **Fixed `UX-007`** (Tab-focus + `Enter`/`Space` double-flip cancel-out in `FlashcardView.tsx`) |
| Listening / Dictation | `DictationView.tsx`, `DictationTypingArea.tsx` | Clear inline word slots + replay controls | Explicit progress & error recovery | **Fixed `UX-011`** (`maxWidth: '100%'` on dynamic `ch` inputs), **Fixed `UX-013`** (Safari < 17.4 timeout via shared `combineAbortSignals`/`createTimeoutAbortSignal`) |
| Speaking & Writing | `SpeakingWritingStudio.tsx` | Clear 3-tab switcher | Explicit grading/history states | **Fixed `UX-011`** (`max-w-full overflow-x-auto` on 3-tab switcher for `320px–360px`) |
| Home Dashboard | `HomeView.tsx` | Clear daily goal + streak + next action | Explicit empty states | **Fixed `UX-011`** (`left-0 sm:left-auto sm:right-0` on Streak Freeze popover so it never clips left at `320px`) |
| Account / Profile | `AccountProfileModal.tsx` | Clear profile, plan, devices, password sections | Explicit feedback messages | **Fixed `UX-005`** (`aria-label` on 3 password inputs + `role="alert"` & `var(--red-text)` on error feedback) |
| Admin & Teacher Portals | `AdminPortalShell.tsx`, `AdminGlobalSearchModal.tsx`, `TeacherClubPortal.tsx`, `Modal.tsx` | Role-gated, clean data tables | Honest error/retry states (Prompt 6) | **Fixed `UX-012`** (mobile drawer `role="dialog"` + `useDialogA11y` + `useModalEscape` + `44px` trigger + `sessionStorage` section persistence; `Modal.tsx` LIFO `useModalEscape`; `AdminGlobalSearchModal` `useDialogA11y`) |

---

## 2. Design System Consistency

- **Strengths:** Unified CSS variable system (`src/app/globals.css`) with Light/Dark themes, Zone tokens (`study`, `exam`, `analytics`, `admin`), FOUC-free inline theme script, and `prefers-reduced-motion: reduce` support across CSS and Framer Motion.
- **Defects Resolved:**
  - **`UX-001`:** Moved `:where(a, button, input, select, textarea, [tabindex]):focus-visible` unlayered in `src/app/globals.css` so Tailwind v4 `@layer utilities` (`outline-none`) no longer suppresses keyboard focus indicators on 80+ inputs.
  - **`UX-004`:** Added `--teal-text: #0F766E` / `--teal-soft: #E6F7F5` to `[data-theme="dark"] [data-paper-surface="light|sepia"]`, replaced hardcoded `bg-white` / `#374151` / `#E5E7EB` in `InlineAnswerDock.tsx` with semantic tokens, and tuned 4 dark/admin tokens to meet WCAG AA `>= 4.5:1`:
    - Dark `--accent-hover`: `#A8763C` (3.95:1) → `#83592B` (5.68:1 with `#FFFFFF`)
    - Dark `--amber`: `#B4690E` (4.23:1) → `#9C5708` (5.38:1 with `#FFFFFF`)
    - Admin Light `--text3`: `#71717A` (4.43:1) → `#66666F` (5.16:1 on `#F4F5F7`)
    - Admin Dark `--text3`: `#7E8088` (4.38:1) → `#8B8E98` (5.39:1 on `#191B1F`)

---

## 3. Navigation & Information Architecture

- **Cross-Account State Isolation (`UX-002`):** `AppShell.tsx` now resets all transient local UI state (`accountModalOpen`, `onboardingDismissed`, `onboardingForcedOpen`, `onboardingInitialMode`, `paletteOpen`, `quickHelpOpen`, `activeTourId`, `quickLookupWord`, `chatUnreadCount`, `chatThreadActive`, `bannerDismissedKey`, `lastStudyTabRef`) whenever `authenticatedUserId` transitions on logout or account switch. `useCloudAuthSync.ts` always resets `activeTab` to `'home'` on logout.
- **Role-Based Mobile Navigation (`UX-003`):** Teachers, Club Leaders, and Admins now see a role-gated `Lớp học / CLB` (`/giao-vien`) entry inside the Mobile "Thêm" bottom sheet (`MobileBottomNav`), closing the `< 1024px` navigation dead-end.
- **Admin Refresh Persistence (`UX-012`):** `AdminPortalShell` persists active `section` in `sessionStorage` (`wn_admin_section_v1`, RBAC-validated on read) so page refresh preserves the current Admin section.

---

## 4. Accessibility (WCAG 2.2 AA)

- **Keyboard Focus Visibility (2.4.7):** Restored across all 80+ inputs/selects/textareas via unlayered `:focus-visible` (`UX-001`).
- **Bypass Blocks (2.4.1) & Landmarks (1.3.1):** Added Skip-to-Content links (`#main-content`) and `<main id="main-content" tabIndex={-1}>` in `AppShell`, `AdminPortalShell`, and `LoginGate` (plus semantic `<header>`/`<footer>` on `LoginGate`) (`UX-010`).
- **Contrast (1.4.3):** Resolved dark-mode paper and Admin zone contrast shortfalls (`UX-004`).
- **Form Labels & Error Announcements (1.3.1 / 3.3.2 / 4.1.2):** Added explicit `aria-label` on password fields and `role="alert"` / `role="status"` feedback in `AccountProfileModal` (`UX-005`).
- **Dialog & Keyboard Interactions (2.1.1 / 2.1.2):** Fixed `FlashcardView` double-flip on Tab + `Enter`/`Space` (`UX-007`), upgraded `Modal.tsx` to LIFO `useModalEscape`, added `useDialogA11y` to `AdminGlobalSearchModal` and `AdminPortalShell` mobile drawer (`UX-012`).
- **Deferred (P3):** WAI-ARIA APG roving `ArrowLeft`/`ArrowRight` tablist focus (`PageTabs`, `LoginGate`, `AccountProfileModal`), migrating 25+ hand-rolled modals onto `src/components/ui/Modal.tsx`, and replacing remaining minor `rgba(...)` status borders with semantic tokens.
