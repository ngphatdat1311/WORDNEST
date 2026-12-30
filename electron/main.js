'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, safeStorage, screen, session, shell } = require('electron');
// QA-08: Guard optional electron-updater dependency so missing optional installs never crash app startup
let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch (err) {
  console.warn('[WordNest] Optional electron-updater unavailable — falling back to GitHub metadata updater:', err?.message || err);
}
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const { createAiTutorBridge } = require('./ai-tutor-bridge');
const { createExtensionCaptureServer, isSafeExternalUrl } = require('./capture-server');
const { createEmbeddedServerManager } = require('./embedded-server');
const { setupPdfExamsIpc } = require('./ipc-exams');
const { createStorageAndVaultIpc } = require('./ipc-storage');
const { createOfflineSealerBridge } = require('./offline-sealer-bridge');
const { createUpdaterBridge } = require('./updater-bridge');
const { createMainWindow, setupAppMenu } = require('./window');

// Allow Flashcard auto-pronounce, speaker buttons & Air Combat audio without Chromium autoplay blocking
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.wordnest.app');
}

const BRIDGE_SESSION_TOKEN = crypto.randomBytes(32).toString('hex');

let mainWindow = null;
let aiTutorBridge = null;
let captureServer = null;
let storageAndVault = null;
let embeddedServer = null;
let offlineSealerBridge = null;
let updaterBridge = null;

let shutdownPromise = null;
let shutdownCompleted = false;

async function shutdownAllResources({ flushStorage = true, createPreUpdateSnapshot = false } = {}) {
  if (shutdownPromise) {
    return shutdownPromise;
  }
  shutdownPromise = (async () => {
    try {
      if (flushStorage && storageAndVault) {
        await storageAndVault.flushAllStorageAndVault({ createPreUpdateSnapshot });
      }
    } catch (err) {
      console.error('[WordNest Shutdown Flush]', err);
    }

    await Promise.allSettled([
      aiTutorBridge ? aiTutorBridge.stopBridge() : Promise.resolve(),
      embeddedServer ? embeddedServer.stop() : Promise.resolve(),
      offlineSealerBridge ? offlineSealerBridge.close() : Promise.resolve(),
      captureServer ? captureServer.stop() : Promise.resolve(),
    ]);
    shutdownCompleted = true;
  })();
  return shutdownPromise;
}

function handleTerminationSignal() {
  void shutdownAllResources({ flushStorage: true }).finally(() => {
    app.exit(0);
  });
}

