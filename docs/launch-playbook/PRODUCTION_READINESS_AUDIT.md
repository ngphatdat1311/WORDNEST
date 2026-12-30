# WORDNEST v3.4.0 — Production Readiness Audit (Prompt 9/10)

**Audit Date:** 2026-12-30
**Repository:** `/home/nguyendat/.gemini/antigravity/scratch/WORDNEST`
**Branch / HEAD:** `main` @ `b184673504a83dd5de6e1051c95de06c769501cd` (uncommitted local working tree containing verified Prompts 1–9 work; `0` commits made since `b184673`; all 4 `wordnest-social-*` directories untouched).
**Executive Verdict:** **CONDITIONAL GO** — Engineering, security, commercial integrity, learning engine, UX, builds, and local DR/simulation gates are **100% PASS** (`852/852` tests, `11/11` 7-viewport Playwright E2E). Full commercial launch depends strictly on Owner execution of the controlled commit/deploy sequence, applying additive migration `0015_query_indexes.sql`, and completing optional/owner-owned production configuration items below.

---

## 1. Production Environment Configuration Matrix

| Config Area | Variables / Bindings | Classification | Verification Status & Notes |
|---|---|---|---|
| **Commercial Build Flags** | `COMMERCIAL_BUILD=true`, `NEXT_PUBLIC_COMMERCIAL_BUILD=true`, `NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS=false` | **Verified present & wired** | Enforced by `vercel.json` (`npm run build:commercial`) and verified by `verify:commercial` (`0` third-party leaks). |
| **Cloudflare Worker & D1** | `wordnest-d1-api` (`wrangler.toml`), `DB` (`wordnest-db`), `APP_ORIGIN=https://www.wordnest.io.vn`, `STRICT_PROGRESS_CAS=1`, Cron `*/5 * * * *` | **Configured (Owner deploy required for P1–P9 changes)** | Prior v3.4.0 Worker live per `PROJECT_STATUS.md`; updated Worker code + additive `0015_query_indexes.sql` require Owner-approved `wrangler deploy` & `db:migrate:safe`. |
| **Cloudflare Private R2** | `EXAM_ASSETS` (`wordnest-exam-assets-private`, 160 paid assets) | **Configured (not independently probed in P9)** | Binding verified in `wrangler.toml`; ACL & path-traversal rules verified by unit tests (`worker-private-r2-assets.test.ts`). |
| **Core Secrets (Vercel & Worker)** | `WORDNEST_D1_WORKER_URL`, `WORDNEST_D1_API_SECRET`, `WORDNEST_SESSION_SECRET`, `WORDNEST_SECRETS_ENC_KEY`, `WORDNEST_CRON_SECRET`, `GEMINI_API_KEY(S)` | **Configured in Prod per prior handover; not independently verified in P9** | Never inspected or printed; Owner must confirm secret parity before release. |
| **PayOS Production Billing** | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `WORDNEST_ENABLE_2K_TEST_SKU=0` | **Configured / Owner action required to verify live webhook URL** | Plan 1 pricing SSOT & HMAC-SHA256 verified locally (`p9-launch-simulation-dr.test.ts`). Live PayOS webhook URL (`https://www.wordnest.io.vn/api/billing/payos/webhook`) requires Owner verification in PayOS dashboard. |
| **Resend Email OTP & Receipts** | `RESEND_API_KEY`, `WORDNEST_EMAIL_FROM=WordNest <no-reply@wordnest.io.vn>` | **Configured in Worker `wrangler.toml`; live delivery Owner-verified** | No real emails sent during P9 simulation. |
| **Google OAuth Production** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Redirect: `https://www.wordnest.io.vn/api/auth/google/callback`) | **Optional — Owner action required** | Cleanly degrades when unset (`/api/auth/providers` hides Google button); email OTP signup works independently. |
| **Legal Operator Metadata** | `NEXT_PUBLIC_OPERATOR_NAME`, `NEXT_PUBLIC_OPERATOR_ADDRESS`, `NEXT_PUBLIC_OPERATOR_TAX_ID`, `NEXT_PUBLIC_SUPPORT_EMAIL` | **Required for full VN commercial compliance — Owner action required** | Legal pages (`/dieu-khoan`, `/chinh-sach-bao-mat`, `/chinh-sach-hoan-tien`) render cleanly; Owner must confirm real operator fields in Vercel Production env. |
| **Monitoring & Budget Alerts** | External UptimeRobot (`/api/health` + Worker `/health`), GCP Gemini Billing budget alert, optional `NEXT_PUBLIC_SENTRY_DSN` / `NEXT_PUBLIC_POSTHOG_KEY` | **Owner action required** | Application emits structured errors & `/api/health`; external monitors/alerts require Owner account setup. |
| **Electron Desktop Signing & OTA** | `electron-builder` config in `package.json`, GitHub Releases (`WORDNEST-releases`) | **Optional / Owner action required for code signing** | `npm run build:electron` verified clean (2,689 files, `0` leaks). Windows EV/Authenticode & macOS notarization certs are Owner-managed if distributing signed installers. |

---

## 2. Database Migration Audit (`0002` .. `0015`)

All 14 migrations are registered in `scripts/d1-safe-migrate.mjs` (`MIGRATION_CLASSIFICATION`, updated in Prompt 9 to include `0015_query_indexes.sql`):

