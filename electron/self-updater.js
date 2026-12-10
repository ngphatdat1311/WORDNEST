const crypto = require('crypto');
const fs = require('fs');
const https = require('https');
const os = require('os');
const path = require('path');
const { execFile, spawn } = require('child_process');

/**
 * Validates that an update download or redirect target is strictly an HTTPS
 * GitHub / GitHubusercontent URL to prevent SSRF or protocol downgrade.
 */
function isAllowedDownloadUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'github.com' ||
      host === 'objects.githubusercontent.com' ||
      host.endsWith('.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

/**
 * Given `process.execPath` on macOS (e.g. `/Applications/WordNest.app/Contents/MacOS/WordNest`),
 * resolves the enclosing `.app` bundle path. Returns `null` if running inside a read-only
 * mounted DMG (`/Volumes/...`) or outside an `.app` bundle.
 */
function resolveMacAppBundlePath(execPath) {
  if (!execPath || typeof execPath !== 'string') return null;
  const normalized = path.posix.normalize(execPath.replace(/\\/g, '/'));
  // Never attempt in-place replacement inside a read-only mounted DMG volume
  if (normalized.startsWith('/Volumes/')) return null;
  const marker = '/Contents/MacOS/';
  const idx = normalized.indexOf(marker);
  if (idx === -1) return null;
  const appPath = normalized.slice(0, idx);
  if (!appPath.endsWith('.app') || appPath.includes('\0') || appPath.includes('\n')) {
    return null;
  }
  return appPath;
}

/**
 * Determines the zero-cost in-app update strategy for the current OS & package format:
 * - Windows NSIS (.exe): `electron-updater-silent` (differential .blockmap + NSIS /S silent)
 * - Linux .AppImage (x64): `electron-updater-silent` (differential .blockmap + native swap)
 * - Linux .deb (x64): `linux-deb-pkexec` (in-app download + SHA-256 + pkexec apt-get install)
 * - macOS Universal (.app, unsigned): `darwin-zip-swap` (in-app download + SHA-256 + ditto atomic swap)
 * - Dev / ARM64 Linux / DMG mount: `external` (flush + open release URL)
 */
function detectInstallStrategy({
  isPackaged = false,
  platform = process.platform,
  arch = process.arch,
  env = process.env,
  execPath = process.execPath,
} = {}) {
  if (!isPackaged) return 'external';
  if (platform === 'win32') return 'electron-updater-silent';
  if (platform === 'linux') {
    if (arch !== 'x64') return 'external';
    if (env && env.APPIMAGE) return 'electron-updater-silent';
    return 'linux-deb-pkexec';
  }
  if (platform === 'darwin') {
    return resolveMacAppBundlePath(execPath) ? 'darwin-zip-swap' : 'external';
  }
  return 'external';
}

/**
 * Picks the exact release asset needed by a custom self-updater strategy
 * (`linux-deb-pkexec` -> `.deb`, `darwin-zip-swap` -> Universal `.zip`).
 */
function pickSelfUpdateAsset(release, strategy) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const pick = (re) => assets.find((a) => re.test(String(a?.name || '')));

  let chosen = null;
  if (strategy === 'linux-deb-pkexec') {
    chosen = pick(/(?:amd64|x86_64)\.deb$/i) || pick(/\.deb$/i);
  } else if (strategy === 'darwin-zip-swap') {
    chosen = pick(/universal.*mac\.zip$/i) || pick(/mac\.zip$/i) || pick(/\.zip$/i);
  }

  if (!chosen || !isAllowedDownloadUrl(chosen.browser_download_url)) {
    return null;
  }

  return {
    name: String(chosen.name || ''),
    url: String(chosen.browser_download_url),
    size: Number(chosen.size) || 0,
    digest: typeof chosen.digest === 'string' ? chosen.digest : '',
  };
}

/**
 * Parses GitHub Release asset `digest` strings such as `sha256:<64-hex>`.
 */
function parseExpectedDigest(digestStr) {
  const raw = String(digestStr || '').trim();
  const match = raw.match(/^(sha256|sha512):([a-fA-F0-9]+)$/);
  if (!match) return null;
  const algo = match[1].toLowerCase();
  const hex = match[2].toLowerCase();
  const expectedLen = algo === 'sha256' ? 64 : 128;
  if (hex.length !== expectedLen) return null;
  return { algo, encoding: 'hex', expected: hex };
}

