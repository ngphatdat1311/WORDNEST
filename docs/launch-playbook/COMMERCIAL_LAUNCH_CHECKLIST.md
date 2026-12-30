# WORDNEST v3.4.0 — Commercial Launch Checklist & Go/No-Go Gate (Prompt 9/10)

**Date:** 2026-12-30
**Current Gate Status:** **CONDITIONAL GO** (All engineering & local simulation gates PASS; Owner production deployment & optional ops gates pending).

---

## 1. Go / No-Go Decision Framework

| Decision | Criteria | Approver |
|---|---|---|
| **GO** | Zero open P0/P1 defects; all 10 automated gates PASS; pre-release Prod D1 backup verified; Staging dry-run PASS; Owner confirms Prod secrets, PayOS webhook URL & legal operator vars. | **Project Owner** |
| **CONDITIONAL GO** | Zero open P0/P1 code/security/payment defects; all 10 local/sandbox gates PASS; remaining items are strictly Owner-controlled production deployment/ops actions or non-blocking optional features. | **Engineering Lead → Owner Sign-Off** |
| **NO-GO** | Any open P0/P1 security vulnerability, payment integrity failure, commercial copyrighted content leak, cross-user data leak, broken auth/grading/FSRS flow, or missing viable rollback plan. | **Automatic Block** |

---

## 2. Pre-Launch Verification Checklist

### Engineering & Quality Gates (Verified Locally — 100% PASS)
- [x] `npx tsc --noEmit` (`exit 0`, `0` errors)
- [x] `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit` (`exit 0`, `0` errors)
- [x] `npm run lint` (`exit 0`, `0` errors, `0` warnings)
- [x] `npm test` (`exit 0`, **852/852 PASS**, `117` suites, `0` failed, `0` skipped)
- [x] `npm run verify:commercial` (`exit 0`, 24 exclusive exams, 22 whitelisted assets, `0` leaks)
- [x] `npm run verify:toeic` (`exit 0`, 24/24 exams, `0` HardFail, `0` Warn)
- [x] `npm run preflight:prod` (`exit 0`, 5/5 checks PASS)
- [x] `npm run build:commercial` (`exit 0`, 75/75 static pages, 133 chunks clean)
- [x] `npm run build:electron` (`exit 0`, 2,689 standalone files scanned, `0` leaks)
- [x] `COMMERCIAL_BUILD=true NEXT_PUBLIC_COMMERCIAL_BUILD=true npm run test:e2e` (`exit 0`, **11/11 PASS** across 7 viewports `320×700`..`1920×1080`)
- [x] Plan 1 Pricing SSOT preserved (`0` / `149,000` / `69,000` / `179,000` / `39,000` VND; `pro_test_2k` disabled by default)
- [x] Local DR backup/restore drill verified (`PRAGMA integrity_check = ok`, `0` FK violations)

### Owner Production Gates (Pending Manual Execution)
- [ ] **[OWNER]** Review & commit Prompt 1–9 changes on `main` (excluding `wordnest-social-*`)
- [ ] **[OWNER]** Run read-only Production D1 backup checkpoint (`npm run db:backup:verify -- --env production --confirm-production-export`)
- [ ] **[OWNER]** Apply additive migration `0015_query_indexes.sql` via `npm run db:migrate:safe`
- [ ] **[OWNER]** Deploy Production Worker (`npx wrangler deploy`) & Vercel Production (`main`)
- [ ] **[OWNER]** Verify live PayOS Production webhook URL (`https://www.wordnest.io.vn/api/billing/payos/webhook`) & `WORDNEST_ENABLE_2K_TEST_SKU=0`
- [ ] **[OWNER]** Set `NEXT_PUBLIC_OPERATOR_*` legal operator fields in Vercel Production
- [ ] **[OWNER]** Configure external uptime monitor (UptimeRobot) for `/api/health` + Worker `/health` & Google Cloud Billing budget alerts
- [ ] **[OWNER — Optional]** Configure Production Google OAuth credentials & Desktop code-signing certificates
- [ ] **[OWNER — Business Decisions]** Decide post-launch on `limits.freeDailyTutorTurns` runtime override, Founders Early-Bird coupon rate, `maxActiveDevices` (`5` vs `10`), and partial-discount coupon capacity policy
