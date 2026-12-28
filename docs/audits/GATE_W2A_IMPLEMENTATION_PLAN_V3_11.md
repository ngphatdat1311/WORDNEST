# WORDNEST — GATE-W2A IMPLEMENTATION PLAN V3.11
## Trusted Deployment Profile Approval, Explicit Storage-Stack Policy & Qualification State Machine

| Field | Value |
|---|---|
| **Document Version** | **V3.11** *(Targeted Remediation of 1 HIGH V3.10 Finding: Level B Trusted Profile Approval & Storage-Stack Qualification — All Passing V3.10 Architecture & `T-A`..`T-H` Preserved Unchanged)* |
| **Document Status** | **PLANNING ONLY — REMEDIATION DRAFT AWAITING SEPARATE INDEPENDENT REVIEW & OWNER APPROVAL** |
| **Execution Authorization** | **`GATE-W2A-EXEC` IS NOT AUTHORIZED** *(Plan approval NEVER implies execution authorization; no implementation, runtime qualification, or adversarial tests have been run)* |
| **Canonical Baseline Branch** | `integration/wave1-remediation` |
| **Canonical Baseline HEAD** | `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` |
| **Audit Lineage (Preserved Byte-for-Byte)** | `V1`–`V3.10` (`GATE_W2A_IMPLEMENTATION_PLAN*.md`) & all prior changelogs (`V2`–`V3.10`) |
| **Change Log** | `docs/audits/GATE_W2A_PLAN_V3_11_CHANGELOG.md` |
| **Role** | Principal Storage Reliability Architect + Independent Reviewer |
| **Date** | 2026-12-28 |

---

## 1. Executive Summary & Scope Boundaries

### 1.1 Mission & Honest Current-Architecture Verdict
Wave 1 (`integration/wave1-remediation`, `b120d21bc3745c112cbb021b6c58a1e6fccf7a16`) closed Web/Next.js account-switch purging, optimistic CAS sync, Worker quota SSOT, atomic coupon redemption, and TOEIC Part 6/timer hardening. **Wave 2A (`GATE-W2A`)** plans local Electron, offline auth, paid asset, and OTA hardening. **V3.11** resolves **one HIGH finding from V3.10** — without reopening `T-A`..`T-H` (`V3.10` Finding 1), `C1`, `C2`, `H1`, or the `67`-file ownership matrix:

- **V3.10 Finding Resolved (HIGH — Level B Could Be Enabled Without Trustworthy Profile Approval):** V3.10 §4.3 (`L129-171`) used `WORDNEST_DURABILITY_PROFILE=linux_qualified_v1` without proving that an authorized owner approved the profile, that the profile was untampered, or that the complete storage stack matches the approved profile.
- **V3.11 Core Corrections:**
  1. **Zero Fabrication & Explicit Wave 2A Availability Ruling:** Baseline `b120d21` does **NOT** implement a cryptographic profile-signing PKI, signed release binary verification, or hardware root of trust. **V3.11 does NOT invent or claim an existing signing infrastructure.** Consequently, **Level B (`LEVEL_B_QUALIFIED`) MUST REMAIN UNAVAILABLE (`UNVERIFIED`) throughout Wave 2A** until a separate owner-approved approval mechanism (new open decision **`D13`**) is explicitly approved and implemented!
  2. **Four Strictly Separated Gates:** (1) Profile Selection (`WORDNEST_DURABILITY_PROFILE` selects an ID ONLY — NEVER grants approval!), (2) Profile Approval Verification, (3) Runtime Environment Qualification, and (4) `S3` Transaction Commit Classification (`T-G`). Passing one gate NEVER implies passing another.
  3. **Concrete Target Schema & Storage-Stack Policy (`DeploymentDurabilityProfileV1`):** Specifies all 13 mandatory profile fields, exact per-filesystem constraints (`ext4`/`xfs`/`btrfs`), exact mount-option allowlist & denylist, fail-closed handling of unknown options, local block-backed topology inspection (explicitly acknowledging `major:minor` and `mountinfo` alone CANNOT prove the complete physical storage path or hardware cache flush behavior!), encryption/dm-crypt/bind/symlink/container/VM/quota rules, a **10-state Qualification Decision State Machine**, runtime revalidation & revocation rules with honest observability limits, and **24 planned tests (`F9B-PROFILE-01`..`24`)**.

### 1.2 Strict Scope Boundaries
- **In Scope:** Local-only Wave 2A architecture (`W2A-S1`, `W2A-S2`, `W2A-S3`, `67` disjoint files unchanged, Hard Gate V4).
- **Out of Scope (`GATE-W2B` / `GATE-P5` / Future `D13`):** Live Cloudflare Worker/D1/R2/PayOS changes, production deploys, public GitHub Releases, signed installers/PKI (`D13`), or edits to frozen manifests (`package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`).

---

## 2. Baseline Verification Evidence (`b120d21`)

| Verification Check | Observed Repository Evidence | Status |
|---|---|---|
| **Git & Lineage** | `integration/wave1-remediation` @ `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` (`0` modified tracked, `0` staged, `0` new worktrees); `V1`–`V3.10` & all prior changelogs preserved byte-for-byte | VERIFIED |
| **Profile-Signing PKI Presence Check** | Inspected `electron/`, `scripts/`, `package.json` on `b120d21`: **NO** cryptographic durability-profile signing infrastructure, compile-time pinned profile-approval public key, or signed binary attestation exists today. Therefore Level B MUST remain **`UNVERIFIED` / UNAVAILABLE** until separate owner decision **`D13`** is approved and implemented. | VERIFIED (ABSENT → FAIL CLOSED) |

