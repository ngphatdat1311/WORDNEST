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
  // Never attempt in-place replacement inside a read-only mounted DMG volume or macOS AppTranslocation mount
  if (normalized.startsWith('/Volumes/') || normalized.includes('/AppTranslocation/')) return null;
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
 * Creates a strictly private (0700, non-symlink, current-user-owned) staging directory
 * inside `baseDir` so unprivileged local users cannot perform /tmp TOCTOU swaps.
 */
function createPrivateUpdateSessionDir(baseDir, prefix = 'session-') {
  const root = path.resolve(String(baseDir || path.join(os.tmpdir(), 'wordnest-updates')));
  if (fs.existsSync(root)) {
    const st = fs.lstatSync(root);
    if (st.isSymbolicLink() || !st.isDirectory()) {
      throw new Error('Thư mục tạm cập nhật không hợp lệ (symlink).');
    }
    if (process.platform !== 'win32' && typeof process.getuid === 'function' && st.uid !== process.getuid()) {
      throw new Error('Thư mục tạm cập nhật không thuộc quyền sở hữu của người dùng hiện tại.');
    }
    try {
      fs.chmodSync(root, 0o700);
    } catch {
      // Ignore on filesystems without POSIX chmod
    }
  } else {
    fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  }
  const sessionDir = fs.mkdtempSync(path.join(root, prefix));
  try {
    fs.chmodSync(sessionDir, 0o700);
  } catch {
    // Ignore on filesystems without POSIX chmod
  }
  return sessionDir;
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

  // Fallback to top-level `sha512:` only when no target filename was specified
  // OR when top-level `path:` matches `cleanTarget` (prevents matching AppImage hash for a .deb!)
  const pathMatch = text.match(/^path:\s*(.+?)\s*$/m);
  const topPath = pathMatch ? pathMatch[1].replace(/^['"]|['"]$/g, '') : '';
  if (!cleanTarget || (topPath && topPath === cleanTarget)) {
    const topMatch = text.match(/^sha512:\s*([A-Za-z0-9+/=]+)\s*$/m);
    if (topMatch) {
      return { algo: 'sha512', encoding: 'base64', expected: topMatch[1] };
    }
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
  {
    userAgent = 'WordNest-Updater',
    onProgress,
    maxRedirects = 5,
    timeoutMs = 30000,
    maxBytes = 512 * 1024 * 1024,
  } = {}
) {
  return new Promise((resolve, reject) => {
    if (!isAllowedDownloadUrl(url)) {
      reject(new Error('URL tải bản cập nhật không nằm trong danh sách GitHub hợp lệ.'));
      return;
    }

    fs.mkdirSync(path.dirname(destPath), { recursive: true, mode: 0o700 });
    const partPath = `${destPath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.part`;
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
          if (maxBytes > 0 && totalBytes > maxBytes) {
            res.resume();
            fail(new Error('Tệp cập nhật vượt quá dung lượng cho phép.'));
            return;
          }
          let transferredBytes = 0;
          const startedAt = Date.now();
          let lastEmit = 0;

          // Use wx (O_CREAT|O_EXCL) so a pre-planted symlink cannot be followed
          const out = fs.createWriteStream(partPath, { flags: 'wx', mode: 0o600 });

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
            if (maxBytes > 0 && transferredBytes > maxBytes) {
              res.destroy();
              out.destroy();
              fail(new Error('Tệp cập nhật vượt quá dung lượng cho phép.'));
              return;
            }
            emitProgress(false);
          });

          res.on('aborted', () => {
            out.destroy();
            fail(new Error('Kết nối tải bản cập nhật bị ngắt giữa chừng.'));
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
            if (totalBytes > 0 && transferredBytes !== totalBytes) {
              fail(new Error('Tệp cập nhật tải về chưa đầy đủ (kích thước không khớp).'));
              return;
            }
            try {
              fs.chmodSync(partPath, 0o600);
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
 * Normalizes a digest spec into lowercase hex + algorithm name for shell verification tools.
 */
function toHexDigestSpec(spec) {
  if (!spec || !spec.algo || !spec.expected) return null;
  const algo = String(spec.algo).toLowerCase();
  if (algo !== 'sha256' && algo !== 'sha512') return null;
  const encoding = spec.encoding === 'base64' ? 'base64' : 'hex';
  const hex =
    encoding === 'base64'
      ? Buffer.from(spec.expected, 'base64').toString('hex').toLowerCase()
      : String(spec.expected).toLowerCase();
  const expectedLen = algo === 'sha256' ? 64 : 128;
  if (!/^[a-f0-9]+$/.test(hex) || hex.length !== expectedLen) return null;
  return { algo, hex };
}

/**
 * Root-boundary Linux .deb verifier + installer script.
 * Copies the user-owned .deb into a root-owned temp directory (0755 dir / 0644 file so `_apt`
 * can read it while NO unprivileged user can modify it), re-verifies the exact SHA-256/512
 * digest as root (closing the Polkit prompt TOCTOU window completely), then installs.
 */
const LINUX_ROOT_VERIFIED_DEB_INSTALL_SCRIPT = `
set -eu
SRC_DEB="$1"
ALGO="$2"
EXPECTED_HEX="$3"
if [ -z "$ALGO" ] || [ -z "$EXPECTED_HEX" ]; then
  echo "Missing integrity digest inside privileged installer" >&2
  exit 91
fi
if [ "$ALGO" != "sha256" ] && [ "$ALGO" != "sha512" ]; then
  echo "Unsupported digest algorithm inside privileged installer" >&2
  exit 91
fi
if [ -L "$SRC_DEB" ] || [ ! -f "$SRC_DEB" ]; then
  echo "Refusing symlink or non-regular .deb package" >&2
  exit 90
fi
ROOT_TMP="$(mktemp -d /tmp/wordnest-root-deb-XXXXXX)"
cleanup() { rm -rf "$ROOT_TMP"; }
trap cleanup EXIT
chmod 755 "$ROOT_TMP"
SAFE_DEB="$ROOT_TMP/wordnest-verified.deb"
cp -fP -- "$SRC_DEB" "$SAFE_DEB"
if [ -L "$SAFE_DEB" ] || [ ! -f "$SAFE_DEB" ]; then
  echo "Copied .deb is not a regular file" >&2
  exit 90
fi
chown root:root "$SAFE_DEB"
chmod 644 "$SAFE_DEB"
if [ "$ALGO" = "sha512" ]; then
  ACTUAL_HEX="$(sha512sum -- "$SAFE_DEB" | awk '{print tolower($1)}')"
else
  ACTUAL_HEX="$(sha256sum -- "$SAFE_DEB" | awk '{print tolower($1)}')"
fi
if [ "$ACTUAL_HEX" != "$EXPECTED_HEX" ]; then
  echo "Checksum verification failed inside privileged installer" >&2
  exit 91
fi
if command -v apt-get >/dev/null 2>&1; then
  LC_ALL=C apt-get install -y -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold -- "$SAFE_DEB"
else
  LC_ALL=C dpkg -i -- "$SAFE_DEB"
fi
`.trim();

function hasLinuxNoNewPrivs() {
  if (process.platform !== 'linux') return false;
  try {
    const status = fs.readFileSync('/proc/self/status', 'utf8');
    return /^NoNewPrivs:\s*1\b/m.test(status);
  } catch {
    return false;
  }
}

function buildSystemdUserPkexecArgs(pkexecArgs, env = process.env) {
  const args = ['--user', '--wait', '--pipe', '--collect', '--quiet'];
  for (const key of [
    'DISPLAY',
    'WAYLAND_DISPLAY',
    'XAUTHORITY',
    'DBUS_SESSION_BUS_ADDRESS',
    'XDG_RUNTIME_DIR',
    'LC_ALL',
  ]) {
    if (env && typeof env[key] === 'string' && env[key].length > 0) {
      args.push(`--setenv=${key}=${env[key]}`);
    }
  }
  args.push('--', 'pkexec', ...pkexecArgs);
  return args;
}

/**
 * Installs a verified `.deb` package on Ubuntu/Debian via native Polkit `pkexec`.
 * When `expectedSpec` is provided, re-verifies the cryptographic digest inside the root boundary
 * to eliminate any TOCTOU swap window while the Polkit password dialog is open.
 *
 * On Electron 43+ Linux, Chromium sets `PR_SET_NO_NEW_PRIVS=1` on the main process, which
 * causes direct `pkexec` invocations to fail with `pkexec must be setuid root`. Dispatching
 * `pkexec` through `systemd-run --user --wait --pipe --collect` runs it under `systemd --user`
 * (`NoNewPrivs: 0`) so the normal Polkit GUI password prompt works seamlessly.
 */
async function installLinuxDebPackage(
  debPath,
  { expectedSpec = null, execFileRunner = execFileAsync, noNewPrivs = hasLinuxNoNewPrivs() } = {}
) {
  if (!debPath || !path.isAbsolute(debPath) || !debPath.endsWith('.deb')) {
    return { ok: false, error: 'Đường dẫn gói .deb không hợp lệ.' };
  }

  const hexSpec = toHexDigestSpec(expectedSpec);
  if (!hexSpec) {
    throw new Error(
      'Thiếu mã kiểm tra toàn vẹn SHA-256/SHA-512 hợp lệ (expectedSpec). Từ chối cài đặt gói .deb.'
    );
  }
  const runEnv = { ...process.env, LC_ALL: 'C' };
  const pkexecArgs = [
    '/bin/sh',
    '-c',
    LINUX_ROOT_VERIFIED_DEB_INSTALL_SCRIPT,
    'wordnest-deb-install',
    debPath,
    hexSpec.algo,
    hexSpec.hex,
  ];

  const runPkexec = async (argsToRun) => {
    if (noNewPrivs) {
      const sdRes = await execFileRunner(
        'systemd-run',
        buildSystemdUserPkexecArgs(argsToRun, runEnv),
        { env: runEnv }
      );
      if (sdRes.errnoCode !== 'ENOENT') {
        return sdRes;
      }
    }
    const directRes = await execFileRunner('pkexec', argsToRun, { env: runEnv });
    if (
      !noNewPrivs &&
      directRes.code !== 0 &&
      /pkexec must be setuid root/i.test(`${directRes.stderr}\n${directRes.stdout}`)
    ) {
      const retryRes = await execFileRunner(
        'systemd-run',
        buildSystemdUserPkexecArgs(argsToRun, runEnv),
        { env: runEnv }
      );
      if (retryRes.errnoCode !== 'ENOENT') {
        return retryRes;
      }
    }
    return directRes;
  };

  let res = await runPkexec(pkexecArgs);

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

  if (res.code === 90) {
    return {
      ok: false,
      error: 'Từ chối cài đặt gói .deb không hợp lệ hoặc là symlink.',
    };
  }

  if (res.code === 91) {
    return {
      ok: false,
      error: 'Kiểm tra toàn vẹn SHA-256 trong bước cài đặt thất bại. Vui lòng thử lại.',
    };
  }

  if (res.code !== 0) {
    const detail = (res.stderr || res.stdout || '').trim().split('\n').slice(-2).join(' ');
    if (/pkexec must be setuid root/i.test(detail)) {
      return {
        ok: false,
        error:
          'Môi trường sandbox không cho phép gọi trực tiếp pkexec. Vui lòng bấm "Chi tiết" để tải file .deb và cài bằng: sudo apt install ./wordnest_*.deb',
      };
    }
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
exited=0
while [ "$i" -lt 75 ]; do
  if ! kill -0 "$OLD_PID" 2>/dev/null; then
    exited=1
    break
  fi
  sleep 0.2
  i=$((i + 1))
done
if [ "$exited" -ne 1 ]; then
  exit 1
fi

rm -rf "$BACKUP_APP"
if mv "$TARGET_APP" "$BACKUP_APP"; then
  if mv "$NEW_APP" "$TARGET_APP"; then
    rm -rf "$BACKUP_APP"
  else
    rm -rf "$TARGET_APP" || true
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

/**
 * Static privileged macOS update script run via osascript `on run argv` (zero string interpolation).
 * Copies the .zip into a root-owned private directory, re-verifies SHA-256/512 as root, extracts
 * via ditto, and atomically replaces the target .app bundle.
 */
const MAC_PRIVILEGED_ZIP_SWAP_SCRIPT = `
set -eu
ZIP_PATH="$1"
TARGET_APP="$2"
ALGO="$3"
EXPECTED_HEX="$4"
if [ -z "$ALGO" ] || [ -z "$EXPECTED_HEX" ]; then
  echo "Missing integrity digest inside privileged macOS installer" >&2
  exit 91
fi
if [ "$ALGO" != "sha256" ] && [ "$ALGO" != "sha512" ]; then
  echo "Unsupported digest algorithm inside privileged macOS installer" >&2
  exit 91
fi
if [ -L "$ZIP_PATH" ] || [ ! -f "$ZIP_PATH" ]; then
  echo "Refusing symlink or non-regular zip archive" >&2
  exit 90
fi
ROOT_STAGE="$(mktemp -d /tmp/wordnest-mac-root-XXXXXX)"
cleanup() { rm -rf "$ROOT_STAGE"; }
trap cleanup EXIT
chmod 700 "$ROOT_STAGE"
SAFE_ZIP="$ROOT_STAGE/update.zip"
cp -fP -- "$ZIP_PATH" "$SAFE_ZIP"
if [ -L "$SAFE_ZIP" ] || [ ! -f "$SAFE_ZIP" ]; then
  echo "Copied zip archive is not a regular file" >&2
  exit 90
fi
chmod 600 "$SAFE_ZIP"
if [ "$ALGO" = "sha512" ]; then
  ACTUAL_HEX="$(/usr/bin/shasum -a 512 -- "$SAFE_ZIP" | awk '{print tolower($1)}')"
else
  ACTUAL_HEX="$(/usr/bin/shasum -a 256 -- "$SAFE_ZIP" | awk '{print tolower($1)}')"
fi
if [ "$ACTUAL_HEX" != "$EXPECTED_HEX" ]; then
  echo "Checksum verification failed inside privileged macOS installer" >&2
  exit 91
fi
EXTRACT_DIR="$ROOT_STAGE/extracted"
mkdir -p "$EXTRACT_DIR"
/usr/bin/ditto -xk "$SAFE_ZIP" "$EXTRACT_DIR"
NEW_APP=""
for cand in "$EXTRACT_DIR"/*.app; do
  if [ -d "$cand/Contents/MacOS" ]; then
    NEW_APP="$cand"
    break
  fi
done
if [ -z "$NEW_APP" ]; then
  echo "No valid .app bundle found in archive" >&2
  exit 92
fi
/usr/bin/xattr -dr com.apple.quarantine "$NEW_APP" 2>/dev/null || true
BACKUP_APP="\${TARGET_APP}.old-$$"
rm -rf "$BACKUP_APP"
mv "$TARGET_APP" "$BACKUP_APP"
if mv "$NEW_APP" "$TARGET_APP"; then
  rm -rf "$BACKUP_APP"
else
  rm -rf "$TARGET_APP" || true
  mv "$BACKUP_APP" "$TARGET_APP" || true
  exit 1
fi
/usr/bin/xattr -dr com.apple.quarantine "$TARGET_APP" 2>/dev/null || true
`.trim();

/**
 * Extracts a verified macOS Universal `.zip` via `ditto`, flushes WordNest data,
 * and atomically swaps `WordNest.app` + relaunches without requiring paid Apple signing.
 */
async function installMacZipUpdate({
  zipPath,
  targetAppPath,
  stagingBaseDir,
  expectedSpec = null,
  pid = process.pid,
  onBeforeExit,
  onBeforeRelaunch,
  execFileRunner = execFileAsync,
  spawnImpl = spawn,
}) {
  const hexSpec = toHexDigestSpec(expectedSpec);
  if (!hexSpec) {
    throw new Error(
      'Thiếu mã kiểm tra toàn vẹn SHA-256/SHA-512 hợp lệ (expectedSpec). Từ chối cài đặt gói cập nhật macOS.'
    );
  }
  if (!targetAppPath || !targetAppPath.endsWith('.app')) {
    return { ok: false, error: 'Không xác định được thư mục WordNest.app để cập nhật.' };
  }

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
    const stagingDir = createPrivateUpdateSessionDir(
      stagingBaseDir || path.join(os.tmpdir(), 'wordnest-updates'),
      'mac-stage-'
    );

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

    await execFileRunner('/usr/bin/xattr', ['-dr', 'com.apple.quarantine', newAppPath]);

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
  // Pass all arguments strictly via AppleScript `on run argv` + `quoted form of` (zero interpolation)
  // and re-verify the .zip digest inside the elevated root helper to eliminate TOCTOU attacks.
  if (typeof onBeforeExit === 'function') {
    await onBeforeExit();
  }

  const appleScript = [
    'on run argv',
    '  set shScript to item 1 of argv',
    '  set zipArg to item 2 of argv',
    '  set targetArg to item 3 of argv',
    '  set algoArg to item 4 of argv',
    '  set hashArg to item 5 of argv',
    '  set cmd to "/bin/sh -c " & quoted form of shScript & " wordnest-mac-swap " & quoted form of zipArg & " " & quoted form of targetArg & " " & quoted form of algoArg & " " & quoted form of hashArg',
    '  do shell script cmd with administrator privileges',
    'end run',
  ].join('\n');

  const osaRes = await execFileRunner('/usr/bin/osascript', [
    '-e',
    appleScript,
    '--',
    MAC_PRIVILEGED_ZIP_SWAP_SCRIPT,
    zipPath,
    targetAppPath,
    hexSpec.algo,
    hexSpec.hex,
  ]);
  safeUnlink(zipPath);

  if (osaRes.code !== 0) {
    if (/User canceled|-128/i.test(osaRes.stderr)) {
      return { ok: false, cancelled: true };
    }
    if (osaRes.code === 90) {
      return {
        ok: false,
        error: 'Từ chối cài đặt gói cập nhật macOS không hợp lệ hoặc là symlink.',
      };
    }
    if (osaRes.code === 91) {
      return {
        ok: false,
        error: 'Kiểm tra toàn vẹn SHA-256 trong bước cài đặt macOS thất bại. Vui lòng thử lại.',
      };
    }
    return {
      ok: false,
      error: osaRes.stderr.trim() || 'Không đủ quyền thay thế WordNest.app trong /Applications.',
    };
  }

  // Release single-instance lock BEFORE launching the new bundle so macOS doesn't self-quit the new instance (H-3)
  if (typeof onBeforeRelaunch === 'function') {
    await onBeforeRelaunch();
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
  LINUX_ROOT_VERIFIED_DEB_INSTALL_SCRIPT,
  MAC_ATOMIC_SWAP_SCRIPT,
  MAC_PRIVILEGED_ZIP_SWAP_SCRIPT,
  createPrivateUpdateSessionDir,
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
