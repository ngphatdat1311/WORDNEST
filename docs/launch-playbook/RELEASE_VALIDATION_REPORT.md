# WordNest v3.4.0 — Independent Release Validation & Hardening Report (Prompt 2)

**Date:** 2026-12-29  
**Validation Branch:** `feature/release-validation` (branched from `integration/wordnest-production-readiness` @ `58cbf95`)  
**Main Branch Status:** **UNTOUCHED** at `795005f` (`main === origin/main`)  
**Dependency Lockfile (`package-lock.json`):** **UNMODIFIED**

---

## 1. Executive Verdict

| Gate | Verdict | Evidence Basis |
| :--- | :---: | :--- |
| **ENGINEERING** | **PASS** | `tsc` (Next.js + Worker) 0 errors, `eslint` 0 errors, **780/780** unit/integration tests PASS (**0 failed, 0 skipped** including live `MR-15 Repro`), `verify:commercial` PASS, `verify:toeic` 24/24 PASS, `preflight:prod` PASS, `build:commercial` PASS, `build:electron` PASS, Playwright E2E `11/11` PASS. |
| **SECURITY** | **PASS** | Independent review of SEC-01..SEC-10 uncovered 4 real gaps (`VAL-SEC-01`..`VAL-SEC-04`); all 4 fixed and covered by regression tests (`tests/p2-release-validation.test.ts`). |
| **PAYMENT** | **PASS** *(Local/Mocked)* | Independent review uncovered 4 real gaps (`VAL-PAY-01`..`VAL-PAY-04`); all 4 fixed and verified with full E2E HMAC, duplicate, 10x concurrent webhook, wrong amount, expired order, cross-plan 409, and IDOR tests. *(Live PayOS 2,000 VND production test awaits Owner credentials.)* |
| **PERFORMANCE** | **PASS** *(≤100 concurrent local)* | Controlled local load test at 10 / 30 / 50 / 100 concurrent synthetic users achieved **0.00% error rate** across all endpoints & Worker D1 combined workload (see `LOAD_TEST_REPORT.md`). **300 simultaneous concurrent users remains UNVERIFIED** (300 registered / 300 DAU comfortably supported). |
| **PRODUCTION CONFIGURATION** | **BLOCKED** | 10 of 12 launch items require Owner external configuration/approval (`wordnest.io.vn` DNS, D1 `database_id`, R2 buckets, 13 Worker secrets, live PayOS, Resend DNS, Google OAuth, Gemini budget cap, legal operator info, Founders coupon). See `PRODUCTION_BLOCKERS.md`. |
| **COMMERCIAL LAUNCH** | **NO-GO** | Codebase is engineering-ready for staging/production deployment, but **NO-GO** for public commercial sale until Owner executes the external production configuration & live 2k PayOS smoke test in `PRODUCTION_BLOCKERS.md`. |

---

## 2. Skipped Test Closure (`MR-15 Repro` — `tests/d1-payload-limits-repro.test.ts`)

- **Root Cause:** Previously skipped because `wrangler` was not on `PATH` and could not be downloaded in the offline sandbox.
- **Resolution (Zero Lockfile Change):** Discovered cached local `wrangler 4.177.0` inside `~/.npm/_npx/*/node_modules/.bin/wrangler`. Updated `tests/d1-payload-limits-repro.test.ts` with `findLocalWranglerBinary()` and executed real `wrangler d1 execute --local --file` + `wrangler d1 export --local` round-trips against isolated temp D1 databases.
- **Empirical Result (3/3 PASS, 0 skipped):**
  - 80 KB inline SQL `INSERT` + `wrangler d1 export` + restore → **PASS**
  - 95 KB inline SQL `INSERT` + `wrangler d1 export` + restore → **PASS**
  - 105 KB inline SQL `INSERT` → **FAILS with `SQLITE_TOOBIG` (`statement too long`)**, empirically proving Cloudflare D1's 100 KB inline SQL statement ceiling. Production DR procedures updated in `FOUNDER_LAUNCH_HANDBOOK.md` to mandate `wrangler d1 time-travel restore` when `user_progress > 100 KB`.

---

## 3. Confirmed Defects Discovered & Fixed in Prompt 2

