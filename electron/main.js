const { app, BrowserWindow, Menu, dialog, ipcMain, safeStorage, session, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const { spawn } = require('child_process');
const crypto = require('crypto');
const path = require('path');
const http = require('http');
const https = require('https');
const net = require('net');
const fs = require('fs');
const { createBackupVaultManager } = require('./backup-vault');
const { createDurableStorage, isValidJsonObjectString } = require('./durable-storage');
const { createDesktopSecretStore } = require('./secret-store');
const { createAiTutorBridge } = require('./ai-tutor-bridge');
const {
  createPrivateUpdateSessionDir,
  detectInstallStrategy,
  downloadFileWithProgress,
  installLinuxDebPackage,
  installMacZipUpdate,
  parseExpectedDigest,
  parseLatestYmlSha512,
  pickSelfUpdateAsset,
  resolveEmbeddedNodeExecPath,
  resolveMacAppBundlePath,
  verifyFileDigest,
} = require('./self-updater');

// Allow Flashcard auto-pronounce, speaker buttons & Air Combat audio without Chromium autoplay blocking
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.wordnest.app');
}

const GITHUB_OWNER = 'ngphatdat1311';
// Public release-only mirror repo so main source code repo (WORDNEST) can stay 100% Private!
const GITHUB_REPO = 'WORDNEST-releases';
const GITHUB_FALLBACK_REPO = 'WORDNEST';

let durableStorage = null;
let secretStore = null;
let backupVault = null;
let aiTutorBridge = null;
let vaultDebounceTimer = null;
let pendingVaultPayload = null;

let mainWindow = null;
let serverProcess = null;
let serverStartPromise = null;
let activeServerUrl = null;
let activeServerPort = null;
let isAppQuitting = false;
let isFlushingBeforeQuit = false;
let serverCrashRetries = 0;
let serverStabilityTimer = null;
let captureServer = null;
let rendererExtensionReady = false;
const pendingExtensionWords = [];
const MAX_PENDING_EXTENSION_WORDS = 200;
const EXTENSION_CAPTURE_PORT = 51789;

function getSafeDevUrl() {
  // Security (H-2): Never honor ELECTRON_DEV_URL in packaged production builds,
  // and restrict dev URLs to loopback hosts only so external origins cannot claim privileged IPC.
  if (app.isPackaged) return null;
  const raw = process.env.ELECTRON_DEV_URL;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    if (
      (u.protocol === 'http:' || u.protocol === 'https:') &&
      (host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1')
    ) {
      return u.toString().replace(/\/$/, '');
    }
  } catch {
    // Ignore malformed ELECTRON_DEV_URL
  }
  return null;
}

function getAllowedAppOrigin() {
  const target =
    getSafeDevUrl() ||
    activeServerUrl ||
    (activeServerPort ? `http://127.0.0.1:${activeServerPort}` : null);
  if (!target) return null;
  try {
    return new URL(target).origin;
  } catch {
    return null;
  }
}

function isTrustedIpcSender(event) {
  const allowedOrigin = getAllowedAppOrigin();
  // Fail-closed: never accept IPC from an unknown/unverified frame or before local origin is known
  if (!allowedOrigin) return false;
  const senderUrl = event?.senderFrame?.url || '';
  if (!senderUrl) return false;
  try {
    return new URL(senderUrl).origin === allowedOrigin;
  } catch {
    return false;
  }
}

function isSafeExternalUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''));
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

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

function setupStorageIpc() {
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
    const rawVal = String(value);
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
    if (!isTrustedIpcSender(event)) return false;
    const rawVal = String(value);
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
    rendererExtensionReady = true;
    const items = pendingExtensionWords.splice(0, pendingExtensionWords.length);
    return items;
  });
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

const BRIDGE_SESSION_TOKEN = crypto.randomBytes(24).toString('hex');

function setupAiTutorIpc() {
  const scriptPath = app.isPackaged
    ? path.join(process.resourcesPath, 'antigravity-tutor-bridge.py')
    : path.join(__dirname, '..', 'scripts', 'antigravity-tutor-bridge.py');
  aiTutorBridge = createAiTutorBridge({
    userDataDir: app.getPath('userData'),
    scriptPath,
    bridgeToken: BRIDGE_SESSION_TOKEN,
  });

  ipcMain.handle('wordnest:tutor-detect', (event) => {
    if (!isTrustedIpcSender(event)) return null;
    return aiTutorBridge.detectEnvironment();
  });

  ipcMain.handle('wordnest:tutor-start-bridge', (event) => {
    if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
    return aiTutorBridge.startBridge();
  });

  ipcMain.handle('wordnest:tutor-stop-bridge', (event) => {
    if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
    return aiTutorBridge.stopBridge();
  });
}

function sanitizeExamFileId(raw) {
  const s = String(raw || '').trim();
  if (!/^[a-zA-Z0-9_-]{2,96}$/.test(s)) return null;
  return s;
}

