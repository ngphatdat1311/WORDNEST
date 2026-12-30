# WordNest v3.4.0 — Security Review & Hardening Report

**Review Date:** 2026-12-30
**Scope:** Authentication, Session/Device Isolation, Admin RBAC, PayOS Payment Integrity, Private R2 & Paywall Isolation, Teacher/Club Authorization, Community Chat Anti-Enumeration, Electron Multi-User Partitioning, Supply Chain.

---

## 1. Security Findings Resolved in This Mission

| ID | Severity | Vulnerability / Defect | Fix Applied | Verification |
| :--- | :---: | :--- | :--- | :--- |
| **WN-001** | **P0** | D1 SQL crash (`no such column: at`) broke Admin Audit Log viewer & CSV export in `cloudflare_d1` mode | Fixed Worker `GET /api/admin/audit-logs` to query `created_at AS at` and `ORDER BY created_at DESC` (`cloudflare/d1-worker/src/admin-routes.ts`) | Real SQLite D1 schema test PASS (`tests/autonomous-completion-fixes.test.ts`) |
| **WN-002** | **P1** | Cloud Gateway `POST /public/auth/login` & `/verify-2fa` resurrected revoked `deviceId` sessions (`revoked_at = NULL`) | Added `resolveFreshOrActiveDeviceIdD1` in `cloudflare/d1-worker/src/helpers.ts` and wired into `auth-routes.ts` so revoked IDs always rotate to fresh `dev_<random>` | Unit test confirms revoked `deviceId` remains `revoked_at IS NOT NULL` & new ID minted |
| **WN-003** | **P1** | Paid `mini_listening` paywall bypass in `mistake_drill` and `previewCustomExam` backfill | Switched `previewCustomExam` fallback from `CUSTOM_QUESTION_BANK` to `allowedBank` and passed `hardExcludeIds` in `assembleMistakeDrillPaper` | Unit test confirms 0 `mini_listening` items returned under Free-tier hard-exclude |
| **WN-006** | **P1** | Non-admin CSV imports omitted `grantedClubEntitlement: false`, risking club tier revocation on reallocation | Explicitly set `grantedClubEntitlement: false` on non-grant CSV imports & replacement seats while preserving `BE-01` same-club seat revocation | Unit tests PASS (`BE-01` + `WN-006`) |
| **WN-007** | **P1** | Desktop Cloud Gateway `GET /api/system-status` failed open; Worker settings RBAC mismatched Next.js; Admin `featureFlags` unenforced | Added public Worker `GET /public/system-status`, aligned `GET /api/admin/settings/system_config_v1` scopes, aligned SSOT `freeDailyTutorTurns = 3`, enforced `enableSelfSignup`, `enablePayosCheckout`, `enableCommunityChat`, `enableAiTutor` | Unit tests + `tsc` + `lint` PASS |
| **WN-008** | **P2** | Unauthenticated `POST /public/waitlist` leaked stored `fullName`/`targetTrack`/`note` PII and overwrote existing rows | Switched to `INSERT OR IGNORE` and stripped PII fields from response (`cloudflare/d1-worker/src/public-routes.ts`) | Unit test confirms zero PII disclosure & zero overwrite |
| **WN-009** | **P2** | Unrate-limited User-ID & Admin-Role enumeration oracle in Worker Chat `/blocks` & `/reports` | Reordered relationship/context checks & persistent rate limits BEFORE target existence / admin-role lookups (`cloudflare/d1-worker/src/chat-routes.ts`) | Unit test confirms `403` on `/blocks` and context-required `400` on `/reports` |
| **WN-010** | **P2** | Cross-partition `approvedVaultDirs` leakage across Electron user logout / account switch | Cleared `approvedVaultDirs` on `switchActivePartition` and `lockActivePartition` (`electron/ipc-storage.js`) | Regression test PASS |
| **WN-012** | **P2** | Unthrottled `GET /api/exams/[id]/keys` endpoint | Added `API_RATE_LIMITS.examKeysRead` (30 req/min/user) with HTTP 429 + `Retry-After` | `exam-server-grading.test.ts` + `tsc` PASS |
| **WN-017** | **P3** | Misleading `allowRescueFromExpired` comment could invite accidental weakening of `MEDIUM-5` | Clarified docstring in `payos-routes.ts` (Admin manual-fulfill ONLY; automated webhooks return 422) | Verified |

---

## 2. Verified Sensitive-Workflow Controls

- **Student Data Isolation:** `user_progress`, `exam_history`, `user_devices`, `chat_participants`, `teacher_classes`, and Electron `users/<uidHash>/` partitions are strictly scoped to authenticated `userId` with server-side ownership checks and fail-closed `401`/`403`.
- **Payment Integrity (PayOS):** Constant-time HMAC-SHA256 signature verification, strict amount parsing, 1-batch atomic D1 fulfillment with CAS & CHECK guards, and `MEDIUM-5` preserved. No real-money transactions or production secrets were touched.
- **Teacher & Admin Privileges:** 6-scope Admin RBAC (`support`, `class_ops`, `content_ops`, `billing_ops`, `sys_ops`, `owner`) enforced on both Next.js and Cloudflare Worker; Admin Google OAuth & OTP password reset blocked; Admin 2FA TOTP (RFC 6238) + 24h session TTL cap enforced; CWE-1236 CSV formula injection protection verified.
- **Commercial Copyright Cleanliness:** `npm run build:commercial` and `npm run build:electron` scrubbed 255 third-party assets, scanned 133 client JS chunks and 2,676 standalone files with **0 leaks**.
- **Supply Chain (`npm audit --omit=dev`):** **0 critical, 0 high**, 2 moderate (transitive inside optional `electron-updater`, not reachable in Web runtime).

---

## 3. Accepted / Deferred Security Items
1. **Desktop Teacher Management in Cloud Gateway Mode:** Currently Web-First (`/giao-vien` in Direct-D1 mode); adding `/public/teacher/*` Worker routes for Desktop teachers is deferred to a future milestone.
2. **Admin Chat Content Inspection/Redaction:** Admins currently resolve report statuses (`open`/`reviewed`/`dismissed`) or disable offending accounts; message-level redaction API is deferred.
3. **Production Deployment of Worker Fixes:** Local Worker fixes (`WN-001`, `WN-002`, `WN-007`, `WN-008`, `WN-009`, `WN-016`) are verified locally against real `schema.sql` and require explicit Owner approval to deploy to Cloudflare Worker Production (`wrangler deploy`).
