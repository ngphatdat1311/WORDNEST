# WordNest v3.4.0 — Final Release Blockers & Owner Action Checklist (Prompt 5)

**Date:** 2026-12-29  
**Current Decision:** **`A. ENGINEERING READY — READY FOR STAGING`**  
**Code-Level Blockers Remaining:** **ZERO (0)**  
**External / Owner-Controlled Blockers Remaining:** **6 Gate Groups** (must be completed before Staging verification and Production Go-Live)

---

## 1. Staging Deployment Blockers (Required to Move from `A` → `B: STAGING VERIFIED`)

1. **Provision Isolated Staging Cloudflare Resources (Owner Action):**
   - Create `wordnest-db-staging` D1 database, `wordnest-media-staging` & `wordnest-exam-assets-staging` R2 buckets (read-only check confirmed only production resources exist today).
   - Fill staging `database_id` & uncomment `[[env.staging.r2_buckets]]` locally in `cloudflare/d1-worker/wrangler.toml`.
   - Apply `schema.sql` to `wordnest-db-staging` and upload R2 staging assets (`STAGING_ENVIRONMENT_SETUP.md`).
2. **Set 13 Staging Worker Secrets & Deploy (`--env staging`) (Owner Action):**
   - Distinct random 64-char `WORKER_SECRET`, `SESSION_SECRET`, `SECRETS_ENC_KEY`, `CRON_SECRET`, plus Staging `APP_ORIGIN`, `PAYOS_*` (sandbox/test), `RESEND_API_KEY`, `GEMINI_API_KEY`.
3. **Execute Live Staging Smoke Tests (Owner + AI):**
   - Verify `GET /health` (`db: "ok", r2Bound: true`), Auth/OTP/OAuth, Private R2 paid exam gating, 1 PayOS sandbox/2,000 VND checkout + webhook + receipt, Direct-D1 AI quota refund, and 1 `wrangler rollback --env staging` + D1 Time Travel check.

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
