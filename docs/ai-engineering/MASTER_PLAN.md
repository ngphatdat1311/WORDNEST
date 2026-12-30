# WordNest v3.4.0 — Autonomous Completion Master Plan

**Owner:** Autonomous Engineering Execution
**Baseline Commit:** `b184673` (`main`)
**Goal:** Resolve all verified P0/P1/P2/P3 defects safely on local working tree, add comprehensive regression tests, verify real browser & E2E workflows, and produce a truthful release readiness assessment without touching protected production resources.

---

## Execution Batches

| Batch | Tasks | Focus Area | Parallelizable | Status |
| :--- | :--- | :--- | :---: | :---: |
| **Batch 1 (P0 + P1 Security & Billing/Config)** | `WN-001`, `WN-002`, `WN-007`, `WN-008`, `WN-009`, `WN-011`, `WN-017` | Cloudflare Worker + Next.js Auth/Admin/Waitlist/Chat/Billing Security & Parity | Sequential (shared Worker files) | **DONE** |
| **Batch 2 (P1 Core Learning & Data Integrity)** | `WN-003`, `WN-004`, `WN-005`, `WN-006` | Single-Part Grading Scope, Custom Bank Paywall, Sync Persistence, Teacher Seat Revocation | Sequential | **DONE** |
| **Batch 3 (P2/P3 Security, Electron, UX & Polish)** | `WN-010`, `WN-012`, `WN-013`, `WN-015`, `WN-016` | Electron Vault Partition Isolation, Exam Keys Rate Limit, Flashcard Hydration, Tutor 413, Admin Device Cap | Sequential | **DONE** |
| **Batch 4 (Full Verification & Real Browser QA)** | All suites + Live Browser Desktop/Mobile + Commercial/Electron Builds | `tsc`, Worker `tsc`, `lint`, `npm test`, `verify:commercial`, `verify:toeic`, `preflight:prod`, `build:commercial`, `build:electron`, `test:e2e` | — | **DONE** |
| **Batch 5 (Continuity, Docs Sync & Release Verdict)** | `WN-014` + `TEST_REPORT.md`, `SECURITY_REPORT.md`, `SESSION_HANDOFF.md` | Reconcile docs drift, publish truthful GO / CONDITIONAL GO / NO-GO assessment & rollback strategy | — | **DONE** |
| **Prompt 2 — Architecture & Foundation Hardening** | `ARCH-001`..`ARCH-019` + `ARCHITECTURE_REVIEW.md`, `TECHNICAL_DEBT_REGISTER.md`, `ARCHITECTURE_DECISIONS.md` | Multi-tab/flusher isolation, D1 sync safety, SQLite `EXPLAIN QUERY PLAN` index tuning, `0015_query_indexes.sql`, API/contract hygiene | — | **DONE** |
| **Prompt 3 — Core Learning Engine QA & Completion** | `LEARN-001`..`LEARN-013` (note: `LEARN-009` unused numbering gap) + `CORE_LEARNING_ENGINE_REVIEW.md`, `LEARNING_DATA_INTEGRITY_REPORT.md`, `FSRS_VERIFICATION_REPORT.md` | TOEIC grading/audio stability, FSRS v5 math & Undo/Sync/Free-cap hardening, offline mistake resolution, canonical bank tombstones, full reset cleanup | — | **DONE** |
| **Prompt 4 — AI Tutor & Listening Ecosystem** | `AI-001`..`AI-012`, `LST-001`..`LST-007` + `AI_TUTOR_AUDIT.md`, `LISTENING_ECOSYSTEM_REVIEW.md`, `AI_LISTENING_TEST_REPORT.md` | P0 Aoede quota bypass closure, `enableAiTutor` parity, prompt sandbox/governance, Safari `AbortSignal` fix, NDJSON EOF/timeout/duplicate-send hardening, Audio Dictation auto-loop/error/iOS seek & Shadowing canonical matching | — | **DONE** |
| **Prompt 5 — Business, PayOS Billing & Entitlement Hardening** | `BILL-001`..`BILL-009` + `BUSINESS_COMMERCIAL_AUDIT.md`, `PAYOS_BILLING_REVIEW.md`, `ENTITLEMENT_INTEGRITY_REPORT.md` | Worker `enablePayosCheckout` kill switch, `self_study -> club` switch guard, zero-lag entitlement cache, cron isolation + >72h cleanup, paid-order state guard, fail-closed `planExpiresAt`, `/bang-gia` return URL verification, bounded polling & mobile UX | — | **DONE** |
| **Prompt 6 — Admin Portal, Teacher Portal & Operational Control** | `ADM-001`..`ADM-009`, `TCH-001`..`TCH-004` + `ADMIN_PORTAL_AUDIT.md`, `OPERATIONAL_CONTROL_REVIEW.md`, `TEACHER_PORTAL_AUDIT.md` | Worker Owner-only settings lock, last-Owner `adminScopes: null` fix, CWE-1236 CSV hardening (Admin + Teacher), VN timezone `dailyRevenue`, honest health/error states, infinite-refetch/draft-wipe fix, revoked-student rejoin block & mobile modals | — | **DONE** |
| **Prompt 7 — UX/UI, Accessibility & Cross-Platform Polish** | `UX-001`..`UX-014` + `UX_UI_AUDIT.md`, `RESPONSIVE_CROSS_PLATFORM_REPORT.md`, `UX_REGRESSION_REPORT.md` | Unlayered `:focus-visible`, dark-mode/Admin WCAG AA contrast, `AppShell` account-switch cleanup, mobile `/giao-vien` link, `.tex` error/retry state, Flashcard keyboard flip, PWA anonymous `/?app=1` offline shell, Electron crash recovery/window clamping & 7-viewport E2E | — | **DONE** |
| **Prompt 8 — Security & Performance Hardening** | `SEC-001`..`SEC-007`, `PERF-001`..`PERF-004` + `SECURITY_AUDIT.md`, `PERFORMANCE_AUDIT.md`, `SECURITY_REGRESSION_REPORT.md` | Expired `club_leader` portal gating, Worker `/public/chat/*` kill-switch parity, `system-status` projection, `TD-004` error sanitizer across 18 routes, `Object.hasOwn` + bounded JSON, rate-limit coverage, D1 100-param/batch chunking, `0015` cron/class indexes & `DictationView` leak/slot fixes | — | **DONE** |
| **Prompt 9 — Release Readiness & Commercial Launch Simulation** | `REL-001`..`REL-004` + `PRODUCTION_READINESS_AUDIT.md`, `DEPLOYMENT_RUNBOOK.md`, `ROLLBACK_AND_RECOVERY_PLAN.md`, `COMMERCIAL_LAUNCH_CHECKLIST.md`, `INCIDENT_RESPONSE_PLAN.md` | Registered `0015_query_indexes.sql` in `d1-safe-migrate.mjs`, verified local DR backup/restore drill, Plan 1 pricing & PayOS HMAC simulation, full 10-gate verification (`852/852` tests + `11/11` E2E), **CONDITIONAL GO** verdict | — | **DONE** |
| **Prompt 10 — Final Executive Closure & Owner Handover** | `WORDNEST_ENGINEERING_COMPLETION_DOSSIER.md`, `FINAL_OWNER_SIGNOFF_CHECKLIST.md`, `SAFE_GIT_RELEASE_GUIDE.md`, `FINAL_PRODUCTION_READINESS_VERDICT.md`, `FINAL_HANDOVER_SUMMARY.md` | Consolidated 10-prompt roadmap matrix, Category A/B/C/D technical debt register, safe scoped Git commit guide excluding `wordnest-social-*`, unified continuity sync (**ROADMAP CLOSED — CONDITIONAL GO**) | — | **DONE** |

---

## Protected Action Boundaries (Strictly Enforced)
- **NO** production deploys (`vercel --prod`, `wrangler deploy`), **NO** production secret edits, **NO** real PayOS transactions, **NO** production D1 migrations, **NO** git force-push/history rewrite, **NO** touching untracked `wordnest-social-*` directories.
- All changes are verified locally with isolated test databases and local Next.js/Playwright servers.
