# WORDNEST — PHASE S00 FULL PROJECT AUDIT REPORT

> **Audit Date:** 2026-12-29  
> **Baseline Commit:** `795005f` (`main` @ v3.4.0)  
> **Integration Branch:** `integration/wordnest-production-readiness`  
> **Audit Method:** 6 parallel specialized read-only audit agents + live baseline verification (`tsc`, Worker `tsc`, `eslint`, `verify:commercial`, `verify:toeic`, `preflight:prod`, `npm test`)

---

## 1. Baseline Verification Results (Pre-Remediation)

| Check | Command | Result | Notes |
|---|---|---|---|
| Next.js TypeScript | `npx tsc --noEmit` | **PASS** (`exit 0`) | Clean |
| Worker TypeScript | `cd cloudflare/d1-worker && npx tsc --noEmit` | **PASS (FALSE SENSE OF SECURITY)** | Finding `QA-06`: missing `cloudflare/d1-worker/tsconfig.json`, silently reused root Next.js config |
| ESLint | `npm run lint` | **PASS** (`exit 0`) | 0 errors, 0 warnings |
| Commercial Cleanliness | `npm run verify:commercial` | **PASS** (`exit 0`) | 24 exclusive exams, 22 whitelisted assets, 0 chunk leaks |
| TOEIC Validity Gate | `npm run verify:toeic` | **PASS** (`exit 0`) | 24/24 exams, 2,400/2,400 verbatim quotes, 12/12 LC audio <=44m (Finding `QA-01`: silently passes if `ffprobe` missing) |
| Production Preflight | `npm run preflight:prod` | **PASS** (`exit 0`) | 5/5 checks + 3 warnings (Finding `QA-07`: no `--strict` mode or env/secret checks) |
| Unit Tests | `npm test` | **PASS** (`741/742`, 0 fail, 1 skip) | 1 skipped: `MR-15 Repro` (`tests/d1-payload-limits-repro.test.ts`) |

---

## 2. Consolidated Findings by Severity

### P0 — Critical Blockers (12 Consolidated Issues)

| ID | Domain | Issue Summary | Primary Files | Policy |
|---|---|---|---|---|
| `SEC-01` | Security | Admin sessions cannot be revoked on logout (30-day replay window, skips `user_devices` / `did`) | `auth-session.server.ts`, `auth/logout/route.ts`, `verify-2fa/route.ts`, `d1-worker/src/{auth-routes,helpers}.ts` | GREEN |
| `SEC-02` | Security | Login, Admin 2FA, and OTP send rate limiters use process-local `Map`s (bypassable across Vercel serverless instances) | `auth-storage.server.ts`, `login/route.ts`, `verify-2fa/route.ts`, `admin/2fa/route.ts`, `email-resend.server.ts`, `d1-worker/src/auth-routes.ts` | GREEN |
| `SEC-03` | Infra/DB | D1 migration hazards (`0005` drops `admin_scopes` & uses `PRAGMA foreign_keys = OFF`; `0009` non-idempotent; `used_totp_codes` & `rate_limit_counters` missing from `migrations/`) | `cloudflare/d1-worker/{schema.sql,migrations/*,src/schema.ts,wrangler.toml}` | GREEN (migrations) / RED (prod apply) |
| `SEC-04` | Infra/DR | `/api/admin/export-all` exports only 5/21 tables (omits `orders`, `subscriptions`, `teacher_*`, `chat_*`, auth hashes) and is unbounded in RAM (`BE-06`) | `admin/export-all/route.ts`, `auth-progress.server.ts`, `d1-worker/src/admin-routes.ts` | GREEN |
| `AI-01` | Learning/Exam | LaTeX parser leaks **307 literal `[4pt]` strings** across 10/12 Reading exams, truncates content on 6 unescaped `%` across 3 paid `.tex` files, and doesn't parse `\texttt` | `src/lib/latex-exam.ts`, `src/lib/exam-knowledge.server.ts`, 3 paid `.tex` files | GREEN |
| `AI-02` / `BE-01` | AI/Backend | Cô My (`/api/exam-tutor`) is **blind to `.tex`, transcripts, and all 66 Part 1 photos for all 22 paid exams** (`resolvePublicFileSafe` never checks `src/server-data/exam-assets/`, per-user Desktop OTA, or Worker Private R2) | `src/lib/exam-knowledge.server.ts`, `src/app/api/exam-tutor/route.ts` | GREEN |
| `AI-03` | AI/Voice | Voice preview (`self_study` / exhausted user) trips the **global server Aoede TTS circuit breaker for 5 minutes** for all paying Pro/Club users | `src/app/api/tutor-tts/route.ts`, `src/lib/tutor-voice-resilience.ts` | GREEN |
| `FE-01` / `PROD-01` | Frontend/Product | Signed-out `/` landing (`910f1ee`) omits `auth_error`, `google_auth`, `yt` from `APP_ENTRY_QUERY_KEYS` (swallowing Google OAuth errors), and bare `/` CTAs in `BillingCheckoutModal`, `/bang-gia`, legal pages, 404, Teacher Portal, and PWA manifest loop guests back to marketing landing instead of `/?app=1` / `/?login=1` | `src/app/page.tsx`, `BillingCheckoutModal.tsx`, `billing-catalog.ts`, `TeacherClubPortal.tsx`, legal pages, `not-found.tsx`, `public/manifest.json` | GREEN |
| `PROD-02` | Product/Backend | B2B/CLB Quote modal silently loses `note`, `fullName`, `targetTrack` in `/api/waitlist` and uses `<input type="email">` while prompting for Zalo phone | `PricingInteractive.tsx`, `src/app/api/waitlist/route.ts`, `commercial-db.server.ts`, `d1-worker/src/commercial-routes.ts` | GREEN |
| `PROD-03` | Product/Commercial | 4 user-facing/SEO locations still promise full `Gia Sư Pro` to `Club` buyers (contradicting Plan 1 SSOT `150/30/5` vs Pro `300/80/10`) | `BillingCheckoutModal.tsx`, `bang-gia/page.tsx`, `seo-jsonld.ts` | GREEN |
| `QA-01` | QA/CI | `verify-toeic-validity.mjs` silently passes (`drift=0`) when `ffprobe` is missing, hardcodes developer path `/home/nguyendat/.local/bin/ffprobe`, `ci.yml` omits `ffmpeg`, and `package.json` omits `--experimental-strip-types` | `scripts/verify-toeic-validity.mjs`, `.github/workflows/ci.yml`, `package.json` | GREEN |
| `QA-02` | Release/Security | `.vercelignore` omits `.env*`, `/src/server-data/exam-assets/`, `/.wrangler/`, `/.next/`, `/node_modules/`; no `vercel.json`; `public/exams-manifest.json` exposes `totalExams: 83` | `.vercelignore`, `vercel.json`, `public/exams-manifest.json` | GREEN |
| `QA-03` | Release/Desktop | `build.yml` sets `continue-on-error: true` on `macos-latest` while Desktop enforces mandatory updates — failed macOS build would lock out macOS users | `.github/workflows/build.yml` | GREEN |

