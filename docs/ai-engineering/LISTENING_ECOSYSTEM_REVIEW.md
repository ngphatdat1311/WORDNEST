# WordNest v3.4.0 — Listening Ecosystem & YouTube Dictation Studio Review (`LST-001`..`LST-007`)

**Audit Date:** 2026-12-30
**Scope:** YouTube Dictation Studio (`DictationView`, `DictationPlayerStudio`, `useYouTubeDictationPlayer`, `DictationHeaderBar`, `DictationTypingArea`), Transcript Matching (`dictation-engine.ts`), Media Routes (`/api/youtube/transcript`, `/api/drive-media`, `/api/exam-pack-asset`), and TOEIC Listening Audio (`InlineAnswerDock.tsx`, `WordPaperEditor.tsx`).

---

## 1. Security, Entitlement & Prompt 3 Regression Verification

| Invariant | Verification Evidence | Status |
| :--- | :--- | :---: |
| **Free-Tier 5 Custom Lessons Cap** | Enforced identically in `dictationSlice.ts`, `DictationView.tsx`, Next.js `PUT /api/auth/progress`, and Worker `PUT /public/progress` (with grandfathering). | **PASS** |
| **`/api/youtube/transcript` Security** | Auth + IP rate limit (`30/60s`) + strict 11-char ID & YouTube host allowlist + Layer 3 AI quota guard/refund + no copyrighted download bypass. | **PASS** |
| **`/api/drive-media` & `/api/exam-pack-asset`** | Fail-closed 404 for third-party books when `SHOW_EXTERNAL_COPYRIGHTED_EXAMS = false`; path traversal guard, tier check, `redirect: 'manual'`, backpressure-safe streaming. | **PASS** |
| **Prompt 3 `LEARN-005` / `LEARN-006` / `LEARN-008`** | Confirmed intact: `onActivePartChangeRef` + `lastPartNumRef` (no Part-seek loop), `[isPlaying]` ref-stabilized effect + `audioEndedAtMs` guard, and `>= 30s` draft cloud-sync throttle. | **PASS** |

---

## 2. Confirmed Defects Fixed in Prompt 4 (`LST-001`..`LST-007`)

| ID | Priority | Files | Root Cause & Fix |
| :--- | :---: | :--- | :--- |
| **LST-001** | **P1** | `useYouTubeDictationPlayer.ts`, `DictationPlayerStudio.tsx` | **Audio Dictation Auto-Loop Cancelled by `onAudioPause`:** Programmatic `audio.pause()` at segment end fired async `onPause`, calling `clearLoopTimer()` and killing the 950ms loop timer. Also `onAudioEnded` reused `autoAdvanceTimerRef`. **Fix:** Added `programmaticPauseRef`, `handleAudioPause`, and `scheduleLoopReplay` so auto-loop works reliably on all audio dictation lessons and cancels cleanly on manual pause/replay. |
| **LST-002** | **P1** | `src/components/exam/InlineAnswerDock.tsx` | **Mini-Listening Global `Audio` Leak & Overlap:** `playMiniListeningQuestionAudio` bypassed `audio-coordinator`, lacked `onended`/`onerror` cleanup, and kept playing on unmount. **Fix:** Added `stopMiniListeningQuestionAudio()`, registered `claimAudioChannel('exam_audio', ...)`, cleaned up on `ended`/`error`, and invoked cleanup on unmount. |
| **LST-003** | **P1** | `DictationHeaderBar.tsx`, `DictationPlayerStudio.tsx`, `useYouTubeDictationPlayer.ts` | **Missing `<audio onError>` Recovery & iOS Pre-Metadata Seek Reset:** Added `<audio onError>` handler with inline alert + "Thử lại" & "Đọc bằng giọng máy" recovery controls, and guarded `audio.currentTime` when `audio.readyState < 1` via `loadedmetadata` listener. |
| **LST-004** | **P2** | `src/lib/dictation-engine.ts` | **Transcript Matching Inconsistencies:** Updated `evaluateShadowing` to canonicalize tokens (`canonicalizeDictationToken`) so US/UK spellings (`color`/`colour`), spoken numbers (`20`/`twenty`, `1st`/`first`), and contractions match accurately without lowering precision on missing/wrong words; updated `getProgressiveWordHint` to Unicode-aware `/[\p{L}\p{N}]/u` for accented loanwords (`café`, `résumé`). |
| **LST-005** | **P2** | `DictationPlayerStudio.tsx`, `DictationTypingArea.tsx` | **Completed-Lesson Replay Bug & `Alt+Arrow` Conflict:** Guarded lesson-complete confetti/early-return with `!completedIds.has(currentSeg.id)` so replaying completed lessons respects `autoAdvance`; guarded `ArrowLeft`/`ArrowRight` slot focus jumps with `!e.altKey && !e.ctrlKey && !e.metaKey`. |
| **LST-006** | **P2** | `src/components/exam/InlineAnswerDock.tsx` | **TOEIC Pre-Metadata Seek Clamp & MediaSession Leak:** Prevented clamping `>45:00` seeks to fallback `2700s` before `loadedmetadata`, deferred `safePlayAudio` until metadata loads when `readyState < 1` (eliminating `00:00` burst), and cleared `navigator.mediaSession.metadata` / `playbackState` on unmount. |
| **LST-007** | **P2** | `DictationPlayerStudio.tsx` | **Mobile `390x844` Floating Pill Overlap:** Increased mobile bottom padding (`pb-28 lg:pb-0`) so the floating quick-replay pill never covers bottom action controls. |

---

## 3. Deferred Items (Low-Risk UX Polish)
- **Hyphenated Words in Per-Word Full Dictation Slots (`"well-known"` typed with space):** Deferred to avoid altering existing per-word slot UX & Unikey auto-advance behavior without explicit product sign-off.
- **Empty YouTube Import (`segments: []`) Free-Slot Consumption & `AudioUploadModal` Failed-Add IndexedDB Cleanup:** P3 hygiene items tracked for future cleanup.