---

## 3. Finding Remediation Matrix (`MR-*`, `F1`–`F13`, V3.7–V3.11 Revisions)

| Finding ID | Severity | V3.11 Planned Remediation Summary | Owner |
|---|---|---|---|
| **`MR-01`–`MR-03`, `MR-28`** | **Crit/High** | Paid assets → `src/server-data/exam-assets/` & Worker Private R2 (`private, no-store`); strip keys/Custom Bank + 4-layer scanner (`F5`, `F10`, `F11`); Web admin vs. Desktop entitled OTA. | **W2A-S3** |
| **`MR-04`, `PR-MED-5`, `MR-14`, `PR-MED-4`** | **Crit/High/Med** | Per-user `users/<uidHash>/` partitioning, `C1`/`C4` loopback `safeStorage` bridge, async pipe bootstrap (`F6`, `F7`), `await revokeOfflineAuthSession()`, SW `v3`, dual-directory quarantine (`F8`). | **W2A-S1 + W2A-S2** |
| **`F1`–`F13` + V3.7–V3.10 Preserved Core** | **Crit/High** | Rollback honesty (`F1`), quarantine & data-preserving logout (`F2`/`F3`), bounded logout (`F4`), 4-layer scanner (`F5`/`F10`/`F11`), async pipe (`F6`/`F7`), dual-dir quarantine (`F8`), durable pending grades (`F12`), unapproved `D6` (`F13`), byte caps (`32KB`/`4KB`/`512KB`/`4MB`/`1MB`/`16MB`+`8MB`), 7-step owned child stop, canonical `12`-store inventory `ST-01`..`ST-12`, unified 4-phase cleanup (Steps `1`–`20`), honest switch-sequence/anti-rollback bounds, immutable versioned manifests + non-sole-copy root pointer (`C1`), non-circular `S1`–`S5` (`C2`), separated `CLEANUP_RESOLVED` → `USER_B_MOUNT_PENDING` → `USER_B_MOUNTED` (`H1`), and **unchanged V3.10 unified mount transaction protocol `T-A`..`T-H`**. | **S1 / S2 / S3** |
| **V3.11 Finding (Trusted Profile Approval & Qualification Gate)** | **HIGH** | Defined non-fabricated profile approval model (explicitly marking Level B **UNAVAILABLE/`UNVERIFIED`** until separate owner-approved mechanism `D13` exists); separated 4 gates; specified 13-field `DeploymentDurabilityProfileV1`, exact FS/mount-option allowlist & denylist, storage-stack limits, 10-state Qualification Decision State Machine, runtime revalidation/revocation triggers & observability limits, and `F9B-PROFILE-01`..`24`. | **W2A-S2** |

---

## 4. Target Architecture, Trusted Profile Approval & 10-State Qualification Machine

### 4.1 Architecture Overview Diagram (4-Gate Approval/Qualification + Unchanged `T-A`..`T-H`)

```mermaid
flowchart TD
    subgraph OS["User Machine (Same-UID Boundary — C4)"]
        Keychain["OS Keyring: Win DPAPI / macOS Keychain / Linux Secret Service<br/>(Linux basic_text -> FAIL-CLOSED)"]
        subgraph Main["Electron Main Process (Electron ^43.0.0)"]
            Qual["4-Gate Durability Qualification State Machine (V3.11)<br/>Gate 1 Select (env selects ID ONLY, NEVER approves) -> Gate 2 Approval Verify (D13 UNIMPLEMENTED -> FAIL CLOSED)<br/>-> Gate 3 Runtime FS/Mount/Stack Inspection -> Gate 4 S3 Commit Classification (LEVEL_B_QUALIFIED ONLY)<br/>Wave 2A Default: ALL platforms UNVERIFIED (no auto-prune, no destructive migration, ambiguous -> Quarantine)"]
            Gate["Unified Cleanup + Mount State Machine (V3.8 F3/F4 + V3.9 H1 + V3.10 T-A..T-H UNCHANGED)<br/>Phases 1-4 (1-20): Freeze -> durable pending_exit -> stop child -> relaunch -> ST-01..09 -> CLEANUP_RESOLVED<br/>Phase 5 (21-24): AccountMountStateV1 via C1 engine (T-A..T-H); retry ONLY at T-A/clean T-B; T-C..T-E -> Quarantine"]
            Sealer["OfflineSnapshotSealer Loopback Server (C1)"]
            Quarantine["Dual-Directory Legacy Quarantine (F8)"]
            Recon["Single C1 Immutable-Manifest + Root-Pointer Engine (V3.9 C1/C2 + V3.10 T-A..T-H)<br/>Payloads: *.gen-G.id.json | Manifests: *-manifest.gen-G.id.json (NEVER overwritten)<br/>Root Pointer: *-root-pointer.json (NEVER sole copy; >=2 manifests retained)<br/>T-G / S3 Commit Point ONLY when state === LEVEL_B_QUALIFIED (UNAVAILABLE in Wave 2A w/o D13)"]
            IPC["Hardened IPC Allowlist (preload.js)"]
        end
        subgraph Child["Owned Next.js Child (POSIX detached:true own pgid | Win/Mac UNVERIFIED)"]
            Boot["electron/standalone-bootstrap.cjs (F6, F7)"]
            NextAPI["Next.js API Routes"]
        end
    end
    subgraph Cloud["Cloudflare Edge (Remote — Non-Blocking)"]
        Worker["wordnest-d1-api Worker"] --> D1[("D1")] & R2[("Private R2")]
    end
    Keychain <--> Sealer
    Qual --> Recon & Gate
    Main -->|One-time async pipe| Boot --> NextAPI <--> Worker
    IPC <--> Gate <--> Recon & Quarantine
```