### P1 — High Priority Defects (22 Consolidated Issues)

| ID | Domain | Issue Summary | Policy |
|---|---|---|---|
| `SEC-05` | Security | Vercel↔Worker `SESSION_SECRET` coupling breaks Private R2 paid assets on drift (decouple via `/api/assets/*` worker-secret route) | GREEN |
| `SEC-06` | Security/Desktop | Electron `secret-store.js` fails open to plaintext disk write when `!canEncrypt()` | GREEN |
| `SEC-07` | Security | Admin accounts allowed to reset password via unauthenticated email OTP | GREEN |
| `SEC-08` | Security | `verifySameOriginRequest` lacks `Referer` fallback and trusts `x-forwarded-host` unconditionally | GREEN |
| `BE-02` | Backend/Authz | Cross-club privilege abuse: rogue teacher can name class after another club and downgrade paid Club learner to `free` | GREEN |
| `BE-03` | Backend/PayOS | Production Admin `POST /api/billing/reconcile` always fails with HTTP 500; Admin own-order poll bypasses Worker PayOS rescue | GREEN |
| `BE-04` | Backend/PayOS | Concurrent subscription stacking lost-update race + unguarded destructive cross-tier downgrades (`pro`/`club` -> `self_study`) | GREEN |
| `BE-05` / `AI-07` | Backend/AI | Web (`cloudflare_d1`) lacks D1 Aoede `turnId` dedup (uses local RAM `Map`, burning 3–5× quota on multi-instance Vercel) and charges quota pre-upstream | GREEN |
| `BE-06` | Backend/Worker | Unbounded `SELECT * FROM user_progress` in `GET /api/admin/export-snapshot` risks 128 MB Worker OOM | GREEN |
| `BE-07` | Backend/Teacher | CSV import creates orphan accounts on CAS failure; `reallocateClassSeat` allows duplicate active email | GREEN |
| `AI-04` | AI/Paywall | Free-tier paywall bypass & grading desync for paid `mini_listening` in Custom Exam Builder (`excludeIds` is soft sort, not hard filter) | GREEN |
| `AI-05` | AI/Cost | Worker `/public/ai/gemini` lacks `maxOutputTokens` & `thinkingConfig` caps on `tutor_turns`, `sw_grades`, `aoede_turns` | GREEN |
| `AI-06` | AI/Audio | Audio size cap mismatch (Next.js 6–8 MB vs Worker 4 MB JSON) causes silent 413 retry loops & 502s | GREEN |
| `AI-08` | AI/Streaming | Streaming `exam-tutor` silently falls back to offline coach on Worker `429 quotaExceeded` | GREEN |
| `AI-09` | Learning/Grading | Custom Exam Mock grading does not remap shuffled option letters in `explanationVi` / `trapNoteVi` | GREEN |
| `AI-10` | Learning/Mistakes | Mistake Drill duplicates bank mistake entries across drills & retains stale `resolvedCorrectCount` on re-miss | GREEN |
| `FE-02` | Frontend/State | `setActiveTab` clears `examStudioActive`, breaking keep-mounted exam sessions & losing custom drills on tab switch | GREEN |
| `FE-03` | Frontend/Sync | `progressResetAt` persisted in `partialize` but omitted in `mergePersistedState` (re-sync resurrection risk) | GREEN |
| `FE-04` | Frontend/Theme | Dark-mode hydration flash (FOUC) on signed-out `/` and all marketing pages (`MarketingChrome.tsx`) | GREEN |
| `FE-05` | Frontend/Chat | Chat `loadOlderMessages` race condition across thread switch, uncaught fetch rejection, and scroll-to-bottom yank | GREEN |
| `FE-06` | Frontend/Error | Uncaught `fetch()` rejections without `catch` / user feedback in Exam Mistake Drill & B2B Quote modal | GREEN |
| `FE-07` | Frontend/UI | Hardcoded colors & broken Tailwind `dark:` variant violating `UI_DESIGN_SYSTEM.md` across 11 components | GREEN |
| `QA-04` | QA/E2E | E2E coverage gaps (`/`, `/huong-dan`, `pricingCta` silent `if`, Dark Mode, Billing, Teacher/Admin tabs, multi-user isolation, LC Part 1 image) | GREEN |
| `QA-05` | QA/Tests | Skipped & hollow `MR-15 Repro` test (`tests/d1-payload-limits-repro.test.ts`) | GREEN |
| `QA-06` | QA/CI | Missing `cloudflare/d1-worker/tsconfig.json`; `ci.yml` missing `preflight:prod` & `build:commercial` | GREEN |
| `QA-07` | QA/Preflight | `preflight:prod` lacks `--strict` / `--env-file` validation and misses `.vercelignore` / manifest checks | GREEN |
| `QA-08` | Release/Electron | `electron-updater` in `optionalDependencies` unconditionally required in `main.js`; macOS relaunch race & `quitAndInstall` error recovery | GREEN |
| `PROD-04`..`PROD-08` | Product/Docs | Launch docs out of sync with `wordnest.io.vn` + Plan 1; Worker secrets doc omissions; `"BYOK"` jargon in UI; missing `/api/health` & Monitoring/Incident runbook | GREEN |

