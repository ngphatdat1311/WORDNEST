# WordNest v3.4.0 — Production Infrastructure Readiness & Resource Inventory

**Date:** 2026-12-29 (Prompt 8/10 — Read-Only Production Inspection + Live Staging Parity)  
**Authorization Status:** Preparation ONLY — ZERO Production resources were modified or deployed in Prompt 8.  
**Main Baseline:** `795005f` (untouched) | **Integration Branch:** `integration/wordnest-production-readiness`

---

## 1. Live Production vs. Staging Resource Inventory (Read-Only Verified)

| Layer | Production Resource (UNTOUCHED) | Staging Resource (LIVE & VERIFIED) | Isolation |
| :--- | :--- | :--- | :---: |
| **Cloudflare Account** | `Phatdatggg@gmail.com's Account` (`1874863b676eed3e8963840c84deda43`) | Same account, dedicated Staging bindings | Isolated |
| **Cloudflare D1** | `wordnest-db` (`20dd9b84-efe0-415e-a7c5-df4c22466609`, `1.20 MB`) | `wordnest-db-staging` (`db1873b6-8fab-49bc-9717-81c20d449872`, `0.50 MB`) | **100% Isolated** |
| **Cloudflare R2 (Public)** | `wordnest-media` (created `2026-12-28`) | `wordnest-media-staging` (CORS configured live) | **100% Isolated** |
| **Cloudflare R2 (Private)** | `wordnest-exam-assets-private` (created `2026-12-28`; binding commented in `wrangler.toml`) | `wordnest-exam-assets-staging` (`EXAM_ASSETS` bound & ACL verified `401/403/200`) | **100% Isolated** |
| **Cloudflare Worker** | `wordnest-d1-api.wordnest-phatdat.workers.dev` (currently on older `main` code — `/health` lacks `db` & `r2Bound` fields) | `wordnest-d1-api-staging.wordnest-phatdat.workers.dev` (Version `bb710d9b-287d-4285-a1d7-09a1a7b4e354`, 9/9 secrets, `smoke:staging` 4/4 PASS) | **100% Isolated** |
| **Vercel Project** | `dat-fc7b/wordnest` (Node `22.x`, `www.wordnest.io.vn`, `wordnest.io.vn` 308 → `www`) | `https://staging.wordnest.io.vn` (Preview branch `integration/wordnest-production-readiness`, HTTPS Valid, `noindex`, 6/6 live probes PASS) | **100% Isolated** |
| **DNS (Cloudflare)** | `wordnest.io.vn` & `www.wordnest.io.vn` → `64.29.17.65` / `216.198.79.65` (`4f865dd9772b2d36.vercel-dns-017.com`) | `staging.wordnest.io.vn` → `4f865dd9772b2d36.vercel-dns-017.com` (`DNS only`) | **100% Isolated** |

---

## 2. Production Secret & Env Var Gap Analysis (Names Only — Zero Values Exposed)

### Cloudflare Production Worker (`wordnest-d1-api`)
- **Configured (11 secrets verified via `wrangler secret list`):** `APP_RECONCILE_URL`, `CRON_SECRET`, `GEMINI_API_KEY`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_CLIENT_ID`, `PAYOS_RETURN_BASE_URL`, `RESEND_API_KEY`, `SECRETS_ENC_KEY`, `SESSION_SECRET`, `WORKER_SECRET`.
- **Action Required in Prompt 9 (Before Production Worker Deploy):**
  1. Set `APP_ORIGIN` (`https://www.wordnest.io.vn` or canonical `https://wordnest.io.vn`) and `WORDNEST_EMAIL_FROM` (`WordNest <no-reply@wordnest.io.vn>`).
  2. Verify `PAYOS_RETURN_BASE_URL` points to the Production Worker origin (`https://wordnest-d1-api.wordnest-phatdat.workers.dev` or `https://api.wordnest.io.vn`) so `/public/billing/return` resolves HTTP 200 (never Next.js 404).
  3. Fill real `database_id = "20dd9b84-efe0-415e-a7c5-df4c22466609"` and uncomment `[[r2_buckets]]` (`EXAM_ASSETS` → `wordnest-exam-assets-private`) in `cloudflare/d1-worker/wrangler.toml` before `wrangler deploy`.
  4. Ensure `WORDNEST_ENABLE_2K_TEST_SKU` is unset or `0` after 1 live 2,000 VND verification.

### Vercel Production (`dat-fc7b/wordnest`, Production target)
- **Configured (20 vars verified via `vercel env ls production`):** `RESEND_API_KEY`, `COMMERCIAL_BUILD`, `NEXT_PUBLIC_COMMERCIAL_BUILD`, `NEXT_PUBLIC_SHOW_IELTS`, `NEXT_PUBLIC_SHOW_EXTERNAL_EXAMS`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, `WORDNEST_AUTH_MODE`, `WORDNEST_D1_WORKER_URL`, `WORDNEST_D1_API_SECRET`, `WORDNEST_SESSION_SECRET`, `WORDNEST_SECRETS_ENC_KEY`, `WORDNEST_CRON_SECRET`, `WORDNEST_ADMIN_PASSWORD`, `TRUSTED_PROXY_HEADER`, `GEMINI_API_KEY`, `GEMINI_API_KEYS`, `WORDNEST_ENABLE_2K_TEST_SKU`, `WORDNEST_EMAIL_FROM`, `NEXT_PUBLIC_POSTHOG_HOST`.
- **Action Required in Prompt 9 (Before Production Go-Live):**
  1. Add `NEXT_PUBLIC_MEDIA_BASE_URL` (`https://media.wordnest.io.vn`) after uploading public R2 assets (`npm run upload:r2:all`).
  2. Create dedicated **Production** Google OAuth Client (separate from `WordNest Staging`) with callback matching canonical domain (`https://www.wordnest.io.vn/api/auth/google/callback` or `https://wordnest.io.vn/api/auth/google/callback`) and set `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` on Production.
  3. Set real operator legal env vars (`NEXT_PUBLIC_OPERATOR_LEGAL_NAME`, `NEXT_PUBLIC_OPERATOR_ADDRESS`, `NEXT_PUBLIC_OPERATOR_HOTLINE`).
  4. Confirm `WORDNEST_ENABLE_2K_TEST_SKU=0` on Production after 1 live 2,000 VND smoke test.
