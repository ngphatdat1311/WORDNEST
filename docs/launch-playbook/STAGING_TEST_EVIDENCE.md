# WordNest v3.4.0 — Staging & External Integration Test Evidence (Prompts 3 & 4)

**Date:** 2026-12-29  
**Branch:** `feature/staging-deployment` → `integration/wordnest-production-readiness`  
**Environment Scope:** Local isolated verification (Next.js 16.4.6 standalone + Cloudflare Worker SQLite D1 harness + offline `wrangler 4.177.0` + Playwright Chromium) + read-only Cloudflare account inspection (`wrangler whoami`, `d1 list`, `r2 bucket list`). **Zero production resources or real-money payment channels were modified.**

---

## 1. Staging Provisioning Inspection (Updated Prompt 4)

- Checked local workspace env filenames (values strictly redacted): `.env.example`, `.env.local`, `.env.production.ready`, `.env.vercel.io.vn`. No `.env.staging` exists.
- Read-only Cloudflare account check (`wrangler d1 list` & `wrangler r2 bucket list`) confirmed **only production resources** currently exist (`wordnest-db`, `wordnest-media`, `wordnest-exam-assets-private`). **Zero dedicated staging resources** (`wordnest-db-staging`, `wordnest-media-staging`, `wordnest-exam-assets-staging`) exist yet.
- `cloudflare/d1-worker/wrangler.toml` holds `[env.staging]` with `<YOUR_STAGING_D1_DATABASE_ID>`, and `scripts/preflight-prod-check.mjs` now hard-blocks `[env.staging]` from sharing `database_id` or `database_name = "wordnest-db"` with production.
- **Conclusion:** Remote Staging is **NOT YET DEPLOYED**; setup commands are ready in `STAGING_ENVIRONMENT_SETUP.md`.

---

## 2. Automated Verification & Regression Evidence

All commands executed directly on `feature/staging-deployment` after applying all Prompt 4 fixes:

| Check | Status | Exact Result |
| :--- | :---: | :--- |
| `npx tsc --noEmit` | **PASS** | 0 errors |
| `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit` | **PASS** | 0 errors |
| `npm run lint` | **PASS** | 0 errors, 0 warnings |
| `npm test` | **PASS** | **787/787 PASS · 0 fail · 0 skipped** (110 suites, incl. `MR-15 Repro` 3/3 + `p2-release-validation` 5/5 + `p3-staging-hardening` 4/4 + `p4-staging-deployment-hardening` 3/3) |
| `npm run verify:commercial` | **PASS** | 24 exclusive exams, 0 third-party books, 0 Drive links, 0 chunk leaks |
| `npm run verify:toeic` | **PASS** | 24/24 exams PASS (verified unchanged since Prompt 3; no `.tex`/audio changes in Prompt 4) |
| `npm run preflight:prod` | **PASS** | 5/5 PASS (fresh `schema.sql` + legacy `0002`→`0014` + `0009`/`0013` hazards + `.vercelignore` + staging isolation guard + audio) |
| `npm run build:commercial` | **PASS** | 131 client JS chunks scanned (0 violations), 255 third-party assets scrubbed |
| `npm run build:electron` | **PASS** | 2,612 standalone files scanned (0 secret/runtime-data/paid-asset leaks) |
| `npm run test:e2e` | **PASS** | **11/11 Playwright Chromium E2E suites PASS** (0 page errors, 0 console errors) |

---

## 3. Failure-Mode & Outage Resilience Matrix (Verified Locally)

| Failure Scenario | Expected Safe Behavior | Verified Behavior | Evidence |
| :--- | :--- | :--- | :--- |
| **Cloudflare D1 outage during Worker `/health`** | Return HTTP `503` `{ ok: false, db: 'unreachable' }` | **PASS** (200 when healthy, 503 when D1 throws) | `tests/p3-staging-hardening.test.ts` |
| **Transient D1 outage during active Web session** | Fail closed (`503`) WITHOUT wiping `wn_session` cookie | **PASS** (`dbCheckDeviceStatus` returns `'error'` → HTTP `503`, cookies untouched) | `src/lib/auth/auth-devices.server.ts`, `src/app/api/auth/me/route.ts` |
| **Private R2 `503`/`5xx` outage** | Return HTTP `503` retryable error + cancel unread stream | **PASS** (no longer misreported as `404`) | `src/app/api/exam-pack-asset/route.ts` |
| **PayOS malformed JSON webhook** | Return HTTP `400` (not `500`) | **PASS** | `tests/p3-staging-hardening.test.ts` |
| **PayOS late webhook on `expired` order** | Automated webhook returns `422` (`MEDIUM-5`); Admin `manual-fulfill` rescues idempotently | **PASS** (422 on webhook, 200 on Admin rescue, `alreadyPaid: true` on replay) | `tests/p3-staging-hardening.test.ts`, `tests/payos-phase2-worker.test.ts` |
| **OTP registration with typo in password** | Reject `400` WITHOUT burning 6-digit OTP | **PASS** (subsequent valid submit returns `201`) | `tests/p3-staging-hardening.test.ts` |
| **Packaged Electron without `electron-updater`** | Skip silent auto-updater without startup crash | **PASS** (`Boolean(autoUpdater)` guard) | `electron/updater-bridge.js` |
| **Unexpired OTP burst (>3,000 unique keys)** | Bounded memory via LRU eviction at 3,000 entries | **PASS** (3,100 unique keys handled cleanly) | `tests/p3-staging-hardening.test.ts` |
| **Staging receipt email link isolation** | Uses `NEXT_PUBLIC_APP_URL` instead of hardcoded prod URL | **PASS** (`https://staging.wordnest.io.vn`) | `tests/p3-staging-hardening.test.ts` |

---

## 4. Minimum Owner Actions to Execute Live Staging Smoke Test

1. Create staging D1 database `wordnest-db-staging` and paste its `database_id` locally into `[env.staging]` of `cloudflare/d1-worker/wrangler.toml`.
2. Create staging R2 buckets `wordnest-media-staging` (public) and `wordnest-exam-assets-staging` (private), uncomment `[[env.staging.r2_buckets]]`, and upload test assets.
3. Set staging Worker secrets via `npx wrangler secret put <KEY> --env staging` and deploy: `npx wrangler deploy --env staging`.
4. Verify `GET https://wordnest-d1-api-staging.<account>.workers.dev/health` returns `200 { ok: true, db: "ok", r2Bound: true }`.
5. Run 1 staging PayOS test checkout (`WORDNEST_ENABLE_2K_TEST_SKU=1`) + webhook + receipt email + Private R2 paid TOEIC asset fetch.
