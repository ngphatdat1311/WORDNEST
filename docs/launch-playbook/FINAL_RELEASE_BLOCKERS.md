# WordNest v3.4.0 — Final Release Blockers & Owner Action Checklist (Prompt 7/10 — Staging Live)

**Date:** 2026-12-29 (Updated — Full Staging Deployed & Wired: Vercel `staging.wordnest.io.vn` + Cloudflare Worker + All 9 Secrets + Google OAuth + Resend + Gemini + PayOS Staging Channel)  
**Current Decision:** **`STAGING FULLY DEPLOYED & WIRED — READY FOR PROMPT 8 FULL E2E VERIFICATION`**  
**Staging Setup Blockers Remaining:** **ZERO (0)**  

---

## 1. Staging Completion Checklist (ALL COMPLETED — DO NOT REPEAT IN FUTURE SESSIONS)

- [x] **Cloudflare Staging Backend (Prompts 6 & 7):** `wordnest-db-staging` (`db1873b6-8fab-49bc-9717-81c20d449872`, 30 tables, 49 indexes), `wordnest-media-staging` (live CORS incl. `https://staging.wordnest.io.vn`), `wordnest-exam-assets-staging` (`EXAM_ASSETS`), Staging Worker `https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev` (Version `bb710d9b-287d-4285-a1d7-09a1a7b4e354`, `npm run smoke:staging` 4/4 PASS).
- [x] **Vercel Staging Frontend & Custom Domain (`https://staging.wordnest.io.vn`):** Linked to branch `integration/wordnest-production-readiness` (Node 22.x, `build:commercial`), CNAME `staging` → `4f865dd9772b2d36.vercel-dns-017.com` (DNS only), HTTPS Valid, `X-Robots-Tag: noindex, nofollow`, `/robots.txt` `Disallow: /`, copyright 404 verified, Vercel Deployment Protection active.
- [x] **4 Shared Cryptographic Secrets Synchronized:** `WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET` identically synchronized between Cloudflare Worker `--env staging` and Vercel Preview (`integration/wordnest-production-readiness`) + dedicated Staging `WORDNEST_ADMIN_PASSWORD`.
- [x] **All External Staging Integrations Configured & Live-Verified:**
  - **Google OAuth Staging:** Dedicated client `WordNest Staging` with `https://staging.wordnest.io.vn/api/auth/google/callback`; `/api/auth/providers` → `googleEnabled: true`; `/api/auth/google/start` → `307` to Google with exact Staging callback.
  - **Resend Staging:** Dedicated key `wordnest-staging` configured on both Vercel Preview & Worker `--env staging`; `/api/auth/providers` → `resendConfigured: true`.
  - **Gemini Staging:** Dedicated key `wordnest-staging` configured on both Vercel Preview & Worker `--env staging`.
  - **PayOS Staging:** Dedicated channel `WordNest Staging` created on `my.payos.vn`, Webhook URL pointed to `https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev/webhooks/payos`, all 3 keys (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`) uploaded to Worker `--env staging` (9/9 secrets confirmed via `wrangler secret list --env staging`).
- [ ] **Next Step (Prompt 8/10):** Run full live Staging E2E journeys on `https://staging.wordnest.io.vn` (synthetic OTP email, Google OAuth login, 2,000 VND PayOS test transaction + webhook, Gemini AI Tutor + quota refund).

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