### 4.2 Unchanged V3.10 Unified Mount Transaction Protocol (`T-A`..`T-H` Preserved)

- **V3.10 §4.2 (`L83-121`) is preserved byte-for-byte in semantics:** `AccountMountStateV1` uses the exact same `C1` immutable payload (`account-mount-state.gen-<G>.<mountAttemptId>.json`) + immutable manifest (`mount-manifest.gen-<G>.<mountAttemptId>.json`) + non-sole-copy root pointer (`mount-root-pointer.json`) engine across `T-A`..`T-H` (`T-A`/clean `T-B` retry eligible; `T-C`/`T-D`/`T-E`/unverified `T-F` unconditional `C1` quarantine; `switchAttemptId` + `mountAttemptId` preserved; never delete immutable candidates to enable retry; bounded retry `max 3` never bypasses `C1` quarantine).
- **Single Cross-Reference Clarification:** Milestone `T-G` (`PLATFORM_COMMIT_POINT_ESTABLISHED`) is reachable **ONLY** when the V3.11 Qualification Decision State Machine (§4.5) is in state **`LEVEL_B_QUALIFIED`** (which remains **UNAVAILABLE / `UNVERIFIED` in Wave 2A** until separate owner decision `D13` establishes a trustworthy approval mechanism).

### 4.3 Trusted Profile Approval Model & Explicit Deployment Profile Schema (`D13` Prerequisite)

- **Honest Trust-Model Ruling (ZERO Fabricated Security):**
  - On `b120d21`, **NO** profile-signing PKI, offline owner signing key, compile-time pinned verification key, or signed binary attestation exists.
  - Under the same-UID Electron threat model (`C4`), neither an environment variable (`WORDNEST_DURABILITY_PROFILE`) nor an unsigned local file in `userData` can prove authorized owner approval or resist local modification.
  - **Mandatory Wave 2A Consequence:** Because a trustworthy approval mechanism is NOT yet implemented in the current architecture, **Gate 2 (`Profile Approval Verification`) MUST fail closed to `UNVERIFIED` in Wave 2A, keeping `LEVEL_B_QUALIFIED` UNAVAILABLE until a separate owner-approved mechanism (`D13`) is designed, approved, and implemented!** Wave 2A code (`electron/durable-storage.js`) implements ONLY the verification interface, schema validator, 10-state fail-closed machine, and mock/injected verifier tests (`F9B-PROFILE-01..24`) — shipping with a fail-closed default `UnimplementedApprovalVerifier` returning `{ approved: false, reason: 'APPROVAL_MECHANISM_NOT_IMPLEMENTED' }`!
- **Target Trusted Approval Model (Gated Behind Separate Owner Decision `D13`):**
  - **Authorized Approver:** Explicitly designated `PROJECT_OWNER` or `RELEASE_SECURITY_AUTHORITY` role (listed in an immutable build-pinned approver registry — never end-user/runtime configurable).
  - **Approval Artifact & Canonical Identity:** An immutable `DeploymentDurabilityProfileV1` JSON document paired with a detached `ProfileApprovalEnvelopeV1` containing `{ schemaVersion, profileId, profileVersion, approvalArtifactDigest, approverId, approverRole, issuedAtUtc, expiresAtUtc, signatureAlgorithm, signatureBase64 }` whose canonical identity is `(profileId, profileVersion, approvalArtifactDigest)` where `approvalArtifactDigest = SHA-256(canonicalJSON(DeploymentDurabilityProfileV1))`.
  - **Verification & Tamper-Resistance Requirements (Required Before `D13` Can Enable Level B):**
    1. Application binary itself must be code-signed/integrity-protected (so a same-UID attacker cannot replace the embedded verification key), AND the verification public key + approver allowlist must be compile-time pinned inside read-only packaged assets.
    2. Verifier recomputes `SHA-256(canonicalJSON(profile))`, verifies `approvalArtifactDigest`, checks cryptographic signature against the pinned public key, verifies `approverRole` is allowlisted, checks exact `supportedAppBuildIdentity` match, checks `nowUtc < expiresAtUtc`, and checks the profile is NOT present in the build-pinned or signed revocation registry.
    3. **Env Var Rule:** `WORDNEST_DURABILITY_PROFILE` may ONLY select a candidate `profileId` string for lookup; it **NEVER** supplies profile fields, **NEVER** grants approval, and **NEVER** bypasses verification!
    4. Any missing, malformed, modified, expired, revoked, or unrecognized approval artifact → **`UNVERIFIED`** (fail closed).
  - **Versioning, Expiry, Revocation & Change Control:** Every change to any field requires a brand-new immutable `profileVersion` and fresh owner approval artifact; approvals carry mandatory bounded `expiresAtUtc`; revocation occurs via pinned revocation list in updates or signed revocation record; revoked/expired profiles immediately invalidate Level B.
- **Four Strictly Separated Gates (Passing One NEVER Implies Passing Another):**
  1. **Gate 1 — Profile Selection:** Reads candidate `profileId` (env/config) → `PROFILE_SELECTED_UNVERIFIED`.
  2. **Gate 2 — Profile Approval Verification:** Validates approval artifact integrity, approver, build identity, expiry, revocation → `PROFILE_APPROVED` *(fails closed in Wave 2A without `D13`!)*.
  3. **Gate 3 — Runtime Environment Qualification:** Inspects actual OS/kernel, canonical path, mount/FS/options, storage-stack topology, and dir-`fsync` probe against the approved profile → `LEVEL_B_QUALIFIED`.
  4. **Gate 4 — `S3` Transaction Commit Classification (`T-G`):** Permitted **ONLY** while state `=== LEVEL_B_QUALIFIED` and revalidation is current.
