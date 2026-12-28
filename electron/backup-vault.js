const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');
const { isValidUidHash, resolveUserPartitionDir } = require('./durable-storage');

const MAGIC_V1 = Buffer.from('WNBK1'); // Legacy 5-byte magic header (no AAD)
const MAGIC_V2 = Buffer.from('WNBK2'); // 5-byte magic header with AES-256-GCM AAD header authentication
const MAX_DAILY_SNAPSHOTS = 7;
const MAX_DECOMPRESSED_BYTES = 64 * 1024 * 1024; // 64 MB cap against gzip bombs
const MAX_ENCRYPTED_FILE_BYTES = 64 * 1024 * 1024; // 64 MB file read cap against OOM

function getLocalDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function deriveKey(password, salt) {
  return crypto.scryptSync(String(password), salt, 32, { N: 16384, r: 8, p: 1 });
}

function hashPassword(password, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const hash = deriveKey(password, salt);
  return {
    saltHex: salt.toString('hex'),
    hashHex: hash.toString('hex'),
  };
}

function verifyPassword(password, saltHex, expectedHashHex) {
  if (!password || !saltHex || !expectedHashHex) return false;
  try {
    const { hashHex } = hashPassword(password, saltHex);
    const a = Buffer.from(hashHex, 'hex');
    const b = Buffer.from(expectedHashHex, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Compresses (gzip level 9) and encrypts (AES-256-GCM) backup JSON into a tiny,
 * portable `.wnbak` binary buffer. Embeds a password-wrapped copy of the dataKey
 * so the file can be decrypted on ANY computer using only the vault password.
 */
function encodeProtectedBackup(rawJsonString, dataKeyBuf, wrappedKeyBlock) {
  const compressed = zlib.gzipSync(Buffer.from(String(rawJsonString), 'utf8'), { level: 9 });
  const iv = crypto.randomBytes(12);

  // Binary layout (WNBK2):
  // [5B MAGIC_V2] [2B wrappedLen] [wrappedKeyBlock JSON UTF8] [12B iv] [16B authTag] [ciphertext]
  // Header ([MAGIC_V2 || lenBuf || wrappedBuf]) is bound via AES-GCM AAD to prevent header-splice attacks.
  const wrappedBuf = Buffer.from(JSON.stringify(wrappedKeyBlock), 'utf8');
  const lenBuf = Buffer.alloc(2);
  lenBuf.writeUInt16BE(wrappedBuf.length, 0);
  const headerAad = Buffer.concat([MAGIC_V2, lenBuf, wrappedBuf]);

  const cipher = crypto.createCipheriv('aes-256-gcm', dataKeyBuf, iv);
  cipher.setAAD(headerAad);
  const ciphertext = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([headerAad, iv, authTag, ciphertext]);
}

function createWrappedKeyBlock(password, dataKeyBuf) {
  const salt = crypto.randomBytes(16);
  const kek = deriveKey(password, salt);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', kek, iv);
  const encKey = Buffer.concat([cipher.update(dataKeyBuf), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    encKey: encKey.toString('hex'),
  };
}

function unwrapDataKeyWithPassword(password, wrappedKeyBlock) {
  if (!wrappedKeyBlock || typeof wrappedKeyBlock !== 'object') {
    throw new Error('Header khóa không hợp lệ.');
  }
  const salt = Buffer.from(String(wrappedKeyBlock.salt || ''), 'hex');
  const iv = Buffer.from(String(wrappedKeyBlock.iv || ''), 'hex');
  const tag = Buffer.from(String(wrappedKeyBlock.tag || ''), 'hex');
  const encKey = Buffer.from(String(wrappedKeyBlock.encKey || ''), 'hex');
  if (salt.length !== 16 || iv.length !== 12 || tag.length !== 16 || encKey.length !== 32) {
    throw new Error('Tham số mã hóa khóa không hợp lệ.');
  }
  const kek = deriveKey(password, salt);
  const decipher = crypto.createDecipheriv('aes-256-gcm', kek, iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encKey), decipher.final()]);
}

function decodeProtectedBackup(fileBuf, password) {
  if (!Buffer.isBuffer(fileBuf) || fileBuf.length < 40) {
    throw new Error('File sao lưu không hợp lệ hoặc bị hỏng.');
  }
  const magic = fileBuf.subarray(0, 5);
  const isV2 = magic.equals(MAGIC_V2);
  const isV1 = !isV2 && magic.equals(MAGIC_V1);
  if (!isV1 && !isV2) {
    throw new Error('Định dạng file không phải WordNest Protected Backup (.wnbak).');
  }
  const wrappedLen = fileBuf.readUInt16BE(5);
  const wrappedStart = 7;
  const wrappedEnd = wrappedStart + wrappedLen;
  if (wrappedLen < 2 || wrappedEnd + 28 > fileBuf.length) {
    throw new Error('Header file sao lưu không hợp lệ.');
  }

  let wrappedBlock;
  try {
    wrappedBlock = JSON.parse(fileBuf.subarray(wrappedStart, wrappedEnd).toString('utf8'));
  } catch {
    throw new Error('Header file sao lưu bị hỏng.');
  }

  const trimmedPass = String(password || '').trim();
  const makeAuthError = (msg) => {
    const e = new Error(msg);
    e.isAuthFailure = true;
    return e;
  };
  let dataKeyBuf;
  try {
    dataKeyBuf = unwrapDataKeyWithPassword(trimmedPass, wrappedBlock);
  } catch {
    if (trimmedPass !== String(password || '')) {
      try {
        dataKeyBuf = unwrapDataKeyWithPassword(String(password || ''), wrappedBlock);
      } catch {
        throw makeAuthError('Mật khẩu bảo vệ không đúng!');
      }
    } else {
      throw makeAuthError('Mật khẩu bảo vệ không đúng!');
    }
  }

  const iv = fileBuf.subarray(wrappedEnd, wrappedEnd + 12);
  const authTag = fileBuf.subarray(wrappedEnd + 12, wrappedEnd + 28);
  const ciphertext = fileBuf.subarray(wrappedEnd + 28);

  let compressed;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', dataKeyBuf, iv, { authTagLength: 16 });
    if (isV2) {
      decipher.setAAD(fileBuf.subarray(0, wrappedEnd));
    }
    decipher.setAuthTag(authTag);
    compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw makeAuthError('Giải mã thất bại: mật khẩu không đúng hoặc file bị hỏng!');
  }
  return zlib.gunzipSync(compressed, { maxOutputLength: MAX_DECOMPRESSED_BYTES }).toString('utf8');
}

/* ═══ Cross-OS File & Directory Delete Protection ═══ */

// Universal language-independent Windows SID for "Everyone"
const WIN_EVERYONE_SID = '*S-1-1-0';

function lockFileAndDir(vaultDir, filePaths) {
  const platform = process.platform;
  for (const fp of filePaths) {
    if (!fs.existsSync(fp)) continue;
    try {
      const st = fs.lstatSync(fp);
      // Never follow symlinks when applying OS read-only/delete locks
      if (st.isSymbolicLink()) continue;
      if (platform === 'darwin') {
        fs.chmodSync(fp, 0o400);
        execFileSync('chflags', ['--', 'uchg', fp], { stdio: 'ignore' });
      } else if (platform === 'win32') {
        execFileSync('attrib', ['+R', fp], { stdio: 'ignore', windowsHide: true });
        // Deny specific Delete (DE) right on the backup file itself
        execFileSync('icacls', [fp, '/deny', `${WIN_EVERYONE_SID}:(DE)`, '/L'], {
          stdio: 'ignore',
          windowsHide: true,
        });
      } else {
        // Linux: owner read-only (0400) so other local users cannot read backup files
        fs.chmodSync(fp, 0o400);
      }
    } catch {
      // Best-effort OS lock; never crash app
    }
  }

  try {
    const dirSt = fs.lstatSync(vaultDir);
    if (dirSt.isSymbolicLink()) return;
    if (platform === 'darwin') {
      execFileSync('chflags', ['--', 'uchg', vaultDir], { stdio: 'ignore' });
    } else if (platform === 'win32') {
      // Deny specific Delete (DE) and Delete Child (DC) rights on the vault folder
      execFileSync('icacls', [vaultDir, '/deny', `${WIN_EVERYONE_SID}:(DE,DC)`, '/L'], {
        stdio: 'ignore',
        windowsHide: true,
      });
    } else {
      // Linux: owner read+traverse only (0500) blocks unlink/rm AND blocks other local users
      fs.chmodSync(vaultDir, 0o500);
    }
  } catch {
    // Ignore unsupported filesystem errors (e.g. FAT32/exFAT USB drives)
  }
}

function unlockDirAndFiles(vaultDir) {
  if (!vaultDir || !fs.existsSync(vaultDir)) return;
  const platform = process.platform;

  try {
    const dirSt = fs.lstatSync(vaultDir);
    if (dirSt.isSymbolicLink()) return;
    if (platform === 'darwin') {
      execFileSync('chflags', ['--', 'nouchg', vaultDir], { stdio: 'ignore' });
    } else if (platform === 'win32') {
      // Remove all explicit DENY ACEs recursively on folder + files (/L prevents following NTFS junctions)
      execFileSync('icacls', [vaultDir, '/remove:d', WIN_EVERYONE_SID, '/T', '/C', '/Q', '/L'], {
        stdio: 'ignore',
        windowsHide: true,
      });
      const user = process.env.USERNAME || '';
      if (user) {
        try {
          execFileSync('icacls', [vaultDir, '/remove:d', user, '/T', '/C', '/Q', '/L'], {
            stdio: 'ignore',
            windowsHide: true,
          });
        } catch {
          // Ignore if no legacy per-user DENY ACE exists
        }
      }
      try {
        execFileSync('attrib', ['-R', vaultDir], { stdio: 'ignore', windowsHide: true });
      } catch {
        // Ignore
      }
    } else {
      fs.chmodSync(vaultDir, 0o700);
    }
  } catch {
    // Ignore
  }

  try {
    const entries = fs.readdirSync(vaultDir);
    for (const name of entries) {
      // Only modify WordNest vault archives — never alter permissions of unrelated user files (M-7)
      if (!name.endsWith('.wnbak')) continue;
      const fp = path.join(vaultDir, name);
      try {
        const st = fs.lstatSync(fp);
        // Never follow symlinks or expose private backups to other local users
        if (st.isSymbolicLink()) continue;
        if (platform === 'darwin') {
          execFileSync('chflags', ['--', 'nouchg', fp], { stdio: 'ignore' });
          fs.chmodSync(fp, st.isDirectory() ? 0o700 : 0o600);
        } else if (platform === 'win32') {
          if (st.isFile()) {
            execFileSync('attrib', ['-R', fp], { stdio: 'ignore', windowsHide: true });
          }
        } else {
          fs.chmodSync(fp, st.isDirectory() ? 0o700 : 0o600);
        }
      } catch {
        // Ignore
      }
    }
  } catch {
    // Ignore
  }
}

/* ═══ Vault Manager (Config + Continuous Auto-Backup + Password-Gated Unlock) ═══ */

function createBackupVaultManager({
  userDataDir,
  defaultVaultDir,
  safeStorage,
  forbiddenDirs = [],
  forbiddenSubtrees = [],
  partitioned = false,
  uidHash = null,
}) {
  const isPartitioned = Boolean(partitioned || uidHash);
  let activeUidHash = uidHash || null;
  if (uidHash && !isValidUidHash(uidHash)) {
    throw new Error('Invalid uidHash provided to createBackupVaultManager');
  }

  let failedAttempts = 0;
  let lockedUntilMs = 0;
  // Session-only in-RAM data key so headless Linux/environments without OS Keychain
  // never persist plaintext AES-256 keys to disk in vault-config.json.
  let inMemoryDataKey = null;

  function isPartitionLocked() {
    return isPartitioned && !activeUidHash;
  }

  function getActiveConfigDir() {
    if (isPartitioned) {
      if (!activeUidHash) return null;
      return resolveUserPartitionDir(userDataDir, activeUidHash);
    }
    return userDataDir;
  }

  function getActiveConfigPath() {
    const dir = getActiveConfigDir();
    return dir ? path.join(dir, 'vault-config.json') : null;
  }

  function getEffectiveDefaultVaultDir() {
    if (isPartitioned) {
      if (!activeUidHash) return '';
      return path.join(defaultVaultDir, activeUidHash);
    }
    return defaultVaultDir;
  }

  function setActivePartition(nextUidHash) {
    // Wipe in-RAM DEK on every lock/switch so User A's DEK never leaks to User B
    inMemoryDataKey = null;
    failedAttempts = 0;
    lockedUntilMs = 0;
    if (nextUidHash === null || nextUidHash === undefined) {
      activeUidHash = null;
      return null;
    }
    if (!isValidUidHash(nextUidHash)) {
      throw new Error('Invalid uidHash format');
    }
    activeUidHash = nextUidHash;
    return activeUidHash;
  }

  function getActivePartition() {
    return activeUidHash;
  }

  function checkRateLimit() {
    if (Date.now() < lockedUntilMs) {
      const remainSec = Math.ceil((lockedUntilMs - Date.now()) / 1000);
      return `Nhập sai mật khẩu quá nhiều lần. Vui lòng thử lại sau ${remainSec} giây.`;
    }
    return null;
  }

  function recordFailedAttempt() {
    failedAttempts += 1;
    if (failedAttempts >= 5) {
      lockedUntilMs = Date.now() + 30_000;
      failedAttempts = 0;
    }
  }

  function resetFailedAttempts() {
    failedAttempts = 0;
    lockedUntilMs = 0;
  }

  function resolveCanonicalPath(inputPath) {
    let cur = path.resolve(String(inputPath || ''));
    const suffixParts = [];
    while (true) {
      if (fs.existsSync(cur)) {
        try {
          const real = fs.realpathSync(cur);
          return suffixParts.length ? path.join(real, ...suffixParts.reverse()) : real;
        } catch {
          return suffixParts.length ? path.join(cur, ...suffixParts.reverse()) : cur;
        }
      }
      const parent = path.dirname(cur);
      if (parent === cur) {
        return suffixParts.length ? path.join(cur, ...suffixParts.reverse()) : cur;
      }
      suffixParts.push(path.basename(cur));
      cur = parent;
    }
  }

  function isSameOrParentPath(parentPath, childPath) {
    const rel = path.relative(parentPath, childPath);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  }

  function isUnsafeVaultDir(dir) {
    if (!dir || !String(dir).trim()) return true;
    const resolved = resolveCanonicalPath(dir);
    if (path.parse(resolved).root === resolved) return true;

    const norm = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
    const normResolved = norm(resolved);

    // Reject vault inside or equal to userDataDir so OS locking never locks Electron's own storage/config
    if (userDataDir) {
      const normUserData = norm(resolveCanonicalPath(userDataDir));
      if (
        isSameOrParentPath(normUserData, normResolved) ||
        isSameOrParentPath(normResolved, normUserData)
      ) {
        return true;
      }
    }

    // Reject any forbidden directory OR any ancestor of a forbidden directory (e.g. /home, /Users, C:\Users)
    for (const forbidden of forbiddenDirs) {
      if (!forbidden) continue;
      const normForbidden = norm(resolveCanonicalPath(forbidden));
      if (isSameOrParentPath(normResolved, normForbidden)) {
        return true;
      }
    }

    // Reject sensitive system/credential directories and any path inside them (.ssh, .gnupg, /etc, C:\Windows)
    for (const subtree of forbiddenSubtrees) {
      if (!subtree) continue;
      const normSubtree = norm(resolveCanonicalPath(subtree));
      if (
        isSameOrParentPath(normSubtree, normResolved) ||
        isSameOrParentPath(normResolved, normSubtree)
      ) {
        return true;
      }
    }
    return false;
  }

  function readConfig() {
    const configPath = getActiveConfigPath();
    if (!configPath) return null;
    try {
      if (!fs.existsSync(configPath)) return null;
      return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch {
      return null;
    }
  }

  function saveConfig(cfg) {
    const configDir = getActiveConfigDir();
    const configPath = getActiveConfigPath();
    if (!configDir || !configPath) {
      throw new Error('PARTITION_LOCKED');
    }
    fs.mkdirSync(configDir, { recursive: true, mode: 0o700 });
    const tmp = `${configPath}.tmp`;
    const serialized = JSON.stringify(cfg, null, 2);
    fs.writeFileSync(tmp, serialized, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.renameSync(tmp, configPath);
    } catch {
      fs.writeFileSync(configPath, serialized, { encoding: 'utf8', mode: 0o600 });
      try {
        fs.unlinkSync(tmp);
      } catch {
        // Ignore temp cleanup
      }
    }
  }

  function hasStrongSafeStorage() {
    if (!safeStorage || typeof safeStorage.isEncryptionAvailable !== 'function') {
      return false;
    }
    if (!safeStorage.isEncryptionAvailable()) {
      return false;
    }
    // On Linux, Chromium's `basic_text` backend uses a hardcoded key ('peanuts') — never treat as strong!
    if (
      process.platform === 'linux' &&
      typeof safeStorage.getSelectedStorageBackend === 'function' &&
      safeStorage.getSelectedStorageBackend() === 'basic_text'
    ) {
      return false;
    }
    return true;
  }

  function sealDataKeyForRuntime(dataKeyBuf) {
    inMemoryDataKey = Buffer.from(dataKeyBuf);
    const hex = dataKeyBuf.toString('hex');
    if (hasStrongSafeStorage()) {
      return {
        mode: 'safeStorage',
        blob: safeStorage.encryptString(hex).toString('base64'),
      };
    }
    // Never store raw/base64-encoded AES keys on disk without OS keychain encryption
    return {
      mode: 'memory-only',
    };
  }

  function unsealDataKeyForRuntime(sealed) {
    if (inMemoryDataKey && inMemoryDataKey.length === 32) {
      return inMemoryDataKey;
    }
    if (!sealed) return null;
    try {
      if (sealed.mode === 'safeStorage' && sealed.blob) {
        if (!safeStorage || typeof safeStorage.decryptString !== 'function') {
          return null;
        }
        const hex = safeStorage.decryptString(Buffer.from(sealed.blob, 'base64'));
        const buf = Buffer.from(hex, 'hex');
        if (buf.length === 32) {
          inMemoryDataKey = buf;
          return buf;
        }
        return null;
      }
      if (sealed.mode === 'local' && sealed.blob) {
        // Legacy migration read-only support; new configs never write mode: 'local'
        const hex = Buffer.from(sealed.blob, 'base64').toString('utf8');
        const buf = Buffer.from(hex, 'hex');
        if (buf.length === 32) {
          inMemoryDataKey = buf;
          return buf;
        }
        return null;
      }
      return null;
    } catch {
      return null;
    }
  }

  function getStatus() {
    if (isPartitionLocked()) {
      return {
        configured: false,
        enabled: false,
        locked: true,
        partitionLocked: true,
        vaultDir: '',
        lastBackupAt: null,
        lastBackupSizeBytes: 0,
        fileCount: 0,
      };
    }
    const effectiveDefaultDir = getEffectiveDefaultVaultDir();
    const cfg = readConfig();
    if (!cfg) {
      return {
        configured: false,
        enabled: false,
        locked: false,
        vaultDir: effectiveDefaultDir,
        lastBackupAt: null,
        lastBackupSizeBytes: 0,
        fileCount: 0,
      };
    }

    let fileCount = 0;
    try {
      if (cfg.vaultDir && fs.existsSync(cfg.vaultDir)) {
        fileCount = fs.readdirSync(cfg.vaultDir).filter((f) => f.endsWith('.wnbak')).length;
      }
    } catch {
      // Ignore
    }

    const runtimeKeyReady = Boolean(
      inMemoryDataKey ||
        (cfg.runtimeSealedKey?.mode === 'safeStorage' &&
          typeof cfg.runtimeSealedKey?.blob === 'string' &&
          cfg.runtimeSealedKey.blob.length > 0 &&
          safeStorage &&
          typeof safeStorage.decryptString === 'function')
    );

    return {
      configured: true,
      enabled: Boolean(cfg.enabled),
      locked: Boolean(cfg.locked),
      runtimeKeyReady,
      vaultDir: cfg.vaultDir || effectiveDefaultDir,
      lastBackupAt: cfg.lastBackupAt || null,
      lastBackupSizeBytes: cfg.lastBackupSizeBytes || 0,
      fileCount,
    };
  }

  function setupVault({ password, currentPassword, vaultDir }) {
    if (isPartitionLocked()) {
      return { ok: false, error: 'PARTITION_LOCKED' };
    }
    const cleanPass = String(password || '').trim();
    if (cleanPass.length < 4) {
      return { ok: false, error: 'Mật khẩu bảo vệ cần tối thiểu 4 ký tự.' };
    }

    const existing = readConfig();
    if (existing?.passwordHash) {
      const rateErr = checkRateLimit();
      if (rateErr) return { ok: false, error: rateErr };
      const cleanCurrent = String(currentPassword || '').trim();
      const valid =
        verifyPassword(cleanCurrent, existing.passwordSalt, existing.passwordHash) ||
        (cleanCurrent !== String(currentPassword || '') &&
          verifyPassword(currentPassword, existing.passwordSalt, existing.passwordHash));
      if (!valid) {
        recordFailedAttempt();
        return { ok: false, error: 'Mật khẩu hiện tại không đúng!' };
      }
      resetFailedAttempts();
    }

    const effectiveDefaultDir = getEffectiveDefaultVaultDir();
    const targetDir =
      [vaultDir, existing?.vaultDir, effectiveDefaultDir]
        .map((d) => String(d || '').trim())
        .find(Boolean) || '';
    if (!targetDir || isUnsafeVaultDir(targetDir)) {
      return {
        ok: false,
        error: 'Không thể chọn thư mục gốc hệ thống hoặc thư mục dữ liệu nội bộ (Home/Desktop/Documents/userData). Hãy tạo hoặc chọn 1 thư mục con riêng cho WordNest!',
      };
    }

    try {
      // Unlock previous folder cleanly before changing settings
      if (existing?.vaultDir) {
        unlockDirAndFiles(existing.vaultDir);
      }

      fs.mkdirSync(targetDir, { recursive: true });

      const { saltHex, hashHex } = hashPassword(cleanPass);
      // Always generate a fresh 32-byte DEK on setup or password rotation so revoked passwords
      // (and any old .wnbak headers) can NEVER decrypt future backups.
      const dataKeyBuf = crypto.randomBytes(32);
      const wrappedKeyBlock = createWrappedKeyBlock(cleanPass, dataKeyBuf);
      const runtimeSealedKey = sealDataKeyForRuntime(dataKeyBuf);

      const nextCfg = {
        enabled: true,
        locked: true,
        vaultDir: targetDir,
        passwordSalt: saltHex,
        passwordHash: hashHex,
        wrappedKeyBlock,
        runtimeSealedKey,
        lastBackupAt: existing?.lastBackupAt || null,
        lastBackupSizeBytes: existing?.lastBackupSizeBytes || 0,
      };
      saveConfig(nextCfg);

      const existingBackups = fs
        .readdirSync(targetDir)
        .filter((f) => f.endsWith('.wnbak'))
        .map((f) => path.join(targetDir, f));
      lockFileAndDir(targetDir, existingBackups);
      return { ok: true, status: getStatus() };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Không thể thiết lập thư mục két sao lưu.',
      };
    }
  }

  function writeContinuousBackup(rawJsonString) {
    if (isPartitionLocked()) {
      return { ok: false, skipped: true, locked: true };
    }
    const cfg = readConfig();
    if (!cfg || !cfg.enabled || !cfg.vaultDir || !cfg.wrappedKeyBlock) {
      return { ok: false, skipped: true };
    }
    const dataKeyBuf = unsealDataKeyForRuntime(cfg.runtimeSealedKey);
    if (!dataKeyBuf) {
      return { ok: false, error: 'Không thể giải mã khóa phiên sao lưu.' };
    }

    let unlocked = false;
    try {
      fs.mkdirSync(cfg.vaultDir, { recursive: true });
      unlockDirAndFiles(cfg.vaultDir);
      unlocked = true;

      const encoded = encodeProtectedBackup(rawJsonString, dataKeyBuf, cfg.wrappedKeyBlock);
      const latestPath = path.join(cfg.vaultDir, 'wordnest-latest.wnbak');
      const tmpPath = path.join(cfg.vaultDir, '.wordnest-latest.tmp');
      fs.writeFileSync(tmpPath, encoded, { mode: 0o600 });
      try {
        fs.renameSync(tmpPath, latestPath);
      } catch {
        // Windows fallback if AV momentarily inspects latestPath during rename
        fs.writeFileSync(latestPath, encoded, { mode: 0o600 });
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // Ignore temp cleanup error
        }
      }

      // Keep lightweight rotating daily snapshots (max 7 days, local date) — atomic temp + rename
      const todayKey = getLocalDateKey();
      const dailyName = `wordnest-${todayKey}.wnbak`;
      const dailyPath = path.join(cfg.vaultDir, dailyName);
      const dailyTmpPath = path.join(cfg.vaultDir, `.${dailyName}.tmp`);
      fs.writeFileSync(dailyTmpPath, encoded, { mode: 0o600 });
      try {
        fs.renameSync(dailyTmpPath, dailyPath);
      } catch {
        fs.writeFileSync(dailyPath, encoded, { mode: 0o600 });
        try {
          fs.unlinkSync(dailyTmpPath);
        } catch {
          // Ignore
        }
      }

      const dailyFiles = fs
        .readdirSync(cfg.vaultDir)
        .filter((f) => /^wordnest-\d{4}-\d{2}-\d{2}\.wnbak$/.test(f))
        .sort();
      while (dailyFiles.length > MAX_DAILY_SNAPSHOTS) {
        const oldest = dailyFiles.shift();
        if (oldest) {
          fs.unlinkSync(path.join(cfg.vaultDir, oldest));
        }
      }

      cfg.lastBackupAt = new Date().toISOString();
      cfg.lastBackupSizeBytes = encoded.length;
      saveConfig(cfg);
      return { ok: true, bytes: encoded.length, path: latestPath, status: getStatus() };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      // Always restore OS delete-protection lock even if an exception occurred mid-write
      if (unlocked && cfg.locked !== false) {
        try {
          const allBackupPaths = fs
            .readdirSync(cfg.vaultDir)
            .filter((f) => f.endsWith('.wnbak'))
            .map((f) => path.join(cfg.vaultDir, f));
          lockFileAndDir(cfg.vaultDir, allBackupPaths);
        } catch {
          // Best-effort relock
        }
      }
    }
  }

  function unlockWithPassword(password, action = 'unlock-folder') {
    if (isPartitionLocked()) return { ok: false, error: 'PARTITION_LOCKED' };
    const cfg = readConfig();
    if (!cfg) return { ok: false, error: 'Chưa thiết lập két sao lưu.' };
    const rateErr = checkRateLimit();
    if (rateErr) return { ok: false, error: rateErr };

    const cleanPass = String(password || '').trim();
    const valid =
      verifyPassword(cleanPass, cfg.passwordSalt, cfg.passwordHash) ||
      (cleanPass !== String(password || '') &&
        verifyPassword(password, cfg.passwordSalt, cfg.passwordHash));
    if (!valid) {
      recordFailedAttempt();
      return { ok: false, error: 'Mật khẩu không đúng! Không thể mở khóa hoặc xóa file backup.' };
    }
    resetFailedAttempts();

    // Hydrate session data key in RAM when running in memory-only mode (no OS keychain)
    if (!inMemoryDataKey && cfg.wrappedKeyBlock) {
      try {
        inMemoryDataKey = unwrapDataKeyWithPassword(cleanPass, cfg.wrappedKeyBlock);
      } catch {
        try {
          inMemoryDataKey = unwrapDataKeyWithPassword(String(password || ''), cfg.wrappedKeyBlock);
        } catch {
          // Non-fatal
        }
      }
    }

    unlockDirAndFiles(cfg.vaultDir);

    if (action === 'delete-all') {
      try {
        if (fs.existsSync(cfg.vaultDir)) {
          for (const f of fs.readdirSync(cfg.vaultDir)) {
            if (f.endsWith('.wnbak')) {
              fs.unlinkSync(path.join(cfg.vaultDir, f));
            }
          }
        }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
      cfg.lastBackupAt = null;
      cfg.lastBackupSizeBytes = 0;
      cfg.locked = false;
      saveConfig(cfg);
      return { ok: true, status: getStatus() };
    }

    if (action === 'disable') {
      cfg.enabled = false;
      cfg.locked = false;
      saveConfig(cfg);
      return { ok: true, status: getStatus() };
    }

    // action === 'unlock-folder': temporarily unlocks delete protection on OS
    cfg.locked = false;
    saveConfig(cfg);
    return { ok: true, status: getStatus() };
  }

  function relockVault() {
    if (isPartitionLocked()) return { ok: false, error: 'PARTITION_LOCKED' };
    const cfg = readConfig();
    if (!cfg || !cfg.vaultDir) return { ok: false, error: 'Chưa thiết lập két sao lưu.' };
    if (fs.existsSync(cfg.vaultDir)) {
      const files = fs
        .readdirSync(cfg.vaultDir)
        .filter((f) => f.endsWith('.wnbak'))
        .map((f) => path.join(cfg.vaultDir, f));
      lockFileAndDir(cfg.vaultDir, files);
    }
    cfg.enabled = true;
    cfg.locked = true;
    saveConfig(cfg);
    return { ok: true, status: getStatus() };
  }

  function restoreFromFile(filePath, password) {
    if (isPartitionLocked()) return { ok: false, error: 'PARTITION_LOCKED' };
    const rateErr = checkRateLimit();
    if (rateErr) return { ok: false, error: rateErr };
    const cfg = readConfig();
    const targetFile =
      filePath || (cfg?.vaultDir ? path.join(cfg.vaultDir, 'wordnest-latest.wnbak') : '');
    if (!targetFile || !fs.existsSync(targetFile)) {
      return { ok: false, error: 'Không tìm thấy file sao lưu (.wnbak).' };
    }
    try {
      const st = fs.statSync(targetFile);
      if (st.size > MAX_ENCRYPTED_FILE_BYTES) {
        return { ok: false, error: 'File sao lưu vượt quá giới hạn dung lượng 64 MB.' };
      }
      const buf = fs.readFileSync(targetFile);
      const rawJson = decodeProtectedBackup(buf, password);
      resetFailedAttempts();
      return { ok: true, rawJson };
    } catch (err) {
      if (err && err.isAuthFailure) {
        recordFailedAttempt();
      }
      return { ok: false, error: err instanceof Error ? err.message : 'Mật khẩu không đúng!' };
    }
  }

  return {
    getStatus,
    setupVault,
    writeContinuousBackup,
    unlockWithPassword,
    relockVault,
    restoreFromFile,
    setActivePartition,
    getActivePartition,
    isPartitionLocked,
  };
}

module.exports = {
  createBackupVaultManager,
  encodeProtectedBackup,
  decodeProtectedBackup,
  createWrappedKeyBlock,
  hashPassword,
  verifyPassword,
  unlockDirAndFiles,
};
