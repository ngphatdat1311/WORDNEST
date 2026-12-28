# WORDNEST — GATE-W2A IMPLEMENTATION PLAN V3
## Electron `safeStorage` Bridge, Offline Auth Revocation, Desktop Account Isolation, Paid Asset Protection & OTA Authorization

| Field | Value |
|---|---|
| **Document Version** | **V3.0** *(Remediates Independent Security Review Findings F7–F13, building on V2 F1–F6)* |
| **Document Status** | **PLANNING ONLY — AWAITING INDEPENDENT REVIEW & PROJECT OWNER APPROVAL** |
| **Execution Authorization** | **`GATE-W2A-EXEC` IS NOT AUTHORIZED** *(No source edits, no worktrees, no Git mutations, no prod/Cloudflare/R2/PayOS/secret access)* |
| **Canonical Baseline Branch** | `integration/wave1-remediation` |
| **Canonical Baseline HEAD** | `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` |
| **Audit Lineage (Preserved Unchanged)** | `docs/audits/GATE_W2A_IMPLEMENTATION_PLAN.md` (`V1`), `docs/audits/GATE_W2A_IMPLEMENTATION_PLAN_V2.md` (`V2`) |
| **Change Log** | `docs/audits/GATE_W2A_PLAN_V3_CHANGELOG.md` |
| **Role** | Principal Security Architect & Plan Remediation Engineer |
| **Date** | 2026-12-27 |

---

## 1. Executive Summary & Scope Boundaries

### 1.1 Mission
Wave 1 (`integration/wave1-remediation`, `b120d21bc3745c112cbb021b6c58a1e6fccf7a16`) closed Web/Next.js account-switch purging, optimistic CAS sync, Worker quota SSOT, atomic coupon redemption, and TOEIC Part 6/timer hardening. **Wave 2A (`GATE-W2A`)** is planned to remediate six remaining local Electron, offline authentication, paid asset, and OTA boundaries:

1. **Electron `safeStorage` Loopback Bridge & Non-Blocking Async Pipe Bootstrap (`MR-14`, `C1`, `C4`, `F6`, `F7`):** Connects the `ELECTRON_RUN_AS_NODE=1` Next.js child process to Electron main's `safeStorage` via a hardened `127.0.0.1` loopback server and an **asynchronous, genuinely timeout-bounded** child bootstrapper (`electron/standalone-bootstrap.cjs`) that reads the one-time pipe before `require(server.js)`, immediately closes the FD, prohibits `process.env` secret transport in packaged production, and marks Windows/macOS pipe compatibility `UNVERIFIED` pending native runner evidence.
2. **Offline Authentication Continuity, Honest Rollback Threat Model & Single-Deadline Logout Revocation (`MR-14`, `PR-MED-4`, `D6`, `F1`, `F4`, `F9`, `F13`):** Replaces fire-and-forget `invalidateCloudMeCache()` in `POST /api/auth/logout` with `await revokeOfflineAuthSession()`, enforces a single propagated wall-clock logout deadline (`LOGOUT_DEADLINE_MS = 5,000 ms`) with parallel local purge (`<= 3,500 ms` mathematical worst-case local completion), honestly documents full-disk rollback residual risk (`F1`), and keeps `D6` TTLs strictly parameterized & unapproved until explicit owner sign-off (`F13`).
3. **Desktop Logout vs. Account Switch vs. Explicit Delete & Write-Ahead Journaled Legacy Quarantine (`MR-04` Desktop, `PR-MED-5`, `F2`, `F3`, `F8`):** Preserves learner vocabulary/progress/PDFs by default inside per-user partitions (`userData/users/<uidHash>/`), replaces legacy auto-claim with a **per-file write-ahead journaled, crash-recoverable, non-overwriting quarantine state machine** (`electron/legacy-quarantine.js`), and hardens Service Worker `v3` & Chromium HTTP caches.
4. **Paid Exam & Media Protection + Precision 4-Layer Bundle Scanner (`R1:F-01`/`MR-01`, `R1:F-02`/`MR-02`, `MR-03`, `D3`, `F5`, `F10`, `F11`, `F12`):** Removes all 22 paid exams from `public/` & public GitHub Releases, removes `2,200+` paid answer keys & `367` Custom Bank items from client JS using zero-dependency server guards + an AST client-root import-graph & `1–200` minified/transformed chunk scanner with false-positive, false-negative, and adversarial fixtures (`F10`, `F11`), and explicitly specifies offline paid exam attempt persistence & server-required grading (`F12`).
5. **OTA Authorization & Secure Pack Delivery (`MR-03`, `MR-28`, `D3`):** Resolves the broken learner UI call to admin-only `POST /api/exam-updates`, separates Desktop entitlement-gated sync from Web admin-only sync, and strips all answer keys from OTA manifests and `/api/exam-catalog`.
6. **Threat Model, Cross-Platform Validation & Hard Gate V4:** Documents honest attack trees, residual risks, and concrete test verification criteria.

### 1.2 Strict Scope Boundaries

| In Scope for Wave 2A (`GATE-W2A`) | Explicitly OUT of Scope (`GATE-W2B` / `GATE-P5`) |
|---|---|
| `electron/**` sealer bridge, async pipe bootstrapper, per-user partitioning, journaled legacy quarantine, IPC & cache purge | Production Cloudflare Worker deploy, D1 migrations (`0003`/`0004`), or secret rotation |
| Next.js `OfflineSnapshotSealer` bridge client, `POST /api/auth/logout` (`PR-MED-4`), single-deadline logout (`F9`) | PayOS Dashboard configuration, live VietQR transactions, or live `workers.dev` return URL validation (`D5`) |
| Moving paid assets out of `public/`, server grading (`POST /api/exams/[id]/grade`), offline `PendingGradingAttempt` flow (`F12`), 4-layer scanner (`F5`, `F10`, `F11`) | Creating/populating live Cloudflare R2 buckets or uploading paid packs to live R2 (`GATE-W2B`) |
| Worker Private R2 asset/OTA route **code & local mock-R2 unit/contract tests** (`D3`) | Rebuilding 8/12 oversized LC MP3s (`MR-18`), 24-exam statistical key reshuffle (`MR-16`/`D8`), or 49 out-of-scope `evidenceQuote` entries (`PR-MED-7`) |
| Paid offline pack purge, downgrade, and post-expiry attempt tests | Publishing signed Desktop installers or mutating live GitHub Releases |
| Hard Gate V4 re-verification (`scripts/verify-packaging-security.cjs` + `tests/electron-packaging-security.test.ts`) | Modifying `main`, `baseline/payos-phase1-3.5`, or frozen manifests (`package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`) |

---

## 2. Baseline Verification Evidence

| Verification Check | Observed Evidence | Status |
|---|---|---|
| **Active Repository** | `/home/nguyendat/.gemini/antigravity/scratch/WORDNEST` | VERIFIED |
| **Canonical Branch & HEAD** | `integration/wave1-remediation` @ `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` | VERIFIED |
| **Protected Branches** | `main` @ `dd19aa7e429fef5660f0f417df48bc77b57f3ed7`; `baseline/payos-phase1-3.5` @ `eedad2c92a30dd92607e1fc3e49426da29d112cc` | VERIFIED |
| **Tracked Working Tree Diff** | `0` modified tracked files; `0` staged files; `0` new worktrees created | VERIFIED |
| **Prior Plan Lineage** | `V1` SHA256 `e2b1b383...` (`555` lines); `V2` SHA256 `ffa62e15...` (`500` lines) — both preserved unchanged | VERIFIED |
| **Local Runtime / Package Facts** | Node `v22.23.3`; `server-only` npm package is **NOT** in `package.json` | VERIFIED |
| **Wave 1 Sign-Off** | `docs/audits/GATE_W1_FINAL_SIGN_OFF.md` (`PASS`, `608` pass / `0` fail / `1` Wrangler-blocked skip) | VERIFIED |
| **Verified Existing Test Files** | `tests/offline-auth-threat-model.test.ts`, `tests/security-account-isolation.test.ts`, `tests/listening-mock-timer.test.ts`, `tests/fix27-sw-http-cache-media.test.ts`, `tests/electron-packaging-security.test.ts`, `tests/custom-bank-part6-structure.test.ts` | VERIFIED |
| **Worker R2 Binding Status** | `cloudflare/d1-worker/wrangler.toml` (L1–20) has `[[d1_databases]]` (`DB`) ONLY — no `[[r2_buckets]]` binding | VERIFIED |
| **Baseline Unbounded Logout** | `src/components/shell/useCloudAuthSync.ts:1098-1106` awaits CAS sync and `fetch('/api/auth/logout')` with NO timeout | VERIFIED |

---

## 3. Findings Mapped to Original IDs & V3 Review Findings (`F7`–`F13`)

| Finding ID | Source | Severity | Evidence / Issue | Wave 2A Owner |
|---|---|---|---|---|
| **`MR-01` / `R1:F-01`** | Security Audit | **Critical** | `src/proxy.ts:32-41` serves 22 paid exams from `public/` (`~207 MB`) unauthenticated; `media-url.ts` uses unsigned public R2. | **W2A-S3** |
| **`MR-02` / `R1:F-02`** | Security Audit | **Critical** | `ExamView.tsx:34`, `CommandPalette.tsx:22`, `CustomExamBuilderPanel.tsx:36` compile `2,200+` paid keys & `367` Custom Bank items into client JS. | **W2A-S3** |
| **`MR-03` / `R1:F-03`** | Security Audit | **High** | `/api/exam-catalog` is unauthenticated (`public, max-age=60`) with `correctAnswer`; `publish-exam-pack.mjs` uploads paid packs/keys to public GitHub Releases; `/api/exam-pack-asset` sends `private, max-age=300`. | **W2A-S3** |
| **`MR-04` (Desktop)** | Security Audit | **Critical** | `electron/{durable-storage,secret-store,ipc-storage,ipc-exams}.js` use unpartitioned global `userData` directories & un-cancelled `vaultDebounceTimer`. | **W2A-S2** |
| **`MR-05` / `PR-MED-5`** | Audit / W1 Rev | **Medium** | `public/sw.js:129` caches `/exams/`, omits `/exam-audio/` & `/audio/mini-lc-` bypass; `useCloudAuthSync.ts:172` does not await SW ack; Electron HTTP cache not cleared. | **W2A-S2** |
| **`MR-14` (Bridge)** | Audit / `REV-HIGH-1` | **High** | `embedded-server.js:277-292` runs under `ELECTRON_RUN_AS_NODE=1` (no direct `safeStorage`); bridge token not rotated on respawn. | **W2A-S1** |
| **`PR-MED-4`** | W1 Post-Rev | **Medium (Blocker)** | `src/app/api/auth/logout/route.ts:14` calls fire-and-forget `invalidateCloudMeCache()` instead of awaiting `revokeOfflineAuthSession()`. | **W2A-S1** |
| **`MR-28`** | Security Audit | **High** | `POST /api/exam-updates` requires admin (`403` for learners) while `GET` returns `canOtaSync: true` for everyone (`ExamView.tsx:380`). | **W2A-S3** |
| **`F1`–`F6`** | W2A V1 Rev | **Crit/High** | Remediated in V2 and preserved/strengthened in V3 (`F1` rollback honesty, `F2` legacy quarantine, `F3` logout vs. delete, `F4` bounded logout, `F5` multi-layer scanner, `F6` pipe FD semantics). | **S1 / S2 / S3** |
| **`F7`** | W2A V2 Rev | **High** | V2 claimed a `2,000 ms` timeout on a *synchronous* pipe read (`standalone-bootstrap.cjs`), which cannot fire while blocking Node's event loop. | **W2A-S1** |
| **`F8`** | W2A V2 Rev | **High** | V2 quarantine lacked per-file write-ahead journaling before destructive moves and lacked explicit destination-exists conflict semantics (risk of silent overwrite on claim). | **W2A-S2** |
| **`F9`** | W2A V2 Rev | **High** | V2's additive sequential timeouts summed to `8.5 s` (`2.5 + 3.0 + 1.5 + 1.5`) and server budget (`3.5 s`) exceeded client timeout (`3.0 s`), contradicting V2's `<= 5.5 s` claim. | **W2A-S1 + W2A-S2** |
| **`F10`** | W2A V2 Rev | **Medium** | V2 Layer 1 scanner ambiguously included `src/app/**` as client entries, risking false positives on legitimate Next.js Server Components & API route handlers. | **W2A-S3** |
| **`F11`** | W2A V2 Rev | **High** | V2 Layer 2 numeric answer-map regex matched only `101–200` (RC), missing `1–100` (LC), minified unquoted keys, and transformed representations. | **W2A-S3** |
| **`F12`** | W2A V2 Rev | **High** | V2 did not specify offline paid exam attempt persistence, server-required grading availability, reconnect sync/dedup, or post-expiry behavior. | **W2A-S3** *(+ key in S2 purge)* |
| **`F13`** | W2A V2 Rev | **Medium** | V2 intermittently treated proposed `D6` TTLs (`7d`/`72h`) as finalized production constants instead of unapproved configurable placeholders. | **Governance (All)** |

