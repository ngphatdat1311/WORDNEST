# WORDNEST v3.4.0 — EVIDENCE-BASED LAUNCH READINESS REPORT (PHASE S05)

> **Date:** 2026-12-29  
> **Integration Branch:** `integration/wordnest-production-readiness` (branched from `main` @ `795005f`)  
> **Main Branch Policy:** `main` untouched (merge & production deploy require explicit Owner approval).

---

## 1. Executive Summary

Following the CTO Command Directive v4.0, the autonomous engineering team completed **Phases S00–S05** across **6 isolated feature branches** (zero merge conflicts), resolving all **13 P0**, **28 P1**, and selected **P2** engineering defects discovered during the full codebase audit, and verified the integrated codebase with full static analysis, 774 automated tests, commercial Web build, Electron Desktop standalone build, and 11 live Playwright Chromium E2E suites.

- **Engineering & Commercial Code Readiness:** Verified GREEN on `integration/wordnest-production-readiness`.
- **Production External Infrastructure & Legal Go-Live:** **BLOCKED on 8 Owner-only RED/YELLOW actions** (credentials, DNS, live PayOS 2.000đ check, legal operator identity, production deploy, and merge to `main`).

---

## 2. Integrated Feature Branches & Commits

| Branch | Scope | Key Fixes Delivered |
|---|---|---|
| `origin/feature/launch-readiness` | Product & Ops (`S03`) | `GET /api/health` (`PROD-07`), synced all 6 launch playbooks to `v3.4.0` + `wordnest.io.vn` + Plan 1 SSOT + full Worker secrets (`PROD-04/05/08`), plain-Vietnamese Monitoring, Alerts, Incident Triage & DR Runbook |
| `origin/feature/security-hardening` | Security & Infra (`S01`) | Admin session tracking (`did`, 24h TTL cap, immediate logout revocation `SEC-01`), D1 distributed rate limiting `POST /api/security/rate-limit` (`SEC-02`), migration `0012_hardening_parity.sql` & `cloudflare/d1-worker/tsconfig.json` (`SEC-03`/`QA-06`), paginated `export-snapshot` + non-DR label (`SEC-04`/`BE-06`), internal Worker Private R2 proxy `GET /api/assets/*` (`SEC-05`), Electron `secret-store.js` fail-closed scrubbing (`SEC-06`), blocked Admin Email OTP reset (`SEC-07`), `Referer` + trusted-proxy `verifySameOriginRequest` & `WORDNEST_ELECTRON_APP` `d1-config` guard (`SEC-08`/`SEC-10`) |
| `origin/feature/frontend-ux` | Frontend & UX (`S02`) | `APP_ENTRY_QUERY_KEYS` (`auth_error`, `google_auth`, `yt`) & all app-entry CTAs `/?app=1`/`/?login=1` (`FE-01`/`PROD-01`), B2B Quote fields + Zalo input + error catch (`PROD-02`/`FE-06`), Club tier Plan 1 copy & zero `"BYOK"` jargon (`PROD-03`/`PROD-06`), preserved keep-mounted exam session on tab switch (`FE-02`), restored `progressResetAt` & removed `'namminh_vi'` override (`FE-03`/`FE-08`), eliminated Dark Mode FOUC on marketing pages (`FE-04`), fixed Chat `loadOlderMessages` race/scroll-yank (`FE-05`), replaced hardcoded colors with semantic tokens across 11 components (`FE-07`), fixed `useTutorVoice` Blob URL leak & secondary dialog a11y (`FE-09`/`FE-10`), sub-page OG/Twitter metadata & `v3.4`/`2.400 câu` sync (`PROD-09`/`PROD-10`) |
| `origin/feature/learning-ai` | Learning Engine & AI (`S01`) | Fixed 307 LaTeX `[4pt]` leaks, `\texttt` & 6 unescaped `%` in 3 paid `.tex` files (`AI-01`), unified Cô My paid-exam asset loader for all 22 paid exams + 66 Part 1 photos (`AI-02`/`BE-01`), stopped voice preview 403/429 from tripping global Aoede circuit breaker (`AI-03`), hard-filtered paid `mini_listening` for Free tier (`AI-04`), Worker `maxOutputTokens`/`thinkingConfig`/`aoede_turns` caps (`AI-05`), HTTP 413 short-circuit (`AI-06`), streaming `429 quotaExceeded` propagation (`AI-08`), shuffled option letter remap in Mock grading (`AI-09`), canonical bank mistake deduplication (`AI-10`), `translate`/`youtube` proxy & loop-bound fixes (`AI-11`) |
| `origin/feature/backend-commercial` | Backend & Commercial (`S01`) | Waitlist `note` column + migration `0013_waitlist_note.sql` (`PROD-02`), non-admin teacher `clubName` lock & subscription cancel on seat revocation (`BE-02`), Worker `POST /api/commercial/orders/reconcile` & admin own-order poll rescue (`BE-03`), optimistic concurrency guard on subscription stacking + generalized `detectPlanTierSwitch` (`BE-04`), D1 `turnId` dedup on `/api/commercial/quota` (`BE-05`), duplicate active email guard in `reallocateClassSeat` (`BE-07`), `saved_exam` tombstone fix + Free 403 sync loop fix + indexed `wordsCount` read (`BE-08`), `local_file` `couponRedemptions` parity + Worker pending coupon hold + keyed HMAC OTP hash (`BE-09`/`SEC-10`), Chat `listEligibleContactsD1` batched queries & same-ms `markConversationReadD1` fix (`BE-10`) |
| `origin/feature/qa-release` | QA & Release (`S03`) | Fail-closed `ffprobe` in `verify-toeic-validity.mjs --strict`, `ffmpeg` + Worker `tsc` + `preflight:prod` + `build:commercial` in `ci.yml` (`QA-01`/`QA-06`), hardened `.vercelignore` (`.env*`, private exam assets, internal `exams-manifest.json`) & `vercel.json` (`QA-02`), macOS/Windows/Linux asset gate in `build.yml publish-release` (`QA-03`), expanded `scripts/e2e-verify.mjs` (`/huong-dan`, `/api/health`, hard `pricingCta` assertion `QA-04`), `--strict` mode in `preflight-prod-check.mjs` (`QA-07`), optional `electron-updater` guard in `electron/main.js` (`QA-08`), fail-closed OTA asset check & cross-platform `build:commercial` (`QA-10`) |
| Integration fix | `integration/wordnest-production-readiness` | Added `export const dynamic = 'force-dynamic'` and removed build-time `WORDNEST_ELECTRON_BUILD === '1'` short-circuit in `src/app/page.tsx` so standalone/E2E serves signed-out landing at `/` while Electron runtime (`WORDNEST_ELECTRON_APP === '1'`) enters `<AppShell />` directly |

