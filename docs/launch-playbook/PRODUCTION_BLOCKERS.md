# WordNest v3.4.0 — Production Blockers & Configuration Classification

**Date:** 2026-12-29 (Updated in Prompt 3 — Staging & External Integration Classification)  
**Prompt 2 Classification Legend:** `A` Implemented & verified · `B` Implemented, awaiting config · `C` Not implemented · `D` Owner decision · `E` External provider approval  
**Prompt 3 Staging Taxonomy:** `VERIFIED` (tested against intended env) · `CONFIGURED` (present, unverified) · `MISSING` (not configured) · `OWNER ACTION` (needs owner creds/decision) · `PROVIDER DEPENDENCY` (needs 3rd-party verification)

> **Security Policy:** Zero real secrets, API keys, or fabricated configuration values appear in this document.

---

## 1. Master Production & Staging Configuration Matrix

| # | Launch Item | P2 Class | P3 Staging Class | Current Evidence / Status | Exact Owner Action Required |
| :---: | :--- | :---: | :---: | :--- | :--- |
| 1 | **`wordnest.io.vn` DNS & Custom Domains** (`wordnest.io.vn`, `media.wordnest.io.vn`, `api.wordnest.io.vn`) | **B** | **OWNER ACTION** | App code, `ENV_PRODUCTION_TEMPLATE.md`, `robots.ts`, `sitemap.ts`, and `FOUNDER_LAUNCH_HANDBOOK.md` all standardized on `wordnest.io.vn`. | Point `wordnest.io.vn` to Vercel/VPS, `media.wordnest.io.vn` to public R2 `wordnest-media`, and `api.wordnest.io.vn` to Worker `wordnest-d1-api` on Cloudflare DNS. |
| 2 | **Cloudflare D1 `database_id` (Staging & Prod)** | **B** | **MISSING / OWNER ACTION** | `schema.sql` + migrations `0002`–`0014` verified 100% locally (`npm run preflight:prod` PASS). `wrangler.toml` holds placeholders `<YOUR_CLOUDFLARE_D1_DATABASE_ID>` and `<YOUR_STAGING_D1_DATABASE_ID>`. | Create `wordnest-db-staging` & `wordnest-db` in Cloudflare D1, fill real `database_id` locally in `wrangler.toml`, and apply `schema.sql` (fresh) or `0002`–`0014` (upgrade). |
| 3 | **Cloudflare R2 `EXAM_ASSETS` & Public `wordnest-media`** | **B** | **MISSING / OWNER ACTION** | Worker private R2 route (`/public/assets/*`, `/api/assets/*` with `X-WordNest-User-Plan`) & upload script (`npm run upload:r2:all`) verified locally. `[[r2_buckets]]` is commented in `wrangler.toml`. | Create public `wordnest-media` (19 files · 13.44 MB) and private `wordnest-exam-assets-private` (160 files · 153.86 MB) — plus staging equivalents — uncomment `[[r2_buckets]]`, and run `npm run upload:r2:all`. |
| 4 | **Cloudflare Worker Secrets** (13 mandatory secrets) | **B** | **MISSING / OWNER ACTION** | All 13 secrets (`WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET`, `APP_ORIGIN`, `APP_RECONCILE_URL`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_RETURN_BASE_URL`, `RESEND_API_KEY`, `WORDNEST_EMAIL_FROM`, `GEMINI_API_KEY`) audited against `cloudflare/d1-worker/src/types.ts`. | Run `npx wrangler secret put <NAME> [--env staging]` for all 13 secrets inside `cloudflare/d1-worker/`, then `npx wrangler deploy [--env staging]`. |
| 5 | **PayOS Sandbox & Production Readiness** | **B / E** | **OWNER ACTION / PROVIDER DEPENDENCY** | HMAC-SHA256, atomic fulfillment, duplicate/concurrent idempotency, reconciliation, Admin expired/cancelled rescue, and cross-plan 409 guards verified locally. | Link receiving bank account on `my.payos.vn`, obtain live/test PayOS keys, configure Webhook URL (`https://api.wordnest.io.vn/webhooks/payos`), and execute 1 live 2,000 VND test (`WORDNEST_ENABLE_2K_TEST_SKU=1`, then set back to `0`). |
| 6 | **Resend Domain Verification (SPF / DKIM / DMARC)** | **B / E** | **PROVIDER DEPENDENCY** | Email sender, staging `NEXT_PUBLIC_APP_URL` receipt links, and HTML templates verified locally (`src/lib/email-resend.server.ts`). | Add `wordnest.io.vn` in Resend, add SPF/DKIM/DMARC records in Cloudflare DNS, wait for green **Verified** status, and test inbox delivery to Gmail + Outlook. |
| 7 | **Google OAuth Callback Configuration** | **B** | **OWNER ACTION** | OAuth PKCE/state flow verified (`src/app/api/auth/google/*`). | Create Web OAuth Client in Google Cloud Console with redirect URI `https://wordnest.io.vn/api/auth/google/callback` (and staging URI); set `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`. |
| 8 | **Gemini API Budget Limits & Hard Quota Cap** | **B / D** | **OWNER ACTION** | Plan 1 Aoede/Tutor quota enforcement & 0 VND Edge TTS fallback verified locally. | Configure Google Cloud Billing monthly budget alert (`500k–1M VND`, alerts at `50% / 80% / 100%`) and set hard RPM cap (recommended `60 RPM` initially) before 01/01/2027 Aoede 2x pricing. |
| 9 | **Legal Operator / Organization Information (`NEXT_PUBLIC_OPERATOR_*`)** | **D** | **OWNER ACTION** | Legal pages (`/dieu-khoan`, `/chinh-sach-bao-mat`, `/chinh-sach-hoan-tien`) render `NEXT_PUBLIC_OPERATOR_*` dynamically. | Owner must confirm real legal entity / individual operator name, address, support hotline, and Zalo OA link and set `NEXT_PUBLIC_OPERATOR_*`. |
| 10 | **Founders Discount Policy** | **D** | **OWNER ACTION** | Coupon system (`percent`, `fixed`, `club_activation`, per-user redemption) verified locally. | Owner must decide exact Founders coupon code, discount %, max uses, and expiry date before launch announcement. |
| 11 | **Final Commercial Pricing (Plan 1 SSOT)** | **A** | **VERIFIED** | Locked in `src/lib/billing-catalog.ts` & `src/lib/shared-payos-core.ts` (`Tự Học 149k/năm`, `Gia Sư Pro 69k/tháng · 179k/3 tháng`, `CLB 39k/HV/tháng · 149k/4 tháng`), verified across all UI/API/tests. | No engineering change needed unless Owner explicitly revises pricing. |
| 12 | **Production & Staging Environment Variables (Vercel/VPS)** | **B** | **MISSING / OWNER ACTION** | `ENV_PRODUCTION_TEMPLATE.md` complete & consistent with code. No `.env.staging` provisioned yet. | Populate all staging/prod env vars including `COMMERCIAL_BUILD=true`, `NEXT_PUBLIC_COMMERCIAL_BUILD=true`, `TRUSTED_PROXY_HEADER`, `WORDNEST_ENABLE_2K_TEST_SKU=0`, and optional `SENTRY_DSN` / `NEXT_PUBLIC_POSTHOG_KEY`. |

---

## 2. Hard Launch-Blocking Summary (Why Commercial Launch is Currently NO-GO)

Code, tests, security controls, and builds are **ENGINEERING PASS**, but **COMMERCIAL LAUNCH MUST REMAIN `NO-GO`** until the Owner completes these **RED / External Production Gates**:
1. Provision real Cloudflare D1 (`database_id`) + apply `schema.sql` (or `0002`–`0014`) + upload 179 R2 assets + deploy Cloudflare Worker with all 13 secrets.
2. Verify `wordnest.io.vn` DNS, Resend SPF/DKIM/DMARC, and Google OAuth redirect URI.
3. Configure live PayOS webhook + complete 1 real 2,000 VND end-to-end payment + webhook + receipt email verification (then disable `WORDNEST_ENABLE_2K_TEST_SKU=0`).
4. Set Google Cloud Billing hard budget alert + RPM quota cap for Gemini API.
5. Fill real legal operator details (`NEXT_PUBLIC_OPERATOR_*`) and confirm Founders coupon parameters.
6. Merge `integration/wordnest-production-readiness` into `main` (explicit Owner authorization required — `main` remains untouched at `795005f`).
