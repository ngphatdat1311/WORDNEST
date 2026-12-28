'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const UID_HASH_RE = /^[a-f0-9]{16,64}$/;

// Shared in-process active partition registry keyed by resolved userDataDir
// so ipc-storage.js and ipc-exams.js stay synchronized without modifying electron/main.js.
const activePartitionRegistry = new Map();

function normalizeRootKey(dir) {
  const resolved = path.resolve(String(dir || ''));
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isValidUidHash(uidHash) {
  return typeof uidHash === 'string' && UID_HASH_RE.test(uidHash);
}

function deriveUserPartitionHash(userId) {
  const clean = typeof userId === 'string' ? userId.trim() : '';
  if (!clean) {
    throw new Error('Invalid userId for partition derivation');
  }
  return crypto.createHash('sha256').update(clean, 'utf8').digest('hex');
}

function resolveUserPartitionDir(userDataDir, uidHash) {
  if (!isValidUidHash(uidHash)) {
    throw new Error('Invalid uidHash format');
  }
  const baseUsersDir = path.resolve(userDataDir, 'users');
  const targetDir = path.resolve(baseUsersDir, uidHash);
  const rel = path.relative(baseUsersDir, targetDir);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.includes(path.sep)) {
    throw new Error('Partition path escape rejected');
  }
  return targetDir;
}

function setActivePartitionUidHash(userDataDir, uidHash) {
  const key = normalizeRootKey(userDataDir);
  if (uidHash === null || uidHash === undefined) {
    activePartitionRegistry.set(key, null);
    return null;
  }
  if (!isValidUidHash(uidHash)) {
    throw new Error('Invalid uidHash format');
  }
  activePartitionRegistry.set(key, uidHash);
  return uidHash;
}

function getActivePartitionUidHash(userDataDir) {
  const key = normalizeRootKey(userDataDir);
  return activePartitionRegistry.has(key) ? activePartitionRegistry.get(key) : null;
}

function sanitizeStorageKey(key) {
  const safe = String(key || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return safe || 'wordnest-store';
}

function isValidJsonObjectString(raw) {
  if (typeof raw !== 'string' || raw.trim().length < 2) return false;
  try {
    const parsed = JSON.parse(raw);
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
  } catch {
    return false;
  }
}

function getLocalDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fsyncDirSync(dir) {
  if (process.platform === 'win32') return;
  let dirFd = null;
  try {
    dirFd = fs.openSync(dir, 'r');
    fs.fsyncSync(dirFd);
  } catch {
    // Ignore on filesystems that do not support directory fsync
  } finally {
    if (dirFd !== null) {
      try {
        fs.closeSync(dirFd);
      } catch {
        // Ignore
      }
    }
  }
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function writeFileAtomicallyNoPrevSync(filePath, content) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  const fd = fs.openSync(tmpPath, 'w', 0o600);
  try {
    fs.writeFileSync(fd, content, 'utf8');
    try {
      fs.fsyncSync(fd);
    } catch {
      // Some virtual/network filesystems do not support fsync
    }
  } finally {
    fs.closeSync(fd);
  }
  try {
    fs.renameSync(tmpPath, filePath);
    fsyncDirSync(dir);
  } catch {
    fs.writeFileSync(filePath, content, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore temp cleanup
    }
  }
}

function atomicWriteSync(filePath, content) {
  // Keep a previous-good shadow copy (.prev) atomically before replacing the primary file
  if (fs.existsSync(filePath)) {
    try {
      const prevContent = fs.readFileSync(filePath, 'utf8');
      if (isValidJsonObjectString(prevContent)) {
        writeFileAtomicallyNoPrevSync(`${filePath}.prev`, prevContent);
      }
    } catch {
      // Best-effort shadow backup
    }
  }
  writeFileAtomicallyNoPrevSync(filePath, content);
}

/* ═══════════════════════════════════════════════════════════════════════════════
 * V3.11 + ERRATUM + RULING C-2:
 * RFC 8785 (JCS) Canonicalization, 15-Field DeploymentDurabilityProfileV1,
 * Detached ProfileApprovalEnvelopeV1, Fail-Closed UnimplementedApprovalVerifier,
 * and 10-State Qualification Decision State Machine.
 * ═══════════════════════════════════════════════════════════════════════════════ */

const QUALIFICATION_STATES = Object.freeze({
  PROFILE_NOT_SELECTED: 'PROFILE_NOT_SELECTED',
  PROFILE_SELECTED_UNVERIFIED: 'PROFILE_SELECTED_UNVERIFIED',
  PROFILE_APPROVAL_INVALID: 'PROFILE_APPROVAL_INVALID',
  PROFILE_APPROVED: 'PROFILE_APPROVED',
  RUNTIME_QUALIFICATION_PENDING: 'RUNTIME_QUALIFICATION_PENDING',
  RUNTIME_QUALIFICATION_FAILED: 'RUNTIME_QUALIFICATION_FAILED',
  LEVEL_B_QUALIFIED: 'LEVEL_B_QUALIFIED',
  QUALIFICATION_EXPIRED: 'QUALIFICATION_EXPIRED',
  QUALIFICATION_REVOKED: 'QUALIFICATION_REVOKED',
  QUALIFICATION_INVALIDATED: 'QUALIFICATION_INVALIDATED',
});

const AUTHORIZED_APPROVER_ROLES = new Set([
  'PROJECT_OWNER',
  'RELEASE_SECURITY_AUTHORITY',
]);

const SUPPORTED_FS_TYPES = new Set(['ext4', 'xfs', 'btrfs']);

const CONSERVATIVE_MOUNT_OPTION_ALLOWLIST = new Set([
  'rw',
  'relatime',
  'noatime',
  'strictatime',
  'nodev',
  'nosuid',
  'noexec',
  'data=ordered',
  'data=journal',
  'barrier=1',
  'errors=remount-ro',
  'errors=panic',
  'attr2',
  'inode64',
  'seclabel',
  'usrquota',
  'grpquota',
  'prjquota',
]);

const MOUNT_OPTION_DENYLIST = new Set([
  'ro',
  'nobarrier',
  'barrier=0',
  'data=writeback',
  'norecovery',
  'noload',
  'nolog',
  'notreelog',
  'lazytime',
  'async',
  'nobarriers',
]);

const FORBIDDEN_FS_TYPES = new Set([
  'overlay',
  'overlayfs',
  'aufs',
  'fuse-overlayfs',
  'fuse',
  'fuseblk',
  'nfs',
  'nfs4',
  'cifs',
  'smb3',
  'ceph',
  'glusterfs',
  '9p',
  'virtiofs',
  'tmpfs',
  'ramfs',
  'vfat',
  'exfat',
  'ntfs',
  'ntfs3',
  'ecryptfs',
  'gocryptfs',
  'encfs',
]);

const PROFILE_V1_TOP_LEVEL_FIELDS = Object.freeze([
  'schemaVersion',
  'profileId',
  'profileVersion',
  'authorizedApprover',
  'supportedAppBuildIdentity',
  'supportedOsKernelRange',
  'filesystemConstraints',
  'mountOptionAllowlist',
  'mountOptionDenylist',
  'storageDeviceAndMountTopologyConstraints',
  'encryptionAndDeviceMapperPolicy',
  'containerAndVirtualizationPolicy',
  'qualificationExpiryAndRevocationPolicy',
  'requiredRuntimeChecks',
  'profileRevocationBehavior',
]);

/**
 * RFC 8785 (JCS) deterministic JSON canonicalization.
 */
function canonicalizeJcs(value, seen = new Set()) {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'boolean') return value ? 'true' : 'false';
  if (t === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Non-finite numbers are not valid in RFC 8785 JCS');
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (t === 'string') return JSON.stringify(value);
  if (t !== 'object') {
    throw new Error(`Unsupported value type in RFC 8785 JCS: ${t}`);
  }
  if (seen.has(value)) {
    throw new Error('Circular reference in RFC 8785 JCS');
  }
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      const items = value.map((item) =>
        item === undefined ? 'null' : canonicalizeJcs(item, seen)
      );
      return `[${items.join(',')}]`;
    }
    // Sort keys by UTF-16 code unit order per RFC 8785 §3.2.3
    const keys = Object.keys(value)
      .filter((k) => value[k] !== undefined)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const props = keys.map((k) => `${JSON.stringify(k)}:${canonicalizeJcs(value[k], seen)}`);
    return `{${props.join(',')}}`;
  } finally {
    seen.delete(value);
  }
}

