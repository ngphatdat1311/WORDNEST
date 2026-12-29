'use strict';

const fs = require('fs');
const https = require('https');
const path = require('path');
const {
  createPrivateUpdateSessionDir,
  detectInstallStrategy,
  downloadFileWithProgress,
  installLinuxDebPackage,
  installMacZipUpdate,
  parseExpectedDigest,
  parseLatestYmlSha512,
  pickSelfUpdateAsset,
  resolveMacAppBundlePath,
  verifyFileDigest,
} = require('./self-updater');

const GITHUB_OWNER = 'ngphatdat1311';
// Public release-only mirror repo so main source code repo (WORDNEST) can stay 100% Private!
const GITHUB_REPO = 'WORDNEST-releases';
const GITHUB_FALLBACK_REPO = 'WORDNEST';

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

function createUpdaterBridge({
  app,
  ipcMain,
  shell,
  autoUpdater,
  isTrustedIpcSender,
  isSafeExternalUrl,
  getMainWindow = () => null,
  flushAllBeforeUpdate = async () => {},
  shutdownBeforeExit = async () => {},
}) {
  let updaterInitialized = false;
  let manualCheckPending = false;
  let installAfterDownload = false;
  let selfUpdateInProgress = false;
  let latestReleaseCache = null;
  let updateReadyToInstallOnQuit = false;
  let lastAutoCheckAt = 0;
  let periodicCheckTimer = null;
  const AUTO_RECHECK_INTERVAL_MS = 30 * 60 * 1000;
  const FOCUS_RECHECK_COOLDOWN_MS = 5 * 60 * 1000;
  let updaterState = {
    status: 'idle',
    currentVersion: app.getVersion(),
    supportsInAppInstall: false,
    installStrategy: 'external',
  };

  function getPrivateUpdatesDir() {
    return path.join(app.getPath('userData'), 'updates');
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
    return Boolean(autoUpdater) && getInstallStrategy() === 'electron-updater-silent';
  }

  function supportsInAppSelfUpdate() {
    return getInstallStrategy() !== 'external';
  }

  function emitUpdaterState(patch) {
    updaterState = {
      ...updaterState,
      ...patch,
      currentVersion: app.getVersion(),
      supportsInAppInstall: supportsInAppSelfUpdate(),
      installStrategy: getInstallStrategy(),
    };
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('wordnest:updater-status', updaterState);
    }
    return updaterState;
  }

  async function performQuitAndInstall() {
    emitUpdaterState({
      status: 'installing',
      installHint: 'Đang cài đặt ngầm & khởi động lại WordNest...',
    });
    await flushAllBeforeUpdate();
    updateReadyToInstallOnQuit = false;
    await shutdownBeforeExit();
    // isSilent=true runs Windows NSIS silently (/S) with zero wizard clicks,
    // and isForceRunAfter=true relaunches WordNest automatically!
    autoUpdater.quitAndInstall(true, true);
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
        if (sessionDir) {
          try {
            fs.rmSync(sessionDir, { recursive: true, force: true });
          } catch {
            // Ignore cleanup error
          }
          sessionDir = null;
        }
        await shutdownBeforeExit();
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
          await shutdownBeforeExit();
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
          mandatory: true,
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
        mandatory: false,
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

  function setup() {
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

    if (!app.isPackaged || updaterInitialized || !autoUpdater) return;
    updaterInitialized = true;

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
        mandatory: true,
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
        mandatory: false,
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
        mandatory: true,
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

    const runThrottledAutoCheck = (cooldownMs) => {
      if (
        updaterState.status === 'downloading' ||
        updaterState.status === 'installing' ||
        updaterState.status === 'checking' ||
        updaterState.status === 'downloaded'
      ) {
        return;
      }
      const now = Date.now();
      if (now - lastAutoCheckAt < cooldownMs) return;
      lastAutoCheckAt = now;
      void triggerUpdateCheck(false);
    };

    // Check silently 4 seconds after launch so startup feels instant
    setTimeout(() => {
      runThrottledAutoCheck(0);
    }, 4000);

    // Periodic background check every 30 minutes for long-running Desktop sessions
    if (!periodicCheckTimer) {
      periodicCheckTimer = setInterval(() => {
        runThrottledAutoCheck(AUTO_RECHECK_INTERVAL_MS - 10_000);
      }, AUTO_RECHECK_INTERVAL_MS);
      if (typeof periodicCheckTimer.unref === 'function') {
        periodicCheckTimer.unref();
      }
    }

    // Re-check when learner returns to the app window (throttled to 5 min)
    if (typeof app.on === 'function') {
      app.on('browser-window-focus', () => {
        runThrottledAutoCheck(FOCUS_RECHECK_COOLDOWN_MS);
      });
    }
  }

  function pruneLeftoverUpdateDirs() {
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
  }

  return {
    setup,
    triggerUpdateCheck,
    pruneLeftoverUpdateDirs,
    isUpdateReadyToInstallOnQuit: () => updateReadyToInstallOnQuit,
  };
}

module.exports = {
  compareSemver,
  createUpdaterBridge,
  extractChangelogForVersion,
  pickOsDownloadUrl,
};
