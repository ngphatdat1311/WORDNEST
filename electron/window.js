'use strict';

const path = require('path');

function setupAppMenu({ app, Menu, triggerUpdateCheck }) {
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
            if (typeof triggerUpdateCheck === 'function') {
              triggerUpdateCheck(true);
            }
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

function computeInitialWindowBounds(workAreaSize) {
  const defaultWidth = 1240;
  const defaultHeight = 840;
  const minWidth = 480;
  const minHeight = 620;
  if (!workAreaSize || !Number.isFinite(workAreaSize.width) || !Number.isFinite(workAreaSize.height)) {
    return { width: defaultWidth, height: defaultHeight, minWidth, minHeight };
  }
  const safeWidth = Math.max(minWidth, Math.min(defaultWidth, Math.floor(workAreaSize.width - 32)));
  const safeHeight = Math.max(minHeight, Math.min(defaultHeight, Math.floor(workAreaSize.height - 32)));
  return { width: safeWidth, height: safeHeight, minWidth, minHeight };
}

function createMainWindow({
  BrowserWindow,
  Menu,
  shell,
  screen,
  dialog,
  appUrl,
  preloadPath = path.join(__dirname, 'preload.js'),
  assetsIconsDir = path.join(__dirname, '..', 'assets', 'icons'),
  getAllowedAppOrigin,
  isSafeExternalUrl,
  onNavigationReset,
  onClosed,
}) {
  const iconFile = process.platform === 'win32' ? 'icon.ico' : 'icon-512.png';
  let workAreaSize = null;
  try {
    if (screen && typeof screen.getPrimaryDisplay === 'function') {
      workAreaSize = screen.getPrimaryDisplay()?.workAreaSize || null;
    }
  } catch {
    workAreaSize = null;
  }
  const initialBounds = computeInitialWindowBounds(workAreaSize);
  const win = new BrowserWindow({
    width: initialBounds.width,
    height: initialBounds.height,
    minWidth: initialBounds.minWidth,
    minHeight: initialBounds.minHeight,
    icon: path.join(assetsIconsDir, iconFile),
    backgroundColor: '#F6F2EA',
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
    },
  });

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.show();
    }
  });

  let loadRetryCount = 0;
  const handleLoadOrRenderFailure = (reason) => {
    if (win.isDestroyed()) return;
    if (!win.isVisible()) {
      win.show();
    }
    if (loadRetryCount < 1) {
      loadRetryCount += 1;
      setTimeout(() => {
        if (!win.isDestroyed()) {
          win.loadURL(appUrl).catch(() => {});
        }
      }, 600);
      return;
    }
    if (dialog && typeof dialog.showErrorBox === 'function') {
      dialog.showErrorBox(
        'WordNest gặp sự cố hiển thị',
        `Không thể tải giao diện ứng dụng (${reason}). Vui lòng nhấn Ctrl+R hoặc khởi động lại WordNest.`
      );
    }
  };

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, _validatedURL, isMainFrame) => {
    // Ignore benign ERR_ABORTED (-3) triggered by redirects or navigation cancellation
    if (!isMainFrame || errorCode === -3) return;
    handleLoadOrRenderFailure(`${errorCode}: ${errorDescription}`);
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    if (details?.reason === 'clean-exit') return;
    handleLoadOrRenderFailure(`renderer ${details?.reason || 'crashed'}`);
  });

  // Open external links in system browser while allowing YouTube iframe embeds
  win.webContents.setWindowOpenHandler(({ url }) => {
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
  win.webContents.on('will-navigate', guardTopLevelNavigation);
  win.webContents.on('will-redirect', (event, navUrl, _isInPlace, isMainFrame) => {
    if (isMainFrame) {
      guardTopLevelNavigation(event, navUrl);
    }
  });

  // Single unified Zoom (Ctrl + / - / 0) and Fullscreen (F11) handler on Windows & Linux
  // where the native menu bar is hidden (macOS uses native Menu zoom roles — T8-14).
  if (process.platform !== 'darwin') {
    win.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || win.isDestroyed()) return;
      if (input.key === 'F11') {
        event.preventDefault();
        win.setFullScreen(!win.isFullScreen());
        return;
      }
      if (input.key === 'F5' && !input.alt && !input.meta) {
        event.preventDefault();
        if (input.control || input.shift) {
          win.webContents.reloadIgnoringCache();
        } else {
          win.webContents.reload();
        }
        return;
      }
      if (!input.control || input.alt || input.meta) return;
      const wc = win.webContents;
      if (input.key.toLowerCase() === 'r') {
        event.preventDefault();
        if (input.shift) {
          wc.reloadIgnoringCache();
        } else {
          wc.reload();
        }
      } else if (input.key === '=' || input.key === '+') {
        event.preventDefault();
        const cur = wc.getZoomFactor();
        wc.setZoomFactor(Math.min(1.5, Math.round((cur + 0.1) * 10) / 10));
      } else if (input.key === '-' || input.key === '_') {
        event.preventDefault();
        const cur = wc.getZoomFactor();
        wc.setZoomFactor(Math.max(0.75, Math.round((cur - 0.1) * 10) / 10));
      } else if (input.key === '0') {
        event.preventDefault();
        wc.setZoomFactor(1.0);
      }
    });
  }

  // Native mouse Back/Forward buttons on Windows & Linux
  win.on('app-command', (_e, cmd) => {
    if (win.isDestroyed()) return;
    if (cmd === 'browser-backward' && win.webContents.navigationHistory.canGoBack()) {
      win.webContents.navigationHistory.goBack();
    } else if (cmd === 'browser-forward' && win.webContents.navigationHistory.canGoForward()) {
      win.webContents.navigationHistory.goForward();
    }
  });

  // Native two-finger swipe Back/Forward on macOS
  // Swiping fingers left-to-right fires 'right' (Go Back); right-to-left fires 'left' (Go Forward)
  win.on('swipe', (_e, direction) => {
    if (win.isDestroyed()) return;
    if (direction === 'right' && win.webContents.navigationHistory.canGoBack()) {
      win.webContents.navigationHistory.goBack();
    } else if (direction === 'left' && win.webContents.navigationHistory.canGoForward()) {
      win.webContents.navigationHistory.goForward();
    }
  });

  win.webContents.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => {
    if (isMainFrame && !isInPlace && typeof onNavigationReset === 'function') {
      onNavigationReset();
    }
  });

  // Native right-click Cut/Copy/Paste/SelectAll menu across Windows, macOS & Linux
  win.webContents.on('context-menu', (_event, params) => {
    if (win.isDestroyed()) return;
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

    Menu.buildFromTemplate(items).popup({ window: win });
  });

  Promise.resolve(win.loadURL(appUrl)).catch((err) => {
    handleLoadOrRenderFailure(err instanceof Error ? err.message : String(err));
  });

  win.on('closed', () => {
    if (typeof onClosed === 'function') {
      onClosed();
    }
  });

  return win;
}

module.exports = {
  computeInitialWindowBounds,
  createMainWindow,
  setupAppMenu,
};
