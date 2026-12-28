const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wordnestDesktop', {
  isDesktop: true,
  platform: process.platform,
  storage: {
    getItemSync: (key) => ipcRenderer.sendSync('wordnest:storage-get-sync', key),
    setItemSync: (key, value) => ipcRenderer.sendSync('wordnest:storage-set-sync', key, value),
    setItem: (key, value) => ipcRenderer.invoke('wordnest:storage-set', key, value),
    removeItem: (key) => ipcRenderer.invoke('wordnest:storage-remove', key),
  },
  account: {
    beginSessionPurgeSync: () => ipcRenderer.sendSync('wordnest:session-begin-purge-sync'),
    setActivePartition: (uidHash) => ipcRenderer.invoke('wordnest:partition-set-active', uidHash),
    lockActivePartition: (opts) => ipcRenderer.invoke('wordnest:partition-lock', opts),
    deleteUserPartition: (opts) => ipcRenderer.invoke('wordnest:partition-delete', opts),
    getActivePartition: () => ipcRenderer.invoke('wordnest:partition-get-active'),
    clearSessionHttpCache: () => ipcRenderer.invoke('wordnest:session-clear-http-cache'),
  },
  legacyQuarantine: {
    getStatus: () => ipcRenderer.invoke('wordnest:legacy-quarantine-status'),
    claim: (opts) => ipcRenderer.invoke('wordnest:legacy-quarantine-claim', opts),
    dismiss: () => ipcRenderer.invoke('wordnest:legacy-quarantine-dismiss'),
    deletePermanent: (opts) => ipcRenderer.invoke('wordnest:legacy-quarantine-delete', opts),
  },
  extension: {
    drainPending: () => ipcRenderer.invoke('wordnest:extension-drain'),
    getPairingToken: () => ipcRenderer.invoke('wordnest:extension-pairing-token'),
    onCapture: (callback) => {
      const handler = (_event, item) => callback(item);
      ipcRenderer.on('wordnest:extension-capture', handler);
      return () => ipcRenderer.removeListener('wordnest:extension-capture', handler);
    },
  },
  updater: {
    getVersion: () => ipcRenderer.invoke('wordnest:get-version'),
    getState: () => ipcRenderer.invoke('wordnest:updater-state'),
    checkForUpdates: () => ipcRenderer.invoke('wordnest:check-updates'),
    downloadAndInstall: () => ipcRenderer.invoke('wordnest:updater-download'),
    installNow: () => ipcRenderer.invoke('wordnest:updater-install'),
    openDownload: () => ipcRenderer.invoke('wordnest:updater-open-download'),
    onStatus: (callback) => {
      const handler = (_event, state) => callback(state);
      ipcRenderer.on('wordnest:updater-status', handler);
      return () => ipcRenderer.removeListener('wordnest:updater-status', handler);
    },
  },
  vault: {
    getStatus: () => ipcRenderer.invoke('wordnest:vault-status'),
    pickDir: () => ipcRenderer.invoke('wordnest:vault-pick-dir'),
    setup: (opts) => ipcRenderer.invoke('wordnest:vault-setup', opts),
    backupNow: (rawJson) => ipcRenderer.invoke('wordnest:vault-backup-now', rawJson),
    unlock: (password, action) => ipcRenderer.invoke('wordnest:vault-unlock', password, action),
    relock: () => ipcRenderer.invoke('wordnest:vault-relock'),
    restore: (password, useLatest) => ipcRenderer.invoke('wordnest:vault-restore', password, useLatest),
    openFolder: () => ipcRenderer.invoke('wordnest:vault-open-folder'),
  },
  tutor: {
    detect: () => ipcRenderer.invoke('wordnest:tutor-detect'),
    startBridge: () => ipcRenderer.invoke('wordnest:tutor-start-bridge'),
    stopBridge: () => ipcRenderer.invoke('wordnest:tutor-stop-bridge'),
  },
  pdfExams: {
    list: () => ipcRenderer.invoke('wordnest:pdf-exams-list'),
    save: (paper, bytes) => ipcRenderer.invoke('wordnest:pdf-exams-save', paper, bytes),
    loadBytes: (storageId) => ipcRenderer.invoke('wordnest:pdf-exams-load-bytes', storageId),
    remove: (examId, storageId) => ipcRenderer.invoke('wordnest:pdf-exams-remove', examId, storageId),
    updateMeta: (examId, patch) => ipcRenderer.invoke('wordnest:pdf-exams-update-meta', examId, patch),
  },
});