function computeProfileDigest(profile) {
  const canonical = canonicalizeJcs(profile);
  return crypto.createHash('sha256').update(Buffer.from(canonical, 'utf8')).digest('hex');
}

function computeEnvelopeSigningPayload(envelope) {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw new Error('Envelope must be a plain object');
  }
  const clone = { ...envelope };
  delete clone.signatureBase64;
  return Buffer.from(canonicalizeJcs(clone), 'utf8');
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isStringArray(v) {
  return Array.isArray(v) && v.every((item) => typeof item === 'string' && item.trim().length > 0);
}

function isValidIsoUtcString(v) {
  if (!isNonEmptyString(v)) return false;
  const ms = Date.parse(v);
  return Number.isFinite(ms);
}

function parseKernelSemver(raw) {
  const m = String(raw || '').trim().match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3] || 0)];
}

function compareSemverTuple(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return 0;
}

/**
 * Validates the normative 15-field DeploymentDurabilityProfileV1 schema (V3.11 Erratum).
 * Explicitly rejects any self-referential embedded `approvalArtifactDigest` field.
 */
function validateDeploymentDurabilityProfileV1(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    return { ok: false, reason: 'PROFILE_MALFORMED' };
  }
  if (Object.prototype.hasOwnProperty.call(profile, 'approvalArtifactDigest')) {
    return { ok: false, reason: 'SELF_REFERENTIAL_DIGEST_FORBIDDEN' };
  }
  const keys = Object.keys(profile);
  if (keys.length !== PROFILE_V1_TOP_LEVEL_FIELDS.length) {
    return { ok: false, reason: 'PROFILE_FIELD_COUNT_MISMATCH' };
  }
  for (const field of PROFILE_V1_TOP_LEVEL_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(profile, field)) {
      return { ok: false, reason: `PROFILE_MISSING_FIELD:${field}` };
    }
  }

  if (profile.schemaVersion !== 1) {
    return { ok: false, reason: 'PROFILE_SCHEMA_VERSION_INVALID' };
  }
  if (!isNonEmptyString(profile.profileId) || !isNonEmptyString(profile.profileVersion)) {
    return { ok: false, reason: 'PROFILE_IDENTITY_INVALID' };
  }

  const approver = profile.authorizedApprover;
  if (
    !approver ||
    typeof approver !== 'object' ||
    !isNonEmptyString(approver.id) ||
    !AUTHORIZED_APPROVER_ROLES.has(approver.role)
  ) {
    return { ok: false, reason: 'APPROVER_INVALID' };
  }

  const build = profile.supportedAppBuildIdentity;
  if (
    !build ||
    typeof build !== 'object' ||
    !isNonEmptyString(build.appVersion) ||
    !isNonEmptyString(build.gitCommitSha) ||
    !isNonEmptyString(build.binaryDigest)
  ) {
    return { ok: false, reason: 'BUILD_IDENTITY_SCHEMA_INVALID' };
  }

  const osRange = profile.supportedOsKernelRange;
  if (
    !osRange ||
    typeof osRange !== 'object' ||
    osRange.platform !== 'linux' ||
    !parseKernelSemver(osRange.minKernelSemver) ||
    !parseKernelSemver(osRange.maxKernelSemver)
  ) {
    return { ok: false, reason: 'OS_KERNEL_RANGE_INVALID' };
  }

  const fsConstraints = profile.filesystemConstraints;
  if (
    !fsConstraints ||
    typeof fsConstraints !== 'object' ||
    !SUPPORTED_FS_TYPES.has(fsConstraints.fsType) ||
    !Array.isArray(fsConstraints.requiredFeatures) ||
    !Array.isArray(fsConstraints.forbiddenFeatures)
  ) {
    return { ok: false, reason: 'FS_CONSTRAINTS_INVALID' };
  }

  if (!isStringArray(profile.mountOptionAllowlist) || profile.mountOptionAllowlist.length === 0) {
    return { ok: false, reason: 'MOUNT_ALLOWLIST_INVALID' };
  }
  if (!Array.isArray(profile.mountOptionDenylist)) {
    return { ok: false, reason: 'MOUNT_DENYLIST_INVALID' };
  }
  for (const opt of profile.mountOptionAllowlist) {
    if (!CONSERVATIVE_MOUNT_OPTION_ALLOWLIST.has(opt) || MOUNT_OPTION_DENYLIST.has(opt)) {
      return { ok: false, reason: `UNSAFE_ALLOWLIST_OPTION:${opt}` };
    }
  }

  const topo = profile.storageDeviceAndMountTopologyConstraints;
  if (
    !topo ||
    typeof topo !== 'object' ||
    typeof topo.requireLocalBlockDevice !== 'boolean' ||
    typeof topo.allowBindMount !== 'boolean' ||
    typeof topo.allowSymlinkInPath !== 'boolean' ||
    !isStringArray(topo.allowedBlockMajorTypes)
  ) {
    return { ok: false, reason: 'TOPOLOGY_POLICY_INVALID' };
  }

  const enc = profile.encryptionAndDeviceMapperPolicy;
  if (
    !enc ||
    typeof enc !== 'object' ||
    typeof enc.allowDmCryptLuks !== 'boolean' ||
    typeof enc.allowLvmOrMdRaid !== 'boolean' ||
    enc.allowStackedFsEncryption !== false
  ) {
    return { ok: false, reason: 'ENCRYPTION_POLICY_INVALID' };
  }

  const cont = profile.containerAndVirtualizationPolicy;
  if (
    !cont ||
    typeof cont !== 'object' ||
    typeof cont.allowContainer !== 'boolean' ||
    cont.allowOverlayFs !== false ||
    typeof cont.allowVirtualizedDisk !== 'boolean'
  ) {
    return { ok: false, reason: 'CONTAINER_POLICY_INVALID' };
  }

  const expiry = profile.qualificationExpiryAndRevocationPolicy;
  if (
    !expiry ||
    typeof expiry !== 'object' ||
    !isValidIsoUtcString(expiry.expiresAtUtc) ||
    typeof expiry.maxRevalidationIntervalMs !== 'number' ||
    !Number.isFinite(expiry.maxRevalidationIntervalMs) ||
    expiry.maxRevalidationIntervalMs <= 0 ||
    (expiry.revocationSource !== 'pinned_in_build' &&
      expiry.revocationSource !== 'signed_revocation_manifest')
  ) {
    return { ok: false, reason: 'EXPIRY_REVOCATION_POLICY_INVALID' };
  }

  if (!isStringArray(profile.requiredRuntimeChecks) || profile.requiredRuntimeChecks.length === 0) {
    return { ok: false, reason: 'REQUIRED_RUNTIME_CHECKS_INVALID' };
  }
  if (profile.profileRevocationBehavior !== 'immediate_invalidate_block_mutations') {
    return { ok: false, reason: 'REVOCATION_BEHAVIOR_INVALID' };
  }

  return { ok: true };
}