function setupPdfExamsIpc() {
  const examsDir = path.join(app.getPath('userData'), 'exams');
  const MAX_PDF_BYTES = 50 * 1024 * 1024;

  const ensureDir = () => {
    if (!fs.existsSync(examsDir)) {
      fs.mkdirSync(examsDir, { recursive: true, mode: 0o700 });
    }
  };

  ipcMain.handle('wordnest:pdf-exams-list', (event) => {
    if (!isTrustedIpcSender(event)) return [];
    try {
      ensureDir();
      const papers = [];
      for (const file of fs.readdirSync(examsDir)) {
        if (!file.endsWith('.meta.json')) continue;
        try {
          const raw = fs.readFileSync(path.join(examsDir, file), 'utf8');
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && typeof parsed.id === 'string') {
            papers.push(parsed);
          }
        } catch {
          // Skip corrupt metadata entry
        }
      }
      papers.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      return papers;
    } catch {
      return [];
    }
  });

  ipcMain.handle('wordnest:pdf-exams-save', (event, paper, bytes) => {
    if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
    if (!paper || typeof paper !== 'object') return { ok: false, error: 'Invalid paper' };
    const safeId = sanitizeExamFileId(paper.id);
    if (!safeId) return { ok: false, error: 'Invalid exam ID' };
    const safeStorageId = paper.pdfStorageId ? sanitizeExamFileId(paper.pdfStorageId) : null;

    try {
      ensureDir();
      if (safeStorageId && bytes) {
        const buf = Buffer.isBuffer(bytes)
          ? bytes
          : bytes instanceof Uint8Array
            ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
            : bytes instanceof ArrayBuffer
              ? Buffer.from(bytes)
              : null;
        if (!buf || buf.byteLength === 0 || buf.byteLength > MAX_PDF_BYTES) {
          return { ok: false, error: 'Tệp PDF vượt quá giới hạn 50MB hoặc trống.' };
        }
        const pdfPath = path.join(examsDir, `${safeStorageId}.pdf`);
        const tmpPdf = `${pdfPath}.${Date.now()}.tmp`;
        fs.writeFileSync(tmpPdf, buf, { mode: 0o600 });
        fs.renameSync(tmpPdf, pdfPath);
      }

      const metaPath = path.join(examsDir, `${safeId}.meta.json`);
      const tmpMeta = `${metaPath}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpMeta, JSON.stringify(paper), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpMeta, metaPath);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Lỗi lưu PDF.' };
    }
  });

  ipcMain.handle('wordnest:pdf-exams-load-bytes', (event, storageId) => {
    if (!isTrustedIpcSender(event)) return null;
    const safeStorageId = sanitizeExamFileId(storageId);
    if (!safeStorageId) return null;
    try {
      const pdfPath = path.join(examsDir, `${safeStorageId}.pdf`);
      if (!fs.existsSync(pdfPath)) return null;
      const buf = fs.readFileSync(pdfPath);
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    } catch {
      return null;
    }
  });

  ipcMain.handle('wordnest:pdf-exams-remove', (event, examId, storageId) => {
    if (!isTrustedIpcSender(event)) return { ok: false };
    const safeId = sanitizeExamFileId(examId);
    const safeStorageId = storageId ? sanitizeExamFileId(storageId) : null;
    try {
      if (safeId) {
        const metaPath = path.join(examsDir, `${safeId}.meta.json`);
        if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
      }
      if (safeStorageId) {
        const pdfPath = path.join(examsDir, `${safeStorageId}.pdf`);
        if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
      }
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });

  ipcMain.handle('wordnest:pdf-exams-update-meta', (event, examId, patch) => {
    if (!isTrustedIpcSender(event)) return { ok: false };
    const safeId = sanitizeExamFileId(examId);
    if (!safeId || !patch || typeof patch !== 'object') return { ok: false };
    try {
      const metaPath = path.join(examsDir, `${safeId}.meta.json`);
      if (!fs.existsSync(metaPath)) return { ok: false };
      const existing = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const updated = { ...existing };
      if (typeof patch.latexSource === 'string' && patch.latexSource.trim()) {
        updated.latexSource = patch.latexSource.trim();
      }
      if (
        typeof patch.ocrPageNumber === 'number' &&
        Number.isFinite(patch.ocrPageNumber) &&
        typeof patch.ocrText === 'string' &&
        patch.ocrText.trim()
      ) {
        updated.ocrPagesText = {
          ...(existing.ocrPagesText || {}),
          [Math.max(1, Math.round(patch.ocrPageNumber))]: patch.ocrText.trim(),
        };
      }
      const tmpMeta = `${metaPath}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpMeta, JSON.stringify(updated), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpMeta, metaPath);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });
}

function setupBackupVaultIpc() {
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

  backupVault = createBackupVaultManager({
    userDataDir: app.getPath('userData'),
    defaultVaultDir,
    safeStorage,
    forbiddenDirs,
    forbiddenSubtrees,
  });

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
    const result = await dialog.showOpenDialog(mainWindow || undefined, {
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
      const pick = await dialog.showOpenDialog(mainWindow || undefined, {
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

function isAllowedCaptureOrigin(origin) {
  if (!origin) return true; // Non-browser / extension background fetch without Origin header
  if (origin.startsWith('chrome-extension://') || origin.startsWith('moz-extension://')) {
    return true;
  }
  const appOrigin = getAllowedAppOrigin();
  return Boolean(appOrigin && origin === appOrigin);
}

function startExtensionCaptureServer() {
  if (captureServer) return;
  const captureTimestamps = [];
  const CAPTURE_RATE_LIMIT_MAX = 60;
  const CAPTURE_RATE_WINDOW_MS = 60_000;

  captureServer = http.createServer((req, res) => {
    // Reject DNS rebinding via Host header check
    const host = String(req.headers.host || '').toLowerCase();
    if (
      host !== `127.0.0.1:${EXTENSION_CAPTURE_PORT}` &&
      host !== `localhost:${EXTENSION_CAPTURE_PORT}`
    ) {
      res.writeHead(403);
      res.end();
      return;
    }

    const origin = String(req.headers.origin || '');
    if (!isAllowedCaptureOrigin(origin)) {
      res.writeHead(403);
      res.end();
      return;
    }

    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method !== 'POST' || req.url !== '/capture') {
      res.writeHead(404);
      res.end();
      return;
    }

    const now = Date.now();
    while (captureTimestamps.length > 0 && now - captureTimestamps[0] >= CAPTURE_RATE_WINDOW_MS) {
      captureTimestamps.shift();
    }
    if (captureTimestamps.length >= CAPTURE_RATE_LIMIT_MAX) {
      res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '60' });
      res.end(JSON.stringify({ ok: false, error: 'Too many requests' }));
      return;
    }
    captureTimestamps.push(now);

    const ct = String(req.headers['content-type'] || '').toLowerCase();
    if (!ct.includes('application/json')) {
      res.writeHead(415, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false }));
      return;
    }

    const chunks = [];
    let byteLen = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      if (tooLarge) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      byteLen += buf.length;
      if (byteLen > 4096) {
        tooLarge = true;
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false }));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (tooLarge) return;
      try {
        const body = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(body || '{}');
        const word = String(parsed.word || '').trim().replace(/\s+/g, ' ').slice(0, 60);
        const rawPageUrl = String(parsed.pageUrl || '').slice(0, 300);
        const pageUrl = isSafeExternalUrl(rawPageUrl) ? rawPageUrl : '';
        if (!word) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false }));
          return;
        }
        const item = { word, pageUrl, ts: Date.now() };
        const canDeliverLive =
          rendererExtensionReady &&
          mainWindow &&
          !mainWindow.isDestroyed() &&
          !mainWindow.webContents.isLoading();
        if (canDeliverLive) {
          mainWindow.webContents.send('wordnest:extension-capture', item);
        } else if (!pendingExtensionWords.some((w) => w.word.toLowerCase() === word.toLowerCase())) {
          if (pendingExtensionWords.length >= MAX_PENDING_EXTENSION_WORDS) {
            pendingExtensionWords.shift();
          }
          pendingExtensionWords.push(item);
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false }));
      }
    });
  });

  captureServer.headersTimeout = 5000;
  captureServer.requestTimeout = 5000;

  captureServer.on('error', (err) => {
    console.warn('[WordNest Extension Capture]', err.message);
    captureServer = null;
  });

  captureServer.listen(EXTENSION_CAPTURE_PORT, '127.0.0.1');
}

function stopExtensionCaptureServer() {
  if (captureServer) {
    try {
      captureServer.close();
      if (typeof captureServer.closeAllConnections === 'function') {
        captureServer.closeAllConnections();
      }
    } catch {
      // Ignore cleanup errors
    }
    captureServer = null;
  }
}