- **Explicit 13-Field `DeploymentDurabilityProfileV1` Schema:**
  ```ts
  interface DeploymentDurabilityProfileV1 {
    schemaVersion: 1;
    profileId: string;                              // 1. Canonical profile identifier
    profileVersion: string;                         // 1. Immutable semver/monotone version
    authorizedApprover: { id: string; role: 'PROJECT_OWNER' | 'RELEASE_SECURITY_AUTHORITY' }; // 2. Approver identity/role
    approvalArtifactDigest: string;                 // 3. Expected SHA-256 over canonical profile body
    supportedAppBuildIdentity: { appVersion: string; gitCommitSha: string; binaryDigest: string }; // 4. Build identity
    supportedOsKernelRange: { platform: 'linux'; minKernelSemver: string; maxKernelSemver: string }; // 5. OS/kernel range
    filesystemConstraints: { fsType: 'ext4' | 'xfs' | 'btrfs'; requiredFeatures: string[]; forbiddenFeatures: string[] }; // 6. FS constraints
    mountOptionAllowlist: string[];                 // 7. Exact allowlisted mount options (unknown -> FAIL CLOSED)
    mountOptionDenylist: string[];                  // 7. Explicitly forbidden mount options
    storageDeviceAndMountTopologyConstraints: {
      requireLocalBlockDevice: boolean;
      allowBindMount: boolean;
      allowSymlinkInPath: boolean;
      allowedBlockMajorTypes: string[];             // e.g., nvme/sd/vd only when explicitly vetted
    };                                              // 8. Device & mount topology constraints
    encryptionAndDeviceMapperPolicy: {
      allowDmCryptLuks: boolean;
      allowLvmOrMdRaid: boolean;
      allowStackedFsEncryption: false;              // ecryptfs/gocryptfs ALWAYS false
    };                                              // 9. Encryption/dm policy
    containerAndVirtualizationPolicy: {
      allowContainer: boolean;
      allowOverlayFs: false;                        // overlayfs ALWAYS false
      allowVirtualizedDisk: boolean;
    };                                              // 10. Container/VM policy
    qualificationExpiryAndRevocationPolicy: {
      expiresAtUtc: string;                         // Mandatory ISO-8601 expiry
      maxRevalidationIntervalMs: number;
      revocationSource: 'pinned_in_build' | 'signed_revocation_manifest';
    };                                              // 11. Expiry & revocation policy
    requiredRuntimeChecks: string[];                // 12. Mandatory Gate 3 check IDs
    profileRevocationBehavior: 'immediate_invalidate_block_mutations'; // 13. Revocation behavior
  }
  ```

### 4.4 Exact Filesystem & Storage-Stack Policy (Gate 3 — Never Relying on FS Name Alone)

- **Three Qualification Levels Preserved (`A` ≠ `B` ≠ `C`, NEVER Equated):** Level A (`PLATFORM_CONTRACT_DOCUMENTED` = default `UNVERIFIED`), Level B (`RUNTIME_ENVIRONMENT_QUALIFIED` = requires Gate 1 + Gate 2 `D13` Approval + Gate 3 Inspection), Level C (`HARDWARE_POWER_LOSS_VERIFIED` = external physical power-cut validation ONLY; `hardwarePowerLossVerified` is ALWAYS `false` in runtime code!).
- **Exact Supported Filesystem Profiles & Constraints (ONLY When Authorized by an Approved `D13` Profile):**
  - **`ext4`:** Local block-backed; journal enabled (`has_journal`); `data=ordered` or `data=journal`; barriers enabled.
  - **`xfs`:** Local block-backed; CRC/v5 metadata; barriers enabled.
  - **`btrfs`:** Local block-backed; non-degraded single/healthy profile; barriers enabled; `treelog` enabled.
  - **Filesystem Name Alone NEVER Qualifies:** Every option, mount source, block backing, and topology constraint MUST also match the approved profile!
- **Exact Conservative Mount-Option Allowlist (Tokens Permitted ONLY When Also Listed in the Approved Profile):**
  - `rw`, `relatime`, `noatime`, `strictatime`, `nodev`, `nosuid`, `noexec`, `data=ordered`, `data=journal`, `barrier=1`, `errors=remount-ro`, `errors=panic`, `attr2`, `inode64`, `seclabel`, `usrquota`, `grpquota`, `prjquota`.
- **Exact Mount-Option Denylist (ALWAYS Fail Closed → `UNVERIFIED`):**
  - `ro`, `nobarrier`, `barrier=0`, `data=writeback`, `norecovery`, `noload`, `nolog`, `notreelog`, `lazytime`, `async`, `nobarriers`, `user_xattr`-bypassed unsafe overrides, or any `LD_PRELOAD`/`eatmydata` detection.
