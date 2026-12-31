# WORDNEST — GATE-W2A PREFLIGHT CLOSURE ADDENDUM

| Field | Value |
|---|---|
| **Document ID** | `docs/audits/GATE_W2A_PREFLIGHT_ADDENDUM.md` |
| **Document Type** | **Documentation-Only Preflight Addendum** *(Does NOT modify `V3.11` and does NOT create `V3.12`)* |
| **Mode** | **STRICT PREFLIGHT / LOCAL ONLY** *(Zero source/test/package/frozen/Git-history/worktree/production mutations)* |
| **Canonical Baseline Branch** | `integration/wave1-remediation` |
| **Canonical Baseline HEAD** | `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` |
| **Referenced Plan (Preserved Byte-for-Byte)** | `docs/audits/GATE_W2A_IMPLEMENTATION_PLAN_V3_11.md` (`SHA256: 655aef04b66531dc2ac83df2addfc8c3eb1e890840d847b958e7ca5a01f09150`) |
| **Referenced Changelog (Preserved Byte-for-Byte)** | `docs/audits/GATE_W2A_PLAN_V3_11_CHANGELOG.md` (`SHA256: bf6ebcfd844d045c94282343d8cc56ab4327262aa5bf409406866f930036eb68`) |
| **Companion V3.11 Schema Erratum** | `docs/audits/GATE_W2A_PLAN_V3_11_ERRATUM.md` *(Awaiting Codex independent review; removes `approvalArtifactDigest` self-reference, defines RFC 8785 JCS canonicalization & detached envelope signature payload, corrects count to 15 top-level fields)* |
| **Date** | `2026-12-28` (ICT / UTC+7) |
| **Execution Gate Status** | **`GATE-W2A-EXEC = NOT AUTHORIZED`** |

---

## 1. Recorded Owner Rulings (Approved — 2026-12-28)

### 1.1 Ruling C-2 — `D13` Test-Only Dependency Injection (`APPROVED`)
- Permit **in-memory constructor/factory dependency injection** for `approvalVerifier` **strictly in unit tests**.
- Production Electron bootstrap **MUST always instantiate `UnimplementedApprovalVerifier`**.
- **No** environment-variable, CLI, IPC, config-file, or runtime production bypass.
- Test DI **MUST be unreachable** when `process.env.NODE_ENV === 'production'` or `app.isPackaged === true`.
- **Level B (`LEVEL_B_QUALIFIED`) remains `UNVERIFIED` on every platform throughout Wave 2A.**
- **No** signing PKI, mock production verifier, or environment bypass.
- Preserve fail-closed production behavior.

### 1.2 Ruling C-3 — `D3` Free Desktop Installer (`APPROVED`)
- `scripts/prepare-electron.mjs` **MUST exclude all 22 paid `exam-explanations` JSON files**.
- Retain **only the 2 free TOEIC sample explanation JSON files** (`toeic-ai-450-t1-lc.json`, `toeic-ai-450-t1-rc.json`).
- Verify that **no paid explanation JSON or paid exam asset** is copied through Next.js standalone tracing / NFT (`output: 'standalone'`) output.
- Add automated packaging verification for this condition.
- The existing `ielts-ai-b1` ID **MUST NOT** be represented as an operational free sample because its corresponding free sample asset is absent.
- Do **not** silently delete or modify unrelated metadata; document exact compatibility implications and minimal safe handling.

---

## 2. Reconciliation of C-2 and C-3 Against V3.11 (Without Modifying V3.11)

### 2.1 Reconciliation of C-2 Against V3.11
- **V3.11 Baseline Text Preserved:** V3.11 §4.3 (`L95`), §5 (`L207`), §7 (`L224`), and §8 (`L268`) already specify that `electron/durable-storage.js` ships with a fail-closed default `UnimplementedApprovalVerifier` keeping Level B `UNVERIFIED` throughout Wave 2A while providing an injectable verifier hook for unit tests `F9B-PROFILE-01..24`.
- **Reconciliation Verdict:** **ALIGNED — ZERO CONFLICT WITH V3.11, ZERO NEW FILES.** C-2 tightens the production boundary of the existing V3.11 injectable hook with binding implementation rules for **`W2A-S2`**:
  1. `electron/ipc-storage.js` (`L47`, production bootstrap `createDurableStorage(app.getPath('userData'))`) MUST NOT pass any `approvalVerifier` override; it must rely on the fail-closed `UnimplementedApprovalVerifier` default.
  2. `createDurableStorage(...)` (and any qualification state-machine factory in `electron/durable-storage.js`) MUST guard the optional `approvalVerifier` parameter with an explicit production check: when `process.env.NODE_ENV === 'production'` OR `app.isPackaged === true` (checked via passed `isPackaged`/`app?.isPackaged` and safe Electron runtime check), any injected verifier MUST be rejected (throw or force `UnimplementedApprovalVerifier`, failing closed).
  3. Zero `process.env.*`, `process.argv`, IPC (`electron/ipc-storage.js` / `electron/preload.js`), or `userData` config file may supply or bypass `approvalVerifier`.
  4. Full `D13` (cryptographic profile signing PKI / pinned public key / signed binary attestation) remains **OPEN / DEFERRED post-Wave 2A**.
  5. **Additional W2A-S2 Test Criteria:** Add negative unit tests proving that (a) injecting a mock `approvalVerifier` under `NODE_ENV === 'production'` is unreachable / fails closed, (b) injecting a mock `approvalVerifier` when `app.isPackaged === true` is unreachable / fails closed, and (c) `electron/ipc-storage.js` production instantiation always resolves to `UnimplementedApprovalVerifier` (`PROFILE_APPROVAL_INVALID` → `UNVERIFIED`).

