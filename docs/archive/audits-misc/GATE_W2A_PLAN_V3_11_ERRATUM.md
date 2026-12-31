# WORDNEST — GATE-W2A IMPLEMENTATION PLAN V3.11 ERRATUM
## Schema Digest Non-Circularity, RFC 8785 (JCS) Canonicalization & Exact 15-Field Count

| Field | Value |
|---|---|
| **Document ID** | `docs/audits/GATE_W2A_PLAN_V3_11_ERRATUM.md` |
| **Document Type** | **Documentation-Only Erratum to V3.11** *(Preserves `V3.11` byte-for-byte; does NOT create `V3.12`)* |
| **Document Status** | **READY FOR CODEX INDEPENDENT REVIEW — NOT SELF-SIGNED** |
| **Execution Gate Status** | **`GATE-W2A-EXEC = NOT AUTHORIZED`** |
| **Canonical Baseline** | `integration/wave1-remediation` @ `b120d21bc3745c112cbb021b6c58a1e6fccf7a16` |
| **Target Plan (Preserved Byte-for-Byte)** | `docs/audits/GATE_W2A_IMPLEMENTATION_PLAN_V3_11.md` (`SHA-256: 655aef04b66531dc2ac83df2addfc8c3eb1e890840d847b958e7ca5a01f09150`) |
| **Related Preflight Addendum** | `docs/audits/GATE_W2A_PREFLIGHT_ADDENDUM.md` |
| **Date** | `2026-12-28` (ICT / UTC+7) |

---

## 1. Errata Summary (Resolving V3.11 §4.3 Schema Defects)

This erratum corrects two defects identified during independent preflight review of `docs/audits/GATE_W2A_IMPLEMENTATION_PLAN_V3_11.md` (`L27`, `L51`, `L98`, `L101`, `L110-147`) without modifying V3.11 itself:

1. **Remove Self-Referential `approvalArtifactDigest` from `DeploymentDurabilityProfileV1`:**
   - V3.11 `L117` placed `approvalArtifactDigest: string` inside `DeploymentDurabilityProfileV1` while V3.11 `L98`/`L101` defined `approvalArtifactDigest = SHA-256(canonicalJSON(DeploymentDurabilityProfileV1))`, creating a circular self-hash dependency.
   - **Correction:** `approvalArtifactDigest` is **removed from `DeploymentDurabilityProfileV1`**. It resides **exclusively** in the detached `ProfileApprovalEnvelopeV1` (V3.11 `L98`).
2. **Normative Canonicalization & Detached Signature Payload (RFC 8785 JCS):**
   - **Profile Digest (`approvalArtifactDigest` in `ProfileApprovalEnvelopeV1`):** Defined as lowercase-hex **`SHA-256`** computed over the **RFC 8785 (JCS — JSON Canonicalization Scheme)** canonical UTF-8 JSON bytes of the 15-field `DeploymentDurabilityProfileV1` object.
   - **Detached Envelope Signature Payload (`signatureBase64` in `ProfileApprovalEnvelopeV1`):** Computed and verified over the **RFC 8785 (JCS)** canonical UTF-8 JSON bytes of `ProfileApprovalEnvelopeV1` with the `signatureBase64` property **omitted**.
   - **Canonical Approval Identity:** Remains `(profileId, profileVersion, approvalArtifactDigest)` where `profileId` and `profileVersion` in `ProfileApprovalEnvelopeV1` MUST match `DeploymentDurabilityProfileV1` verbatim, and `approvalArtifactDigest` MUST equal `SHA-256(JCS(DeploymentDurabilityProfileV1))`.
3. **Correct Top-Level Field Count (`13` → `15`):**
   - V3.11 (`L27`, `L51`, `L110`) described `DeploymentDurabilityProfileV1` as a `"13-Field"` schema, whereas V3.11 `L112-146` actually declared `16` top-level properties.
   - **Correction:** With `approvalArtifactDigest` removed, `DeploymentDurabilityProfileV1` has **exactly `15` top-level fields**.

---

## 2. Normative 15-Field `DeploymentDurabilityProfileV1` Schema