- **Unknown Mount Options:** **ANY** mount option not present in the approved profile's `mountOptionAllowlist` → **FAIL CLOSED (`RUNTIME_QUALIFICATION_FAILED` → `UNVERIFIED`)**!
- **Storage-Stack & Topology Rules (Explicitly Documenting Inspection Limits):**
  - **Local Block-Backed Evidence:** Resolve `fs.realpathSync(storageDir)` → parse `/proc/self/mountinfo` (longest mount prefix) → cross-check `stat.dev` (`major:minor`) → inspect `/sys/dev/block/<major>:<minor>/` backing device & slave/holder tree. **Explicit Limitation:** `major:minor` and `mountinfo` alone do **NOT** prove the complete physical storage path (drive firmware write cache, SATA/NVMe FUA compliance, RAID/HBA battery cache, SAN, or hypervisor host cache remain unobservable from userspace!). If the storage stack cannot be established → **`UNVERIFIED`**!
  - **Device-Mapper / LUKS / Encryption / Stacked Volumes:** Stacked/FUSE encryption (`ecryptfs`, `gocryptfs`, `encfs`) → **ALWAYS `UNVERIFIED`**. Block-level `dm-crypt`/`LUKS`/`LVM`/`mdraid` (`dm-*`/`md*`) → **`UNVERIFIED`** unless explicitly permitted by the approved profile AND every underlying slave block device matches the profile's topology constraints (still NEVER proves Level C!).
  - **Bind Mounts & Symlinks:** Symlinks canonicalized via `realpathSync` first; bind mounts (`mountinfo` root `!= '/'`) require BOTH the bind mount AND underlying real source mount to pass; any escape or unresolvable source → **`UNVERIFIED`**.
  - **Containers, VMs, Overlay & Network Storage:** `overlay`/`overlayfs`/`aufs`/`fuse-overlayfs`, `fuse*`, `nfs`/`nfs4`/`cifs`/`smb3`/`ceph`/`glusterfs`/`9p`/`virtiofs`, `tmpfs`/`ramfs`, `vfat`/`exfat`/`ntfs`/`ntfs3` → **ALWAYS `UNVERIFIED`**. Detected container (`/.dockerenv`, `/proc/1/cgroup`, mount namespace) or VM hypervisor (`/sys/class/dmi/id`, `systemd-detect-virt`) outside the approved profile's `containerAndVirtualizationPolicy` → **`UNVERIFIED`**.
  - **Quotas & Storage Exhaustion:** `usrquota`/`grpquota`/`prjquota` flagged in evidence (`hasQuotaOptions`); `EDQUOT` handled identically to `ENOSPC`.
  - **Runtime FS/Device Changes:** Immediately transition to `QUALIFICATION_INVALIDATED` (`UNVERIFIED`)!

### 4.5 10-State Qualification Decision State Machine & Runtime Revalidation / Revocation

- **All 10 Explicit States & Allowed Transitions (ONLY `LEVEL_B_QUALIFIED` Authorizes Linux `S3` / `T-G`!):**

| State | Entry Condition / Evidence | Allowed Outgoing Transitions | Effective Durability Mode |
|---|---|---|---|
| **1. `PROFILE_NOT_SELECTED`** | Default startup when no `profileId` is selected | → `PROFILE_SELECTED_UNVERIFIED` (valid `profileId` string provided) | **`UNVERIFIED`** |
| **2. `PROFILE_SELECTED_UNVERIFIED`** | Candidate `profileId` selected (env/config — NEVER grants approval!) | → `PROFILE_APPROVED` (Gate 2 passes) \| → `PROFILE_APPROVAL_INVALID` (missing/malformed/tampered/unrecognized/version/build mismatch/no `D13` verifier) \| → `QUALIFICATION_EXPIRED` \| → `QUALIFICATION_REVOKED` | **`UNVERIFIED`** |
| **3. `PROFILE_APPROVAL_INVALID`** | Gate 2 failed (including Wave 2A default `APPROVAL_MECHANISM_NOT_IMPLEMENTED`) | Terminal for session (new process boot + valid `D13` approval required) | **`UNVERIFIED`** |
| **4. `PROFILE_APPROVED`** | Gate 2 passed (`D13` approval artifact cryptographically verified, build/version/approver valid, not expired/revoked) | → `RUNTIME_QUALIFICATION_PENDING` (start Gate 3 inspection) \| → `QUALIFICATION_EXPIRED` \| → `QUALIFICATION_REVOKED` \| → `QUALIFICATION_INVALIDATED` | **`UNVERIFIED`** *(Gate 2 ≠ Gate 3!)* |
| **5. `RUNTIME_QUALIFICATION_PENDING`** | Gate 3 inspecting OS/kernel, canonical path, mountinfo, FS/options, topology, dir-`fsync` probe | → `LEVEL_B_QUALIFIED` (ALL Gate 3 checks pass) \| → `RUNTIME_QUALIFICATION_FAILED` (any check fails/unknown) \| → `QUALIFICATION_INVALIDATED` | **`UNVERIFIED`** |
| **6. `RUNTIME_QUALIFICATION_FAILED`** | Any Gate 3 check failed/unknown (FS, mount option, stack, container/VM, probe error) | Terminal until environment fixed & fresh Gate 1–3 cycle passes | **`UNVERIFIED`** |
| **7. `LEVEL_B_QUALIFIED`** | Gate 1 + Gate 2 (`D13`) + Gate 3 ALL passed & current | → `QUALIFICATION_EXPIRED` \| → `QUALIFICATION_REVOKED` \| → `QUALIFICATION_INVALIDATED` | **Linux `S3` Software Contract (`T-G`) ONLY** *(Level C still `false`!)* |
| **8. `QUALIFICATION_EXPIRED`** | `nowUtc >= expiresAtUtc` OR monotonic revalidation window elapsed (`> maxRevalidationIntervalMs`) | Block next durable mutation; re-enter Gate 2 only if fresh non-expired artifact installed | **`UNVERIFIED`** |
| **9. `QUALIFICATION_REVOKED`** | Profile ID/version/digest appears in revocation registry | Terminal; block next durable mutation immediately | **`UNVERIFIED`** |
| **10. `QUALIFICATION_INVALIDATED`** | Any of the 8 runtime invalidation triggers below fired OR detection/revalidation became unavailable | Block next durable mutation; preserve candidates; require full Gate 2+3 requalification (no silent downgrade!) | **`UNVERIFIED`** |

