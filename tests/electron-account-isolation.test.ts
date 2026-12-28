import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const {
  QUALIFICATION_STATES,
  UnimplementedApprovalVerifier,
  canonicalizeJcs,
  computeEnvelopeSigningPayload,
  computeProfileDigest,
  createDurabilityQualificationMachine,
  createDurableStorage,
  deriveUserPartitionHash,
  validateDeploymentDurabilityProfileV1,
} = require('../electron/durable-storage.js');
const { createDesktopSecretStore } = require('../electron/secret-store.js');
const { createBackupVaultManager, unlockDirAndFiles } = require('../electron/backup-vault.js');

function createMockSafeStorage() {
  return {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptString: (plain: string) =>
      Buffer.from(`ENC:${Buffer.from(plain, 'utf8').toString('base64')}`, 'utf8'),
    decryptString: (buf: Buffer) => {
      const str = buf.toString('utf8');
      if (!str.startsWith('ENC:')) throw new Error('Invalid ciphertext');
      return Buffer.from(str.slice(4), 'base64').toString('utf8');
    },
  };
}

function makeValidProfile(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    profileId: 'linux_qualified_v1',
    profileVersion: '1.0.0',
    authorizedApprover: {
      id: 'owner-nguyendat',
      role: 'PROJECT_OWNER',
    },
    supportedAppBuildIdentity: {
      appVersion: '3.0.0',
      gitCommitSha: 'b120d21bc3745c112cbb021b6c58a1e6fccf7a16',
      binaryDigest: 'a'.repeat(64),
    },
    supportedOsKernelRange: {
      platform: 'linux',
      minKernelSemver: '5.15.0',
      maxKernelSemver: '7.99.0',
    },
    filesystemConstraints: {
      fsType: 'ext4',
      requiredFeatures: ['has_journal'],
      forbiddenFeatures: ['nobarrier'],
    },
    mountOptionAllowlist: ['rw', 'relatime', 'data=ordered', 'errors=remount-ro'],
    mountOptionDenylist: ['nobarrier', 'barrier=0', 'data=writeback'],
    storageDeviceAndMountTopologyConstraints: {
      requireLocalBlockDevice: true,
      allowBindMount: false,
      allowSymlinkInPath: false,
      allowedBlockMajorTypes: ['nvme', 'sd'],
    },
    encryptionAndDeviceMapperPolicy: {
      allowDmCryptLuks: false,
      allowLvmOrMdRaid: false,
      allowStackedFsEncryption: false,
    },
    containerAndVirtualizationPolicy: {
      allowContainer: false,
      allowOverlayFs: false,
      allowVirtualizedDisk: false,
    },
    qualificationExpiryAndRevocationPolicy: {
      expiresAtUtc: '2027-06-01T00:00:00.000Z',
      maxRevalidationIntervalMs: 60_000,
      revocationSource: 'pinned_in_build',
    },
    requiredRuntimeChecks: ['os_kernel', 'mountinfo', 'fs_options', 'topology', 'dir_fsync'],
    profileRevocationBehavior: 'immediate_invalidate_block_mutations',
    ...overrides,
  };
}

function makeValidEnvelope(
  profile: Record<string, unknown>,
  overrides: Record<string, unknown> = {}
) {
  const digest = computeProfileDigest(profile);
  const approver = profile.authorizedApprover as { id: string; role: string };
  const expiry = profile.qualificationExpiryAndRevocationPolicy as { expiresAtUtc: string };
  return {
    schemaVersion: 1,
    profileId: profile.profileId,
    profileVersion: profile.profileVersion,
    approvalArtifactDigest: digest,
    approverId: approver.id,
    approverRole: approver.role,
    issuedAtUtc: '2026-12-28T00:00:00.000Z',
    expiresAtUtc: expiry.expiresAtUtc,
    signatureAlgorithm: 'Ed25519',
    signatureBase64: 'bW9jay1zaWduYXR1cmU=',
    ...overrides,
  };
}

function makeCleanRuntimeSnapshot(overrides: Record<string, unknown> = {}) {
  return {
    canonicalPath: '/var/lib/wordnest/user-data',
    platform: 'linux',
    kernelRelease: '6.8.0-45-generic',
    fsType: 'ext4',
    fsFeatures: ['has_journal'],
    mountOptions: ['rw', 'relatime', 'data=ordered'],
    isLocalBlockDevice: true,
    isBindMount: false,
    hasSymlinkInPath: false,
    blockMajorType: 'nvme',
    isStackedFsEncryption: false,
    isDmCryptLuks: false,
    isLvmOrMdRaid: false,
    isOverlayFs: false,
    isContainer: false,
    isVirtualizedDisk: false,
    dirFsyncProbeOk: true,
    devId: 2049,
    mountId: 42,
    nowMs: Date.parse('2026-12-28T01:00:00.000Z'),
    ...overrides,
  };
}

