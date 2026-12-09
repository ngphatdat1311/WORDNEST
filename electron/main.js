const { app, BrowserWindow, Menu, dialog, ipcMain, safeStorage, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');
const https = require('https');
const net = require('net');
const fs = require('fs');
const { createBackupVaultManager } = require('./backup-vault');
const { createDurableStorage, isValidJsonObjectString } = require('./durable-storage');

// Allow Flashcard auto-pronounce, speaker buttons & Air Combat audio without Chromium autoplay blocking
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.wordnest.app');
}

const GITHUB_OWNER = 'ngphatdat1311';
const GITHUB_REPO = 'WORDNEST';

let durableStorage = null;
let backupVault = null;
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

function getAllowedAppOrigin() {
  const target =
    process.env.ELECTRON_DEV_URL ||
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

function setupStorageIpc() {
  const store = ensureDurableStorage();

  ipcMain.on('wordnest:storage-get-sync', (event, key) => {
    if (!isTrustedIpcSender(event)) {
      event.returnValue = null;
      return;
    }
    event.returnValue = store.readSafe(key);
  });

  ipcMain.on('wordnest:storage-set-sync', (event, key, value) => {
    if (!isTrustedIpcSender(event)) {
      event.returnValue = false;
      return;
    }
    const strVal = String(value);
    const ok = store.writeSyncSafe(key, strVal);
    if (ok && key === 'wordnest-v2-storage') {
      pendingVaultPayload = strVal;
      flushPendingVaultBackup();
    }
    event.returnValue = ok;
  });

  ipcMain.handle('wordnest:storage-set', async (event, key, value) => {
    if (!isTrustedIpcSender(event)) return false;
    const strVal = String(value);
    const ok = await store.writeQueued(key, strVal);
    if (ok && key === 'wordnest-v2-storage') {
      scheduleContinuousVaultBackup(strVal);
    }
    return ok;
  });

  ipcMain.handle('wordnest:storage-remove', async (event, key) => {
    if (!isTrustedIpcSender(event)) return false;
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
  backupVault = createBackupVaultManager({
    userDataDir: app.getPath('userData'),
    defaultVaultDir,
    safeStorage,
    forbiddenDirs,
  });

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
    return { canceled: false, path: result.filePaths[0] };
  });

  ipcMain.handle('wordnest:vault-setup', (event, opts) => {
    if (!isTrustedIpcSender(event)) return { ok: false, error: 'Unauthorized' };
    const res = backupVault.setupVault(opts || {});
    if (res.ok) {
      // Immediately create the first encrypted compressed snapshot from current stored data
      try {
        const raw = ensureDurableStorage().readSafe('wordnest-v2-storage');
        if (raw) {
          backupVault.writeContinuousBackup(raw);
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
    const payload = rawJson || ensureDurableStorage().readSafe('wordnest-v2-storage');
    if (!payload || !isValidJsonObjectString(String(payload))) {
      return { ok: false, error: 'Dữ liệu sao lưu không hợp lệ hoặc trống.' };
    }
    return backupVault.writeContinuousBackup(String(payload));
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

function waitForServer(url, timeoutMs = 20000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - started > timeoutMs) {
          reject(new Error('WordNest local server timed out'));
          return;
        }
        setTimeout(check, 200);
      });
      req.setTimeout(1500, () => {
        req.destroy();
      });
    };
    check();
  });
}

async function startEmbeddedServer() {
  if (process.env.ELECTRON_DEV_URL) {
    return process.env.ELECTRON_DEV_URL;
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

    // Ignore stdout so an undrained stdout pipe can NEVER deadlock the embedded server
    serverProcess = spawn(process.execPath, [serverEntry], {
      cwd: standaloneDir,
      windowsHide: true,
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        NODE_ENV: 'production',
        PORT: String(port),
        HOSTNAME: '127.0.0.1',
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
            startEmbeddedServer().catch((err) =>
              console.error('[WordNest Server Auto-Restart Failed]', err)
            );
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
    try {
      await Promise.race([
        waitForServer(url),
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
    try {
      serverProcess.kill();
    } catch {
      // Ignore cleanup errors
    }
    serverProcess = null;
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
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Prevent top-level navigation away from the embedded local origin
  mainWindow.webContents.on('will-navigate', (event, navUrl) => {
    const allowedOrigin = getAllowedAppOrigin();
    try {
      const parsed = new URL(navUrl);
      if (allowedOrigin && parsed.origin === allowedOrigin) return;
      event.preventDefault();
      if (isSafeExternalUrl(navUrl)) {
        shell.openExternal(navUrl);
      }
    } catch {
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

  mainWindow.webContents.on('did-start-navigation', (_event, _url, _isInPlace, isMainFrame) => {
    if (isMainFrame) {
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
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function fetchHttpsText(hostname, reqPath, headers = {}) {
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
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode !== 200) {
            reject(new Error(`HTTPS ${hostname} HTTP ${res.statusCode}`));
            return;
          }
          resolve(body);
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
  const raw = await fetchHttpsText(
    'api.github.com',
    `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
    { Accept: 'application/vnd.github+json' }
  );
  return JSON.parse(raw);
}

function extractChangelogForVersion(md, ver) {
  const cleanVer = String(ver || '').replace(/^v/i, '').trim();
  if (!cleanVer || !md) return '';
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const escaped = cleanVer.replace(/\./g, '\\.');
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

function supportsSilentAutoUpdate() {
  if (!app.isPackaged) return false;
  if (process.platform === 'win32') return true;
  if (process.platform === 'linux') return Boolean(process.env.APPIMAGE) && process.arch === 'x64';
  // Unsigned macOS builds cannot pass Squirrel.Mac code-signature verification;
  // return false so user gets the in-app changelog modal with 1-click DMG download instead.
  return false;
}

let updaterInitialized = false;
let manualCheckPending = false;
let installAfterDownload = false;
let updateReadyToInstallOnQuit = false;
let updaterState = {
  status: 'idle',
  currentVersion: app.getVersion(),
  supportsInAppInstall: false,
};

function emitUpdaterState(patch) {
  updaterState = {
    ...updaterState,
    ...patch,
    currentVersion: app.getVersion(),
    supportsInAppInstall: supportsSilentAutoUpdate(),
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
      pendingVaultPayload = latestRaw;
    }
    flushPendingVaultBackup();
  } catch (err) {
    console.error('[WordNest Pre-Update Flush]', err);
  }
}

async function performQuitAndInstall() {
  await flushAllBeforeUpdate();
  // Mark flush complete so before-quit doesn't cancel quitAndInstall!
  updateReadyToInstallOnQuit = false;
  isFlushingBeforeQuit = true;
  stopExtensionCaptureServer();
  stopEmbeddedServer();
  autoUpdater.quitAndInstall(false, true);
}

async function checkGithubReleaseMetadata(manual = false) {
  emitUpdaterState({ status: 'checking', error: undefined, manual });
  try {
    const release = await fetchLatestGithubRelease();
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
        manual,
      });
    }
    return emitUpdaterState({
      status: 'up-to-date',
      latestVersion: currentVer,
      error: undefined,
      manual,
    });
  } catch (err) {
    return emitUpdaterState({
      status: 'error',
      error: err instanceof Error ? err.message : 'Không thể kết nối GitHub Releases lúc này.',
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
    if (!supportsSilentAutoUpdate()) {
      return openExternalUpdateDownload();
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
      });
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (err) {
      installAfterDownload = false;
      emitUpdaterState({
        status: 'error',
        error: err instanceof Error ? err.message : 'Tải bản cập nhật thất bại.',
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
  if (!app.isPackaged || !supportsSilentAutoUpdate()) {
    return checkGithubReleaseMetadata(manual);
  }
  try {
    manualCheckPending = manual;
    emitUpdaterState({ status: 'checking', error: undefined, manual });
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
    setupAppMenu();
    setupStorageIpc();
    setupBackupVaultIpc();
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
      flushPendingVaultBackup();
      stopExtensionCaptureServer();
      stopEmbeddedServer();
      app.quit();
    }
  });

  app.on('before-quit', (event) => {
    if (!isFlushingBeforeQuit && durableStorage) {
      isFlushingBeforeQuit = true;
      event.preventDefault();
      durableStorage
        .flushAll()
        .catch(() => {})
        .finally(() => {
          if (updateReadyToInstallOnQuit) {
            try {
              durableStorage.createPreUpdateSnapshot('wordnest-v2-storage', app.getVersion());
              const latestRaw = durableStorage.readSafe('wordnest-v2-storage');
              if (latestRaw) pendingVaultPayload = latestRaw;
            } catch {
              // Best-effort pre-update snapshot before autoInstallOnAppQuit
            }
          }
          flushPendingVaultBackup();
          stopExtensionCaptureServer();
          stopEmbeddedServer();
          app.quit();
        });
      return;
    }
    flushPendingVaultBackup();
    stopExtensionCaptureServer();
    stopEmbeddedServer();
  });
}