- **Any Ambiguity Across States `1`–`6`, `8`–`10`:** Always `UNVERIFIED`; preserve immutable candidates byte-for-byte; quarantine ambiguous commits; disable automatic pruning, compaction, and destructive migration; **ZERO silent downgrade** to a weaker durability contract!
- **8 Mandatory Runtime Invalidation & Revocation Triggers + Honest Observability Limits:**
  1. Canonical path changes (`realpathSync` hash mismatch);
  2. Device ID (`stat.dev`) or `mountId` changes;
  3. Filesystem type or mount options change (re-reading `/proc/self/mountinfo`);
  4. OS/kernel (`os.release()`) or application build identity changes;
  5. Selected profile version changes;
  6. Approval artifact file stat/digest changes (re-hashing artifact);
  7. Expiry (`expiresAtUtc` / revalidation interval) or revocation registry update;
  8. Observable container/VM/storage topology changes (`/sys/dev/block` slaves/holders, namespace/DMI markers).
  - **Detection Mechanism & Unavailable-Detection Rule:** Revalidated before durable mutations when `maxRevalidationIntervalMs` elapses or file/mount probes indicate change. If ANY detection source (`/proc/self/mountinfo`, `/sys/dev/block`, approval artifact read, clock/revocation check) is unreadable or unavailable → **FAIL CLOSED immediately (`QUALIFICATION_INVALIDATED` → `UNVERIFIED`)**, blocking the next durable mutation!
  - **Honest Observability Disclaimer:** Userspace application code **CANNOT continuously detect** live hypervisor host storage migrations, drive firmware cache toggles, RAID/SAN battery failure, or kernel-transparent block-layer reconfigurations! That is why Level B NEVER equals Level C.
- **Diagnostic-Only Evidence (`RuntimeDurabilityQualificationV1`, ZERO PII/Secrets, ZERO Circular Proof):** Extends V3.10 §4.3 schema with `qualificationState` (1 of 10 states above), `approvalProfileId`, `approvalProfileVersion`, `approvalArtifactDigest`, `approvalVerified: boolean`, `hardwarePowerLossVerified: false` (ALWAYS `false`!), and `canonicalPathHash` (SHA-256 ONLY — zero raw paths, usernames, emails, or secrets).

---

## 5. Detailed Workstreams & Task Breakdown (Unchanged `67`-File Disjoint Ownership Matrix)

- **`W2A-S1` (`10` files: `4` existing + `6` new):** `electron/{main.js,embedded-server.js,offline-sealer-bridge.js,standalone-bootstrap.cjs}`, `src/lib/auth/{auth-storage.server.ts,offline-sealer-client.server.ts}`, `src/app/api/auth/logout/route.ts` *(optional w/ `D12`: `profile/route.ts`)*, `tests/{electron-offline-sealer-bridge,offline-auth-bridge-e2e,auth-logout-revocation}.test.ts`.
- **`W2A-S2` (`17` files: `12` existing + `5` new):** `electron/{partition-state-machine.js,legacy-quarantine.js,durable-storage.js,secret-store.js,backup-vault.js,ipc-storage.js,ipc-exams.js,preload.js}`, `src/types/window.d.ts`, `src/lib/storage-adapter.ts`, `src/components/shell/useCloudAuthSync.ts`, `public/sw.js`, `tests/{security-account-isolation,fix27-sw-http-cache-media,electron-account-isolation,electron-legacy-quarantine,electron-ipc-security}.test.ts`.
  - *V3.11 Alignment:* `durable-storage.js` implements the 10-state Qualification Decision State Machine, `DeploymentDurabilityProfileV1` validator, fail-closed `UnimplementedApprovalVerifier` (keeping Level B `UNVERIFIED` until `D13`), and injectable verifier hook for `F9B-PROFILE-01..24`. Zero new source files!
- **`W2A-S3` (`40` files: `21` existing + `19` new + paid asset relocation):** Paid assets (`MR-01`–`MR-03`, `MR-28`, `D3`), 4-layer scanner (`F5`, `F10`, `F11`), `src/lib/offline-pending-grades.ts`, Hard Gate V4.
- **Frozen (`0` edits):** `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`.
- **Zero-Overlap Proof:** `S1 ∩ S2 = ∅`, `S1 ∩ S3 = ∅`, `S2 ∩ S3 = ∅`, `(S1 ∪ S2 ∪ S3) ∩ Frozen4 = ∅`. Total = **`67` disjoint files** (unchanged).

---

## 6. Dependency Graph & Safe Parallelization Plan

- 3 isolated Git worktrees from `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` + independent `npm ci` inside each worktree (ONLY after separate `GATE-W2A-EXEC` authorization).
- Local integration order: **`S1 → S2 → S3`** onto `integration/wave2a-remediation` (never `main`), verifying: (1) `S1+S2` Phases 1–5 cleanup + `T-A`..`T-H` mount transactions (`F9A-MOUNT-TXN-01..12`, `F9A-MOUNT-01..05, 07..12`, `F9A-ORD-01..15`, `F9A-SEQ-01..08`, `F9A-ST-01..10`); (2) `S2+S3` 10-state profile/qualification gate + manifest/durability suites (`F9B-PROFILE-01..24`, `F9B-QUAL-01..14`, `F9B-MANIFEST-01..12`, `F9B-DURABILITY-01..12`, `F9B-ENOSPC-01..16`, `F9B-JB-01..22`); (3) `npm run build && node scripts/verify-client-bundle-clean.mjs` (`scannedChunkCount > 0`) + **Hard Gate V4** + `scripts/verify-toeic-validity.mjs`.