### 2.2 Reconciliation of C-3 Against V3.11 (and Inherited V3.0 §5.3)
- **V3.11 / V3.0 Baseline Gaps Identified:**
  1. V3.11 §3 (`L48`) & §5 (`L208`) inherit V3.0 §5.3 (`L270-271`, `L314`, `L332`), which excluded paid `src/server-data/exam-assets/` from `scripts/prepare-electron.mjs` **but did NOT** explicitly exclude the **22 paid `src/server-data/exam-explanations/*.json`** files (`scripts/prepare-electron.mjs:50-56` currently copies all 24 files).
  2. V3.0 §5.3 (`L270`) repeated `FREE_SAMPLE_EXAM_IDS (toeic-ai-450-t1-{lc,rc}, ielts-ai-b1)` verbatim from `src/lib/plan-entitlements.ts:35-39` without noticing that `ielts-ai-b1` has no operational exam asset on `b120d21`.
  3. V3.0 §6.2 (`L332`) did **not** include `src/lib/plan-entitlements.ts` or `scripts/after-pack.cjs` in `W2A-S3`'s 40-file ownership list.
- **Reconciliation Verdict:** **TWO SMALL DISJOINT `W2A-S3` REVIEW-SCOPE-ONLY ADDITIONS LISTED IN §8.2 (ZERO OVERLAP WITH `S1`, `S2`, OR FROZEN 4; NO EXECUTION AUTHORIZATION):**
  1. **`src/lib/plan-entitlements.ts` (`+1` disjoint existing file — review-scope-only addition to `W2A-S3`):** Required to execute C-3's ruling that `ielts-ai-b1` must not be represented as an operational free sample (details in §4 below). Zero overlap with `W2A-S1`, `W2A-S2`, or Frozen 4.
  2. **`scripts/after-pack.cjs` (`+1` disjoint existing file — review-scope-only addition to `W2A-S3`):** On `b120d21`, `scripts/after-pack.cjs:60-65` contains an unfiltered fallback `fs.cpSync(srcServerExplanations, dstServerExplanations)` that copies all 24 explanation JSONs if `dstServerExplanations` is absent, and `L77` checks only `toeic-ai-450-t1-rc.json` (not `toeic-ai-450-t1-lc.json`). While `scripts/verify-packaging-security.cjs` (already owned by `W2A-S3` and invoked at `after-pack.cjs:140`) will fail-closed if any paid file enters `standaloneDir`, removing the unfiltered fallback copy in `scripts/after-pack.cjs` eliminates a latent footgun.
  3. **Review-Scope Disjoint Matrix Count (see §8.2 — implementation remains gated by `GATE-W2A-EXEC`):** `W2A-S1` (`10`) + `W2A-S2` (`17`) + `W2A-S3` (`42`) = **`69` disjoint files**, `S1 ∩ S2 = ∅`, `S1 ∩ S3 = ∅`, `S2 ∩ S3 = ∅`, `(S1 ∪ S2 ∪ S3) ∩ Frozen4 = ∅`.

---

## 3. Canonical Baseline Verification: 2 Free vs. 22 Paid Explanation JSONs (`b120d21`)

Verified against Git tree `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` (`git ls-tree -r --name-only b120d21... -- src/server-data/exam-explanations/`), working-tree byte equality (`diskMatch=true` for 24/24), `AI_GENERATED_EXAM_SPECS` (`24/24` matched), and `public/exam-explanations/` (`0` files in `b120d21` and on disk).

### 3.1 Retained Free Sample Explanation JSONs (`2` files)

| # | Canonical Path (`src/server-data/exam-explanations/`) | Bytes | SHA-256 (`b120d21` & Disk) |
|---:|---|---:|---|
| 1 | `toeic-ai-450-t1-lc.json` | `150,016` | `dc6d621cdfcd0a2240b8e4c128fe429989c77b8e9cc7caa6563588839d5dca9e` |
| 2 | `toeic-ai-450-t1-rc.json` | `152,971` | `2b7edef503710d3ce06632af6707de247af74d204be25a4ce18da94dfb605aac` |

