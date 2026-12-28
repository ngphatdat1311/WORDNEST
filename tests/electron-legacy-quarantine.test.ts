import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const { deriveUserPartitionHash } = require('../electron/durable-storage.js');
const {
  DELETE_CONFIRM_PHRASE,
  createLegacyQuarantineManager,
  sha256FileSync,
} = require('../electron/legacy-quarantine.js');

function seedLegacyRootData(userDataDir: string) {
  fs.mkdirSync(path.join(userDataDir, 'storage'), { recursive: true });
  fs.mkdirSync(path.join(userDataDir, 'exams'), { recursive: true });

  const storageJson = JSON.stringify({
    state: {
      words: [
        { id: 'w1', word: 'SECRET_LEGACY_WORD_1', meaning: 'bí mật 1' },
        { id: 'w2', word: 'SECRET_LEGACY_WORD_2', meaning: 'bí mật 2' },
      ],
    },
  });
  const storagePath = path.join(userDataDir, 'storage', 'wordnest-v2-storage.json');
  fs.writeFileSync(storagePath, storageJson, 'utf8');

  const pdfMetaPath = path.join(userDataDir, 'exams', 'legacy-exam-1.meta.json');
  fs.writeFileSync(
    pdfMetaPath,
    JSON.stringify({ id: 'legacy-exam-1', title: 'CONFIDENTIAL_PDF_TITLE_999' }),
    'utf8'
  );
  const pdfBinPath = path.join(userDataDir, 'exams', 'legacy-exam-1.pdf');
  fs.writeFileSync(pdfBinPath, Buffer.from('%PDF-1.4 legacy-bytes'));

  const secretsPath = path.join(userDataDir, 'wordnest-secrets.enc');
  fs.writeFileSync(secretsPath, Buffer.from('ENCRYPTED_LEGACY_BYOK_SECRET'));

  return {
    storageSha: sha256FileSync(storagePath),
    pdfSha: sha256FileSync(pdfBinPath),
    secretsSha: sha256FileSync(secretsPath),
  };
}

