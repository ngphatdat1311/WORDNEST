# WORDNEST — AUTONOMOUS AGENT TASK BOARD

> **Last Updated:** 2026-12-29 (Prompt 6/10 Staging Cloudflare Provisioning Complete)  
> **Orchestrator:** AGENT 00 (CTO)  
> **Integration Branch:** `integration/wordnest-production-readiness` (branched from `main` @ `795005f`)

---

## Phases Status

| Phase | Name | Status | Branch(es) Pushed |
|---|---|---|---|
| **S00** | Full Project Audit & Baseline Verification | **COMPLETED** | `integration/wordnest-production-readiness` |
| **S01** | Security, Infrastructure, Backend Commercial & Learning/AI | **COMPLETED** | `origin/feature/security-hardening`, `origin/feature/backend-commercial`, `origin/feature/learning-ai` |
| **S02** | Frontend UX, Design System Dark-Mode & Public Funnel | **COMPLETED** | `origin/feature/frontend-ux` |
| **S03** | QA, CI/CD, Commercial Build, Electron Release & Launch Docs | **COMPLETED** | `origin/feature/qa-release`, `origin/feature/launch-readiness` |
| **S04** | Integration Merge, Full Verification & Live Playwright QA | **COMPLETED** | `origin/integration/wordnest-production-readiness` |
| **S05** | Final Launch Readiness Report & Owner Handoff | **COMPLETED** | `origin/integration/wordnest-production-readiness` |
| **P2** | Independent Validation, MR-15 Closure, Load Test & Hardening | **COMPLETED** | `origin/feature/release-validation` → `origin/integration/wordnest-production-readiness` |
| **P3** | Staging Readiness & Real-World Integration Hardening | **COMPLETED** | `origin/feature/staging-readiness` → `origin/integration/wordnest-production-readiness` |
| **P4** | Direct-D1 Quota Refund, Electron OTP & Staging Deployment Setup | **COMPLETED** | `origin/feature/staging-deployment` → `origin/integration/wordnest-production-readiness` |
| **P5** | Final Release Certification & Go/No-Go Decision | **COMPLETED** | `origin/feature/final-release-certification` → `origin/integration/wordnest-production-readiness` |
| **P6** | Staging Cloudflare Provisioning & Live Smoke Verification | **COMPLETED (Backend)** | `origin/feature/staging-infrastructure-provisioning` → `origin/integration/wordnest-production-readiness` |

---

## Completed Engineering Tasks