---

## 3. Actual Verification Evidence (Post-Integration)

| Verification Gate | Command | Result | Exact Metrics |
|---|---|---|---|
| Next.js TypeScript | `npx tsc --noEmit` | **PASS** | `exit 0` |
| Cloudflare Worker TypeScript | `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit` | **PASS** | `exit 0` (dedicated non-DOM Worker config) |
| ESLint | `npm run lint` | **PASS** | `exit 0` (0 errors, 0 warnings) |
| Commercial Cleanliness | `npm run verify:commercial` | **PASS** | `exit 0` (24 exclusive exams, 22 whitelisted assets, 0 leaks) |
| TOEIC Validity Gate (Strict) | `npm run verify:toeic` | **PASS** | `exit 0` (24/24 exams, 2,400/2,400 verbatim quotes, 12/12 LC audio <=44m via real `ffprobe`) |
| Production Preflight | `npm run preflight:prod` | **PASS** | `exit 0` (5/5 checks passed; 3 expected pre-deploy reminders) |
| Full Unit & Integration Tests | `npm test` | **PASS** | **774/775 passed**, **0 failed**, 1 skipped (`MR-15 Repro` — no local `wrangler` binary) |
| Commercial Web Build | `npm run build:commercial` | **PASS** | `exit 0` (0 copyright/chunk/client-bundle leaks) |
| Electron Standalone Build | `npm run build:electron` | **PASS** | `exit 0` (72/72 static + dynamic `/`, 131 client chunks, 2,612 standalone files scanned, 0 leaks) |
| Live Playwright Chromium E2E | `npm run test:e2e` | **PASS** | **11/11 suites passed**, **0 page errors**, **0 console errors**, **0px horizontal overflow** (Desktop `1440×900` & Mobile `390px`) |

---

## 4. Measurable Production Readiness Criteria