/**
 * Validates the detached ProfileApprovalEnvelopeV1 against DeploymentDurabilityProfileV1.
 */
function validateProfileApprovalEnvelopeV1(envelope, profile) {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    return { ok: false, reason: 'ENVELOPE_MALFORMED' };
  }
  if (envelope.schemaVersion !== 1) {
    return { ok: false, reason: 'ENVELOPE_SCHEMA_VERSION_INVALID' };
  }
  if (envelope.profileId !== profile.profileId) {
    return { ok: false, reason: 'PROFILE_ID_MISMATCH' };
  }
  if (envelope.profileVersion !== profile.profileVersion) {
    return { ok: false, reason: 'PROFILE_VERSION_MISMATCH' };
  }
  if (
    typeof envelope.approvalArtifactDigest !== 'string' ||
    !/^[a-f0-9]{64}$/.test(envelope.approvalArtifactDigest)
  ) {
    return { ok: false, reason: 'APPROVAL_DIGEST_MALFORMED' };
  }
  const computedDigest = computeProfileDigest(profile);
  if (envelope.approvalArtifactDigest !== computedDigest) {
    return { ok: false, reason: 'APPROVAL_DIGEST_MISMATCH' };
  }
  if (
    !isNonEmptyString(envelope.approverId) ||
    envelope.approverId !== profile.authorizedApprover.id ||
    !AUTHORIZED_APPROVER_ROLES.has(envelope.approverRole) ||
    envelope.approverRole !== profile.authorizedApprover.role
  ) {
    return { ok: false, reason: 'APPROVER_MISMATCH' };
  }
  if (!isValidIsoUtcString(envelope.issuedAtUtc) || !isValidIsoUtcString(envelope.expiresAtUtc)) {
    return { ok: false, reason: 'ENVELOPE_TIMESTAMPS_INVALID' };
  }
  if (envelope.expiresAtUtc !== profile.qualificationExpiryAndRevocationPolicy.expiresAtUtc) {
    return { ok: false, reason: 'EXPIRY_MISMATCH' };
  }
  if (!isNonEmptyString(envelope.signatureAlgorithm) || !isNonEmptyString(envelope.signatureBase64)) {
    return { ok: false, reason: 'SIGNATURE_FIELDS_INVALID' };
  }
  return { ok: true, computedDigest };
}

/**
 * Fail-closed Wave 2A default approval verifier (D13 is deferred post-Wave 2A).
 */
class UnimplementedApprovalVerifier {
  verify() {
    return {
      approved: false,
      reason: 'APPROVAL_MECHANISM_NOT_IMPLEMENTED',
    };
  }
}

/**
 * Owner Ruling C-2: Test-only DI MUST be unreachable in production or packaged Electron builds.
 */
function isProductionOrPackagedRuntime(opts = {}) {
  if (process.env.NODE_ENV === 'production') return true;
  if (opts.isPackaged === true) return true;
  if (opts.app && opts.app.isPackaged === true) return true;
  if (process.versions && process.versions.electron) {
    try {
      const electronMod = require('electron');
      if (electronMod && electronMod.app && electronMod.app.isPackaged === true) {
        return true;
      }
    } catch {
      // Ignore if electron module unavailable
    }
  }
  return false;
}

function hashCanonicalPath(rawPath) {
  return crypto.createHash('sha256').update(String(rawPath || ''), 'utf8').digest('hex');
}

function isRevoked(revocationList, { profileId, profileVersion, approvalArtifactDigest }) {
  if (!Array.isArray(revocationList) || revocationList.length === 0) return false;
  for (const entry of revocationList) {
    if (!entry) continue;
    if (typeof entry === 'string') {
      if (entry === profileId || entry === approvalArtifactDigest) return true;
    } else if (typeof entry === 'object') {
      if (entry.approvalArtifactDigest && entry.approvalArtifactDigest === approvalArtifactDigest) {
        return true;
      }
      if (
        entry.profileId === profileId &&
        (!entry.profileVersion || entry.profileVersion === profileVersion)
      ) {
        return true;
      }
    }
  }
  return false;
}