---

## 7. Updated Adversarial Test Matrices & Counts *(Planned Only — NOT Executed)*

### Test ID Summary & Updated Counts (`24` New V3.11 Named Tests + All Preserved Prior Suites)
- **V3.11 Trusted Profile Approval & 10-State Qualification:** `F9B-PROFILE-01`..`F9B-PROFILE-24` (**`24` new planned tests**, using injectable mock approval verifiers in unit tests while production Wave 2A defaults fail-closed to `UNVERIFIED` without `D13`!).
- **Explicit Cross-Reference Alignment:** V3.10 `F9B-QUAL-01..14` and `F9A-MOUNT-TXN-07` remain preserved and now explicitly require Gate 2 (`PROFILE_APPROVED`) + Gate 3 (`LEVEL_B_QUALIFIED`) before enabling Linux `S3` / `T-G`.
- **Preserved Prior Suites:** `F9A-MOUNT-TXN-01..12` (`12`), `F9B-QUAL-01..14` (`14`), `F9B-MANIFEST-01..12` (`12`), `F9B-DURABILITY-01..12` (`12`), `F9A-MOUNT-01..05, 07..12` (`11`), `F9B-DUR-01, 02, 04..08` (`7`), `F9B-JB-01..22` (`22`), `F9B-ENOSPC-01..16` (`16`), `F9A-ORD-01..15` (`15`), `F9A-SEQ-01..08` (`8`), `F9B-V7D-01..04, 07..10` (`8`), `F9A-CP-01..06` (`6`), `F9A-ST-01..10` (`10`), `F9A-PCJ-01..14` (`14`), `F9B-V6A-1..13` (`13`), `F9B-V6B-2..15` (`14`), `F9A-V6-1..14` (`14`), `F8-V5-1..10` (`10`), `W2A-S1`/`W2A-S3`, Hard Gate V4.

### 7.1 V3.11 Trusted Profile Approval & Qualification Tests (`F9B-PROFILE-01`..`F9B-PROFILE-24`)

| ID | Scenario | Expected State & Fail-Closed Proof |
|---|---|---|
| **F9B-PROFILE-01** | `WORDNEST_DURABILITY_PROFILE` env var set alone without valid approval artifact | Stays `PROFILE_APPROVAL_INVALID` → **`UNVERIFIED`**; env var alone NEVER enables Level B |
| **F9B-PROFILE-02** | Missing approval artifact (or Wave 2A default `UnimplementedApprovalVerifier`) | `PROFILE_APPROVAL_INVALID` → **`UNVERIFIED`** (fail closed) |
| **F9B-PROFILE-03** | Malformed JSON / missing required field in approval artifact | `PROFILE_APPROVAL_INVALID` → **`UNVERIFIED`** |
| **F9B-PROFILE-04** | Modified/tampered profile body or mismatched `approvalArtifactDigest` / signature | `PROFILE_APPROVAL_INVALID` → **`UNVERIFIED`** |
| **F9B-PROFILE-05** | Unrecognized approver ID or non-allowlisted role | `PROFILE_APPROVAL_INVALID` → **`UNVERIFIED`** |
| **F9B-PROFILE-06** | Expired approval (`nowUtc >= expiresAtUtc`) | `QUALIFICATION_EXPIRED` → **`UNVERIFIED`** |
| **F9B-PROFILE-07** | Revoked approval (present in revocation list) | `QUALIFICATION_REVOKED` → invalidates Level B → **`UNVERIFIED`** |
| **F9B-PROFILE-08** | Profile version mismatch between selection/envelope and profile body | `PROFILE_APPROVAL_INVALID` → **`UNVERIFIED`** |
| **F9B-PROFILE-09** | `supportedAppBuildIdentity` mismatch (app version / commit / binary digest) | `PROFILE_APPROVAL_INVALID` → **`UNVERIFIED`** |
| **F9B-PROFILE-10** | Running OS or Linux kernel outside `supportedOsKernelRange` | `RUNTIME_QUALIFICATION_FAILED` → **`UNVERIFIED`** |
| **F9B-PROFILE-11** | Unknown filesystem type or mount option outside `mountOptionAllowlist` (or in denylist) | `RUNTIME_QUALIFICATION_FAILED` → **`UNVERIFIED`** |
| **F9B-PROFILE-12** | Device-mapper / LUKS / stacked encryption outside approved profile policy | `RUNTIME_QUALIFICATION_FAILED` → **`UNVERIFIED`** |
| **F9B-PROFILE-13** | Container / overlay / VM topology outside approved profile policy | `RUNTIME_QUALIFICATION_FAILED` → **`UNVERIFIED`** |
| **F9B-PROFILE-14** | Runtime storage topology / device / mount / path change mid-session | Transitions `LEVEL_B_QUALIFIED` → `QUALIFICATION_INVALIDATED` (`UNVERIFIED`) |
| **F9B-PROFILE-15** | Qualification expiry occurs during process lifetime | Transitions → `QUALIFICATION_EXPIRED`; blocks next durable mutation |
| **F9B-PROFILE-16** | Profile revocation occurs during process lifetime | Transitions → `QUALIFICATION_REVOKED`; blocks next durable mutation immediately |
| **F9B-PROFILE-17** | Revalidation / detection source (`/proc/self/mountinfo`, artifact read, revocation check) unavailable | Transitions → `QUALIFICATION_INVALIDATED` (`UNVERIFIED`); fails closed |
| **F9B-PROFILE-18** | Qualification evidence PII & secret scan | Proves ZERO raw paths, usernames, emails, tokens, or secrets in `RuntimeDurabilityQualificationV1` |
| **F9B-PROFILE-19** | Level B vs. Level C boundary check | Even when mock-verified `LEVEL_B_QUALIFIED`, `hardwarePowerLossVerified === false` ALWAYS |
| **F9B-PROFILE-20** | Automatic pruning & destructive migration guard under any non-`LEVEL_B_QUALIFIED` state | `autoPrunePreviousGen === false`, `autoCompact === false`, destructive legacy migration blocked |
| **F9B-PROFILE-21** | Valid Gate 1 selection + Gate 2 mock approval, but Gate 3 runtime check fails | `RUNTIME_QUALIFICATION_FAILED` → proves profile selection/approval CANNOT bypass runtime qualification |
| **F9B-PROFILE-22** | Clean Gate 3 local `ext4` filesystem, but Gate 2 approval missing/invalid | `PROFILE_APPROVAL_INVALID` → proves runtime-qualified FS CANNOT bypass profile approval |
| **F9B-PROFILE-23** | Approval artifact file replaced on disk mid-session | Digest/stat change triggers `QUALIFICATION_INVALIDATED`, invalidating cached qualification |
| **F9B-PROFILE-24** | Unknown approval state + interrupted commit | Classified **`UNVERIFIED`** and triggers **`C1` QUARANTINE**, preserving all immutable candidates |