| Migration | Kind | Idempotent | Locking / Hazard | Rollback Feasibility |
|---|---|---|---|---|
| `0002_commercial_v3.sql` | Additive tables | Yes | None | Additive (drop tables only if unused — not recommended in prod) |
| `0003_subscriptions_source_order_unique.sql` | Unique index | Yes | Requires no duplicate `source_order_id` | Reversible (`DROP INDEX`) |
| `0004_coupon_redemptions.sql` | Additive table | Yes | None | Additive |
| `0005_expand_user_roles.sql` | **Table rebuild** | **No** | **HIGH HAZARD** if run after `0009` (`d1-safe-migrate.mjs` hard-blocks out-of-order run) | **NOT reversible via SQL** — requires D1 Time Travel / backup restore |
| `0006`–`0008`, `0010`, `0012` | Additive tables | Yes | None | Additive |
| `0009_admin_scopes.sql`, `0013_waitlist_note.sql` | `ALTER TABLE ADD COLUMN` | **No** (one-shot) | Skipped automatically by `d1-safe-migrate.mjs` if column exists | Not trivially reversible in SQLite without table rebuild |
| `0011`, `0014` | Indexes | Yes | None (fast metadata/index build) | Reversible (`DROP INDEX IF EXISTS`) |
| `0015_query_indexes.sql` *(NEW — pending prod)* | **Indexes (`CREATE INDEX IF NOT EXISTS`)** | **Yes** | **None** — purely additive, 0 table rebuilds, 0 data changes, backward-compatible with old & new Worker | **Fully reversible** via `DROP INDEX IF EXISTS` (zero data loss) |

---

## 3. Critical Commercial User Journeys (Local & Sandbox Simulation Results)

| Journey | Verification Method | Result | Scope & Limitations |
|---|---|---|---|
| **A. New Learner (Landing → Signup → Login → Onboarding → Vocab/FSRS → TOEIC RC → Grading → Progress → Isolation)** | Live Playwright Chromium E2E (`scripts/e2e-verify.mjs` Suites 1–11) + `tests/p3-core-learning-engine.test.ts` + `tests/security-account-isolation.test.ts` | **PASS** | Verified locally against `.next/standalone/server.js` across 7 viewports (`320×700`..`1920×1080`). Real Resend email delivery not triggered. |
| **B. Subscription & PayOS Payment Lifecycle** | `tests/p5-commercial-billing-entitlement.test.ts` + `tests/p9-launch-simulation-dr.test.ts` + `tests/payos-commercial.test.ts` | **PASS** | Verified Plan 1 pricing SSOT (`0` / `149k` / `69k` / `179k` / `39k`), HMAC-SHA256 valid/invalid/tampered-amount rejection, duplicate webhook idempotency, `MEDIUM-5` expired/cancelled guard, and expiry downgrade. No real PayOS transaction executed. |
| **C. Teacher / Club Leader Portal** | `tests/p6-admin-teacher-ops.test.ts` + `tests/p8-security-performance-hardening.test.ts` + `tests/arch-hardening-foundation.test.ts` | **PASS** | Verified class creation, CSV import/BOM/MSSV dedup, CWE-1236 export neutralization, revoked-student rejoin `403`, seat reallocation, and expired `club_leader` `403 PLAN_EXPIRED_RENEW_REQUIRED`. |
| **D. Admin Portal & RBAC** | `tests/admin-rbac-audit-devices.test.ts` + `tests/p11-super-admin-authority-matrix.test.ts` + `tests/p6-admin-teacher-ops.test.ts` + `tests/p8-security-performance-hardening.test.ts` | **PASS** | Verified 6-scope RBAC, last-Owner protection, Owner-only Worker settings lock, VN-timezone `dailyRevenue`, CSV export auth/CWE-1236, audit logs, and `TD-004` error sanitization. |
| **E. AI Tutor & Listening / Dictation** | `tests/p4-ai-tutor-listening.test.ts` + Playwright E2E Suite 6 | **PASS** | Verified Aoede quota guard, `enableAiTutor` & `enableCommunityChat` kill switches, Safari abort-signal cleanup, `AudioUploadModal` leak fix, 0-segment YouTube Free-slot guard. No production Gemini keys invoked. |

---

## 4. Residual Risks & Protected Owner Business Decisions
- **Residual Security/Scale Risks (Documented, Non-Blocking for Controlled Launch):**
  1. Broad CSP wildcards (`*.workers.dev`, `*.supabase.co`, `*.r2.dev`, Next.js `'unsafe-inline'`).
  2. In-memory rate limits on non-auth Next.js routes across multi-instance serverless cold starts (auth/OTP/2FA already use distributed D1 rate limits).
  3. Unpaginated legacy `SELECT *` on Admin/Teacher endpoints above 5,000 rows.
  4. Optional `electron-updater` transitive `semver` ReDoS (`GHSA-rfgr-cjwv-66j6`, non-exploitable on trusted GitHub release tags).
- **Protected Owner Business Decisions (Untouched):** `limits.freeDailyTutorTurns` dynamic override, Founders Early-Bird coupon discount rate, `maxActiveDevices` (`5` vs `10`) alignment, and partial-discount coupon atomic capacity policy.