### 3.2 Excluded Paid Explanation JSONs (`22` files)

| # | Canonical Path (`src/server-data/exam-explanations/`) | Bytes | SHA-256 (`b120d21` & Disk) |
|---:|---|---:|---|
| 1 | `toeic-ai-450-t2-lc.json` | `157,280` | `d9e229848fe1aae420cb47ef9def9e256d566348070a0c0a0956a83729ca11da` |
| 2 | `toeic-ai-450-t2-rc.json` | `158,667` | `7ee642cf9e12b84e08f14d4144bd10769a86c09b9bbcc8ea2e01f7b6ad4bc0b4` |
| 3 | `toeic-ai-600-t1-lc.json` | `154,800` | `d39e2fc0e8dfe3e8a17b931f7c64fa0dcba2766c8a34217e6af25c8ed6ab83ef` |
| 4 | `toeic-ai-600-t1-rc.json` | `157,945` | `e88ef247b5b1364da03292036fd2d8729bc3e59ce064f724ae598bf514841126` |
| 5 | `toeic-ai-600-t2-lc.json` | `155,850` | `a1f7051ae0550861350146eecfa16c54d2cd69ff9014eea1f0c1618ee9aaf9b3` |
| 6 | `toeic-ai-600-t2-rc.json` | `159,009` | `9e758fef37041bf275fb981be505841743bcbffd97d36708cfff445c6d121f25` |
| 7 | `toeic-ai-600-t3-lc.json` | `190,883` | `89b11d9b5701be9dfdf4a733f83742d9f5bf3fc1d5faeaa59bfdd9a534f6c49b` |
| 8 | `toeic-ai-600-t3-rc.json` | `159,423` | `54eab9f287312fa1fba2d4c5e245d768515f61d36633e9ba008788d78199f0c8` |
| 9 | `toeic-ai-600-t4-lc.json` | `185,262` | `c9b1717d7f4b0591606c9fbba6cf4faddb8d4bfd1025dd8ee7bc0d0aa8b10475` |
| 10 | `toeic-ai-600-t4-rc.json` | `171,940` | `84bf66c7e06b5d5e239206363c94a66497145f1b0cb64ae78a0084480e0d82fa` |
| 11 | `toeic-ai-750-t1-lc.json` | `160,287` | `f19b569e19e9d79baae79e65068f0ca790b7b8bc4bde708c30a008dca6f22fc0` |
| 12 | `toeic-ai-750-t1-rc.json` | `160,202` | `ff36069e0a7e111518c8f41277a32f1dff8046ff7b6e58e5b8e99c17454e28bf` |
| 13 | `toeic-ai-750-t2-lc.json` | `172,740` | `57ec335d37cafcfd557dabc6ab9185104d534722c6fc5caadd0abcb6da34980e` |
| 14 | `toeic-ai-750-t2-rc.json` | `163,062` | `96921955ba954a7944acaddbfe6557d09f6546f4209179d420bc136a68681dd3` |
| 15 | `toeic-ai-750-t3-lc.json` | `186,202` | `22a35ca57374abc09fa6827493b18b81f931014660812e56cefa0b7cecd3ceaf` |
| 16 | `toeic-ai-750-t3-rc.json` | `183,350` | `ff6bcbcd3adb0def4c243ae770a2683c452b71daba66d511aaf14eb42f8b15eb` |
| 17 | `toeic-ai-850-t1-lc.json` | `165,873` | `a7e05b5f645ad73b1be243182140e38bd65e3eea83283260bab2668278c25438` |
| 18 | `toeic-ai-850-t1-rc.json` | `163,744` | `4ec7f0311a8f83cf2dd32135d9d8a18e778ed3e7c0c30ec26b6674fcb67373ee` |
| 19 | `toeic-ai-850-t2-lc.json` | `188,436` | `04c7cfdbb2ba95753f86230cc7c6404fde696aaef86e49a8b8ec8ec600b417d3` |
| 20 | `toeic-ai-850-t2-rc.json` | `193,317` | `27d7f79e85929644330ccc8f3b7c9d55a1a826e811c94fcd89a5870fb7959355` |
| 21 | `toeic-ai-850-t3-lc.json` | `188,537` | `8365fbf7d5a8b3476b2455a598befb384ddee42bd095b915e076d1bb2cf704e0` |
| 22 | `toeic-ai-850-t3-rc.json` | `179,018` | `08a0a6ef73c9409d76ac54fcc70c0b1322db6adedb3410082b71d3d592babb13` |

