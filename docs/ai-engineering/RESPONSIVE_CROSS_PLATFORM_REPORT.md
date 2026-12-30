# WORDNEST — Responsive & Cross-Platform Experience Report (Prompt 7/10)

**Verification Date:** 2026-12-30
**Platforms Covered:** Web Desktop, Web Mobile & Tablet (`320px–1920px`), PWA (`manifest.json` + `public/sw.js`), Electron Desktop (`electron/window.js` + `electron/main.js`).

---

## 1. Responsive Breakpoint Matrix (Live Playwright Chromium Verification)

Executed via `COMMERCIAL_BUILD=true NEXT_PUBLIC_COMMERCIAL_BUILD=true npm run test:e2e` against `.next/standalone/server.js`:

| Viewport | Device Class | Flows Verified | Horizontal Overflow | Console / Page Errors | Status |
|---|---|---|---|---|---|
| `320×700` | Compact Mobile | Authenticated Workspace | `0px` | `0 / 0` | **PASS** |
| `360×800` | Standard Android | Authenticated Workspace | `0px` | `0 / 0` | **PASS** |
| `390×844` | Modern iOS / Android | Public Pages (6 routes), Billing Portal Modal, Workspace Home, Workspace Exam, Mobile "More" Sheet, Theme Toggle | `0px` | `0 / 0` | **PASS** |
| `768×1024` | Tablet Portrait | Authenticated Workspace | `0px` | `0 / 0` | **PASS** |
| `1024×768` | Tablet Landscape / Small Laptop | Authenticated Workspace | `0px` | `0 / 0` | **PASS** |
| `1440×900` | Standard Desktop | All 11 E2E Suites (Public, Auth, Admin, Onboarding, Vocab/FSRS, Dictation, TOEIC RC Exam, Progress, Journey, Chat/Modals) | `0px` | `0 / 0` | **PASS** |
| `1920×1080` | Wide Desktop | Authenticated Workspace | `0px` | `0 / 0` | **PASS** |

### Responsive Overflow & Mobile Polish Fixes Implemented (`UX-011`)
- `src/components/exam/InlineAnswerDock.tsx`: Added `overflow-x-auto` containment on the single-row Listening audio bar so `320px–360px` screens never trigger document-level horizontal overflow.
- `src/components/exam/SpeakingWritingStudio.tsx`: Added `max-w-full overflow-x-auto` to the 3-tab switcher (`Speaking / Writing / Lịch sử`).
- `src/components/HomeView.tsx`: Anchored `streak-freeze-popover` with `left-0 sm:left-auto sm:right-0` so it stays inside the viewport at `320px` when the header row wraps.
- `src/components/dictation/studio/DictationTypingArea.tsx`: Added `maxWidth: '100%'` alongside dynamic `width: ${widthCh}ch` inputs in both `blanks` and `full` dictation modes.
- `src/components/shell/AppShellNavigation.tsx`: Added `max-h-[85dvh] overflow-y-auto` on `mobile-more-nav-sheet` for short/landscape mobile screens.
- `src/components/AdminPortalShell.tsx`: Enlarged mobile drawer toggle button to `44×44px` (`w-11 h-11 min-w-[44px] min-h-[44px]`) with `aria-expanded` and `overflow-y-auto` on the drawer.

---

## 2. PWA Experience Audit & Hardening (`UX-008`)

- **Verified Healthy:** Valid `public/manifest.json` (`start_url: "/?app=1"`, `display: "standalone"`, 3 shortcuts, all 6 icon files verified on disk), `Cache-Control: no-cache, no-store, must-revalidate` on `/sw.js`, strict exclusion of `/api/*` and paid/gated exam assets from SW cache, and accessible `OfflineStatusBanner`.
- **Fixed (`UX-008` — `public/sw.js`):**
  - Precaches `'/?app=1'` (matching `manifest.json` `start_url`) using `credentials: 'omit'` so the cached shell is strictly anonymous (zero user PII).
  - Preserves the anonymous `'/?app=1'` app shell during `CLEAR_USER_CACHES` on logout while still purging all user-specific/dynamic caches.
  - Offline navigation falls back to cached `'/?app=1'` first (then `'/'`), preventing installed PWAs from serving the unauthenticated marketing page or plain-text HTTP 503 after logout.
- **Deferred (P3):** Custom `beforeinstallprompt` / iOS A2HS install CTA and Web SW update-available reload toast.

---

## 3. Electron Desktop Experience Audit & Hardening (`UX-009`)

- **Verified Healthy:** Renderer isolation (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webviewTag: false`), fail-closed IPC origin checks, deny-by-default session permissions, safe external link opening (`setWindowOpenHandler` / `will-navigate` / `will-redirect`), single-instance focus restore, macOS `activate` recovery, and graceful shutdown vault/storage flush.
- **Fixed (`UX-009` — `electron/window.js`, `electron/main.js`):**
  - Added `computeInitialWindowBounds(workAreaSize)` to clamp the default `1240×840` window to `screen.getPrimaryDisplay().workAreaSize - 32` (never overflowing `1366×768` or `1280×720` student laptops while preserving `480×620` minimums).
  - Added `did-fail-load` (ignoring benign `ERR_ABORTED` `-3`), `render-process-gone` (ignoring `clean-exit`), and `win.loadURL().catch()` recovery: reveals hidden window, retries once after 600ms, and surfaces a clear Vietnamese `dialog.showErrorBox` on repeated failure instead of leaving a hidden zombie process.
  - Added `F5`, `Ctrl+R`, and `Ctrl+Shift+R` reload shortcuts on Windows/Linux (`before-input-event`) for parity with macOS native menu roles.
- **Deferred (P3):** Persisting user-resized window bounds across sessions and adding a dedicated Playwright `_electron.launch` CI smoke test.