| # | Criterion | Status | Evidence / Remaining Gap |
|---|---|---|---|
| 1 | Consistent & maintainable architecture | **VERIFIED** | Dedicated Worker `tsconfig.json`, 0 merge conflicts, all module size budgets pass (`fix14`) |
| 2 | Reliable auth & authorization | **VERIFIED (Local/SQLite)** | Admin 24h TTL + logout revocation, D1 rate limits, Admin OTP reset blocked, RBAC scopes verified; live Google OAuth & Resend pending prod creds |
| 3 | Multi-user data isolation | **VERIFIED** | Per-user partition, cross-club teacher lock, chat/class authz verified in unit + Worker SQLite tests |
| 4 | Dependable payment & subscriptions | **VERIFIED (Unit/Worker)** | PayOS HMAC, atomic stacking CAS, cross-tier downgrade guard, reconcile route & own-order poll verified; live `2.000đ` PayOS test pending Owner |
| 5 | Consistent learning data sync | **VERIFIED** | `progressResetAt` restored, `saved_exam` tombstones fixed, Free 403 sync loop prevented, CAS + 900KB 413 cap verified |
| 6 | Reliable AI integrations | **VERIFIED (Unit/Guardrails)** | Cô My loads all 22 paid exams + 66 Part 1 photos, Aoede breaker protected, Worker token/thinking caps enforced, stream 429 propagated; live prod Gemini pool & billing cap pending Owner |
| 7 | Tested Web & Desktop experiences | **VERIFIED (Linux/Chromium)** | 11/11 Playwright E2E Desktop & Mobile pass, 0 console/page errors; native Windows/macOS `.exe`/`.dmg` manual smoke test pending release tag |
| 8 | Commercial build integrity | **VERIFIED** | `build:commercial` & `build:electron` 0 leaks, `.vercelignore` + `vercel.json` hardened, `build.yml` macOS/Win/Linux asset gate active |
| 9 | Monitoring & recovery procedures | **VERIFIED (Code/Docs)** | `/api/health` live-tested in E2E, `export-snapshot` paginated & relabeled, Monitoring/Alerting/DR Runbook documented; Sentry/PostHog/UptimeRobot accounts pending Owner |
| 10 | Verified release checklist | **VERIFIED** | All automated & browser checks executed and recorded above |
| 11 | Zero unresolved critical security issues | **VERIFIED** | All P0/P1 findings (`SEC-01`..`SEC-08`) remediated and regression-tested |
| 12 | External production services & Go-Live | **BLOCKED (Owner)** | See Section 5 below |

---

## 5. Unverified / Owner-Blocked Items (RED / YELLOW)

These items **must not** be executed autonomously and require Owner action before Go-Live:
1. **BLOCKED-01 (RED) — Domain & Cloudflare DNS:** Configure `wordnest.io.vn`, `media.wordnest.io.vn`, `api.wordnest.io.vn`.
2. **BLOCKED-02 (RED) — Production Cloudflare D1, Private R2 & Worker Secrets:** Fill real `database_id`s and uncomment `EXAM_ASSETS` in `cloudflare/d1-worker/wrangler.toml`, apply `schema.sql` (fresh) or migrations `0002..0013` (upgrade), run `npm run upload:r2:all`, upload all required Worker secrets (`ENV_PRODUCTION_TEMPLATE.md`).
3. **BLOCKED-03 (RED) — PayOS Production & Live 2.000đ Test:** Supply `PAYOS_*` credentials, register `/webhooks/payos`, verify live `2.000đ` VietQR upgrade + receipt email + R2 playback, then set `WORDNEST_ENABLE_2K_TEST_SKU=0`.
4. **BLOCKED-04 (RED) — Resend Domain & Key:** Verify SPF/DKIM/DMARC for `wordnest.io.vn` and supply `RESEND_API_KEY`.
5. **BLOCKED-05 (RED) — Google OAuth & Gemini Spend Cap:** Configure OAuth callback `https://wordnest.io.vn/api/auth/google/callback` and set hard Google Cloud billing alert/cap before 01/01/2027 (Aoede TTS 2× audio output pricing).
6. **BLOCKED-06 (RED) — Legal Operator Identity:** Set real `NEXT_PUBLIC_OPERATOR_LEGAL_NAME`, `NEXT_PUBLIC_OPERATOR_ADDRESS`, `NEXT_PUBLIC_OPERATOR_HOTLINE`, `NEXT_PUBLIC_SUPPORT_ZALO_OA` in production env.
7. **BLOCKED-07 (YELLOW) — Founders Early-Bird Coupon Policy:** Confirm exact Founders coupon discounts under Plan 1 (`69k` Pro) and optionally provision Sentry/PostHog/UptimeRobot targeting `/api/health`.
8. **BLOCKED-08 (RED) — Merge to `main` & Production Deploy:** Review `integration/wordnest-production-readiness` (or open PR on GitHub), merge to `main`, and deploy to Vercel + Cloudflare Workers.
