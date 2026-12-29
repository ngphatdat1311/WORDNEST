'use strict';

const fs = require('fs');
const path = require('path');
const { isValidUidHash, resolveUserPartitionDir } = require('./durable-storage');

const SECRET_FIELDS = ['accessToken', 'refreshToken', 'geminiApiKey'];
const SECRETS_FILENAME = 'wordnest-secrets.enc';

function isStrongSafeStorageAvailable(safeStorage) {
  if (!safeStorage || typeof safeStorage.isEncryptionAvailable !== 'function') {
    return false;
  }
  try {
    if (!safeStorage.isEncryptionAvailable()) return false;
    if (
      process.platform === 'linux' &&
      typeof safeStorage.getSelectedStorageBackend === 'function'
    ) {
      const backend = safeStorage.getSelectedStorageBackend();
      if (backend === 'basic_text' || backend === 'unknown') {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Separates sensitive credentials (Supabase OAuth accessToken/refreshToken & Gemini API key)
 * out of plaintext Zustand storage files (.json / .prev / daily backups / pre-update snapshots)
 * and seals them in an OS-Keychain-encrypted file (Electron safeStorage) with 0o600 permissions.
 *
 * Supports per-user partitioning (`users/<uidHash>/wordnest-secrets.enc`) with fail-closed locking.
 */
function createDesktopSecretStore({
  userDataDir,
  safeStorage,
  partitioned = false,
  uidHash = null,
}) {
  const isPartitioned = Boolean(partitioned || uidHash);
  let activeUidHash = uidHash || null;
  if (uidHash && !isValidUidHash(uidHash)) {
    throw new Error('Invalid uidHash provided to createDesktopSecretStore');
  }

  let lastSealedJson = null;

  function isLocked() {
    return isPartitioned && !activeUidHash;
  }

  function getActiveDir() {
    if (isPartitioned) {
      if (!activeUidHash) return null;
      return resolveUserPartitionDir(userDataDir, activeUidHash);
    }
    return userDataDir;
  }

  function getSecretsPath() {
    const dir = getActiveDir();
    return dir ? path.join(dir, SECRETS_FILENAME) : null;
  }

  function setActivePartition(nextUidHash) {
    lastSealedJson = null;
    if (nextUidHash === null || nextUidHash === undefined) {
      activeUidHash = null;
      return null;
    }
    if (!isValidUidHash(nextUidHash)) {
      throw new Error('Invalid uidHash format');
    }
    activeUidHash = nextUidHash;
    return activeUidHash;
  }

  function getActivePartition() {
    return activeUidHash;
  }

  function canEncrypt() {
    return isStrongSafeStorageAvailable(safeStorage);
  }

  function readSealedSecrets() {
    if (isLocked() || !canEncrypt()) return null;
    const secretsPath = getSecretsPath();
    if (!secretsPath || !fs.existsSync(secretsPath)) return null;
    try {
      const cipherBuf = fs.readFileSync(secretsPath);
      if (!cipherBuf || cipherBuf.length === 0) return null;
      const plain = safeStorage.decryptString(cipherBuf);
      const parsed = JSON.parse(plain);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const out = {};
      for (const field of SECRET_FIELDS) {
        if (typeof parsed[field] === 'string' && parsed[field].length > 0) {
          out[field] = parsed[field];
        }
      }
      return out;
    } catch {
      return null;
    }
  }

  function writeSealedSecrets(secretsObj) {
    if (isLocked() || !canEncrypt()) return false;
    const activeDir = getActiveDir();
    const secretsPath = getSecretsPath();
    if (!activeDir || !secretsPath) return false;

    const cleaned = {};
    let hasAny = false;
    for (const field of SECRET_FIELDS) {
      const val = typeof secretsObj?.[field] === 'string' ? secretsObj[field] : '';
      if (val) {
        cleaned[field] = val;
        hasAny = true;
      }
    }

    if (!hasAny) {
      clearSecrets();
      return true;
    }

    const serialized = JSON.stringify(cleaned);
    if (serialized === lastSealedJson && fs.existsSync(secretsPath)) {
      return true;
    }

    let tmpPath = null;
    try {
      fs.mkdirSync(activeDir, { recursive: true, mode: 0o700 });
      const encrypted = safeStorage.encryptString(serialized);
      tmpPath = `${secretsPath}.tmp.${process.pid}.${Date.now()}`;
      fs.writeFileSync(tmpPath, encrypted, { mode: 0o600 });
      try {
        fs.chmodSync(tmpPath, 0o600);
      } catch {
        // Ignore on Windows
      }
      fs.renameSync(tmpPath, secretsPath);
      tmpPath = null;
      lastSealedJson = serialized;
      return true;
    } catch {
      if (tmpPath) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // Ignore tmp cleanup error
        }
      }
      return false;
    }
  }

  function clearSecrets() {
    lastSealedJson = null;
    const secretsPath = getSecretsPath();
    if (!secretsPath) return;
    try {
      if (fs.existsSync(secretsPath)) {
        fs.unlinkSync(secretsPath);
      }
    } catch {
      // Ignore cleanup error
    }
  }

  function clearSecretsForPartition(targetUidHash) {
    if (!isValidUidHash(targetUidHash)) return false;
    if (activeUidHash === targetUidHash) {
      lastSealedJson = null;
    }
    try {
      const targetPath = path.join(resolveUserPartitionDir(userDataDir, targetUidHash), SECRETS_FILENAME);
      if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Extracts sensitive fields from a persisted Zustand JSON payload, seals them in
   * safeStorage, and returns a scrubbed JSON string safe to write to disk/backups.
   * Fail-closed (SEC-06): if strong OS encryption is unavailable or sealing fails,
   * still scrubs all sensitive keys from the returned JSON so plaintext credentials
   * are NEVER written to disk/backups.
   */
  function stripAndSealFromStorageJson(rawJson) {
    if (typeof rawJson !== 'string') {
      return rawJson;
    }
    if (isLocked() || !canEncrypt()) {
      return scrubSecretsOnly(rawJson);
    }
    try {
      const parsed = JSON.parse(rawJson);
      const cloudSync = parsed?.state?.cloudSync;
      if (!cloudSync || typeof cloudSync !== 'object' || Array.isArray(cloudSync)) {
        return rawJson;
      }

      const extracted = {};
      let hadSecretInPayload = false;
      for (const field of SECRET_FIELDS) {
        if (typeof cloudSync[field] === 'string' && cloudSync[field].length > 0) {
          extracted[field] = cloudSync[field];
          hadSecretInPayload = true;
        }
      }

      if (!writeSealedSecrets(extracted)) {
        return scrubSecretsOnly(rawJson);
      }

      if (!hadSecretInPayload) {
        return rawJson;
      }

      const scrubbedCloudSync = { ...cloudSync };
      for (const field of SECRET_FIELDS) {
        if (field in scrubbedCloudSync) {
          scrubbedCloudSync[field] = '';
        }
      }
      parsed.state = {
        ...parsed.state,
        cloudSync: scrubbedCloudSync,
      };
      return JSON.stringify(parsed);
    } catch {
      return rawJson;
    }
  }

  /**
   * Re-injects OS-encrypted secrets back into the Zustand JSON string when the renderer
   * hydrates from desktop storage. Also transparently migrates any legacy plaintext secrets.
   */
  function rehydrateIntoStorageJson(rawJson) {
    if (isLocked() || typeof rawJson !== 'string' || !canEncrypt()) {
      return rawJson;
    }
    try {
      const parsed = JSON.parse(rawJson);
      const cloudSync = parsed?.state?.cloudSync;
      if (!cloudSync || typeof cloudSync !== 'object' || Array.isArray(cloudSync)) {
        return rawJson;
      }

      const sealed = readSealedSecrets() || {};
      const mergedSecrets = {};
      let needsMigrationSeal = false;
      let changed = false;

      for (const field of SECRET_FIELDS) {
        const plainVal = typeof cloudSync[field] === 'string' ? cloudSync[field] : '';
        const sealedVal = typeof sealed[field] === 'string' ? sealed[field] : '';
        if (plainVal) {
          mergedSecrets[field] = plainVal;
          if (plainVal !== sealedVal) {
            needsMigrationSeal = true;
          }
        } else if (sealedVal) {
          cloudSync[field] = sealedVal;
          mergedSecrets[field] = sealedVal;
          changed = true;
        }
      }

      if (needsMigrationSeal) {
        writeSealedSecrets(mergedSecrets);
      }

      return changed ? JSON.stringify(parsed) : rawJson;
    } catch {
      return rawJson;
    }
  }

  /**
   * Returns a copy of rawJson with all sensitive cloudSync fields blanked out,
   * WITHOUT modifying or deleting the sealed secrets file on disk.
   */
  function scrubSecretsOnly(rawJson) {
    if (typeof rawJson !== 'string') {
      return rawJson;
    }
    try {
      const parsed = JSON.parse(rawJson);
      const cloudSync = parsed?.state?.cloudSync;
      if (!cloudSync || typeof cloudSync !== 'object' || Array.isArray(cloudSync)) {
        return rawJson;
      }
      let changed = false;
      const scrubbedCloudSync = { ...cloudSync };
      for (const field of SECRET_FIELDS) {
        if (typeof scrubbedCloudSync[field] === 'string' && scrubbedCloudSync[field].length > 0) {
          scrubbedCloudSync[field] = '';
          changed = true;
        }
      }
      if (!changed) return rawJson;
      parsed.state = {
        ...parsed.state,
        cloudSync: scrubbedCloudSync,
      };
      return JSON.stringify(parsed);
    } catch {
      return rawJson;
    }
  }

  const store = {
    canEncrypt,
    getSecretsPath,
    setActivePartition,
    getActivePartition,
    isLocked,
    stripAndSealFromStorageJson,
    scrubSecretsOnly,
    rehydrateIntoStorageJson,
    clearSecrets,
    clearSecretsForPartition,
  };

  Object.defineProperty(store, 'secretsPath', {
    enumerable: true,
    get() {
      return getSecretsPath();
    },
  });

  return store;
}

module.exports = {
  createDesktopSecretStore,
  isStrongSafeStorageAvailable,
  SECRET_FIELDS,
};
