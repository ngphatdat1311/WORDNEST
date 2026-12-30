# WORDNEST v3.4.0 — Engineering Completion Dossier (Prompts 1–10)

**Date:** 2026-12-30
**Repository:** `/home/nguyendat/.gemini/antigravity/scratch/WORDNEST`
**Branch / Base Commit:** `main` @ `b184673504a83dd5de6e1051c95de06c769501cd` (`b184673`)
**Engineering Roadmap Status:** **COMPLETE (Prompts 1–10)**
**Production Launch Verdict:** **CONDITIONAL GO** *(Engineering & local/sandbox validation complete; production deployment & Owner-gated infrastructure checks remain for Owner execution).*

---

## 1. Ten-Prompt Engineering Roadmap Completion Matrix

| Prompt | Scope | Main Deliverables | New Regression Tests | Verification Evidence | Status |
| :---: | :--- | :--- | :---: | :--- | :---: |
| **1** | Full Project Audit & Foundation | `.agents/` rules/workflows, `SYSTEM_MAP.md`, `AUDIT_REPORT.md`, `SECURITY_REPORT.md`, `WN-001`..`WN-017` | `tests/autonomous-completion-fixes.test.ts` (9) | `812/812` tests, `11/11` E2E, all builds PASS | **DONE** |
| **2** | Architecture & Foundation Hardening | `ARCH-001`..`ARCH-019`, `0015_query_indexes.sql`, `ARCHITECTURE_REVIEW.md`, `TECHNICAL_DEBT_REGISTER.md`, `ARCHITECTURE_DECISIONS.md` | `tests/p2-architecture-hardening.test.ts` (8) | `820/820` tests, `11/11` E2E PASS | **DONE** |
| **3** | Core Learning Engine QA | `LEARN-001`..`LEARN-008`, `LEARN-010`..`LEARN-013` (`LEARN-009` unused numbering gap), `CORE_LEARNING_ENGINE_REVIEW.md`, `LEARNING_DATA_INTEGRITY_REPORT.md`, `FSRS_VERIFICATION_REPORT.md` | `tests/p3-core-learning-engine.test.ts` (5) | `825/825` tests, `11/11` E2E PASS | **DONE** |
| **4** | AI Tutor & Listening Ecosystem | `AI-001`..`AI-012`, `LST-001`..`LST-007`, `AI_TUTOR_AUDIT.md`, `LISTENING_ECOSYSTEM_REVIEW.md`, `AI_LISTENING_TEST_REPORT.md` | `tests/p4-ai-tutor-listening.test.ts` (6) | `831/831` tests, `11/11` E2E PASS | **DONE** |
| **5** | Business, PayOS & Entitlements | `BILL-001`..`BILL-009`, `BUSINESS_COMMERCIAL_AUDIT.md`, `PAYOS_BILLING_REVIEW.md`, `ENTITLEMENT_INTEGRITY_REPORT.md` | `tests/p5-commercial-billing-entitlement.test.ts` (5) | `836/836` tests, `11/11` E2E PASS | **DONE** |
| **6** | Admin & Teacher Operational Control | `ADM-001`..`ADM-009`, `TCH-001`..`TCH-004`, `ADMIN_PORTAL_AUDIT.md`, `OPERATIONAL_CONTROL_REVIEW.md`, `TEACHER_PORTAL_AUDIT.md` | `tests/p6-admin-teacher-ops.test.ts` (4) | `840/840` tests, `11/11` E2E PASS | **DONE** |
| **7** | UX/UI, Accessibility & Cross-Platform | `UX-001`..`UX-014`, `UX_UI_AUDIT.md`, `RESPONSIVE_CROSS_PLATFORM_REPORT.md`, `UX_REGRESSION_REPORT.md` | `tests/p7-ux-cross-platform.test.ts` (4) | `844/844` tests, `11/11` E2E across 7 viewports PASS | **DONE** |
| **8** | Security & Performance Hardening | `SEC-001`..`SEC-007`, `PERF-001`..`PERF-004`, `src/lib/safe-api-error.server.ts`, `SECURITY_AUDIT.md`, `PERFORMANCE_AUDIT.md`, `SECURITY_REGRESSION_REPORT.md` | `tests/p8-security-performance-hardening.test.ts` (4) | `848/848` tests, `11/11` E2E across 7 viewports PASS | **DONE** |
| **9** | Release Readiness & Launch Simulation | `REL-001` (`d1-safe-migrate.mjs` `0015`), `REL-002` (local DR drill), `REL-003` (Plan 1/PayOS HMAC/expiry), `REL-004` (`0015` additive check + 5 launch playbooks) | `tests/p9-launch-simulation-dr.test.ts` (4) | `852/852` tests, `11/11` E2E, local DR drill PASS | **DONE** |
| **10** | Final Closure & Owner Handover | `CLOSE-001`: `WORDNEST_ENGINEERING_COMPLETION_DOSSIER.md`, `FINAL_OWNER_SIGNOFF_CHECKLIST.md`, `SAFE_GIT_RELEASE_GUIDE.md`, `FINAL_PRODUCTION_READINESS_VERDICT.md`, `FINAL_HANDOVER_SUMMARY.md` | Documentation & link/diff verification | `git diff --check` clean; targeted regex secret scan over new docs clean (scope-limited) | **DONE** |