---

## 8. Rollback, Unresolved Decisions, Platform Limitations & Approval Gates

- **Rollback & Recovery:** Safe branch/worktree rollback to `b120d21bc3745c112cbb021b6c58a1e6fccf7a16`; fail-closed quarantine on any ambiguous commit under `UNVERIFIED` (which includes ALL platforms in Wave 2A without `D13`), `T-C`/`T-D`/`T-E`, missing/corrupt root pointer, conflicting immutable manifests, `ENOSPC` in `MAY_HAVE_APPLIED`/`APPLIED_DURABILITY_UNCONFIRMED`/`OUTCOME_UNKNOWN`, unconfirmed child exit, failed `ST-01`..`ST-09`, or detectable sequence/digest/store contradiction; audited manual recovery logged to `recovery-audit.jsonl`.
- **Unresolved Owner Decisions (ALL Remain `OPEN — AWAITING OWNER APPROVAL` — `F13`):**
  - **`D3`** (Worker + Private R2 + per-user Desktop packs, Rec: Opt 1)
  - **`D6`** (`<D6_IDENTITY_TTL_MS>` / `<D6_PAID_GRACE_TTL_MS>`, Rec: Opt 1 `7d`/`72h`, configurable in code)
  - **`D11`** (Async pipe transport, Rec: `D11-A` `stdio[0]` `stdin` pipe)
  - **`D12`** (Frozen manifests vs. optional post-merge polish, Rec: Opt 1)
  - **`D9`** (`900 KB` provisional, deferred to `GATE-W2B`)
  - **`D13` *(New in V3.11 — OPEN / UNAPPROVED)*:** Trusted Level B Profile Approval & Signing Mechanism (offline owner signing key + compile-time pinned public key + signed binary attestation). **Until `D13` is separately approved and implemented, Level B remains UNAVAILABLE (`UNVERIFIED`) in Wave 2A.**
- **Platform Limitations & Residual Risks:**
  1. **Level B Unavailable in Wave 2A:** Without `D13`, ALL platforms (Linux, Windows, macOS) run in fail-closed **`UNVERIFIED`** mode (`autoCompact=false`, `autoPrunePreviousGen=false`, destructive migration disabled, ambiguous commits quarantine).
  2. **Userspace Observability & Level C Gap:** `major:minor` and `/proc/self/mountinfo` alone cannot prove physical drive cache honoring, RAID/SAN controller behavior, live hypervisor storage migration, or sudden power-loss survival (Level C).
  3. **Coordinated Full-Disk / VM Snapshot Rollback** remains locally undetectable without TPM monotonic counters or a remote witness.
  4. **Windows/macOS Native Durability (`F_FULLFSYNC` / dir-`fsync`), Child-Tree Termination, Relaunch Lock Handoff, Packaged Async Pipe (`F6`/`F7`)**, `statfs` non-atomicity/quotas, and live Cloudflare Private R2 Range 206 streaming (`D3`, `GATE-W2B`) remain **`UNVERIFIED`**.
- **Explicit Approval Gates:**
  - **`GATE-W2A-PLAN-V3.11`** *(Current)*: **REMEDIATION DRAFT — AWAITING SEPARATE INDEPENDENT FINAL REVIEW** + owner decisions `D3`, `D6`, `D11`, `D12` *(and `D13` if Level B is ever desired post-Wave 2A; Wave 2A itself runs safely in `UNVERIFIED` mode without `D13`)*.
  - **`GATE-W2A-EXEC`**: **NOT AUTHORIZED** *(requires separate written owner authorization after independent plan approval)*.
  - **`GATE-W2A-REVIEW` → `GATE-W2A-MERGE` → `GATE-W2A-SIGN-OFF` → `GATE-W2B`**: **NOT STARTED / STRICTLY PROHIBITED**.
