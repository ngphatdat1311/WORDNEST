# WordNest v3.4.0 — Final Certification Test Evidence (Prompts 5, 6 & 7)

**Date:** 2026-12-29  
**Branch:** `feature/staging-full-deployment` → `integration/wordnest-production-readiness`  
**Main Branch:** `795005f` (untouched)

---

## 1. Verification Scope Separation (Honest Evidence Boundary)

- **LOCAL VERIFIED:** All 10 automated engineering gates, **797/797** unit/integration tests (including live offline `wrangler 4.177.0` `MR-15 Repro`, `p6-staging-isolation.test.ts` 2/2, and `p7-staging-hardening.test.ts` 8/8), controlled `10/30/50/100` concurrent load test (`LOAD_TEST_REPORT.md`), commercial/Electron zero-leak builds, and **11/11** Playwright Chromium E2E suites.
- **STAGING VERIFIED (Cloudflare Backend — Prompts 6 & 7 Live Evidence):**
  - `wordnest-db-staging` (`db1873b6-8fab-49bc-9717-81c20d449872`, APAC): `schema.sql` executed (80 queries, 13.75 ms, **30 tables, 49 indexes**).
  - `wordnest-media-staging`: live CORS configured including `https://staging.wordnest.io.vn`.
  - `wordnest-d1-api-staging` (`https://wordnest-d1-api-staging.wordnest-phatdat.workers.dev`, Version `bb710d9b-287d-4285-a1d7-09a1a7b4e354`): `npm run smoke:staging` **4/4 PASS** (`GET /health` 200 `db: ok, r2Bound: true`, `GET /public/billing/return` 200 HTML, unauth quota 401, unauth private R2 401).
  - `wordnest-exam-assets-staging` (`EXAM_ASSETS` Private R2): live ACL verified (`unauth=401`, `free=403`, `pro=200` + `Cache-Control: private, no-store, max-age=0`).
  - Live Staging D1 write + Direct-D1 AI Quota Refund idempotency verified (`1 -> 0`, replay `duplicate: true, refunded: false`, synthetic rows cleaned up).
- **PRODUCTION VERIFIED:** **NONE** (production `wordnest-db`, `wordnest-media`, `wordnest-exam-assets-private`, `wordnest-d1-api` completely untouched).
- **NOT VERIFIED:** Staging Vercel frontend deployment (`staging.wordnest.io.vn`), live PayOS sandbox settlement, live Resend SPF/DKIM/DMARC inbox delivery, live Google OAuth callback, and 300 simultaneous concurrent users.

---

## 2. Final Quality Gate Execution Results (Prompt 7)

| # | Command | Executed | Passed | Failed | Skipped | Notes |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| 1 | `npx tsc --noEmit` | Yes | **PASS** | 0 | 0 | Next.js + tests 0 errors |
| 2 | `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit` | Yes | **PASS** | 0 | 0 | Cloudflare Worker 0 errors |
| 3 | `npm run lint` | Yes | **PASS** | 0 | 0 | ESLint 0 errors, 0 warnings |
| 4 | `npm test` | **797** | **797** | **0** | **0** | 111 suites (incl. `MR-15 Repro` 3/3, `p6` 2/2, `p7-staging-hardening` 8/8) |
| 5 | `npm run verify:commercial` | Yes | **PASS** | 0 | 0 | 24 exclusive exams, 0 copyright/Drive/chunk leaks |
| 6 | `npm run verify:toeic` | 24 exams | **24/24** | 0 | 0 | 0 hard failures, 0 warnings, 12/12 LC audio <=44m |
| 7 | `npm run preflight:prod` | 5 checks | **5/5** | 0 | 0 | `schema.sql`, `0002`→`0014`, `0009`/`0013` hazards, `.vercelignore`, Staging isolation |
| 8 | `npm run build:commercial` | Yes | **PASS** | 0 | 0 | 131 client chunks scanned (0 violations), 255 3rd-party assets scrubbed |
| 9 | `npm run build:electron` | Yes | **PASS** | 0 | 0 | 2,607 standalone files scanned (0 secret/runtime/paid-asset leaks) |
| 10 | `npm run test:e2e` | **11** | **11** | **0** | **0** | Playwright Chromium Desktop + Mobile 390px (0 console/page errors) |
| 11 | `npm run smoke:staging` | **4** | **4** | **0** | **0** | Live remote `wordnest-d1-api-staging` (`bb710d9b-287d-4285-a1d7-09a1a7b4e354`) |
| 11 | `npm audit --omit=dev` | Yes | **Triaged** | 0 high/crit | — | 0 critical, 0 high, 2 moderate (`semver` inside optional `electron-updater`, non-exploitable) |