function findFreePort(startPort = 3210, attempts = 0) {
  if (attempts >= 50 || startPort > 65000) {
    return Promise.reject(new Error('Could not find a free local port for WordNest server'));
  }
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', () => {
      findFreePort(startPort + 1, attempts + 1).then(resolve, reject);
    });
    srv.listen(startPort, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function waitForServer(url, timeoutMs = 20000, signal) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    let settled = false;
    let retryTimer = null;
    let activeReq = null;

    const cleanup = () => {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (activeReq) {
        try {
          activeReq.destroy();
        } catch {
          // Ignore
        }
        activeReq = null;
      }
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('WordNest local server startup aborted'));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const check = () => {
      if (settled) return;
      const req = http.get(url, (res) => {
        res.resume();
        if (settled) return;
        settled = true;
        activeReq = null;
        cleanup();
        resolve();
      });
      activeReq = req;
      req.on('error', () => {
        if (activeReq === req) activeReq = null;
        if (settled) return;
        if (Date.now() - started > timeoutMs) {
          settled = true;
          cleanup();
          reject(new Error('WordNest local server timed out'));
          return;
        }
        retryTimer = setTimeout(check, 200);
      });
      req.setTimeout(1500, () => {
        req.destroy();
      });
    };
    check();
  });
}

// Public Zero-Secret Cloud Gateway URL for packaged Desktop Apps (Mac/Windows/Linux).
// Contains NO secret keys: authentication uses per-user password + HMAC-signed Bearer session
// minted inside Cloudflare Worker, and AI calls are proxied server-side without exposing API keys.
const DEFAULT_CLOUD_GATEWAY_URL = 'https://wordnest-d1-api.wordnest-phatdat.workers.dev';

const RUNTIME_ENV_ALLOWLIST = new Set([
  'WORDNEST_CLOUD_URL',
  'WORDNEST_AUTH_MODE',
  'WORDNEST_D1_WORKER_URL',
  'WORDNEST_D1_API_SECRET',
  'WORDNEST_SESSION_SECRET',
  'WORDNEST_ADMIN_PASSWORD',
  'GEMINI_API_KEY',
  'TRUSTED_PROXY_HEADER',
]);

function parseRuntimeEnvFile(filePath) {
  const out = {};
  try {
    if (!fs.existsSync(filePath)) return out;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      if (!RUNTIME_ENV_ALLOWLIST.has(key)) continue;
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (val) out[key] = val;
    }
  } catch {
    // Ignore unreadable runtime env file cleanly
  }
  return out;
}

function loadDesktopRuntimeEnv(userDataDir) {
  const merged = {};
  const candidates = [path.join(userDataDir, 'wordnest.env')];
  if (!app.isPackaged) {
    candidates.unshift(path.join(__dirname, '..', '.env.local'));
  }
  for (const candidate of candidates) {
    Object.assign(merged, parseRuntimeEnvFile(candidate));
  }
  // Never override explicit process.env values (preserves test isolation & operator CLI overrides)
  const effective = {};
  for (const [k, v] of Object.entries(merged)) {
    if (process.env[k] === undefined) {
      effective[k] = v;
    }
  }
  return effective;
}

async function startEmbeddedServer() {
  const safeDevUrl = getSafeDevUrl();
  if (safeDevUrl) {
    return safeDevUrl;
  }

  // Reuse the already running embedded server (prevents macOS activate from spawning
  // a second Next.js server on another port and splitting localStorage origins).
  if (activeServerUrl && serverProcess && !serverProcess.killed && serverProcess.exitCode === null) {
    return activeServerUrl;
  }

  // Coalesce concurrent startup calls into one in-flight promise
  if (serverStartPromise) {
    return serverStartPromise;
  }

  serverStartPromise = (async () => {
    const standaloneDir = app.isPackaged
      ? path.join(process.resourcesPath, 'standalone')
      : path.join(__dirname, '..', '.next', 'standalone');
    const serverEntry = path.join(standaloneDir, 'server.js');

    if (!fs.existsSync(serverEntry)) {
      throw new Error(
        `Standalone server not found at ${serverEntry}. Run "npm run build:electron" first.`
      );
    }

    const port = activeServerPort || (await findFreePort(3210));
    activeServerPort = port;
    const url = `http://127.0.0.1:${port}`;

    const userDataDir = app.getPath('userData');
    const desktopRuntimeEnv = loadDesktopRuntimeEnv(userDataDir);
    const explicitLocalMode =
      (process.env.WORDNEST_AUTH_MODE || desktopRuntimeEnv.WORDNEST_AUTH_MODE || '').toLowerCase() ===
        'local_file' || Boolean(process.env.WORDNEST_AUTH_DB_PATH);
    const hasDirectD1 = Boolean(
      (process.env.WORDNEST_D1_WORKER_URL || desktopRuntimeEnv.WORDNEST_D1_WORKER_URL) &&
        (process.env.WORDNEST_D1_API_SECRET || desktopRuntimeEnv.WORDNEST_D1_API_SECRET)
    );
    const defaultCloudEnv =
      !explicitLocalMode && !hasDirectD1
        ? {
            WORDNEST_CLOUD_URL:
              process.env.WORDNEST_CLOUD_URL ||
              desktopRuntimeEnv.WORDNEST_CLOUD_URL ||
              DEFAULT_CLOUD_GATEWAY_URL,
          }
        : {};

    // Ignore stdout so an undrained stdout pipe can NEVER deadlock the embedded server
    // Use the LSUIElement Helper binary on macOS so no stray black `exec` icon appears in the Dock
    serverProcess = spawn(resolveEmbeddedNodeExecPath(), [serverEntry], {
      cwd: standaloneDir,
      windowsHide: true,
      env: {
        ...defaultCloudEnv,
        ...desktopRuntimeEnv,
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        NODE_ENV: 'production',
        PORT: String(port),
        HOSTNAME: '127.0.0.1',
        WORDNEST_BRIDGE_TOKEN: BRIDGE_SESSION_TOKEN,
        WORDNEST_DATA_DIR: path.join(userDataDir, 'auth-data'),
      },
      stdio: ['ignore', 'ignore', 'pipe'],
    });

    let stderrBuf = '';
    let exitedEarly = null;

    serverProcess.on('exit', (code, signal) => {
      exitedEarly = { code, signal };
      if (serverStabilityTimer) {
        clearTimeout(serverStabilityTimer);
        serverStabilityTimer = null;
      }
      const shouldAutoHeal = Boolean(activeServerUrl || serverCrashRetries > 0);
      activeServerUrl = null;
      serverProcess = null;

      // Auto-heal: if embedded Next.js server ever crashes or drops after laptop sleep/wake,
      // transparently respawn on the exact same port so /api/* routes keep working seamlessly!
      if (shouldAutoHeal && !isAppQuitting && serverCrashRetries < 5) {
        serverCrashRetries++;
        console.warn(
          `[WordNest Server] Exited unexpectedly (code=${code}, signal=${signal}). Auto-restarting on port ${port} (attempt ${serverCrashRetries}/5)...`
        );
        setTimeout(() => {
          if (!isAppQuitting && !serverProcess && !serverStartPromise) {
            startEmbeddedServer().catch((err) => {
              activeServerPort = null;
              console.error('[WordNest Server Auto-Restart Failed]', err);
            });
          }
        }, 600 * serverCrashRetries);
      }
    });

    serverProcess.stderr?.on('data', (chunk) => {
      const text = chunk.toString();
      stderrBuf = (stderrBuf + text).slice(-2000);
      console.error('[WordNest Server]', text);
    });

    let checkExit = null;
    const waitAbort = new AbortController();
    try {
      await Promise.race([
        waitForServer(url, 20000, waitAbort.signal),
        new Promise((_resolve, reject) => {
          checkExit = setInterval(() => {
            if (exitedEarly) {
              clearInterval(checkExit);
              checkExit = null;
              reject(
                new Error(
                  `Embedded server exited early (code=${exitedEarly.code}, signal=${exitedEarly.signal}):\n${stderrBuf}`
                )
              );
            }
          }, 100);
        }),
      ]);
    } catch (err) {
      activeServerPort = null;
      // Kill any hung child process so it does not remain orphaned holding the port
      if (serverProcess && !serverProcess.killed) {
        try {
          serverProcess.kill();
        } catch {
          // Ignore
        }
        serverProcess = null;
      }
      throw err;
    } finally {
      waitAbort.abort();
      if (checkExit) {
        clearInterval(checkExit);
        checkExit = null;
      }
    }

    activeServerUrl = url;
    if (serverStabilityTimer) clearTimeout(serverStabilityTimer);
    serverStabilityTimer = setTimeout(() => {
      serverStabilityTimer = null;
      serverCrashRetries = 0;
    }, 30_000);
    return url;
  })();

  try {
    return await serverStartPromise;
  } finally {
    serverStartPromise = null;
  }
}