const MOCK_APPROVING_VERIFIER = {
  verify: ({ envelope }: { envelope: { signatureBase64: string } }) => ({
    approved: envelope.signatureBase64 === 'bW9jay1zaWduYXR1cmU=',
    reason: envelope.signatureBase64 === 'bW9jay1zaWduYXR1cmU=' ? 'OK' : 'BAD_SIG',
  }),
};

describe('F3: Desktop Per-User Account Partitioning (Logout vs. Account Switch vs. Explicit Delete)', () => {
  it('isolates User A and User B storage, secrets, and backup vault in users/<uidHash>/ and enforces locked fail-closed state', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-acct-iso-'));
    const userDataDir = path.join(tmpRoot, 'userData');
    const vaultBase = path.join(tmpRoot, 'WordNest-Backup');
    const uidA = deriveUserPartitionHash('user-a-id');
    const uidB = deriveUserPartitionHash('user-b-id');

    try {
      const store = createDurableStorage(userDataDir, { partitioned: true });
      const secrets = createDesktopSecretStore({
        userDataDir,
        safeStorage: createMockSafeStorage(),
        partitioned: true,
      });
      const vault = createBackupVaultManager({
        userDataDir,
        defaultVaultDir: vaultBase,
        safeStorage: createMockSafeStorage(),
        forbiddenDirs: [tmpRoot],
        partitioned: true,
      });

      // Initially locked -> fail-closed
      assert.equal(store.isLocked(), true);
      assert.equal(store.readSafe('wordnest-v2-storage'), null);
      assert.equal(await store.writeQueued('wordnest-v2-storage', '{"state":{"words":[]}}'), false);
      assert.equal(vault.getStatus().partitionLocked, true);

      // Mount User A
      store.setActivePartition(uidA);
      secrets.setActivePartition(uidA);
      vault.setActivePartition(uidA);

      const payloadA = JSON.stringify({
        state: {
          words: [{ id: 'w_a', word: 'alpha' }],
          cloudSync: { geminiApiKey: 'AIzaSecretUserA' },
        },
      });
      const scrubbedA = secrets.stripAndSealFromStorageJson(payloadA);
      assert.equal(await store.writeQueued('wordnest-v2-storage', scrubbedA), true);
      assert.equal(vault.setupVault({ password: 'UserAPass1' }).ok, true);
      assert.equal(vault.writeContinuousBackup(scrubbedA).ok, true);

      // Simulate paid exam pack under User A
      const packDirA = path.join(userDataDir, 'users', uidA, 'exam-packs');
      fs.mkdirSync(packDirA, { recursive: true });
      fs.writeFileSync(path.join(packDirA, 'paid-pack.bin'), 'paid-bytes');

      // Action 2: Switch User A -> User B
      store.setActivePartition(uidB);
      secrets.setActivePartition(uidB);
      vault.setActivePartition(uidB);

      // User B sees ZERO of User A's storage, secrets, or vault
      assert.equal(store.readSafe('wordnest-v2-storage'), null);
      assert.equal(vault.getStatus().configured, false);
      const payloadB = JSON.stringify({
        state: {
          words: [{ id: 'w_b', word: 'beta' }],
          cloudSync: { geminiApiKey: 'AIzaSecretUserB' },
        },
      });
      const scrubbedB = secrets.stripAndSealFromStorageJson(payloadB);
      assert.equal(await store.writeQueued('wordnest-v2-storage', scrubbedB), true);

      // User A's partition is still intact on disk
      store.setActivePartition(uidA);
      secrets.setActivePartition(uidA);
      const restoredA = JSON.parse(secrets.rehydrateIntoStorageJson(store.readSafe('wordnest-v2-storage')));
      assert.equal(restoredA.state.words[0].word, 'alpha');
      assert.equal(restoredA.state.cloudSync.geminiApiKey, 'AIzaSecretUserA');

      // Action 1: Normal Logout -> retains User A learning data locked, wipes BYOK secrets & paid packs
      secrets.clearSecretsForPartition(uidA);
      store.purgePaidExamPacks(uidA);
      store.setActivePartition(null);
      secrets.setActivePartition(null);
      vault.setActivePartition(null);

      assert.equal(store.isLocked(), true);
      assert.equal(store.readSafe('wordnest-v2-storage'), null);
      assert.equal(fs.existsSync(path.join(userDataDir, 'users', uidA, 'wordnest-secrets.enc')), false);
      assert.equal(fs.existsSync(packDirA), false);
      assert.equal(
        fs.existsSync(path.join(userDataDir, 'users', uidA, 'storage', 'wordnest-v2-storage.json')),
        true,
        'Normal logout MUST preserve User A learning data locked inside partition'
      );

      // Action 3: Explicit Delete -> permanently deletes User B partition
      const delRes = store.deletePartitionData(uidB);
      assert.equal(delRes.ok, true);
      assert.equal(fs.existsSync(path.join(userDataDir, 'users', uidB)), false);
    } finally {
      try {
        unlockDirAndFiles(path.join(vaultBase, uidA));
      } catch {
        // Ignore
      }
      fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });
});

