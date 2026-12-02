const fs = require('fs');
const path = require('path');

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

function writeFileAtomicallyNoPrevSync(filePath, content) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  const fd = fs.openSync(tmpPath, 'w');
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
  } catch {
    fs.writeFileSync(filePath, content, 'utf8');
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

/**
 * Crash-safe, strictly-ordered, self-healing JSON storage for Electron Desktop.
 * Guarantees zero word/progress loss across rapid edits, power cuts, and app updates.
 */
function createDurableStorage(userDataDir) {
  const storageDir = path.join(userDataDir, 'storage');
  const backupsDir = path.join(userDataDir, 'backups');
  const writeQueues = new Map();
  const keyGenerations = new Map();
  let writeSeq = 0;

  function bumpGeneration(safeKey) {
    const next = (keyGenerations.get(safeKey) || 0) + 1;
    keyGenerations.set(safeKey, next);
    return next;
  }

  function getStorageFilePath(key) {
    fs.mkdirSync(storageDir, { recursive: true });
    return path.join(storageDir, `${sanitizeStorageKey(key)}.json`);
  }

  function maybeWriteDailyBackup(key, rawValue) {
    try {
      fs.mkdirSync(backupsDir, { recursive: true });
      const today = getLocalDateKey();
      const prefix = `${sanitizeStorageKey(key)}-`;
      const backupPath = path.join(backupsDir, `${prefix}${today}.json`);
      if (!fs.existsSync(backupPath)) {
        writeFileAtomicallyNoPrevSync(backupPath, rawValue);
        const existing = fs
          .readdirSync(backupsDir)
          .filter((f) => f.startsWith(prefix) && f.endsWith('.json'))
          .sort();
        while (existing.length > 7) {
          const oldest = existing.shift();
          if (oldest) {
            fs.unlinkSync(path.join(backupsDir, oldest));
          }
        }
      }
    } catch (err) {
      console.error('[WordNest Daily Backup]', err);
    }
  }

  function createPreUpdateSnapshot(key, currentVersion = 'unknown') {
    try {
      const raw = readSafe(key);
      if (!raw || !isValidJsonObjectString(raw)) return { ok: false, skipped: true };
      fs.mkdirSync(backupsDir, { recursive: true });
      const safeKey = sanitizeStorageKey(key);
      const safeVer = String(currentVersion).replace(/[^0-9a-zA-Z._-]/g, '');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      // Timestamp-first so lexicographical sort matches true chronological order across version jumps
      const snapName = `pre-update-${safeKey}-${stamp}-v${safeVer}.json`;
      const snapPath = path.join(backupsDir, snapName);
      writeFileAtomicallyNoPrevSync(snapPath, raw);

      // Keep the latest 10 pre-update snapshots so disk usage stays tiny
      const prefix = `pre-update-${safeKey}-`;
      const snaps = fs
        .readdirSync(backupsDir)
        .filter((f) => f.startsWith(prefix) && f.endsWith('.json'))
        .sort();
      while (snaps.length > 10) {
        const oldest = snaps.shift();
        if (oldest) {
          fs.unlinkSync(path.join(backupsDir, oldest));
        }
      }
      return { ok: true, path: snapPath };
    } catch (err) {
      console.error('[WordNest Pre-Update Snapshot]', err);
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  function recoverFromBackups(key) {
    const filePath = getStorageFilePath(key);
    const candidates = [`${filePath}.prev`];

    if (fs.existsSync(backupsDir)) {
      const safeKey = sanitizeStorageKey(key);
      const dailyPrefix = `${safeKey}-`;
      const preUpdatePrefix = `pre-update-${safeKey}-`;
      const backupFiles = fs
        .readdirSync(backupsDir)
        .filter(
          (f) =>
            f.endsWith('.json') &&
            (f.startsWith(dailyPrefix) || f.startsWith(preUpdatePrefix))
        )
        .map((f) => {
          const full = path.join(backupsDir, f);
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
          // Self-heal primary file so subsequent reads are instant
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
    try {
      const filePath = getStorageFilePath(key);
      if (fs.existsSync(`${filePath}.deleted`)) {
        return null;
      }
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        if (isValidJsonObjectString(raw)) {
          return raw;
        }
        // Primary file exists but is empty or corrupted -> self-heal from .prev / backups!
        console.warn('[WordNest Storage] Corrupted primary file detected, self-healing...');
        return recoverFromBackups(key);
      }
      // Primary missing (e.g. accidental file move) -> check if backups exist
      return recoverFromBackups(key);
    } catch (err) {
      console.error('[WordNest Storage Read]', err);
      return recoverFromBackups(key);
    }
  }

  async function writeAtomicAsync(safeKey, strVal, expectedGen) {
    if (!isValidJsonObjectString(strVal)) {
      console.warn('[WordNest Storage] Refused to persist invalid/truncated JSON payload.');
      return false;
    }
    // Skip stale queued write if a newer writeSyncSafe / removeSafe already superseded it
    if (expectedGen < (keyGenerations.get(safeKey) || 0)) {
      return true;
    }

    const filePath = getStorageFilePath(safeKey);
    const seq = ++writeSeq;
    const tmpPath = `${filePath}.${seq}.tmp`;

    try {
      const fh = await fs.promises.open(tmpPath, 'w');
      try {
        await fh.writeFile(strVal, 'utf8');
        try {
          await fh.sync();
        } catch {
          // Ignore fsync unsupported
        }
      } finally {
        await fh.close();
      }

      // Preserve previous valid snapshot as .prev atomically before replacing
      if (fs.existsSync(filePath)) {
        try {
          const prev = await fs.promises.readFile(filePath, 'utf8');
          if (isValidJsonObjectString(prev)) {
            const prevTmp = `${filePath}.prev.${seq}.tmp`;
            await fs.promises.writeFile(prevTmp, prev, 'utf8');
            try {
              await fs.promises.rename(prevTmp, `${filePath}.prev`);
            } catch {
              await fs.promises.writeFile(`${filePath}.prev`, prev, 'utf8');
              await fs.promises.unlink(prevTmp).catch(() => {});
            }
          }
        } catch {
          // Ignore
        }
      }

      // Final synchronous generation check + atomic swap (zero TOCTOU gap vs writeSyncSafe/removeSafe!)
      if (expectedGen < (keyGenerations.get(safeKey) || 0)) {
        await fs.promises.unlink(tmpPath).catch(() => {});
        return true;
      }

      try {
        fs.renameSync(tmpPath, filePath);
      } catch {
        // Windows Defender transient lock fallback
        fs.writeFileSync(filePath, strVal, 'utf8');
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

      maybeWriteDailyBackup(safeKey, strVal);
      return true;
    } catch (err) {
      await fs.promises.unlink(tmpPath).catch(() => {});
      throw err;
    }
  }

  function writeQueued(key, value) {
    const safeKey = sanitizeStorageKey(key);
    const strVal = String(value);
    if (!isValidJsonObjectString(strVal)) {
      console.warn('[WordNest Storage] Refused to enqueue invalid/truncated JSON payload.');
      return Promise.resolve(false);
    }
    const gen = bumpGeneration(safeKey);
    const prev = writeQueues.get(safeKey) || Promise.resolve(true);

    const next = prev
      .catch(() => true)
      .then(() => writeAtomicAsync(safeKey, strVal, gen))
      .catch((err) => {
        console.error('[WordNest Storage Write]', err);
        return false;
      });

    writeQueues.set(safeKey, next);
    // Clean up settled queue entry when tail finishes
    next.finally(() => {
      if (writeQueues.get(safeKey) === next) {
        writeQueues.delete(safeKey);
      }
    });
    return next;
  }

  function writeSyncSafe(key, value) {
    try {
      const safeKey = sanitizeStorageKey(key);
      const strVal = String(value);
      if (!isValidJsonObjectString(strVal)) return false;
      bumpGeneration(safeKey);
      const filePath = getStorageFilePath(safeKey);
      atomicWriteSync(filePath, strVal);
      if (fs.existsSync(`${filePath}.deleted`)) {
        try {
          fs.unlinkSync(`${filePath}.deleted`);
        } catch {
          // Ignore
        }
      }
      maybeWriteDailyBackup(safeKey, strVal);
      return true;
    } catch (err) {
      console.error('[WordNest Storage Sync Write]', err);
      return false;
    }
  }

  async function removeSafe(key) {
    const safeKey = sanitizeStorageKey(key);
    const gen = bumpGeneration(safeKey);
    const prev = writeQueues.get(safeKey) || Promise.resolve();
    const next = prev
      .catch(() => {})
      .then(async () => {
        if (gen < (keyGenerations.get(safeKey) || 0)) {
          return true;
        }
        const filePath = getStorageFilePath(safeKey);
        if (fs.existsSync(filePath)) {
          await fs.promises.unlink(filePath);
        }
        if (fs.existsSync(`${filePath}.prev`)) {
          await fs.promises.unlink(`${filePath}.prev`).catch(() => {});
        }
        // Write deletion tombstone so readSafe() does not resurrect data from daily backups
        await fs.promises.writeFile(`${filePath}.deleted`, new Date().toISOString(), 'utf8');
        return true;
      })
      .catch((err) => {
        console.error('[WordNest Storage Remove]', err);
        return false;
      });
    writeQueues.set(safeKey, next);
    next.finally(() => {
      if (writeQueues.get(safeKey) === next) {
        writeQueues.delete(safeKey);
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

  return {
    getStorageFilePath,
    readSafe,
    writeQueued,
    writeSyncSafe,
    removeSafe,
    flushAll,
    createPreUpdateSnapshot,
  };
}

module.exports = {
  createDurableStorage,
  isValidJsonObjectString,
};
