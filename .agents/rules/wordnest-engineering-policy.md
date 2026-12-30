---
trigger: always_on
description: Permanent engineering policy and safety guardrails for the WordNest EdTech platform
---

# WordNest Permanent Engineering Policy

This rule operationalizes WordNest's authoritative governance and product constraints for Antigravity sessions. It complements — and does NOT duplicate or override — [`AGENTS.md`](../../AGENTS.md), [`docs/PROJECT_GOVERNANCE.md`](../../docs/PROJECT_GOVERNANCE.md), and [`docs/launch-playbook/MASTER_AI_BRIEF.md`](../../docs/launch-playbook/MASTER_AI_BRIEF.md).

## 1. Authoritative Sources of Truth (Read Before Editing)
1. `AGENTS.md` — Exam integration, Cô My tutor behavior, live test mandate, and local dev commands.
2. `docs/PROJECT_GOVERNANCE.md` — Approval boundaries, technical rigor, and 4-state evidence discipline.
3. `docs/launch-playbook/MASTER_AI_BRIEF.md` — Locked commercial strategy (`wordnest.io.vn`, Plan 1 pricing, Web-First, 12 exclusive TOEIC exams).
4. `docs/launch-playbook/SESSION_HANDOFF.md` — Chronological handoff log across sessions.
5. `docs/ai-engineering/TASK_BACKLOG.md` — Authoritative engineering completion backlog.

## 2. Commercial & Brand Invariants
- **No external copyrighted exams in commercial builds:** `COMMERCIAL_BUILD=true` and `NEXT_PUBLIC_COMMERCIAL_BUILD=true` must scrub all third-party publisher books (`ETS`, `Hackers`, `YBM`, `Sinagong`, `Cambridge`). Always verify with `npm run verify:commercial`.
- **Naming rule:** Never attach the word `"AI"` to exam titles, cards, or covers (`Đề Thực Chiến WordNest`, `WordNest TOEIC <Level> · Bộ <N>`). Reserve `"AI"` strictly for **Cô My** (1-1 AI Tutor). Never expose `"BYOK"` jargon to students.
- **Pricing & Entitlement SSOT:** `src/lib/shared-entitlements-core.ts`, `src/lib/shared-payos-core.ts`, and `src/lib/app-config.ts` are the single source of truth. Never change prices, quotas, or SKUs without explicit Owner approval.

## 3. Security & Data Integrity Invariants
- **Fail-closed authorization:** Every `/api/admin/*`, `/api/teacher/*`, `/api/chat/*`, `/api/billing/*`, and `/api/exam-pack-asset` route (both Next.js and Cloudflare D1 Worker) must enforce authentication, RBAC/ownership, and CSRF/same-origin checks on the server.
- **Parity across runtimes:** Keep `local_file` mode (`src/lib/auth-db.server.ts`, `src/lib/teacher-portal-db.server.ts`) and Cloudflare D1 Worker (`cloudflare/d1-worker/src/*`) behaviorally consistent for security, RBAC, quota, and billing invariants.
- **Payment integrity:** Constant-time HMAC-SHA256 verification on PayOS webhooks, idempotent fulfillment, and `MEDIUM-5` (automated webhooks never resurrect expired/cancelled orders).
- **Privacy & Secret Hygiene:** Never commit `.env*`, secrets, or customer data. Redact tokens, API keys, OTPs, and PII from logs and audit details. Never fabricate test results or claim browser verification without actually running a browser.

## 4. Protected Actions (Require Explicit Owner Approval)
Autonomous local engineering is permitted, but **NEVER** execute without explicit Owner approval:
- Production deployment (Vercel / Cloudflare Worker / GitHub Release tags).
- Production secret modification or rotation.
- Real-money PayOS transactions.
- Destructive production D1/R2 migrations or user data deletion.
- Git history rewrites or force-pushes.
- Public DNS or irreversible commercial policy changes.
- Discarding or modifying unrelated user files in the working tree.

## 5. Mandatory Verification Gates Before Completion
For any code change, run the applicable subset (and full suite before finishing a milestone):
- `npx tsc --noEmit`
- `npx tsc -p cloudflare/d1-worker/tsconfig.json --noEmit`
- `npm run lint`
- `npm test`
- `npm run verify:commercial`
- `npm run verify:toeic` (when touching exams/audio/explanations)
- `npm run preflight:prod` (when touching D1 schema/migrations/packaging)
- Live browser verification (Desktop `1440x900` + Mobile `390x844`) for UI/user-facing changes.
