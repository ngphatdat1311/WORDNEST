# WordNest v3.4.0 — Controlled Production Launch Checklist (For Prompt 9)

**Policy:** Every precondition below MUST be signed off by the Owner before merging `integration/wordnest-production-readiness` into `main` (`795005f`) or deploying Production.

---

## 1. Preconditions (Owner Sign-Off Required)
- [x] Engineering & Security Certification complete (`797+` unit/integration tests, `11/11` Playwright E2E, `0` critical/high advisories).
- [x] Full Staging environment live & verified (`https://staging.wordnest.io.vn` + `wordnest-d1-api-staging`, 9/9 secrets, Google OAuth, Resend, Gemini, PayOS Staging channel, live D1 backup & disposable restore drill passed).
- [ ] Run 1 live Staging E2E walkthrough on `https://staging.wordnest.io.vn` (OTP email, Google OAuth login, 2,000 VND PayOS test checkout + webhook, AI Tutor Cô My).
- [ ] Populate missing Production env vars on Vercel Production (`NEXT_PUBLIC_MEDIA_BASE_URL`, Production `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_OPERATOR_*` legal fields) and Production Worker (`APP_ORIGIN`, `WORDNEST_EMAIL_FROM`, verify `PAYOS_RETURN_BASE_URL` → Production Worker).
- [ ] Configure Google Cloud Billing monthly budget alert (`500k–1M VND`) + Gemini RPM cap (`60 RPM`) before `01/01/2027`.
- [ ] Capture pre-launch Production D1 Time Travel bookmark & verified SQL backup (`npm run db:backup:verify -- --env production --confirm-production-export`).

## 2. Exact Zero-Downtime Deployment Order (Prompt 9 — Requires Explicit Owner Approval)
1. **R2 Assets First:** Upload 19 public + 160 private assets (`R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all`).
2. **D1 Migrations Second:** Run `npm run db:migrate:safe -- --env production --database-id 20dd9b84-efe0-415e-a7c5-df4c22466609 --confirm-production-migration` (dry-run → `--apply`).
3. **Production Worker Third:** Set real `database_id` & uncomment `EXAM_ASSETS` locally in `wrangler.toml`, deploy `cd cloudflare/d1-worker && npx wrangler deploy`, verify `GET /health` returns `db: "ok", r2Bound: true`.
4. **Merge to `main` & Vercel Production Fourth:** Owner approves merge `integration/wordnest-production-readiness` → `main`; Vercel Production builds via `npm run build:commercial` (auto-scrubbing `public/` 253 third-party files).
5. **Post-Deployment Smoke & Monitoring Window (30 min):**
   - Verify `GET https://www.wordnest.io.vn/api/health` (`200`, `commercialBuild: true`, `X-Request-Id`), `/robots.txt` (allows indexing on Prod), `/exams-latex/toeic-ets-2024-rc-t1.tex` (`404`), `/api/auth/providers` (`googleEnabled: true, resendConfigured: true`).
   - Execute 1 controlled `2,000 VND` live PayOS smoke test, then set `WORDNEST_ENABLE_2K_TEST_SKU=0` on both Production Worker & Vercel Production and confirm `testSkuEnabled: false` in `/api/admin/system-health`.
   - Monitor Cloudflare Worker logs, Vercel logs, and `/health` uptime for 30 minutes before opening public traffic.