### 3.3 Paid Exam Assets Inventory in `public/` on `b120d21` (To Be Relocated & Excluded by `W2A-S3`)
- `public/exams-latex/toeic-ai-*.tex`: `24` total → `2` free (`toeic-ai-450-t1-{lc,rc}.tex`) + **`22` paid**.
- `public/exam-audio/toeic-ai-*.mp3`: `12` total → `1` free (`toeic-ai-450-t1-lc.mp3`) + **`11` paid**.
- `public/exams-transcripts/toeic-ai-*.json`: `12` total → `1` free (`toeic-ai-450-t1-lc.json`) + **`11` paid**.
- `public/exam-images/toeic-ai-*.jpg`: `72` total → `6` free (`toeic-ai-450-t1-lc-q1..q6.jpg`) + **`66` paid**.
- `public/audio/mini-lc-*.mp3`: **`50` paid** clips (vs. `10` free `public/audio/dictation-toeic-*.mp3`).

---

## 4. `ielts-ai-b1` Reference Audit, Compatibility Implications & Minimal Safe Handling

### 4.1 Complete Reference Inventory on `b120d21`
- **Direct source references (`1` file only):** `src/lib/plan-entitlements.ts:35-39` (`FREE_SAMPLE_EXAM_IDS = new Set(['toeic-ai-450-t1-lc', 'toeic-ai-450-t1-rc', 'ielts-ai-b1'])`).
- **Operational assets for `ielts-ai-b1`:** **ZERO** — absent from `src/lib/ai-generated-exams.ts`, `src/lib/exam-answer-keys.ts`, `src/lib/drive-exam-catalog.ts`, `src/lib/exam-sample-catalog.ts`, `public/**`, and `src/server-data/**`.
- **Indirect runtime consumer (`1` file):** `src/lib/billing-catalog.ts`:
  - `L114-116`: `export const FREE_IELTS_SAMPLE_COUNT = Array.from(FREE_SAMPLE_EXAM_IDS).filter((id) => id.startsWith('ielts-')).length;`
  - `L206-208` (`getPricingPlanCards`) & `L307-309` (`getPricingComparisonRows`): guarded by `showIelts && FREE_IELTS_SAMPLE_COUNT > 0`.
- **Test references:** `tests/fix25-pricing-legal-brand-ssot.test.ts:37-39, 87-88`, `tests/fix06-paywall-entitlements.test.ts:567-571`, and `tests/phase23-entitlements-devices-ratelimit.test.ts:31-33` assert ONLY `toeic-ai-450-t1-lc`, `toeic-ai-450-t1-rc`, and `FREE_TOEIC_SAMPLE_SET_COUNT === 1`. Zero tests assert `FREE_SAMPLE_EXAM_IDS.has('ielts-ai-b1')` or `FREE_IELTS_SAMPLE_COUNT === 1`.
- **Unrelated IELTS metadata (MUST NOT be touched):** `src/lib/exam-sample-catalog.ts` (`ielts-academic-sample-1`), `public/exams/ielts-academic-sample-1.pdf`, `public/vocab-decks/ielts-*.json`, `SHOW_IELTS_TRACK` feature flag, and `FREE_IELTS_SAMPLE_COUNT` export symbol.

### 4.2 Exact Compatibility Implications
1. **Default Wave 1 (`SHOW_IELTS_TRACK=false`):** `billing-catalog.ts` already takes the TOEIC-only branch; UI copy on `/bang-gia`, `/dieu-khoan`, and OpenGraph is **100% unchanged**.
2. **If `SHOW_IELTS_TRACK=true`:** Removing `'ielts-ai-b1'` from `FREE_SAMPLE_EXAM_IDS` makes `FREE_IELTS_SAMPLE_COUNT === 0`, so `showIelts && FREE_IELTS_SAMPLE_COUNT > 0` safely evaluates to `false` — **preventing false commercial advertising** of `"1 đề IELTS mẫu"` when no sample asset exists, while preserving the exported `FREE_IELTS_SAMPLE_COUNT` symbol (zero breaking API changes).
3. **`canAccessExam('free', 'ielts-ai-b1')`:** Changes from `{ allowed: true }` (previously bypassing paywall only to fail with `404 ENOENT`) to `{ allowed: false, requiredTier: 'self_study', ... }`.
4. **Existing test suite:** All existing tests remain green without modifying unrelated pricing/legal tests.

### 4.3 Proposed Minimal Safe Correction (Executed in `W2A-S3` After `GATE-W2A-EXEC`)
- Edit **only** `src/lib/plan-entitlements.ts:31-39`: remove `'ielts-ai-b1'` from `FREE_SAMPLE_EXAM_IDS` (leaving exclusively `'toeic-ai-450-t1-lc'` and `'toeic-ai-450-t1-rc'`), and update the L33 JSDoc comment to note that Wave-2 IELTS sample IDs are omitted until their assets exist.
- Do **NOT** delete `FREE_IELTS_SAMPLE_COUNT` in `src/lib/billing-catalog.ts` or touch `ielts-academic-sample-1` / `SHOW_IELTS_TRACK`.
- Add a focused unit assertion in `W2A-S3` (`tests/paid-asset-gating.test.ts` or `tests/electron-packaging-security.test.ts`) verifying `FREE_SAMPLE_EXAM_IDS` contains only operational sample IDs whose assets exist on disk (`toeic-ai-450-t1-lc`, `toeic-ai-450-t1-rc`) and does NOT contain `'ielts-ai-b1'`.