---

## 4. Target Architecture, Reconciled Lifecycles & Trust Boundaries

### 4.1 Security & Process Architecture Diagram

```mermaid
flowchart TD
    subgraph OS["User Machine (Same-UID Boundary — C4)"]
        Keychain["OS Keyring: Win DPAPI / macOS Keychain / Linux Secret Service<br/>(Linux basic_text -> FAIL-CLOSED)"]
        subgraph Main["Electron Main Process (Trusted Desktop Controller)"]
            Sealer["OfflineSnapshotSealer Loopback Server (C1)<br/>127.0.0.1:ephemeral | POST+JSON | <=16KB<br/>256-bit RAM transport token | Reject Origin/Sec-Fetch | Zero CORS"]
            Quarantine["Journaled Legacy Quarantine (F2, F8)<br/>userData/legacy-quarantine/journal.json + v1/<br/>(Copy-Verify-Commit-Unlink; Never auto-claim or overwrite)"]
            UserData["Per-User Partitions (F3)<br/>userData/users/<uidHash>/<br/>storage/ | backups/ | exams/ | secrets.enc | exam-packs/"]
            IPC["Hardened IPC Allowlist (preload.js)<br/>contextIsolation:true | sandbox:true | nodeIntegration:false"]
            SessCache["Chromium defaultSession HTTP/SW Cache"]
        end
        subgraph Renderer["BrowserWindow Renderer (Untrusted wrt Secrets / XSS)"]
            UI["Next.js Client UI (Zero paid keys, Zero Custom Bank)<br/>Single-Deadline Logout Controller (F9: <=5s total / <=3.5s local)<br/>Offline PendingGradingAttempt Queue (F12)"]
            SW["Service Worker v3 (Shell-only, Zero paid/private assets)"]
        end
        subgraph Child["Next.js Standalone Process (ELECTRON_RUN_AS_NODE=1)"]
            Boot["electron/standalone-bootstrap.cjs (F6, F7)<br/>ASYNC non-blocking pipe read (<=2s timer, <=4KB cap)<br/>-> one-time RAM closure -> destroy/close FD -> require(server.js)<br/>ZERO process.env secret transport in prod"]
            NextAPI["Next.js API Routes<br/>/api/auth/me, /api/auth/logout (<=1,520ms local-first)<br/>/api/exams/[id]/grade (idempotent by attemptId)<br/>/api/custom-exam/assemble, /api/exam-pack-asset, /api/exam-updates"]
            BridgeClient["HttpElectronOfflineSnapshotSealer<br/>(Fail-closed if bridge down, timeout, or Linux basic_text)"]
        end
    end

    subgraph Cloud["Cloudflare Edge (Authoritative Online Trust Boundary)"]
        Worker["wordnest-d1-api Worker<br/>JWT + Device + Tier Entitlement SSOT"]
        D1[("Cloudflare D1")]
        R2[("Private R2 Bucket: WORDNEST_EXAM_ASSETS<br/>(No public r2.dev, No public custom domain)")]
    end

    Keychain <-->|safeStorage encrypt/decrypt| Sealer
    Main -->|One-time inherited pipe (D11-A/B), EPIPE-safe| Boot
    Boot -->|after await settles| NextAPI
    BridgeClient <-->|127.0.0.1 POST + Bearer timingSafeEqual| Sealer
    UI <-->|Same-origin HTTP + HttpOnly Cookie| NextAPI
    UI <-->|Allowlisted IPC only| IPC
    IPC <--> UserData
    IPC <--> Quarantine
    IPC -->|Clear on logout/switch| SessCache
    NextAPI <-->|HTTPS Bearer JWT| Worker
    Worker <--> D1
    Worker <-->|Entitlement-checked Range 206 stream| R2
```

### 4.2 Reconciled Dual-Lifecycle Model (Zero Contradictions)

| Lifecycle | Artifact | Created / Rotated When | Revoked / Cleared When | Purpose |
|---|---|---|---|---|
| **1. Bridge Transport Token (`C1`)** | `256-bit` RAM-only bearer token (`sealerBridgeToken`) | Generated at Electron main startup; **rotated BEFORE every Next.js child start or crash respawn** (`embedded-server.js`) so any orphaned old child immediately gets `401`. | **Revoked & server closed on app quit** (`before-quit`, `will-quit`, `window-all-closed`) or embedded-server `stop()`. **NOT** invalidated mid-session on user logout. | Authenticates the local `main ↔ child` IPC channel only; never tied to a user; never exposed to renderer. |
| **2. User Offline Auth Snapshot (`MR-14`, `PR-MED-4`)** | OS-sealed `offline-auth-snapshot.enc` + OS-sealed `offline-auth-meta.enc` + RAM `cloudMeCache` | Sealed on successful online Worker `/public/auth/me` verification when `sealer.isAvailable() === true`. | **Revoked unconditionally on EVERY user logout, account switch (`A → B`), password change (if `D12` opted in), or Worker `401`/`403`** via `await revokeOfflineAuthSession()`. | Bounded offline continuity state for ONE authenticated user session, governed by unapproved owner parameters `<D6_IDENTITY_TTL_MS>` & `<D6_PAID_GRACE_TTL_MS>` (`F13`). |

### 4.3 Explicit Trust Boundaries & Honest Limitations

| Boundary | Planned Wave 2A Assurance | Honest Residual Limitation (Explicitly NOT Claimed) |
|---|---|---|
| **1. Public HTTP / CDN (`MR-01`)** | Zero unauthenticated or `free`-tier HTTP access to the 22 paid exams or 50 `mini-lc` clips; no unsigned public `r2.dev` or public GitHub Releases for paid packs. | Does not prevent a legitimate paying user from screen/audio recording their own authenticated session. |
| **2. Client JS Bundles (`MR-02`, `F5`, `F10`, `F11`)** | Zero paid answer keys (`1–200`) and zero Custom Bank items in client JS chunks, audited via 4-layer client-root AST import graph + minified/transformed chunk scanner + RSC/API runtime checks + adversarial fixtures. | High-assurance regression & accidental-leak gate, NOT a formal soundness proof against deliberate custom obfuscation by a malicious developer with repo write access. |
| **3. Local Desktop Offline Packs (`D3`, `F12`)** | Base free Desktop installer bundles ONLY 2 free sample exams + covers. Paid packs download on-demand into per-user `users/<uidHash>/exam-packs/` and purge on logout/downgrade. Paid exam grading requires online server verification (`F12`). | On a user-owned machine, local disk/RAM extraction by the authorized paying machine owner cannot be cryptographically prevented without OS kernel DRM. |
| **4. Offline Snapshot Rollback (`F1`)** | Detects/blocks single-file tamper, cross-machine/user copy, and single-file post-logout replay (via sealed `offline-auth-meta.enc` + Chromium `Cookies` `tokenHash` binding). | **Coordinated full-disk / VM rollback** (restoring `snapshot.enc` + `meta.enc` + Chromium `Cookies` DB + OS clock offline) is **NOT cryptographically preventable** without hardware TPM NV monotonic counters or an online oracle. |
| **5. Same-UID Process Boundary (`C4`, `F6`, `F7`)** | Non-blocking async one-time pipe delivers bridge token into child RAM and closes FD immediately; `process.env` secret transport is strictly prohibited in packaged production. | A same-UID attacker with `ptrace`/debugger rights can read live process RAM. Windows & macOS packaged pipe runtime compatibility remains **`UNVERIFIED`** until native runner testing. |

---

## 5. Detailed Workstreams & Task Breakdown

---

### Workstream `W2A-S1` — Electron `safeStorage` Bridge, Async Pipe Bootstrap, Offline Auth & Logout Server Revocation (`MR-14`, `PR-MED-4`, `C1`, `C4`, `D6`, `F1`, `F6`, `F7`, `F9`, `F13`)

#### 5.1.1 Loopback Sealer Bridge (`electron/offline-sealer-bridge.js`) — Strict `C1`
- Binds strictly to `127.0.0.1:0` (ephemeral loopback port).
- `256-bit` CSPRNG hex token held strictly in RAM; `rotateToken()` called BEFORE every child start/respawn; `close()` revokes token & closes socket on app quit/stop.
- Fail-closed HTTP validation on every request: (1) `remoteAddress` in `{'127.0.0.1', '::ffff:127.0.0.1'}`; (2) `POST` only (`405`, zero `Access-Control-*`); (3) **reject ANY request with `Origin`, `Sec-Fetch-Site`, or `Sec-Fetch-Mode`** (`403` — neutralizes XSS despite `next.config.ts:20` `connect-src 127.0.0.1:*`); (4) strict `Host` allowlist (`127.0.0.1:<port>` / `localhost:<port>`); (5) `Content-Type: application/json*` (`415`); (6) `Authorization: Bearer <token>` verified via `crypto.timingSafeEqual` (`401`); (7) body `<= 16,384` bytes (`413`, immediate stream destroy); (8) **zero logging** of token, request body, sealed blob, or plaintext.
- Endpoints: `POST /v1/offline-sealer/{status,seal,unseal,rotate-or-clear}`. Uses `isStrongSafeStorageAvailable(safeStorage)` (`electron/secret-store.js:9-28`; rejects Linux `basic_text`/`unknown` with `503 SEALER_UNAVAILABLE`). Corrupt unseal returns `422 UNSEAL_FAILED`. `rotate-or-clear` unlinks `offline-auth-snapshot.enc` without invalidating the process-channel transport token (Section 4.2).

