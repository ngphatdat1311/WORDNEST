# WORDNEST — AUTONOMOUS AGENT TASK BOARD

> **Last Updated:** 2026-12-29  
> **Orchestrator:** AGENT 00 (CTO)  
> **Integration Branch:** `integration/wordnest-production-readiness` (branched from `main` @ `795005f`)

---

## Active Phases Overview

| Phase | Name | Status | Owner(s) | Branch(es) |
|---|---|---|---|---|
| **S00** | Full Project Audit & Baseline Verification | **COMPLETED** | AGENT 00 + 01..06 | `integration/wordnest-production-readiness` |
| **S01** | Critical Security, Infrastructure, Backend Commercial & Learning/AI Hardening | **IN PROGRESS** | AGENT 01, 02, 04 | `feature/security-hardening`, `feature/backend-commercial`, `feature/learning-ai` |
| **S02** | Frontend UX, Design System Dark-Mode & Public Funnel Fixes | **QUEUED** | AGENT 03 | `feature/frontend-ux` |
| **S03** | QA, CI/CD, Commercial Build, Electron Release & Launch Docs | **QUEUED** | AGENT 05, 06 | `feature/qa-release`, `feature/launch-readiness` |
| **S04** | Integration Merge, Full Verification & Live Playwright/API QA | **QUEUED** | AGENT 00 + 05 | `integration/wordnest-production-readiness` |
| **S05** | Final Launch Readiness Report & Owner Handoff | **QUEUED** | AGENT 00 + 06 | `integration/wordnest-production-readiness` |

---

## Task Board (Detailed)

### Batch 1 — Phase S01 (3 Parallel Independent Workstreams)

#### Workstream 1A: `feature/security-hardening` (AGENT 01)
- [ ] `SEC-01` (P0): Admin session tracking (`did`, admin cap 10), logout revocation, 24h admin TTL cap, owner session revocation.
- [ ] `SEC-02` (P0): D1-backed distributed rate-limit endpoint `POST /api/security/rate-limit` on Worker + wire Vercel `cloudflare_d1` login/2FA/admin-2FA/OTP-send rate limiters.
- [ ] `SEC-03` (P0): Add `cloudflare/d1-worker/migrations/0012_hardening_parity.sql` (`used_totp_codes`, `rate_limit_counters`, parity indexes) + add `cloudflare/d1-worker/tsconfig.json` (`QA-06`).
- [ ] `SEC-04` / `BE-06` (P0/P1): Paginate `GET /api/admin/export-snapshot` (prevent 128 MB Worker OOM) & label `/api/admin/export-all` explicitly as non-DR learner snapshot.
- [ ] `SEC-05` (P1): Add internal `GET /api/assets/*` on Worker (authenticated by `X-WordNest-Worker-Secret`) and route Web Direct D1 `/api/exam-pack-asset` through it to eliminate `SESSION_SECRET` drift 401s.
- [ ] `SEC-06` (P1): Electron `secret-store.js` fail-closed scrubbing (`scrubSecretsOnly`) when `!canEncrypt()` or sealing fails.
- [ ] `SEC-07` (P1): Block Admin password reset via Email OTP (`forgot-password/request-otp` & `completePasswordResetByEmail`).
- [ ] `SEC-08` & `SEC-10` (P1/P2): `verifySameOriginRequest` `Referer` fallback + trusted-proxy `x-forwarded-host`; `d1-config` `WORDNEST_ELECTRON_APP === '1'` guard; `requireTeacherOrAdminUser` `bypassCache: true`; keyed HMAC-SHA256 OTP hash.
- [ ] Tests: New `tests/s01-security-hardening.test.ts` + all existing security/auth/admin/worker tests passing.