---

## 2. Product & Architecture Overview
- **Platforms:** Web (`https://www.wordnest.io.vn`), PWA (`public/manifest.json` + `public/sw.js` with anonymous `/?app=1` offline shell), and Electron Desktop (`electron/main.js`, `window.js`, `preload.js`, `embedded-server.js`, `ipc-storage.js`, `ipc-exams.js`).
- **Frontend Stack:** Next.js `16.4.6` (App Router + Turbopack), React `19.3.1`, TypeScript `6.0.3`, Tailwind CSS v4, Zustand `5.1.0` with conflict-free CAS cloud sync and tombstone deletion tracking.
- **Backend & Storage:** Dual-runtime parity between local JSON (`local_file` for local dev/testing) and Cloudflare D1 Worker (`wordnest-d1-api`, `wordnest-db`, 31 tables, 50+ indexes with `0015_query_indexes.sql`) + Private Cloudflare R2 (`wordnest-exam-assets-private`, 160 paid exam assets behind JWT + plan-tier ACL).
- **Learning Engine:** 24 exclusive WordNest TOEIC tests (12 LC + 12 RC, 2,400 questions, 0 copyrighted third-party books in commercial builds), 373-question Custom Builder ("Đi chợ Tự lắp đề"), FSRS v5 spaced repetition, 6-Stage Journey, YouTube/Audio Dictation Studio, Speaking & Writing Studio, and **Cô My** 1-on-1 AI Tutor (Gemini streaming NDJSON + Aoede TTS, strictly isolated from exam generation).
- **Commercial & Operations:** Plan 1 pricing SSOT (`shared-entitlements-core.ts` & `shared-payos-core.ts`), PayOS VietQR checkout + constant-time HMAC-SHA256 webhooks + 5-min Cron reconciliation (`MEDIUM-5` invariant), 6-scope Admin RBAC Control Center, and Teacher/Club Leader Portal (`/giao-vien`).

---