describe('V3.11 + Erratum + Ruling C-2: Trusted Profile Approval & 10-State Qualification (F9B-PROFILE-01..24)', () => {
  it('Erratum: validates 15-field schema, RFC 8785 JCS canonicalization, and rejects embedded approvalArtifactDigest', () => {
    const profile = makeValidProfile();
    assert.equal(Object.keys(profile).length, 15);
    assert.equal(validateDeploymentDurabilityProfileV1(profile).ok, true);

    // Self-referential approvalArtifactDigest inside profile MUST be rejected
    const circular = { ...profile, approvalArtifactDigest: 'a'.repeat(64) };
    const circularRes = validateDeploymentDurabilityProfileV1(circular);
    assert.equal(circularRes.ok, false);
    assert.equal(circularRes.reason, 'SELF_REFERENTIAL_DIGEST_FORBIDDEN');

    // RFC 8785 JCS key ordering produces identical digest regardless of property insertion order
    const reordered = Object.fromEntries(Object.entries(profile).reverse());
    assert.equal(canonicalizeJcs(profile), canonicalizeJcs(reordered));
    assert.equal(computeProfileDigest(profile), computeProfileDigest(reordered));

    // Envelope signing payload omits signatureBase64
    const env = makeValidEnvelope(profile);
    const payloadStr = computeEnvelopeSigningPayload(env).toString('utf8');
    assert.equal(payloadStr.includes('signatureBase64'), false);
    assert.equal(payloadStr.includes(env.approvalArtifactDigest), true);
  });

  it('Ruling C-2: test-only approvalVerifier DI is unreachable when NODE_ENV=production or isPackaged=true', () => {
    const profile = makeValidProfile();
    const env = makeValidEnvelope(profile);
    const prevNodeEnv = process.env.NODE_ENV;

    try {
      // Case A: NODE_ENV === 'production'
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      const prodMachine = createDurabilityQualificationMachine({
        storageDir: '/tmp/test',
        approvalVerifier: MOCK_APPROVING_VERIFIER,
      });
      assert.equal(prodMachine.isDiRejectedByProductionGuard(), true);
      prodMachine.selectProfile('linux_qualified_v1');
      const prodRes = prodMachine.verifyApproval({
        profile,
        envelope: env,
        currentBuildIdentity: profile.supportedAppBuildIdentity,
        nowMs: Date.parse('2026-12-28T01:00:00.000Z'),
      });
      assert.equal(prodRes.qualificationState, QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID);
      assert.equal(prodRes.durabilityMode, 'UNVERIFIED');
      assert.equal(prodRes.reason, 'APPROVAL_MECHANISM_NOT_IMPLEMENTED');

      // Case B: app.isPackaged === true (even if NODE_ENV !== 'production')
      (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
      const packagedMachine = createDurabilityQualificationMachine({
        storageDir: '/tmp/test',
        isPackaged: true,
        approvalVerifier: MOCK_APPROVING_VERIFIER,
      });
      assert.equal(packagedMachine.isDiRejectedByProductionGuard(), true);
      packagedMachine.selectProfile('linux_qualified_v1');
      const pkgRes = packagedMachine.verifyApproval({
        profile,
        envelope: env,
        currentBuildIdentity: profile.supportedAppBuildIdentity,
        nowMs: Date.parse('2026-12-28T01:00:00.000Z'),
      });
      assert.equal(pkgRes.qualificationState, QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID);
      assert.equal(pkgRes.durabilityMode, 'UNVERIFIED');
    } finally {
      if (prevNodeEnv === undefined) {
        delete (process.env as Record<string, string | undefined>).NODE_ENV;
      } else {
        (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      }
    }
  });

  it('F9B-PROFILE-01..09: Gate 1 & Gate 2 approval validation (env-only, missing, malformed, tampered, approver, expired, revoked, version, build)', () => {
    const profile = makeValidProfile();
    const env = makeValidEnvelope(profile);
    const nowMs = Date.parse('2026-12-28T01:00:00.000Z');

    // F9B-PROFILE-01: env var set alone without approval artifact
    const prevEnv = process.env.WORDNEST_DURABILITY_PROFILE;
    try {
      process.env.WORDNEST_DURABILITY_PROFILE = 'linux_qualified_v1';
      const m1 = createDurabilityQualificationMachine({ approvalVerifier: MOCK_APPROVING_VERIFIER });
      m1.selectProfile();
      assert.equal(m1.getState(), QUALIFICATION_STATES.PROFILE_SELECTED_UNVERIFIED);
      assert.equal(m1.getEffectivePolicy().durabilityMode, 'UNVERIFIED');
      m1.verifyApproval({});
      assert.equal(m1.getState(), QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID);
    } finally {
      if (prevEnv === undefined) delete process.env.WORDNEST_DURABILITY_PROFILE;
      else process.env.WORDNEST_DURABILITY_PROFILE = prevEnv;
    }

    // F9B-PROFILE-02: Wave 2A default UnimplementedApprovalVerifier fails closed
    const m2 = createDurabilityQualificationMachine({
      approvalVerifier: new UnimplementedApprovalVerifier(),
    });
    m2.selectProfile('linux_qualified_v1');
    m2.verifyApproval({ profile, envelope: env, nowMs });
    assert.equal(m2.getState(), QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID);
    assert.equal(m2.getEvidence().durabilityMode, 'UNVERIFIED');

    // F9B-PROFILE-03: Malformed / missing required field
    const m3 = createDurabilityQualificationMachine({ approvalVerifier: MOCK_APPROVING_VERIFIER });
    m3.selectProfile('linux_qualified_v1');
    const broken = { ...profile } as Record<string, unknown>;
    delete broken.requiredRuntimeChecks;
    m3.verifyApproval({ profile: broken, envelope: env, nowMs });
    assert.equal(m3.getState(), QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID);

    // F9B-PROFILE-04: Tampered profile body / mismatched digest / bad signature
    const m4 = createDurabilityQualificationMachine({ approvalVerifier: MOCK_APPROVING_VERIFIER });
    m4.selectProfile('linux_qualified_v1');
    m4.verifyApproval({
      profile: makeValidProfile({ mountOptionAllowlist: ['rw', 'noatime'] }),
      envelope: env,
      nowMs,
    });
    assert.equal(m4.getState(), QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID);

    // F9B-PROFILE-05: Unrecognized approver ID or non-allowlisted role
    const m5 = createDurabilityQualificationMachine({ approvalVerifier: MOCK_APPROVING_VERIFIER });
    m5.selectProfile('linux_qualified_v1');
    m5.verifyApproval({
      profile,
      envelope: env,
      allowedApproverIds: ['different-owner'],
      nowMs,
    });
    assert.equal(m5.getState(), QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID);

    // F9B-PROFILE-06: Expired approval
    const m6 = createDurabilityQualificationMachine({ approvalVerifier: MOCK_APPROVING_VERIFIER });
    m6.selectProfile('linux_qualified_v1');
    m6.verifyApproval({
      profile,
      envelope: env,
      nowMs: Date.parse('2028-01-01T00:00:00.000Z'),
    });
    assert.equal(m6.getState(), QUALIFICATION_STATES.QUALIFICATION_EXPIRED);

    // F9B-PROFILE-07: Revoked approval
    const m7 = createDurabilityQualificationMachine({ approvalVerifier: MOCK_APPROVING_VERIFIER });
    m7.selectProfile('linux_qualified_v1');
    m7.verifyApproval({
      profile,
      envelope: env,
      revocationList: [env.approvalArtifactDigest],
      nowMs,
    });
    assert.equal(m7.getState(), QUALIFICATION_STATES.QUALIFICATION_REVOKED);

    // F9B-PROFILE-08: Profile version mismatch
    const m8 = createDurabilityQualificationMachine({ approvalVerifier: MOCK_APPROVING_VERIFIER });
    m8.selectProfile('linux_qualified_v1');
    m8.verifyApproval({
      profile,
      envelope: makeValidEnvelope(profile, { profileVersion: '2.0.0' }),
      nowMs,
    });
    assert.equal(m8.getState(), QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID);

    // F9B-PROFILE-09: supportedAppBuildIdentity mismatch
    const m9 = createDurabilityQualificationMachine({ approvalVerifier: MOCK_APPROVING_VERIFIER });
    m9.selectProfile('linux_qualified_v1');
    m9.verifyApproval({
      profile,
      envelope: env,
      currentBuildIdentity: { appVersion: '9.9.9', gitCommitSha: 'deadbeef', binaryDigest: 'b'.repeat(64) },
      nowMs,
    });
    assert.equal(m9.getState(), QUALIFICATION_STATES.PROFILE_APPROVAL_INVALID);
  });

  it('F9B-PROFILE-10..24: Gate 3 runtime checks, revalidation/revocation triggers, PII scan, Level B != Level C, and C1 quarantine', () => {
    const profile = makeValidProfile();
    const env = makeValidEnvelope(profile);
    const nowMs = Date.parse('2026-12-28T01:00:00.000Z');

    const makeApproved = () => {
      const m = createDurabilityQualificationMachine({
        storageDir: '/home/secretuser/emails/private@wordnest.vn',
        approvalVerifier: MOCK_APPROVING_VERIFIER,
      });
      m.selectProfile('linux_qualified_v1');
      m.verifyApproval({
        profile,
        envelope: env,
        currentBuildIdentity: profile.supportedAppBuildIdentity,
        nowMs,
      });
      assert.equal(m.getState(), QUALIFICATION_STATES.PROFILE_APPROVED);
      return m;
    };

    // F9B-PROFILE-10: OS/kernel outside range
    const m10 = makeApproved();
    m10.qualifyRuntime(makeCleanRuntimeSnapshot({ kernelRelease: '4.19.0' }));
    assert.equal(m10.getState(), QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED);

    // F9B-PROFILE-11: Unknown or denied mount option / forbidden FS
    const m11a = makeApproved();
    m11a.qualifyRuntime(makeCleanRuntimeSnapshot({ mountOptions: ['rw', 'unknown_magic_opt'] }));
    assert.equal(m11a.getState(), QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED);
    const m11b = makeApproved();
    m11b.qualifyRuntime(makeCleanRuntimeSnapshot({ fsType: 'nfs4' }));
    assert.equal(m11b.getState(), QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED);

    // F9B-PROFILE-12: Device-mapper / LUKS / stacked encryption outside policy
    const m12a = makeApproved();
    m12a.qualifyRuntime(makeCleanRuntimeSnapshot({ isDmCryptLuks: true }));
    assert.equal(m12a.getState(), QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED);
    const m12b = makeApproved();
    m12b.qualifyRuntime(makeCleanRuntimeSnapshot({ isStackedFsEncryption: true }));
    assert.equal(m12b.getState(), QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED);

    // F9B-PROFILE-13: Container / overlay / VM outside policy
    const m13a = makeApproved();
    m13a.qualifyRuntime(makeCleanRuntimeSnapshot({ isContainer: true }));
    assert.equal(m13a.getState(), QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED);
    const m13b = makeApproved();
    m13b.qualifyRuntime(makeCleanRuntimeSnapshot({ isOverlayFs: true }));
    assert.equal(m13b.getState(), QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED);

    // F9B-PROFILE-14: Runtime topology/device/mount/path change mid-session -> QUALIFICATION_INVALIDATED
    const m14 = makeApproved();
    m14.qualifyRuntime(makeCleanRuntimeSnapshot());
    assert.equal(m14.getState(), QUALIFICATION_STATES.LEVEL_B_QUALIFIED);
    m14.revalidate(makeCleanRuntimeSnapshot({ mountId: 999 }));
    assert.equal(m14.getState(), QUALIFICATION_STATES.QUALIFICATION_INVALIDATED);
    assert.equal(m14.getEffectivePolicy().mutationsBlocked, true);

    // F9B-PROFILE-15: Runtime expiry -> QUALIFICATION_EXPIRED
    const m15 = makeApproved();
    m15.qualifyRuntime(makeCleanRuntimeSnapshot());
    m15.revalidate(makeCleanRuntimeSnapshot({ nowMs: nowMs + 120_000 }));
    assert.equal(m15.getState(), QUALIFICATION_STATES.QUALIFICATION_EXPIRED);
    assert.equal(m15.getEffectivePolicy().mutationsBlocked, true);

    // F9B-PROFILE-16: Runtime revocation -> QUALIFICATION_REVOKED
    const m16 = makeApproved();
    m16.qualifyRuntime(makeCleanRuntimeSnapshot());
    m16.revalidate(makeCleanRuntimeSnapshot({ revocationList: ['linux_qualified_v1'] }));
    assert.equal(m16.getState(), QUALIFICATION_STATES.QUALIFICATION_REVOKED);
    assert.equal(m16.getEffectivePolicy().mutationsBlocked, true);

    // F9B-PROFILE-17: Detection source unavailable -> QUALIFICATION_INVALIDATED
    const m17 = makeApproved();
    m17.qualifyRuntime(makeCleanRuntimeSnapshot());
    m17.revalidate(makeCleanRuntimeSnapshot({ mountinfoUnavailable: true }));
    assert.equal(m17.getState(), QUALIFICATION_STATES.QUALIFICATION_INVALIDATED);

    // F9B-PROFILE-18 & F9B-PROFILE-19: Evidence PII scan + Level B != Level C
    const m18 = makeApproved();
    m18.qualifyRuntime(makeCleanRuntimeSnapshot({ canonicalPath: '/home/alice/secret@wordnest.vn/data' }));
    const evJson = JSON.stringify(m18.getEvidence());
    assert.equal(evJson.includes('/home/alice'), false, 'Evidence MUST NOT contain raw paths');
    assert.equal(evJson.includes('secret@wordnest.vn'), false, 'Evidence MUST NOT contain emails');
    assert.equal(m18.getEvidence().hardwarePowerLossVerified, false, 'Level B NEVER equals Level C');
    assert.equal(m18.getEffectivePolicy().hardwarePowerLossVerified, false);

    // F9B-PROFILE-20: Non-LEVEL_B_QUALIFIED disables autoPrune/autoCompact/destructive migration
    const m20 = createDurabilityQualificationMachine();
    const p20 = m20.getEffectivePolicy();
    assert.equal(p20.autoPrunePreviousGen, false);
    assert.equal(p20.autoCompact, false);
    assert.equal(p20.allowDestructiveMigration, false);

    // F9B-PROFILE-21: Gate 2 mock approval cannot bypass Gate 3 runtime failure
    const m21 = makeApproved();
    m21.qualifyRuntime(makeCleanRuntimeSnapshot({ dirFsyncProbeOk: false }));
    assert.equal(m21.getState(), QUALIFICATION_STATES.RUNTIME_QUALIFICATION_FAILED);

    // F9B-PROFILE-22: Clean ext4 runtime cannot bypass missing Gate 2 approval
    const m22 = createDurabilityQualificationMachine({ approvalVerifier: MOCK_APPROVING_VERIFIER });
    m22.selectProfile('linux_qualified_v1');
    m22.qualifyRuntime(makeCleanRuntimeSnapshot());
    assert.notEqual(m22.getState(), QUALIFICATION_STATES.LEVEL_B_QUALIFIED);
    assert.equal(m22.getEffectivePolicy().durabilityMode, 'UNVERIFIED');

    // F9B-PROFILE-23: Approval artifact replaced on disk mid-session -> QUALIFICATION_INVALIDATED
    const m23 = makeApproved();
    m23.qualifyRuntime(makeCleanRuntimeSnapshot({ artifactDigest: env.approvalArtifactDigest }));
    m23.revalidate(makeCleanRuntimeSnapshot({ artifactDigest: 'f'.repeat(64) }));
    assert.equal(m23.getState(), QUALIFICATION_STATES.QUALIFICATION_INVALIDATED);

    // F9B-PROFILE-24: Unknown approval state + interrupted commit -> UNVERIFIED + C1_QUARANTINE
    const m24 = createDurabilityQualificationMachine();
    const c24 = m24.classifyInterruptedCommit();
    assert.equal(c24.classification, 'UNVERIFIED');
    assert.equal(c24.action, 'C1_QUARANTINE');
    assert.equal(c24.preserveCandidates, true);
  });
});
