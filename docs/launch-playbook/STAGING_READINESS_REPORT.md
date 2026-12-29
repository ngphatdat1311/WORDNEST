# WordNest v3.4.0 — Staging Readiness & Real-World Integration Hardening Report (Prompt 3)

**Date:** 2026-12-29  
**Branch:** `feature/staging-readiness` → `integration/wordnest-production-readiness`  
**Main Branch Status:** **UNTOUCHED** at `795005f` (`main === origin/main`)  
**Staging Environment Status:** No live staging infrastructure/credentials provisioned yet (`wrangler.toml` holds `<YOUR_STAGING_D1_DATABASE_ID>`, no `.env.staging`); all code-level staging isolation, failure-mode resilience, and local Worker/Next.js integration suites are hardened and verified.

---

## 1. Category Assessment & Final Decision

| Category | Rating | Evidence Summary |
| :--- | :---: | :--- |
| **Security & Authentication** | **PASS** | All Prompt 2 security fixes (`VAL-SEC-01`..`04`) re-verified; closed 4 new staging-readiness gaps (revoked `wn_device_id` non-resurrection on re-login, transient D1 outage no longer wipes session cookies, 2.5s timeout on distributed rate limiter, `remoteExamAssetCache` free-tier bypass guard, Admin `maxDevices = 10` parity). |
| **Payment & Commercial Systems** | **PASS WITH LIMITATIONS** | All Prompt 2 payment fixes re-verified; fixed Admin `manual-fulfill` rescue of `expired`/`cancelled` orders while preserving `MEDIUM-5` automated webhook non-revival, strict `confirmPlanSwitch` downgrade parity, Next.js `teacher-portal-db.server.ts` `grantedClubEntitlement` parity, malformed PayOS webhook JSON → HTTP `400`, `local_file` coupon `usedCount` preservation, reconcile `cancelled` reporting, and stale `clubName` cleanup. **Limitation:** Live PayOS sandbox/2,000 VND test awaits Owner PayOS keys. |
| **Infrastructure & Operations** | **PASS WITH LIMITATIONS** | Worker `GET /health` now probes D1 (`SELECT 1` → `200 ok` / `503 unreachable`) and reports `r2Bound`; Private R2 5xx returns `503` (not `404`) with stream cancellation; Electron `updater-bridge.js` guards `autoUpdater === null`; `otpRateBuckets` hard-capped at 3,000 LRU; receipt emails respect `NEXT_PUBLIC_APP_URL`; legacy `media.wordnest.vn` references updated to `media.wordnest.io.vn`. **Limitation:** External Cloudflare Staging D1/R2/Worker not yet provisioned. |
| **Product & 10 Critical Journeys QA** | **PASS WITH LIMITATIONS** | `register/verify` validates `displayName`/`password` before consuming 6-digit OTP; streaming `quotaExceeded` shows Upgrade CTA; `GET /api/teacher/classes` returns JSON `503` on D1 outage; `784/784` unit/integration tests + `11/11` Playwright E2E PASS. **Limitation:** Direct-D1 (non-Gateway) Web AI quota refund on Gemini outage & Electron `cloud_gateway` register/reset UX remain tracked for post-staging polish (mitigated by Worker Cloud Gateway post-success deduction). |
| **Staging & External Integrations** | **BLOCKED** | Staging D1/R2/Worker, PayOS sandbox/live keys, Resend DNS, Google OAuth staging/prod URIs, and Gemini billing caps require Owner external provisioning (see `PRODUCTION_BLOCKERS.md`). |
| **Deployment, Rollback & Recovery** | **PASS WITH LIMITATIONS** | `preflight:prod` verifies `schema.sql` + `0002`→`0014`, `.vercelignore`, and audio assets; `build:commercial` & `build:electron` pass zero-leak gates; `FOUNDER_LAUNCH_HANDBOOK.md` documents D1 Time Travel (7d Free / 30d Paid), MR-15 100 KB limit, R2 re-upload, Worker/Vercel/Desktop rollback, and RPO/RTO. **Limitation:** Live staging rollback drill not yet executed until staging Worker exists. |

### **FINAL DECISION: `READY FOR STAGING`**
*(Engineering codebase is hardened and ready to deploy to an isolated Staging environment as soon as the Owner creates staging D1/R2/Worker secrets. Production commercial launch remains **NO-GO** until Staging smoke tests + 1 live PayOS 2,000 VND test pass.)*

---

## 2. New Issues Discovered & Fixed in Prompt 3