/**
 * Parses base64 SHA-512 checksum for a specific file from electron-builder's
 * `latest-mac.yml` / `latest-linux.yml` as a secondary integrity source.
 */
function parseLatestYmlSha512(ymlText, assetName) {
  const text = String(ymlText || '').replace(/\r\n/g, '\n');
  if (!text) return null;
  const lines = text.split('\n');
  const cleanTarget = String(assetName || '').trim();

  // First try matching the specific entry under `files:`
  if (cleanTarget) {
    for (let i = 0; i < lines.length; i++) {
      const urlMatch = lines[i].match(/^\s*-\s*url:\s*(.+?)\s*$/);
      if (urlMatch && urlMatch[1].replace(/^['"]|['"]$/g, '') === cleanTarget) {
        for (let j = i + 1; j < Math.min(i + 6, lines.length); j++) {
          if (/^\s*-\s*url:/.test(lines[j])) break;
          const shaMatch = lines[j].match(/^\s*sha512:\s*([A-Za-z0-9+/=]+)\s*$/);
          if (shaMatch) {
            return { algo: 'sha512', encoding: 'base64', expected: shaMatch[1] };
          }
        }
      }
    }
  }

  // Fallback to top-level `sha512:` line
  const topMatch = text.match(/^sha512:\s*([A-Za-z0-9+/=]+)\s*$/m);
  if (topMatch) {
    return { algo: 'sha512', encoding: 'base64', expected: topMatch[1] };
  }
  return null;
}

/**
 * Computes and compares the cryptographic digest of a downloaded file using
 * constant-time comparison to guard against corruption or tampering.
 */
function verifyFileDigest(filePath, spec) {
  return new Promise((resolve, reject) => {
    if (!spec || !spec.algo || !spec.expected) {
      resolve({ ok: false, actual: '' });
      return;
    }
    const hash = crypto.createHash(spec.algo);
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => {
      const actual = hash.digest(spec.encoding || 'hex');
      const aBuf = Buffer.from(actual, 'utf8');
      const bBuf = Buffer.from(spec.expected, 'utf8');
      const ok = aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
      resolve({ ok, actual });
    });
  });
}

function safeUnlink(p) {
  try {
    if (p && fs.existsSync(p)) fs.unlinkSync(p);
  } catch {
    // Ignore cleanup errors
  }
}

function safeRmDir(dir) {
  try {
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Downloads an HTTPS GitHub Release asset to `destPath` with strict host validation
 * on every redirect and throttled live progress callbacks.
 */
function downloadFileWithProgress(
  url,
  destPath,
  { userAgent = 'WordNest-Updater', onProgress, maxRedirects = 5, timeoutMs = 30000 } = {}
) {
  return new Promise((resolve, reject) => {
    if (!isAllowedDownloadUrl(url)) {
      reject(new Error('URL tải bản cập nhật không nằm trong danh sách GitHub hợp lệ.'));
      return;
    }

    fs.mkdirSync(path.dirname(destPath), { recursive: true, mode: 0o755 });
    const partPath = `${destPath}.part`;
    safeUnlink(partPath);

    let redirectsLeft = maxRedirects;
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      safeUnlink(partPath);
      reject(err);
    };

    const startRequest = (currentUrl) => {
      if (!isAllowedDownloadUrl(currentUrl)) {
        fail(new Error('Chuyển hướng tải về miền không hợp lệ.'));
        return;
      }

      const req = https.get(
        currentUrl,
        {
          headers: {
            'User-Agent': userAgent,
            Accept: 'application/octet-stream',
          },
        },
        (res) => {
          const status = res.statusCode || 0;
          if (status >= 300 && status < 400 && res.headers.location) {
            res.resume();
            if (redirectsLeft <= 0) {
              fail(new Error('Quá nhiều chuyển hướng khi tải bản cập nhật.'));
              return;
            }
            redirectsLeft -= 1;
            let nextUrl = '';
            try {
              nextUrl = new URL(res.headers.location, currentUrl).toString();
            } catch {
              fail(new Error('Địa chỉ chuyển hướng không hợp lệ.'));
              return;
            }
            startRequest(nextUrl);
            return;
          }

          if (status !== 200) {
            res.resume();
            fail(new Error(`Máy chủ tải về trả lỗi HTTP ${status}.`));
            return;
          }

          const totalBytes = parseInt(String(res.headers['content-length'] || '0'), 10) || 0;
          let transferredBytes = 0;
          const startedAt = Date.now();
          let lastEmit = 0;

          const out = fs.createWriteStream(partPath, { mode: 0o644 });

          const emitProgress = (force = false) => {
            if (typeof onProgress !== 'function') return;
            const now = Date.now();
            if (!force && now - lastEmit < 150) return;
            lastEmit = now;
            const elapsedSec = Math.max(0.1, (now - startedAt) / 1000);
            const bytesPerSecond = Math.round(transferredBytes / elapsedSec);
            const percent =
              totalBytes > 0
                ? Math.min(100, Math.round((transferredBytes / totalBytes) * 1000) / 10)
                : 0;
            onProgress({ percent, transferredBytes, totalBytes, bytesPerSecond });
          };

          res.on('data', (chunk) => {
            transferredBytes += chunk.length;
            emitProgress(false);
          });

          res.on('error', (err) => {
            out.destroy();
            fail(err);
          });

          out.on('error', (err) => {
            res.destroy();
            fail(err);
          });

          out.on('finish', () => {
            if (settled) return;
            try {
              fs.chmodSync(partPath, 0o644);
              fs.renameSync(partPath, destPath);
              emitProgress(true);
              settled = true;
              resolve({ path: destPath, bytes: transferredBytes });
            } catch (err) {
              fail(err);
            }
          });

          res.pipe(out);
        }
      );

      req.on('error', fail);
      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error('Hết thời gian chờ khi tải bản cập nhật. Vui lòng thử lại.'));
      });
    };

    startRequest(url);
  });
}

