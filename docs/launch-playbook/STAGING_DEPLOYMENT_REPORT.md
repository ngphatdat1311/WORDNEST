# WordNest v3.4.0 — Staging Deployment & End-to-End Validation Report (Prompt 4)

**Date:** 2026-12-29  
**Branch:** `feature/staging-deployment` → `integration/wordnest-production-readiness`  
**Main Branch Status:** **UNTOUCHED** at `795005f` (`main === origin/main`)  
**Remote Staging Deployment Status:** **NOT YET DEPLOYED** (read-only Cloudflare check confirmed only production `wordnest-db`, `wordnest-media`, `wordnest-exam-assets-private` exist; zero dedicated staging resources exist yet, and per authorization rules no production resources were touched or overwritten).

---

## 1. Category Assessment & Final Decision

| Category | Rating | Evidence Summary |
| :--- | :---: | :--- |
| **Code-Level Hardening (3A + 3B + 3C)** | **PASS** | Closed BOTH remaining Prompt 3 code issues: (3A) atomic idempotent Direct-D1 AI quota refund (`POST /api/commercial/quota/refund` + `commercialRefundQuota` + `refundQuotaIfConsumed`), (3B) Electron Desktop `cloud_gateway` OTP security & UX (`emailOtpEnabled: false`, `DESKTOP_USE_WEB_AUTH`, clean Web redirect card in `LoginGate.tsx`), plus Staging D1 isolation guard in `preflight-prod-check.mjs`. |
| **AI Quota Refund (Direct-D1)** | **PASS** | Verified with 5x concurrent duplicate-refund test (exact 1 decrement, 4 marked duplicate), floor-at-0 guard, Next.js receipt idempotency, and Cloud Gateway no-op (`tests/p4-staging-deployment-hardening.test.ts`). |
| **Electron Desktop OTP Security & UX** | **PASS** | Zero server secrets (`RESEND_API_KEY`) expected in Desktop; `/api/auth/providers` returns `emailOtpEnabled: false` + `webAuthUrl`; OTP routes return `400 DESKTOP_USE_WEB_AUTH`; `LoginGate.tsx` shows clear Vietnamese Web redirect card. |
| **Staging Infrastructure & Migrations** | **BLOCKED** | Local `schema.sql` + `0002`→`0014` + `MR-15 Repro` (`wrangler 4.177.0`) all PASS; remote Cloudflare staging D1 (`wordnest-db-staging`), R2 staging buckets, and staging Worker secrets await Owner creation (`STAGING_ENVIRONMENT_SETUP.md`). |
| **PayOS Sandbox Validation** | **NOT VERIFIED** | Local/Worker HMAC, idempotency, 10x concurrent webhooks, `MEDIUM-5`, and Admin rescue PASS; live PayOS sandbox credentials are not configured yet. |
| **Google OAuth & Resend Staging** | **NOT VERIFIED** | Local code/templates & `NEXT_PUBLIC_APP_URL` staging receipt link verified; live OAuth callback & Resend SPF/DKIM/DMARC await Owner external setup. |
| **Core User Journeys & Quality Gates** | **PASS** *(Local)* | `tsc` (Next.js + Worker) 0 errors, `lint` 0 errors, **787/787** unit/integration tests PASS (**0 failed, 0 skipped**), `verify:commercial` PASS, `preflight:prod` PASS, `build:commercial` PASS, `build:electron` PASS, Playwright E2E **11/11** PASS. *(Remote Staging execution pending Staging deploy.)* |

### **FINAL DECISION: `READY FOR STAGING DEPLOYMENT`**
*(All code-level blockers from Prompts 1–4 are closed and verified locally with 787/787 tests + 11/11 E2E green. Cannot be classified as `STAGING DEPLOYED AND VERIFIED` until the Owner creates the isolated Staging D1/R2/Worker resources and executes the smoke tests in `STAGING_ENVIRONMENT_SETUP.md`.)*

---

## 2. Code-Level Issues Closed in Prompt 4

1. **Direct-D1 AI Quota Refund (`3A`):**
   - Added atomic, idempotent `POST /api/commercial/quota/refund` in `cloudflare/d1-worker/src/commercial-routes.ts` using existing `quota_turn_dedup` (`turn_id = 'refund:<refundId>'`, zero schema migration needed) + `MAX(0, used_count - delta)` floor.
   - Added `commercialRefundQuota` in `src/lib/commercial-db.server.ts`.
   - Updated `src/lib/ai-quota-guard.server.ts` to emit `consumptionReceipt` (with `refundId: crypto.randomUUID()`) for BOTH `local_file` and Direct-D1 `cloudflare_d1` (non-Gateway) across all 4 quota checkers (`tutor_turns`, `sw_grades`, `util`, `yt`) and execute idempotent D1 refunds in `refundQuotaIfConsumed()`.
2. **Electron Desktop OTP Security & UX (`3B`):**
   - Updated `src/app/api/auth/providers/route.ts` to return `emailOtpEnabled: !isCloudGatewayMode()`, `cloudGatewayMode`, and `webAuthUrl` (`${NEXT_PUBLIC_APP_URL || APP_ORIGIN}/?login=1`).
   - Updated `src/app/api/auth/register/request-otp/route.ts` and `src/app/api/auth/forgot-password/request-otp/route.ts` to return HTTP `400` with `code: 'DESKTOP_USE_WEB_AUTH'` and `webAuthUrl` in `cloud_gateway` mode (never expecting `RESEND_API_KEY` on Desktop).
   - Updated `src/components/LoginGate.tsx` to render a clear, reassuring Vietnamese redirect card (`data-testid="desktop-web-auth-redirect"`) pointing to `webAuthUrl` when `!emailOtpEnabled` on Register / Forgot Password tabs.
3. **Staging vs Production Isolation Guard (`3C`):**
   - Upgraded `scripts/preflight-prod-check.mjs` to assert `[env.staging]` in `cloudflare/d1-worker/wrangler.toml` never shares `database_id` or `database_name = "wordnest-db"` with production.