### P2 — Medium Improvements (Selected High-Value Fixes Included in S01–S03)
- `SEC-10` (`d1-config` `WORDNEST_ELECTRON_APP` check, `requireTeacherOrAdminUser` `bypassCache: true`, HMAC OTP hash)
- `BE-08` (`saved_exam` tombstone fix, Free 403 sync loop fix, `callD1Worker` 413 mapping, `wordsCount` column read)
- `BE-09` (`local_file` `couponRedemptions` parity + Worker pending coupon hold guard)
- `BE-10` (Chat `listEligibleContactsD1` N+1 fix, same-ms `markConversationReadD1` fix, `hasAdminSupportChatD1` parity)
- `AI-11`, `AI-12` (`translate`/`youtube` proxy & 429 fixes, backoff loop bounds, non-gateway quota refund)
- `FE-08`, `FE-09`, `FE-10` (remove `'namminh_vi'` override, `useTutorVoice` prefetched blob leak, dialog focus traps & Escape)
- `QA-09`, `QA-10`, `QA-11` (`backup-vault` `unlockRuntimeKey`, fail-closed OTA/R2 scripts + Windows `npx.cmd` + cross-platform `build:commercial`, `SHA256SUMS.txt` + runtime updater-bridge test)
- `PROD-09`, `PROD-10` (sub-page OG/Twitter metadata, canonical/sitemap alignment, `v3.4` / `42 bộ` / `manifest.json` `12 bộ 2.400 câu`)

---

## 3. Owner-Required External Blockers (RED / YELLOW — Out of Autonomous Scope)

These items cannot be executed autonomously and are tracked as **BLOCKED — OWNER ACTION REQUIRED**:
1. **DNS & Domains (`wordnest.io.vn`, `media.wordnest.io.vn`, `api.wordnest.io.vn`)** — Cloudflare DNS & custom domains.
2. **Cloudflare Production D1 + Private/Public R2 + Worker Secrets** — real `database_id`s, uncomment `EXAM_ASSETS`, run remote D1 schema/migrations, `npm run upload:r2:all`, upload Worker secrets.
3. **PayOS Merchant Credentials & Live 2.000đ Verification** — `PAYOS_*` keys, webhook registration, live payment check, disable `WORDNEST_ENABLE_2K_TEST_SKU=0`.
4. **Resend Domain Verification & API Key** — SPF/DKIM/DMARC for `wordnest.io.vn`, `RESEND_API_KEY`.
5. **Google OAuth Production Client & Gemini Key Pool + Spend Cap** — OAuth callback `https://wordnest.io.vn/api/auth/google/callback`, Google Cloud spend alert before 01/01/2027 Aoede 2× price change.
6. **Legal Operator Identity & Founders Coupon Policy** — real `NEXT_PUBLIC_OPERATOR_LEGAL_NAME`, address, hotline, Zalo OA; confirm Founders Early-Bird coupon amounts under Plan 1.
7. **Production Deploy & Merge to `main`** — explicitly RED per CTO Directive v4.0.
