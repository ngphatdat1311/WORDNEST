# WordNest v3.4.0 — AI Tutor & Listening Verification Test Report (Prompt 4/10)

**Verification Date:** 2026-12-30
**New Regression Suite:** [`tests/p4-ai-tutor-listening.test.ts`](../../tests/p4-ai-tutor-listening.test.ts) (`6/6 PASS`)

---

## 1. Prompt 4 Automated Test Cases (`tests/p4-ai-tutor-listening.test.ts`)

| Test Case | Issue ID | Verified Behavior | Status |
| :--- | :---: | :--- | :---: |
| Worker `POST /public/commercial/quota` forged `turnId` | `AI-001` | Returns HTTP `403 FORBIDDEN_TURN_SEED`; inserts 0 rows in `quota_turn_dedup`. | **PASS** |
| Worker `POST /public/ai/gemini` with `enableAiTutor: false` | `AI-002` | Returns HTTP `503 AI_TUTOR_DISABLED` for learners. | **PASS** |
| `buildTutorPrompts` & `buildStreamTutorPrompts` sandbox | `AI-003` | `chatHistory` placed inside `UNTRUSTED_STUDENT_INPUT`, invalid roles stripped, anti-exam-generation guardrail present. | **PASS** |
| `SpeechFirstStreamParser` edge cases | `AI-011` | Case-insensitive `<VOICE>`/`<REPLY>`/`<EN>`, split `<en>` across chunks (`<e` + `n>`), unclosed `<en>` > 140 chars non-stalling. | **PASS** |
| `evaluateShadowing` / `evaluatePerWordDictation` / `getProgressiveWordHint` | `LST-004` | US/UK spellings, numbers (`20`/`twenty`, `1st`/`first`), contractions, punctuation, missing-word penalty, empty input, Unicode loanwords (`café`). | **PASS** |
| Safari `AbortSignal.any` ban & `ExamStudio < 1,600` lines | `AI-006`, `LEARN-005` | 0 raw `AbortSignal.any(` in exam components; `ExamStudio.tsx` = `1,586` lines (< 1,600). | **PASS** |

---

## 2. Known Limitations & Deferred Items
- Live Gemini API round-trip tests require external Google API network & real credentials; Prompt 4 tests verify full Worker/Next.js routing, auth, quota, feature-flag, prompt-sandbox, and stream-parser behavior deterministically offline without burning paid API credits.
- Deferred items are documented in [`AI_TUTOR_AUDIT.md`](./AI_TUTOR_AUDIT.md) and [`LISTENING_ECOSYSTEM_REVIEW.md`](./LISTENING_ECOSYSTEM_REVIEW.md).
