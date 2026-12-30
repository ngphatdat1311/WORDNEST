# WordNest v3.4.0 — FSRS v5 Verification Report

**Audit Date:** 2026-12-30
**Scope:** Spaced Repetition Engine (`src/lib/srs.ts`), Store Mutations (`src/store/slices/vocabSlice.ts`, `src/store/slices/settingsSlice.ts`), Flashcard / Spelling UI (`src/components/FlashcardView.tsx`, `src/components/SpellingView.tsx`, `src/components/AddWordView.tsx`), and Cross-Device Sync (`src/lib/sync-merge.ts`)

---

## 1. Mathematical Verification Against FSRS v5 Specification

We audited [`src/lib/srs.ts`](../../src/lib/srs.ts) line-by-line against the official FSRS v5 (Anki modern standard) specification and verified deterministic golden vectors in [`tests/p3-core-learning-engine.test.ts`](../../tests/p3-core-learning-engine.test.ts).

| Component | Implementation in `src/lib/srs.ts` | Status | Notes |
| :--- | :--- | :---: | :--- |
| **19 Default Weights (`w[0..18]`)** | `[0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621]` | **PASS** | Exact match to FSRS v5 defaults. |
| **Power-Law Decay & Factor** | `FSRS_DECAY = -0.5`, `FSRS_FACTOR = 19/81`, `FSRS_TARGET_RETENTION = 0.90` | **PASS** | Verified $R(t=S, S) = (1 + \frac{19}{81} \cdot 1)^{-0.5} = 0.9000$. |
| **Initial Stability $S_0(G)$** | `FSRS_W[grade - 1]` for `again`/`hard`/`good`/`easy` | **PASS** | Strictly monotonic: $S_0(\text{again}) < S_0(\text{hard}) < S_0(\text{good}) < S_0(\text{easy})$. |
| **Initial Difficulty $D_0(G)$** | $D_0(G) = \text{clamp}(w_4 - e^{w_5(G-1)} + 1, 1, 10)$ | **PASS** | Strictly bounded in $[1, 10]$ and decreasing with higher grade. |
| **Mean Reversion & Difficulty Update** | $D'(D, G) = w_7 \cdot D_0(4) + (1 - w_7) \cdot (D - w_6(G - 3) \cdot \frac{10 - D}{9})$ | **PASS** | Exact FSRS v5 linear damping + mean reversion. |
| **Recall Stability $S'_r(D, S, R, G)$** | $S \cdot (1 + e^{w_8}(11 - D) S^{-w_9}(e^{w_{10}(1-R)} - 1) \cdot \text{penalty/bonus})$ | **PASS** | Includes `w15` hard penalty and `w16` easy bonus. |
| **Lapse Stability $S'_f(D, S, R)$** | Bounded by `Math.min(newS, 5)` and `interval = 1` | **PASS** | Prevents runaway post-lapse stability on high-stability cards. |
| **Same-Day Review** | $S \cdot e^{w_{17}(G - 3 + w_{18})}$ with same-day cap | **PASS** | Prevents double-crediting multiple reviews on the same VN calendar day. |
| **Timezone & Calendar Math** | `localDateKey()` defaults to `Asia/Ho_Chi_Minh` (`UTC+7`) with `Date.UTC` arithmetic | **PASS** | Immune to browser local timezone / DST shifts. |
| **Legacy SM-2 Migration** | Automatic derivation of `srsStability` / `srsDifficulty` from legacy `srsInterval` / `srsEase` | **PASS** | Preserves backward compatibility with pre-FSRS v1 backups. |

**Verdict on Algorithm Math:** `src/lib/srs.ts` is mathematically sound. No changes were made to FSRS v5 formulas or weights.

---

## 2. Confirmed Defects Around FSRS State & Remediations

While the core math was correct, our end-to-end audit uncovered **4 real defects** in how FSRS state was mutated, undone, merged across devices, and bounded by entitlements:

1. **`LEARN-001` (P1) — Flashcard Undo (`Ctrl+Z`) Failed to Revert Newly Reviewed Cards**
   - **File:** `src/components/FlashcardView.tsx` (`handleUndo`)
   - **Root Cause:** `snap` captured pre-review values (`undefined` for a brand-new card), and `updateWord(snap.id, { ... })` omitted `srsDue`, `srsInterval`, `srsStability`, `srsDifficulty`, `srsReps`, `srsLapses`, `srsLastReview`, `srsUpdatedAt` when reverting, leaving the newly stamped FSRS schedule attached to the card.
   - **Fix:** Explicitly pass all 8 `srs*` fields plus `srsUpdatedAt` from `snap` into `updateWord` inside `handleUndo`.

2. **`LEARN-002` (P1) — Stale Metadata/Folder Edit on Device B Wiped Newer FSRS Reviews on Device A**
   - **Files:** `src/types/wordnest.ts`, `src/store/slices/vocabSlice.ts`, `src/store/slices/settingsSlice.ts`, `src/lib/sync-merge.ts`
   - **Root Cause:** `pickNewerWord()` merged the entire `WordItem` by a single `updatedAt` timestamp. If Device A reviewed a word at `10:00` (`srsReps: 3, srsStability: 14.2`) and an offline Device B edited the word's example or added a folder at `10:05`, Device B's newer `updatedAt` overwrote Device A's FSRS schedule back to `srsReps: 0`.
   - **Fix:** Added `srsUpdatedAt?: string` on `WordItem` (stamped in `reviewWordSrs` and `recordSpellingResult`, cleared in `resetLearningProgress`). Updated `pickNewerWord()` in `src/lib/sync-merge.ts` to merge the FSRS field group (`srsDue`, `srsInterval`, `srsEase`, `srsReps`, `srsLapses`, `srsLastReview`, `srsStability`, `srsDifficulty`, `srsUpdatedAt`, `mastery`, `known`, `seen`) independently by newer `srsUpdatedAt` → `srsLastReview` → `srsReps + srsLapses`, while keeping newer metadata (`example`, `meaning`, `phonetic`, `folderIds`) intact.

3. **`LEARN-003` (P1) — Trash Restore & Soft-Delete Undo Bypassed Free-Tier 100-Word Cap**
   - **File:** `src/store/slices/vocabSlice.ts` (`restoreTrashEntry`, `deleteWordSoft`)
   - **Root Cause:** Free users could add 100 words, soft-delete 10, add 10 more, then restore the 10 deleted words from Trash (or Undo toast), pushing local state to 110 words and causing permanent HTTP `403` sync rejections on `PUT /api/auth/progress`.
   - **Fix:** Enforced `canAddFsrsWord(activePlanTier, words.length)` before restoring words in `restoreTrashEntry` and in the `deleteWordSoft` Undo callback.

4. **`LEARN-004` (P2) — `AddWordView` Bulk Import Text Loss & `SpellingView` Full-Word Hint Exploit**
   - **Files:** `src/components/AddWordView.tsx`, `src/components/SpellingView.tsx`
   - **Fix:** Preserved `bulkText` and the plan-limit error toast when `res.blockedByPlanLimit` is true in `AddWordView.tsx`; capped `SpellingView.tsx` `handleHint` at `Math.max(1, target.length - 1)` so hints never reveal 100% of the answer for `'good'` FSRS credit.

---

## 3. Entitlement & Persistence Verification

- **Free Tier Cap (`100` FSRS words):** Enforced consistently in `addWord`, `bulkAddWords`, `completeOnboarding` (`ARCH-007`), `restoreTrashEntry` (`LEARN-003`), `deleteWordSoft` Undo (`LEARN-003`), and server-side `PUT /api/auth/progress` (with grandfathering for expired Pro/Max accounts verified by `tests/fix06-paywall-entitlements.test.ts`).
- **Automated Coverage:** Verified by `tests/p3-core-learning-engine.test.ts` (`LEARN-001`..`LEARN-004`), `tests/fix06-paywall-entitlements.test.ts`, `tests/fix09-store-persistence-cloud-sync.test.ts`, and Playwright E2E Suite 5 (Vocab Hub FSRS flip/rate).