### Security (`VAL-SEC-01` .. `VAL-SEC-04`)
1. **`VAL-SEC-01` (High):** Admin self password-change / profile refresh in `src/lib/auth-db.server.ts`, `src/app/api/admin/users/[id]/route.ts`, and `src/app/api/auth/profile/route.ts` omitted `deviceId` and issued 30-day tokens instead of capping at 24h (`ADMIN_SESSION_MAX_TTL_SEC`). **Fixed** + verified in `tests/p2-release-validation.test.ts`.
2. **`VAL-SEC-02` (Medium):** `POST /api/auth/logout` cleared `wn_session` but left `wn_device_id` (`DEVICE_COOKIE_NAME`) intact, allowing re-login on the same browser to reuse a previously revoked device ID. **Fixed** (`logout/route.ts` now clears `DEVICE_COOKIE_NAME`).
3. **`VAL-SEC-03` (Medium):** `POST /api/auth/register/request-otp` still called in-memory `checkAndRecordOtpSendRate` instead of distributed `checkAndRecordOtpSendRateDistributed`. **Fixed**.
4. **`VAL-SEC-04` (High — Cross-Feature Integration Bug):** `src/lib/exam-knowledge.server.ts` fetched Worker `/api/assets/*` without `X-WordNest-User-Plan`, which Worker `asset-routes.ts` rejects with HTTP `403 PLAN_HEADER_REQUIRED`, and fell back to `/public/assets/` even outside Cloud Gateway mode. **Fixed** in `exam-knowledge.server.ts` and `src/app/api/exam-tutor/route.ts`.

### Payment & Data Integrity (`VAL-PAY-01` .. `VAL-PAY-04`)
5. **`VAL-PAY-01` (High):** Cross-plan transition confirmation (`PLAN_SWITCH_CONFIRMATION_REQUIRED` / `confirmPlanSwitch` from `detectPlanTierSwitch`) was enforced in Worker, but Next.js `/api/billing/checkout`, `/api/billing/redeem`, `commercial-db.server.ts`, `payos.server.ts`, and `BillingCheckoutModal.tsx` only wired `self_study -> pro` (`PLAN_SWITCH_ACK_REQUIRED`). **Fixed end-to-end** (API routes, server libs, Cloud Gateway passthrough, and Modal UI), with coupon validity checked before plan-switch prompt.
6. **`VAL-PAY-02` (Medium):** `commercialRedeemCoupon` in `cloudflare_d1` mode omitted `{ userId }` in the POST body to Worker `/api/commercial/coupons/:code/redeem`, and `fulfillPaidOrderOnce` omitted `existing.userId`. **Fixed**.
7. **`VAL-PAY-03` (Medium):** `ai-quota-guard.server.ts` called `GET /public/ai/aoede-turn-active` for multi-clause Aoede turn deduplication at quota cap, but that route did not exist in `cloudflare/d1-worker/src/ai-routes.ts`; also `precheckOrConsumeQuota` did not forward `turnId` / `maxClausesPerTurn`. **Fixed** (implemented authenticated `GET /public/ai/aoede-turn-active` in Worker + forwarded `turnId`).
8. **`VAL-PAY-04` (Medium):** `commercialCancelActiveClubSubscriptions` returned early in `cloudflare_d1` mode instead of calling `/api/commercial/subscriptions/cancel-club`, and Worker `teacher-routes.ts` omitted `granted_club_entitlement` & `granted_by_class_id` during `PUT/GET /api/teacher/classes/:id`. **Fixed**.

### Infrastructure, Migrations & DR Docs (`VAL-INFRA-01`, `VAL-INFRA-02`, `VAL-OPS-01`)
9. **`VAL-INFRA-01` (Medium):** Created idempotent `cloudflare/d1-worker/migrations/0014_parity_indexes.sql` (`idx_orders_paid_at`), updated `schema.sql` migration list (`0012`..`0014`), added commented staging R2 template to `wrangler.toml`, and upgraded `scripts/preflight-prod-check.mjs` to validate `0002`→`0014`, `used_totp_codes`, `rate_limit_counters`, `waitlist.note`, `idx_orders_paid_at`, and one-shot `0013` duplicate-column guard.
10. **`VAL-INFRA-02` (Low):** `src/app/api/admin/system-health/route.ts` only checked `GEMINI_API_KEY` and ignored `GEMINI_API_KEYS`. **Fixed**.
11. **`VAL-OPS-01` (Medium):** Fixed inaccurate DR/backup documentation in `docs/launch-playbook/FOUNDER_LAUNCH_HANDBOOK.md`: added `-c cloudflare/d1-worker/wrangler.toml` to all root `wrangler d1` commands, corrected D1 Time Travel Free retention (`7 ngày` on Free, `30 ngày` on Workers Paid), added `0012`–`0014`, documented MR-15 100 KB `SQLITE_TOOBIG` limitation, added R2 recovery (exact `13.44 MB` / `153.86 MB` sizes), Desktop/OTA rollback, and RPO/RTO targets.