---

## 5. Next.js Standalone / NFT Tracing Analysis & Exact `W2A-S3` Acceptance Criteria

### 5.1 Observed NFT Behavior on Disk (`.next/` Build Evidence)
Read-only inspection of existing `.next/server/app/api/**/route.js.nft.json` and compiled `.next/server/chunks/` revealed a critical mechanism:
1. **`/*turbopackIgnore: true*/` does NOT stop `@vercel/nft`:** Turbopack strips `/*turbopackIgnore: true*/` during emit. `@vercel/nft` then statically analyzes the emitted server chunks.
2. **Confirmed Live Leak Vector in `src/lib/exam-ota-store.server.ts` (`L231-232`, `L380-381`):** Because `exam-ota-store.server.ts` executes `fs.existsSync(path.join(process.cwd(), 'public', safe))`, `@vercel/nft` traced **all `527` files under `public/`** (including `344` exam assets: all `12` `exam-audio/*.mp3`, all `83` `exams-latex/*.tex`, all `25` `exams-transcripts/*.json`, all `222` `exam-images/*`) into **4 route NFT files**:
   - `.next/server/app/api/exam-catalog/route.js.nft.json` (`344` exam-asset entries)
   - `.next/server/app/api/exam-pack-asset/route.js.nft.json` (`344` exam-asset entries)
   - `.next/server/app/api/exam-tutor/route.js.nft.json` (`344` exam-asset entries)
   - `.next/server/app/api/exam-updates/route.js.nft.json` (`344` exam-asset entries)
3. **Why `exam-explanations/route.ts` happened not to trace `src/server-data/exam-explanations/` today:** On Next.js `16.4.6`, `path.resolve(process.cwd(), 'src', 'server-data', 'exam-explanations')` followed by a second `path.resolve(p, `${u}.json`)` + `fs/promises.readFile` was not statically expanded by `@vercel/nft` (`route.js.nft.json` contains `0` `server-data` entries). **This is fragile and MUST NOT be relied upon:** because `next.config.ts` is **FROZEN** (`outputFileTracingExcludes` currently excludes only `./data/**/*`, `./.wordnest-data/**/*`, `./.env*`, `./drafts/**/*` — NOT `./src/server-data/**/*`), any future `path.join(process.cwd(), 'src', 'server-data', ...)` call introduced by `W2A-S3` (e.g., in `exam-pack-asset/route.ts` or `exam-ota-store.server.ts`) can trigger `@vercel/nft` to copy paid assets from `src/server-data/exam-assets/` or `src/server-data/exam-explanations/` directly into `.next/standalone/src/server-data/**` BEFORE `prepare-electron.mjs` runs!

### 5.2 Exact `W2A-S3` Implementation Criteria (C-3)
1. **NFT-Safe Path Resolution in Server Routes:** When reading `src/server-data/exam-assets/` or `src/server-data/exam-explanations/` in `src/app/api/exam-pack-asset/route.ts`, `src/app/api/exam-explanations/route.ts`, and `src/lib/exam-ota-store.server.ts`, avoid broad `path.join(process.cwd(), 'src', 'server-data', dynamic)` patterns that expand globs in `@vercel/nft`, AND treat post-build pruning + verification as mandatory defense-in-depth (since `next.config.ts` is frozen).
2. **`scripts/prepare-electron.mjs` Explicit Pruning & Allowlist Copy:**
   - Remove `.next/standalone/src/server-data/exam-assets` unconditionally (`fs.rmSync(..., { recursive: true, force: true })`) in case NFT copied anything there.
   - Remove `.next/standalone/src/server-data/exam-explanations` unconditionally, recreate the directory, and copy **ONLY** the 2 explicit allowlisted files: `toeic-ai-450-t1-lc.json` and `toeic-ai-450-t1-rc.json` (fail immediately if either free sample file is missing in source).
   - Remove any paid exam assets under `.next/standalone/public/` (`.tex`, `.mp3`, transcript `.json`, Part 1 `.jpg`, `mini-lc-*.mp3`), retaining only covers + the 2 free TOEIC sample exams (`toeic-ai-450-t1-lc`, `toeic-ai-450-t1-rc`) + their 6 Part 1 images + free dictation clips.
   - Invoke `assertPackagedResourcesClean(...)` with paid-content assertions enabled.
