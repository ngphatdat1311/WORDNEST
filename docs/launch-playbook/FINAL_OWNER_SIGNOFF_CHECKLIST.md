# WORDNEST v3.4.0 — Final Owner Sign-Off Checklist (Prompt 10/10)

> **Instructions for Owner:** Complete each unchecked item before promoting the release verdict from **CONDITIONAL GO** to **GO**. Do not commit or push `wordnest-social-*` directories.

---

## 1. Repository & Code Governance
- [ ] Review Prompt 1–9 changes using `docs/launch-playbook/SAFE_GIT_RELEASE_GUIDE.md`
- [ ] Confirm all 4 protected directories remain excluded from Git (`wordnest-social-account-setup/`, `wordnest-social-brand/`, `wordnest-social-content-plan/`, `wordnest-social-production/`)
- [ ] Run `git diff --check` and confirm no stray build artifacts or `.env*` files are staged
- [ ] Confirm release branch (`main`) and version (`3.4.0`)
- [ ] Approve commit scope and push to `origin main`

## 2. Production Infrastructure & Secrets
- [ ] Verify Vercel Production env vars (`COMMERCIAL_BUILD=true`, `NEXT_PUBLIC_COMMERCIAL_BUILD=true`, `WORDNEST_D1_WORKER_URL`, `WORDNEST_D1_API_SECRET`, `WORDNEST_SESSION_SECRET`, `WORDNEST_SECRETS_ENC_KEY`, `WORDNEST_CRON_SECRET`)
- [ ] Verify Cloudflare Worker (`wordnest-d1-api`) bindings (`DB`, `EXAM_ASSETS`) and matching secrets
- [ ] Verify Private R2 bucket (`wordnest-exam-assets-private`) has all 160 paid assets and zero public access
- [ ] Verify PayOS Production credentials, `WORDNEST_ENABLE_2K_TEST_SKU=0`, and webhook URL `https://www.wordnest.io.vn/api/billing/payos/webhook`
- [ ] Verify `NEXT_PUBLIC_OPERATOR_NAME`, `NEXT_PUBLIC_OPERATOR_ADDRESS`, `NEXT_PUBLIC_OPERATOR_TAX_ID`, `NEXT_PUBLIC_SUPPORT_EMAIL` in Vercel Production
- [ ] Verify Gemini API key pool (`GEMINI_API_KEYS`) and Resend (`RESEND_API_KEY`, `WORDNEST_EMAIL_FROM`)
- [ ] *(Optional)* Verify Google OAuth Production credentials & callback URI (`https://www.wordnest.io.vn/api/auth/google/callback`)
- [ ] *(Optional — if releasing Desktop)* Verify Electron code-signing certs & GitHub Releases (`WORDNEST-releases`)

## 3. Database Backup & Migration (`0015_query_indexes.sql`)
- [ ] Capture pre-release Production D1 backup checkpoint (`npm run db:backup:verify -- --env production --confirm-production-export`)
- [ ] Verify backup SHA-256 checksum, `PRAGMA integrity_check = ok`, and `0` FK violations
- [ ] Review additive migration `cloudflare/d1-worker/migrations/0015_query_indexes.sql`
- [ ] Run dry-run: `npm run db:migrate:safe -- --env production --database-id 20dd9b84-efe0-415e-a7c5-df4c22466609 --confirm-production-migration`
- [ ] Approve & apply `0015_query_indexes.sql` (`--apply`), deploy Worker (`wrangler deploy`), then deploy Vercel Production
- [ ] Verify `/health` (Worker) and `/api/health` (Web) return HTTP `200`

## 4. Monitoring & Incident Readiness
- [ ] Configure UptimeRobot (or equivalent) for `https://www.wordnest.io.vn/api/health` and Worker `/health`
- [ ] Configure Google Cloud Billing budget alerts (`50%`, `80%`, `100%`)
- [ ] Verify Cloudflare Workers Observability traces & Vercel Runtime Logs access
- [ ] Confirm incident owner contact & familiarity with `docs/launch-playbook/INCIDENT_RESPONSE_PLAN.md` and `ROLLBACK_AND_RECOVERY_PLAN.md`

## 5. Commercial Policy & Content Licensing
- [ ] Confirm Plan 1 pricing (`Free 0đ`, `Tự Học 149.000đ/năm`, `Gia Sư Pro 69.000đ/tháng & 179.000đ/3 tháng`, `CLB từ 39.000đ/HV/tháng`)
- [ ] Confirm Free-tier caps (`100` FSRS words, `5` custom lessons, `2` free TOEIC sample tests)
- [ ] Confirm zero copyrighted third-party publisher books in commercial build (`verify:commercial` PASS)
- [ ] Record Owner decisions on pending policies: `limits.freeDailyTutorTurns` dynamic override, Founders Early-Bird coupon rate, `maxActiveDevices` (`5` vs `10`), and partial-discount coupon capacity

---

## 6. Final Launch Decision & Sign-Off

**Release Decision (check one):**
- [ ] **GO** — Approved for public commercial launch
- [ ] **CONDITIONAL GO** — Approved with documented conditions above
- [ ] **NO-GO** — Launch held pending blocker resolution

| Role | Name | Decision | Date | Signature / Approval |
| :--- | :--- | :--- | :--- | :--- |
| **Project Owner** | | | | |
| **Technical / Engineering** | | | | |
| **Business / Commercial** | | | | |
| **Operations** | | | | |
