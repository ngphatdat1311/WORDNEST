# WordNest v3.4.0 — Cô My AI Tutor Deep Audit & Hardening (`AI-001`..`AI-012`)

**Audit Date:** 2026-12-30
**Scope:** End-to-end architecture, security, quota/entitlement boundaries, prompt-injection defense, provider reliability, streaming parser, TTS/STT, and cross-platform resilience of **Cô My AI Tutor**.

---

## 1. End-to-End Architecture & Data Flow

```mermaid
flowchart LR
  UI["ExamStudio / SpeakingWritingStudio / InlineTeacherCoachButton"] -->|POST JSON / FormData| NEXT["Next.js AI Routes (/api/exam-tutor, /tutor-companion, /ai-coach, /tutor-tts, /tutor-stt)"]
  NEXT --> AUTH["requireAuthenticatedUser + verifySameOriginRequest"]
  AUTH --> FLAG["featureFlags.enableAiTutor (Admin bypass)"]
  FLAG --> RL["Per-IP + Per-User Rate Limit"]
  RL --> BYOK["resolveByokHeaderForUser (Free stripped)"]
  BYOK --> QUOTA{"Runtime Mode"}
  QUOTA -->|Direct-D1 / local_file| PRE["Atomic Pre-Consume + Refund Receipt"]
  QUOTA -->|Cloud Gateway Desktop| GW["GET /public/commercial/quota -> POST /public/ai/gemini"]
  PRE --> GEM["Google Gemini API (x-goog-api-key header)"]
  GW --> WFLAG["Worker enableAiTutor + Model/Scope Allowlist"]
  WFLAG --> GEM
  GEM --> STREAM["SpeechFirstStreamParser -> NDJSON (voice clauses + reply deltas)"]
  STREAM --> UI
```

---

## 2. Security, Quota & Commercial Governance Audit

### Verified Strengths
- **Authentication & CSRF:** All Next.js AI routes enforce `requireAuthenticatedUser(req)` with `verifySameOriginRequest(req)` (`Sec-Fetch-Site` + `Origin`/`Referer`).
- **API Key Hygiene:** Gemini keys are encrypted at rest (`encryptSecretAtRest`) in D1 / `0o600` local JSON, masked in Admin APIs, and sent exclusively via `x-goog-api-key` headers (never URL query strings).
- **BYOK Isolation:** `resolveByokHeaderForUser()` strips `x-gemini-key` for `free` accounts and isolates BYOK requests from shared lookup/translate/TTS caches and global circuit breakers.
- **Commercial Exam Licensing:** `/api/exam-tutor` enforces `isExternalCopyrightedExamsEnabled()` and `canAccessExam()` before `customExamContext` fallback; Gemini is strictly scoped to 1-1 tutoring, never generating commercial exam banks.

### Confirmed Defects Fixed in Prompt 4
| ID | Priority | Files | Root Cause & Fix |
| :--- | :---: | :--- | :--- |
| **AI-001** | **P0** | `cloudflare/d1-worker/src/public-routes.ts` | **Unlimited Aoede TTS Quota Bypass:** `POST /public/commercial/quota` allowed authenticated Bearer clients to supply `turnId` + `maxLimit: 999999` to seed `quota_turn_dedup`, unlocking 7 free Gemini TTS calls per forged `turnId`. **Fix:** Reject client-supplied `turnId` on `POST /public/commercial/quota` with HTTP `403 FORBIDDEN_TURN_SEED` and apply `checkAiProxyUserRateLimit`. |
| **AI-002** | **P1** | `cloudflare/d1-worker/src/ai-routes.ts`, `src/app/api/{tutor-companion,ai-coach,tutor-stt}/route.ts` | **Feature Flag Bypass:** `featureFlags.enableAiTutor` was only checked on `/api/exam-tutor`. **Fix:** Enforced `enableAiTutor` symmetrically across Worker `POST /public/ai/gemini` (15s cached `system_config_v1`, admin bypass) and Next.js `/api/tutor-companion`, `/api/ai-coach`, `/api/tutor-stt`. |
| **AI-003** | **P1** | `src/lib/exam-tutor/tutor-prompt.server.ts` | **Assistant-Role Spoofing & Governance Guardrail:** Client-supplied `chatHistory` was injected outside `UNTRUSTED_STUDENT_INPUT` as trusted `Cô My:` lines. **Fix:** Strictly filter roles to `'student' \| 'teacher'`, cap to 6 turns × 500 chars, move `recentConversationHistory` inside `UNTRUSTED_STUDENT_INPUT` JSON, and add explicit anti-exam-generation & anti-secret-disclosure guardrails. |
| **AI-004** | **P1** | `cloudflare/d1-worker/src/ai-routes.ts`, `src/app/api/exam-tutor/route.ts`, `src/app/api/admin/ai-keys/{route,check/route}.ts` | **Raw Upstream Error Passthrough & Log Hygiene:** Worker `POST /public/ai/gemini` returned raw Google error bodies; Admin AI-keys routes returned raw `err.message`; `exam-tutor` logged raw `err`. **Fix:** Map Worker upstream errors to sanitized `{ error, code }` JSON; sanitize 500 responses and `console.error`. |
| **AI-005** | **P2** | `src/app/api/{tutor-companion,ai-coach,tutor-stt,lookup,translate,tts}/route.ts` | **IP-Only Rate Limiting:** Bound rate-limit keys to `${ip}:${auth.user.id}` to prevent IP-rotation bypass and NAT collisions. |