describe('F2 & F8: Write-Ahead Journaled Crash-Safe Legacy Quarantine', () => {
  it('quarantines legacy root files with SHA-256 verification and returns aggregate-only summary (zero plaintext disclosure)', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-quarantine-basic-'));
    try {
      const hashes = seedLegacyRootData(tmpDir);
      const qm = createLegacyQuarantineManager({ userDataDir: tmpDir });

      const res = qm.quarantineLegacyData();
      assert.equal(res.ok, true);
      assert.equal(res.hasLegacy, true);
      assert.equal(res.phase, 'quarantined');

      // Originals removed from legacy root ONLY after verified copy
      assert.equal(fs.existsSync(path.join(tmpDir, 'storage', 'wordnest-v2-storage.json')), false);
      assert.equal(fs.existsSync(path.join(tmpDir, 'wordnest-secrets.enc')), false);

      // Quarantined copies exist with exact SHA-256
      assert.equal(
        sha256FileSync(path.join(qm.quarantineDataDir, 'storage', 'wordnest-v2-storage.json')),
        hashes.storageSha
      );
      assert.equal(
        sha256FileSync(path.join(qm.quarantineDataDir, 'exams', 'legacy-exam-1.pdf')),
        hashes.pdfSha
      );

      // Aggregate-only status MUST NOT disclose plaintext words, PDF titles, or secrets
      const status = qm.getStatus(deriveUserPartitionHash('user-a'));
      const statusText = JSON.stringify(status);
      assert.equal(status.hasQuarantinedData, true);
      assert.equal(status.summary.wordCount, 2);
      assert.equal(status.summary.pdfCount, 1);
      assert.equal(status.summary.hasSecretsFile, true);
      assert.equal(statusText.includes('SECRET_LEGACY_WORD'), false);
      assert.equal(statusText.includes('CONFIDENTIAL_PDF_TITLE'), false);
      assert.equal(statusText.includes('ENCRYPTED_LEGACY_BYOK'), false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('recovers deterministically from simulated crashes across all 7 write-ahead journal transitions', () => {
    const crashPoints = [
      'before_initial_journal',
      'after_initial_journal',
      'before_copy_item',
      'after_copy_item_before_journal',
      'after_enter_cleanup',
      'before_unlink_source',
      'after_unlink_source',
    ];

    for (const crashPhase of crashPoints) {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `wn-q-crash-${crashPhase}-`));
      try {
        const hashes = seedLegacyRootData(tmpDir);
        const qm = createLegacyQuarantineManager({ userDataDir: tmpDir });

        let crashed = false;
        try {
          qm.quarantineLegacyData({
            faultInject: {
              onPhase(phase: string) {
                if (phase === crashPhase && !crashed) {
                  crashed = true;
                  throw new Error(`SIMULATED_CRASH:${crashPhase}`);
                }
              },
            },
          });
        } catch (err) {
          assert.match(String(err), new RegExp(`SIMULATED_CRASH:${crashPhase}`));
        }
        assert.equal(crashed, true, `Crash must trigger at ${crashPhase}`);

        // Restart & recover cleanly -> zero data loss!
        const recovered = qm.quarantineLegacyData();
        assert.equal(recovered.ok, true);
        assert.equal(recovered.phase, 'quarantined');
        assert.equal(
          sha256FileSync(path.join(qm.quarantineDataDir, 'storage', 'wordnest-v2-storage.json')),
          hashes.storageSha
        );
        assert.equal(
          sha256FileSync(path.join(qm.quarantineDataDir, 'wordnest-secrets.enc')),
          hashes.secretsSha
        );
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }
  });

  it('enforces destination-exists conflict safety (abort default refuses silent overwrite; non_destructive_merge preserves existing files and never overwrites secrets)', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-q-conflict-'));
    try {
      seedLegacyRootData(tmpDir);
      const qm = createLegacyQuarantineManager({ userDataDir: tmpDir });
      qm.quarantineLegacyData();

      const uidA = deriveUserPartitionHash('user-a');
      const partDir = path.join(tmpDir, 'users', uidA);
      fs.mkdirSync(path.join(partDir, 'storage'), { recursive: true });
      const existingStorage = JSON.stringify({ state: { words: [{ id: 'existing', word: 'KEEP_ME' }] } });
      fs.writeFileSync(path.join(partDir, 'storage', 'wordnest-v2-storage.json'), existingStorage, 'utf8');
      fs.writeFileSync(path.join(partDir, 'wordnest-secrets.enc'), 'EXISTING_USER_A_SECRET', 'utf8');

      // 1. Default conflictPolicy: 'abort' MUST refuse silent overwrite
      const abortRes = qm.claimLegacyData({
        uidHash: uidA,
        confirmedOwnerIdentifier: 'user-a@wordnest.vn',
        includeSecrets: true,
        conflictPolicy: 'abort',
      });
      assert.equal(abortRes.ok, false);
      assert.equal(abortRes.code, 'DESTINATION_CONFLICT');
      assert.ok(abortRes.conflictingRelPaths.includes('storage/wordnest-v2-storage.json'));
      // Both existing data and quarantine remain untouched
      assert.equal(
        fs.readFileSync(path.join(partDir, 'storage', 'wordnest-v2-storage.json'), 'utf8'),
        existingStorage
      );
      assert.equal(qm.getStatus(uidA).phase, 'quarantined');

      // 2. Explicit 'non_destructive_merge' stages storage into legacy-imports/ and NEVER overwrites existing secrets
      const mergeRes = qm.claimLegacyData({
        uidHash: uidA,
        confirmedOwnerIdentifier: 'user-a@wordnest.vn',
        includeSecrets: true,
        conflictPolicy: 'non_destructive_merge',
      });
      assert.equal(mergeRes.ok, true);
      assert.equal(mergeRes.phase, 'claimed');
      assert.equal(mergeRes.mergedImportPaths.length, 1);
      assert.match(mergeRes.mergedImportPaths[0], /^legacy-imports\/storage-.*\.json$/);

      // Existing user storage and secrets remain 100% untouched!
      assert.equal(
        fs.readFileSync(path.join(partDir, 'storage', 'wordnest-v2-storage.json'), 'utf8'),
        existingStorage
      );
      assert.equal(
        fs.readFileSync(path.join(partDir, 'wordnest-secrets.enc'), 'utf8'),
        'EXISTING_USER_A_SECRET'
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('recovers safely from crash during claim_staging and claim_committing, and supports dismiss & two-step delete', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-q-claim-crash-'));
    try {
      const hashes = seedLegacyRootData(tmpDir);
      const qm = createLegacyQuarantineManager({ userDataDir: tmpDir });
      qm.quarantineLegacyData();

      const uidA = deriveUserPartitionHash('user-a');
      const uidB = deriveUserPartitionHash('user-b');

      // Dismiss for User A does not affect User B or delete files
      assert.equal(qm.dismissForUser(uidA).ok, true);
      assert.equal(qm.getStatus(uidA).dismissed, true);
      assert.equal(qm.getStatus(uidB).dismissed, false);

      // Crash during claim_staging -> reverts cleanly to 'quarantined' with zero target files written
      assert.throws(() => {
        qm.claimLegacyData({
          uidHash: uidB,
          confirmedOwnerIdentifier: 'user-b@wordnest.vn',
          includeSecrets: false,
          faultInject: {
            onPhase(phase: string) {
              if (phase === 'after_stage_item') throw new Error('CRASH_STAGING');
            },
          },
        });
      }, /CRASH_STAGING/);
      assert.equal(qm.getStatus(uidB).phase, 'quarantined');
      assert.equal(
        fs.existsSync(path.join(tmpDir, 'users', uidB, 'storage', 'wordnest-v2-storage.json')),
        false
      );

      // Crash during claim_committing -> recovery rolls forward cleanly without data loss
      assert.throws(() => {
        qm.claimLegacyData({
          uidHash: uidB,
          confirmedOwnerIdentifier: 'user-b@wordnest.vn',
          includeSecrets: false,
          faultInject: {
            onPhase(phase: string) {
              if (phase === 'after_commit_item') throw new Error('CRASH_COMMITTING');
            },
          },
        });
      }, /CRASH_COMMITTING/);

      const afterRecover = qm.getStatus(uidB);
      assert.equal(afterRecover.phase, 'claimed');
      assert.equal(
        sha256FileSync(path.join(tmpDir, 'users', uidB, 'storage', 'wordnest-v2-storage.json')),
        hashes.storageSha
      );
      // includeSecrets=false -> secrets were NOT claimed
      assert.equal(fs.existsSync(path.join(tmpDir, 'users', uidB, 'wordnest-secrets.enc')), false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    // Separate test for explicit two-step delete
    const tmpDel = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-q-del-'));
    try {
      seedLegacyRootData(tmpDel);
      const qm = createLegacyQuarantineManager({ userDataDir: tmpDel });
      qm.quarantineLegacyData();

      assert.equal(qm.deleteQuarantinedData({ confirmed: true, confirmPhrase: 'WRONG' }).ok, false);
      const delRes = qm.deleteQuarantinedData({
        confirmed: true,
        confirmPhrase: DELETE_CONFIRM_PHRASE,
      });
      assert.equal(delRes.ok, true);
      assert.equal(delRes.phase, 'deleted');
      assert.equal(fs.existsSync(qm.quarantineDataDir), false);
    } finally {
      fs.rmSync(tmpDel, { recursive: true, force: true });
    }
  });
});
