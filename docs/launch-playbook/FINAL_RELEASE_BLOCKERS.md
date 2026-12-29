# WordNest v3.4.0 — Final Release Blockers & Owner Action Checklist (Prompt 5)

**Date:** 2026-12-29 (Updated Prompt 6 — Cloudflare Staging Backend Provisioned & Live-Verified)  
**Current Decision:** **`PARTIALLY READY — OWNER ACTION REQUIRED`** *(Cloudflare Staging D1, R2, and Worker are live & smoke-tested; Staging Web Frontend + External Provider Sandbox Credentials await Owner)*  
**Code-Level Blockers Remaining:** **ZERO (0)**  

---

## 1. Remaining Staging Completion Blockers (Owner Action Required)

- [x] **COMPLETED (Prompt 6):** Dedicated Cloudflare Staging D1 (`wordnest-db-staging` / `db1873b6-8fab-49bc-9717-81c20d449872`, 30 tables, 49 indexes), R2 buckets (`wordnest-media-staging`, `wordnest-exam-assets-staging`), Staging Worker (`https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev`), and 4 core cryptographic secrets (`WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET`) are **LIVE & SMOKE-VERIFIED** (`GET /health` 200 `db: "ok", r2Bound: true`, Private R2 ACL `401/403/200`, Direct-D1 AI Quota Refund idempotency verified).

1. **Set External Provider Staging Secrets on `wordnest-d1-api-staging` (Owner Action):**
   - `npx wrangler secret put PAYOS_CLIENT_ID --env staging` *(PayOS Sandbox / Test Channel ONLY)*
   - `npx wrangler secret put PAYOS_API_KEY --env staging`
   - `npx wrangler secret put PAYOS_CHECKSUM_KEY --env staging`
   - `npx wrangler secret put RESEND_API_KEY --env staging` *(controlled test addresses only)*
   - `npx wrangler secret put GEMINI_API_KEY --env staging`
2. **Deploy Staging Frontend (`staging.wordnest.io.vn`) on Vercel Preview / Staging Project (Owner Action):**
   - Configure `WORDNEST_D1_WORKER_URL=https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev` and rotate/sync the 4 staging secrets (`WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET`) between Worker `--env staging` and Vercel Staging project.
   - Add `https://staging.wordnest.io.vn/api/auth/google/callback` to Google OAuth Authorized Redirect URIs.
3. **Execute Full Staging E2E Smoke Tests (PayOS Sandbox + OAuth + Resend):**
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
