'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const {
  fsyncDirSync,
  isValidUidHash,
  resolveUserPartitionDir,
  writeFileAtomicallyNoPrevSync,
} = require('./durable-storage');

const QUARANTINE_DIRNAME = 'legacy-quarantine';
const QUARANTINE_VERSION_DIR = 'v1';
const JOURNAL_FILENAME = 'journal.json';
const DELETE_CONFIRM_PHRASE = 'DELETE_LEGACY_QUARANTINE';

const LEGACY_SUBDIRS = ['storage', 'backups', 'exams'];
const LEGACY_ROOT_FILES = ['wordnest-secrets.enc'];

function sha256FileSync(filePath) {
  const hash = crypto.createHash('sha256');
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  return hash.digest('hex');
}

function copyFileVerifiedSync(srcPath, dstPath, expectedSha256) {
  const dstDir = path.dirname(dstPath);
  fs.mkdirSync(dstDir, { recursive: true, mode: 0o700 });
  const tmpPath = `${dstPath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  const data = fs.readFileSync(srcPath);
  const fd = fs.openSync(tmpPath, 'w', 0o600);
  try {
    fs.writeFileSync(fd, data);
    try {
      fs.fsyncSync(fd);
    } catch {
      // Ignore on filesystems without fsync
    }
  } finally {
    fs.closeSync(fd);
  }
  const actualSha256 = sha256FileSync(tmpPath);
  if (actualSha256 !== expectedSha256) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup
    }
    throw new Error(`SHA-256 verification failed for ${path.basename(dstPath)}`);
  }
  fs.renameSync(tmpPath, dstPath);
  fsyncDirSync(dstDir);
  return actualSha256;
}

function walkFilesNoSymlinks(rootDir, baseDir, out = []) {
  if (!fs.existsSync(rootDir)) return out;
  const entries = fs.readdirSync(rootDir);
  for (const name of entries) {
    if (name.endsWith('.tmp')) continue;
    const fullPath = path.join(rootDir, name);
    let st;
    try {
      st = fs.lstatSync(fullPath);
    } catch {
      continue;
    }
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) {
      walkFilesNoSymlinks(fullPath, baseDir, out);
    } else if (st.isFile()) {
      const relPath = path.relative(baseDir, fullPath).split(path.sep).join('/');
      out.push({
        relPath,
        srcPath: fullPath,
        bytes: st.size,
        sha256: sha256FileSync(fullPath),
      });
    }
  }
  return out;
}

function removeEmptyDirsBottomUp(dirPath) {
  if (!fs.existsSync(dirPath)) return;
  try {
    const entries = fs.readdirSync(dirPath);
    for (const name of entries) {
      const full = path.join(dirPath, name);
      try {
        const st = fs.lstatSync(full);
        if (st.isDirectory() && !st.isSymbolicLink()) {
          removeEmptyDirsBottomUp(full);
        }
      } catch {
        // Ignore
      }
    }
    if (fs.readdirSync(dirPath).length === 0) {
      fs.rmdirSync(dirPath);
    }
  } catch {
    // Ignore non-empty or permission errors
  }
}

function computeAggregateSummary(userDataDir, items) {
  let wordCount = 0;
  let pdfCount = 0;
  let hasSecretsFile = false;
  let totalBytes = 0;

  for (const item of items) {
    totalBytes += Number(item.bytes || 0);
    if (item.relPath === 'wordnest-secrets.enc') {
      hasSecretsFile = true;
    }
    if (item.relPath.startsWith('exams/') && item.relPath.endsWith('.pdf')) {
      pdfCount += 1;
    }
    if (item.relPath === 'storage/wordnest-v2-storage.json') {
      try {
        const raw = fs.readFileSync(path.join(userDataDir, item.relPath), 'utf8');
        const parsed = JSON.parse(raw);
        const words = parsed?.state?.words;
        if (Array.isArray(words)) {
          wordCount = words.length;
        }
      } catch {
        // Keep wordCount = 0 on unreadable legacy JSON
      }
    }
  }

  return {
    wordCount,
    pdfCount,
    hasSecretsFile,
    totalFiles: items.length,
    totalBytes,
  };
}

function buildNonCollidingTargetRelPath(relPath, sha256, tsStamp) {
  const shortHash = String(sha256 || '').slice(0, 8) || 'legacy';
  if (relPath === 'storage/wordnest-v2-storage.json') {
    return `legacy-imports/storage-${tsStamp}-${shortHash}.json`;
  }
  if (relPath === 'wordnest-secrets.enc') {
    return null; // NEVER overwrite or duplicate existing secrets file
  }
  const dir = path.posix.dirname(relPath);
  const base = path.posix.basename(relPath);
  if (base.endsWith('.meta.json')) {
    const stem = base.slice(0, -'.meta.json'.length);
    return dir === '.' ? `${stem}-legacy-${shortHash}.meta.json` : `${dir}/${stem}-legacy-${shortHash}.meta.json`;
  }
  const ext = path.posix.extname(base);
  const stem = ext ? base.slice(0, -ext.length) : base;
  const renamed = `${stem}-legacy-${shortHash}${ext}`;
  return dir === '.' ? renamed : `${dir}/${renamed}`;
}

/**
 * Write-Ahead Journaled Crash-Safe Legacy Quarantine (V3 F2 & F8).
 * - Never auto-claims legacy unpartitioned data onto a signed-in user.
 * - Never exposes plaintext words, PDF titles, or BYOK keys before ownership confirmation.
 * - Never silently overwrites existing user partition files during claim.
 */
function createLegacyQuarantineManager({ userDataDir }) {
  const quarantineRoot = path.join(userDataDir, QUARANTINE_DIRNAME);
  const quarantineDataDir = path.join(quarantineRoot, QUARANTINE_VERSION_DIR);
  const journalPath = path.join(quarantineRoot, JOURNAL_FILENAME);

  function readJournal() {
    try {
      if (!fs.existsSync(journalPath)) return null;
      const raw = fs.readFileSync(journalPath, 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  function writeJournal(journal) {
    fs.mkdirSync(quarantineRoot, { recursive: true, mode: 0o700 });
    journal.updatedAt = new Date().toISOString();
    writeFileAtomicallyNoPrevSync(journalPath, JSON.stringify(journal, null, 2));
  }

  function discoverLegacyFiles() {
    const items = [];
    for (const sub of LEGACY_SUBDIRS) {
      const subDir = path.join(userDataDir, sub);
      if (fs.existsSync(subDir)) {
        try {
          if (!fs.lstatSync(subDir).isSymbolicLink()) {
            walkFilesNoSymlinks(subDir, userDataDir, items);
          }
        } catch {
          // Ignore
        }
      }
    }
    for (const rootFile of LEGACY_ROOT_FILES) {
      const fullPath = path.join(userDataDir, rootFile);
      if (fs.existsSync(fullPath)) {
        try {
          const st = fs.lstatSync(fullPath);
          if (st.isFile() && !st.isSymbolicLink()) {
            items.push({
              relPath: rootFile,
              srcPath: fullPath,
              bytes: st.size,
              sha256: sha256FileSync(fullPath),
            });
          }
        } catch {
          // Ignore
        }
      }
    }
    items.sort((a, b) => (a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0));
    return items;
  }

  function runQuarantineCopyPhase(journal, faultInject) {
    for (const item of journal.items) {
      if (item.copyState === 'verified' || item.copyState === 'source_removed') {
        const dstPath = path.join(quarantineDataDir, item.relPath);
        if (fs.existsSync(dstPath) && sha256FileSync(dstPath) === item.sha256) {
          continue;
        }
        // Re-copy if destination was missing or corrupted
        item.copyState = 'pending';
      }

      const srcPath = path.join(userDataDir, item.relPath);
      const dstPath = path.join(quarantineDataDir, item.relPath);

      if (fs.existsSync(dstPath) && sha256FileSync(dstPath) === item.sha256) {
        item.copyState = 'verified';
        writeJournal(journal);
        continue;
      }

      if (!fs.existsSync(srcPath)) {
        throw new Error(`Missing legacy source file during quarantine recovery: ${item.relPath}`);
      }

      faultInject?.onPhase?.('before_copy_item', { relPath: item.relPath });
      copyFileVerifiedSync(srcPath, dstPath, item.sha256);
      faultInject?.onPhase?.('after_copy_item_before_journal', { relPath: item.relPath });
      item.copyState = 'verified';
      writeJournal(journal);
      faultInject?.onPhase?.('after_copy_item_journal', { relPath: item.relPath });
    }

    // Only transition to cleanup after ALL items are verified
    const allVerified = journal.items.every(
      (i) => i.copyState === 'verified' || i.copyState === 'source_removed'
    );
    if (!allVerified) {
      throw new Error('Cannot transition to quarantine_cleanup before all items are verified');
    }

    journal.phase = 'quarantine_cleanup';
    writeJournal(journal);
    faultInject?.onPhase?.('after_enter_cleanup', {});
  }

  function runQuarantineCleanupPhase(journal, faultInject) {
    for (const item of journal.items) {
      const dstPath = path.join(quarantineDataDir, item.relPath);
      if (!fs.existsSync(dstPath) || sha256FileSync(dstPath) !== item.sha256) {
        throw new Error(`Quarantine copy integrity check failed before source unlink: ${item.relPath}`);
      }
      if (item.copyState === 'source_removed') continue;

      const srcPath = path.join(userDataDir, item.relPath);
      faultInject?.onPhase?.('before_unlink_source', { relPath: item.relPath });
      if (fs.existsSync(srcPath)) {
        fs.unlinkSync(srcPath);
        fsyncDirSync(path.dirname(srcPath));
      }
      item.copyState = 'source_removed';
      writeJournal(journal);
      faultInject?.onPhase?.('after_unlink_source', { relPath: item.relPath });
    }

    for (const sub of LEGACY_SUBDIRS) {
      removeEmptyDirsBottomUp(path.join(userDataDir, sub));
    }

    journal.phase = 'quarantined';
    writeJournal(journal);
    faultInject?.onPhase?.('after_quarantined', {});
  }

  function runClaimCommitPhase(journal, faultInject) {
    const claim = journal.claim;
    if (!claim || !isValidUidHash(claim.uidHash)) {
      throw new Error('Invalid claim record in journal');
    }
    const targetPartitionDir = resolveUserPartitionDir(userDataDir, claim.uidHash);
    const stagingDir = path.join(targetPartitionDir, '.claim-staging', claim.claimId);

    for (const cItem of claim.items) {
      if (cItem.state === 'committed' || cItem.state === 'skipped') continue;
      const targetPath = path.join(targetPartitionDir, cItem.targetRelPath);
      const stagedPath = path.join(stagingDir, cItem.stagedRelPath);

      // Recovery idempotency: if already moved and matches SHA-256, mark committed
      if (!fs.existsSync(stagedPath) && fs.existsSync(targetPath)) {
        if (sha256FileSync(targetPath) === cItem.sha256) {
          cItem.state = 'committed';
          writeJournal(journal);
          continue;
        }
      }

      // Exclusive non-overwrite check
      if (fs.existsSync(targetPath)) {
        throw new Error(`DESTINATION_CONFLICT_AT_COMMIT:${cItem.targetRelPath}`);
      }

      if (!fs.existsSync(stagedPath)) {
        // Fallback: re-stage from quarantine copy if staging file was missing
        const qPath = path.join(quarantineDataDir, cItem.sourceRelPath);
        copyFileVerifiedSync(qPath, stagedPath, cItem.sha256);
      }

      faultInject?.onPhase?.('before_commit_item', { targetRelPath: cItem.targetRelPath });
      fs.mkdirSync(path.dirname(targetPath), { recursive: true, mode: 0o700 });
      fs.renameSync(stagedPath, targetPath);
      fsyncDirSync(path.dirname(targetPath));
      cItem.state = 'committed';
      writeJournal(journal);
      faultInject?.onPhase?.('after_commit_item', { targetRelPath: cItem.targetRelPath });
    }

    journal.phase = 'claimed';
    journal.claimedByUidHash = claim.uidHash;
    journal.claimedAt = new Date().toISOString();
    writeJournal(journal);
    faultInject?.onPhase?.('after_claimed', {});

    // Cleanup quarantine data & staging ONLY after phase === 'claimed' is fsync'd
    if (fs.existsSync(quarantineDataDir)) {
      fs.rmSync(quarantineDataDir, { recursive: true, force: true });
    }
    if (fs.existsSync(stagingDir)) {
      fs.rmSync(stagingDir, { recursive: true, force: true });
    }
    removeEmptyDirsBottomUp(path.join(targetPartitionDir, '.claim-staging'));
  }

  function recoverIfNeeded(faultInject = null) {
    const journal = readJournal();
    if (!journal) return null;

    if (journal.phase === 'quarantine_copying') {
      runQuarantineCopyPhase(journal, faultInject);
      runQuarantineCleanupPhase(journal, faultInject);
      return readJournal();
    }

    if (journal.phase === 'quarantine_cleanup') {
      runQuarantineCleanupPhase(journal, faultInject);
      return readJournal();
    }

    if (journal.phase === 'claim_staging') {
      // Zero target files modified -> clean staging and revert safely to 'quarantined'
      if (journal.claim && isValidUidHash(journal.claim.uidHash)) {
        const targetPartitionDir = resolveUserPartitionDir(userDataDir, journal.claim.uidHash);
        const stagingDir = path.join(targetPartitionDir, '.claim-staging', journal.claim.claimId || '');
        if (fs.existsSync(stagingDir)) {
          fs.rmSync(stagingDir, { recursive: true, force: true });
        }
        removeEmptyDirsBottomUp(path.join(targetPartitionDir, '.claim-staging'));
      }
      delete journal.claim;
      journal.phase = 'quarantined';
      writeJournal(journal);
      return readJournal();
    }

    if (journal.phase === 'claim_committing') {
      runClaimCommitPhase(journal, faultInject);
      return readJournal();
    }

    if (journal.phase === 'deleting') {
      if (fs.existsSync(quarantineDataDir)) {
        fs.rmSync(quarantineDataDir, { recursive: true, force: true });
      }
      journal.phase = 'deleted';
      writeJournal(journal);
      return readJournal();
    }

    return journal;
  }

  function quarantineLegacyData({ faultInject = null } = {}) {
    const existing = recoverIfNeeded(faultInject);
    if (existing && existing.phase === 'quarantined') {
      return {
        ok: true,
        hasLegacy: true,
        phase: 'quarantined',
        summary: { ...existing.summary },
      };
    }

    const discovered = discoverLegacyFiles();
    if (discovered.length === 0) {
      return {
        ok: true,
        hasLegacy: false,
        phase: existing ? existing.phase : 'none',
        summary: {
          wordCount: 0,
          pdfCount: 0,
          hasSecretsFile: false,
          totalFiles: 0,
          totalBytes: 0,
        },
      };
    }

    const summary = computeAggregateSummary(userDataDir, discovered);
    const journal = {
      schemaVersion: 1,
      phase: 'quarantine_copying',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      summary,
      dismissedByUidHashes: [],
      items: discovered.map((d) => ({
        relPath: d.relPath,
        bytes: d.bytes,
        sha256: d.sha256,
        copyState: 'pending',
      })),
    };

    faultInject?.onPhase?.('before_initial_journal', {});
    writeJournal(journal);
    faultInject?.onPhase?.('after_initial_journal', {});

    runQuarantineCopyPhase(journal, faultInject);
    runQuarantineCleanupPhase(journal, faultInject);

    return {
      ok: true,
      hasLegacy: true,
      phase: 'quarantined',
      summary: { ...journal.summary },
    };
  }

  function getStatus(uidHash = null) {
    const journal = recoverIfNeeded();
    if (!journal || journal.phase !== 'quarantined') {
      return {
        hasQuarantinedData: false,
        phase: journal ? journal.phase : 'none',
        dismissed: false,
        summary: {
          wordCount: 0,
          pdfCount: 0,
          hasSecretsFile: false,
          totalFiles: 0,
          totalBytes: 0,
        },
      };
    }
    const dismissed = Boolean(
      uidHash &&
        Array.isArray(journal.dismissedByUidHashes) &&
        journal.dismissedByUidHashes.includes(uidHash)
    );
    // Strict aggregate-only disclosure: zero plaintext words, PDF titles, or secrets
    return {
      hasQuarantinedData: true,
      phase: journal.phase,
      dismissed,
      summary: {
        wordCount: Number(journal.summary?.wordCount || 0),
        pdfCount: Number(journal.summary?.pdfCount || 0),
        hasSecretsFile: Boolean(journal.summary?.hasSecretsFile),
        totalFiles: Number(journal.summary?.totalFiles || 0),
        totalBytes: Number(journal.summary?.totalBytes || 0),
      },
    };
  }

  function claimLegacyData({
    uidHash,
    confirmedOwnerIdentifier,
    includeSecrets = false,
    conflictPolicy = 'abort',
    faultInject = null,
  } = {}) {
    if (!isValidUidHash(uidHash)) {
      return { ok: false, code: 'INVALID_UID_HASH', error: 'Invalid user partition hash.' };
    }
    if (typeof confirmedOwnerIdentifier !== 'string' || !confirmedOwnerIdentifier.trim()) {
      return {
        ok: false,
        code: 'OWNER_CONFIRMATION_REQUIRED',
        error: 'Ownership confirmation is required before claiming legacy data.',
      };
    }
    if (conflictPolicy !== 'abort' && conflictPolicy !== 'non_destructive_merge') {
      return { ok: false, code: 'INVALID_CONFLICT_POLICY', error: 'Invalid conflict policy.' };
    }

    const journal = recoverIfNeeded(faultInject);
    if (!journal || journal.phase !== 'quarantined') {
      return {
        ok: false,
        code: 'NO_QUARANTINED_DATA',
        error: 'No quarantined legacy data available to claim.',
      };
    }

    const targetPartitionDir = resolveUserPartitionDir(userDataDir, uidHash);
    const eligibleItems = journal.items.filter(
      (item) => includeSecrets || item.relPath !== 'wordnest-secrets.enc'
    );

    // Pre-flight destination conflict check (ZERO silent overwrite!)
    const conflictingRelPaths = [];
    for (const item of eligibleItems) {
      const targetPath = path.join(targetPartitionDir, item.relPath);
      if (fs.existsSync(targetPath)) {
        conflictingRelPaths.push(item.relPath);
      }
    }

    if (conflictingRelPaths.length > 0 && conflictPolicy === 'abort') {
      return {
        ok: false,
        code: 'DESTINATION_CONFLICT',
        conflictingRelPaths,
        error: 'Destination partition already contains files; refusing silent overwrite.',
      };
    }

    const claimId = `claim-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const tsStamp = new Date().toISOString().replace(/[:.]/g, '-');
    const claimItems = [];
    const mergedImportPaths = [];

    for (const item of eligibleItems) {
      const defaultTargetPath = path.join(targetPartitionDir, item.relPath);
      if (fs.existsSync(defaultTargetPath)) {
        const altRel = buildNonCollidingTargetRelPath(item.relPath, item.sha256, tsStamp);
        if (!altRel) {
          // Colliding wordnest-secrets.enc is NEVER overwritten
          claimItems.push({
            sourceRelPath: item.relPath,
            stagedRelPath: item.relPath,
            targetRelPath: item.relPath,
            sha256: item.sha256,
            state: 'skipped',
          });
          continue;
        }
        if (item.relPath === 'storage/wordnest-v2-storage.json') {
          mergedImportPaths.push(altRel);
        }
        claimItems.push({
          sourceRelPath: item.relPath,
          stagedRelPath: altRel,
          targetRelPath: altRel,
          sha256: item.sha256,
          state: 'pending',
        });
      } else {
        claimItems.push({
          sourceRelPath: item.relPath,
          stagedRelPath: item.relPath,
          targetRelPath: item.relPath,
          sha256: item.sha256,
          state: 'pending',
        });
      }
    }

    const stagingDir = path.join(targetPartitionDir, '.claim-staging', claimId);
    journal.phase = 'claim_staging';
    journal.claim = {
      claimId,
      uidHash,
      includeSecrets: Boolean(includeSecrets),
      conflictPolicy,
      items: claimItems,
    };
    writeJournal(journal);
    faultInject?.onPhase?.('after_enter_claim_staging', { claimId });

    for (const cItem of journal.claim.items) {
      if (cItem.state === 'skipped') continue;
      const qPath = path.join(quarantineDataDir, cItem.sourceRelPath);
      const stagedPath = path.join(stagingDir, cItem.stagedRelPath);
      faultInject?.onPhase?.('before_stage_item', { targetRelPath: cItem.targetRelPath });
      copyFileVerifiedSync(qPath, stagedPath, cItem.sha256);
      cItem.state = 'staged';
      writeJournal(journal);
      faultInject?.onPhase?.('after_stage_item', { targetRelPath: cItem.targetRelPath });
    }

    journal.phase = 'claim_committing';
    writeJournal(journal);
    faultInject?.onPhase?.('after_enter_claim_committing', { claimId });

    runClaimCommitPhase(journal, faultInject);

    return {
      ok: true,
      phase: 'claimed',
      claimedFiles: claimItems.filter((i) => i.state === 'committed').length,
      skippedFiles: claimItems.filter((i) => i.state === 'skipped').length,
      mergedImportPaths,
    };
  }

  function dismissForUser(uidHash) {
    if (!isValidUidHash(uidHash)) {
      return { ok: false, error: 'INVALID_UID_HASH' };
    }
    const journal = recoverIfNeeded();
    if (!journal || journal.phase !== 'quarantined') {
      return { ok: false, error: 'NO_QUARANTINED_DATA' };
    }
    if (!Array.isArray(journal.dismissedByUidHashes)) {
      journal.dismissedByUidHashes = [];
    }
    if (!journal.dismissedByUidHashes.includes(uidHash)) {
      journal.dismissedByUidHashes.push(uidHash);
      writeJournal(journal);
    }
    return { ok: true };
  }

  function deleteQuarantinedData({ confirmed = false, confirmPhrase = '' } = {}) {
    if (confirmed !== true || confirmPhrase !== DELETE_CONFIRM_PHRASE) {
      return {
        ok: false,
        code: 'CONFIRMATION_REQUIRED',
        error: 'Explicit two-step confirmation is required to permanently delete quarantined legacy data.',
      };
    }
    const journal = recoverIfNeeded();
    if (!journal || journal.phase !== 'quarantined') {
      return { ok: false, code: 'NO_QUARANTINED_DATA', error: 'No quarantined data to delete.' };
    }
    journal.phase = 'deleting';
    writeJournal(journal);
    if (fs.existsSync(quarantineDataDir)) {
      fs.rmSync(quarantineDataDir, { recursive: true, force: true });
    }
    journal.phase = 'deleted';
    journal.deletedAt = new Date().toISOString();
    writeJournal(journal);
    return { ok: true, phase: 'deleted' };
  }

  return {
    quarantineRoot,
    quarantineDataDir,
    journalPath,
    discoverLegacyFiles,
    recoverIfNeeded,
    quarantineLegacyData,
    getStatus,
    claimLegacyData,
    dismissForUser,
    deleteQuarantinedData,
  };
}

module.exports = {
  DELETE_CONFIRM_PHRASE,
  createLegacyQuarantineManager,
  sha256FileSync,
};
