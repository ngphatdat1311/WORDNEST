# WordNest v3.4.0 — Core Learning Engine Review (Prompt 3/10)

**Audit Date:** 2026-12-30
**Scope:** Complete Learning Lifecycle (`LEARN → PRACTICE → SUBMIT → GRADE → REVIEW → REMEMBER → TRACK PROGRESS → CONTINUE LEARNING`) across TOEIC Exam Engine, Single-Part Practice, Listening Audio, Vocabulary Hub, FSRS v5, Mistake Review, Progress Dashboards, and Offline/Cross-Platform Sync.

---

## 1. Executive Summary

The Core Learning Engine of WordNest is architecturally solid across all major subsystems:
- **TOEIC Exam Engine & Content:** 24/24 exclusive WordNest TOEIC exams (12 LC + 12 RC), 2,400/2,400 verbatim evidence quotes, 12/12 LC audio files verified ≤ 44:00 (`ffprobe` drift < 0.5s), server-side grading with 5..495 TOEIC scaling, wall-clock anchored `ExamCountdownTimer`, and strict commercial licensing scrub (`0` third-party leaks).
- **Vocabulary & FSRS v5:** Full 19-parameter FSRS v5 implementation with `Asia/Ho_Chi_Minh` calendar math, SM-2 backward compatibility, and backend-enforced 100-word Free-tier cap.
- **Mistake Review & Progress:** 2x consecutive-correct mastery rule (`applyMistakeResolution`), streak freeze accounting, and CAS 409 conflict-free cloud sync.

Our deep code audit uncovered **12 concrete defects (`LEARN-001`..`LEARN-008`, `LEARN-010`..`LEARN-013`)** across Exam/Audio, FSRS/Vocab, and Mistakes/Sync/Progress. All 12 defects have been fixed locally, covered by regression tests in [`tests/p3-core-learning-engine.test.ts`](../../tests/p3-core-learning-engine.test.ts), and verified against the full test, build, and Playwright E2E suite.

---

## 2. Implemented Fixes (`LEARN-001`..`LEARN-013`)

| ID | Priority | Module | Defect Summary & Resolution |
| :--- | :---: | :--- | :--- |
| **LEARN-001** | **P1** | Flashcard FSRS Undo | `FlashcardView.tsx` `handleUndo` now explicitly restores all 8 `srs*` fields + `srsUpdatedAt` so `Ctrl+Z` fully reverts newly reviewed cards. |
| **LEARN-002** | **P1** | Cross-Device FSRS Sync | Added `srsUpdatedAt` to `WordItem` and updated `pickNewerWord` (`src/lib/sync-merge.ts`) to merge FSRS state independently from metadata/folders, preventing stale edits from wiping newer reviews. |
| **LEARN-003** | **P1** | Free-Tier Vocab Cap | Gated `restoreTrashEntry` and `deleteWordSoft` Undo in `src/store/slices/vocabSlice.ts` with `canAddFsrsWord`, closing the 100-word Free-tier bypass & 403 sync deadlock. |
| **LEARN-004** | **P2** | Vocab Add & Spelling UX | Preserved `bulkText` & plan-limit error toast in `AddWordView.tsx`; capped `SpellingView.tsx` `handleHint` at `Math.max(1, target.length - 1)`. |
| **LEARN-005** | **P1** | Listening Part-Seek Loop | Stored `onActivePartChange` in a ref (`WordPaperEditor.tsx`) and guarded `handleActivePartChange` with `lastPartNumRef` (`ExamStudio.tsx`, kept `< 1,600` lines) so audio metadata/duration updates never yank playback back to Part start. |
| **LEARN-006** | **P1** | Listening Audio Timer Guard | Narrowed `InlineAnswerDock.tsx` `onAudioPlayStateChange` effect deps to `[isPlaying]` via ref; guarded `guard.audioEndedAtMs` in `ExamCountdownTimer.tsx` against repeated overwrites. |
| **LEARN-007** | **P1** | Exam Grading Accuracy | Scoped `answeredCount` in `gradeExamAttempt` strictly to `exam.questions`; deduplicated & validated `customQuestionOptions` in `buildKeyedCustomPaper`; returned HTTP `400` in `POST /api/exams/[id]/grade` when `questionNumbers` matches 0 questions. |
| **LEARN-008** | **P1** | Draft Sync Debounce Starvation | Added `options?: { notifySync?: boolean }` to `saveExamDraft` (`exam-draft-storage.ts`) and throttled 3s periodic draft cloud-sync pings in `useExamDraft.ts` to ≥30s. |
| **LEARN-010** | **P1** | Offline Mistake Resolution | Called `resolveMistakesFromPractice` inside `createGlobalPendingGradesFlusher` (`AppShell.tsx`) so offline re-attempts resolve mistakes upon reconnect. |
| **LEARN-011** | **P1** | Custom Bank Mistake Dedup | Canonicalized custom-bank mistakes by `bank:${bankId}` in `mergeExamMistakes` (`sync-merge.ts`) and `clearExamMistake` (`examSlice.ts`). |
| **LEARN-012** | **P1** | Full Reset Sidecar Cleanup | Added `clearAllExamDrafts`, cleared drafts/pending grades/arcade storage in `resetLearningProgress` (`settingsSlice.ts`), and filtered pre-reset `examDrafts` in `mergeWordNestBackups`. |
| **LEARN-013** | **P2** | HomeView Progress & Timezone | Filtered `!m.resolvedAt` for "cần ôn" mistake counts/previews and derived `getLast7Days` weekday labels from VN date keys via `addDaysToDateKey` + `Date.UTC` in `HomeView.tsx`. |

---

## 3. Intentionally Deferred Items (Non-Blocking UI/UX Polish)

To keep Prompt 3 changes low-risk and avoid touching unrelated UI layouts, the following minor items were intentionally deferred to the UX/UI Polish phase:
1. **Persisting `activePartNum` in `ExamDraftRecord` & Scoping OMR/Mobile Toggle (`ExamDraftRecord`, `ExamMobilePaneToggle`, `MockOmrSheet`, `useExamShortcuts`):** Restoring Single-Part Practice currently restores answers and timer, while OMR/shortcuts display the full exam range.
2. **Hoisting `<ListeningAudioBar>` above `paperMode` toggle:** Switching between LaTeX and PDF view mid-Listening currently remounts the audio bar.
3. **`ExamHeaderBar` Pause Curtain vs `ExamDraftResumeModal` `Escape` Separation & Renewal `pendingAttemptIdRef` Reuse:** Minor modal keyboard edge case.
4. **`ProgressView` `forecastBasis` UI Badge & 20-Week Heatmap `Date.UTC` Weekday Alignment:** Minor analytics display polish.

---

## 4. Related Reports
- [`FSRS_VERIFICATION_REPORT.md`](./FSRS_VERIFICATION_REPORT.md) — Mathematical verification of FSRS v5 & Vocab state fixes.
- [`LEARNING_DATA_INTEGRITY_REPORT.md`](./LEARNING_DATA_INTEGRITY_REPORT.md) — Offline, multi-device sync, reset, and account isolation verification.
- [`TEST_REPORT.md`](./TEST_REPORT.md) — Exact automated test, build, and Playwright E2E evidence.
