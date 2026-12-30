'use strict';

const fs = require('fs');
const path = require('path');
const { createBackupVaultManager } = require('./backup-vault');
const {
  createDurableStorage,
  isValidJsonObjectString,
  isValidUidHash,
  setActivePartitionUidHash,
} = require('./durable-storage');
const { createLegacyQuarantineManager } = require('./legacy-quarantine');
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

function resolveElectronSession(injectedSession) {
  if (injectedSession) return injectedSession;
  if (process.versions && process.versions.electron) {
    try {
      const electronMod = require('electron');
      return electronMod?.session || null;
    } catch {
      return null;
    }
  }
  return null;
}

function createStorageAndVaultIpc({
  ipcMain,
  app,
  dialog,
  shell,
  safeStorage,
  session: injectedSession = null,
  isTrustedIpcSender,
  getMainWindow = () => null,
  drainExtensionPending = () => [],
  getCapturePairingToken = () => '',
  maxStorageBytes = MAX_STORAGE_SET_BYTES,
  durableStorage: injectedDurableStorage = null,
  secretStore: injectedSecretStore = null,
  backupVault: injectedBackupVault = null,
  legacyQuarantine: injectedLegacyQuarantine = null,
}) {
  const userDataDir = app.getPath('userData');
  let durableStorage = injectedDurableStorage;
  let secretStore = injectedSecretStore;
  let backupVault = injectedBackupVault;
  let legacyQuarantine = injectedLegacyQuarantine;
  let vaultDebounceTimer = null;
  let pendingVaultPayload = null;
  let activeUidHash = null;
  let purgeLockActive = false;
  let approvedVaultDirs = null;
  let defaultVaultBaseDir = null;

  // Fail-closed: start locked on initialization
  setActivePartitionUidHash(userDataDir, null);

  function ensureLegacyQuarantine() {
    if (!legacyQuarantine) {
      legacyQuarantine = createLegacyQuarantineManager({ userDataDir });
    }
    return legacyQuarantine;
  }

  function ensureDurableStorage() {
    if (!durableStorage) {
      // Ruling C-2: Production bootstrap MUST NOT pass any approvalVerifier override;
      // always relies on fail-closed UnimplementedApprovalVerifier default.
      durableStorage = createDurableStorage(userDataDir, {
        partitioned: true,
        app,
      });
    }
    return durableStorage;
  }

  function ensureSecretStore() {
    if (!secretStore) {
      secretStore = createDesktopSecretStore({
        userDataDir,
        safeStorage,
        partitioned: true,
      });
    }
    return secretStore;
  }

  function normalizeDirKey(dir) {
    const resolved = path.resolve(String(dir || ''));
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  }

  function cancelPendingVaultBackup() {
    if (vaultDebounceTimer) {
      clearTimeout(vaultDebounceTimer);
      vaultDebounceTimer = null;
    }
    pendingVaultPayload = null;
  }

  function scheduleContinuousVaultBackup(rawJson) {
    if (!backupVault || !activeUidHash) return;
    const capturedUid = activeUidHash;
    pendingVaultPayload = rawJson;
    if (vaultDebounceTimer) clearTimeout(vaultDebounceTimer);
    vaultDebounceTimer = setTimeout(() => {
      vaultDebounceTimer = null;
      const payload = pendingVaultPayload;
      pendingVaultPayload = null;
      if (payload && backupVault && activeUidHash === capturedUid) {
        backupVault.writeContinuousBackup(payload);
      }
    }, 1500);
  }

  function flushPendingVaultBackup() {
    if (vaultDebounceTimer) {
      clearTimeout(vaultDebounceTimer);
      vaultDebounceTimer = null;
    }
    if (pendingVaultPayload && backupVault && activeUidHash) {
      const payload = pendingVaultPayload;
      pendingVaultPayload = null;
      backupVault.writeContinuousBackup(payload);
    } else {
      pendingVaultPayload = null;
    }
  }

  async function switchActivePartition(uidHash) {
    if (!isValidUidHash(uidHash)) {
      return { ok: false, error: 'INVALID_UID_HASH' };
    }
    // Synchronously cancel any pending debounced vault backup for previous user
    cancelPendingVaultBackup();

    const store = ensureDurableStorage();
    const secrets = ensureSecretStore();

    // Ensure legacy unpartitioned root files are quarantined before mounting any user partition
    try {
      ensureLegacyQuarantine().quarantineLegacyData();
    } catch (err) {
      console.error('[WordNest Legacy Quarantine]', err);
    }

    if (activeUidHash && activeUidHash !== uidHash) {
      await store.flushAll().catch(() => {});
    }

    activeUidHash = uidHash;
    purgeLockActive = false;
    setActivePartitionUidHash(userDataDir, uidHash);
    store.setActivePartition(uidHash);
    secrets.setActivePartition(uidHash);
    if (backupVault && typeof backupVault.setActivePartition === 'function') {
      backupVault.setActivePartition(uidHash);
      if (approvedVaultDirs && defaultVaultBaseDir) {
        // WN-010: Reset approvedVaultDirs on every partition switch so User B never inherits User A's paths
        approvedVaultDirs.clear();
        approvedVaultDirs.add(normalizeDirKey(defaultVaultBaseDir));
        approvedVaultDirs.add(normalizeDirKey(path.join(defaultVaultBaseDir, uidHash)));
        const userVaultDir = backupVault.getStatus()?.vaultDir;
        if (userVaultDir) {
          approvedVaultDirs.add(normalizeDirKey(userVaultDir));
        }
      }
    }
    return { ok: true, uidHash };
  }

  async function lockActivePartition({ purgeSecrets = true, purgePaidPacks = true } = {}) {
    // Synchronously cancel any pending debounced vault backup BEFORE locking
    cancelPendingVaultBackup();

    const store = ensureDurableStorage();
    const secrets = ensureSecretStore();
    const prevUid = activeUidHash;

    if (prevUid) {
      await store.flushAll().catch(() => {});
    }

    // F3 Action 1 (Normal Logout):
    // - Retain learning data (storage/, backups/, exams/) locked inside users/<uidHash>/
    // - Wipe BYOK secrets (wordnest-secrets.enc)
    // - Purge downloaded paid exam packs (exam-packs/)
    if (prevUid) {
      if (purgeSecrets && typeof secrets.clearSecretsForPartition === 'function') {
        secrets.clearSecretsForPartition(prevUid);
      }
      if (purgePaidPacks && typeof store.purgePaidExamPacks === 'function') {
        store.purgePaidExamPacks(prevUid);
      }
    }

    activeUidHash = null;
    purgeLockActive = false;
    setActivePartitionUidHash(userDataDir, null);
    store.setActivePartition(null);
    secrets.setActivePartition(null);
    if (backupVault && typeof backupVault.setActivePartition === 'function') {
      backupVault.setActivePartition(null);
    }
    if (approvedVaultDirs) {
      approvedVaultDirs.clear();
    }
    return { ok: true, locked: true };
  }

  async function deleteUserPartition({ uidHash, confirmDelete = false } = {}) {
    if (confirmDelete !== true) {
      return { ok: false, error: 'CONFIRMATION_REQUIRED' };
    }
    const targetUid = uidHash || activeUidHash;
    if (!isValidUidHash(targetUid)) {
      return { ok: false, error: 'INVALID_UID_HASH' };
    }

    cancelPendingVaultBackup();
    const store = ensureDurableStorage();
    const secrets = ensureSecretStore();

    if (activeUidHash === targetUid) {
      await store.flushAll().catch(() => {});
      activeUidHash = null;
      setActivePartitionUidHash(userDataDir, null);
      store.setActivePartition(null);
      secrets.setActivePartition(null);
      if (backupVault && typeof backupVault.setActivePartition === 'function') {
        backupVault.setActivePartition(null);
      }
    }

    if (typeof secrets.clearSecretsForPartition === 'function') {
      secrets.clearSecretsForPartition(targetUid);
    }
    return store.deletePartitionData(targetUid, { includeExamPacks: true });
  }

  async function clearSessionHttpCache() {
    const electronSession = resolveElectronSession(injectedSession);
    const defaultSession = electronSession?.defaultSession;
    if (!defaultSession) {
      return { ok: true, skipped: true };
    }
    const tasks = [];
    if (typeof defaultSession.clearCache === 'function') {
      tasks.push(defaultSession.clearCache());
    }
    if (typeof defaultSession.clearStorageData === 'function') {
      tasks.push(
        defaultSession.clearStorageData({
          storages: ['serviceworkers', 'cachestorage'],
        })
      );
    }
    await Promise.allSettled(tasks);
    return { ok: true };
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
      if (createPreUpdateSnapshot && activeUidHash) {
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
    const quarantine = ensureLegacyQuarantine();

    // Quarantine any legacy unpartitioned root files immediately on startup
    try {
      quarantine.quarantineLegacyData();
    } catch (err) {
      console.error('[WordNest Legacy Quarantine Startup]', err);
    }

    ipcMain.on('wordnest:storage-get-sync', (event, key) => {
      if (!isTrustedIpcSender(event)) {
        event.returnValue = null;
        return;
      }
      if (!activeUidHash || store.isLocked()) {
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
      if (!activeUidHash || purgeLockActive || store.isLocked()) {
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
      if (!activeUidHash || purgeLockActive || store.isLocked()) {
        throw new Error('PARTITION_LOCKED');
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
      if (!activeUidHash || purgeLockActive || store.isLocked()) return false;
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

    // ═══ W2A-S2 Account Isolation & Session Purge IPCs ═══

    ipcMain.on('wordnest:session-begin-purge-sync', (event) => {
      if (!isTrustedIpcSender(event)) {
        event.returnValue = false;
        return;
      }
      // Synchronously block any further storage writes to the outgoing user's partition
      // during the async purge/account-switch window until switchActivePartition unlocks.
      purgeLockActive = true;
      cancelPendingVaultBackup();
      event.returnValue = true;
    });

    ipcMain.handle('wordnest:partition-set-active', async (event, uidHash) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      return switchActivePartition(uidHash);
    });

    ipcMain.handle('wordnest:partition-lock', async (event, opts) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      return lockActivePartition(opts || {});
    });

    ipcMain.handle('wordnest:partition-delete', async (event, opts) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      return deleteUserPartition(opts || {});
    });

    ipcMain.handle('wordnest:partition-get-active', (event) => {
      if (!isTrustedIpcSender(event)) return null;
      return {
        uidHash: activeUidHash,
        locked: !activeUidHash,
      };
    });

    ipcMain.handle('wordnest:session-clear-http-cache', async (event) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      return clearSessionHttpCache();
    });

    // ═══ W2A-S2 Legacy Quarantine IPCs (Aggregate-Only Before Claim) ═══

    ipcMain.handle('wordnest:legacy-quarantine-status', (event) => {
      if (!isTrustedIpcSender(event)) return null;
      return quarantine.getStatus(activeUidHash);
    });

    ipcMain.handle('wordnest:legacy-quarantine-claim', (event, opts) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      if (!activeUidHash) {
        return { ok: false, code: 'PARTITION_LOCKED', error: 'No active user partition.' };
      }
      const safeOpts = opts && typeof opts === 'object' ? opts : {};
      return quarantine.claimLegacyData({
        uidHash: activeUidHash,
        confirmedOwnerIdentifier: safeOpts.confirmedOwnerIdentifier,
        includeSecrets: safeOpts.includeSecrets === true,
        conflictPolicy:
          safeOpts.conflictPolicy === 'non_destructive_merge' ? 'non_destructive_merge' : 'abort',
      });
    });

    ipcMain.handle('wordnest:legacy-quarantine-dismiss', (event) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      if (!activeUidHash) {
        return { ok: false, error: 'PARTITION_LOCKED' };
      }
      return quarantine.dismissForUser(activeUidHash);
    });

    ipcMain.handle('wordnest:legacy-quarantine-delete', (event, opts) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      const safeOpts = opts && typeof opts === 'object' ? opts : {};
      return quarantine.deleteQuarantinedData({
        confirmed: safeOpts.confirmed === true,
        confirmPhrase: typeof safeOpts.confirmPhrase === 'string' ? safeOpts.confirmPhrase : '',
      });
    });

    // ═══ V3.11 Read-Only Durability Qualification Evidence (No Setter / No Bypass — C-2) ═══
    ipcMain.handle('wordnest:durability-qualification-status', (event) => {
      if (!isTrustedIpcSender(event)) return null;
      return store.qualification ? store.qualification.getEvidence() : null;
    });
  }

  function registerVaultHandlers() {
    defaultVaultBaseDir = path.join(app.getPath('documents'), 'WordNest-Backup');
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
        userDataDir,
        defaultVaultDir: defaultVaultBaseDir,
        safeStorage,
        forbiddenDirs,
        forbiddenSubtrees,
        partitioned: true,
        uidHash: activeUidHash,
      });
    }

    approvedVaultDirs = new Set([normalizeDirKey(defaultVaultBaseDir)]);
    if (activeUidHash) {
      approvedVaultDirs.add(normalizeDirKey(path.join(defaultVaultBaseDir, activeUidHash)));
    }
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
      if (!activeUidHash) return { canceled: true, error: 'PARTITION_LOCKED' };
      const result = await dialog.showOpenDialog(getMainWindow() || undefined, {
        title: 'Chọn thư mục lưu két sao lưu WordNest',
        defaultPath: backupVault.getStatus().vaultDir || path.join(defaultVaultBaseDir, activeUidHash),
        properties: ['openDirectory', 'createDirectory'],
      });
      if (result.canceled || !result.filePaths[0]) return { canceled: true };
      approvedVaultDirs.add(normalizeDirKey(result.filePaths[0]));
      return { canceled: false, path: result.filePaths[0] };
    });

    ipcMain.handle('wordnest:vault-setup', (event, opts) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      if (!activeUidHash) return { ok: false, error: 'PARTITION_LOCKED' };
      const requestedDir = typeof opts?.vaultDir === 'string' ? opts.vaultDir.trim() : '';
      if (requestedDir && !approvedVaultDirs.has(normalizeDirKey(requestedDir))) {
        return {
          ok: false,
          error: 'Vui lòng chọn thư mục sao lưu qua nút "Chọn thư mục" của hệ thống.',
        };
      }
      const res = backupVault.setupVault(opts || {});
      if (res.ok) {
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
      if (!activeUidHash) return { ok: false, error: 'PARTITION_LOCKED' };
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
      if (!activeUidHash) return { ok: false, error: 'PARTITION_LOCKED' };
      return backupVault.unlockWithPassword(password, action);
    });

    ipcMain.handle('wordnest:vault-relock', (event) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      if (!activeUidHash) return { ok: false, error: 'PARTITION_LOCKED' };
      return backupVault.relockVault();
    });

    ipcMain.handle('wordnest:vault-restore', async (event, password, useLatest) => {
      if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
      if (!activeUidHash) return { ok: false, error: 'PARTITION_LOCKED' };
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
      if (!activeUidHash) return { ok: false, error: 'PARTITION_LOCKED' };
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
    ensureLegacyQuarantine,
    getBackupVault: () => backupVault,
    getActiveUidHash: () => activeUidHash,
    switchActivePartition,
    lockActivePartition,
    deleteUserPartition,
    clearSessionHttpCache,
    cancelPendingVaultBackup,
    scheduleContinuousVaultBackup,
    flushPendingVaultBackup,
    flushAllStorageAndVault,
    hasPendingVaultTimer: () => Boolean(vaultDebounceTimer),
  };
}

module.exports = {
  MAX_STORAGE_SET_BYTES,
  createStorageAndVaultIpc,
  validateStoragePayloadSize,
};
