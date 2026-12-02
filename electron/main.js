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
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow(appUrl) {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 840,
    minWidth: 480,
    minHeight: 620,
    icon: path.join(__dirname, '..', 'assets', 'icons', 'icon-512.png'),
    backgroundColor: '#F6F2EA',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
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

function fetchLatestGithubRelease() {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        hostname: 'api.github.com',
        path: `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
        headers: {
          'User-Agent': `WordNest-Desktop/${app.getVersion()}`,
          Accept: 'application/vnd.github+json',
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
            reject(new Error(`GitHub API HTTP ${res.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(10000, () => {
      req.destroy(new Error('GitHub Release check timeout'));
    });
  });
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
  if (process.env.APPIMAGE) {
    return findAsset(/\.AppImage$/i) || release.html_url;
  }
  return findAsset(/\.deb$/i) || findAsset(/\.AppImage$/i) || release.html_url;
}

async function checkGithubReleaseFallback(manual = false) {
  try {
    const release = await fetchLatestGithubRelease();
    const latestTag = String(release?.tag_name || '').replace(/^v/i, '');
    const currentVer = app.getVersion();
    if (latestTag && compareSemver(latestTag, currentVer) > 0) {
      const targetUrl = pickOsDownloadUrl(release);
      const { response } = await dialog.showMessageBox(mainWindow || undefined, {
        type: 'info',
        title: 'Đã có bản cập nhật WordNest mới',
        message: `WordNest v${latestTag} đã sẵn sàng! (Hiện tại: v${currentVer})`,
        detail:
          'Toàn bộ từ vựng, tiến độ nghe và lịch ôn FSRS v5 của bạn được lưu riêng và giữ nguyên 100% khi cài đè bản mới.',
        buttons: ['Tải bản mới ngay', 'Để sau'],
        defaultId: 0,
        cancelId: 1,
      });
      if (response === 0 && targetUrl && isSafeExternalUrl(targetUrl)) {
        try {
          const store = ensureDurableStorage();
          await store.flushAll();
          store.createPreUpdateSnapshot('wordnest-v2-storage', currentVer);
          const latestRaw = store.readSafe('wordnest-v2-storage');
          if (latestRaw) pendingVaultPayload = latestRaw;
          flushPendingVaultBackup();
        } catch {
          // Best-effort pre-update snapshot before opening installer link
        }
        shell.openExternal(targetUrl);
      }
      return { status: 'available', latestVersion: latestTag };
    }

    if (manual) {
      await dialog.showMessageBox(mainWindow || undefined, {
        type: 'info',
        title: 'WordNest đã ở bản mới nhất',
        message: `Bạn đang dùng WordNest v${currentVer} mới nhất!`,
        buttons: ['Đóng'],
      });
    }
    return { status: 'up-to-date', currentVersion: currentVer };
  } catch (err) {
    if (manual) {
      await dialog.showMessageBox(mainWindow || undefined, {
        type: 'warning',
        title: 'Không thể kiểm tra cập nhật',
        message: 'Không thể kết nối GitHub Releases lúc này. Vui lòng thử lại sau.',
        detail: err instanceof Error ? err.message : '',
        buttons: ['Đóng'],
      });
    }
    return { status: 'error' };
  }
}

function supportsSilentAutoUpdate() {
  if (!app.isPackaged) return false;
  if (process.platform === 'win32') return true;
  if (process.platform === 'linux') return Boolean(process.env.APPIMAGE);
  // Unsigned macOS builds cannot use Squirrel.Mac — use GitHub Releases fallback cleanly
  return false;
}

let updaterInitialized = false;
let manualCheckPending = false;
let fallbackPromiseForCheck = null;
let updateReadyToInstallOnQuit = false;

function setupAutoUpdater() {
  ipcMain.handle('wordnest:get-version', (event) => {
    if (!isTrustedIpcSender(event)) return '';
    return app.getVersion();
  });
  ipcMain.handle('wordnest:check-updates', (event) => {
    if (!isTrustedIpcSender(event)) return { status: 'error' };
    return triggerUpdateCheck(true);
  });

  if (!app.isPackaged || updaterInitialized) return;
  updaterInitialized = true;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-not-available', () => {
    if (manualCheckPending) {
      manualCheckPending = false;
      dialog.showMessageBox(mainWindow || undefined, {
        type: 'info',
        title: 'WordNest đã ở bản mới nhất',
        message: `Bạn đang dùng WordNest v${app.getVersion()} mới nhất!`,
        buttons: ['Đóng'],
      });
    }
  });

  autoUpdater.on('update-downloaded', async (info) => {
    manualCheckPending = false;
    updateReadyToInstallOnQuit = true;
    const version = info?.version || 'mới';
    const { response } = await dialog.showMessageBox(mainWindow || undefined, {
      type: 'info',
      title: 'Đã tải xong bản cập nhật WordNest',
      message: `Đã tải xong WordNest v${version}!`,
      detail:
        'Khởi động lại ngay để cài bản mới? Toàn bộ từ vựng, tiến độ nghe và lịch ôn FSRS v5 của bạn được giữ nguyên 100%.',
      buttons: ['Cập nhật & Khởi động lại', 'Để sau (tự cài khi đóng app)'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) {
      // Zero-data-loss pre-update flush:
      // 1) Wait for any in-flight storage writes to fsync & finish atomically
      // 2) Create a dedicated pre-update JSON snapshot in userData/backups/
      // 3) Flush latest data to the password-protected .wnbak Vault
      try {
        const store = ensureDurableStorage();
        await store.flushAll();
        store.createPreUpdateSnapshot('wordnest-v2-storage', app.getVersion());
        const latestRaw = store.readSafe('wordnest-v2-storage');
        if (latestRaw) {
          pendingVaultPayload = latestRaw;
        }
        flushPendingVaultBackup();
      } catch (err) {
        console.error('[WordNest Pre-Update Flush]', err);
      }
      // Mark flush complete so before-quit doesn't cancel quitAndInstall!
      updateReadyToInstallOnQuit = false;
      isFlushingBeforeQuit = true;
      stopExtensionCaptureServer();
      stopEmbeddedServer();
      autoUpdater.quitAndInstall(false, true);
    }
  });

  autoUpdater.on('error', () => {
    // Coalesce fallback promise so triggerUpdateCheck catch block can await the real result
    if (fallbackPromiseForCheck) return;
    const wasManual = manualCheckPending;
    manualCheckPending = false;
    fallbackPromiseForCheck = checkGithubReleaseFallback(wasManual);
  });

  // Check silently 4 seconds after launch so startup feels instant
  setTimeout(() => {
    triggerUpdateCheck(false);
  }, 4000);
}

async function triggerUpdateCheck(manual = false) {
  if (!app.isPackaged) {
    return checkGithubReleaseFallback(manual);
  }
  if (!supportsSilentAutoUpdate()) {
    // e.g. Linux .deb or unsigned macOS -> open direct OS release download
    return checkGithubReleaseFallback(manual);
  }
  try {
    fallbackPromiseForCheck = null;
    manualCheckPending = manual;
    await autoUpdater.checkForUpdates();
    return { status: 'checking' };
  } catch {
    manualCheckPending = false;
    if (fallbackPromiseForCheck) {
      return fallbackPromiseForCheck;
    }
    fallbackPromiseForCheck = checkGithubReleaseFallback(manual);
    return fallbackPromiseForCheck;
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
      createWindow(appUrl);
      setupAutoUpdater();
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
