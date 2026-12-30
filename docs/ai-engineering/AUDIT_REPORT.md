# WordNest v3.4.0 — Full System Audit Report

**Audit Date:** 2026-12-30
**Branch / Commit Audited:** `main` @ `b184673`
**Audit Method:** Direct code inspection across Next.js App Router, Cloudflare D1 Worker, Zustand store, Electron Desktop, and automated test/CI gates (3 parallel specialist audit passes + live baseline diagnostics).

---

## 1. Baseline Diagnostic Summary (Pre-Change)

| Check | Result | Notes |
| :--- | :---: | :--- |
| `git status` | Clean tracked tree | 4 untracked user social-media folders (`wordnest-social-*`) — preserved untouched |
| `npx tsc --noEmit` | **PASS (0 errors)** | Node `v22.23.3`, npm `10.9.9` |
| `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit` | **PASS (0 errors)** | Clean Worker types |
| `npm run lint` | **PASS (0 errors, 0 warnings)** | ESLint 9 + Next 16 + React 19 |
| `npm test` | **PASS (803/803, 111 suites, 0 skipped)** | 40.0s |
| `npm run verify:commercial` | **PASS** | 24 exclusive exams, 0 third-party leaks |
| `npm run verify:toeic` | **PASS (24/24 exams, 2,400 Qs, 12/12 LC audio)** | Strict mode + ffprobe |
| `npm run preflight:prod` | **PASS (5/5 checks, 0 errors)** | D1 schema + migrations `0002`–`0014` |
| `npm audit --omit=dev` | **0 critical, 0 high, 2 moderate** | Moderate advisories in optional `electron-updater` transitive deps |

---

## 2. Verified Findings (17 Issues Across P0–P3)

### P0 — Critical Runtime Crash
1. **`WN-001` — D1 SQL Crash (`no such column: at`) in `GET /api/admin/audit-logs` & Audit CSV Export**
   - **Files:** `cloudflare/d1-worker/src/admin-routes.ts:1047-1051`, `cloudflare/d1-worker/schema.sql:69`
   - **Root Cause:** `audit_logs` stores timestamps in column `created_at`, but the Worker query selects and orders by `at`. Every Audit Log fetch and CSV export in `cloudflare_d1` mode throws HTTP 500.

### P1 — Critical Security, Data Integrity & Core Product Bugs
2. **`WN-002` — Revoked `deviceId` Session Resurrection in Cloud Gateway Login & 2FA Verify**
   - **Files:** `cloudflare/d1-worker/src/auth-routes.ts:148-171, 305-324`, `cloudflare/d1-worker/src/helpers.ts:613-624`
   - **Root Cause:** `upsertUserDeviceD1` resets `revoked_at = NULL` on conflict without checking whether the supplied `deviceId` was previously revoked (parity gap with Direct-D1/`local_file` `VAL-SEC-02`), allowing a revoked JWT bound to that `did` to become valid again upon re-login.
3. **`WN-003` — Paid `mini_listening` Paywall Bypass in `mistake_drill` & `previewCustomExam` Backfill**
   - **Files:** `src/app/api/custom-exam/assemble/route.ts:147-151`, `src/lib/custom-question-bank.server.ts:1611-1616, 2070-2078`
   - **Root Cause:** `mistake_drill` passes `excludeIds` (soft deprioritization) instead of `hardExcludeIds`, and `previewCustomExam` falls back from `formatPool` to `CUSTOM_QUESTION_BANK` instead of `allowedBank`, leaking paid `mini_listening` items/audio scripts to Free-tier users.
4. **`WN-004` — Single-Part Practice (`activePartScope`) Ignored by Server Grading → Score & Mistake Notebook Corruption**
   - **Files:** `src/components/exam/ExamStudio.tsx:663-673, 712, 1193-1196`, `src/lib/exam-grading-client.ts:84-91, 312-324`, `src/app/api/exams/[id]/grade/route.ts:52-89, 312-342`
   - **Root Cause:** `POST /api/exams/[id]/grade` always grades all 100 questions of a library exam with no `questionNumbers` scope filter. Submitting a 30-Q Part 5 practice records up to 70 untouched questions as wrong answers in `examMistakes` and corrupts `examHistory`. `answeredCount` in `ExamStudio.tsx` also counts across all questions instead of the active Part scope.
5. **`WN-005` — `onboardingCompleted` & `learnerLevel` Dropped from Cloud Progress Sync**
   - **Files:** `src/store/slices/settingsSlice.ts:136-171, 420-465`, `src/lib/sync-merge.ts:1293-1348`, `src/components/shell/useCloudAuthSync.ts:164, 211`
   - **Root Cause:** `useCloudAuthSync` triggers cloud sync on `onboardingCompleted` changes and resets it on logout, but `exportBackup`, `mergeWordNestBackups`, and `importBackup` omit both `onboardingCompleted` and `learnerLevel`.