```ts
interface DeploymentDurabilityProfileV1 {
  schemaVersion: 1;                                                                       // 1
  profileId: string;                                                                      // 2
  profileVersion: string;                                                                 // 3
  authorizedApprover: { id: string; role: 'PROJECT_OWNER' | 'RELEASE_SECURITY_AUTHORITY' }; // 4
  supportedAppBuildIdentity: { appVersion: string; gitCommitSha: string; binaryDigest: string }; // 5
  supportedOsKernelRange: { platform: 'linux'; minKernelSemver: string; maxKernelSemver: string }; // 6
  filesystemConstraints: { fsType: 'ext4' | 'xfs' | 'btrfs'; requiredFeatures: string[]; forbiddenFeatures: string[] }; // 7
  mountOptionAllowlist: string[];                                                         // 8
  mountOptionDenylist: string[];                                                          // 9
  storageDeviceAndMountTopologyConstraints: {
    requireLocalBlockDevice: boolean;
    allowBindMount: boolean;
    allowSymlinkInPath: boolean;
    allowedBlockMajorTypes: string[];
  };                                                                                      // 10
  encryptionAndDeviceMapperPolicy: {
    allowDmCryptLuks: boolean;
    allowLvmOrMdRaid: boolean;
    allowStackedFsEncryption: false;
  };                                                                                      // 11
  containerAndVirtualizationPolicy: {
    allowContainer: boolean;
    allowOverlayFs: false;
    allowVirtualizedDisk: boolean;
  };                                                                                      // 12
  qualificationExpiryAndRevocationPolicy: {
    expiresAtUtc: string;
    maxRevalidationIntervalMs: number;
    revocationSource: 'pinned_in_build' | 'signed_revocation_manifest';
  };                                                                                      // 13
  requiredRuntimeChecks: string[];                                                        // 14
  profileRevocationBehavior: 'immediate_invalidate_block_mutations';                      // 15
}
```

### Normative Detached `ProfileApprovalEnvelopeV1` Binding

```ts
interface ProfileApprovalEnvelopeV1 {
  schemaVersion: 1;
  profileId: string;              // Must equal profile.profileId
  profileVersion: string;         // Must equal profile.profileVersion
  approvalArtifactDigest: string; // Lowercase hex SHA-256(RFC 8785 JCS(DeploymentDurabilityProfileV1))
  approverId: string;             // Must equal profile.authorizedApprover.id
  approverRole: 'PROJECT_OWNER' | 'RELEASE_SECURITY_AUTHORITY'; // Must equal profile.authorizedApprover.role
  issuedAtUtc: string;            // ISO-8601 UTC
  expiresAtUtc: string;           // ISO-8601 UTC; must match profile.qualificationExpiryAndRevocationPolicy.expiresAtUtc
  signatureAlgorithm: string;     // Cryptographic signature algorithm (deferred to D13)
  signatureBase64: string;        // Signature over RFC 8785 JCS(ProfileApprovalEnvelopeV1 with signatureBase64 omitted)
}
```

---

## 3. Scope, Wave 2A Impact & Gate Notice

- **Validator & Unit Tests (`W2A-S2`, `F9B-PROFILE-01..24`):** Schema validation in `electron/durable-storage.js` MUST reject any `DeploymentDurabilityProfileV1` object that contains an embedded `approvalArtifactDigest` field (or misses any of the 15 required top-level fields) as `PROFILE_APPROVAL_INVALID` → `UNVERIFIED`.
- **Wave 2A Production Behavior Unchanged:** `D13` (signing PKI / binary attestation) remains **deferred**; production Electron bootstrap always instantiates fail-closed `UnimplementedApprovalVerifier`; **Level B remains `UNVERIFIED` on every platform throughout Wave 2A**; test-only DI remains strictly constrained by owner ruling **C-2** (unreachable when `NODE_ENV === 'production'` or `app.isPackaged === true`).
- **Review & Execution Status:** Prepared for **Codex independent review** (not self-signed). **`GATE-W2A-EXEC = NOT AUTHORIZED.`**