function execFileAsync(cmd, args, options = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, options, (error, stdout, stderr) => {
      resolve({
        error: error || null,
        code: error && typeof error.code === 'number' ? error.code : error ? 1 : 0,
        errnoCode: error && typeof error.code === 'string' ? error.code : null,
        stdout: String(stdout || ''),
        stderr: String(stderr || ''),
      });
    });
  });
}

/**
 * Installs a verified `.deb` package on Ubuntu/Debian via native Polkit `pkexec`.
 * Keeps WordNest alive cleanly if the user cancels the system password prompt.
 */
async function installLinuxDebPackage(debPath, { execFileRunner = execFileAsync } = {}) {
  if (!debPath || !path.isAbsolute(debPath) || !debPath.endsWith('.deb')) {
    return { ok: false, error: 'Đường dẫn gói .deb không hợp lệ.' };
  }

  // Prefer `apt-get install -y /abs/path.deb` so any new dependencies are resolved cleanly
  let res = await execFileRunner('pkexec', [
    'apt-get',
    'install',
    '-y',
    '-o',
    'Dpkg::Options::=--force-confdef',
    '-o',
    'Dpkg::Options::=--force-confold',
    debPath,
  ]);

  if (res.errnoCode === 'ENOENT') {
    return {
      ok: false,
      error: 'Hệ thống không có pkexec (Polkit). Vui lòng tải gói .deb để cài thủ công.',
    };
  }

  // Polkit exit code 126 = user dismissed password prompt; 127 = auth failed/not authorized
  if (res.code === 126) {
    return { ok: false, cancelled: true };
  }

  // Fallback to `dpkg -i` only if apt-get itself wasn't found or failed with lock/missing apt
  if (res.code !== 0 && /apt-get.*not found/i.test(res.stderr)) {
    res = await execFileRunner('pkexec', ['dpkg', '-i', debPath]);
    if (res.code === 126) {
      return { ok: false, cancelled: true };
    }
  }

  if (res.code !== 0) {
    const detail = (res.stderr || res.stdout || '').trim().split('\n').slice(-2).join(' ');
    return {
      ok: false,
      error: detail || `Cài đặt gói .deb thất bại (mã lỗi ${res.code}).`,
    };
  }

  return { ok: true };
}