function stopEmbeddedServer() {
  isAppQuitting = true;
  activeServerUrl = null;
  if (serverStabilityTimer) {
    clearTimeout(serverStabilityTimer);
    serverStabilityTimer = null;
  }
  if (serverProcess && !serverProcess.killed) {
    const proc = serverProcess;
    serverProcess = null;
    try {
      proc.kill('SIGTERM');
      const forceKillTimer = setTimeout(() => {
        try {
          if (proc.exitCode === null && !proc.killed) {
            proc.kill('SIGKILL');
          }
        } catch {
          // Already exited
        }
      }, 800);
      if (typeof forceKillTimer.unref === 'function') forceKillTimer.unref();
    } catch {
      // Ignore cleanup errors
    }
  }
}

function setupAppMenu() {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
    return;
  }
  const template = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        {
          label: 'Kiểm tra cập nhật...',
          click: () => {
            triggerUpdateCheck(true);
          },
        },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        { role: 'close' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow(appUrl) {
  const iconFile = process.platform === 'win32' ? 'icon.ico' : 'icon-512.png';
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 840,
    minWidth: 480,
    minHeight: 620,
    icon: path.join(__dirname, '..', 'assets', 'icons', iconFile),
    backgroundColor: '#F6F2EA',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Open external links in system browser while allowing YouTube iframe embeds
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  // Prevent top-level navigation or HTTP redirects away from the embedded local origin
  const guardTopLevelNavigation = (event, navUrl) => {
    const allowedOrigin = getAllowedAppOrigin();
    try {
      const parsed = new URL(navUrl);
      if (allowedOrigin && parsed.origin === allowedOrigin) return;
      event.preventDefault();
      if (isSafeExternalUrl(navUrl)) {
        shell.openExternal(navUrl).catch(() => {});
      }
    } catch {
      event.preventDefault();
    }
  };
  mainWindow.webContents.on('will-navigate', guardTopLevelNavigation);
  mainWindow.webContents.on('will-redirect', (event, navUrl, _isInPlace, isMainFrame) => {
    if (isMainFrame) {
      guardTopLevelNavigation(event, navUrl);
    }
  });

  // Keyboard zoom shortcuts (Ctrl/Cmd + / - / 0) for Windows & Linux where native menu bar is hidden
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const mod = process.platform === 'darwin' ? input.meta : input.control;
    if (!mod || input.alt) return;
    if (input.key === '=' || input.key === '+') {
      const cur = mainWindow.webContents.getZoomFactor();
      mainWindow.webContents.setZoomFactor(Math.min(1.5, Math.round((cur + 0.1) * 10) / 10));
      event.preventDefault();
    } else if (input.key === '-') {
      const cur = mainWindow.webContents.getZoomFactor();
      mainWindow.webContents.setZoomFactor(Math.max(0.75, Math.round((cur - 0.1) * 10) / 10));
      event.preventDefault();
    } else if (input.key === '0') {
      mainWindow.webContents.setZoomFactor(1.0);
      event.preventDefault();
    }
  });

  // Native mouse Back/Forward buttons on Windows & Linux
  mainWindow.on('app-command', (_e, cmd) => {
    if (cmd === 'browser-backward' && mainWindow?.webContents.navigationHistory.canGoBack()) {
      mainWindow.webContents.navigationHistory.goBack();
    } else if (
      cmd === 'browser-forward' &&
      mainWindow?.webContents.navigationHistory.canGoForward()
    ) {
      mainWindow.webContents.navigationHistory.goForward();
    }
  });

  // Native two-finger swipe Back/Forward on macOS
  // Swiping fingers left-to-right fires 'right' (Go Back); right-to-left fires 'left' (Go Forward)
  mainWindow.on('swipe', (_e, direction) => {
    if (direction === 'right' && mainWindow?.webContents.navigationHistory.canGoBack()) {
      mainWindow.webContents.navigationHistory.goBack();
    } else if (direction === 'left' && mainWindow?.webContents.navigationHistory.canGoForward()) {
      mainWindow.webContents.navigationHistory.goForward();
    }
  });

  mainWindow.webContents.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => {
    if (isMainFrame && !isInPlace) {
      rendererExtensionReady = false;
    }
  });

  // Native right-click Cut/Copy/Paste/SelectAll menu across Windows, macOS & Linux
  mainWindow.webContents.on('context-menu', (_event, params) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const hasSelection = Boolean(params.selectionText && params.selectionText.trim().length > 0);
    if (!params.isEditable && !hasSelection) return;

    const items = params.isEditable
      ? [
          { label: 'Hoàn tác', role: 'undo', enabled: params.editFlags.canUndo },
          { label: 'Làm lại', role: 'redo', enabled: params.editFlags.canRedo },
          { type: 'separator' },
          { label: 'Cắt', role: 'cut', enabled: params.editFlags.canCut },
          { label: 'Sao chép', role: 'copy', enabled: params.editFlags.canCopy },
          { label: 'Dán', role: 'paste', enabled: params.editFlags.canPaste },
          { type: 'separator' },
          { label: 'Chọn tất cả', role: 'selectAll', enabled: params.editFlags.canSelectAll },
        ]
      : [
          { label: 'Sao chép', role: 'copy', enabled: params.editFlags.canCopy },
          { label: 'Chọn tất cả', role: 'selectAll', enabled: params.editFlags.canSelectAll },
        ];

    Menu.buildFromTemplate(items).popup({ window: mainWindow });
  });

  // Preserve Zoom (Ctrl+/- / Ctrl+0) and Fullscreen (F11) shortcuts on Windows & Linux
  if (process.platform !== 'darwin') {
    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || !mainWindow || mainWindow.isDestroyed()) return;
      if (input.key === 'F11') {
        event.preventDefault();
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
        return;
      }
      if (!input.control || input.alt || input.meta) return;
      const wc = mainWindow.webContents;
      if (input.key === '=' || input.key === '+') {
        event.preventDefault();
        wc.setZoomLevel(Math.min(3, wc.getZoomLevel() + 0.5));
      } else if (input.key === '-' || input.key === '_') {
        event.preventDefault();
        wc.setZoomLevel(Math.max(-2, wc.getZoomLevel() - 0.5));
      } else if (input.key === '0') {
        event.preventDefault();
        wc.setZoomLevel(0);
      }
    });
  }

  mainWindow.loadURL(appUrl);

  mainWindow.on('closed', () => {
    rendererExtensionReady = false;
    mainWindow = null;
  });
}