6. **`WN-006` — Over-Broad Club Entitlement Revocation & Unbound `clubName` Spoofing in Teacher Portal**
   - **Files:** `src/lib/teacher-portal-db.server.ts:404-410, 682-720, 758-761`
   - **Root Cause:** `reallocateClassSeat` treats `grantedClubEntitlement === undefined` (join-code / non-admin members) as revocable, cancelling independently purchased `club` subscriptions. Also, teachers with `clubName: null` can create classes claiming another club's `clubName`.
7. **`WN-007` — Broken Desktop System Status, Worker RBAC Mismatch & SSOT Drift in `SystemConfig`**
   - **Files:** `src/lib/system-config.server.ts:86-95, 246-269`, `src/app/api/system-status/route.ts`, `cloudflare/d1-worker/src/admin-routes.ts:967-969`, `cloudflare/d1-worker/src/public-routes.ts`
   - **Root Cause:** `GET /api/system-status` queries Worker `/api/admin/settings/system_config_v1` which rejects learners in Desktop Cloud Gateway mode (maintenance/banners fail open); Worker `GET /api/admin/settings/:key` restricts to `sys_ops|billing_ops` while Next.js allows `ALL_ADMIN_SCOPES`; `freeDailyTutorTurns` defaults to `8` instead of SSOT `3`; and `featureFlags` (`enableSelfSignup`, `enableCommunityChat`, `enablePayosCheckout`, `enableAiTutor`) are persisted but not enforced in backend routes.

### P2 — Security Hardening, Parity & Usability
8. **`WN-008` — Unauthenticated PII Disclosure & Overwrite in Worker `POST /public/waitlist`** (`cloudflare/d1-worker/src/public-routes.ts:966-1039`).
9. **`WN-009` — Unrate-Limited User-ID & Admin-Role Enumeration Oracle in Worker Chat `/reports` & `/blocks`** (`cloudflare/d1-worker/src/chat-routes.ts:2117-2136, 2260-2266, 2360-2369`).
10. **`WN-010` — Cross-Partition `approvedVaultDirs` Leakage Across Account Switch in Electron** (`electron/ipc-storage.js:147-220, 532-568`).
11. **`WN-011` — `POST /api/billing/reconcile` Silently No-Ops in Desktop Cloud Gateway Mode** (`src/app/api/billing/reconcile/route.ts:34`).
12. **`WN-012` — `GET /api/exams/[id]/keys` Lacks Rate Limiting** (`src/app/api/exams/[id]/keys/route.ts`).
13. **`WN-013` — Flashcard Undo (`Ctrl+Z`) Leaks Streak/Mission State & Cold-Load Filter Races Hydration** (`src/components/FlashcardView.tsx:99-102, 192-198, 263-298`).
14. **`WN-014` — Launch Playbook Documentation Drift vs Actual `main` (`b184673`)** (`docs/launch-playbook/{PROJECT_STATUS,SESSION_HANDOFF,FINAL_PRODUCTION_ACCEPTANCE}.md`).

### P3 — Polish & Minor Hardening
15. **`WN-015` — Misleading HTTP 413 Error Message in `tutor-companion`** (`src/app/api/tutor-companion/route.ts:364-366`).
16. **`WN-016` — Admin Active Device Cap Drift (`10` on login vs `5` in `SHARED_TIER_LIMITS.admin`)** (`src/lib/shared-entitlements-core.ts:115`).
17. **`WN-017` — Clarify `MEDIUM-5` Docstring in `payos-routes.ts`** (`cloudflare/d1-worker/src/payos-routes.ts:561` — automated webhooks intentionally do NOT pass `allowRescueFromExpired: true` per `MEDIUM-5`).

### Out-of-Scope / Deferred Architectural Items (Documented Honestly)
- **Teacher Management APIs in Electron Cloud Gateway mode:** Requires new Worker `/public/teacher/*` endpoints for Desktop teachers; Web `/giao-vien` is the primary Web-First teacher workflow and works in Direct-D1 + `local_file` modes.
- **Non-atomic CSV Import CAS Conflict:** Edge case when concurrent join-code occurs during CSV import; mitigated by idempotent email check, full saga/compensation deferred.
- **Admin Chat Content Inspection/Redaction & Automated PayOS Refund:** Intentional product policy / Phase-2 feature backlog items.