/**
 * Static POSIX swap script for macOS `.app` bundle replacement.
 * All dynamic paths are supplied strictly via environment variables (zero shell interpolation).
 */
const MAC_ATOMIC_SWAP_SCRIPT = `
set -e
OLD_PID="$WN_OLD_PID"
TARGET_APP="$WN_TARGET_APP"
NEW_APP="$WN_NEW_APP"
BACKUP_APP="$WN_BACKUP_APP"
CLEANUP_DIR="$WN_CLEANUP_DIR"

i=0
while [ "$i" -lt 75 ]; do
  if ! kill -0 "$OLD_PID" 2>/dev/null; then
    break
  fi
  sleep 0.2
  i=$((i + 1))
done

rm -rf "$BACKUP_APP"
if mv "$TARGET_APP" "$BACKUP_APP"; then
  if mv "$NEW_APP" "$TARGET_APP"; then
    rm -rf "$BACKUP_APP"
  else
    mv "$BACKUP_APP" "$TARGET_APP" || true
    exit 1
  fi
else
  exit 1
fi

xattr -dr com.apple.quarantine "$TARGET_APP" 2>/dev/null || true
rm -rf "$CLEANUP_DIR" 2>/dev/null || true
open -n "$TARGET_APP"
`.trim();

function findExtractedAppBundle(extractDir) {
  const entries = fs.readdirSync(extractDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory() && entry.name.endsWith('.app')) {
      const candidate = path.join(extractDir, entry.name);
      if (fs.existsSync(path.join(candidate, 'Contents', 'MacOS'))) {
        return candidate;
      }
    }
  }
  return null;
}

function escapePosixSingleQuote(str) {
  return `'${String(str).replace(/'/g, "'\\''")}'`;
}

/**
 * Extracts a verified macOS Universal `.zip` via `ditto`, flushes WordNest data,
 * and atomically swaps `WordNest.app` + relaunches without requiring paid Apple signing.
 */
