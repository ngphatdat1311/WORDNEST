# WordNest v3.4.0 — Final Release Blockers & Owner Action Checklist (Prompt 7/10)

**Date:** 2026-12-29 (Updated Prompt 7 — Staging Worker Hardened & Redeployed, R2 CORS Live, Vercel Copyright/SEO/Auth/AI Refund Gaps Closed)  
**Current Decision:** **`PARTIALLY COMPLETED — OWNER ACTION REQUIRED`** *(Cloudflare Staging Backend — D1, R2 + CORS, Worker `bb710d9b-287d-4285-a1d7-09a1a7b4e354` — is live & smoke-verified 4/4; Staging Web Frontend on Vercel + 5 external provider sandbox keys + Google OAuth Staging URI await Owner)*  
**Code-Level Blockers Remaining:** **ZERO (0)**  

---

## 1. Remaining Staging Completion Blockers (Owner Action Required)

- [x] **COMPLETED (Prompts 6 & 7):** Dedicated Cloudflare Staging D1 (`wordnest-db-staging` / `db1873b6-8fab-49bc-9717-81c20d449872`, 30 tables, 49 indexes), R2 buckets (`wordnest-media-staging` with live CORS incl. `https://staging.wordnest.io.vn` + `wordnest-exam-assets-staging`), Staging Worker (`https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev`, Version `bb710d9b-287d-4285-a1d7-09a1a7b4e354`, `PAYOS_RETURN_BASE_URL` fixed to Staging Worker, `MEDIUM-5` preserved), 4 core cryptographic secrets, and `npm run smoke:staging` (4/4 PASS) are **LIVE & VERIFIED**.
- [x] **COMPLETED (Prompt 7):** Closed all code-level Staging blockers: Git-connected Vercel `public/` copyright scrub (`VERCEL=1`), Staging `robots.txt` + `X-Robots-Tag: noindex`, Electron `RUNTIME_ENV_ALLOWLIST` Staging URL support, Google OAuth `dbIsDeviceActive` + `timingSafeEqual` + device cookie rotation, password reset OTP validation order, Resend error redaction, and Direct-D1 AI quota refunds across `tutor-tts`, `tutor-companion` (5/5 modes), and `youtube/transcript`.

1. **Deploy Staging Web Frontend (`staging.wordnest.io.vn`) on Vercel & Sync 4 Shared Secrets (Owner Action — Vercel CLI currently logged out):**
   - Run `npx vercel login` (or configure via Vercel Dashboard → Project linked to `integration/wordnest-production-readiness`, Node 22.x, Build Command `npm run build:commercial`).
   - Set Staging env vars from `docs/launch-playbook/STAGING_ENVIRONMENT_SETUP.md` Section 5 (pointing `WORDNEST_D1_WORKER_URL=https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev`) and synchronize the 4 Staging cryptographic secrets (`WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET`) identically between Vercel Staging and `npx wrangler secret put <NAME> --env staging`.
   - Attach custom domain `staging.wordnest.io.vn` and run `STAGING_WEB_URL=https://staging.wordnest.io.vn npm run smoke:staging`.
2. **Set 5 External Provider Staging Secrets on `wordnest-d1-api-staging` & Vercel Staging (Owner Action):**
   - `npx wrangler secret put PAYOS_CLIENT_ID --env staging` *(PayOS Sandbox / Test Channel ONLY)*
   - `npx wrangler secret put PAYOS_API_KEY --env staging`
   - `npx wrangler secret put PAYOS_CHECKSUM_KEY --env staging`
   - `npx wrangler secret put RESEND_API_KEY --env staging` *(controlled test addresses only)*
   - `npx wrangler secret put GEMINI_API_KEY --env staging` *(dedicated Staging key with budget cap)*
3. **Configure Google OAuth Staging Client & Execute Full Live External E2E (Owner Action):**
   - Add `https://staging.wordnest.io.vn/api/auth/google/callback` to Google Cloud Console Authorized Redirect URIs and set `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` on Vercel Staging.
   - Run 1 PayOS sandbox/2,000 VND test checkout + webhook + receipt email + Google OAuth login on `staging.wordnest.io.vn`.

---

## 2. Production Go-Live Blockers (Required to Move from `B` → `C: PRODUCTION RELEASE CANDIDATE` → Live)

4. **Production DNS, Resend & Google OAuth (Owner + Provider Dependency):**
   - Point `wordnest.io.vn`, `media.wordnest.io.vn`, `api.wordnest.io.vn` on Cloudflare DNS.
   - Verify `wordnest.io.vn` SPF/DKIM/DMARC in Resend and test inbox delivery to Gmail + Outlook.
   - Configure Google OAuth redirect URI `https://wordnest.io.vn/api/auth/google/callback`.
5. **Commercial, Billing & Cost Guardrails (Owner Decision):**
   - Configure Google Cloud Billing monthly budget alert (`500k–1M VND`) + hard Gemini RPM cap (`60 RPM`) before `01/01/2027` Aoede 2x pricing.
   - Populate real legal operator env vars (`NEXT_PUBLIC_OPERATOR_*`) and finalize Founders Early-Bird coupon parameters.
   - Complete 1 live `2,000 VND` PayOS verification on Production, then disable `WORDNEST_ENABLE_2K_TEST_SKU=0`.
6. **Git Merge to `main` & Production Deploy (RED — Explicit Owner Approval Required):**
   - Review and merge `integration/wordnest-production-readiness` into `main` (`main` remains untouched at `795005f`).

*(Full 12-item configuration matrix with A–E & P3 classifications is maintained in `docs/launch-playbook/PRODUCTION_BLOCKERS.md`.)*