1. **`P3-SEC-01` (High):** Evicted/revoked `wn_device_id` could be resurrected on re-login. **Fixed** (`GET /api/auth/me` clears `DEVICE_COOKIE_NAME` on `deviceEvicted`; `login` & `verify-2fa` check `dbIsDeviceActive` before reusing cookie `did`, minting a fresh `did` if revoked).
2. **`P3-REL-01` (High):** Transient D1 Worker outage during `dbIsDeviceActive` caused `resolveAuthenticatedSession` to set `deviceEvicted: true` and wipe Web users' `wn_session` cookies. **Fixed** (`dbCheckDeviceStatus` returns `'active' | 'revoked' | 'error'`; `/api/auth/me` returns HTTP `503` without deleting cookies on `'error'`).
3. **`P3-REL-02` (High):** `src/app/api/exam-pack-asset/route.ts` converted Private R2 `503`/`5xx`/`429` into `404 Asset not found` and leaked unread response streams. **Fixed** (cancels `upstream.body` and returns `503`/`429` with retryable message).
4. **`P3-REL-03` (High):** `electron/updater-bridge.js` threw `TypeError` on packaged startup when optional `electron-updater` was absent (`autoUpdater === null`). **Fixed** (added `Boolean(autoUpdater)` guards in `supportsElectronAutoUpdater()` and `setup()`).
5. **`P3-PAY-01` (High):** Admin `POST /api/commercial/orders/:orderCode/manual-fulfill` failed with `400 invalid_status` when rescuing late-paid `expired`/`cancelled` orders. **Fixed** (`allowRescueFromExpired: true` enabled strictly on Admin `manual-fulfill`, while preserving `MEDIUM-5` automated webhook non-revival `422`).
6. **`P3-PAY-02` (High):** `src/lib/teacher-portal-db.server.ts` omitted `grantedClubEntitlement` & `grantedByClassId` on `TeacherClassMember`, risking stripping self-redeemed club learners on seat reallocation. **Fixed**.
7. **`P3-SEC-02` (Medium):** Distributed rate limiter stalled up to 48s on hanging D1. **Fixed** (2.5s dedicated timeout on `/api/security/rate-limit` + `Promise.all` in `register/request-otp`).
8. **`P3-SEC-03` (Medium):** `remoteExamAssetCache` served cached paid buffers without checking `planTier !== 'free'`. **Fixed**.
9. **`P3-SEC-04` (Low):** Worker `PUT /api/commercial/devices/:userId` clamped Admin `maxDevices` to `5` instead of `10`, and `PATCH /api/admin/users/[id]` ignored `auth.deviceId`. **Fixed**.
10. **`P3-UX-01` (Medium):** `register/verify` consumed 6-digit OTP before validating `displayName`/`password`. **Fixed**.
11. **`P3-PAY-03` (Medium):** Fixed malformed JSON → HTTP `400` + `parsePayosWebhookAmount` in `src/app/api/billing/payos/webhook/route.ts`; fixed `0 ?? N` hiding `cancelled` count in `commercialReconcilePendingOrdersWorker`; preserved `usedCount` on `local_file` coupon update; enforced strict `confirmPlanSwitch` parity on downgrades; cleared stale `clubName` in `adminManualGrantPlan`; returned `httpStatus: 502` on PayOS checkout 5xx.
12. **`P3-REL-04` (Medium):** Added D1 `SELECT 1` probe + `r2Bound` to Worker `GET /health`; added hard 3,000 LRU cap to `otpRateBuckets`; receipt emails now respect `NEXT_PUBLIC_APP_URL`; streaming `quotaExceeded` shows Upgrade CTA in Cô My drawer; `GET /api/teacher/classes` catches D1 errors cleanly with JSON `503`; updated `media.wordnest.vn` → `media.wordnest.io.vn` and R2 size docs (`13.44 MB` / `153.86 MB`).

---

## 3. Unresolved / Deferred Items (With Rationale)

1. **Direct-D1 (Non-Gateway) Web AI Quota Refund on Gemini Outage (Medium):** Worker Cloud Gateway (`POST /public/ai/gemini`) already deducts quota **strictly post-success** (`upstream.ok`). In Web Direct-D1 mode (`isCloudGatewayMode() === false`), `precheckOrConsumeQuota` deducts pre-call and `refundQuotaIfConsumed` only refunds `local_file`. **Recommendation:** Add `POST /api/commercial/quota/refund` (or switch Web AI proxy to Worker `/public/ai/gemini`) in the next iteration before scaling Web Direct-D1 traffic.
2. **Electron `cloud_gateway` Self-Signup / Forgot-Password Tabs (Medium):** Packaged Electron Desktop has no `RESEND_API_KEY`; clicking OTP tabs in Desktop fails with `503`. **Recommendation:** Hide OTP tabs when `isCloudGatewayMode()` is true and link to `https://wordnest.io.vn/?login=1` (or proxy OTP through Worker) before public Desktop distribution.
3. **Live Staging Environment Verification (Blocked on Owner):** Requires Owner to create staging D1 DB, staging R2 buckets, staging Worker secrets, and PayOS sandbox/test channel.
