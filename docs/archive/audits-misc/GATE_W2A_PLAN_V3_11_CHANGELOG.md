# WORDNEST — GATE-W2A IMPLEMENTATION PLAN V3.11 CHANGELOG

| Field | Value |
|---|---|
| **From / To** | `docs/audits/GATE_W2A_IMPLEMENTATION_PLAN_V3_10.md` → `docs/audits/GATE_W2A_IMPLEMENTATION_PLAN_V3_11.md` |
| **Canonical Baseline** | `integration/wave1-remediation` @ `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` |
| **Mode** | **STRICT DOCUMENT-ONLY TARGETED REMEDIATION** *(Zero source/test/config/schema/Git/worktree/production/secret changes)* |
| **Execution Authorization** | **`GATE-W2A-EXEC` REMAINS NOT AUTHORIZED** *(Remediation draft awaiting separate independent final review & owner approval)* |
| **Audit Lineage Preserved** | `V1`–`V3.10` plans & all prior changelogs (`V2`–`V3.10`) preserved byte-for-byte |
| **Date** | 2026-12-28 |

---

## 1. V3.11 Targeted Remediation Matrix (1 HIGH Finding Resolved)

| Finding | Exact V3.10 Defect Locations | V3.11 Concrete Correction | Exact V3.11 Sections & Line References | Mandatory New Test IDs & Exact Line References |
|---|---|---|---|---|
| **HIGH — Level B Could Be Enabled Without Trustworthy Profile Approval** | V3.10 §4.3 (`L129-146`, `L149-171`) and §7.2 (`F9B-QUAL-01..14`, `L226-239`) used `WORDNEST_DURABILITY_PROFILE=linux_qualified_v1` without proving authorized owner approval, artifact integrity/tamper resistance, or complete storage-stack compliance. | 1. **Honest Availability Ruling (Zero Fabrication):** Verified on `b120d21` that no profile-signing PKI or signed binary attestation exists; therefore **Level B (`LEVEL_B_QUALIFIED`) MUST REMAIN UNAVAILABLE (`UNVERIFIED`) in Wave 2A** via a fail-closed `UnimplementedApprovalVerifier` until separate owner decision **`D13`** approves and implements a trustworthy signing/pinning mechanism.<br/>2. **4 Separated Gates & 13-Field `DeploymentDurabilityProfileV1`:** Strictly separated Gate 1 (Profile Selection — env var selects ID ONLY, NEVER approves), Gate 2 (Profile Approval Verification), Gate 3 (Runtime Environment Qualification), and Gate 4 (`S3`/`T-G` Commit Classification).<br/>3. **Exact Storage-Stack Policy:** Defined per-FS constraints (`ext4`/`xfs`/`btrfs`), exact mount-option allowlist & denylist, unknown-option fail-closed rejection, local block-backed inspection limits (explicitly stating `major:minor` and `mountinfo` alone CANNOT prove the complete physical storage path or hardware cache flushes), encryption/dm-crypt/bind/symlink/container/VM/quota rules.<br/>4. **10-State Qualification Decision State Machine & Runtime Revalidation/Revocation:** Defined all 10 explicit states, every allowed transition, all 8 runtime invalidation triggers, fail-closed unavailable-detection handling, and honest userspace observability limits. | §1.1 (`L23-28`), §2 (`L40`), §3 (`L51`), §4.1 (`L65`), §4.2 (`L85-88`), §4.3 (`L90-147`), §4.4 (`L149-168`), §4.5 (`L170-201`), §5 (`L207`), §6 (`L217`), §7.1 (`L228-255`), §8 (`L261-277`) | **`F9B-PROFILE-01`..`F9B-PROFILE-24`** (`24` new planned tests, `L232-255`; uses injectable mock approval verifiers in tests while Wave 2A defaults fail-closed to `UNVERIFIED` without `D13`) |

---

## 2. Preserved Scope, Unchanged Ownership Matrix & Remaining Limitations

| Dimension | V3.10 State | V3.11 State |
|---|---|---|
| **V3.10 Unified Mount Transaction Protocol (`T-A`..`T-H`)** | Defined in V3.10 §4.2 (`L83-121`) | **Preserved UNCHANGED** (§4.2 `L85-88`; single cross-reference clarifies `T-G` requires `LEVEL_B_QUALIFIED`) |
| **Prior Findings (`F1`–`F13`, V3.7–V3.10 Core)** | Remediated across V2–V3.10 | **100% preserved intact** (§3 `L48-50`) |
| **Prior Test Suites** | V3.10 `26` tests + V3.9/V3.8/V3.7/V3.6/V3.5/S1/S3/Hard Gate V4 | **All preserved intact** (`F9B-QUAL-01..14` & `F9A-MOUNT-TXN-07` cross-referenced to require Gate 2 `PROFILE_APPROVED` + Gate 3 `LEVEL_B_QUALIFIED`). Plus **`24` new planned tests (`F9B-PROFILE-01..24`)**. **Planned only — NOT executed.** |
| **File Ownership Matrix** | `67` disjoint files (`W2A-S1`: `10` / `W2A-S2`: `17` / `W2A-S3`: `40`; `0` overlap) | **100% UNCHANGED** (`67` disjoint files, `0` new source files, `0` overlap — §5 `L203-212`) |
| **Frozen Build/Manifest Files** | `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts` | **100% FROZEN / UNTOUCHED** (§1.2 `L31`, §5 `L209`) |
| **Unresolved Owner Decisions** | `D3`, `D6`, `D11`, `D12`, `D9` = `OPEN / UNAPPROVED` | **Remain `OPEN / UNAPPROVED` + New `D13` (Trusted Level B Profile Approval Mechanism = `OPEN / UNAPPROVED`; Level B unavailable in Wave 2A without `D13`)** (§8 `L262-268`) |
| **Remaining Limitations** | Level C gap, generic Linux/Win/Mac `UNVERIFIED`, full-disk rollback | **Explicitly preserved + added:** Level B unavailable in Wave 2A without `D13`; `major:minor`/`mountinfo` cannot prove physical storage path; userspace cannot continuously detect hypervisor/firmware/RAID changes (§4.4 `L161`, §4.5 `L199`, §8 `L269-273`). |
| **Execution Gate** | `GATE-W2A-EXEC` = `NOT AUTHORIZED` | **Remains `NOT AUTHORIZED`** (Header `L8`, §8 `L276`) |
| **Prior Lineage (`V1`–`V3.10` & Changelogs)** | Preserved | **Preserved byte-for-byte untouched** |