#### 5.1.2 Non-Blocking Async Pipe Bootstrapper (`electron/standalone-bootstrap.cjs` — `F6`, `F7`)
- **Why Synchronous Reads Are Prohibited (`F7`):** Blocking `fs.readSync`/`fs.readFileSync` freezes Node's single-threaded event loop so JavaScript timers **cannot** fire if the parent hangs. Therefore `standalone-bootstrap.cjs` MUST use **asynchronous event-driven I/O** (`async function bootstrap()`) and invoke `require(serverEntry)` **ONLY AFTER** the bounded async read settles and the FD is closed!
- **Exact Async Bootstrap State Machine (`readBootstrapSecretBounded({ mode, maxBytes: 4096, timeoutMs: 2000 })`):**
  - **Transport Options (`D11` — Owner Decision Required):**
    - **`D11-A` (Technical Recommendation):** `stdio: ['pipe', 'ignore', 'pipe']` (`process.stdin` / `fd 0`, currently `'ignore'` in `embedded-server.js:291` and unused by Next.js standalone). Parent attaches `child.stdin.on('error', ...)` BEFORE writing `JSON.stringify({ v: 1, url, token }) + '\n'` and calling `child.stdin.end()`. Child reads asynchronously from `process.stdin`.
    - **`D11-B` (Alternative):** `stdio: ['ignore', 'ignore', 'pipe', 'pipe']` (`fd 3`). Parent attaches `child.stdio[3].on('error', ...)` BEFORE writing frame + `.end()`. Child opens `new net.Socket({ fd: 3, readable: true, writable: false })` and reads asynchronously.
  - **Guaranteed Bounded Handling of ALL 7 Edge Cases (`F7`):**
    1. **No payload (`0` bytes + EOF):** `'end'` fires immediately → clear timer → `stream.destroy()` / close FD → fail-closed (`FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER`) → proceed to `require(serverEntry)` (online auth still works!).
    2. **Partial payload (stalled mid-frame OR truncated JSON before EOF):** If stalled, `setTimeout(2_000)` fires cleanly on the non-blocked event loop → remove listeners, discard partial chunks, `stream.destroy()` → fail-closed → boot `serverEntry`. If EOF arrives with truncated JSON, `JSON.parse` throws → discard, destroy FD → fail-closed → boot `serverEntry`.
    3. **Valid `\n`-terminated payload (or valid JSON at EOF):** Immediately on `\n` (without waiting for EOF if newline arrived) or EOF → clear timer → `stream.destroy()` (immediately closes FD) → validate `{ v: 1, url: /^http:\/\/127\.0\.0\.1:\d{1,5}$/, token: /^[a-f0-9]{64,128}$/ }` → store inside a **one-time `consume()` closure** on `Symbol.for('wordnest.offlineSealerBootstrap')` that **deletes the symbol and clears its local reference on first call** → `require(serverEntry)`.
    4. **Malformed payload (invalid JSON, non-loopback URL, weak token):** Clear timer → destroy/close FD → discard buffer → log sanitized code `BOOTSTRAP_MALFORMED` (zero payload bytes logged) → fail-closed → boot `serverEntry`.
    5. **Oversized payload (`> 4,096` bytes):** Checked on every `'data'` chunk BEFORE concatenating; the instant `totalBytes > 4096`, immediately pause + clear timer + `stream.destroy()` + discard chunks → log `BOOTSTRAP_OVERSIZED` → fail-closed → boot `serverEntry`.
    6. **Parent crash before write/close:** Kernel closes write end → child receives `'end'` (`0` bytes) or `'error'` (`EPIPE`/`ECONNRESET`) → clear timer + destroy FD → fail-closed (no hang).
    7. **Early child crash (`EPIPE` on parent):** Parent's `pipe.on('error', ...)` absorbs `EPIPE` cleanly without unhandled exception; `embedded-server.js` crash handler rotates bridge token before respawn, immediately returning `401` to any orphaned old child.
- **Hard Prohibitions & Platform Honesty (`F6`):**
  - `process.env` secret transport is **STRICTLY PROHIBITED** in packaged production builds (`NODE_ENV === 'production'` or `WORDNEST_ELECTRON_APP === '1'`).
  - **Linux (`Node v22.23.3`):** Verifiable locally. **Windows (`ELECTRON_RUN_AS_NODE=1`) & macOS (`LSUIElement` Helper):** Explicitly **`UNVERIFIED`** until tested on native Windows/macOS runners before `GATE-W2B`.

#### 5.1.3 Honest Offline Snapshot Rollback Taxonomy (`F1`) & Unapproved `D6` Parameters (`F13`)
- Stores two OS-sealed files (`0600`) when `sealer.isAvailable() === true`: `offline-auth-snapshot.enc` (`version: 2`, `userId`, `deviceId`, `tokenHash`, `installSalt`, `logoutGeneration`, `verifiedAtMs`, `lastServerUtcMs`, `tokenExpMs`, `planTier`, `planExpiresAt`, `user`) and `offline-auth-meta.enc` (`{ version: 1, installSalt, logoutGeneration, maxObservedWallClockMs }`).
- **4-Class Rollback Threat Taxonomy (`F1`):**
  1. *Single-file tamper / truncation:* **Mitigated** (`safeStorage` authenticated decrypt → `422` + unlink + fail-closed `401`).
  2. *Cross-machine / cross-OS-user copy:* **Mitigated** (OS user-bound keyring + `installSalt`).
  3. *Single-file post-logout snapshot replay (restoring ONLY `snapshot.enc`, not `meta.enc` or Chromium `Cookies`):* **Mitigated** (`logoutGeneration` mismatch in RAM & `offline-auth-meta.enc`, plus cleared cookie `tokenHash` mismatch).
  4. *Coordinated multi-file / full-disk / VM rollback offline (restoring `snapshot.enc` + `meta.enc` + Chromium `Cookies` DB + OS clock):* **NOT cryptographically preventable** without hardware TPM monotonic counters or an online oracle. Mitigated only in blast radius by configured TTL caps, `tokenExpMs`, `planExpiresAt`, and the hard rule that offline snapshots **NEVER** substitute for a Cloudflare Worker JWT on any online call.
- **Strict `D6` Parameterization (`F13`):**
  - Implementation code MUST read TTL bounds from **configurable runtime parameters / env overrides** (`<D6_IDENTITY_TTL_MS>`, `<D6_PAID_GRACE_TTL_MS>`), using safe short provisional defaults (e.g., `24h` provisional placeholder from Wave 1 `DEFAULT_PROVISIONAL_OFFLINE_AUTH_TTL_MS`) until the Project Owner explicitly approves `D6`.
  - **Technical Recommendation for Owner Decision `D6` (NOT YET APPROVED):** `7 days` identity/local-FSRS continuity (`min(verifiedAt + <D6_IDENTITY_TTL_MS>, tokenExpMs)`) + `72 hours` paid-entitlement offline grace (`min(verifiedAt + <D6_PAID_GRACE_TTL_MS>, planExpiresAt)`) + `5 min` RAM-only when OS sealer unavailable.