#### Workstream 1B: `feature/backend-commercial` (AGENT 02)
- [ ] `PROD-02` (P0 — Backend): Persist `note`, `fullName`, `targetTrack` in `POST /api/waitlist`, `commercial-db.server.ts`, Worker `commercial-routes.ts`, and `schema.sql` (+ migration `0013_waitlist_note.sql`).
- [ ] `BE-02` (P1): Lock non-admin `teacher`/`club_leader` `clubName` to their assigned club, track `grantedByClassId`, prevent cross-club paid learner downgrade, and cancel `subscriptions` atomically on revocation.
- [ ] `BE-03` (P1): Add Worker `POST /api/commercial/orders/reconcile`, wire `POST /api/billing/reconcile` in `cloudflare_d1` mode, and route admin own-order poll through Worker PayOS rescue first.
- [ ] `BE-04` (P1): Optimistic concurrency guard (`AND plan_tier = ? AND COALESCE(plan_expires_at, '') = ?` + retry) on `fulfillPaidOrderAtomicD1` & `redeem-club`; generalize `detectPlanTierSwitch` for `pro`/`club` -> `self_study` & `pro <-> club`.
- [ ] `BE-05` (P1 — Worker Quota Hook): Extend Worker `POST /api/commercial/quota` to accept optional `turnId` & `maxClausesPerTurn` using `consumeQuotaWithTurnDedupD1`.
- [ ] `BE-07` (P1): Cap CSV import batch, retry CAS on roster save, return created credentials safely, reject duplicate active email in `reallocateClassSeat`.
- [ ] `BE-08` (P2): Fix `saved_exam` tombstones in `sync-merge.ts`, Free 403 loop in `offline-sync-queue.ts`, `callD1Worker` HTTP 413 mapping, and `wordsCount` column read in `PUT /api/auth/progress`.
- [ ] `BE-09` & `BE-10` (P2): `local_file` `couponRedemptions` parity + Worker pending coupon hold guard; Chat `listEligibleContactsD1` N+1 fix, same-ms `markConversationReadD1` fix, `hasAdminSupportChatD1` lookup parity.
- [ ] Tests: New `tests/s01-backend-commercial.test.ts` + all PayOS/teacher/chat/sync tests passing.

#### Workstream 1C: `feature/learning-ai` (AGENT 04)
- [ ] `AI-01` (P0): Fix LaTeX parser `[4pt]`/`[6pt]` leaks (307 instances), `\texttt` support, and `%` comment stripping in `latex-exam.ts` & `exam-knowledge.server.ts`; escape 6 raw `%` in the 3 paid `.tex` files (`src/server-data/exam-assets/exams-latex/`).
- [ ] `AI-02` / `BE-01` (P0): Unified server asset loader in `exam-knowledge.server.ts` + `exam-tutor/route.ts` so Cô My loads `.tex`, transcripts, and all 66 Part 1 photos for all 22 paid exams (Desktop per-user OTA → `src/server-data/exam-assets/` → `public/` → Worker Private R2).
- [ ] `AI-03` (P0): Stop voice preview `403`/`429` (`quotaExceeded`/`requiredPlanUpgrade`) from tripping global Aoede TTS circuit breaker + clean static/fallback preview handling.
- [ ] `AI-04` (P1): Hard-filter paid `mini_listening` for Free users in `custom-question-bank.server.ts` & `custom-exam/assemble/route.ts` (including stripping from `priorityIds`).
- [ ] `AI-05` (P1): Enforce Worker `maxOutputTokens`, `thinkingConfig`, and `aoede_turns` length/modality caps in `cloudflare/d1-worker/src/ai-routes.ts`.
- [ ] `AI-06` (P1): Align audio size limits & short-circuit HTTP `413` cleanly in `tutor-companion`, `tutor-stt`, and Worker `types.ts`.
- [ ] `AI-07` / `AI-12` (P1/P2): Wire D1 `turnId` dedup in `ai-quota-guard.server.ts` + post-success quota commit / refund on upstream error.
- [ ] `AI-08` (P1): Emit typed `quotaExceeded` error event instead of silent offline fallback in `tutor-stream.server.ts`.
- [ ] `AI-09` (P1): Remap shuffled option letters in `explanationVi`/`trapNoteVi`/`socraticHintVi` in `exams/[id]/grade/route.ts`.
- [ ] `AI-10` (P1): Deduplicate bank mistakes by canonical bank ID in `src/store/slices/examSlice.ts`.
- [ ] `AI-11` (P2): Fix `translate` Lite model filter + `bearerToken`, `youtube/transcript` `429` short-circuit, and 3 backoff loop-bound checks.
- [ ] Tests: New `tests/s01-learning-ai.test.ts` + all AI/LaTeX/exam/FSRS tests passing.

---

### Batch 2 — Phases S02 & S03 (Queued After S01 Integration)

