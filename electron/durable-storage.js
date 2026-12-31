'use strict';

const crypto = require('crypto');
const fs = require('fs');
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


const {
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
} = require('./durability-qualification');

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

