# WordNest v3.4.0 — Architecture Review

**Review Date:** 2026-12-30
**Scope:** Full-stack architectural inspection across Next.js 16 App Router, Zustand 5 state/sync, Cloudflare Workers + D1 + R2, Electron 43 Desktop, shared TypeScript contracts, configuration/env handling, and dependency health.

---

## 1. Existing Architecture Overview

WordNest operates a single-repository, dual-runtime EdTech architecture:
- **Frontend (Web/PWA & Electron Renderer):** Next.js 16.4.6 + React 19.3.1 + Tailwind CSS v4 + Zustand 5 persisted via a multi-tier `storage-adapter.ts` (Electron disk partition → IndexedDB `wordnest-idb` v2 → `localStorage` fallback).
- **Backend / API Layer:** 80+ Next.js Route Handlers (`src/app/api/*`) delegating to 3 runtime modes: `cloudflare_d1` Direct D1 (Production/Staging Web), `cloudflare_d1` Cloud Gateway (Electron Desktop), and `local_file` (dev/CI).
- **Edge Persistence & Media:** Cloudflare Worker (`cloudflare/d1-worker/src/*`) backed by D1 SQLite (31 tables, 56 indexes including `0015_query_indexes.sql`) and dual R2 buckets (public `wordnest-media` + private entitlement-gated `wordnest-exam-assets-private`).
- **Desktop Packaging:** Electron 43 (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`) running an embedded standalone Next.js server on `127.0.0.1` with per-user disk partitions (`users/<uidHash>/`), AES-256-GCM backup vault, and 3-OS self-updater.

---

## 2. Architectural Strengths

- **Zero runtime circular dependencies** across `src/lib/`, `src/store/`, `src/components/`, and `cloudflare/d1-worker/src/`.
- **Clean client/server code isolation:** Zero `'use client'` modules have runtime imports of `.server.ts` files or answer keys/paid exam banks (`verify-client-bundle-clean` confirms 0 violations across 133 client chunks).
- **Hardened payment & entitlement SSOT:** `shared-entitlements-core.ts` and `shared-payos-core.ts` share zero-Node-dep business logic between Next.js and Cloudflare Worker; PayOS webhooks use constant-time HMAC-SHA256, 1-batch atomic D1 fulfillment, and `MEDIUM-5`.
- **Conflict-free progress sync core:** `sync-merge.ts` implements deterministic merges with tombstones, `progressResetAt` monotonicity, and CAS conflict retry (`409` → merge → retry).
- **Clean dependency health:** `npm audit --omit=dev` has `0` critical and `0` high vulnerabilities. The 2 moderate advisories (`GHSA-rfgr-cjwv-66j6`, `semver` ReDoS) exist only inside `optionalDependencies` `electron-updater` (excluded from Web runtime, only parses trusted GitHub release tags from `ngphatdat1311/WORDNEST-releases` — **not exploitable** in WordNest).

---

## 3. Confirmed Weaknesses & Improvements Implemented (Prompt 2)

| ID | Severity | Classification | Summary of Change |
| :--- | :---: | :--- | :--- |
| **ARCH-001** | **P0** | Confirmed defect | Reset in-memory Zustand store (`buildCleanUserStoreState()`) + clear static exam explanations cache on cross-tab `logout`/`login` switch in `useCloudAuthSync.ts` — closes cross-account RAM data leak & cloud contamination. |
| **ARCH-002** | **P0** | Confirmed defect | Exposed `authHydratedUserId` from `useCloudAuthSync.ts` and gated `createGlobalPendingGradesFlusher` in `AppShell.tsx` on `authHydratedUserId === authenticatedUserId` + active user ref check — closes account-switch pending-grade race. |
| **ARCH-003** | **P1** | Confirmed defect | Re-merge fresh `opts.getLocalSnapshot()` with `merged` when `localMutationSeq !== startSeq` inside `createAuthProgressSyncController` (`useCloudAuthSync.ts`) — prevents D1 sync from clobbering in-flight local edits. |
| **ARCH-004** | **P1** | Confirmed defect | Persisted optional `questionNumbers?: number[]` in `PendingGradingAttempt` (`offline-pending-grades.ts`) and forwarded it in `runFlushPendingGradingAttempts` (`exam-grading-client.ts`) — offline single-Part drills grade accurately on reconnect. |
| **ARCH-005** | **P1** | Confirmed defect | Converted `skipAutoSyncCount` in `sync-coordinator.ts` from an unbounded counter to a bounded boolean flag + `clearSkipNextAutoSync()` — eliminates leaked skips on real user edits. |
| **ARCH-006** | **P1** | Confirmed defect | Added `'sw_grading'` tombstone kind (`wordnest.ts`), recorded tombstone in `deleteSwGradingAttempt` (`examSlice.ts`), cleared `swGradingHistory` in `resetLearningProgress()` (`settingsSlice.ts`), and filtered tombstoned/pre-reset entries in `mergeSwGradingHistory` (`sync-merge.ts`). |
| **ARCH-007** | **P2** | Confirmed defect | Enforced `maxFsrsWords` Free-tier cap in `completeOnboarding` and stamped `settingsUpdatedAt` in `savePlacementProfile` (`roadmapSlice.ts`). |
| **ARCH-008** | **P3** | Confirmed defect | Reset `examStudioActive` to `false` on `exam-active-studio` ErrorBoundary `"Về Trang chủ"` recovery (`AppShell.tsx`). |
| **ARCH-009** | **P1** | Confirmed defect | Added `email IS NOT NULL AND` before `LOWER(email) = LOWER(?)` in Worker `admin-routes.ts` & `auth-routes.ts` — enables SQLite partial index `idx_users_lower_email` (`EXPLAIN QUERY PLAN` verified). |
| **ARCH-010** | **P1** | Confirmed defect | Chunked `pageUserIds` in batches of `80` in Worker `GET /api/admin/export-snapshot` (avoids D1 100-param crash when `limit > 100`) and gated `GET /api/admin/overview` `users`/`user_progress` queries behind `if (canSeeUsers)`. |
| **ARCH-012** | **P1** | Confirmed defect | Enforced `requireAuthenticatedUser` (CSRF + auth) BEFORE reading/parsing the 64 KB body in `POST /api/teacher/classes`. |
| **ARCH-013** | **P2** | Architectural weakness | Rewrote hot Chat poll query in `chat-routes.ts` from `LEFT JOIN ... OR` to indexed `UNION`; updated `orders/stats` daily query to use `idx_orders_paid_at`; parallelized `/api/commercial/health` table counts. |
| **ARCH-014** | **P2** | Architectural weakness | Created safe, additive, idempotent forward migration `cloudflare/d1-worker/migrations/0015_query_indexes.sql` (+ mirrored in `schema.sql` & verified in `preflight:prod` — NOT executed on Production). |
| **ARCH-015** | **P2** | Confirmed defect | Aligned `resolvePublicAppOrigin` (`auth-session.server.ts`) with `app-config.ts` (preview-only `VERCEL_URL`); normalized `NEXT_PUBLIC_MEDIA_BASE_URL` via `new URL().origin` + added `media-staging.wordnest.io.vn` in `next.config.ts`; sanitized 500 error responses in `/api/waitlist` & `/api/admin/overview`. |
| **ARCH-016** | **P3** | Architectural weakness | Changed `src/lib/plan-entitlements.ts:1` to import `type PublicAuthUser` from `./auth/auth-types.ts` instead of `./auth-db.server.ts` (breaks cross-boundary type cycle). |
| **ARCH-018** | **P2** | Confirmed defect | Added `WordNestDesktopVaultBridge` to `src/types/window.d.ts` matching `electron/preload.js`. |
| **ARCH-019** | **P3** | Confirmed defect | Reordered `...defaultCloudEnv` after `...process.env` in `electron/embedded-server.js` so empty-string `WORDNEST_CLOUD_URL=""` doesn't accidentally disable Cloud Gateway mode. |

---

## 4. Changes Intentionally Deferred (Tracked in `TECHNICAL_DEBT_REGISTER.md`)

1. **Worker-side Feature-Flag Enforcement (`/public/*`):** Enforcing `system_config_v1` flags inside Worker `/public/billing/checkout`, `/public/chat/*`, `/public/ai/gemini` (requires adding a lightweight Worker cache + parity tests; Next.js routes already enforce them).
2. **Electron Sidecar `localStorage` Partitioning:** Moving `wn_pending_exam_grades_v1`, `wordnest_exam_drafts_v1`, and `wordnest-arcade-*` into `window.wordnestDesktop.storage` partitions on Desktop (high touch-surface across 5 storage helpers; deferred to dedicated Desktop hardening pass).
3. **Deduplicating `VOCAB_TOPICS`/`GRAMMAR_PATTERNS` in `custom-question-bank.server.ts`** and **uniform `DomainHttpError` across remaining Admin routes** (medium-risk cleanup; tracked in debt register).
4. **Canonical `www.wordnest.io.vn` vs `wordnest.io.vn` alignment:** Left untouched because Vercel apex `308 → www` is already live and tested; changing `APP_ORIGIN` requires explicit Owner coordination with Google OAuth / PayOS return URLs.

---

## 5. Future Architectural Constraints

- Never import `.server.ts` (even `import type`) from client-reachable modules (`src/lib/*`, `src/store/*`, `src/components/*`).
- Any new D1 `IN (...)` query MUST chunk bound parameters to `<= 80` items (Cloudflare D1 hard limit is 100).
- Any query against a SQLite partial index (`WHERE col IS NOT NULL`) MUST repeat `col IS NOT NULL` in the query `WHERE` clause.
- Every new persisted store field MUST be wired through `exportBackup`, `mergeWordNestBackups`, `importBackup('replace')`, `importBackup('merge')`, and `resetLearningProgress` (if progress-scoped).
- Never mutate production D1 migrations (`0002`–`0014`); only add forward-only idempotent `CREATE INDEX IF NOT EXISTS` / additive migrations (`0015+`).