function compareSemver(a, b) {
  const parse = (ver) => {
    const clean = String(ver || '').replace(/^v/i, '').trim();
    const withoutBuild = clean.split('+')[0] || '';
    const [core, pre = ''] = withoutBuild.split('-');
    const nums = core.split('.').map((n) => parseInt(n, 10) || 0);
    return { nums, pre };
  };
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.nums.length, pb.nums.length, 3);
  for (let i = 0; i < len; i++) {
    const diff = (pa.nums[i] || 0) - (pb.nums[i] || 0);
    if (diff !== 0) return diff;
  }
  if (!pa.pre && pb.pre) return 1;
  if (pa.pre && !pb.pre) return -1;
  return pa.pre.localeCompare(pb.pre);
}

function fetchHttpsText(hostname, reqPath, headers = {}, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        hostname,
        path: reqPath,
        headers: {
          'User-Agent': `WordNest-Desktop/${app.getVersion()}`,
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        let total = 0;
        let settled = false;
        res.on('data', (chunk) => {
          if (settled) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          total += buf.length;
          if (total > maxBytes) {
            settled = true;
            res.destroy();
            reject(new Error(`HTTPS ${hostname} response exceeded size limit`));
            return;
          }
          chunks.push(buf);
        });
        res.on('error', (err) => {
          if (settled) return;
          settled = true;
          reject(err);
        });
        res.on('end', () => {
          if (settled) return;
          settled = true;
          if (res.statusCode !== 200) {
            reject(new Error(`HTTPS ${hostname} HTTP ${res.statusCode}`));
            return;
          }
          resolve(Buffer.concat(chunks).toString('utf8'));
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(10000, () => {
      req.destroy(new Error('GitHub request timeout'));
    });
  });
}

async function fetchLatestGithubRelease() {
  for (const repo of [GITHUB_REPO, GITHUB_FALLBACK_REPO]) {
    try {
      const raw = await fetchHttpsText(
        'api.github.com',
        `/repos/${GITHUB_OWNER}/${repo}/releases/latest`,
        { Accept: 'application/vnd.github+json' }
      );
      return JSON.parse(raw);
    } catch (err) {
      if (repo === GITHUB_FALLBACK_REPO) throw err;
    }
  }
  throw new Error('Không thể tải thông tin phát hành mới nhất.');
}

function extractChangelogForVersion(md, ver) {
  const cleanVer = String(ver || '').replace(/^v/i, '').trim();
  if (!cleanVer || !md) return '';
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const escaped = cleanVer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const startRe = new RegExp(`^##\\s+\\[?v?${escaped}\\]?(?:\\s|$|-)`, 'i');
  let collecting = false;
  const out = [];
  for (const line of lines) {
    if (!collecting) {
      if (startRe.test(line.trim())) collecting = true;
      continue;
    }
    if (/^##\s+/.test(line.trim())) break;
    out.push(line);
  }
  return out.join('\n').trim();
}

async function resolveReleaseNotes(release, latestTag) {
  const directBody = String(release?.body || '').trim();
  if (directBody) return directBody;
  try {
    const cl = await fetchHttpsText(
      'raw.githubusercontent.com',
      `/${GITHUB_OWNER}/${GITHUB_REPO}/main/CHANGELOG.md`
    );
    const extracted = extractChangelogForVersion(cl, latestTag);
    if (extracted) return extracted;
  } catch {
    // Fallback cleanly if raw.githubusercontent.com unreachable
  }
  return '';
}

function pickOsDownloadUrl(release) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const findAsset = (re) => assets.find((a) => re.test(a.name || ''))?.browser_download_url;
  if (process.platform === 'win32') {
    return findAsset(/\.exe$/i) || release.html_url;
  }
  if (process.platform === 'darwin') {
    return findAsset(/\.dmg$/i) || release.html_url;
  }
  // Linux builds currently publish x64 (.AppImage / amd64.deb); send non-x64 hosts to the release page
  if (process.arch !== 'x64') {
    return release.html_url;
  }
  if (process.env.APPIMAGE) {
    return findAsset(/\.AppImage$/i) || release.html_url;
  }
  return findAsset(/\.deb$/i) || findAsset(/\.AppImage$/i) || release.html_url;
}

function getInstallStrategy() {
  return detectInstallStrategy({
    isPackaged: app.isPackaged,
    platform: process.platform,
    arch: process.arch,
    env: process.env,
    execPath: process.execPath,
  });
}

function supportsElectronAutoUpdater() {
  return getInstallStrategy() === 'electron-updater-silent';
}

function supportsInAppSelfUpdate() {
  return getInstallStrategy() !== 'external';
}

let updaterInitialized = false;
let manualCheckPending = false;
let installAfterDownload = false;
let selfUpdateInProgress = false;
let latestReleaseCache = null;
let updateReadyToInstallOnQuit = false;
let updaterState = {
  status: 'idle',
  currentVersion: app.getVersion(),
  supportsInAppInstall: false,
  installStrategy: 'external',
};

function emitUpdaterState(patch) {
  updaterState = {
    ...updaterState,
    ...patch,
    currentVersion: app.getVersion(),
    supportsInAppInstall: supportsInAppSelfUpdate(),
    installStrategy: getInstallStrategy(),
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('wordnest:updater-status', updaterState);
  }
  return updaterState;
}

async function flushAllBeforeUpdate() {
  try {
    const store = ensureDurableStorage();
    await Promise.race([
      store.flushAll(),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
    store.createPreUpdateSnapshot('wordnest-v2-storage', app.getVersion());
    const latestRaw = store.readSafe('wordnest-v2-storage');
    if (latestRaw) {
      pendingVaultPayload = ensureSecretStore().scrubSecretsOnly(String(latestRaw));
    }
    flushPendingVaultBackup();
  } catch (err) {
    console.error('[WordNest Pre-Update Flush]', err);
  }
}

async function performQuitAndInstall() {
  emitUpdaterState({
    status: 'installing',
    installHint: 'Đang cài đặt ngầm & khởi động lại WordNest...',
  });
  await flushAllBeforeUpdate();
  // Mark flush complete so before-quit doesn't cancel quitAndInstall!
  updateReadyToInstallOnQuit = false;
  isFlushingBeforeQuit = true;
  aiTutorBridge?.stopBridge();
  stopExtensionCaptureServer();
  stopEmbeddedServer();
  // isSilent=true runs Windows NSIS silently (/S) with zero wizard clicks,
  // and isForceRunAfter=true relaunches WordNest automatically!
  autoUpdater.quitAndInstall(true, true);
}

function getPrivateUpdatesDir() {
  return path.join(app.getPath('userData'), 'updates');
}

async function resolveAssetIntegritySpec(release, asset, strategy, sessionDir) {
  const direct = parseExpectedDigest(asset?.digest);
  if (direct) return direct;

  // Secondary fallback: parse SHA-512 from electron-builder's latest-mac.yml / latest-linux.yml
  const ymlName = strategy === 'darwin-zip-swap' ? 'latest-mac.yml' : 'latest-linux.yml';
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const ymlAsset = assets.find((a) => String(a?.name || '').toLowerCase() === ymlName);
  if (ymlAsset?.browser_download_url) {
    try {
      const ymlPath = path.join(sessionDir, `${Date.now()}-${ymlName}`);
      await downloadFileWithProgress(ymlAsset.browser_download_url, ymlPath, {
        userAgent: `WordNest-Desktop/${app.getVersion()}`,
        timeoutMs: 10000,
        maxBytes: 1024 * 1024,
      });
      const ymlText = fs.readFileSync(ymlPath, 'utf8');
      try {
        fs.unlinkSync(ymlPath);
      } catch {
        // Ignore cleanup error
      }
      const parsed = parseLatestYmlSha512(ymlText, asset.name);
      if (parsed) return parsed;
    } catch {
      // Ignore secondary metadata fetch failure
    }
  }
  return null;
}

async function runCustomInAppSelfUpdate(strategy) {
  if (selfUpdateInProgress) return { ok: true };
  selfUpdateInProgress = true;
  let sessionDir = null;
  let downloadedPath = null;

  try {
    const release = latestReleaseCache || (await fetchLatestGithubRelease());
    latestReleaseCache = release;
    const latestTag = String(release?.tag_name || '').replace(/^v/i, '').trim();
    const currentVer = app.getVersion();
    if (!latestTag || compareSemver(latestTag, currentVer) <= 0) {
      emitUpdaterState({
        status: 'up-to-date',
        latestVersion: currentVer,
        error: undefined,
        installHint: undefined,
      });
      return { ok: false, error: 'Ứng dụng đã ở phiên bản mới nhất.' };
    }

    const asset = pickSelfUpdateAsset(release, strategy);
    if (!asset) {
      selfUpdateInProgress = false;
      return openExternalUpdateDownload();
    }

    const updatesBaseDir = getPrivateUpdatesDir();
    sessionDir = createPrivateUpdateSessionDir(updatesBaseDir, 'dl-');
    const safeFileName = path.basename(asset.name).replace(/[^a-zA-Z0-9._-]/g, '_');
    downloadedPath = path.join(sessionDir, safeFileName);

    emitUpdaterState({
      status: 'downloading',
      progress: { percent: 0, transferredBytes: 0, totalBytes: asset.size || 0, bytesPerSecond: 0 },
      error: undefined,
      installHint: undefined,
    });

    await downloadFileWithProgress(asset.url, downloadedPath, {
      userAgent: `WordNest-Desktop/${app.getVersion()}`,
      onProgress: (progress) => {
        emitUpdaterState({ status: 'downloading', progress });
      },
    });

    // Verify cryptographic integrity (SHA-256 from GitHub Release digest or SHA-512 from latest-*.yml)
    emitUpdaterState({
      status: 'installing',
      progress: {
        percent: 100,
        transferredBytes: asset.size || 0,
        totalBytes: asset.size || 0,
        bytesPerSecond: 0,
      },
      installHint: 'Đang kiểm tra chữ ký toàn vẹn SHA-256...',
    });

    const expectedSpec = await resolveAssetIntegritySpec(release, asset, strategy, sessionDir);
    if (!expectedSpec) {
      // Fail-closed: never auto-install an asset whose cryptographic checksum could not be resolved
      emitUpdaterState({
        status: 'error',
        error:
          'Không lấy được mã kiểm tra toàn vẹn SHA-256 từ GitHub. Vui lòng thử lại hoặc tải trực tiếp từ trang Release.',
        installHint: undefined,
      });
      return { ok: false, error: 'Missing integrity digest' };
    }

    const check = await verifyFileDigest(downloadedPath, expectedSpec);
    if (!check.ok) {
      emitUpdaterState({
        status: 'error',
        error: 'Tệp cập nhật không khớp mã kiểm tra SHA-256 (có thể do lỗi mạng). Vui lòng thử lại.',
        installHint: undefined,
      });
      return { ok: false, error: 'Checksum mismatch' };
    }

    if (strategy === 'linux-deb-pkexec') {
      emitUpdaterState({
        status: 'installing',
        installHint:
          'Đang sao lưu dữ liệu & cài đặt gói .deb — vui lòng nhập mật khẩu hệ thống Ubuntu/Linux để hoàn tất...',
      });
      // Flush all pending storage & pre-update snapshot BEFORE dpkg replaces installed files
      await flushAllBeforeUpdate();
      const installRes = await installLinuxDebPackage(downloadedPath, { expectedSpec });
      if (installRes.cancelled) {
        emitUpdaterState({ status: 'available', progress: undefined, installHint: undefined });
        return { ok: false, cancelled: true };
      }
      if (!installRes.ok) {
        emitUpdaterState({
          status: 'error',
          error: installRes.error || 'Cài đặt gói .deb thất bại.',
          installHint: undefined,
        });
        return { ok: false, error: installRes.error };
      }

      emitUpdaterState({
        status: 'installing',
        installHint: 'Cài đặt hoàn tất! Đang khởi động lại WordNest...',
      });
      await flushAllBeforeUpdate();
      // Clean downloaded .deb staging folder explicitly because app.exit(0) skips finally
      if (sessionDir) {
        try {
          fs.rmSync(sessionDir, { recursive: true, force: true });
        } catch {
          // Ignore cleanup error
        }
        sessionDir = null;
      }
      isFlushingBeforeQuit = true;
      aiTutorBridge?.stopBridge();
      stopExtensionCaptureServer();
      stopEmbeddedServer();
      app.releaseSingleInstanceLock();
      const relaunchExec = fs.existsSync('/opt/WordNest/wordnest')
        ? '/opt/WordNest/wordnest'
        : process.execPath;
      app.relaunch({ execPath: relaunchExec });
      app.exit(0);
      return { ok: true };
    }

    if (strategy === 'darwin-zip-swap') {
      const targetAppPath = resolveMacAppBundlePath(process.execPath);
      if (!targetAppPath) {
        selfUpdateInProgress = false;
        return openExternalUpdateDownload();
      }
      emitUpdaterState({
        status: 'installing',
        installHint: 'Đang giải nén & cập nhật WordNest.app — app sẽ tự khởi động lại...',
      });
      const macRes = await installMacZipUpdate({
        zipPath: downloadedPath,
        targetAppPath,
        stagingBaseDir: updatesBaseDir,
        expectedSpec,
        pid: process.pid,
        onBeforeExit: flushAllBeforeUpdate,
        onBeforeRelaunch: () => {
          try {
            app.releaseSingleInstanceLock();
          } catch {
            // Ignore
          }
        },
      });
      if (macRes.cancelled) {
        emitUpdaterState({ status: 'available', progress: undefined, installHint: undefined });
        return { ok: false, cancelled: true };
      }
      if (!macRes.ok) {
        emitUpdaterState({
          status: 'error',
          error: macRes.error || 'Cập nhật WordNest.app trên macOS thất bại.',
          installHint: undefined,
        });
        return { ok: false, error: macRes.error };
      }
      if (macRes.shouldExitNow) {
        isFlushingBeforeQuit = true;
        aiTutorBridge?.stopBridge();
        stopExtensionCaptureServer();
        stopEmbeddedServer();
        app.exit(0);
      }
      return { ok: true };
    }

    return openExternalUpdateDownload();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Tải & cài đặt bản cập nhật thất bại.';
    emitUpdaterState({ status: 'error', error: msg, installHint: undefined });
    return { ok: false, error: msg };
  } finally {
    if (sessionDir) {
      try {
        fs.rmSync(sessionDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup error
      }
    }
    selfUpdateInProgress = false;
  }
}

async function checkGithubReleaseMetadata(manual = false) {
  emitUpdaterState({ status: 'checking', error: undefined, installHint: undefined, manual });
  try {
    const release = await fetchLatestGithubRelease();
    latestReleaseCache = release;
    const latestTag = String(release?.tag_name || '').replace(/^v/i, '').trim();
    const currentVer = app.getVersion();
    if (latestTag && compareSemver(latestTag, currentVer) > 0) {
      const releaseNotes = await resolveReleaseNotes(release, latestTag);
      return emitUpdaterState({
        status: 'available',
        latestVersion: latestTag,
        releaseName: String(release?.name || `WordNest v${latestTag}`),
        releaseDate: release?.published_at || undefined,
        releaseNotes,
        releaseUrl:
          release?.html_url || `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
        downloadUrl: pickOsDownloadUrl(release),
        progress: undefined,
        error: undefined,
        installHint: undefined,
        manual,
      });
    }
    return emitUpdaterState({
      status: 'up-to-date',
      latestVersion: currentVer,
      error: undefined,
      installHint: undefined,
      manual,
    });
  } catch (err) {
    return emitUpdaterState({
      status: 'error',
      error: err instanceof Error ? err.message : 'Không thể kết nối GitHub Releases lúc này.',
      installHint: undefined,
      manual,
    });
  }
}

async function openExternalUpdateDownload() {
  const targetUrl =
    updaterState.downloadUrl ||
    updaterState.releaseUrl ||
    `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
  if (
    !isSafeExternalUrl(targetUrl) ||
    (!targetUrl.startsWith('https://github.com/') &&
      !targetUrl.startsWith('https://objects.githubusercontent.com/'))
  ) {
    return { ok: false, error: 'URL tải bản cài đặt không hợp lệ.' };
  }
  await flushAllBeforeUpdate();
  await shell.openExternal(targetUrl);
  return { ok: true, url: targetUrl };
}

function setupAutoUpdater() {
  ipcMain.handle('wordnest:get-version', (event) => {
    if (!isTrustedIpcSender(event)) return '';
    return app.getVersion();
  });
  ipcMain.handle('wordnest:updater-state', (event) => {
    if (!isTrustedIpcSender(event)) return null;
    return updaterState;
  });
  ipcMain.handle('wordnest:check-updates', (event) => {
    if (!isTrustedIpcSender(event)) return null;
    return triggerUpdateCheck(true);
  });
  ipcMain.handle('wordnest:updater-download', async (event) => {
    if (!isTrustedIpcSender(event)) return { ok: false };
    const strategy = getInstallStrategy();
    if (strategy === 'external') {
      return openExternalUpdateDownload();
    }
    if (strategy === 'linux-deb-pkexec' || strategy === 'darwin-zip-swap') {
      return runCustomInAppSelfUpdate(strategy);
    }
    if (updaterState.status === 'downloaded') {
      await performQuitAndInstall();
      return { ok: true };
    }
    try {
      installAfterDownload = true;
      emitUpdaterState({
        status: 'downloading',
        progress: { percent: 0, transferredBytes: 0, totalBytes: 0, bytesPerSecond: 0 },
        error: undefined,
        installHint: undefined,
      });
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (err) {
      installAfterDownload = false;
      emitUpdaterState({
        status: 'error',
        error: err instanceof Error ? err.message : 'Tải bản cập nhật thất bại.',
        installHint: undefined,
      });
      return { ok: false };
    }
  });
  ipcMain.handle('wordnest:updater-install', async (event) => {
    if (!isTrustedIpcSender(event)) return { ok: false };
    if (updaterState.status === 'downloaded') {
      await performQuitAndInstall();
      return { ok: true };
    }
    return { ok: false };
  });
  ipcMain.handle('wordnest:updater-open-download', async (event) => {
    if (!isTrustedIpcSender(event)) return { ok: false };
    return openExternalUpdateDownload();
  });

  if (!app.isPackaged || updaterInitialized) return;
  updaterInitialized = true;

  // Let the user read the in-app changelog modal first and click "Cài đặt ngay" to download & install!
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', async (info) => {
    const wasManual = manualCheckPending;
    manualCheckPending = false;
    const latestVer = String(info?.version || '').replace(/^v/i, '').trim();
    let releaseNotes = typeof info?.releaseNotes === 'string' ? info.releaseNotes.trim() : '';
    let releaseUrl = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
    let downloadUrl = releaseUrl;
    let releaseDate = info?.releaseDate;
    let releaseName = `WordNest v${latestVer}`;

    // Always enrich from GitHub Release API so the user sees the full formatted Vietnamese changelog!
    try {
      const gh = await fetchLatestGithubRelease();
      latestReleaseCache = gh;
      const ghNotes = await resolveReleaseNotes(gh, latestVer);
      if (ghNotes) releaseNotes = ghNotes;
      if (gh?.html_url) releaseUrl = gh.html_url;
      if (gh?.name) releaseName = gh.name;
      if (gh?.published_at) releaseDate = gh.published_at;
      downloadUrl = pickOsDownloadUrl(gh);
    } catch {
      // Keep electron-updater metadata if GitHub API is rate-limited
    }

    emitUpdaterState({
      status: 'available',
      latestVersion: latestVer,
      releaseName,
      releaseDate,
      releaseNotes,
      releaseUrl,
      downloadUrl,
      progress: undefined,
      error: undefined,
      installHint: undefined,
      manual: wasManual,
    });
  });

  autoUpdater.on('update-not-available', () => {
    const wasManual = manualCheckPending;
    manualCheckPending = false;
    emitUpdaterState({
      status: 'up-to-date',
      latestVersion: app.getVersion(),
      error: undefined,
      installHint: undefined,
      manual: wasManual,
    });
  });

  autoUpdater.on('download-progress', (p) => {
    emitUpdaterState({
      status: 'downloading',
      progress: {
        percent: Math.round((p?.percent || 0) * 10) / 10,
        transferredBytes: p?.transferred || 0,
        totalBytes: p?.total || 0,
        bytesPerSecond: p?.bytesPerSecond || 0,
      },
    });
  });

  autoUpdater.on('update-downloaded', async (info) => {
    manualCheckPending = false;
    updateReadyToInstallOnQuit = true;
    emitUpdaterState({
      status: 'downloaded',
      latestVersion: String(info?.version || updaterState.latestVersion || ''),
      progress: {
        percent: 100,
        transferredBytes: updaterState.progress?.totalBytes || 0,
        totalBytes: updaterState.progress?.totalBytes || 0,
        bytesPerSecond: 0,
      },
    });

    if (installAfterDownload) {
      installAfterDownload = false;
      await performQuitAndInstall();
    }
  });

  autoUpdater.on('error', () => {
    const wasManual = manualCheckPending;
    manualCheckPending = false;
    installAfterDownload = false;
    void checkGithubReleaseMetadata(wasManual);
  });

  // Check silently 4 seconds after launch so startup feels instant
  setTimeout(() => {
    void triggerUpdateCheck(false);
  }, 4000);
}

async function triggerUpdateCheck(manual = false) {
  if (!app.isPackaged || !supportsElectronAutoUpdater()) {
    return checkGithubReleaseMetadata(manual);
  }
  try {
    manualCheckPending = manual;
    emitUpdaterState({ status: 'checking', error: undefined, installHint: undefined, manual });
    await autoUpdater.checkForUpdates();
    return updaterState;
  } catch {
    manualCheckPending = false;
    return checkGithubReleaseMetadata(manual);
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    // Prune any leftover update staging directories (e.g. from prior forced exit)
    try {
      const updatesDir = getPrivateUpdatesDir();
      if (fs.existsSync(updatesDir)) {
        for (const entry of fs.readdirSync(updatesDir)) {
          if (
            entry.startsWith('dl-') ||
            entry.startsWith('mac-swap-') ||
            entry.startsWith('mac-stage-')
          ) {
            fs.rmSync(path.join(updatesDir, entry), { recursive: true, force: true });
          }
        }
      }
    } catch {
      // Non-fatal cleanup
    }

    // Clear stale Chromium HTTP cache & Service Worker cache whenever app upgrades to a new version
    // (preserves localStorage, IndexedDB, cookies, and auth vault 100%!)
    try {
      const versionMarkerPath = path.join(app.getPath('userData'), 'last-launched-version.txt');
      const currentVer = app.getVersion();
      const prevVer = fs.existsSync(versionMarkerPath)
        ? fs.readFileSync(versionMarkerPath, 'utf8').trim()
        : '';
      if (prevVer !== currentVer) {
        if (session?.defaultSession?.clearCache) {
          await session.defaultSession.clearCache().catch(() => {});
        }
        if (session?.defaultSession?.clearStorageData) {
          await session.defaultSession
            .clearStorageData({ storages: ['serviceworkers', 'cachestorage'] })
            .catch(() => {});
        }
        fs.writeFileSync(versionMarkerPath, currentVer, 'utf8');
      }
    } catch {
      // Non-fatal cache refresh
    }

    // Deny-by-default Chromium permissions; strictly validate details.requestingUrl and allow audio-only media
    if (session?.defaultSession?.setPermissionRequestHandler) {
      session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
        const allowedOrigin = getAllowedAppOrigin();
        const candidateUrl = details?.requestingUrl || webContents?.getURL() || '';
        let reqOrigin = '';
        try {
          reqOrigin = new URL(candidateUrl).origin;
        } catch {
          reqOrigin = '';
        }
        const isLocalApp = Boolean(allowedOrigin && reqOrigin === allowedOrigin);
        if (!isLocalApp) {
          callback(false);
          return;
        }
        if (permission === 'media') {
          const mediaTypes = Array.isArray(details?.mediaTypes) ? details.mediaTypes : [];
          // Only allow microphone ('audio'); never grant camera ('video')
          callback(mediaTypes.length > 0 && mediaTypes.every((t) => t === 'audio'));
          return;
        }
        if (permission === 'fullscreen' || permission === 'clipboard-sanitized-write') {
          callback(true);
          return;
        }
        callback(false);
      });
    }
    setupAppMenu();
    setupStorageIpc();
    setupBackupVaultIpc();
    setupAiTutorIpc();
    setupPdfExamsIpc();
    startExtensionCaptureServer();
    try {
      const appUrl = await startEmbeddedServer();
      setupAutoUpdater();
      createWindow(appUrl);
    } catch (err) {
      console.error('Failed to launch WordNest:', err);
      dialog.showErrorBox(
        'WordNest không thể khởi động',
        err instanceof Error ? err.message : String(err)
      );
      app.quit();
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        startEmbeddedServer()
          .then((url) => createWindow(url))
          .catch(() => {});
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      // Let before-quit run ordered flushAll -> vault backup -> server shutdown
      app.quit();
    }
  });

  app.on('before-quit', (event) => {
    if (!isFlushingBeforeQuit && durableStorage) {
      isFlushingBeforeQuit = true;
      event.preventDefault();
      let flushTimeout = null;
      Promise.race([
        durableStorage.flushAll().catch(() => {}),
        new Promise((resolve) => {
          flushTimeout = setTimeout(resolve, 5000);
        }),
      ])
        .finally(() => {
          if (flushTimeout) {
            clearTimeout(flushTimeout);
            flushTimeout = null;
          }
          if (updateReadyToInstallOnQuit) {
            try {
              durableStorage.createPreUpdateSnapshot('wordnest-v2-storage', app.getVersion());
              const latestRaw = durableStorage.readSafe('wordnest-v2-storage');
              if (latestRaw) {
                pendingVaultPayload = ensureSecretStore().scrubSecretsOnly(String(latestRaw));
              }
            } catch {
              // Best-effort pre-update snapshot before autoInstallOnAppQuit
            }
          }
          flushPendingVaultBackup();
          aiTutorBridge?.stopBridge();
          stopExtensionCaptureServer();
          stopEmbeddedServer();
          app.quit();
        });
      return;
    }
    flushPendingVaultBackup();
    aiTutorBridge?.stopBridge();
    stopExtensionCaptureServer();
    stopEmbeddedServer();
  });
}