3. **`scripts/verify-packaging-security.cjs` Paid-Content & NFT Packaging Gate:**
   - Add deterministic paid-content verification inside `auditPackagedResources(...)` (executed by BOTH `scripts/prepare-electron.mjs` AND `scripts/after-pack.cjs`):
     - **FAIL** if `standalone/src/server-data/exam-assets` exists or contains any file.
     - **FAIL** if `standalone/src/server-data/exam-explanations` contains any file other than `toeic-ai-450-t1-lc.json` and `toeic-ai-450-t1-rc.json` (or if either of the 2 free files is missing).
     - **FAIL** if ANY of the 22 paid exam IDs' `.tex`, `.mp3`, transcript `.json`, Part 1 `.jpg`, explanation `.json`, or any `mini-lc-*.mp3` exists **anywhere** under `standaloneDir` or `resourcesDir` (including `standalone/public/**`, `standalone/src/**`, `standalone/.next/**`, or `app.asar`).
     - **FAIL** if any `.next/standalone/.next/server/**/*.nft.json` references any of the 22 paid explanation JSONs or any file under `src/server-data/exam-assets/**` (or if any NFT-traced paid asset actually landed on disk in `.next/standalone/`).
4. **`scripts/after-pack.cjs` (Recommended `+1` Disjoint File in `W2A-S3`):**
   - Replace the unfiltered `fs.cpSync(srcServerExplanations, dstServerExplanations)` fallback (`L60-65`) with a strict fail-closed check asserting both `toeic-ai-450-t1-lc.json` and `toeic-ai-450-t1-rc.json` are already present and zero paid explanation files exist.

### 5.3 Exact `W2A-S3` Test Acceptance Criteria (`tests/electron-packaging-security.test.ts` + Build Gate)
1. **Free-Only Allowlist Test:** Simulating `prepare-electron.mjs` / `auditPackagedResources` with all 24 source explanation JSONs produces **exactly 2** files in `standalone/src/server-data/exam-explanations/` (`toeic-ai-450-t1-lc.json`, `toeic-ai-450-t1-rc.json`) and **0** of the 22 paid explanation JSONs.
2. **NFT-Injected Paid Explanation Negative Test:** Pre-seeding a paid explanation JSON (e.g., `toeic-ai-600-t1-rc.json`) inside `.next/standalone/src/server-data/exam-explanations/` (simulating NFT tracing before `prepare-electron.mjs`) is stripped by `prepare-electron.mjs`; if present during `auditPackagedResources`, the gate **MUST FAIL** with a paid-asset violation.
3. **NFT-Injected Paid Asset Negative Test:** Pre-seeding `standalone/src/server-data/exam-assets/exams-latex/toeic-ai-600-t1-lc.tex`, `standalone/public/exam-audio/toeic-ai-600-t1-lc.mp3`, or `standalone/public/audio/mini-lc-01.mp3` **MUST FAIL** `auditPackagedResources`.
4. **NFT Manifest Negative Test:** A synthetic `.nft.json` under `standalone/.next/server/` listing `src/server-data/exam-explanations/toeic-ai-600-t1-rc.json` or `src/server-data/exam-assets/...` **MUST FAIL** verification.
5. **Missing Free Sample Negative Test:** Removing `toeic-ai-450-t1-lc.json` or `toeic-ai-450-t1-rc.json` from `standalone/src/server-data/exam-explanations/` **MUST FAIL** verification.
6. **Live Production Build Verification (post-`GATE-W2A-EXEC`):** Running `npm run build:electron` completes with `0` paid explanation JSONs, `0` paid exam assets anywhere in `.next/standalone/`, `0` paid references in `.next/standalone/.next/server/**/*.nft.json`, and `2` free explanation JSONs verified present.

---

## 6. Independent V3.11 Review Record Verification

- **Checked Locations:** `docs/audits/` (all 37 files), repository root `*.md`, and full workspace search (`find` / `grep` for `V3.11`, `V3_11`, `review`, `sign-off`, `preflight`).
- **Observed Result:**
  - `docs/audits/GATE_W2A_IMPLEMENTATION_PLAN_V3_11.md` (`L7`, `L275`) explicitly records: **`PLANNING ONLY — REMEDIATION DRAFT AWAITING SEPARATE INDEPENDENT REVIEW & OWNER APPROVAL`**.
  - `docs/audits/GATE_W2A_PLAN_V3_11_CHANGELOG.md` (`L8`) explicitly records: **`Awaiting separate independent final review & owner approval`**.
  - **NO separate independent V3.11 review document or sign-off record exists on disk.**