## 3. Summary of Engineering Improvements Delivered (Prompts 1–9)
- **Security & Auth (`WN-001`..`WN-017`, `SEC-001`..`SEC-007`):** Fixed D1 audit-log SQL crash, blocked revoked-device session resurrection, closed paid `mini_listening` bypass, enforced `featureFlags` (`enableAiTutor`, `enablePayosCheckout`, `enableCommunityChat`, `enableSelfSignup`) symmetrically across Next.js & Worker, blocked expired `club_leader` portal access (`403 PLAN_EXPIRED_RENEW_REQUIRED`), projected public `/public/system-status`, sanitized 24 raw `err.message` catch blocks across 18 API routes (`TD-004` via `resolveSafeApiError`), replaced prototype-chain `in` checks with `Object.hasOwn`, bounded JSON bodies, added rate limits on 6 uncovered routes, and added Worker `DELETE /api/users/:id` audit logging.
- **Architecture & Performance (`ARCH-001`..`ARCH-019`, `PERF-001`..`PERF-004`):** Hardened cross-tab logout isolation, post-hydration offline grade flushing, CAS re-merge, tombstones, D1 100-parameter & batch chunking (`<= 80`), SQLite `EXPLAIN QUERY PLAN`-verified indexes (`0015_query_indexes.sql`), `DictationView` ObjectURL/IDB leak & 0-segment Free-slot fixes, and server metadata deduplication (`TD-003`).
- **Learning, AI & Listening (`LEARN-*`, `AI-*`, `LST-*`):** Single-Part grading scope, FSRS v5 math/undo/Free-cap parity, Aoede quota bypass closure, prompt sandbox/governance, Safari `< 17.4` `AbortSignal` compatibility, `.tex` error/retry state, and Flashcard keyboard flip fix.
- **Billing, Admin & Teacher (`BILL-*`, `ADM-*`, `TCH-*`):** Zero-lag entitlement cache bypass, `self_study -> club` switch warning, Cron error isolation + >72h order expiry, Owner-only Worker settings lock, last-Owner `{ adminScopes: null }` safeguard, CWE-1236 CSV hardening, VN-timezone `dailyRevenue`, honest health/error UI states, and revoked-student rejoin block.
- **UX, Accessibility, PWA & Electron (`UX-001`..`UX-014`):** Unlayered Tailwind v4 `:focus-visible`, WCAG AA dark/admin contrast tokens, `AppShell` account-switch UI reset, mobile `/giao-vien` link, Skip-to-Content & semantic landmarks, 7-viewport responsive verification (`320×700`..`1920×1080`), PWA anonymous `/?app=1` offline shell, and Electron display-clamped bounds + `did-fail-load`/`render-process-gone` recovery.

---

## 4. Quality Assurance Progression (Verified Evidence)
- **Test Progression:** `812/812` (P1) → `820/820` (P2) → `825/825` (P3) → `831/831` (P4) → `836/836` (P5) → `840/840` (P6) → `844/844` (P7) → `848/848` (P8) → **`852/852`** (P9, `117` suites, `0` fail, `0` skipped).
- **All 10 Gates (Verified at Prompt 9 after final code edit):** `tsc` (`0`), Worker `tsc` (`0`), `eslint .` (`0` errors / `0` warnings), `npm test` (`852/852`), `verify:commercial` (`0` leaks), `verify:toeic` (`24/24` strict PASS), `preflight:prod` (`5/5`), `build:commercial` (`75/75` pages, `133` chunks clean), `build:electron` (`2,689` files clean), `test:e2e` (`11/11` Playwright Chromium suites across 7 viewports, `0` console/page errors).

---

## 5. Remaining Limitations & Honest Disclosures
- **Not Independently Verified in Production:** Live Vercel/Cloudflare production secrets, real PayOS webhook delivery, live Resend SMTP delivery, and live Cloudflare D1 Time Travel restore were intentionally **not** executed during Prompts 1–10.
- **Secret Scan Scope & Limitations:** Automated secret checks performed locally consist of (a) `verify:commercial` & `build:electron` bundle/file scans (133 client chunks, 2,689 standalone files, 0 `.env`/runtime-data leaks), and (b) targeted regex prefix checks (`AIza...`, `sk-...`, `re_...`, `whsec_...`) on newly created Prompt 10 Markdown files. This is **not** a full Git-history entropy scan (e.g., trufflehog/gitleaks across all historical commits) and does not inspect live Vercel/Cloudflare secret vaults.
- **Deferred Security/Scale Risks:** CSP wildcard narrowing (`*.workers.dev`, `*.supabase.co`, `*.r2.dev`, Next.js `'unsafe-inline'`), multi-instance distributed rate limiting on non-auth routes, `TD-005` remaining 14 internal Worker `request.json()` calls (`ai-routes.ts` & `commercial-routes.ts` behind `API_SECRET`), legacy unpaginated Admin/Teacher `SELECT *` above 5,000 rows, and optional `electron-updater` transitive `semver` ReDoS (`GHSA-rfgr-cjwv-66j6`, non-exploitable on trusted GitHub release tags).
- **Owner Commercial Decisions Pending:** `limits.freeDailyTutorTurns` runtime override, Founders Early-Bird coupon rate, `maxActiveDevices` (`5` vs `10`) alignment, and partial-discount coupon atomic capacity policy.
