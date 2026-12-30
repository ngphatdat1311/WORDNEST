# WordNest v3.4.0 — Entitlement Integrity & Cross-Platform Consistency Report

**Audit Date:** 2026-12-30
**Scope:** Feature gating parity across Frontend, Next.js API, `src/proxy.ts`, Electron Desktop Cloud Gateway, and Cloudflare D1 Worker.

---

## 1. Feature Gating & Enforcement Matrix

| Feature | Free Cap / Rule | Frontend Gate | Next.js API / Proxy Gate | Cloudflare Worker Gate | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **Exclusive TOEIC Sets 2–12** | Paid (`self_study`/`pro`/`club`) | `ExamView.tsx` | `src/proxy.ts`, `/api/exam-pack-asset`, `/api/exams/[id]/{grade,keys}`, `/api/exam-tutor` | `GET /public/assets/*` (JWT + tier) | **PASS** |
| **Static Explanations** | Free: 15 Qs; Paid: 200/200 | `QuickExplanationCard` | `GET /api/exam-explanations` (truncates to 15 Qs for Free) | Private R2 / Server-only | **PASS** |
| **FSRS Vocabulary Cap** | Free: 100 words (grandfathered on expiry) | `vocabSlice.ts` + `roadmapSlice.ts` (`ARCH-007`, `LEARN-003`) | `PUT /api/auth/progress` (`Math.max(100, existing)`) | `PUT /public/progress` (`Math.max(100, existing)`) | **PASS** |
| **Custom Dictation Lessons** | Free: 5 lessons (grandfathered on expiry) | `dictationSlice.ts`, `DictationView.tsx` | `PUT /api/auth/progress` (incl. `dictationLessons` fallback via `BILL-005`) | `PUT /public/progress` | **PASS** |
| **Cô My AI Tutor & Aoede TTS** | Plan 1 SSOT (`3/day + 1 Aoede` Free, `300/mo + 80 Aoede` Pro, `150/mo + 30 Aoede` Club) | `ExamStudio`, `TutorDrawerPanel` | `ai-quota-guard.server.ts` + `enableAiTutor` (`AI-002`) | `POST /public/ai/gemini` + `AI-001` (`403 FORBIDDEN_TURN_SEED`) | **PASS** |
| **Speaking / Writing Grading** | Pro: 10/mo, Club: 5/mo, Free/Self-Study: 0 | `SpeakingWritingStudio` | `POST /api/tutor-companion` | `POST /public/ai/gemini` (`sw_grades`) | **PASS** |
| **Custom Exam Mini-Listening** | Paid only (`WN-003`) | `ExamView.tsx` | `custom-question-bank.server.ts` | N/A | **PASS** |
| **Plan Expiration & Fail-Closed** | Expired or malformed `planExpiresAt` → `free` | `AccountProfileModal` (`BILL-006`) | `resolveEffectivePlanTierCore` (`BILL-005`) + `{ bypassCache: true }` (`BILL-003`) | `resolveEffectivePlanTierWorker` | **PASS** |
| **Plan Tier Switch Protection** | `self_study -> pro/club`, `pro <-> club`, `pro/club -> self_study` | `BillingCheckoutModal` | `detectPlanTierSwitch` (`BILL-002`) + `/api/billing/redeem` | `POST /public/billing/{checkout,redeem-club}` | **PASS** |

---

## 2. Automated Verification Evidence
- [`tests/p5-commercial-billing-entitlement.test.ts`](../../tests/p5-commercial-billing-entitlement.test.ts): `5/5 PASS` (`BILL-001`, `BILL-002`, `BILL-004`, `BILL-005`, `BILL-008`, `BILL-009`).
- Existing commercial/entitlement suites (`entitlement-parity.test.ts`, `fix06-paywall-entitlements.test.ts`, `fix08-desktop-cloud-gateway.test.ts`, `phase21-commercial-d1-schema.test.ts`): all PASS inside `npm test` (**836/836**).