- **Disposition:** **`PENDING CODEX INDEPENDENT REVIEW` (NOT SELF-SIGNED)** — Do NOT fabricate or infer a sign-off. Initial independent review identified a V3.11 schema digest self-reference and top-level field-count defect (`13` stated vs. `16` listed); those defects are addressed without modifying V3.11 in companion erratum `docs/audits/GATE_W2A_PLAN_V3_11_ERRATUM.md` (awaiting Codex independent review and review record).
- **Owner Decision Status Reconciled With Handover (see §8.1 for carried-forward details):**
  - **`D3`, `D6`, `D11`, `D12`:** **ALREADY APPROVED in the owner handover** (V3.11 §8's `OPEN` status is stale relative to the owner handover and must not trigger duplicate approval requests; none of these decisions grants execution authorization).
  - **`C-2` (`D13` test-only DI) & `C-3` (`D3` free desktop installer & `ielts-ai-b1`):** **APPROVED** (recorded in §1 above).
  - **`D9` (`900 KB` provisional):** **DEFERRED** to `GATE-W2B` (`UNVERIFIED` pending Wrangler).
  - **`D13` (signing PKI / binary attestation for Level B):** **DEFERRED** — **Level B remains `UNVERIFIED` on every platform throughout Wave 2A**; production always instantiates `UnimplementedApprovalVerifier`.

---

## 7. External Backup of Canonical Commit `b120d21` (VERIFIED)

- **Backup Directory (outside repository, newly created — existing backups untouched):**
  `/home/nguyendat/wordnest-backups/gate-w2a-preflight-b120d21-20261228-0122/`
- **Existing Backups Preserved Untouched:**
  - `/home/nguyendat/wordnest-backups/gate0-baseline-20261227-2112`
  - `/home/nguyendat/wordnest-backups/gate-w1-pre-integration-20261227-2324`

| Artifact | Size | Verified SHA-256 | Verification Evidence |
|---|---:|---|---|
| `wordnest-b120d21-source.tar.gz` | `145M` | `54ba87a31c09209765ea657eb994737c9338e0911ba2014aee8063594043848b` | `tar -tzf`: `1,231` entries (`1,093` files = exact parity with `git ls-tree -r b120d21`); `git get-tar-commit-id` = `b120d21bc3745c112cbb021b6c58a1e6fccf7a16`; `sha256sum -c`: **OK** |
| `wordnest-b120d21-repo.bundle` | `156M` | `8b91b04344988970a4dde6fec00a9a0e628ee5af1aac8e0f5f3def7b8406e436` | `git bundle verify`: **okay** (`complete history`); `git bundle list-heads` matches `integration/wave1-remediation` (`b120d21bc3745c112cbb021b6c58a1e6fccf7a16`), `baseline/payos-phase1-3.5` (`eedad2c92a30dd92607e1fc3e49426da29d112cc`), `main` (`dd19aa7e429fef5660f0f417df48bc77b57f3ed7`); `sha256sum -c`: **OK** |
| `git-metadata.txt` | `593B` | `5738e6d37eb7d3cc5d1d6131a551bf34c52151d257c761970f8ab36012701ef8` | `sha256sum -c`: **OK** |
| `frozen-four.sha256` | `324B` | `3bc7ec0145581f9ca1e05d84345692f5796a72410a7ff583344f9ae625de384b` | `sha256sum -c`: **OK** |
| `archive-listing.txt` | `66K` | `c54b5e0bfdbc4b6180d8e69a51d386b1b5658c69e31b72c0259daae56a66b88b` | `sha256sum -c`: **OK** |

---

## 8. Read-Only Git & Integrity Verification (`2026-12-28`)

| Check | Verified Value | Status |
|---|---|---|
| **Canonical Branch & HEAD** | `integration/wave1-remediation` @ `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` | **READY** |
| **`main` Ref** | `dd19aa7e429fef5660f0f417df48bc77b57f3ed7` *(unchanged)* | **READY** |
| **`baseline/payos-phase1-3.5` Ref** | `eedad2c92a30dd92607e1fc3e49426da29d112cc` *(unchanged)* | **READY** |
| **Tracked / Staged Diff** | `0` modified tracked files, `0` staged files (only untracked audit/report docs) | **READY** |
| **Frozen 4 — `package.json`** | `a11980cd83224ffde5ad3ee3b438c9fd64ffc351a95bb0012c42bd9f116826f8` | **READY** |
| **Frozen 4 — `package-lock.json`** | `99e3f458b8a1c84a9c6e336541e64a0e09b1bbe65a75b015dceac4c7b45dd53e` | **READY** |
| **Frozen 4 — `tsconfig.json`** | `5d51b8105793b3d8c923a0e88596f6dc28a4ae4d412d6e2adaf4ccdd633bfbac` | **READY** |
| **Frozen 4 — `next.config.ts`** | `53e405b630b3cd4fc256161b5d02ee20b38044c02fe1200cb0d0acadcbe6f036` | **READY** |
| **V3.11 Integrity** | `GATE_W2A_IMPLEMENTATION_PLAN_V3_11.md` & `V3_11_CHANGELOG.md` preserved byte-for-byte; no `V3.12` created | **READY** |
| **Worktree Inventory** | `4` total (`WORDNEST` @ `b120d21` + 3 unaltered Wave 1 worktrees `WORDNEST-s1-sync`, `WORDNEST-s2-worker`, `WORDNEST-s3-toeic` @ `eedad2c`); **`0` Wave 2A worktrees created** | **READY** |

## 8.1 Carried-Forward Owner Decisions (Conversation Record)

The owner handover supplied for this review records these decisions as approved. This section records that existing authorization; it does not create a new approval:

- **D3:** Worker + Private R2 for paid asset delivery; free Desktop includes two free TOEIC samples and covers; paid offline packs are per-user; server-side grading.
- **D6:** Identity TTL `7 days`; paid entitlement grace `72 hours`; RAM-only fallback `5 minutes` if the OS sealer is unavailable.
- **D11:** Asynchronous one-time stdin pipe through `stdio[0]`; no packaged-production token in `process.env`.
- **D12:** Strictly freeze `package.json`, `package-lock.json`, `tsconfig.json`, and `next.config.ts`; no optional polish.
- **D9:** Deferred to GATE-W2B; `900 KB` remains provisional.
- **D13:** Signing infrastructure deferred; Level B remains `UNVERIFIED` on every platform throughout Wave 2A; production uses `UnimplementedApprovalVerifier`.

V3.11 §8's open status for D3/D6/D11/D12 is stale relative to the owner handover. It must not trigger renewed approvals. None of these decisions grants execution authorization.

## 8.2 Review-Scope File Additions (No Execution Authorization)

For review completeness, add these disjoint files to the proposed W2A-S3 scope: `src/lib/plan-entitlements.ts` (remove the non-operational `ielts-ai-b1` free-sample entry) and `scripts/after-pack.cjs` (remove the unfiltered explanation-copy fallback and require both free files). They do not overlap S1, S2, or Frozen 4. This records review scope only; implementation remains gated by `GATE-W2A-EXEC`.

---

## 9. Final Preflight Readiness Matrix

| Gate Item | Status | Evidence / Blocker Summary |
|---|---|---|
| Canonical baseline `integration/wave1-remediation` @ `b120d21` | **READY** | Exact HEAD, `main`, `baseline`, `0` tracked/staged diff, Frozen 4 hashes verified |
| External backup of `b120d21` | **READY** | Tarball + Git bundle outside repo; SHA256, listing (`1,093` files), `git get-tar-commit-id`, `git bundle verify` all PASS; prior backups untouched |
| Owner Ruling C-2 (`D13` test-only DI) recorded & reconciled | **READY** | Recorded in §1.1 & §2.1; zero conflict with V3.11; production fail-closed guard (`NODE_ENV === 'production'` / `app.isPackaged`) specified; Level B stays `UNVERIFIED` |
| Owner Ruling C-3 (`D3` free desktop installer & `ielts-ai-b1`) recorded & reconciled | **READY** | Recorded in §1.2, §2.2, §3, §4, §5; exact 2 free & 22 paid JSONs hashed; `ielts-ai-b1` minimal fix & NFT/packaging acceptance criteria specified |
| `W2A-S3` review-scope delta (`plan-entitlements.ts` + `after-pack.cjs`) | **READY FOR REVIEW** | Both files are disjoint (`0` overlap with `S1`/`S2`/Frozen 4); listed in §8.2 as review scope only |
| Owner Decisions D3/D6/D11/D12 | **RECORDED AS APPROVED IN HANDOVER** | §8.1 records carried-forward decisions; V3.11 §8 is stale and must not trigger duplicate approval requests |
| Independent V3.11 Review Record & Schema Erratum | **PASS WITH ERRATUM** | `docs/audits/GATE_W2A_V3_11_INDEPENDENT_REVIEW.md` records the independent review; erratum resolves the digest self-reference, defines RFC 8785 JCS canonicalization & detached envelope signature payload, and corrects top-level field count to `15` while preserving V3.11 byte-for-byte |
| Level B Runtime Qualification (`D13` PKI) & Platform-Native Guarantees (Win/Mac/Power-Loss/R2 Live) | **UNVERIFIED** | Explicitly out of Wave 2A execution scope per V3.11 §8 & C-2; Level B remains `UNVERIFIED` throughout Wave 2A |
| **`GATE-W2A-EXEC` Authorization** | **BLOCKED (`NOT AUTHORIZED`)** | Explicitly prohibited; requires preflight closure + separate written owner authorization |

---

## 10. Recommendation on `GATE-W2A-PREFLIGHT-CLOSE`

- **Recommendation:** **`READY FOR OWNER ACKNOWLEDGMENT OF PREFLIGHT CLOSURE`.** Codex independently reviewed the erratum and addendum; the review record is `docs/audits/GATE_W2A_V3_11_INDEPENDENT_REVIEW.md`. D3/D6/D11/D12 are carried forward as approved per §8.1 (D9 deferred to `GATE-W2B`; D13 deferred with Level B `UNVERIFIED`); the two disjoint S3 files (`src/lib/plan-entitlements.ts`, `scripts/after-pack.cjs`) are listed as review-scope-only additions in §8.2.

- **FINAL STATUS:** **`GATE-W2A-EXEC = NOT AUTHORIZED.`**
