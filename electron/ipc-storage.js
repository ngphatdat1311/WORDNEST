'use strict';

const fs = require('fs');
const path = require('path');
const { createBackupVaultManager } = require('./backup-vault');
const { createDurableStorage, isValidJsonObjectString } = require('./durable-storage');
const { createDesktopSecretStore } = require('./secret-store');

const MAX_STORAGE_SET_BYTES = 16 * 1024 * 1024; // 16 MiB IPC payload guard (T8-16)

function validateStoragePayloadSize(rawVal, maxBytes = MAX_STORAGE_SET_BYTES) {
  const bytes = Buffer.byteLength(rawVal, 'utf8');
  if (bytes > maxBytes) {
    const maxMb = Math.max(1, Math.round((maxBytes / (1024 * 1024)) * 10) / 10);
    return {
      ok: false,
      bytes,
      error: `Dữ liệu lưu trữ vượt quá giới hạn ${maxMb}MB (${bytes} > ${maxBytes} bytes).`,
    };
  }
  return { ok: true, bytes };
}

function createStorageAndVaultIpc({
  ipcMain,
  app,
  dialog,
  shell,
  safeStorage,
  isTrustedIpcSender,
  getMainWindow = () => null,
  drainExtensionPending = () => [],
  getCapturePairingToken = () => '',
  maxStorageBytes = MAX_STORAGE_SET_BYTES,
  durableStorage: injectedDurableStorage = null,
  secretStore: injectedSecretStore = null,
  backupVault: injectedBackupVault = null,
}) {
  let durableStorage = injectedDurableStorage;
  let secretStore = injectedSecretStore;
  let backupVault = injectedBackupVault;
  let vaultDebounceTimer = null;
  let pendingVaultPayload = null;

  function ensureDurableStorage() {
    if (!durableStorage) {
      durableStorage = createDurableStorage(app.getPath('userData'));
    }
    return durableStorage;
  }

  function ensureSecretStore() {
    if (!secretStore) {
      secretStore = createDesktopSecretStore({
        userDataDir: app.getPath('userData'),
        safeStorage,
      });
    }
    return secretStore;
  }

  function scheduleContinuousVaultBackup(rawJson) {
    if (!backupVault) return;
    pendingVaultPayload = rawJson;
    if (vaultDebounceTimer) clearTimeout(vaultDebounceTimer);
    vaultDebounceTimer = setTimeout(() => {
      vaultDebounceTimer = null;
      const payload = pendingVaultPayload;
      pendingVaultPayload = null;
      if (payload && backupVault) {
        backupVault.writeContinuousBackup(payload);
      }
    }, 1500);
  }

  function flushPendingVaultBackup() {
    if (vaultDebounceTimer) {
      clearTimeout(vaultDebounceTimer);
      vaultDebounceTimer = null;
    }
    if (pendingVaultPayload && backupVault) {
      const payload = pendingVaultPayload;
      pendingVaultPayload = null;
      backupVault.writeContinuousBackup(payload);
    }
  }

  async function flushAllStorageAndVault({ createPreUpdateSnapshot = false } = {}) {
    const store = durableStorage;
    if (!store) {
      flushPendingVaultBackup();
      return;
    }
    let flushTimeout = null;
    try {
      await Promise.race([
        store.flushAll().catch(() => {}),
        new Promise((resolve) => {
          flushTimeout = setTimeout(resolve, 5000);
        }),
      ]);
      if (createPreUpdateSnapshot) {
        try {
          store.createPreUpdateSnapshot('wordnest-v2-storage', app.getVersion());
          const latestRaw = store.readSafe('wordnest-v2-storage');
          if (latestRaw) {
            pendingVaultPayload = ensureSecretStore().scrubSecretsOnly(String(latestRaw));
          }
        } catch {
          // Best-effort pre-update snapshot
        }
      }
      flushPendingVaultBackup();
    } catch (err) {
      console.error('[WordNest Storage Flush]', err);
    } finally {
      if (flushTimeout) {
        clearTimeout(flushTimeout);
        flushTimeout = null;
      }
    }
  }

  function registerStorageHandlers() {
    const store = ensureDurableStorage();
    const secrets = ensureSecretStore();

    ipcMain.on('wordnest:storage-get-sync', (event, key) => {
      if (!isTrustedIpcSender(event)) {
        event.returnValue = null;
        return;
      }
      const raw = store.readSafe(key);
      event.returnValue =
        raw && key === 'wordnest-v2-storage' ? secrets.rehydrateIntoStorageJson(raw) : raw;
    });

    ipcMain.on('wordnest:storage-set-sync', (event, key, value) => {
      if (!isTrustedIpcSender(event)) {
        event.returnValue = false;
        return;
      }
      const rawVal = String(value ?? '');
      const sizeCheck = validateStoragePayloadSize(rawVal, maxStorageBytes);
      if (!sizeCheck.ok) {
        console.warn('[WordNest Storage Sync]', sizeCheck.error);
        event.returnValue = false;
        return;
      }
      const strVal =
        key === 'wordnest-v2-storage' ? secrets.stripAndSealFromStorageJson(rawVal) : rawVal;
      const ok = store.writeSyncSafe(key, strVal);
      if (ok && key === 'wordnest-v2-storage') {
        pendingVaultPayload = strVal;
        flushPendingVaultBackup();
      }
      event.returnValue = ok;
    });

    ipcMain.handle('wordnest:storage-set', async (event, key, value) => {
      if (!isTrustedIpcSender(event)) {
        throw new Error('Unauthorized IPC sender');
      }
      const rawVal = String(value ?? '');
      const sizeCheck = validateStoragePayloadSize(rawVal, maxStorageBytes);
      if (!sizeCheck.ok) {
        throw new Error(sizeCheck.error);
      }
      const strVal =
        key === 'wordnest-v2-storage' ? secrets.stripAndSealFromStorageJson(rawVal) : rawVal;
      const ok = await store.writeQueued(key, strVal);
      if (ok && key === 'wordnest-v2-storage') {
        scheduleContinuousVaultBackup(strVal);
      }
      return ok;
    });

    ipcMain.handle('wordnest:storage-remove', async (event, key) => {
      if (!isTrustedIpcSender(event)) return false;
      if (key === 'wordnest-v2-storage') {
        secrets.clearSecrets();
      }
      return store.removeSafe(key);
    });

    ipcMain.handle('wordnest:extension-drain', (event) => {
      if (!isTrustedIpcSender(event)) return [];
      return drainExtensionPending();
    });

    ipcMain.handle('wordnest:extension-pairing-token', (event) => {
      if (!isTrustedIpcSender(event)) return '';
      return String(getCapturePairingToken() || '');
    });
  }

  function registerVaultHandlers() {
    const defaultVaultDir = path.join(app.getPath('documents'), 'WordNest-Backup');
    const forbiddenDirs = [];
    for (const key of ['home', 'documents', 'desktop', 'userData']) {
      try {
        forbiddenDirs.push(app.getPath(key));
      } catch {
        // Ignore unavailable platform path
      }
    }
    const forbiddenSubtrees = [];
    try {
      const homeDir = app.getPath('home');
      if (homeDir) {
        forbiddenSubtrees.push(
          path.join(homeDir, '.ssh'),
          path.join(homeDir, '.gnupg'),
          path.join(homeDir, '.config'),
          path.join(homeDir, '.aws')
        );
      }
    } catch {
      // Ignore unavailable home path
    }
    if (process.platform === 'win32') {
      const winRoot = process.env.SystemRoot || 'C:\\Windows';
      forbiddenSubtrees.push(winRoot, 'C:\\Program Files', 'C:\\Program Files (x86)');
    } else {
      forbiddenSubtrees.push('/etc', '/usr', '/bin', '/sbin', '/var', '/System', '/Library');
    }

    if (!backupVault) {
      backupVault = createBackupVaultManager({
        userDataDir: app.getPath('userData'),
        defaultVaultDir,
        safeStorage,
        forbiddenDirs,
        forbiddenSubtrees,
      });
    }

    // Only allow vault-setup to target defaultVaultDir, current persisted vaultDir,
    // or a directory explicitly chosen by the user via OS native dialog.
    const normalizeDirKey = (dir) => {
      const resolved = path.resolve(String(dir || ''));
      return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
    };
    const approvedVaultDirs = new Set([normalizeDirKey(defaultVaultDir)]);
    const initialVaultDir = backupVault.getStatus()?.vaultDir;
    if (initialVaultDir) {
      approvedVaultDirs.add(normalizeDirKey(initialVaultDir));
    }

    ipcMain.handle('wordnest:vault-status', (event) => {
      if (!isTrustedIpcSender(event)) return null;
      return backupVault.getStatus();
    });

    ipcMain.handle('wordnest:vault-pick-dir', async (event) => {
      if (!isTrustedIpcSender(event)) return { canceled: true };
      const result = await dialog.showOpenDialog(getMainWindow() || undefined, {
        title: 'Chọn thư mục lưu két sao lưu WordNest',
        defaultPath: backupVault.getStatus().vaultDir,
        properties: ['openDirectory', 'createDirectory'],
      });
      if (result.canceled || !result.filePaths[0]) return { canceled: true };
      approvedVaultDirs.add(normalizeDirKey(result.filePaths[0]));
      return { canceled: false, path: result.filePaths[0] };
    });

    ipcMain.handle('wordnest:vault-setup', (event, opts) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      const requestedDir = typeof opts?.vaultDir === 'string' ? opts.vaultDir.trim() : '';
      if (requestedDir && !approvedVaultDirs.has(normalizeDirKey(requestedDir))) {
        return {
          ok: false,
          error: 'Vui lòng chọn thư mục sao lưu qua nút "Chọn thư mục" của hệ thống.',
        };
      }
      const res = backupVault.setupVault(opts || {});
      if (res.ok) {
        // Immediately create the first encrypted compressed snapshot from current stored data
        try {
          const raw = ensureDurableStorage().readSafe('wordnest-v2-storage');
          if (raw) {
            const safePayload = ensureSecretStore().scrubSecretsOnly(String(raw));
            backupVault.writeContinuousBackup(safePayload);
          }
        } catch {
          // Ignore if brand new empty state
        }
        return { ok: true, status: backupVault.getStatus() };
      }
      return res;
    });

    ipcMain.handle('wordnest:vault-backup-now', (event, rawJson) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      const rawPayload = rawJson || ensureDurableStorage().readSafe('wordnest-v2-storage');
      if (!rawPayload || !isValidJsonObjectString(String(rawPayload))) {
        return { ok: false, error: 'Dữ liệu sao lưu không hợp lệ hoặc trống.' };
      }
      const sizeCheck = validateStoragePayloadSize(String(rawPayload), maxStorageBytes);
      if (!sizeCheck.ok) {
        return { ok: false, error: sizeCheck.error };
      }
      const safePayload = ensureSecretStore().scrubSecretsOnly(String(rawPayload));
      return backupVault.writeContinuousBackup(safePayload);
    });

    ipcMain.handle('wordnest:vault-unlock', (event, password, action) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      return backupVault.unlockWithPassword(password, action);
    });

    ipcMain.handle('wordnest:vault-relock', (event) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      return backupVault.relockVault();
    });

    ipcMain.handle('wordnest:vault-restore', async (event, password, useLatest) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      let targetFile = null;
      if (!useLatest) {
        const pick = await dialog.showOpenDialog(getMainWindow() || undefined, {
          title: 'Chọn file sao lưu WordNest (.wnbak)',
          defaultPath: backupVault.getStatus().vaultDir,
          filters: [{ name: 'WordNest Protected Backup', extensions: ['wnbak'] }],
          properties: ['openFile'],
        });
        if (pick.canceled || !pick.filePaths[0]) {
          return { ok: false, canceled: true };
        }
        targetFile = pick.filePaths[0];
      }
      return backupVault.restoreFromFile(targetFile, password);
    });

    ipcMain.handle('wordnest:vault-open-folder', async (event) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      const status = backupVault.getStatus();
      if (status.vaultDir && fs.existsSync(status.vaultDir)) {
        const errMsg = await shell.openPath(status.vaultDir);
        if (errMsg) return { ok: false, error: errMsg };
        return { ok: true };
      }
      return { ok: false, error: 'Thư mục sao lưu chưa được tạo.' };
    });
  }

  return {
    registerStorageHandlers,
    registerVaultHandlers,
    ensureDurableStorage,
    ensureSecretStore,
    getBackupVault: () => backupVault,
    scheduleContinuousVaultBackup,
    flushPendingVaultBackup,
    flushAllStorageAndVault,
  };
}

module.exports = {
  MAX_STORAGE_SET_BYTES,
  createStorageAndVaultIpc,
  validateStoragePayloadSize,
};
