# WordNest v3.4.0 — Final Certification Test Evidence (Prompts 5–8)

**Date:** 2026-12-29  
**Branch:** `feature/production-infrastructure-readiness` → `integration/wordnest-production-readiness`  
**Main Branch:** `795005f` (untouched)

---

## 1. Verification Scope Separation (Honest Evidence Boundary)

- **LOCAL VERIFIED:** All 11 automated engineering gates, **801/801** unit/integration tests (including live offline `wrangler 4.177.0` `MR-15 Repro`, `p6` 2/2, `p7` 8/8, and `p8-production-readiness.test.ts` 4/4), controlled `10/30/50/100` concurrent load test (`LOAD_TEST_REPORT.md`), commercial/Electron zero-leak builds, and **11/11** Playwright Chromium E2E suites.
- **STAGING VERIFIED (Full Stack + Live DR Drill — Prompts 6–8 Live Evidence):**
  - `wordnest-db-staging` (`db1873b6-8fab-49bc-9717-81c20d449872`, APAC): `schema.sql` executed (80 queries, 13.75 ms, **30 tables, 49 indexes**); **live backup & disposable SQLite restore drill PASSED** (`npm run db:backup:verify`: `15,846 bytes`, SHA-256 `02975e60d4620f27097b1bd2594fedb2ed7b5489d39127c8c8428c7d45f065c7`, max stmt `231 bytes`, `PRAGMA integrity_check = ok`, `0` FK violations, 30 tables, 49 indexes); `db:migrate:safe` dry-run PASSED.
  - `wordnest-media-staging`: live CORS configured including `https://staging.wordnest.io.vn`.
  - `wordnest-d1-api-staging` (`https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev`, Version `bb710d9b-287d-4285-a1d7-09a1a7b4e354`): **9/9 secrets confirmed**; `npm run smoke:staging` **4/4 PASS**.
  - `wordnest-exam-assets-staging` (`EXAM_ASSETS` Private R2): live ACL verified (`unauth=401`, `free=403`, `pro=200` + `Cache-Control: private, no-store, max-age=0`).
  - **Vercel Staging Frontend (`https://staging.wordnest.io.vn`, Inspect `6cSw9UbuU8Ttyv7D5ggsGsff4oEX`):** Live verified 6/6 via `vercel curl` (`GET /api/health` 200 + `noindex`, `/robots.txt` `Disallow: /`, copyright `404`, `/api/auth/providers` `googleEnabled: true, resendConfigured: true`, `/api/auth/google/start` `307` Staging callback, `/api/exam-pack-asset` `401`).
- **PRODUCTION VERIFIED (Live Go-Live Evidence — Prompt 9, `main` `377d1ea`):**
  - **Pre-Launch Backup (`wordnest-db`):** Time Travel bookmark `00000374-00000002-00005150-423413da790b3f6c1556df0e6b792a50`, SQL export `733,421 bytes` (SHA-256 `09c3f934e0448656be79e23d0975e9242ed9c7e421330a81bfcdf25b2bd14b19`), disposable SQLite restore `PRAGMA integrity_check = ok`, `0` FK violations.
  - **Migrations `0011`–`0014` Applied:** 0 row loss (`users: 4, orders: 1, subscriptions: 1, user_progress: 4`), 31 tables, 49 indexes, bookmark `00000375-00000014-00005150-ee57b1013527deeff4f108784d572256`.
  - **Production Worker (`0cedb0cb-14d6-457b-992c-25b9645a4f11`):** `GET /health` `200` (`db: "ok"`, `r2Bound: true`, `X-Request-Id`), `GET /public/billing/return` `200`, `POST /webhooks/payos` invalid HMAC `401`, unauth private R2 `401`.
  - **Vercel Production (`https://www.wordnest.io.vn`, Inspect `3hv95AiqU2bzEX5bK6rEzR98L86Q`):** `GET /api/health` `200` (`commercialBuild: true`, `X-Request-Id`, HSTS, `X-Frame-Options: DENY`, NO `noindex`), apex `308 → www`, `/robots.txt` `Allow: /` + `Sitemap`, copyright `404`, `/api/auth/providers` (`emailOtpEnabled: true`, `resendConfigured: true`, `googleEnabled: false`), `/api/exam-pack-asset` `401`, all 6 public/legal pages `200`.
- **PENDING POST-LAUNCH OWNER ITEMS (Prompt 10):** Production Google OAuth client (`GOOGLE_CLIENT_ID`/`SECRET`), legal operator env vars (`NEXT_PUBLIC_OPERATOR_*`), optional `NEXT_PUBLIC_MEDIA_BASE_URL`, Google Cloud Billing budget alert, and live Production transactional walkthrough.

---

## 2. Final Quality Gate Execution Results (Prompt 8)

| # | Command | Executed | Passed | Failed | Skipped | Notes |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| 1 | `npx tsc --noEmit` | Yes | **PASS** | 0 | 0 | Next.js + tests 0 errors |
| 2 | `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit` | Yes | **PASS** | 0 | 0 | Cloudflare Worker 0 errors |
| 3 | `npm run lint` | Yes | **PASS** | 0 | 0 | ESLint 0 errors, 0 warnings |
| 4 | `npm test` | **801** | **801** | **0** | **0** | 111 suites (incl. `MR-15 Repro` 3/3, `p6` 2/2, `p7` 8/8, `p8-production-readiness` 4/4) |
| 5 | `npm run verify:commercial` | Yes | **PASS** | 0 | 0 | 24 exclusive exams, 0 copyright/Drive/chunk leaks |
| 6 | `npm run verify:toeic` | 24 exams | **24/24** | 0 | 0 | 0 hard failures, 0 warnings, 12/12 LC audio <=44m |
| 7 | `npm run preflight:prod` | 5 checks | **5/5** | 0 | 0 | `schema.sql`, `0002`→`0014`, `0009`/`0013` hazards, `.vercelignore`, Staging isolation |
| 8 | `npm run build:commercial` | Yes | **PASS** | 0 | 0 | 131 client chunks scanned (0 violations), 255 3rd-party assets scrubbed |
| 9 | `npm run build:electron` | Yes | **PASS** | 0 | 0 | 2,607 standalone files scanned (0 secret/runtime/paid-asset leaks) |
| 10 | `npm run test:e2e` | **11** | **11** | **0** | **0** | Playwright Chromium Desktop + Mobile 390px (0 console/page errors) |
| 11 | `npm run smoke:staging` | **4** | **4** | **0** | **0** | Live remote `wordnest-d1-api-staging` (`bb710d9b-287d-4285-a1d7-09a1a7b4e354`) |
| 11 | `npm audit --omit=dev` | Yes | **Triaged** | 0 high/crit | — | 0 critical, 0 high, 2 moderate (`semver` inside optional `electron-updater`, non-exploitable) |
