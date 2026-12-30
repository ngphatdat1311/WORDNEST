# WordNest v3.4.0 — Learning Data Integrity & Synchronization Report

**Audit Date:** 2026-12-30
**Scope:** Local Persistence (Zustand + sidecar `localStorage`), Offline Pending Grading Queue, Cloud Sync (`PUT /api/auth/progress` + CAS 409 retry), Account Isolation, Reset/Tombstone Semantics, and Cross-Platform Parity (Web / PWA / Electron Desktop)

---

## 1. Cross-Platform & Offline Scenario Verification Matrix

| Scenario | Description | Mechanism & Verification | Status |
| :--- | :--- | :--- | :---: |
| **A. Offline Exam → Reconnect** | Student submits an exam offline, then reconnects | `enqueuePendingGradingAttempt` persists answers + `questionNumbers` (`ARCH-004`). On reconnect, `createGlobalPendingGradesFlusher` grades via `POST /api/exams/[id]/grade`, records `examHistory`, and now also calls `resolveMistakesFromPractice` (`LEARN-010`). Duplicate submissions are deduped by `attemptId`. | **PASS** |
| **B. Multi-Device Vocab Review** | Device A reviews FSRS card; Device B edits metadata/folders offline and syncs later | `mergeWordNestBackups` merges FSRS fields independently by `srsUpdatedAt` → `srsLastReview` → `srsReps + srsLapses`, preserving both Device A's FSRS schedule and Device B's metadata/folder edits (`LEARN-002`). | **PASS** |
| **C. Logout / Account Switch** | User A logs out (or switches account in another tab) and User B logs in | `useCloudAuthSync` resets in-memory Zustand state and clears static exam caches on cross-tab logout/switch (`ARCH-001`); pending grades flusher is gated on post-hydration `authHydratedUserId` + stale-session ref (`ARCH-002`). | **PASS** |
| **D. Mutation During Sync** | Student changes an answer or reviews a word while `PUT /api/auth/progress` is in flight | `localMutationSeq` detects concurrent local mutations and re-merges fresh local state before applying server response (`ARCH-003`). `saveExamDraft` periodic 3s saves now throttle sidecar cloud-sync pings to ≥30s (`LEARN-008`) so 3.5s/5s cloud sync debounces are never starved. | **PASS** |
| **E. Delete / Reset Learning History** | Student clears mistakes or resets all learning progress while another device holds an older snapshot | Tombstones (`deletedExamMistakeIds`, `deletedSwGradingIds`, `deletedWordIds`, `deletedExamDraftIds`) + `progressResetAt` prevent resurrection. `LEARN-011` canonicalizes custom-bank mistakes (`bank:<id>`) for dedup & tombstones; `LEARN-012` clears sidecar drafts, pending grades, and arcade storage on `resetLearningProgress` and filters pre-reset `examDrafts` during sync merge. | **PASS** |
| **F. Network Interruption Double Submit** | Student double-clicks Submit or retries after flaky network | Client `submitInFlightRef` + deterministic `attemptId` deduplication in `examHistory` (`recordExamAttempt` + `mergeExamHistory`) prevent duplicate history records. | **PASS** |

---

## 2. Confirmed Data Integrity Defects Fixed in Prompt 3

| ID | Priority | Root Cause | Fix & Files |
| :--- | :---: | :--- | :--- |
| **LEARN-008** | **P1** | `useExamDraft.ts` called `saveExamDraft()` every 3s, which fired `notifySidecarChanged('exam-draft')` on every tick, continually resetting the 3.5s/5s cloud-sync debounce timer during active exams. | Added `options?: { notifySync?: boolean }` to `saveExamDraft()` in `src/lib/exam-draft-storage.ts` and throttled periodic draft cloud-sync pings to ≥30s in `src/components/exam/studio/useExamDraft.ts`. |
| **LEARN-010** | **P1** | `createGlobalPendingGradesFlusher` in `src/components/AppShell.tsx` recorded graded attempts into `examHistory` on reconnect but never called `resolveMistakesFromPractice`, leaving correctly re-answered offline mistakes stuck as unresolved. | Invoked `useWordNestStore.getState().resolveMistakesFromPractice(...)` inside `onGraded` in `src/components/AppShell.tsx`. |
| **LEARN-011** | **P1** | Custom-bank mistake items carried per-session `examId` prefixes (`wn-custom-123::q1` vs `wn-custom-456::q2`) even when referencing the same canonical bank question (`bank:q_042`), causing duplicates and failed tombstones across devices. | Updated `mergeExamMistakes` (`src/lib/sync-merge.ts`) and `clearExamMistake` (`src/store/slices/examSlice.ts`) to deduplicate and tombstone by canonical `bank:${bankId}` via `extractCanonicalBankQuestionId`. |
| **LEARN-012** | **P1** | `resetLearningProgress` cleared Zustand slices but left active `examDrafts`, `pendingGradingAttempts`, and Vocab Arcade `localStorage` intact; older `examDrafts` from another device could also re-enter after a reset. | Added `clearAllExamDrafts()` in `src/lib/exam-draft-storage.ts`; updated `resetLearningProgress` (`src/store/slices/settingsSlice.ts`) to wipe drafts, pending grades, and arcade storage; filtered pre-reset `examDrafts` (`draftMs <= effectiveResetMs`) in `mergeWordNestBackups` (`src/lib/sync-merge.ts`). |

---

## 3. Remaining Risks & Monitoring Notes

- **Active `activePartNum` in `ExamDraftRecord`:** Refreshing mid-exam during Single-Part Practice restores answers and remaining time, but currently re-opens with the default part selection rather than restoring `activePartNum` (deferred to a dedicated UI refactor).
- **Cloud CAS Rollout:** `STRICT_PROGRESS_CAS = 1` is active on Production Worker (`0cedb0cb`) and tested in `tests/worker-cas-payload-cap.test.ts`; all client sync paths send `expectedUpdatedAt` and recover automatically on HTTP `409`.