function createDurabilityQualificationMachine(options = {}) {
  const productionLocked = isProductionOrPackagedRuntime(options);
  const defaultVerifier = new UnimplementedApprovalVerifier();
  // Ruling C-2: In production or packaged Electron builds, injected test verifiers are unreachable
  // and silently forced to fail-closed UnimplementedApprovalVerifier.
  const approvalVerifier =
    !productionLocked &&
    options.approvalVerifier &&
    typeof options.approvalVerifier.verify === 'function'
      ? options.approvalVerifier
      : defaultVerifier;
  const diRejectedByProductionGuard = Boolean(
    productionLocked && options.approvalVerifier && !(options.approvalVerifier instanceof UnimplementedApprovalVerifier)
  );

  let state = QUALIFICATION_STATES.PROFILE_NOT_SELECTED;
  let selectedProfileId = null;
  let approvedProfile = null;
  let approvedEnvelope = null;
  let approvalDigest = null;
  let approvalVerified = false;
  let reason = diRejectedByProductionGuard
    ? 'PRODUCTION_DI_BLOCKED'
    : 'NO_PROFILE_SELECTED';
  let baselineSnapshot = null;
  let lastValidatedMs = null;
  let hasQuotaOptions = false;
  let canonicalPathHash = hashCanonicalPath(options.storageDir || '');

  function getEffectivePolicy() {
    const isLevelB = state === QUALIFICATION_STATES.LEVEL_B_QUALIFIED;
    return {
      qualificationState: state,
      durabilityMode: isLevelB ? 'LEVEL_B_QUALIFIED' : 'UNVERIFIED',
      canClassifyS3Commit: isLevelB,
      hardwarePowerLossVerified: false, // Level B NEVER equals Level C!
      autoPrunePreviousGen: isLevelB,
      autoCompact: isLevelB,
      allowDestructiveMigration: isLevelB,
      quarantineAmbiguousCommits: !isLevelB,
      mutationsBlocked:
        state === QUALIFICATION_STATES.QUALIFICATION_EXPIRED ||
        state === QUALIFICATION_STATES.QUALIFICATION_REVOKED ||
        state === QUALIFICATION_STATES.QUALIFICATION_INVALIDATED,
    };
  }

  function getEvidence() {
    const policy = getEffectivePolicy();
    return {
      schemaVersion: 1,
      qualificationState: state,
      durabilityMode: policy.durabilityMode,
      approvalProfileId: selectedProfileId || approvedProfile?.profileId || null,
      approvalProfileVersion: approvedProfile?.profileVersion || null,
      approvalArtifactDigest: approvalDigest || null,
      approvalVerified: Boolean(approvalVerified && state === QUALIFICATION_STATES.LEVEL_B_QUALIFIED),
      hardwarePowerLossVerified: false,
      canonicalPathHash,
      hasQuotaOptions,
      reason,
      autoPrunePreviousGen: policy.autoPrunePreviousGen,
      autoCompact: policy.autoCompact,
      allowDestructiveMigration: policy.allowDestructiveMigration,
    };
  }

  function selectProfile(candidateProfileId) {
    const id =
      candidateProfileId !== undefined
        ? String(candidateProfileId || '').trim()
        : String(process.env.WORDNEST_DURABILITY_PROFILE || '').trim();
    if (!id) {
      state = QUALIFICATION_STATES.PROFILE_NOT_SELECTED;
      selectedProfileId = null;
      approvalVerified = false;
      reason = 'NO_PROFILE_SELECTED';
      return getEvidence();
    }
    selectedProfileId = id;
    approvalVerified = false;
    approvedProfile = null;
    approvedEnvelope = null;
    approvalDigest = null;
    state = QUALIFICATION_STATES.PROFILE_SELECTED_UNVERIFIED;
    reason = 'PROFILE_SELECTED_AWAITING_APPROVAL';
    return getEvidence();
  }

  function verifyApproval({
    profile,
    envelope,
    currentBuildIdentity,
    revocationList = [],
    allowedApproverIds = null,
    nowMs = Date.now(),
  } = {}) {
    if (
      state !== QUALIFICATION_STATES.PROFILE_SELECTED_UNVERIFIED &&
      state !== QUALIFICATION_STATES.QUALIFICATION_EXPIRED
    ) {
      if (selectedProfileId === null && profile && isNonEmptyString(profile.profileId)) {
        selectProfile(profile.profileId);
      } else if (state !== QUALIFICATION_STATES.PROFILE_SELECTED_UNVERIFIED) {
        state = QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID;
        approvalVerified = false;
        reason = 'INVALID_STATE_FOR_GATE2';
        return getEvidence();
      }
    }

    if (!profile || !envelope) {
      state = QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID;
      approvalVerified = false;
      reason = 'APPROVAL_ARTIFACT_MISSING';
      return getEvidence();
    }

    const profileCheck = validateDeploymentDurabilityProfileV1(profile);
    if (!profileCheck.ok) {
      state = QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID;
      approvalVerified = false;
      reason = profileCheck.reason;
      return getEvidence();
    }

    if (selectedProfileId && profile.profileId !== selectedProfileId) {
      state = QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID;
      approvalVerified = false;
      reason = 'SELECTED_PROFILE_ID_MISMATCH';
      return getEvidence();
    }

    const envCheck = validateProfileApprovalEnvelopeV1(envelope, profile);
    if (!envCheck.ok) {
      state = QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID;
      approvalVerified = false;
      reason = envCheck.reason;
      return getEvidence();
    }

    if (Array.isArray(allowedApproverIds) && !allowedApproverIds.includes(envelope.approverId)) {
      state = QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID;
      approvalVerified = false;
      reason = 'UNRECOGNIZED_APPROVER_ID';
      return getEvidence();
    }

    if (currentBuildIdentity) {
      const expected = profile.supportedAppBuildIdentity;
      if (
        currentBuildIdentity.appVersion !== expected.appVersion ||
        currentBuildIdentity.gitCommitSha !== expected.gitCommitSha ||
        currentBuildIdentity.binaryDigest !== expected.binaryDigest
      ) {
        state = QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID;
        approvalVerified = false;
        reason = 'APP_BUILD_IDENTITY_MISMATCH';
        return getEvidence();
      }
    }

    if (
      isRevoked(revocationList, {
        profileId: profile.profileId,
        profileVersion: profile.profileVersion,
        approvalArtifactDigest: envCheck.computedDigest,
      })
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_REVOKED;
      approvalVerified = false;
      reason = 'PROFILE_REVOKED';
      return getEvidence();
    }

    const expiresAtMs = Date.parse(envelope.expiresAtUtc);
    if (!Number.isFinite(nowMs) || nowMs >= expiresAtMs) {
      state = QUALIFICATION_STATES.QUALIFICATION_EXPIRED;
      approvalVerified = false;
      reason = 'APPROVAL_EXPIRED';
      return getEvidence();
    }

    let verifierResult;
    try {
      const signingPayload = computeEnvelopeSigningPayload(envelope);
      verifierResult = approvalVerifier.verify({
        profile,
        envelope,
        canonicalProfileDigest: envCheck.computedDigest,
        signingPayload,
      });
    } catch {
      verifierResult = { approved: false, reason: 'VERIFIER_EXCEPTION' };
    }

    if (!verifierResult || verifierResult.approved !== true) {
      state = QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID;
      approvalVerified = false;
      reason = verifierResult?.reason || 'SIGNATURE_VERIFICATION_FAILED';
      return getEvidence();
    }

    approvedProfile = profile;
    approvedEnvelope = envelope;
    approvalDigest = envCheck.computedDigest;
    approvalVerified = true;
    state = QUALIFICATION_STATES.PROFILE_APPROVED;
    reason = 'PROFILE_APPROVED_AWAITING_RUNTIME_QUALIFICATION';
    return getEvidence();
  }

  function qualifyRuntime(runtimeSnapshot = {}) {
    if (state !== QUALIFICATION_STATES.PROFILE_APPROVED || !approvedProfile) {
      // Gate 3 CANNOT bypass Gate 2!
      if (state === QUALIFICATION_STATES.PROFILE_NOT_SELECTED) {
        state = QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID;
      }
      approvalVerified = false;
      reason = 'GATE2_APPROVAL_REQUIRED_BEFORE_GATE3';
      return getEvidence();
    }

    state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_PENDING;
    const p = approvedProfile;

    if (
      runtimeSnapshot.detectionUnavailable ||
      runtimeSnapshot.mountinfoUnavailable ||
      runtimeSnapshot.sysBlockUnavailable ||
      runtimeSnapshot.artifactReadUnavailable ||
      runtimeSnapshot.revocationCheckUnavailable ||
      runtimeSnapshot.clockUnavailable
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
      reason = 'DETECTION_SOURCE_UNAVAILABLE';
      return getEvidence();
    }

    const canonicalPath = runtimeSnapshot.canonicalPath || options.storageDir || '';
    canonicalPathHash = hashCanonicalPath(canonicalPath);

    const platform = runtimeSnapshot.platform || process.platform;
    const kernelRelease = runtimeSnapshot.kernelRelease || os.release();
    if (platform !== p.supportedOsKernelRange.platform) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'UNSUPPORTED_OS_PLATFORM';
      return getEvidence();
    }
    const curKernel = parseKernelSemver(kernelRelease);
    const minKernel = parseKernelSemver(p.supportedOsKernelRange.minKernelSemver);
    const maxKernel = parseKernelSemver(p.supportedOsKernelRange.maxKernelSemver);
    if (
      !curKernel ||
      !minKernel ||
      !maxKernel ||
      compareSemverTuple(curKernel, minKernel) < 0 ||
      compareSemverTuple(curKernel, maxKernel) > 0
    ) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'KERNEL_OUT_OF_RANGE';
      return getEvidence();
    }

    if (runtimeSnapshot.ldPreloadUnsafe === true) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'UNSAFE_LD_PRELOAD_DETECTED';
      return getEvidence();
    }

    const fsType = String(runtimeSnapshot.fsType || '').toLowerCase();
    if (!fsType || FORBIDDEN_FS_TYPES.has(fsType) || fsType !== p.filesystemConstraints.fsType) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'FILESYSTEM_TYPE_REJECTED';
      return getEvidence();
    }

    const fsFeatures = new Set(Array.isArray(runtimeSnapshot.fsFeatures) ? runtimeSnapshot.fsFeatures : []);
    for (const reqFeat of p.filesystemConstraints.requiredFeatures) {
      if (!fsFeatures.has(reqFeat)) {
        state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
        reason = `MISSING_FS_FEATURE:${reqFeat}`;
        return getEvidence();
      }
    }
    for (const forbFeat of p.filesystemConstraints.forbiddenFeatures) {
      if (fsFeatures.has(forbFeat)) {
        state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
        reason = `FORBIDDEN_FS_FEATURE:${forbFeat}`;
        return getEvidence();
      }
    }

    const mountOptions = Array.isArray(runtimeSnapshot.mountOptions) ? runtimeSnapshot.mountOptions : null;
    if (!mountOptions || mountOptions.length === 0) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'MOUNT_OPTIONS_UNAVAILABLE';
      return getEvidence();
    }
    const profileAllow = new Set(p.mountOptionAllowlist);
    const profileDeny = new Set(p.mountOptionDenylist);
    hasQuotaOptions = false;
    for (const opt of mountOptions) {
      if (MOUNT_OPTION_DENYLIST.has(opt) || profileDeny.has(opt)) {
        state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
        reason = `DENIED_MOUNT_OPTION:${opt}`;
        return getEvidence();
      }
      if (!CONSERVATIVE_MOUNT_OPTION_ALLOWLIST.has(opt) || !profileAllow.has(opt)) {
        state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
        reason = `UNKNOWN_MOUNT_OPTION:${opt}`;
        return getEvidence();
      }
      if (opt === 'usrquota' || opt === 'grpquota' || opt === 'prjquota') {
        hasQuotaOptions = true;
      }
    }

    // Topology constraints
    const topo = p.storageDeviceAndMountTopologyConstraints;
    if (topo.requireLocalBlockDevice && runtimeSnapshot.isLocalBlockDevice !== true) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'LOCAL_BLOCK_DEVICE_REQUIRED';
      return getEvidence();
    }
    if (!topo.allowBindMount && runtimeSnapshot.isBindMount === true) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'BIND_MOUNT_FORBIDDEN';
      return getEvidence();
    }
    if (!topo.allowSymlinkInPath && runtimeSnapshot.hasSymlinkInPath === true) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'SYMLINK_IN_PATH_FORBIDDEN';
      return getEvidence();
    }
    if (
      runtimeSnapshot.blockMajorType &&
      !topo.allowedBlockMajorTypes.includes(runtimeSnapshot.blockMajorType)
    ) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'BLOCK_MAJOR_TYPE_FORBIDDEN';
      return getEvidence();
    }

    // Encryption & Device-Mapper policy
    const enc = p.encryptionAndDeviceMapperPolicy;
    if (runtimeSnapshot.isStackedFsEncryption === true) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'STACKED_FS_ENCRYPTION_FORBIDDEN';
      return getEvidence();
    }
    if (runtimeSnapshot.isDmCryptLuks === true && !enc.allowDmCryptLuks) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'DM_CRYPT_LUKS_FORBIDDEN';
      return getEvidence();
    }
    if (runtimeSnapshot.isLvmOrMdRaid === true && !enc.allowLvmOrMdRaid) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'LVM_OR_MDRAID_FORBIDDEN';
      return getEvidence();
    }

    // Container & Virtualization policy
    const cont = p.containerAndVirtualizationPolicy;
    if (runtimeSnapshot.isOverlayFs === true) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'OVERLAY_FS_FORBIDDEN';
      return getEvidence();
    }
    if (runtimeSnapshot.isContainer === true && !cont.allowContainer) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'CONTAINER_FORBIDDEN';
      return getEvidence();
    }
    if (runtimeSnapshot.isVirtualizedDisk === true && !cont.allowVirtualizedDisk) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'VIRTUALIZED_DISK_FORBIDDEN';
      return getEvidence();
    }

    if (runtimeSnapshot.dirFsyncProbeOk !== true) {
      state = QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED;
      reason = 'DIR_FSYNC_PROBE_FAILED';
      return getEvidence();
    }

    const nowMs = typeof runtimeSnapshot.nowMs === 'number' ? runtimeSnapshot.nowMs : Date.now();
    lastValidatedMs = nowMs;
    baselineSnapshot = {
      canonicalPathHash,
      devId: runtimeSnapshot.devId ?? null,
      mountId: runtimeSnapshot.mountId ?? null,
      fsType,
      mountOptionsKey: [...mountOptions].sort().join(','),
      platform,
      kernelRelease,
      appBuildKey: JSON.stringify(p.supportedAppBuildIdentity),
      profileVersion: p.profileVersion,
      artifactDigest: runtimeSnapshot.artifactDigest || approvalDigest,
      topologyKey: JSON.stringify({
        blockMajorType: runtimeSnapshot.blockMajorType || '',
        isContainer: Boolean(runtimeSnapshot.isContainer),
        isVirtualizedDisk: Boolean(runtimeSnapshot.isVirtualizedDisk),
        isDmCryptLuks: Boolean(runtimeSnapshot.isDmCryptLuks),
        isLvmOrMdRaid: Boolean(runtimeSnapshot.isLvmOrMdRaid),
        slaves: Array.isArray(runtimeSnapshot.blockSlaves) ? [...runtimeSnapshot.blockSlaves].sort() : [],
      }),
    };

    state = QUALIFICATION_STATES.LEVEL_B_QUALIFIED;
    reason = 'LEVEL_B_RUNTIME_QUALIFIED';
    return getEvidence();
  }

  function revalidate(currentSnapshot = {}) {
    if (state !== QUALIFICATION_STATES.LEVEL_B_QUALIFIED || !approvedProfile || !approvedEnvelope || !baselineSnapshot) {
      return getEvidence();
    }

    if (
      currentSnapshot.detectionUnavailable ||
      currentSnapshot.mountinfoUnavailable ||
      currentSnapshot.sysBlockUnavailable ||
      currentSnapshot.artifactReadUnavailable ||
      currentSnapshot.revocationCheckUnavailable ||
      currentSnapshot.clockUnavailable
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
      reason = 'REVALIDATION_SOURCE_UNAVAILABLE';
      return getEvidence();
    }

    // Trigger 7a: Revocation check
    if (
      isRevoked(currentSnapshot.revocationList || [], {
        profileId: approvedProfile.profileId,
        profileVersion: approvedProfile.profileVersion,
        approvalArtifactDigest: approvalDigest,
      })
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_REVOKED;
      reason = 'PROFILE_REVOKED_AT_RUNTIME';
      return getEvidence();
    }

    // Trigger 7b: Expiry or revalidation interval elapsed
    const nowMs = typeof currentSnapshot.nowMs === 'number' ? currentSnapshot.nowMs : Date.now();
    const expiresAtMs = Date.parse(approvedEnvelope.expiresAtUtc);
    const maxInterval = approvedProfile.qualificationExpiryAndRevocationPolicy.maxRevalidationIntervalMs;
    if (
      !Number.isFinite(nowMs) ||
      nowMs >= expiresAtMs ||
      (lastValidatedMs !== null && nowMs - lastValidatedMs > maxInterval)
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_EXPIRED;
      reason = 'QUALIFICATION_EXPIRED_AT_RUNTIME';
      return getEvidence();
    }

    // Trigger 1: Canonical path hash changed
    if (currentSnapshot.canonicalPath !== undefined) {
      const nextHash = hashCanonicalPath(currentSnapshot.canonicalPath);
      if (nextHash !== baselineSnapshot.canonicalPathHash) {
        state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
        reason = 'CANONICAL_PATH_CHANGED';
        return getEvidence();
      }
    }

    // Trigger 2: Device ID or mountId changed
    if (
      (currentSnapshot.devId !== undefined && currentSnapshot.devId !== baselineSnapshot.devId) ||
      (currentSnapshot.mountId !== undefined && currentSnapshot.mountId !== baselineSnapshot.mountId)
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
      reason = 'DEVICE_OR_MOUNT_ID_CHANGED';
      return getEvidence();
    }

    // Trigger 3: FS type or mount options changed
    if (
      currentSnapshot.fsType !== undefined &&
      String(currentSnapshot.fsType).toLowerCase() !== baselineSnapshot.fsType
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
      reason = 'FILESYSTEM_TYPE_CHANGED';
      return getEvidence();
    }
    if (Array.isArray(currentSnapshot.mountOptions)) {
      const nextOptsKey = [...currentSnapshot.mountOptions].sort().join(',');
      if (nextOptsKey !== baselineSnapshot.mountOptionsKey) {
        state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
        reason = 'MOUNT_OPTIONS_CHANGED';
        return getEvidence();
      }
    }

    // Trigger 4: OS/kernel or app build identity changed
    if (
      (currentSnapshot.platform !== undefined && currentSnapshot.platform !== baselineSnapshot.platform) ||
      (currentSnapshot.kernelRelease !== undefined &&
        currentSnapshot.kernelRelease !== baselineSnapshot.kernelRelease)
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
      reason = 'OS_OR_KERNEL_CHANGED';
      return getEvidence();
    }
    if (
      currentSnapshot.currentBuildIdentity !== undefined &&
      JSON.stringify(currentSnapshot.currentBuildIdentity) !== baselineSnapshot.appBuildKey
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
      reason = 'APP_BUILD_IDENTITY_CHANGED';
      return getEvidence();
    }

    // Trigger 5: Selected profile version changed
    if (
      currentSnapshot.profileVersion !== undefined &&
      currentSnapshot.profileVersion !== baselineSnapshot.profileVersion
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
      reason = 'PROFILE_VERSION_CHANGED';
      return getEvidence();
    }

    // Trigger 6: Approval artifact file stat/digest changed
    if (
      currentSnapshot.artifactDigest !== undefined &&
      currentSnapshot.artifactDigest !== baselineSnapshot.artifactDigest
    ) {
      state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
      reason = 'APPROVAL_ARTIFACT_REPLACED';
      return getEvidence();
    }

    // Trigger 8: Observable container/VM/storage topology changed
    if (
      currentSnapshot.blockMajorType !== undefined ||
      currentSnapshot.isContainer !== undefined ||
      currentSnapshot.isVirtualizedDisk !== undefined ||
      currentSnapshot.isDmCryptLuks !== undefined ||
      currentSnapshot.isLvmOrMdRaid !== undefined ||
      Array.isArray(currentSnapshot.blockSlaves)
    ) {
      const nextTopoKey = JSON.stringify({
        blockMajorType: currentSnapshot.blockMajorType ?? '',
        isContainer: Boolean(currentSnapshot.isContainer),
        isVirtualizedDisk: Boolean(currentSnapshot.isVirtualizedDisk),
        isDmCryptLuks: Boolean(currentSnapshot.isDmCryptLuks),
        isLvmOrMdRaid: Boolean(currentSnapshot.isLvmOrMdRaid),
        slaves: Array.isArray(currentSnapshot.blockSlaves)
          ? [...currentSnapshot.blockSlaves].sort()
          : [],
      });
      if (nextTopoKey !== baselineSnapshot.topologyKey) {
        state = QUALIFICATION_STATES.QUALIFICATION_INVALIDATED;
        reason = 'STORAGE_TOPOLOGY_CHANGED';
        return getEvidence();
      }
    }

    lastValidatedMs = nowMs;
    return getEvidence();
  }

  function classifyInterruptedCommit() {
    if (state === QUALIFICATION_STATES.LEVEL_B_QUALIFIED) {
      return {
        classification: 'LEVEL_B_QUALIFIED',
        action: 'ALLOW_S3_EVALUATION',
        preserveCandidates: true,
      };
    }
    return {
      classification: 'UNVERIFIED',
      action: 'C1_QUARANTINE',
      preserveCandidates: true,
    };
  }

  return {
    getState: () => state,
    getEffectivePolicy,
    getEvidence,
    selectProfile,
    verifyApproval,
    qualifyRuntime,
    revalidate,
    classifyInterruptedCommit,
    isDiRejectedByProductionGuard: () => diRejectedByProductionGuard,
  };
}