async function installMacZipUpdate({
  zipPath,
  targetAppPath,
  pid = process.pid,
  onBeforeExit,
  execFileRunner = execFileAsync,
  spawnImpl = spawn,
}) {
  if (!targetAppPath || !targetAppPath.endsWith('.app')) {
    return { ok: false, error: 'Không xác định được thư mục WordNest.app để cập nhật.' };
  }

  const stagingDir = path.join(os.tmpdir(), 'wordnest-updates', `mac-stage-${Date.now()}`);
  fs.mkdirSync(stagingDir, { recursive: true, mode: 0o700 });

  const dittoRes = await execFileRunner('/usr/bin/ditto', ['-xk', zipPath, stagingDir]);
  if (dittoRes.code !== 0) {
    safeRmDir(stagingDir);
    return {
      ok: false,
      error: 'Không thể giải nén bản cập nhật macOS (.zip). Vui lòng thử lại.',
    };
  }

  const newAppPath = findExtractedAppBundle(stagingDir);
  if (!newAppPath) {
    safeRmDir(stagingDir);
    return { ok: false, error: 'Gói cập nhật macOS không chứa ứng dụng WordNest.app hợp lệ.' };
  }

  // Best-effort strip quarantine attribute (Node downloads normally have none, but guard anyway)
  await execFileRunner('/usr/bin/xattr', ['-dr', 'com.apple.quarantine', newAppPath]);

  const parentDir = path.dirname(targetAppPath);
  const backupAppPath = `${targetAppPath}.old-${Date.now()}`;

  let parentWritable = false;
  try {
    fs.accessSync(parentDir, fs.constants.W_OK);
    parentWritable = true;
  } catch {
    parentWritable = false;
  }

  if (parentWritable) {
    if (typeof onBeforeExit === 'function') {
      await onBeforeExit();
    }
    const child = spawnImpl('/bin/sh', ['-c', MAC_ATOMIC_SWAP_SCRIPT], {
      detached: true,
      stdio: 'ignore',
      env: {
        ...process.env,
        WN_OLD_PID: String(pid),
        WN_TARGET_APP: targetAppPath,
        WN_NEW_APP: newAppPath,
        WN_BACKUP_APP: backupAppPath,
        WN_CLEANUP_DIR: stagingDir,
      },
    });
    child.unref();
    safeUnlink(zipPath);
    return { ok: true, shouldExitNow: true };
  }

  // Non-writable /Applications (standard non-admin macOS user):
  // Prompt native macOS Administrator dialog via osascript before exiting
  const scriptPath = path.join(stagingDir, 'swap.sh');
  const scriptBody = [
    '#!/bin/sh',
    'set -e',
    `TARGET_APP=${escapePosixSingleQuote(targetAppPath)}`,
    `NEW_APP=${escapePosixSingleQuote(newAppPath)}`,
    `BACKUP_APP=${escapePosixSingleQuote(backupAppPath)}`,
    'rm -rf "$BACKUP_APP"',
    'mv "$TARGET_APP" "$BACKUP_APP"',
    'if mv "$NEW_APP" "$TARGET_APP"; then',
    '  rm -rf "$BACKUP_APP"',
    'else',
    '  mv "$BACKUP_APP" "$TARGET_APP" || true',
    '  exit 1',
    'fi',
    'xattr -dr com.apple.quarantine "$TARGET_APP" 2>/dev/null || true',
  ].join('\n');
  fs.writeFileSync(scriptPath, scriptBody, { encoding: 'utf8', mode: 0o700 });

  if (typeof onBeforeExit === 'function') {
    await onBeforeExit();
  }

  const osaCmd = `do shell script ${JSON.stringify(`/bin/sh ${escapePosixSingleQuote(scriptPath)}`)} with administrator privileges`;
  const osaRes = await execFileRunner('/usr/bin/osascript', ['-e', osaCmd]);
  safeUnlink(zipPath);
  safeRmDir(stagingDir);

  if (osaRes.code !== 0) {
    if (/User canceled|-128/i.test(osaRes.stderr)) {
      return { ok: false, cancelled: true };
    }
    return {
      ok: false,
      error: osaRes.stderr.trim() || 'Không đủ quyền thay thế WordNest.app trong /Applications.',
    };
  }

  // Launch the freshly swapped app bundle and exit old process
  const relaunch = spawnImpl('/usr/bin/open', ['-n', targetAppPath], {
    detached: true,
    stdio: 'ignore',
  });
  relaunch.unref();
  return { ok: true, shouldExitNow: true };
}

/**
 * Resolves the executable used to spawn Electron's embedded Next.js server (`ELECTRON_RUN_AS_NODE=1`).
 * On macOS, spawning the main GUI executable (`WordNest.app/Contents/MacOS/WordNest`) causes
 * LaunchServices to register a second black `exec` Dock icon. Using the bundled Helper binary
 * (`... Helper.app`, which carries `LSUIElement=true`) runs the exact same Node runtime invisibly.
 */
function resolveEmbeddedNodeExecPath({
  platform = process.platform,
  execPath = process.execPath,
  existsSync = fs.existsSync,
} = {}) {
  if (platform === 'darwin' && execPath) {
    const exeName = path.posix.basename(execPath.replace(/\\/g, '/'));
    const contentsDir = path.posix.resolve(execPath.replace(/\\/g, '/'), '..', '..');
    const helperCandidates = [
      path.posix.join(
        contentsDir,
        'Frameworks',
        `${exeName} Helper.app`,
        'Contents',
        'MacOS',
        `${exeName} Helper`
      ),
      path.posix.join(
        contentsDir,
        'Frameworks',
        'WordNest Helper.app',
        'Contents',
        'MacOS',
        'WordNest Helper'
      ),
      path.posix.join(
        contentsDir,
        'Frameworks',
        'Electron Helper.app',
        'Contents',
        'MacOS',
        'Electron Helper'
      ),
    ];
    for (const candidate of helperCandidates) {
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return execPath;
}

module.exports = {
  MAC_ATOMIC_SWAP_SCRIPT,
  detectInstallStrategy,
  downloadFileWithProgress,
  installLinuxDebPackage,
  installMacZipUpdate,
  isAllowedDownloadUrl,
  parseExpectedDigest,
  parseLatestYmlSha512,
  pickSelfUpdateAsset,
  resolveEmbeddedNodeExecPath,
  resolveMacAppBundlePath,
  verifyFileDigest,
};