#### Workstream 2A: `feature/frontend-ux` (AGENT 03)
- [ ] `FE-01` / `PROD-01` (P0): `APP_ENTRY_QUERY_KEYS` (`auth_error`, `google_auth`, `yt`) + fix all bare `/` app-entry/login CTAs.
- [ ] `PROD-02` (P0 — UI): Fix B2B Quote modal fields (`fullName`, `targetTrack`, `note`, Email + optional Zalo) & `catch` error handling.
- [ ] `PROD-03` & `PROD-06` (P0/P1): Fix all 4 Club tier Plan 1 copy strings + remove forbidden `"BYOK"` jargon.
- [ ] `FE-02` (P1): Stop `setActiveTab` from clearing `examStudioActive`.
- [ ] `FE-03` (P1): Restore `progressResetAt` in `mergePersistedState`.
- [ ] `FE-04` (P1): Gate `MarketingHeader` theme effect on `useStoreHydrated()`.
- [ ] `FE-05` & `FE-06` (P1): Fix `ChatView` `loadOlderMessages` race/catch/scroll-yank + `ExamView` mistake drill `catch`.
- [ ] `FE-07` (P1): Replace hardcoded colors & broken `dark:` classes with semantic tokens across 11 components.
- [ ] `FE-08`, `FE-09`, `FE-10` (P2): Remove `'namminh_vi'` override, fix `useTutorVoice` prefetched blob leak, add `useDialogA11y` + `Escape` on secondary/admin dialogs.
- [ ] `PROD-09` & `PROD-10` (P2): Sub-page OG/Twitter metadata, canonical/sitemap alignment, `v3.4` / `42 bộ` / `manifest.json` sync.

#### Workstream 2B: `feature/qa-release` (AGENT 05)
- [ ] `QA-01` (P0): Fail-closed `ffprobe` in `verify-toeic-validity.mjs` + `ffmpeg` in `ci.yml` + `--experimental-strip-types` in `package.json`.
- [ ] `QA-02` (P0): Harden `.vercelignore` (`.env*`, `src/server-data/exam-assets/`, `.wrangler/`, `.next/`, `node_modules/`), add `vercel.json`, ensure commercial-clean `exams-manifest.json`.
- [ ] `QA-03` (P0): Guard `publish-release` in `build.yml` against publishing releases missing macOS/Windows/Linux artifacts.
- [ ] `QA-04` (P1): Expand `scripts/e2e-verify.mjs` (signed-out `/`, `/huong-dan`, Billing modal, Dark Mode, Teacher/Admin portals, multi-user isolation, LC Part 1 image).
- [ ] `QA-05`..`QA-11` (P1/P2): Clean `MR-15 Repro`, add `preflight:prod` + `build:commercial` + Worker `tsc` to CI, `--strict`/`--env-file` in `preflight-prod-check.mjs`, Electron `electron-updater` guard & macOS swap/quit fixes, `backup-vault` `unlockRuntimeKey`, fail-closed OTA/R2 scripts & cross-platform `build:commercial`, `SHA256SUMS.txt` + updater-bridge runtime test.

#### Workstream 2C: `feature/launch-readiness` (AGENT 06)
- [ ] `PROD-07` (P1): Add lightweight `src/app/api/health/route.ts` + Monitoring/Alerting/Incident Triage & DR Runbook in `FOUNDER_LAUNCH_HANDBOOK.md`.
- [ ] `PROD-04`, `PROD-05`, `PROD-08` (P1): Sync `MASTER_AI_BRIEF.md`, `FOUNDER_LAUNCH_HANDBOOK.md`, `ENV_PRODUCTION_TEMPLATE.md`, `LAUNCH_COMPLETION_TRACKER.md`, `PRICING_STRATEGY_REVIEW.md`, `README.md` to `v3.4.0`, `wordnest.io.vn`, Plan 1 SSOT, and complete Worker secrets list.
- [ ] S05 Deliverable: Evidence-based `docs/launch-playbook/LAUNCH_READINESS_REPORT.md`.

---

## Owner-Blocked Items (RED / YELLOW)
- **BLOCKED-01 (RED):** Production Cloudflare DNS (`wordnest.io.vn`, `media.wordnest.io.vn`, `api.wordnest.io.vn`).
- **BLOCKED-02 (RED):** Cloudflare Production D1 `database_id`, Private R2 `EXAM_ASSETS` binding, `npm run upload:r2:all`, and Worker secret upload.
- **BLOCKED-03 (RED):** PayOS production merchant keys, webhook registration, live `2.000đ` test, and disabling `WORDNEST_ENABLE_2K_TEST_SKU=0`.
- **BLOCKED-04 (RED):** Resend DNS SPF/DKIM/DMARC & production `RESEND_API_KEY`.
- **BLOCKED-05 (RED):** Google OAuth production client & Gemini API key pool with hard billing cap before 01/01/2027.
- **BLOCKED-06 (RED):** Real legal operator identity env vars (`NEXT_PUBLIC_OPERATOR_LEGAL_NAME`, address, hotline, Zalo OA).
- **BLOCKED-07 (YELLOW):** Confirm Founders Early-Bird coupon amounts under Plan 1 (`69k` Pro).
- **BLOCKED-08 (RED):** Merging `integration/wordnest-production-readiness` into `main` & production deployment.