- [x] `SEC-01`..`SEC-08`, `SEC-10`, `QA-06`: Admin session tracking/24h TTL/logout revocation, D1 distributed rate limiting, migration `0012` + Worker `tsconfig.json`, paginated `export-snapshot` + non-DR label, internal Worker Private R2 `/api/assets/*`, Electron `secret-store.js` fail-closed scrubbing, blocked Admin Email OTP reset, hardened `verifySameOriginRequest` & `d1-config` guard (`tests/s01-security-hardening.test.ts`).
- [x] `PROD-02`, `BE-02`..`BE-10`: Waitlist `note` + migration `0013`, teacher `clubName` lock & subscription cancel on seat revoke, Worker PayOS reconcile & admin own-order poll, atomic stacking CAS & `detectPlanTierSwitch`, D1 `turnId` dedup on `/api/commercial/quota`, duplicate active email guard, `saved_exam` tombstone + Free 403 sync loop + `wordsCount` column read, `local_file` `couponRedemptions` + pending coupon hold + keyed HMAC OTP hash, Chat batched contacts & same-ms read cursor (`tests/s01-backend-commercial.test.ts`).
- [x] `AI-01`..`AI-12`, `BE-01`: Fixed 307 LaTeX `[4pt]` leaks + `\texttt` + 6 unescaped `%` across paid `.tex` files, unified Cô My paid-exam asset loader for all 22 paid exams + 66 Part 1 photos, Aoede preview circuit-breaker fix, Free `mini_listening` hard exclusion, Worker token/thinking/Aoede caps, HTTP 413 short-circuit, stream `429 quotaExceeded` propagation, Mock grading letter remap, canonical bank mistake deduplication, `translate`/`youtube` proxy fixes (`tests/s01-learning-ai.test.ts`).
- [x] `FE-01`..`FE-10`, `PROD-01/03/06/09/10`: `APP_ENTRY_QUERY_KEYS` (`auth_error`, `google_auth`, `yt`) & `/?app=1`/`/?login=1` CTAs, B2B quote fields + Zalo + catch, Club Plan 1 copy & zero `"BYOK"` jargon, preserved keep-mounted exam session on tab switch, restored `progressResetAt` & removed `'namminh_vi'`, eliminated Dark Mode FOUC on marketing pages, Chat `loadOlderMessages` race/scroll-yank fix, semantic color tokens across 11 components, `useTutorVoice` Blob URL leak fix & secondary dialog a11y, OG/Twitter metadata & `v3.4`/`2.400 câu` sync (`tests/s02-frontend-ux.test.ts`).
- [x] `QA-01`..`QA-10`: Fail-closed `ffprobe` in `verify-toeic-validity.mjs`, `ffmpeg` + Worker `tsc` + `preflight:prod` + `build:commercial` in `ci.yml`, `.vercelignore` + `vercel.json`, `build.yml` macOS/Win/Linux asset gate, expanded `e2e-verify.mjs`, `preflight-prod-check.mjs --strict`, optional `electron-updater` guard, fail-closed OTA asset check & cross-platform `build:commercial` (`tests/s03-qa-release.test.ts`).
- [x] `PROD-04/05/07/08`: `GET /api/health`, synced all 6 launch playbooks to `v3.4.0` + `wordnest.io.vn` + Plan 1 SSOT + full Worker secrets + plain-Vietnamese Monitoring, Alerts, Incident Triage & DR Runbook (`tests/s03-health-and-docs.test.ts`).
- [x] Integration Fix: `src/app/page.tsx` `export const dynamic = 'force-dynamic'` + runtime-only `WORDNEST_ELECTRON_APP === '1'` check.
- [x] `P2-MR15`: Closed skipped `MR-15 Repro` test (`tests/d1-payload-limits-repro.test.ts` — 3/3 PASS via local cached `wrangler 4.177.0`, zero lockfile change; 780/780 total tests PASS, 0 skipped).
- [x] `VAL-SEC-01`..`04`: Admin password-change 24h TTL + `did` preservation, logout `wn_device_id` clearing, distributed OTP rate limit on `register/request-otp`, and `X-WordNest-User-Plan` header on `/api/assets/*` (`tests/p2-release-validation.test.ts`).
- [x] `VAL-PAY-01`..`04`: End-to-end cross-plan `confirmPlanSwitch` / 409 handling across API/libs/Modal, per-user coupon `userId` forwarding on D1 & `fulfillPaidOrderOnce`, Worker `GET /public/ai/aoede-turn-active` + `turnId` forwarding, D1 club subscription cancel + teacher member `granted_club_entitlement` / `granted_by_class_id` persistence (`tests/p2-release-validation.test.ts`).
- [x] `VAL-INFRA-01`, `VAL-INFRA-02`, `VAL-OPS-01`: Migration `0014_parity_indexes.sql`, `preflight-prod-check.mjs` `0002`→`0014` coverage, `system-health` `GEMINI_API_KEYS` support, and DR/backup runbook fixes in `FOUNDER_LAUNCH_HANDBOOK.md`.
- [x] `P2-LOAD`: Controlled local multi-user load test (`10`/`30`/`50`/`100` concurrent synthetic users, 0% error rate, p50/p95/p99 + RSS measured in `LOAD_TEST_REPORT.md`).
- [x] `P3-SEC/REL/PAY/UX`: Fixed 12 real-world staging & outage-resilience defects (`P3-SEC-01..04`, `P3-REL-01..04`, `P3-PAY-01..03`, `P3-UX-01`), added `tests/p3-staging-hardening.test.ts` (`784/784` PASS, `0` skipped), and delivered `STAGING_READINESS_REPORT.md` & `STAGING_TEST_EVIDENCE.md`.
- [x] `P4-3A/3B/3C`: Closed Direct-D1 atomic idempotent AI quota refund (`POST /api/commercial/quota/refund` + `refundQuotaIfConsumed`), Electron Desktop `cloud_gateway` OTP Web redirect UX (`emailOtpEnabled: false` + `DESKTOP_USE_WEB_AUTH` + `LoginGate.tsx`), Staging D1 isolation guard in `preflight-prod-check.mjs`, added `tests/p4-staging-deployment-hardening.test.ts` (`787/787` PASS, `0` skipped), and delivered `STAGING_ENVIRONMENT_SETUP.md` & `STAGING_DEPLOYMENT_REPORT.md`.
- [x] `P5-CERT`: Wired Direct-D1 `refundQuotaIfConsumed` across all 7/7 AI routes, completed cookie/sub-processor/AI-disclaimer legal disclosures, added `preflight:prod` to `build.yml`, fixed `redeem` strict `confirmPlanSwitch`, polished Desktop OTP URL/copy & `TranscriptOutlineDrawer` Escape, triaged `npm audit` (0 crit/high), and delivered `FINAL_RELEASE_CERTIFICATION.md`, `FINAL_SECURITY_REVIEW.md`, `FINAL_RELEASE_BLOCKERS.md`, `FINAL_TEST_EVIDENCE.md`.
- [x] `P6-STAGING`: Provisioned isolated Cloudflare Staging D1 (`wordnest-db-staging` / `db1873b6-8fab-49bc-9717-81c20d449872`, 30 tables, 49 indexes), R2 (`wordnest-media-staging`, `wordnest-exam-assets-staging`), deployed `wordnest-d1-api-staging` (`GET /health` 200 `db: ok, r2Bound: true`, Private R2 ACL `401/403/200`, live D1 quota refund idempotency verified), configured 4 core staging secrets, added Staging R2/URL isolation checks to `preflight-prod-check.mjs`, and added `tests/p6-staging-isolation.test.ts` (**789/789 PASS, 0 skipped**).

---

## Owner-Blocked Items (RED / YELLOW — Next Execution Batch Requires Owner)
- [ ] **BLOCKED-01 (RED):** Production Cloudflare DNS (`wordnest.io.vn`, `media.wordnest.io.vn`, `api.wordnest.io.vn`).
- [ ] **BLOCKED-02 (RED):** Production D1 `database_id`, Private R2 `EXAM_ASSETS`, `npm run upload:r2:all`, Worker secrets.
- [ ] **BLOCKED-03 (RED):** PayOS production keys, webhook, live `2.000đ` verification, `WORDNEST_ENABLE_2K_TEST_SKU=0`.
- [ ] **BLOCKED-04 (RED):** Resend DNS SPF/DKIM/DMARC & `RESEND_API_KEY`.
- [ ] **BLOCKED-05 (RED):** Google OAuth production client & Gemini API key pool + spend cap before 01/01/2027.
- [ ] **BLOCKED-06 (RED):** Real legal operator identity env vars (`NEXT_PUBLIC_OPERATOR_*`).
- [ ] **BLOCKED-07 (YELLOW):** Confirm Founders Early-Bird coupon amounts under Plan 1 (`69k` Pro) & optional Sentry/PostHog/UptimeRobot setup.
- [ ] **BLOCKED-08 (RED):** Review & merge `integration/wordnest-production-readiness` into `main` and deploy to production.