/**
 * Crash-safe, strictly-ordered, self-healing JSON storage for Electron Desktop.
 * Supports optional per-user partitioning (`users/<uidHash>/`) and fail-closed locking.
 */
function createDurableStorage(userDataDir, options = {}) {
  const partitioned = Boolean(options.partitioned || options.uidHash);
  let activeUidHash = options.uidHash ? (isValidUidHash(options.uidHash) ? options.uidHash : null) : null;
  if (options.uidHash && !activeUidHash) {
    throw new Error('Invalid uidHash provided to createDurableStorage');
  }

  const qualification = createDurabilityQualificationMachine({
    storageDir: userDataDir,
    approvalVerifier: options.approvalVerifier,
    isPackaged: options.isPackaged,
    app: options.app,
  });

  const writeQueues = new Map();
  const keyGenerations = new Map();
  let writeSeq = 0;

  function isLocked() {
    return partitioned && !activeUidHash;
  }

  function getActiveBaseDir() {
    if (partitioned) {
      if (!activeUidHash) return null;
      return resolveUserPartitionDir(userDataDir, activeUidHash);
    }
    return userDataDir;
  }

  function getDirs() {
    const base = getActiveBaseDir();
    if (!base) return null;
    return {
      baseDir: base,
      storageDir: path.join(base, 'storage'),
      backupsDir: path.join(base, 'backups'),
    };
  }

  function setActivePartition(uidHash) {
    if (uidHash === null || uidHash === undefined) {
      activeUidHash = null;
      return null;
    }
    if (!isValidUidHash(uidHash)) {
      throw new Error('Invalid uidHash format');
    }
    activeUidHash = uidHash;
    return activeUidHash;
  }

  function getActivePartition() {
    return activeUidHash;
  }

  function queueKeyFor(safeKey) {
    return partitioned ? `${activeUidHash || 'locked'}:${safeKey}` : safeKey;
  }

  function bumpGeneration(qKey) {
    const next = (keyGenerations.get(qKey) || 0) + 1;
    keyGenerations.set(qKey, next);
    return next;
  }

  function getStorageFilePath(key) {
    const dirs = getDirs();
    if (!dirs) return null;
    fs.mkdirSync(dirs.storageDir, { recursive: true, mode: 0o700 });
    return path.join(dirs.storageDir, `${sanitizeStorageKey(key)}.json`);
  }

  function maybeWriteDailyBackup(key, rawValue, dirs) {
    try {
      if (!dirs) return;
      fs.mkdirSync(dirs.backupsDir, { recursive: true, mode: 0o700 });
      const today = getLocalDateKey();
      const safeKey = sanitizeStorageKey(key);
      const dailyRe = new RegExp(`^${escapeRegExp(safeKey)}-\\d{4}-\\d{2}-\\d{2}\\.json$`);
      const backupPath = path.join(dirs.backupsDir, `${safeKey}-${today}.json`);
      if (!fs.existsSync(backupPath)) {
        writeFileAtomicallyNoPrevSync(backupPath, rawValue);
        const existing = fs
          .readdirSync(dirs.backupsDir)
          .filter((f) => dailyRe.test(f))
          .sort();
        while (existing.length > 7) {
          const oldest = existing.shift();
          if (oldest) {
            fs.unlinkSync(path.join(dirs.backupsDir, oldest));
          }
        }
      }
    } catch (err) {
      console.error('[WordNest Daily Backup]', err);
    }
  }

  function createPreUpdateSnapshot(key, currentVersion = 'unknown') {
    if (isLocked()) return { ok: false, locked: true };
    const dirs = getDirs();
    if (!dirs) return { ok: false, locked: true };
    try {
      const raw = readSafe(key);
      if (!raw || !isValidJsonObjectString(raw)) return { ok: false, skipped: true };
      fs.mkdirSync(dirs.backupsDir, { recursive: true, mode: 0o700 });
      const safeKey = sanitizeStorageKey(key);
      const safeVer = String(currentVersion).replace(/[^0-9a-zA-Z._-]/g, '');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const snapName = `pre-update-${safeKey}-${stamp}-v${safeVer}.json`;
      const snapPath = path.join(dirs.backupsDir, snapName);
      writeFileAtomicallyNoPrevSync(snapPath, raw);

      const prefix = `pre-update-${safeKey}-`;
      const snaps = fs
        .readdirSync(dirs.backupsDir)
        .filter((f) => f.startsWith(prefix) && f.endsWith('.json'))
        .sort();
      while (snaps.length > 10) {
        const oldest = snaps.shift();
        if (oldest) {
          fs.unlinkSync(path.join(dirs.backupsDir, oldest));
        }
      }
      return { ok: true, path: snapPath };
    } catch (err) {
      console.error('[WordNest Pre-Update Snapshot]', err);
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  function recoverFromBackups(key, dirs) {
    if (!dirs) return null;
    const filePath = getStorageFilePath(key);
    if (!filePath) return null;
    const candidates = [`${filePath}.prev`];

    if (fs.existsSync(dirs.backupsDir)) {
      const safeKey = sanitizeStorageKey(key);
      const dailyRe = new RegExp(`^${escapeRegExp(safeKey)}-\\d{4}-\\d{2}-\\d{2}\\.json$`);
      const preUpdateRe = new RegExp(`^pre-update-${escapeRegExp(safeKey)}-\\d{4}-\\d{2}-\\d{2}T.*\\.json$`);
      const backupFiles = fs
        .readdirSync(dirs.backupsDir)
        .filter((f) => dailyRe.test(f) || preUpdateRe.test(f))
        .map((f) => {
          const full = path.join(dirs.backupsDir, f);
          let mtimeMs = 0;
          try {
            mtimeMs = fs.statSync(full).mtimeMs;
          } catch {
            mtimeMs = 0;
          }
          return { full, mtimeMs };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs)
        .map((x) => x.full);
      candidates.push(...backupFiles);
    }

    for (const candidate of candidates) {
      try {
        if (!fs.existsSync(candidate)) continue;
        const raw = fs.readFileSync(candidate, 'utf8');
        if (isValidJsonObjectString(raw)) {
          atomicWriteSync(filePath, raw);
          return raw;
        }
      } catch {
        // Try next candidate
      }
    }
    return null;
  }

  function readSafe(key) {
    if (isLocked()) return null;
    const dirs = getDirs();
    if (!dirs) return null;
    try {
      const filePath = getStorageFilePath(key);
      if (!filePath) return null;
      if (fs.existsSync(`${filePath}.deleted`)) {
        return null;
      }
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        if (isValidJsonObjectString(raw)) {
          return raw;
        }
        console.warn('[WordNest Storage] Corrupted primary file detected, self-healing...');
        return recoverFromBackups(key, dirs);
      }
      return recoverFromBackups(key, dirs);
    } catch (err) {
      console.error('[WordNest Storage Read]', err);
      return recoverFromBackups(key, dirs);
    }
  }

  async function writeAtomicAsync(safeKey, strVal, expectedGen, capturedUidHash, dirs) {
    if (!isValidJsonObjectString(strVal)) {
      console.warn('[WordNest Storage] Refused to persist invalid/truncated JSON payload.');
      return false;
    }
    if (partitioned && activeUidHash !== capturedUidHash) {
      return false;
    }
    const qKey = partitioned ? `${capturedUidHash}:${safeKey}` : safeKey;
    if (expectedGen < (keyGenerations.get(qKey) || 0)) {
      return true;
    }

    fs.mkdirSync(dirs.storageDir, { recursive: true, mode: 0o700 });
    const filePath = path.join(dirs.storageDir, `${safeKey}.json`);
    const seq = ++writeSeq;
    const tmpPath = `${filePath}.${seq}.tmp`;

    try {
      const fh = await fs.promises.open(tmpPath, 'w', 0o600);
      try {
        await fh.writeFile(strVal, 'utf8');
        try {
          await fh.chmod(0o600);
        } catch {
          // Ignore chmod unsupported on Windows
        }
        try {
          await fh.sync();
        } catch {
          // Ignore fsync unsupported
        }
      } finally {
        await fh.close();
      }

      if (partitioned && activeUidHash !== capturedUidHash) {
        await fs.promises.unlink(tmpPath).catch(() => {});
        return false;
      }
      if (expectedGen < (keyGenerations.get(qKey) || 0)) {
        await fs.promises.unlink(tmpPath).catch(() => {});
        return true;
      }

      if (fs.existsSync(filePath)) {
        try {
          const prev = fs.readFileSync(filePath, 'utf8');
          if (isValidJsonObjectString(prev)) {
            writeFileAtomicallyNoPrevSync(`${filePath}.prev`, prev);
          }
        } catch {
          // Best-effort shadow backup
        }
      }

      try {
        fs.renameSync(tmpPath, filePath);
        fsyncDirSync(path.dirname(filePath));
      } catch {
        fs.writeFileSync(filePath, strVal, { encoding: 'utf8', mode: 0o600 });
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // Ignore
        }
      }

      if (fs.existsSync(`${filePath}.deleted`)) {
        try {
          fs.unlinkSync(`${filePath}.deleted`);
        } catch {
          // Ignore
        }
      }

      maybeWriteDailyBackup(safeKey, strVal, dirs);
      return true;
    } catch (err) {
      await fs.promises.unlink(tmpPath).catch(() => {});
      throw err;
    }
  }

  function writeQueued(key, value) {
    if (isLocked()) return Promise.resolve(false);
    const dirs = getDirs();
    if (!dirs) return Promise.resolve(false);
    const safeKey = sanitizeStorageKey(key);
    const strVal = String(value);
    if (!isValidJsonObjectString(strVal)) {
      console.warn('[WordNest Storage] Refused to enqueue invalid/truncated JSON payload.');
      return Promise.resolve(false);
    }
    const capturedUidHash = activeUidHash;
    const qKey = queueKeyFor(safeKey);
    const gen = bumpGeneration(qKey);
    const prev = writeQueues.get(qKey) || Promise.resolve(true);

    const next = prev
      .catch(() => true)
      .then(() => writeAtomicAsync(safeKey, strVal, gen, capturedUidHash, dirs))
      .catch((err) => {
        console.error('[WordNest Storage Write]', err);
        return false;
      });

    writeQueues.set(qKey, next);
    next.finally(() => {
      if (writeQueues.get(qKey) === next) {
        writeQueues.delete(qKey);
      }
    });
    return next;
  }

  function writeSyncSafe(key, value) {
    if (isLocked()) return false;
    const dirs = getDirs();
    if (!dirs) return false;
    try {
      const safeKey = sanitizeStorageKey(key);
      const strVal = String(value);
      if (!isValidJsonObjectString(strVal)) return false;
      const qKey = queueKeyFor(safeKey);
      bumpGeneration(qKey);
      const filePath = getStorageFilePath(safeKey);
      if (!filePath) return false;
      if (fs.existsSync(`${filePath}.deleted`)) {
        try {
          fs.unlinkSync(`${filePath}.deleted`);
        } catch {
          // Ignore
        }
      }
      atomicWriteSync(filePath, strVal);
      maybeWriteDailyBackup(safeKey, strVal, dirs);
      return true;
    } catch (err) {
      console.error('[WordNest Storage Sync Write]', err);
      return false;
    }
  }

  async function removeSafe(key) {
    if (isLocked()) return false;
    const dirs = getDirs();
    if (!dirs) return false;
    const safeKey = sanitizeStorageKey(key);
    const capturedUidHash = activeUidHash;
    const qKey = queueKeyFor(safeKey);
    const gen = bumpGeneration(qKey);
    const prev = writeQueues.get(qKey) || Promise.resolve();
    const next = prev
      .catch(() => {})
      .then(() => {
        if (partitioned && activeUidHash !== capturedUidHash) {
          return false;
        }
        if (gen < (keyGenerations.get(qKey) || 0)) {
          return true;
        }
        fs.mkdirSync(dirs.storageDir, { recursive: true, mode: 0o700 });
        const filePath = path.join(dirs.storageDir, `${safeKey}.json`);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        if (fs.existsSync(`${filePath}.prev`)) {
          try {
            fs.unlinkSync(`${filePath}.prev`);
          } catch {
            // Ignore
          }
        }
        fs.writeFileSync(`${filePath}.deleted`, new Date().toISOString(), { encoding: 'utf8', mode: 0o600 });
        fsyncDirSync(path.dirname(filePath));
        return true;
      })
      .catch((err) => {
        console.error('[WordNest Storage Remove]', err);
        return false;
      });
    writeQueues.set(qKey, next);
    next.finally(() => {
      if (writeQueues.get(qKey) === next) {
        writeQueues.delete(qKey);
      }
    });
    return next;
  }

  async function flushAll() {
    while (writeQueues.size > 0) {
      const pending = Array.from(writeQueues.values());
      await Promise.allSettled(pending);
    }
  }

  function deletePartitionData(uidHash, { includeExamPacks = true } = {}) {
    if (!isValidUidHash(uidHash)) {
      return { ok: false, error: 'INVALID_UID_HASH' };
    }
    const targetDir = resolveUserPartitionDir(userDataDir, uidHash);
    if (activeUidHash === uidHash) {
      activeUidHash = null;
    }
    try {
      if (fs.existsSync(targetDir)) {
        if (includeExamPacks) {
          fs.rmSync(targetDir, { recursive: true, force: true });
        } else {
          for (const sub of ['storage', 'backups', 'exams', 'legacy-imports', 'wordnest-secrets.enc']) {
            const p = path.join(targetDir, sub);
            if (fs.existsSync(p)) {
              fs.rmSync(p, { recursive: true, force: true });
            }
          }
        }
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  function purgePaidExamPacks(uidHash) {
    if (!isValidUidHash(uidHash)) {
      return { ok: false, error: 'INVALID_UID_HASH' };
    }
    const targetDir = resolveUserPartitionDir(userDataDir, uidHash);
    const packsDir = path.join(targetDir, 'exam-packs');
    try {
      if (fs.existsSync(packsDir)) {
        fs.rmSync(packsDir, { recursive: true, force: true });
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  return {
    getStorageFilePath,
    readSafe,
    writeQueued,
    writeSyncSafe,
    removeSafe,
    flushAll,
    createPreUpdateSnapshot,
    setActivePartition,
    getActivePartition,
    isLocked,
    deletePartitionData,
    purgePaidExamPacks,
    qualification,
  };
}

module.exports = {
  UID_HASH_RE,
  isValidUidHash,
  deriveUserPartitionHash,
  resolveUserPartitionDir,
  setActivePartitionUidHash,
  getActivePartitionUidHash,
  fsyncDirSync,
  writeFileAtomicallyNoPrevSync,
  createDurableStorage,
  isValidJsonObjectString,
  // V3.11 + Erratum + C-2 exports
  QUALIFICATION_STATES,
  CONSERVATIVE_MOUNT_OPTION_ALLOWLIST,
  MOUNT_OPTION_DENYLIST,
  FORBIDDEN_FS_TYPES,
  PROFILE_V1_TOP_LEVEL_FIELDS,
  canonicalizeJcs,
  computeProfileDigest,
  computeEnvelopeSigningPayload,
  validateDeploymentDurabilityProfileV1,
  validateProfileApprovalEnvelopeV1,
  UnimplementedApprovalVerifier,
  isProductionOrPackagedRuntime,
  createDurabilityQualificationMachine,
};