function setupAiTutorIpc(isTrustedIpcSender) {
  const scriptPath = app.isPackaged
    ? path.join(process.resourcesPath, 'antigravity-tutor-bridge.py')
    : path.join(__dirname, '..', 'scripts', 'antigravity-tutor-bridge.py');

  aiTutorBridge = createAiTutorBridge({
    userDataDir: app.getPath('userData'),
    scriptPath,
    bridgeToken: BRIDGE_SESSION_TOKEN,
    getAllowedOrigin: () => embeddedServer?.getAllowedAppOrigin() || '',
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

async function clearStaleCachesOnUpgrade() {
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
}

function configureDefaultSessionPermissions(getAllowedAppOrigin) {
  // Deny-by-default Chromium permissions; strictly validate details.requestingUrl and allow audio-only media
  if (!session?.defaultSession?.setPermissionRequestHandler) return;
  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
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
    }
  );
}

function openWindow(appUrl) {
  mainWindow = createMainWindow({
    BrowserWindow,
    Menu,
    shell,
    screen,
    dialog,
    appUrl,
    preloadPath: path.join(__dirname, 'preload.js'),
    assetsIconsDir: path.join(__dirname, '..', 'assets', 'icons'),
    getAllowedAppOrigin: () => embeddedServer?.getAllowedAppOrigin() || null,
    isSafeExternalUrl,
    onNavigationReset: () => {
      captureServer?.setRendererReady(false);
    },
    onClosed: () => {
      captureServer?.setRendererReady(false);
      mainWindow = null;
    },
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  process.on('SIGINT', handleTerminationSignal);
  process.on('SIGTERM', handleTerminationSignal);

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    const userDataDir = app.getPath('userData');

    offlineSealerBridge = createOfflineSealerBridge({
      safeStorage,
      userDataDir,
    });

    embeddedServer = createEmbeddedServerManager({
      app,
      projectRootDir: path.join(__dirname, '..'),
      getBridgeRuntimeEnv: () => aiTutorBridge?.getBridgeRuntimeEnv() || {},
      prepareOfflineSealerBootstrap: async () => {
        if (!offlineSealerBridge) return null;
        await offlineSealerBridge.start();
        return offlineSealerBridge.rotateToken();
      },
    });

    captureServer = createExtensionCaptureServer({
      userDataDir,
      getAllowedAppOrigin: () => embeddedServer.getAllowedAppOrigin(),
      getMainWindow: () => mainWindow,
    });

    storageAndVault = createStorageAndVaultIpc({
      ipcMain,
      app,
      dialog,
      shell,
      safeStorage,
      isTrustedIpcSender: (event) => embeddedServer.isTrustedIpcSender(event),
      getMainWindow: () => mainWindow,
      drainExtensionPending: () => captureServer.drainPending(),
      getCapturePairingToken: () => captureServer.getPairingToken(),
    });

    updaterBridge = createUpdaterBridge({
      app,
      ipcMain,
      shell,
      autoUpdater,
      isTrustedIpcSender: (event) => embeddedServer.isTrustedIpcSender(event),
      isSafeExternalUrl,
      getMainWindow: () => mainWindow,
      flushAllBeforeUpdate: () =>
        storageAndVault.flushAllStorageAndVault({ createPreUpdateSnapshot: true }),
      shutdownBeforeExit: () => shutdownAllResources({ flushStorage: false }),
    });

    updaterBridge.pruneLeftoverUpdateDirs();
    await clearStaleCachesOnUpgrade();
    configureDefaultSessionPermissions(() => embeddedServer.getAllowedAppOrigin());

    setupAppMenu({
      app,
      Menu,
      triggerUpdateCheck: (manual) => updaterBridge.triggerUpdateCheck(manual),
    });
    storageAndVault.registerStorageHandlers();
    storageAndVault.registerVaultHandlers();
    setupAiTutorIpc((event) => embeddedServer.isTrustedIpcSender(event));
    setupPdfExamsIpc({
      ipcMain,
      userDataDir,
      isTrustedIpcSender: (event) => embeddedServer.isTrustedIpcSender(event),
    });

    // Reserve an ephemeral loopback port for the Python AI bridge before starting Next.js
    // so embedded Next.js receives WORDNEST_AI_BRIDGE_URL & WORDNEST_AI_BRIDGE_TOKEN cleanly.
    try {
      await aiTutorBridge.prepareBridgeConfig();
    } catch (err) {
      console.warn('[WordNest AI Bridge Config]', err instanceof Error ? err.message : String(err));
    }

    await captureServer.start();

    try {
      const appUrl = await embeddedServer.start();
      updaterBridge.setup();
      openWindow(appUrl);
    } catch (err) {
      console.error('Failed to launch WordNest:', err);
      dialog.showErrorBox(
        'WordNest không thể khởi động',
        err instanceof Error ? err.message : String(err)
      );
      await shutdownAllResources({ flushStorage: false });
      app.exit(1);
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        embeddedServer
          .start()
          .then((url) => openWindow(url))
          .catch(() => {});
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', (event) => {
    if (shutdownCompleted) return;
    event.preventDefault();
    const shouldSnapshotForAutoInstall = Boolean(updaterBridge?.isUpdateReadyToInstallOnQuit());
    void shutdownAllResources({
      flushStorage: true,
      createPreUpdateSnapshot: shouldSnapshotForAutoInstall,
    }).finally(() => {
      if (shouldSnapshotForAutoInstall) {
        app.quit();
      } else {
        app.exit(0);
      }
    });
  });

  app.on('will-quit', (event) => {
    if (shutdownCompleted) return;
    event.preventDefault();
    void shutdownAllResources({ flushStorage: true }).finally(() => {
      app.exit(0);
    });
  });
}