#### 5.1.4 Server-Side Logout Budget (`PR-MED-4`, `F9`)
- Inside `POST /api/auth/logout` (`src/app/api/auth/logout/route.ts`), total server response time is **strictly bounded to `<= 1,520 ms`** (strictly inside the client's `1,800 ms` fetch deadline — see Section 5.2.3 timeline proof!):
  1. **Local Deterministic Revocation (`< 20 ms`, synchronous/local I/O):** Bump `cloudMeCacheEpoch`, increment `logoutGeneration`, clear RAM `cloudMeCache` + `inMemorySealedSnapshot`, unlink `offline-auth-snapshot.enc`.
  2. **Loopback Bridge Clear (`<= 800 ms`):** `await sealer.rotateOrClear()` bounded by `AbortSignal.timeout(800)` (also updates sealed `offline-auth-meta.enc`). On timeout/error, logs `SEALER_CLEAR_TIMEOUT` (zero secrets) and sets `bridgeWarning: true` — local unlink & RAM epoch already prevent reuse.
  3. **Bounded Upstream Worker Revocation (`<= 700 ms`):** Calls Worker `/public/auth/logout` with `AbortSignal.timeout(700)`. If Worker responds within `700 ms`, returns `remoteRevoked: true`. If Worker times out or fails, server **IMMEDIATELY clears cookies and returns `200 { ok: true, localRevoked: true, remoteRevoked: 'pending' }`** while scheduling a **RAM-only** bounded background retry (`5s / 15s / 45s`, max 3 attempts, wiped on process exit or success, **NEVER writes raw session token to disk**).

#### Proposed Code Changes — Workstream `W2A-S1`

| # | Exact File(s) | Reason for Change | Expected Behavior | Regression Risk | Required Tests (Verification Method) | Dependencies | Owner |
|---|---|---|---|---|---|---|---|
| **S1-1** | `electron/offline-sealer-bridge.js` *(NEW)* | Implement `C1` loopback `safeStorage` HTTP server | `127.0.0.1:0`, `256-bit` RAM token (`timingSafeEqual`), `POST+JSON`, Host allowlist, rejects `Origin`/`Sec-Fetch-*`, `<=16 KB`, zero CORS, zero secret logging, `isStrongSafeStorageAvailable()`, `rotateToken()`, `close()` | Low | `tests/electron-offline-sealer-bridge.test.ts` (real loopback HTTP calls testing every `C1` negative vector, `basic_text` `503`, corrupt `422`, captured stdout/stderr = 0 secrets) | None | **W2A-S1** |
| **S1-2** | `electron/standalone-bootstrap.cjs` *(NEW)*, `electron/embedded-server.js`, `electron/main.js` | Implement `F6`/`F7` non-blocking async pipe bootstrapper & `C1` respawn/quit bridge lifecycle | Async pipe read (`<=2,000ms` real non-blocking timer, `<=4,096B` cap), immediate FD close, one-time `consume()` closure deleting symbol, zero `process.env` in prod, EPIPE-safe parent write, `rotateToken()` before respawn rejects orphaned old child with `401`, `close()` on quit | Medium | `tests/electron-offline-sealer-bridge.test.ts` (spawns real child process executing `standalone-bootstrap.cjs` for all 7 `F7` cases: stalled parent proves `2s` timeout fires; partial payload; 0-byte EOF; malformed; `8KB` overflow; parent crash/EPIPE; valid one-time consume + FD closed) | S1-1, Owner decision `D11` | **W2A-S1** |
| **S1-3** | `src/lib/auth/offline-sealer-client.server.ts` *(NEW)*, `src/lib/auth/auth-storage.server.ts` | Wire loopback sealer client + sealed `offline-auth-meta.enc` (`F1`) + configurable `<D6_*>` TTL parameters (`F13`) | Consumes one-time bootstrap closure (fail-closed if absent/Web/Linux `basic_text`); seals/unseals `snapshot.enc` & `meta.enc`; enforces `F1` single-file tamper/copy/replay checks; enforces parameterized `<D6_IDENTITY_TTL_MS>` & `<D6_PAID_GRACE_TTL_MS>` + `planExpiresAt` without hardcoding unapproved constants | Medium | `tests/offline-auth-bridge-e2e.test.ts` *(NEW)* + `tests/offline-auth-threat-model.test.ts` *(existing)* (real loopback seal/unseal, restart persistence, single-file replay rejected, parameterized paid-grace vs identity TTL expiry, clock rollback, `401` vs `5xx`, corrupt `422`) | S1-1, S1-2 | **W2A-S1** |
| **S1-4** | `src/app/api/auth/logout/route.ts` | Close **`PR-MED-4`** & **`F9`** server-side `<=1,520ms` logout budget | Local revoke (`<20ms`) + bridge clear (`<=800ms`) + Worker revoke (`<=700ms`) + RAM-only background retry on timeout (zero raw token on disk) + unconditional cookie clear | Low-Medium | `tests/auth-logout-revocation.test.ts` *(NEW)* (verifies local unlink & `logoutGeneration` before HTTP `200`, concurrent `/me` race, hung bridge `>800ms` finishes `<1.6s`, hung Worker `>700ms` finishes `<1.6s` with `remoteRevoked:'pending'`, zero disk token) | S1-3 | **W2A-S1** |

---

### Workstream `W2A-S2` — Desktop Account Isolation, Journaled Legacy Quarantine, Data-Preserving Logout & Single-Deadline Purge (`MR-04` Desktop, `PR-MED-5`, `F2`, `F3`, `F8`, `F9`)

#### 5.2.1 Explicit Data Classification Matrix (`F3` — Logout vs. Account Switch vs. Explicit Delete)

| Data Category | Exact Location (Verified on `b120d21`) | Action 1: Normal Logout *(Default — Preserves Learning Data)* | Action 2: Account Switch (`A → B`) | Action 3: Explicit Local-Data Deletion *("Đăng xuất & Xóa dữ liệu trên máy này")* |
|---|---|---|---|---|
| **1. Vocabulary, FSRS, Exam History, Drafts, Pending Offline Grades (Desktop Partition)** | `userData/users/<uidHash>/storage/` & `backups/` | **RETAINED & LOCKED** (`setActivePartition(null)`; invisible to guests/other users; preserves offline/unsynced work & `PendingGradingAttempt`!) | **RETAINED in A's partition**; switches active root to `users/<hash(B)>/` before B hydrates | **PERMANENTLY DELETED** (explicit warning if unsynced mutations or `pending_online_grade` attempts exist) |
| **2. Runtime RAM & Browser Storage (Zustand, `localStorage`, `sessionStorage`, IndexedDB)** | `useWordNestStore`, `wordnest_exam_drafts_v1`, `wn_pending_exam_grades_v1`, `wordnest-arcade-*`, `wordnest-idb`, `wordnest_pdf_exams_v1`, static explanation RAM cache | **CLEARED UNCONDITIONALLY** (origin-shared browser storage wiped; Desktop partition retains durable copy) | **CLEARED UNCONDITIONALLY** before B's `GET /api/auth/progress` | **CLEARED UNCONDITIONALLY** |
| **3. Auth Sessions & Offline Auth Snapshot** | Cookies (`wn_session`, `wn_device`), `offline-auth-snapshot.enc`, `cloudMeCache` | **REVOKED & DELETED** (`PR-MED-4`, `logoutGeneration++`) | **A's snapshot REVOKED & DELETED** before B seals | **REVOKED & DELETED** |
| **4. BYOK Secrets (Gemini / Supabase Keys)** | Web `secret-storage.ts` + Desktop `userData/users/<uidHash>/wordnest-secrets.enc` | **CLEARED & DELETED** (shared-PC default: zero residual API keys on disk after logout; UI tooltip explains) | **RAM/Web cleared; Desktop isolated in `users/<hash(A)>/wordnest-secrets.enc`** (inaccessible to B) | **PERMANENTLY DELETED** |
| **5. User-Imported Exam PDFs** | `userData/users/<uidHash>/exams/*.pdf` & `*.meta.json` | **RETAINED & LOCKED** inside A's unmounted partition | **RETAINED in A's partition**; B sees only `users/<hash(B)>/exams/` | **PERMANENTLY DELETED** |
| **6. Encrypted Backup Vault (`.wnbak`)** | `Documents/WordNest-Backup/<uidHash>/` | **RETAINED** (`vaultDebounceTimer` cancelled; `.wnbak` preserved) | **RETAINED in A's subfolder**; switches to `Documents/WordNest-Backup/<hash(B)>/` | **RETAINED by default** (separate opt-in checkbox to also delete) |
| **7. Paid Downloaded Offline Exam Packs** | `userData/users/<uidHash>/exam-packs/` | **UNMOUNTED & PURGED** on logout (zero paid assets left accessible; free samples remain in base app) | **A's partition unmounted; B gets `403` unless B is verified paid** | **PERMANENTLY DELETED** |
| **8. Chromium HTTP Cache & Service Worker Caches** | Electron `session.defaultSession` HTTP cache + `public/sw.js` (`v3`) | **CLEARED** (parallel within `F9` deadline) | **CLEARED** before B loads | **CLEARED** |

#### 5.2.2 Write-Ahead Journaled Crash-Safe Legacy Quarantine (`electron/legacy-quarantine.js` — `F2`, `F8`)
- **Strict Prohibitions:** NEVER auto-assign legacy data to first login; NEVER expose plaintext words, PDF titles, or BYOK keys before ownership confirmation; **NEVER silently overwrite existing user files during claim**.
- **Per-File Write-Ahead Journal (`userData/legacy-quarantine/journal.json`, fsync'd + `fsyncDirSync` before every transition):**
  - **Phase 1 — Journaled Quarantine Capture (Copy-Verify-Commit-Unlink):**
    1. *Pre-Journal Discovery:* Enumerate legacy root files (`storage/**`, `backups/**`, `exams/**`, `wordnest-secrets.enc`), compute `{ relPath, srcPath, dstPath, bytes, sha256 }` and aggregate-only `summary: { wordCount, pdfCount, hasSecretsFile }`, and atomically write + `fsync` `journal.json` with `phase: 'quarantine_copying'` and every item `copyState: 'pending'` **BEFORE modifying or deleting a single file**.
    2. *Per-File Copy & Verify:* For each `'pending'` item, copy `srcPath` → `dstPath.tmp` (`0600`) → `fsync` → verify `sha256(dstPath.tmp) === item.sha256` → atomic rename to `dstPath` → update item `copyState: 'verified'` in `journal.json` (`fsync`).
    3. *Source Cleanup:* ONLY AFTER **ALL** items reach `copyState === 'verified'`, persist `phase: 'quarantine_cleanup'`, unlink each legacy source file and update `copyState: 'source_removed'`, then persist `phase: 'quarantined'`.
    - *Deterministic Recovery (Phase 1):*
      - Crash before journal write → zero mutations; restarts cleanly.
      - Crash mid-`quarantine_copying` → all originals 100% intact; resumes pending items and re-verifies any existing `dstPath` SHA-256.
      - Crash mid-`quarantine_cleanup` → all verified copies exist in `legacy-quarantine/v1/`; re-verifies `dstPath` SHA-256, finishes unlinking remaining originals, commits `phase: 'quarantined'`.
  - **Phase 2 — Conflict-Safe Journaled Ownership Claim (`quarantined → claim_staging → claim_committing → claimed`):**
    1. *Explicit Confirmation:* User explicitly confirms ownership (typing email/username); `includeSecrets` defaults to `false`.
    2. *Destination-Exists Pre-Flight (ZERO Silent Overwrite):* Inspect every destination path inside `userData/users/<uidHash>/`.
       - If **ANY** destination already exists and caller passes `conflictPolicy: 'abort'` (default), immediately refuse claim with `{ ok: false, code: 'DESTINATION_CONFLICT', conflictingRelPaths }` leaving both quarantine AND user's existing data 100% untouched!
       - If caller explicitly chooses `conflictPolicy: 'non_destructive_merge'`:
         - Colliding `storage/wordnest-v2-storage.json` is NEVER overwritten; staged to `users/<uidHash>/legacy-imports/storage-<ts>.json` so renderer runs deterministic `mergeWordNestBackups()` (union + tombstone preservation) and commits atomically via `durable-storage`.
         - Colliding `exams/<name>.pdf` is written to non-colliding `exams/<stem>-legacy-<shortHash>.pdf`.
         - Colliding `wordnest-secrets.enc` is **NEVER overwritten** (skipped even if `includeSecrets: true`).
    3. *Journaled Staging & Commit:* Persist `phase: 'claim_staging'` + `claimItems[]` (`state: 'pending' | 'staged' | 'committed'`). Copy & SHA-256-verify into `users/<uidHash>/.claim-staging/<claimId>/`. Persist `phase: 'claim_committing'`. For each item, move staged file into `targetPath` using exclusive non-overwrite check (`!fs.existsSync(targetPath)`), updating `state: 'committed'`. Once ALL items are `'committed'`, persist `phase: 'claimed'` (`fsync`), THEN unlink `legacy-quarantine/v1/` and `.claim-staging/`.
    - *Deterministic Recovery (Phase 2):*
      - Crash during `claim_staging` → zero target files modified; startup deletes `.claim-staging/` and reverts `phase` to `'quarantined'`.
      - Crash during `claim_committing` (partial commit) → startup verifies already-committed items by `sha256` and deterministically rolls forward remaining staged items (or rolls back ONLY newly created `claimItems` that did not pre-exist if `rollbackRequested`) — zero partial corruption, zero data loss!
  - **Decline & Explicit Delete:** `dismissLegacyQuarantineForUser(uidHash)` records `uidHash` in `dismissedByUidHashes[]` without touching files; `deleteLegacyQuarantine()` requires explicit two-step confirmation, transitions to `phase: 'deleting'` → unlinks files → `phase: 'deleted'`.

#### 5.2.3 Single-Deadline Logout Timeline & Mathematical Proof (`F9`)
Every logout call (`handleLogout()`) is serialized via a single-flight `logoutInFlightPromise` ref (double-click safe) and governed by **ONE overall wall-clock deadline: `LOGOUT_DEADLINE_MS = 5,000 ms`** (`deadlineAt = Date.now() + 5_000`; helper `rem(cap) = Math.max(0, Math.min(cap, deadlineAt - Date.now()))`):

| Phase | Execution Mode | Component / Operation | Hard Cap | Exact Math & Degraded Behavior |
|---|---|---|---|---|
| **Phase 0** | Synchronous (`t = 0 ms`) | `bumpPurgeEpoch()`, cancel sync timers, `clearPendingDesktopWrites()`, IPC `beginSessionPurge()` (cancels `vaultDebounceTimer`) | `0 ms` | Immediate synchronous fence prevents any new writes/syncs. |
| **Phase A** | Sequential (`t = 0 .. 1,500 ms`) | Optional pre-logout CAS sync **ONLY IF `navigator.onLine && hasPendingMutations`** | `rem(1_500)` | Skipped immediately (`0 ms`) if offline or clean. On timeout/error, aborts cleanly; Desktop preserves `users/<uidHash>/storage/` (`F3`). |
| **Phase B** | **PARALLEL (`Promise.allSettled`)** (`t <= 1,500 .. 3,300 ms`) | **B1:** `fetch('/api/auth/logout', { method: 'POST', signal: AbortSignal.timeout(rem(1_800)) })`<br/>*(Server internal budget: `<20ms` local + `<=800ms` bridge + `<=700ms` Worker = **`<=1,520ms` < `1,800ms`**!)*<br/>**B2:** Reset Zustand (`runWithRemoteGuard`), wipe Web secrets + localStorage/sessionStorage (incl. `wn_pending_exam_grades_v1`) + static RAM cache + IDB (`rem(1_500)`)<br/>**B3:** Desktop IPC `lockActiveUserPartition` + `clearSessionHttpCache` (`withTimeout(..., rem(1_500))`)<br/>**B4:** SW `CLEAR_USER_CACHES` → `CLEAR_USER_CACHES_DONE` (`withTimeout(..., rem(1_500))`) + cross-tab `BroadcastChannel` | **`max(1_800, 1_500, 1_500, 1_500) = 1,800 ms`** | **All 4 local-purge tasks run concurrently!**<br/>• Bridge hung (`>800ms`): server still unlinks snapshot & clears cookies (`<=1,520ms`).<br/>• Worker hung (`>700ms`): server clears cookies (`remoteRevoked: 'pending'`), runs RAM-only background retry.<br/>• IPC hung (`>1,500ms`): logs `DESKTOP_IPC_TIMEOUT`, still clears UI/RAM/cookies.<br/>• SW no ack (`>1,500ms`): proceeds cleanly without hanging. |
| **Total Local Logout Completion** | **Mathematical Bound** | `Phase 0 (0ms)` + `Phase A (<=1,500ms)` + `Phase B (<=1,800ms)` + `<=200ms` scheduling | **`<= 3,500 ms` local worst case** (`< 5,000 ms` overall deadline) | **Remote Worker revocation** is explicitly decoupled: completes synchronously if Worker responds in `<=700ms`, otherwise finishes asynchronously via RAM-only retry (zero disk token persistence) or session expiry / Device Management! |

#### Proposed Code Changes — Workstream `W2A-S2`

| # | Exact File(s) | Reason for Change | Expected Behavior | Regression Risk | Required Tests (Verification Method) | Dependencies | Owner |
|---|---|---|---|---|---|---|---|
| **S2-1** | `electron/legacy-quarantine.js` *(NEW)*, `electron/durable-storage.js`, `electron/secret-store.js`, `electron/backup-vault.js` | Per-user `users/<uidHash>/` partitioning (`F3`) + write-ahead journaled crash-safe legacy quarantine (`F2`, `F8`) | Copy-verify-commit-unlink quarantine journal; aggregate-only disclosure; destination-exists conflict refuses silent overwrite; claim staging/commit/rollback; normal logout retains learning data locked while wiping BYOK secrets | High | `tests/electron-legacy-quarantine.test.ts` *(NEW)* (fault-injection crashes at all 7 transitions + destination-conflict non-overwrite + aggregate-only disclosure) & `tests/electron-account-isolation.test.ts` *(NEW)* (`F3` logout vs. switch vs. delete) | None | **W2A-S2** |
| **S2-2** | `electron/ipc-storage.js`, `electron/ipc-exams.js`, `electron/preload.js`, `src/types/window.d.ts` | Allowlisted IPC for partition lock/switch/delete, legacy quarantine claim/dismiss/delete, and Chromium `defaultSession.clearCache()` | `isTrustedIpcSender(event)` + strict `uidHash` regex; cancels `vaultDebounceTimer` synchronously; scopes PDFs per-user; registers all new IPCs in `ipc-storage.js` (zero edits to `electron/main.js`) | Medium | `tests/electron-ipc-security.test.ts` *(NEW)* (untrusted sender rejected, path traversal rejected, `vaultDebounceTimer` cancelled, PDF isolation & HTTP cache clear) | S2-1 | **W2A-S2** |
| **S2-3** | `src/lib/storage-adapter.ts`, `src/components/shell/useCloudAuthSync.ts` | Single-deadline `5,000ms` parallel logout (`F9`), `F3` action separation, `clearPendingDesktopWrites()`, purge `wn_pending_exam_grades_v1` | Parallel Phase B finishes `<=3,500ms` worst case even under simultaneous hung Worker/bridge/IPC/SW; double-click deduplicated via single-flight ref; A→B order strictly enforced | Medium | `tests/security-account-isolation.test.ts` *(update existing)* (wall-clock `<4,000ms` assertion under simultaneous hung fetch + hung IPC + silent SW; double-click race; concurrent hydration discarded) | S2-2 | **W2A-S2** |
| **S2-4** | `public/sw.js` | Close **`PR-MED-5`** | Removes `/exams/` from `isCacheableStaticPath()`; bypasses `/exams/`, `/exam-audio/`, `/audio/mini-lc-`; bumps `CACHE_NAME` to `wordnest-v3-offline-v3` | Low | `tests/fix27-sw-http-cache-media.test.ts` *(update existing)* | None | **W2A-S2** |

---

### Workstream `W2A-S3` — Paid Asset Protection, Precision 4-Layer Scanner (`F10`, `F11`), Offline Paid Attempt Lifecycle (`F12`) & OTA Auth (`MR-01`, `MR-02`, `MR-03`, `MR-28`, `D3`)

#### 5.3.1 Paid Assets, Zero-Dependency Server Guards & Server Grading (`MR-01`, `MR-02`, `MR-03`)
- `public/` retains ONLY `public/exam-covers/*`, `FREE_SAMPLE_EXAM_IDS` (`toeic-ai-450-t1-{lc,rc}`, `ielts-ai-b1`) + their Part 1 images, `public/exams/*-sample-1.pdf`, and `public/audio/dictation-toeic-*.mp3`.
- All 22 paid TOEIC exams + 50 `mini-lc-*.mp3` clips move to `src/server-data/exam-assets/` (excluded from `scripts/prepare-electron.mjs` base free Desktop installer!) and are served online via **Worker + Private R2** (`cloudflare/d1-worker/src/asset-routes.ts`, `Cache-Control: private, no-store, max-age=0`, `Vary: Cookie, Authorization`).
- `src/proxy.ts` blocks direct static paid paths (`404 no-store`); `src/lib/media-url.ts` routes paid media to `/api/exam-pack-asset?path=...`; `exam-pack-asset/route.ts` enforces `private, no-store` on all paid assets, removes public GitHub Release fallback for paid assets, and resolves per-user entitled pack → local `server-data` → authenticated Worker Private R2.
- Zero-dependency `assertServerOnly()` runtime guard in `*.server.ts` modules (`package.json` remains 100% frozen; no `import 'server-only'`).
- `POST /api/exams/[id]/grade` (accepts idempotent `attemptId`) & `GET /api/exams/[id]/keys` & `POST /api/custom-exam/assemble` enforce `requireAuthenticatedUser` + `canAccessExam(tier, id)` + `PRIVATE_NO_STORE_HEADERS`.

#### 5.3.2 Precision 4-Layer Scanner (`F5`, `F10`, `F11` — `scripts/verify-client-bundle-clean.mjs`)
- **Layer 1 — Exact Client-Root Static Import Graph (`F10`):**
  - **Client Roots ONLY:** Files under `src/` whose first non-comment/non-empty statement is the directive `'use client'` or `"use client"`, plus `public/sw.js`.
  - **Server Files Explicitly Excluded as Roots:** `src/app/api/**/route.ts`, `src/proxy.ts`, and Next.js App Router Server Components (`page.tsx`/`layout.tsx`) WITHOUT `'use client'` (eliminating false positives on legitimate server imports!).
  - **Edge Resolution:** Parses static `import`/`export ... from`, `require(...)`, and dynamic `import(...)`, explicitly ignoring TypeScript erased `import type` / `export type` edges. Resolves `@/` aliases via `tsconfig.json`. **HARD FAIL** if any transitive runtime edge from a client root reaches `ai-exam-answer-keys.server.ts`, `generated-exams-registry.server.ts`, `exam-answer-keys.ts`, `custom-question-bank.server.ts`, `src/lib/bank-expansion/**`, or `src/server-data/**`.
- **Layer 2 — Full `1–200` + Minified/Transformed Emitted Client Chunk Inspection (`F11`):**
  - Audits `.next/build-manifest.json`, `.next/app-build-manifest.json`, and ALL `.next/static/chunks/**/*.js`. **HARD FAIL** on ANY of:
    1. **Full `1–200` Numeric Answer-Map Detector (LC `1–100` + RC `101–200`, Minified & Unquoted):** Matches `/\b(?:[1-9]|[1-9]\d|1\d\d|200)["']?\s*:\s*["'][A-D]["']/` when `>= 4` entries appear within a `500`-char window OR co-occur in a chunk referencing any paid exam ID (catches `{1:"B",2:"D",3:"A",4:"C"}` AND `{101:'C',102:'A',103:'D',104:'B'}`).
    2. **Compact, Reversed & Concatenated Key Detector (`1–200`):** Sliding-window match (`len >= 10`) against all 22 paid LC (`1–100`) & RC (`101–200`) keys (raw & reversed), split-string concatenation (`"CADBAD"+"BACBAC"`), and joined single-letter arrays (`["B","D","A","C",...].join("")`, `>= 8` elements).
    3. **Transformed Representation Heuristics:** Decodes candidate base64 literals (`atob("...")` / `[A-Za-z0-9+/=]{24,}`) and checks for decoded `[A-D]{10,}` or paid exam key windows; detects `String.fromCharCode(...)` sequences of ASCII `65–68` (`>= 8` chars).
    4. **Forbidden Symbols, Custom Bank & Paid Explanations:** `AI_EXAM_ANSWER_KEYS`, `OFFICIAL_EXAM_ANSWER_KEYS`, `GENERATED_EXAM_REGISTRY`, `expandAnswerKeyString`, Custom Bank IDs (`bank-food-`, `bank-fin-`, `bank-tech-`, `bank-office-`, `bank-travel-`, `bank-health-`, `mini-lc-bank-`), distinctive 5-word stems, `correctAnswer\s*:\s*["'][A-D]["']` paired with exam/bank schemas, and sampled paid `explanationVi` phrases.
- **Layer 3 — Runtime API & RSC Flight Payload Audit:** Asserts zero `correctAnswer` / paid keys in `GET /api/exam-catalog`, `GET /api/exam-updates`, `POST /api/custom-exam/assemble` (`mock`), and SSR/RSC flight chunks (`self.__next_f.push(...)`).
- **Layer 4 — Mandatory False-Positive, False-Negative & Adversarial Fixture Suite (`tests/client-bundle-scanner.test.ts`):**
  - *False-Positive Fixtures (MUST PASS):* (FP-1) `src/app/api/exams/[id]/grade/route.ts` importing `ai-exam-answer-keys.server.ts`; (FP-2) `'use client'` using `import type` from `custom-question-bank.server.ts`; (FP-3) Server Component `src/app/sample/page.tsx` without `'use client'` importing server helper; (FP-4) clean production build containing free metadata (`correctAnswer:""`).
  - *False-Negative & Adversarial Fixtures (MUST FAIL):* (FN-1) `'use client'` → neutral helper → `custom-question-bank.server.ts`; (FN-2) `'use client'` dynamic `import('@/lib/ai-exam-answer-keys.server')`; (ADV-1) minified LC object `{1:"B",2:"D",3:"A",4:"C",5:"B"}`; (ADV-2) minified RC object `{101:'C',102:'A',103:'D',104:'B'}`; (ADV-3) split array `["C","A","D","B","A","C","D","B"].join("")`; (ADV-4) concatenated paid LC key `"CADBAD"+"BACBAC"`; (ADV-5) `atob("Q0FEQkFEQkFDQkFD")` base64 paid key; (ADV-6) single Custom Bank item `{id:"bank-food-01",correctAnswer:"B"}`.
- **Honest Scanner Limitation:** Layers 1–4 catch accidental imports, minified bundles, split structures, and common encodings; they do NOT constitute a formal mathematical proof against arbitrary custom cryptographic obfuscation planted maliciously by a repo committer.

#### 5.3.3 Paid Offline Exam Attempt Lifecycle (`F12`) & OTA Authorization (`MR-28`)
- **Explicit Offline Capability Contract (`F12` — Zero Silent Offline Grading Promise):**
  1. **Available Offline (for downloaded paid packs inside `<D6_PAID_GRACE_TTL_MS>`):** Opening `.tex`, viewing Part 1 images, playing downloaded `.mp3`, reading transcripts, selecting answers, timer tracking, and saving local drafts.
  2. **Grading Availability Offline — EXPLICITLY SERVER-REQUIRED:** Paid answer keys are NOT stored in client JS, base installers, or offline OTA manifests. Submitting a paid exam while offline does **NOT** grade locally and does **NOT** record a fake `0/100` score. Instead, `src/lib/offline-pending-grades.ts` *(NEW, `W2A-S3`)* freezes elapsed time + answers into a `PendingGradingAttempt` (`{ attemptId, examId, answers, mode, submittedAtMs, elapsedSec, status: 'pending_online_grade' }`, stored under user-scoped key `wn_pending_exam_grades_v1` mirrored in `users/<uidHash>/storage/`) and displays a clear Vietnamese pending-grade status banner.
  3. **Online Reconnect Grading & Idempotent Sync:** On network recovery with a valid session, `exam-grading-client.ts` submits `PendingGradingAttempt` to `POST /api/exams/[id]/grade` with `attemptId`, converts it into an official `ExamHistoryItem` + `ExamMistakeRecord[]`, removes it from the pending queue, and runs Wave 1 optimistic CAS `PUT /api/auth/progress`.
  4. **Conflict & Deduplication:** `attemptId` deduplication prevents duplicate `examHistory` rows if reconnect retries or two devices submit simultaneously; graded records strictly supersede `pending_online_grade` stubs.
  5. **Behavior After Entitlement Expiry / Downgrade:**
     - Cached paid offline packs (`users/<uidHash>/exam-packs/`) are immediately purged & blocked (`403`).
     - Already-graded `examHistory`, `examMistakes`, and FSRS vocabulary are **RETAINED permanently**.
     - Any ungraded `PendingGradingAttempt` for a paid exam whose subscription expired before reconnect receives `403 { code: 'PLAN_EXPIRED_RENEW_REQUIRED' }` from `/api/exams/[id]/grade`; the local `PendingGradingAttempt` is **preserved** (never silently discarded) with options to renew & grade or explicitly discard.
- **OTA Authorization (`MR-28`):** Multi-tenant Web `POST /api/exam-updates` requires admin (`403` for learners, `canOtaSync = isAdmin`); single-user Desktop `POST /api/exam-updates` requires authenticated user and syncs ONLY Worker-authorized entitled assets into `users/<uidHash>/exam-packs/`. `/api/exam-catalog` & OTA manifests emit ZERO `answerKeys`.

#### Proposed Code Changes — Workstream `W2A-S3`

| # | Exact File(s) | Reason for Change | Expected Behavior | Regression Risk | Required Tests (Verification Method) | Dependencies | Owner |
|---|---|---|---|---|---|---|---|
| **S3-1** | `src/lib/ai-generated-exams-meta.ts` *(NEW)*, `src/lib/ai-exam-answer-keys.server.ts` *(NEW)*, `src/lib/generated-exams-registry.server.ts` *(NEW)*, `src/lib/ai-generated-exams.ts`, `src/lib/drive-exam-catalog.ts`, `src/components/CommandPalette.tsx` | Remove 2,200+ paid keys from client JS (`MR-02`) using zero-dependency `assertServerOnly()` | Client imports only `ai-generated-exams-meta.ts` (`correctAnswer: ''`); server modules guard browser execution | High | `tests/client-bundle-scanner.test.ts` (FP-1..4 + FN-1..2 + ADV-1..6) | None | **W2A-S3** |
| **S3-2** | `src/lib/custom-question-bank-meta.ts` *(NEW)*, `src/lib/custom-question-bank.server.ts` *(NEW)*, `src/lib/custom-question-bank.ts`, `src/app/api/custom-exam/assemble/route.ts` *(NEW)*, `src/components/exam/CustomExamBuilderPanel.tsx` | Remove 367 Custom Bank items from client JS (`MR-02`) | Server assembly enforces auth + tier cap, strips answers in `mock` mode, preserves Wave 1 Part 6 & exact-count contracts | Medium-High | `tests/custom-exam-assemble-api.test.ts` *(NEW)* + `tests/custom-bank-part6-structure.test.ts` *(existing)* | S3-1 | **W2A-S3** |
| **S3-3** | `src/app/api/exams/[id]/grade/route.ts` *(NEW)*, `src/app/api/exams/[id]/keys/route.ts` *(NEW)*, `src/lib/exam-grading-client.ts` *(NEW)*, `src/lib/offline-pending-grades.ts` *(NEW — documented scope addition for `F12`)*, `src/components/exam/ExamStudio.tsx` | Server-side idempotent grading (`MR-02`) + explicit offline `PendingGradingAttempt` flow (`F12`), keeping `ExamStudio.tsx < 1,600` lines | Online submit grades server-side (`canAccessExam` + `attemptId` dedup); offline submit on paid exam persists `PendingGradingAttempt` without faking `0/100`; reconnect grades automatically; post-expiry returns `403` preserving pending attempt & prior history | High | `tests/exam-server-grading.test.ts` *(NEW)*, `tests/paid-offline-pack-lifecycle.test.ts` *(NEW)*, `tests/listening-mock-timer.test.ts` *(existing)* | S3-1 | **W2A-S3** |
| **S3-4** | `src/proxy.ts`, `src/lib/media-url.ts`, `src/app/api/exam-pack-asset/route.ts`, `src/lib/exam-ota-store.server.ts`, `src/app/api/exam-catalog/route.ts`, `src/app/api/exam-updates/route.ts`, `src/components/ExamView.tsx` | Gate paid assets (`MR-01`), strip keys (`MR-03`), fix Web vs. Desktop OTA auth (`MR-28`), enforce paid pack downgrade/logout purge | `proxy.ts` `404 no-store` on paid static paths; `exam-pack-asset` `private, no-store` + Worker Private R2; Web vs Desktop OTA auth; per-user paid pack isolation & downgrade purge | High | `tests/paid-asset-gating.test.ts` *(NEW)*, `tests/ota-authorization.test.ts` *(NEW)*, `tests/paid-offline-pack-lifecycle.test.ts` *(NEW)* | S3-1, S3-2, S3-5, `D3` | **W2A-S3** |
| **S3-5** | `cloudflare/d1-worker/src/asset-routes.ts` *(NEW)*, `cloudflare/d1-worker/src/types.ts`, `cloudflare/d1-worker/src/index.ts`, `cloudflare/d1-worker/wrangler.toml` *(commented R2 template only)* | Worker Private R2 streaming & entitlement-filtered OTA manifest (`D3`, `MR-01`, `MR-03`) | `GET/HEAD /public/assets/*` & `GET /public/ota/manifest` verify JWT + active device + `canAccessExam`, Range 206 + `416`, `private, no-store`, `503` if R2 unbound, zero `answerKeys` | Low-Medium | `tests/worker-private-r2-assets.test.ts` *(NEW)* (mock `R2Bucket`) | `D3` | **W2A-S3** |
| **S3-6** | `scripts/publish-exam-pack.mjs`, `scripts/prepare-electron.mjs`, `scripts/verify-client-bundle-clean.mjs` *(NEW)*, `scripts/verify-packaging-security.cjs`, `scripts/verify-toeic-validity.mjs`, `tests/electron-packaging-security.test.ts` *(update)* | Remove paid packs/keys from public GitHub Releases & base Desktop installer; enforce precision 4-layer scanner (`F5`, `F10`, `F11`) & Hard Gate V4 | `publish-exam-pack.mjs` strips `answerKeys` & defaults to `--dry-run`; `prepare-electron.mjs` omits paid `server-data/exam-assets`; `verify-client-bundle-clean.mjs` runs Layers 1–4; Hard Gate V4 & TOEIC validity pass | Medium | `tests/electron-packaging-security.test.ts`, `tests/client-bundle-scanner.test.ts`, `node scripts/verify-toeic-validity.mjs` | S3-1..S3-5 | **W2A-S3** |

---

## 6. Complete Reconciled File Ownership Matrix (Zero Overlap — 1-to-1 Verified)

### 6.1 Governance, Frozen Files & Scope-Addition Disclosure
- **Frozen Across All Parallel Workstreams (0 edits permitted):** `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`.
- **`src/app/api/auth/profile/route.ts`:** No edit required unless owner opts into `D12` (assigned exclusively to `W2A-S1`).
- **`src/components/exam/studio/ExamHeaderBar.tsx`:** No edit required in Wave 2A.
- **Documented Scope Addition (`F12`):** Added 1 new helper file `src/lib/offline-pending-grades.ts` exclusively to **`W2A-S3`** (zero overlap with `W2A-S1`/`W2A-S2`; its storage key string `'wn_pending_exam_grades_v1'` is purged by `W2A-S2` in `useCloudAuthSync.ts` without importing the file!).

### 6.2 Exhaustive 1-to-1 File Ownership Matrix

| Workstream | Worktree & Branch *(Create ONLY after `GATE-W2A-EXEC`)* | Existing Files Modified (Exact List) | New Files Created (Exact List) | Strictly Prohibited |
|---|---|---|---|---|
| **`W2A-S1`**<br/>*Sealer Bridge, Async Pipe Bootstrap & Logout Server*<br/>*(10 files total)* | `../WORDNEST-w2a-s1-sealer`<br/>`wave2a/s1-sealer-auth` | **4 existing:**<br/>1. `electron/main.js`<br/>2. `electron/embedded-server.js`<br/>3. `src/lib/auth/auth-storage.server.ts`<br/>4. `src/app/api/auth/logout/route.ts`<br/>*(Optional w/ `D12`: `src/app/api/auth/profile/route.ts`)* | **6 new:**<br/>5. `electron/offline-sealer-bridge.js`<br/>6. `electron/standalone-bootstrap.cjs`<br/>7. `src/lib/auth/offline-sealer-client.server.ts`<br/>8. `tests/electron-offline-sealer-bridge.test.ts`<br/>9. `tests/offline-auth-bridge-e2e.test.ts`<br/>10. `tests/auth-logout-revocation.test.ts` | All `W2A-S2` & `W2A-S3` files, `electron/secret-store.js` *(read-only import)*, Frozen 4 |
| **`W2A-S2`**<br/>*Desktop Isolation, Journaled Quarantine & Single-Deadline Logout*<br/>*(16 files total)* | `../WORDNEST-w2a-s2-isolation`<br/>`wave2a/s2-account-isolation` | **12 existing:**<br/>1. `electron/durable-storage.js`<br/>2. `electron/secret-store.js`<br/>3. `electron/backup-vault.js`<br/>4. `electron/ipc-storage.js`<br/>5. `electron/ipc-exams.js`<br/>6. `electron/preload.js`<br/>7. `src/types/window.d.ts`<br/>8. `src/lib/storage-adapter.ts`<br/>9. `src/components/shell/useCloudAuthSync.ts`<br/>10. `public/sw.js`<br/>11. `tests/security-account-isolation.test.ts`<br/>12. `tests/fix27-sw-http-cache-media.test.ts` | **4 new:**<br/>13. `electron/legacy-quarantine.js`<br/>14. `tests/electron-account-isolation.test.ts`<br/>15. `tests/electron-legacy-quarantine.test.ts`<br/>16. `tests/electron-ipc-security.test.ts` | All `W2A-S1` & `W2A-S3` files, Frozen 4 |
| **`W2A-S3`**<br/>*Paid Assets, 4-Layer Scanner, Offline Attempts & OTA Auth*<br/>*(40 files total + asset relocation)* | `../WORDNEST-w2a-s3-assets`<br/>`wave2a/s3-paid-assets-ota` | **21 existing:**<br/>1. `src/proxy.ts`<br/>2. `src/lib/media-url.ts`<br/>3. `src/lib/ai-generated-exams.ts`<br/>4. `src/lib/drive-exam-catalog.ts`<br/>5. `src/lib/custom-question-bank.ts`<br/>6. `src/lib/exam-ota-store.server.ts`<br/>7. `src/app/api/exam-pack-asset/route.ts`<br/>8. `src/app/api/exam-catalog/route.ts`<br/>9. `src/app/api/exam-updates/route.ts`<br/>10. `src/components/ExamView.tsx`<br/>11. `src/components/CommandPalette.tsx`<br/>12. `src/components/exam/ExamStudio.tsx`<br/>13. `src/components/exam/CustomExamBuilderPanel.tsx`<br/>14. `cloudflare/d1-worker/src/types.ts`<br/>15. `cloudflare/d1-worker/src/index.ts`<br/>16. `cloudflare/d1-worker/wrangler.toml` *(commented template)*<br/>17. `scripts/publish-exam-pack.mjs`<br/>18. `scripts/prepare-electron.mjs`<br/>19. `scripts/verify-packaging-security.cjs`<br/>20. `scripts/verify-toeic-validity.mjs`<br/>21. `tests/electron-packaging-security.test.ts`<br/>*(Plus relocating 22 paid exams & 50 `mini-lc` files from `public/` → `src/server-data/exam-assets/`)* | **19 new:**<br/>22. `src/lib/ai-generated-exams-meta.ts`<br/>23. `src/lib/ai-exam-answer-keys.server.ts`<br/>24. `src/lib/generated-exams-registry.server.ts`<br/>25. `src/lib/custom-question-bank-meta.ts`<br/>26. `src/lib/custom-question-bank.server.ts`<br/>27. `src/lib/exam-grading-client.ts`<br/>28. `src/lib/offline-pending-grades.ts`<br/>29. `src/app/api/exams/[id]/grade/route.ts`<br/>30. `src/app/api/exams/[id]/keys/route.ts`<br/>31. `src/app/api/custom-exam/assemble/route.ts`<br/>32. `cloudflare/d1-worker/src/asset-routes.ts`<br/>33. `scripts/verify-client-bundle-clean.mjs`<br/>34. `tests/client-bundle-scanner.test.ts`<br/>35. `tests/custom-exam-assemble-api.test.ts`<br/>36. `tests/exam-server-grading.test.ts`<br/>37. `tests/paid-asset-gating.test.ts`<br/>38. `tests/ota-authorization.test.ts`<br/>39. `tests/paid-offline-pack-lifecycle.test.ts`<br/>40. `tests/worker-private-r2-assets.test.ts` | All `W2A-S1` & `W2A-S2` files, `ExamHeaderBar.tsx`, Frozen 4 |

> **Pairwise Overlap Audit:** `S1 ∩ S2 = ∅`, `S1 ∩ S3 = ∅`, `S2 ∩ S3 = ∅`, `(S1 ∪ S2 ∪ S3) ∩ Frozen4 = ∅`.

---

## 7. Dependency Graph & Safe Parallelization Plan

```mermaid
flowchart LR
    Base["Canonical Baseline<br/>integration/wave1-remediation (b120d21)"]
    Dec["Separate Owner Approvals:<br/>1) Decisions D3, D6, D11, D12<br/>2) Explicit GATE-W2A-EXEC Authorization"]
    S1["W2A-S1 Worktree<br/>wave2a/s1-sealer-auth"]
    S2["W2A-S2 Worktree<br/>wave2a/s2-account-isolation"]
    S3["W2A-S3 Worktree<br/>wave2a/s3-paid-assets-ota"]
    Rev["Independent Read-Only Review<br/>(All 3 Branches)"]
    Int["Controlled Local Integration<br/>integration/wave2a-remediation<br/>Order: S1 -> S2 -> S3"]
    Gate["Precision 4-Layer Scanner (F10, F11) + Hard Gate V4<br/>+ Logout <=3.5s E2E (F9) + Crash-Inject Quarantine (F8) + Full Regression"]
    Sign["GATE-W2A Sign-Off"]

    Base --> Dec
    Dec --> S1 & S2 & S3
    S1 & S2 & S3 --> Rev --> Int --> Gate --> Sign
```

- **Worktree Isolation:** 3 isolated Git worktrees from `b120d21`, independent `npm ci` inside each worktree.
- **Post-Merge Semantic Integration Checks (`S1 → S2 → S3`):**
  1. After `S1 + S2`: verify combined `useCloudAuthSync.handleLogout()` (`S2`) + `POST /api/auth/logout` (`S1`) finishes `< 3.5 s` local worst case under simultaneous hung Worker + hung bridge + hung IPC + silent SW (`F9`), revokes `offline-auth-snapshot.enc`, and preserves `users/<uidHash>/storage/`.
  2. After `S3`: verify `W2A-S2` logout/account-switch purges `wn_pending_exam_grades_v1` in browser storage & locks/purges `users/<uidHash>/exam-packs/`, run `npm run build && node scripts/verify-client-bundle-clean.mjs`, run **Hard Gate V4**, and verify `node scripts/verify-toeic-validity.mjs`.

---

## 8. Migration & Backward-Compatibility Plan

| Migration Surface | Existing Client State | Wave 2A Strategy | Safety Guarantee |
|---|---|---|---|
| **1. Legacy Unpartitioned `userData` (`F2`, `F8`)** | Pre-Wave 2A Desktop stores words in `userData/storage/`, secrets in `wordnest-secrets.enc`, PDFs in `exams/`. | Write-ahead journaled copy-verify-commit-unlink quarantine into `userData/legacy-quarantine/v1/`. Never auto-assigned; never overwrites existing destination files on claim; deterministic crash recovery at every file move. | Zero cross-account takeover; zero silent overwrite; zero data loss on crash. |
| **2. Offline Auth Snapshots (`W2A-S1`)** | Wave 1 had RAM-only fail-closed offline auth. | Forward-only creation of `offline-auth-snapshot.enc` + `offline-auth-meta.enc` when strong `safeStorage` is available. | Zero legacy migration risk; fails closed gracefully. |
| **3. Legacy Desktop v2.14.x OTA Clients (`W2A-S3`)** | Older clients poll public `exams-manifest.json`. | Keep metadata-only `exams-manifest.json` (zero `answerKeys`, zero paid files) with upgrade notice during `GATE-W2B` rollout. | Older clients never crash. |
| **4. Exam History & Pending Offline Attempts (`F12`)** | Existing `examHistory` & `examMistakes` in Zustand/D1. | `POST /api/exams/[id]/grade` returns exact `gradeExamAttempt()` schema with `attemptId` deduplication; offline paid submissions queue as `PendingGradingAttempt` without corrupting `examHistory`. | 100% backward compatible with D1 progress & analytics. |
| **5. Service Worker Cache Eviction (`W2A-S2`)** | Browsers hold `wordnest-v3-offline-v2`. | Bump `CACHE_NAME` to `wordnest-v3-offline-v3`; SW `activate` automatically evicts `v2`. | Immediate eviction of legacy `/exams/` cache. |

---

## 9. Threat Model & Mitigations (Summary)

1. **Local Attacker (`F1`, `F2`, `F3`, `F8`):** Single-file tamper/copy/replay blocked by `safeStorage` + sealed `offline-auth-meta.enc` + Chromium `Cookies` `tokenHash`; legacy takeover blocked by journaled quarantine + aggregate-only disclosure; post-logout data leak blocked by partition lock + BYOK/paid-pack/cache purge while retaining user's own learning data locked; coordinated full-disk/VM rollback offline documented honestly as accepted residual risk without TPM NV counters.
2. **Same-UID Process (`C4`, `F6`, `F7`):** Async one-time pipe (`D11-A`/`D11-B`) + immediate FD close + prohibition of `process.env` in packaged prod blocks `/proc/<pid>/environ` exposure; same-UID debugger (`ptrace`) accepted OS boundary.
3. **Malicious Renderer / XSS (`C1`, `F5`, `F10`, `F11`):** `Origin`/`Sec-Fetch-*` rejection (`403`) + zero CORS + RAM-only `256-bit` token blocks loopback bridge calls; 4-layer scanner (`1–200` + AST client-root graph) blocks client-bundle key extraction.
4. **Account Switching & Hung Network Logout (`MR-04`, `F4`, `F9`):** Single `5,000 ms` deadline with parallel Phase B guarantees `<= 3,500 ms` local isolation completion even under simultaneous network/bridge/IPC/SW hangs; double-click serialized.
5. **Stale Offline Snapshot & Clock Rollback (`F1`, `D6`, `F13`):** Clock rollback `> 5 min` rejected against sealed `maxObservedWallClockMs`/`lastServerUtcMs`; offline continuity bounded by configurable `<D6_IDENTITY_TTL_MS>` & `<D6_PAID_GRACE_TTL_MS>` + `tokenExpMs` + `planExpiresAt`.
6. **Cache Leakage (`PR-MED-5`), Replay (`F1`), Unauthorized Paid Assets (`MR-01`/`MR-02`), OTA Abuse (`MR-03`/`MR-28`):** `Cache-Control: private, no-store`, SW `v3`, Chromium `clearCache()`, Worker Private R2 JWT+tier enforcement, Web-admin vs Desktop-entitled OTA, and server-only grading (`F12`).

---

## 10. Updated Test Matrix & Concrete Verification Criteria

### 10.1 Automated Local Verification Matrix (Linux Dev Host)

| Test Suite / Gate | Finding(s) Verified | Concrete Pass Criteria (How Tests Prove the Fix) | Locally Runnable? |
|---|---|---|---|
| `npx tsc --noEmit && npm run lint` | All | `0` TS errors, `0` lint errors across Next.js + Worker | **YES** |
| `tests/electron-offline-sealer-bridge.test.ts` *(NEW)* | `C1`, `C4`, `F6`, `F7` | Real loopback HTTP tests for all `C1` negative checks (`Origin`/`Sec-Fetch-*` `403`, wrong `Host` `403`, non-POST `405`, `>16KB` `413`, zero CORS, zero secrets in stdout/stderr, Linux `basic_text` `503`, corrupt `422`). **Real child-process spawn of `standalone-bootstrap.cjs`** verifying all 7 `F7` cases: (1) stalled parent proves async timer fires at `~2,000ms` (does NOT hang!), (2) partial JSON timeout/EOF, (3) `0`-byte EOF, (4) malformed JSON/non-loopback URL, (5) `8KB` overflow aborts immediately, (6) parent crash/EPIPE absorbed, (7) valid payload consumed once (2nd call returns `null`), FD closed, respawn rotates token & rejects old child `401`, zero `process.env` leak | **YES (Linux)** |
| `tests/offline-auth-bridge-e2e.test.ts` *(NEW)* + `tests/offline-auth-threat-model.test.ts` *(existing)* | `MR-14`, `F1`, `F13` | Real loopback seal/unseal of `snapshot.enc` & `meta.enc`; survives simulated restart; single-file restore after logout fails `logoutGeneration` & `tokenHash`; tamper → `422` + unlink; clock rollback `>5m` rejected; **parameterized** `configuredPaidGraceMs` & `configuredIdentityTtlMs` boundary checks (no hardcoded unapproved `D6` constants); `401` revokes, `5xx` preserves | **YES** |
| `tests/auth-logout-revocation.test.ts` *(NEW)* | `PR-MED-4`, `F9` | `POST /api/auth/logout` deletes `snapshot.enc` & bumps `logoutGeneration` BEFORE HTTP `200`; concurrent `/me` race never resurrects snapshot; hung bridge (`>800ms`) + hung Worker (`>700ms`) still resolves HTTP `200` within `<1,650ms` with `localRevoked: true, remoteRevoked: 'pending'`; RAM retry never writes raw token to disk | **YES** |
| `tests/electron-legacy-quarantine.test.ts` *(NEW)* | `F2`, `F8` | **Fault-injection crash tests at ALL 7 transitions:** (1) pre-journal crash, (2) mid-`quarantine_copying`, (3) pre-`quarantine_cleanup`, (4) mid-`quarantine_cleanup`, (5) mid-`claim_staging`, (6) mid-`claim_committing`, (7) **destination-already-exists conflict** (`abort` leaves existing data untouched; `non_destructive_merge` stages without overwrite). Verifies aggregate-only pre-claim summary (0 plaintext words/PDF names/BYOK keys) & BYOK excluded by default | **YES** |
| `tests/electron-account-isolation.test.ts` *(NEW)* + `tests/electron-ipc-security.test.ts` *(NEW)* | `MR-04`, `F3` | Normal logout retains User A's `storage/` & `exams/` locked while clearing RAM/IDB/HTTP cache/BYOK secrets/paid packs; explicit delete wipes partition; A→B isolates words/PDFs/backups/secrets; untrusted IPC sender & path traversal rejected | **YES** |
| `tests/security-account-isolation.test.ts` *(updated)* + `tests/fix27-sw-http-cache-media.test.ts` *(updated)* | `MR-04`, `PR-MED-5`, `F4`, `F9` | **Wall-clock test proving total local logout finishes `< 4,000 ms` under simultaneous hung Worker (`never-resolving`), hung Electron IPC (`never-resolving`), and silent SW (no ack)**; double-click logout serialized via single-flight ref; SW `v3` bypasses `/exams/`, `/exam-audio/`, `/audio/mini-lc-`, `/exams-latex/`, `/exams-transcripts/`, `/exam-images/`, `/api/` | **YES** |
| `tests/paid-asset-gating.test.ts` *(NEW)* + `tests/exam-server-grading.test.ts` *(NEW)* + `tests/custom-exam-assemble-api.test.ts` *(NEW)* | `MR-01`, `MR-02`, `R1:F-01`, `R1:F-02` | Unauth & `free` → `401`/`403`/`404` on all 22 paid exams (`.tex`, `.mp3`, transcript, Part 1 images, `mini-lc`, `/grade`, `/keys`); free samples → `200`; paid → `200` + `private, no-store`; grading parity with `gradeExamAttempt()` + `attemptId` idempotency; Custom Bank mock mode strips answers; Part 6 & exact-count pass | **YES** |
| `tests/ota-authorization.test.ts` *(NEW)* + `tests/paid-offline-pack-lifecycle.test.ts` *(NEW)* + `tests/worker-private-r2-assets.test.ts` *(NEW)* | `MR-03`, `MR-28`, `D3`, `F12` | Web non-admin `POST /api/exam-updates` → `403`; Desktop paid learner → `200`; Desktop free cannot sync paid packs; `/api/exam-catalog` & OTA manifest have `0` `answerKeys`; **F12 offline paid exam lifecycle:** offline submit creates `PendingGradingAttempt` (no fake `0/100`), reconnect grades idempotently by `attemptId`, duplicate retry doesn't duplicate history, post-expiry reconnect returns `403` preserving prior `examHistory` & pending attempt, logout/downgrade purges paid pack, parameterized offline paid grace expiry returns `403`; Worker mock-R2 Range 206 & `416` pass | **YES** |
| `npm run build && node scripts/verify-client-bundle-clean.mjs` + `tests/client-bundle-scanner.test.ts` *(NEW)* | `MR-02`, `F5`, `F10`, `F11` | **All 4 false-positive fixtures PASS** (`FP-1`..`FP-4`: server route, `import type`, RSC page, clean build) AND **all 8 false-negative/adversarial fixtures FAIL** (`FN-1`..`FN-2` transitive/dynamic client imports; `ADV-1` minified LC `1–5` object; `ADV-2` minified RC `101–104` object; `ADV-3` split array; `ADV-4` concatenated LC key; `ADV-5` `atob()` base64 key; `ADV-6` Custom Bank item) | **YES** |
| **Hard Gate V4:** `node scripts/verify-packaging-security.cjs` + `tests/electron-packaging-security.test.ts` *(updated)* + `node scripts/verify-toeic-validity.mjs` | Packaging + TOEIC regression | `0` `.env*`, `0` secrets, `0` paid exam assets/keys in packaged standalone `public/` or client chunks; TOEIC validity passes against `src/server-data/exam-assets/` | **YES (Linux)** |
| Full Regression Suite (`node --experimental-strip-types --test tests/*.test.ts`) | All Wave 1 + Wave 2A | `0` failures (only pre-existing Wrangler-blocked `D9` test may remain skipped) | **YES** |

### 10.2 External / Cross-Platform Validation Matrix (`F6` Platform Honesty)

| Platform / System | Local Wave 2A Status | Mandatory External / Runner Validation Before `GATE-W2B` Release |
|---|---|---|
| **Linux (Dev Host)** | **VERIFIABLE LOCALLY** (`Node v22.23.3`, headless `basic_text` fail-closed + async pipe bootstrap + Hard Gate V4) | Live desktop `gnome-libsecret` unlocked keyring persistence across Electron AppImage restart |
| **Windows 10/11** | **`UNVERIFIED LOCALLY`** | Real DPAPI seal/unseal across restart, `ELECTRON_RUN_AS_NODE=1` async pipe bootstrap (`D11-A`/`D11-B`), `%APPDATA%\WordNest\users\<uidHash>` isolation, `win-unpacked` Hard Gate V4 |
| **macOS (arm64/x64)** | **`UNVERIFIED LOCALLY`** | Keychain prompt allow & deny (fail-closed), `LSUIElement` Helper binary async pipe bootstrap, `.app` Hard Gate V4 |
| **Cloudflare Private R2 Live** | **`UNVERIFIED LOCALLY`** (mock `R2Bucket` locally) | Provision private `WORDNEST_EXAM_ASSETS` bucket, upload paid pack, live HTTPS Range 206 MP3 seek & `403` free-user check (`GATE-W2B`) |

---

## 11. Rollback & Recovery Plan

| Failure Scenario | Immediate Rollback / Recovery Action | Impact |
|---|---|---|
| **Worktree branch defect** | Fix or discard inside isolated `wave2a/*` worktree; `integration/wave1-remediation` (`b120d21`), `baseline/payos-phase1-3.5`, and `main` remain untouched. | Zero impact on Wave 1 baseline. |
| **Integration regression** | `git reset --hard b120d21bc3745c112cbb021b6c58a1e6fccf7a16` on `integration/wave2a-remediation` (or revert specific merge commit). | Restores signed-off Wave 1 state (`608` pass, `0` fail). |
| **OS `safeStorage` bridge failure** | Automatic fail-closed fallback to RAM-only grace (`FAIL_CLOSED_OFFLINE_SNAPSHOT_SEALER`) + kill switch `WORDNEST_DISABLE_OFFLINE_SEALER=1`. | Zero crash; online login unaffected. |
| **Crash mid-quarantine or mid-claim (`F8`)** | Startup replays `journal.json` deterministically: recovers incomplete copy, rolls back partial staging, or completes verified commits with zero silent overwrite. | Zero data loss. |
| **Paid asset gating defect** | Revert `W2A-S3` in local/staging ONLY. **HARD POLICY:** Never roll back `MR-01`/`MR-02` in production to re-expose paid exams publicly. | Protects commercial IP unconditionally. |

---

## 12. Unresolved Owner Decisions (Strictly Separated from Recommendations & Execution Authorization — `F13`)

> **Governance Boundary (`F13`):** Every item below is **UNRESOLVED / NOT APPROVED**. Technical recommendations reflect architect analysis only and MUST NOT be treated as finalized production constants or implementation authorization until explicitly confirmed in writing by the Project Owner.

| Decision ID | Topic | Options | Technical Recommendation *(Not Approved)* | Owner Decision Status | Execution Impact |
|---|---|---|---|---|---|
| **`D3`** | Paid Exam Asset & OTA Distribution Model | **Opt 1:** Worker + Private R2 online; free Desktop installer ships ONLY 2 free samples + covers; paid Desktop offline packs downloaded on-demand into per-user `users/<uidHash>/exam-packs/`, purged on logout/downgrade, server-graded online (`F12`).<br/>**Opt 2:** Bundle paid assets inside self-hosted/Desktop `src/server-data/`. | **Opt 1** — Closes public HTTP/GitHub Release/installer extraction leaks and trims installer `~200 MB`. | **OPEN — AWAITING OWNER APPROVAL** | Required before finalizing `W2A-S3` R2/installer policy |
| **`D6`** | Desktop Offline Auth Continuity TTLs (`F13`) | **Opt 1 (Dual-Tier):** `<D6_IDENTITY_TTL_MS> = 7d` (`min(verifiedAt+7d, tokenExpMs)`) + `<D6_PAID_GRACE_TTL_MS> = 72h` (`min(verifiedAt+72h, planExpiresAt)`) + `5m` RAM-only if sealer unavailable.<br/>**Opt 2:** Unified `7d`.<br/>**Opt 3:** Unified `14d`.<br/>*(Until owner approves, code keeps configurable runtime placeholders!)* | **Opt 1 (`7d` identity / `72h` paid grace)** — Balances offline FSRS travel study with bounded paid revocation exposure. | **OPEN — AWAITING OWNER APPROVAL** | Code stays configurable until owner approves final constants |
| **`D11`** | Async Pipe Transport (`F6`, `F7`) | **Opt `D11-A`:** Async one-time `stdio[0]` (`stdin` `'pipe'`) via `standalone-bootstrap.cjs` (currently `'ignore'` in `embedded-server.js:291`).<br/>**Opt `D11-B`:** Async one-time `stdio[3]` via `net.Socket({ fd: 3 })`.<br/>*(Both prohibit `process.env` in packaged prod.)* | **Opt `D11-A` (`stdio[0]` `stdin` pipe)** — Avoids Win32 `fd >= 3` CRT mapping risks while achieving identical zero-`process.env` isolation. | **OPEN — AWAITING OWNER APPROVAL** | Required before `W2A-S1` (`S1-2`, `S1-3`) |
| **`D12`** | Optional Post-Merge Hardening vs. Strictly Frozen Manifests | **Opt 1:** Keep `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts` 100% frozen during parallel Wave 2A; optionally approve single post-merge edit to `src/app/api/auth/profile/route.ts` (revoke offline snapshot on password change) & `next.config.ts:110-117`.<br/>**Opt 2:** Keep all 4 manifests AND `profile/route.ts` untouched. | **Opt 1** — Zero parallel merge risk with clean optional post-merge defense-in-depth. | **OPEN — AWAITING OWNER APPROVAL** | Post-merge integration only |
| **`D9`** *(Carried from W1)* | D1 Progress Payload Cap (`900 KB` Provisional) | Remains **`900 KB` provisional** pending Wrangler availability for `wrangler d1 export` test. | Defer empirical check to `GATE-W2B` pre-flight. | **OPEN — DEFERRED TO `GATE-W2B`** | Non-blocking for Wave 2A |

---

## 13. Unresolved Technical Assumptions & Explicit Residual Risks

### Unresolved Technical Assumptions (Verified Before `GATE-W2B`)
1. **Windows/macOS Async Pipe Bootstrap (`F6`, `F7`):** `standalone-bootstrap.cjs` async `stdin`/`fd 3` reading is locally verifiable on Linux (`Node v22.23.3`), but behavior under packaged Windows `ELECTRON_RUN_AS_NODE=1` and macOS `LSUIElement` Helper binary is an **unverified assumption** until tested on native runners.
2. **Next.js Standalone Module Caching (`standalone-bootstrap.cjs`):** Assumes `.next/standalone/server.js` runs in the same Node process context (sharing `globalThis[Symbol.for('wordnest.offlineSealerBootstrap')]`) rather than spawning a secondary worker process — MUST be verified empirically by `W2A-S1` against a real `npm run build` standalone server on Linux!
3. **Offline Paid Exam UX Trade-Off (`F12`):** Assumes learners accept that paid exams taken completely offline save their answers as `PendingGradingAttempt` and compute official scores + unlock explanations once reconnected to the Internet (necessary consequence of not shipping paid answer keys to user devices).

### Explicit Residual Risks
1. **Coordinated Full-Disk / VM Rollback Offline (`F1`):** Not cryptographically preventable without TPM NV monotonic counters; blast radius bounded by `D6` TTL, `tokenExpMs`, `planExpiresAt`, and immediate online Worker `401` revocation.
2. **Same-UID Memory Debugger (`C4`):** `ptrace`/memory inspection by same-UID malware is an accepted OS boundary.
3. **Legitimate Paying Owner Local Extraction (`D3`):** No kernel DRM claimed on user-owned machines.
4. **Offline Upstream Session Revocation Delay (`F4`, `F9`):** Local logout finishes `<= 3,500 ms` (`< 5,000 ms` deadline); upstream D1 revocation runs via bounded RAM-only retry (zero raw token on disk) or expires / revokes via Device Management.
5. **Deliberate Malicious Source Obfuscation (`F5`, `F11`):** 4-layer scanner catches accidental leaks, minified outputs, and common encodings, not arbitrary custom cryptography planted by a malicious committer.

---

## 14. Explicit Gates & Owner Approval Checkpoints

| Gate ID | Purpose | Entry Prerequisites | Required Action | Status |
|---|---|---|---|---|
| **`GATE-W2A-PLAN-V3`** *(Current)* | Independent review of Plan V3 (`F7`–`F13`) + separate owner decisions on `D3`, `D6`, `D11`, `D12` | `GATE-W1` `PASS` (`b120d21`) + V3 plan & changelog delivered | Independent reviewer verdict + Owner records decisions `D3`, `D6`, `D11`, `D12` | **PENDING REVIEW** |
| **`GATE-W2A-EXEC`** | Separate explicit authorization to create 3 isolated worktrees, run `npm ci`, and begin local-only Wave 2A implementation | `GATE-W2A-PLAN-V3` approved + external backup of `b120d21` verified | Separate written Project Owner authorization *(Plan approval alone does NOT authorize execution!)* | **NOT AUTHORIZED** |
| **`GATE-W2A-REVIEW`** | Independent strict read-only code review of all 3 completed Wave 2A branches | All 3 branches pass `tsc`, `lint`, and their verification suites | Independent review verdict | **NOT STARTED** |
| **`GATE-W2A-MERGE`** | Controlled local integration (`S1 → S2 → S3`) onto `integration/wave2a-remediation` + precision 4-layer scanner + Hard Gate V4 | `GATE-W2A-REVIEW` approved + owner merge authorization | Explicit owner authorization (local only; no merge to `main`, no push, no prod) | **NOT STARTED** |
| **`GATE-W2A-SIGN-OFF`** | Final verification & sign-off of Wave 2A local integration | `0` failures, Hard Gate V4 PASS, all `F1`–`F13` verification tests PASS | Owner signs off Wave 2A baseline | **NOT STARTED** |
| **`GATE-W2B`** *(Future)* | Controlled production ops (D1 migrations `0003`/`0004`, Private R2 provisioning & upload, Worker deploy, PayOS live secrets & `workers.dev` return URL, `D9` Wrangler check, native Win/Mac runner validation) | `GATE-W2A-SIGN-OFF` PASS | Separate explicit production authorization | **STRICTLY PROHIBITED** |