---

## 3. Frontend Streaming, Resilience & Cross-Platform Fixes

| ID | Priority | Files | Root Cause & Fix |
| :--- | :---: | :--- | :--- |
| **AI-006** | **P0** | `TutorChatInputBar.tsx`, `SpeakingWritingStudio.tsx`, `InlineTeacherCoachButton.tsx`, `AntigravityConnectionModal.tsx` | **iOS Safari < 17.4 Crash:** Replaced raw `AbortSignal.any(...)` with Safari-safe `combineAbortSignals` + `createTimeoutAbortSignal` from `@/lib/abort-signal` with `.cleanup()` in `finally`. |
| **AI-007** | **P0** | `src/components/exam/studio/useExamTutorTurn.ts` | **Premature NDJSON EOF & Missing Timeout:** Added 90s client timeout; treated EOF without `{ type: 'done' }` as `interrupted: true` with Retry CTA; surfaced `403` quota errors in `fallbackNotice` + Retry bubble and removed raw `(429)` / BYOK jargon. |
| **AI-008** | **P0** | `src/components/exam/studio/TutorChatInputBar.tsx` | **Duplicate Submission While Streaming:** Guarded `submitCurrentInput()` with `if (thinking) return;` so pressing `Enter` mid-stream never fires a second paid turn. |
| **AI-009** | **P1** | `ExamStudio.tsx`, `useExamTutorTurn.ts`, `TutorChatInputBar.tsx` | **Cross-Question History Bleed & `J`/`K` Abort Bypass:** Scoped `chatHistory` to `m.questionId === params.question.id`, tagged `questionId` on all student/teacher/summary messages, routed `useExamShortcuts` `onChangeIndex` through `selectQuestionRow` (preserving `< 1,600` line limit), and aborted `sttAbortRef` on question switch. |
| **AI-010** | **P1** | `SpeakingWritingStudio.tsx`, `InlineTeacherCoachButton.tsx` | **Stuck Loading Spinner & TTS Cleanup:** Split `abortRef` into `spAbortRef` + `wrAbortRef` with double-submit guards; added `ttsAbortRef`, Blob URL revocation, `audio-coordinator` channel claim, unmount `speechSynthesis.cancel()`, and `vi-VN` fallback in `InlineTeacherCoachButton.tsx`. |
| **AI-011** | **P2** | `src/lib/tutor-stream-parser.ts`, `src/components/exam/studio/useTutorVoice.ts` | **Stream Parser & Hanging Playback Promise:** Made `<voice>`/`<reply>`/`<en>` tag parsing case-insensitive, held split `<en>`/`</en>` across chunk boundaries, capped unclosed `<en>` at 140 chars, and resolved `activePlaybackSettleRef` inside `stopTutorVoice()`. |
| **AI-012** | **P2** | `TutorChatInputBar.tsx`, `InlineTeacherCoachButton.tsx` | **Mobile `390x844` iOS Auto-Zoom:** Switched chat inputs to `text-base sm:text-xs` (`16px` on mobile). |

---

## 4. Deferred / Owner-Decision Items
- **Admin `limits.freeDailyTutorTurns` Runtime Wiring (NEEDS OWNER DECISION):** Changing `SHARED_TIER_LIMITS.free.textLimit` dynamically from Admin UI touches approved Plan 1 commercial quota policy SSOT; kept locked at SSOT `3/day` until Owner approves dynamic override.
- **Cloud Gateway Reserve-Then-Refund Concurrency & Zero-Secret Direct Prompting:** Documented architectural trade-off of Zero-Secret Desktop mode; mitigated by per-user rate limiting, strict model/token/scope allowlists, and `AI-001`.
