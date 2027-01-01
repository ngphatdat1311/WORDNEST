'use strict';

const fs = require('node:fs');
const path = require('node:path');

const RUNTIME_DATA_FILE_STEMS = [
  'wordnest-ai-keys.json',
  'wordnest-auth-db.json',
  'wordnest-commercial-db.json',
  'wordnest-telemetry.json',
  'question-reports.jsonl',
  'teacher-portal-db.json',
  'wordnest-chat-db.json',
  'wordnest-transcript-cache.json',
  'telemetry-spool.jsonl',
  'wordnest.env',
];

const FORBIDDEN_RUNTIME_DATA_FILES = new Set(RUNTIME_DATA_FILE_STEMS);
const FORBIDDEN_SERVER_IP_FILES = new Set(['wkg-core.json']);

const FORBIDDEN_STANDALONE_RUNTIME_DIRS = new Set(['data', '.wordnest-data', 'drafts']);

const FREE_SAMPLE_EXPLANATION_FILES = [
  'toeic-ai-450-t1-lc.json',
  'toeic-ai-450-t1-rc.json',
];

const FREE_SAMPLE_EXPLANATION_SET = new Set(FREE_SAMPLE_EXPLANATION_FILES);

const PAID_WORDNEST_EXAM_IDS = [
  'toeic-ai-450-t2-lc',
  'toeic-ai-450-t2-rc',
  'toeic-ai-450-t3-lc',
  'toeic-ai-450-t3-rc',
  'toeic-ai-600-t1-lc',
  'toeic-ai-600-t1-rc',
  'toeic-ai-600-t2-lc',
  'toeic-ai-600-t2-rc',
  'toeic-ai-600-t3-lc',
  'toeic-ai-600-t3-rc',
  'toeic-ai-600-t4-lc',
  'toeic-ai-600-t4-rc',
  'toeic-ai-600-t5-lc',
  'toeic-ai-600-t5-rc',
  'toeic-ai-750-t1-lc',
  'toeic-ai-750-t1-rc',
  'toeic-ai-750-t2-lc',
  'toeic-ai-750-t2-rc',
  'toeic-ai-750-t3-lc',
  'toeic-ai-750-t3-rc',
  'toeic-ai-850-t1-lc',
  'toeic-ai-850-t1-rc',
  'toeic-ai-850-t2-lc',
  'toeic-ai-850-t2-rc',
  'toeic-ai-850-t3-lc',
  'toeic-ai-850-t3-rc',
];

const PAID_WORDNEST_EXAM_ID_SET = new Set(PAID_WORDNEST_EXAM_IDS);
const PAID_MINI_LC_FILE_RE = /^mini-lc-[a-z0-9._-]+\.mp3$/i;

function isPaidExamAssetFileName(relPath, fileName) {
  const lowerRel = String(relPath || '').replace(/\\/g, '/').toLowerCase();
  const lowerName = String(fileName || '').toLowerCase();
  if (PAID_MINI_LC_FILE_RE.test(lowerName)) return true;
  if (lowerRel.includes('/exam-covers/') || lowerRel.startsWith('exam-covers/')) return false;
  const stem = lowerName.replace(/\.(?:tex|mp3|json|jpg|jpeg|png|webp)$/i, '');
  if (PAID_WORDNEST_EXAM_ID_SET.has(stem)) return true;
  const imgStem = stem.replace(/-q\d+$/i, '');
  if (PAID_WORDNEST_EXAM_ID_SET.has(imgStem)) return true;
  return false;
}

/**
 * Removes any paid exam assets from a standalone build directory (`src/server-data/exam-assets`,
 * paid explanation JSONs, and any paid `.tex`/`.mp3`/`.json`/Part 1 `.jpg`/`mini-lc-*.mp3` under `public/`).
 */
function stripPaidAssetsFromStandalone(standaloneDir) {
  const resolved = path.resolve(standaloneDir);
  if (!fs.existsSync(resolved) || path.basename(resolved) !== 'standalone') {
    return { removedPaths: [] };
  }
  const removedPaths = [];
  const paidAssetsDir = path.join(resolved, 'src', 'server-data', 'exam-assets');
  if (fs.existsSync(paidAssetsDir)) {
    fs.rmSync(paidAssetsDir, { recursive: true, force: true });
    removedPaths.push('src/server-data/exam-assets');
  }
  const wkgDir = path.join(resolved, 'src', 'server-data', 'knowledge-graph');
  if (fs.existsSync(wkgDir)) {
    fs.rmSync(wkgDir, { recursive: true, force: true });
    removedPaths.push('src/server-data/knowledge-graph');
  }
  const explDir = path.join(resolved, 'src', 'server-data', 'exam-explanations');
  if (fs.existsSync(explDir)) {
    for (const entry of fs.readdirSync(explDir, { withFileTypes: true })) {
      if (!FREE_SAMPLE_EXPLANATION_SET.has(entry.name)) {
        fs.rmSync(path.join(explDir, entry.name), { recursive: true, force: true });
        removedPaths.push(`src/server-data/exam-explanations/${entry.name}`);
      }
    }
  }
  const pubDir = path.join(resolved, 'public');
  if (fs.existsSync(pubDir)) {
    const walk = (dir, prefix) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          walk(full, rel);
        } else if (isPaidExamAssetFileName(rel, entry.name)) {
          fs.rmSync(full, { force: true });
          removedPaths.push(`public/${rel}`);
        }
      }
    };
    walk(pubDir, '');
  }
  return { removedPaths };
}

const SENSITIVE_ENV_KEYS = [
  'GEMINI_API_KEY',
  'PAYOS_CLIENT_ID',
  'PAYOS_API_KEY',
  'PAYOS_CHECKSUM_KEY',
  'WORDNEST_D1_API_SECRET',
  'WORDNEST_SESSION_SECRET',
  'WORKER_SECRET',
  'GOOGLE_CLIENT_SECRET',
  'RESEND_API_KEY',
  'CLOUDFLARE_API_TOKEN',
  'SENTRY_AUTH_TOKEN',
  'WORDNEST_ADMIN_PASSWORD',
  'FORENSIC_WATERMARK_SECRET',
  'ANALYTICS_SALT_KEY',
];

const PAYOS_SECRET_IDENTIFIERS = [
  'PAYOS_CLIENT_ID',
  'PAYOS_API_KEY',
  'PAYOS_CHECKSUM_KEY',
];

const DATA_MOAT_SECRET_IDENTIFIERS = [
  'FORENSIC_WATERMARK_SECRET',
  'ANALYTICS_SALT_KEY',
];

const BINARY_CANDIDATE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.ico',
  '.icns',
  '.avif',
  '.mp3',
  '.wav',
  '.ogg',
  '.m4a',
  '.mp4',
  '.webm',
  '.ttf',
  '.otf',
  '.woff',
  '.woff2',
  '.eot',
  '.pdf',
  '.zip',
  '.gz',
  '.br',
  '.wasm',
  '.node',
  '.so',
  '.dll',
  '.dylib',
  '.exe',
]);

// Unified minimum secret length across both build-host collector and regex scanner (AUD-LOW-3).
const MIN_SECRET_VALUE_LENGTH = 12;
const MAX_TEXT_SCAN_BYTES = 12 * 1024 * 1024;
const MAX_LIVE_SECRET_SCAN_BYTES = 32 * 1024 * 1024;

// Compiled content patterns — matched values are NEVER logged or included in errors.
const GEMINI_KEY_RE = /\bAIza[0-9A-Za-z_-]{32,45}\b/;
const PRIVATE_KEY_RE = /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/;
const BEARER_LITERAL_RE =
  /(?:Authorization["']?\s*[:=]\s*["']Bearer\s+[A-Za-z0-9._-]{24,}["']|\bBearer\s+wn_sess_[A-Za-z0-9._-]{12,}\b)/;
const SECRET_ASSIGNMENT_RE = new RegExp(
  `(?:^|[\\s,{;"'])(${SENSITIVE_ENV_KEYS.join('|')})["']?\\s*[:=]\\s*["']?([A-Za-z0-9_\\-+/=.]{${MIN_SECRET_VALUE_LENGTH},})["']?`,
  'gm'
);

const ENV_DOT_VARIANT_RE = /^\.env(?:[._-].+)?$/;
const ENV_SUFFIX_VARIANT_RE =
  /\.env(?:\.(?:bak|tmp|old|orig|local|prod|production|dev|development|staging|test|backup|save|swp|lock))?$/;

function isLikelyPlaceholderValue(val) {
  const lower = String(val || '').trim().toLowerCase();
  if (!lower) return true;
  if (
    lower.includes('example') ||
    lower.includes('placeholder') ||
    lower.includes('your_') ||
    lower.includes('changeme') ||
    lower.includes('replace_me') ||
    lower.includes('process.env') ||
    /^[x*._-]+$/.test(lower)
  ) {
    return true;
  }
  return false;
}

/**
 * Matches `.env`, `.env.local`, `.env_local`, `.env-prod`, `.envrc`, `prod.env`, `local.env`,
 * `wordnest.env`, `prod.env.bak`, etc. without false-positiving on code modules like `foo.env.js`.
 */
function isForbiddenEnvFileName(name) {
  const lower = String(name || '').toLowerCase();
  if (!lower) return false;
  if (lower === '.envrc') return true;
  if (ENV_DOT_VARIANT_RE.test(lower)) return true;
  if (ENV_SUFFIX_VARIANT_RE.test(lower)) return true;
  return false;
}

/**
 * Matches exact runtime data filenames AND their backup/temp/lock variants
 * (e.g. `wordnest-auth-db.json.bak`, `wordnest-auth-db.json.tmp`, `wordnest-auth-db.json.lock`, `~`).
 */
function isForbiddenRuntimeDataFileName(name) {
  const lower = String(name || '').toLowerCase();
  if (!lower) return false;
  if (FORBIDDEN_RUNTIME_DATA_FILES.has(lower)) return true;
  for (const stem of RUNTIME_DATA_FILE_STEMS) {
    if (lower.startsWith(`${stem}.`) || lower.startsWith(`${stem}~`)) {
      return true;
    }
  }
  return false;
}

function isBinaryCandidateExtension(relPath) {
  const ext = path.extname(relPath).toLowerCase();
  return BINARY_CANDIDATE_EXTENSIONS.has(ext);
}

function hasExpectedBinaryMagic(ext, buf) {
  if (buf.length < 4) return false;
  switch (ext) {
    case '.png':
      return (
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    case '.jpg':
    case '.jpeg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case '.gif':
      return (
        buf.length >= 6 &&
        (buf.subarray(0, 6).toString('ascii') === 'GIF87a' ||
          buf.subarray(0, 6).toString('ascii') === 'GIF89a')
      );
    case '.webp':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case '.pdf':
      return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
    case '.zip':
      return (
        buf[0] === 0x50 &&
        buf[1] === 0x4b &&
        ((buf[2] === 0x03 && buf[3] === 0x04) || (buf[2] === 0x05 && buf[3] === 0x06))
      );
    case '.gz':
      return buf[0] === 0x1f && buf[1] === 0x8b;
    case '.wasm':
      return buf[0] === 0x00 && buf[1] === 0x61 && buf[2] === 0x73 && buf[3] === 0x6d;
    case '.mp3':
      return (
        buf.subarray(0, 3).toString('ascii') === 'ID3' ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
      );
    default:
      return true;
  }
}

/**
 * AUD-MED-2: Never skip text/regex scanning based on file extension alone.
 * A file with a binary candidate extension is treated as binary ONLY when:
 *  1) its magic bytes match its extension (for known formats like .png, .jpg, .pdf, .zip, .mp3, .wasm), AND
 *  2) its header/sample actually contains binary NUL (0x00) bytes (so UTF-8 text disguised as .png/.pdf/.zip is still scanned!).
 */
function isVerifiedBinaryBuffer(relPath, buf) {
  if (!isBinaryCandidateExtension(relPath)) return false;
  if (!buf || buf.length === 0) return false;
  const ext = path.extname(relPath).toLowerCase();
  if (!hasExpectedBinaryMagic(ext, buf)) return false;
  const sample = buf.subarray(0, Math.min(buf.length, 8192));
  return sample.includes(0x00);
}

function isPathWithinRoot(targetRealPath, rootRealPath) {
  if (targetRealPath === rootRealPath) return true;
  const prefix = rootRealPath.endsWith(path.sep) ? rootRealPath : rootRealPath + path.sep;
  return targetRealPath.startsWith(prefix);
}

function isSafePathSegment(seg) {
  if (!seg || seg === '.' || seg === '..') return false;
  if (seg.includes('/') || seg.includes('\\') || seg.includes('\0')) return false;
  return true;
}

/**
 * Strips `.env*` files, forbidden runtime data directories (`data/`, `.wordnest-data/`, `drafts/`),
 * and any sensitive local runtime files from a `.next/standalone` or `resources/standalone` tree.
 * Never touches repository root directories outside `standaloneDir`.
 */
function stripRuntimeDataFromStandalone(standaloneDir) {
  const resolved = path.resolve(standaloneDir);
  if (!fs.existsSync(resolved)) {
    return { removedPaths: [] };
  }
  const baseName = path.basename(resolved);
  if (baseName !== 'standalone') {
    throw new Error(
      `[packaging-security] Refusing to strip directory whose basename is not "standalone": ${resolved}`
    );
  }

  const removedPaths = [];

  for (const dirName of FORBIDDEN_STANDALONE_RUNTIME_DIRS) {
    const target = path.join(resolved, dirName);
    if (fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true, force: true });
      removedPaths.push(dirName);
    }
  }

  function walkAndStrip(currentDir, relPrefix) {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const full = path.join(currentDir, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      const lowerName = entry.name.toLowerCase();
      if (isForbiddenEnvFileName(lowerName) || isForbiddenRuntimeDataFileName(lowerName)) {
        fs.rmSync(full, { recursive: true, force: true });
        removedPaths.push(rel);
      } else if (entry.isDirectory() && entry.name !== 'node_modules' && entry.name !== '.next') {
        if (FORBIDDEN_STANDALONE_RUNTIME_DIRS.has(lowerName)) {
          fs.rmSync(full, { recursive: true, force: true });
          removedPaths.push(rel);
        } else {
          walkAndStrip(full, rel);
        }
      }
    }
  }

  walkAndStrip(resolved, '');
  return { removedPaths };
}

/**
 * Collects live secret values from the build host environment, local `.env*` files, and
 * `data/wordnest-ai-keys.json` strictly IN MEMORY for leak detection.
 * Values are NEVER returned in reports or printed to logs.
 */
function collectBuildHostSecretValues(projectDir) {
  const found = [];
  const seen = new Set();

  const add = (keyName, rawVal) => {
    const val = String(rawVal || '').trim();
    if (val.length < MIN_SECRET_VALUE_LENGTH || isLikelyPlaceholderValue(val)) return;
    const dedup = `${keyName}\0${val}`;
    if (seen.has(dedup)) return;
    seen.add(dedup);
    found.push({ keyName, valueBuf: Buffer.from(val, 'utf8') });
  };

  for (const key of SENSITIVE_ENV_KEYS) {
    if (process.env[key]) {
      add(`env:${key}`, process.env[key]);
    }
  }

  if (projectDir && fs.existsSync(projectDir)) {
    try {
      for (const entry of fs.readdirSync(projectDir, { withFileTypes: true })) {
        if (!entry.isFile() || !isForbiddenEnvFileName(entry.name)) continue;
        const raw = fs.readFileSync(path.join(projectDir, entry.name), 'utf8');
        for (const line of raw.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) continue;
          const eq = trimmed.indexOf('=');
          if (eq <= 0) continue;
          const key = trimmed.slice(0, eq).trim();
          if (!SENSITIVE_ENV_KEYS.includes(key)) continue;
          let val = trimmed.slice(eq + 1).trim();
          if (
            (val.startsWith('"') && val.endsWith('"')) ||
            (val.startsWith("'") && val.endsWith("'"))
          ) {
            val = val.slice(1, -1);
          }
          add(`${entry.name}:${key}`, val);
        }
      }
    } catch {
      // Build host optional local env files may not exist or be readable in restricted CI containers
    }

    const aiKeysPath = path.join(projectDir, 'data', 'wordnest-ai-keys.json');
    try {
      if (fs.existsSync(aiKeysPath)) {
        const parsed = JSON.parse(fs.readFileSync(aiKeysPath, 'utf8'));
        if (Array.isArray(parsed)) {
          for (const rec of parsed) {
            if (rec && typeof rec.apiKey === 'string') {
              add('data/wordnest-ai-keys.json:apiKey', rec.apiKey);
            }
          }
        }
      }
    } catch {
      // Optional local developer data file
    }
  }

  return found;
}

/**
 * Pure Node.js Chromium ASAR reader (zero external dependencies).
 * Hardened (AUD-HIGH-1 & AUD-LOW-2):
 *  - Verifies exact bytesRead on preamble, header JSON, and entry buffers.
 *  - Validates header bounds, entry offset/size non-negativity, and archive size ceiling.
 *  - Rejects `..` / unsafe path traversal segments in ASAR header tree.
 *  - Preserves ASAR symlink entries (`child.link`) for explicit security validation.
 */
function readAsarEntries(asarPath) {
  const fd = fs.openSync(asarPath, 'r');
  try {
    const stat = fs.fstatSync(fd);
    const archiveSize = stat.size;
    if (archiveSize < 16) {
      throw new Error(`Invalid ASAR archive (truncated preamble, size=${archiveSize}): ${asarPath}`);
    }

    const preamble = Buffer.alloc(16);
    const preambleRead = fs.readSync(fd, preamble, 0, 16, 0);
    if (preambleRead !== 16) {
      throw new Error(`Invalid ASAR archive (short preamble read=${preambleRead}): ${asarPath}`);
    }

    const headerPickleSize = preamble.readUInt32LE(4);
    const jsonByteLength = preamble.readUInt32LE(12);
    const dataBaseOffset = 8 + headerPickleSize;

    if (
      headerPickleSize < 8 ||
      jsonByteLength === 0 ||
      jsonByteLength > 64 * 1024 * 1024 ||
      16 + jsonByteLength > archiveSize ||
      dataBaseOffset > archiveSize
    ) {
      throw new Error(
        `Invalid ASAR header bounds (headerPickleSize=${headerPickleSize}, jsonByteLength=${jsonByteLength}, archiveSize=${archiveSize})`
      );
    }

    const jsonBuf = Buffer.alloc(jsonByteLength);
    const jsonRead = fs.readSync(fd, jsonBuf, 0, jsonByteLength, 16);
    if (jsonRead !== jsonByteLength) {
      throw new Error(`Truncated ASAR header JSON (expected=${jsonByteLength}, read=${jsonRead})`);
    }

    const headerTree = JSON.parse(jsonBuf.toString('utf8'));
    if (!headerTree || typeof headerTree !== 'object' || !headerTree.files) {
      throw new Error(`Malformed ASAR header tree (missing root files object)`);
    }

    const entries = [];
    const headerViolations = [];

    function walkTree(node, prefix) {
      if (!node || typeof node !== 'object' || !node.files || typeof node.files !== 'object') {
        return;
      }
      for (const [name, child] of Object.entries(node.files)) {
        const relPath = prefix ? `${prefix}/${name}` : name;
        if (!isSafePathSegment(name)) {
          headerViolations.push({
            rule: 'ASAR_PATH_TRAVERSAL',
            path: `app.asar/${relPath}`,
            detail: `Unsafe path segment "${name}" detected in app.asar header`,
          });
          continue;
        }
        if (!child || typeof child !== 'object') {
          headerViolations.push({
            rule: 'ASAR_CORRUPT_OR_INVALID',
            path: `app.asar/${relPath}`,
            detail: 'Invalid non-object entry in app.asar header',
          });
          continue;
        }
        if (typeof child.link === 'string') {
          entries.push({
            relPath,
            isSymlink: true,
            linkTarget: child.link,
            size: 0,
            unpacked: false,
            offset: null,
            dataBaseOffset,
            archiveSize,
          });
        } else if (child.files) {
          walkTree(child, relPath);
        } else if (typeof child.size === 'number') {
          const unpacked = Boolean(child.unpacked);
          const rawOffset = child.offset !== undefined ? Number(child.offset) : null;
          if (!Number.isInteger(child.size) || child.size < 0) {
            headerViolations.push({
              rule: 'ASAR_INVALID_ENTRY_BOUNDS',
              path: `app.asar/${relPath}`,
              detail: `Invalid negative or non-integer entry size (${child.size}) in app.asar`,
            });
            continue;
          }
          if (!unpacked && child.size > 0) {
            if (
              rawOffset === null ||
              !Number.isInteger(rawOffset) ||
              rawOffset < 0 ||
              dataBaseOffset + rawOffset + child.size > archiveSize
            ) {
              headerViolations.push({
                rule: 'ASAR_INVALID_ENTRY_BOUNDS',
                path: `app.asar/${relPath}`,
                detail: `ASAR entry offset/size exceeds archive boundary (offset=${rawOffset}, size=${child.size}, archiveSize=${archiveSize})`,
              });
              continue;
            }
          }
          entries.push({
            relPath,
            isSymlink: false,
            linkTarget: null,
            size: child.size,
            unpacked,
            offset: rawOffset,
            dataBaseOffset,
            archiveSize,
          });
        }
      }
    }

    walkTree(headerTree, '');
    return { entries, headerViolations };
  } finally {
    fs.closeSync(fd);
  }
}

function readAsarEntryBuffer(asarPath, entry) {
  if (entry.isSymlink || entry.unpacked || entry.offset === null || entry.size <= 0) return null;
  const start = entry.dataBaseOffset + entry.offset;
  if (
    !Number.isInteger(start) ||
    start < entry.dataBaseOffset ||
    start + entry.size > entry.archiveSize
  ) {
    throw new Error(
      `ASAR entry read out of bounds for ${entry.relPath} (start=${start}, size=${entry.size}, archiveSize=${entry.archiveSize})`
    );
  }
  const fd = fs.openSync(asarPath, 'r');
  try {
    const buf = Buffer.alloc(entry.size);
    const bytesRead = fs.readSync(fd, buf, 0, entry.size, start);
    if (bytesRead !== entry.size) {
      throw new Error(
        `Truncated ASAR entry read for ${entry.relPath} (expected=${entry.size}, read=${bytesRead})`
      );
    }
    return buf;
  } finally {
    fs.closeSync(fd);
  }
}

function scanBufferForSecrets({ relPath, buf, scope, liveSecrets }) {
  const violations = [];
  if (!buf || buf.length === 0) return violations;

  // 1. Exact build-host secret value check ALWAYS runs (even on verified binary files; never logs value)
  for (const secret of liveSecrets) {
    if (buf.includes(secret.valueBuf)) {
      violations.push({
        rule: 'LIVE_SECRET_VALUE_LEAK',
        path: relPath,
        detail: `Detected live secret value matching ${secret.keyName} (value redacted)`,
      });
    }
  }

  // 2. Skip text regexes ONLY for verified binary buffers (magic bytes + NUL check) or oversized buffers
  if (isVerifiedBinaryBuffer(relPath, buf) || buf.length > MAX_TEXT_SCAN_BYTES) {
    return violations;
  }

  const text = buf.toString('utf8');

  // 3. Gemini / Google API key pattern
  if (GEMINI_KEY_RE.test(text)) {
    violations.push({
      rule: 'GEMINI_API_KEY_PATTERN',
      path: relPath,
      detail: 'Detected Google/Gemini API key pattern (value redacted)',
    });
  }

  // 4. Private key PEM material
  if (PRIVATE_KEY_RE.test(text)) {
    violations.push({
      rule: 'PRIVATE_KEY_MATERIAL',
      path: relPath,
      detail: 'Detected PEM private key header (value redacted)',
    });
  }

  // 5. Hardcoded Bearer token literal
  if (BEARER_LITERAL_RE.test(text)) {
    violations.push({
      rule: 'BEARER_TOKEN_LITERAL',
      path: relPath,
      detail: 'Detected hardcoded Bearer token literal (value redacted)',
    });
  }

  // 6. Hardcoded secret literal assignment (GEMINI / PAYOS / D1 / WORKER_SECRET / OAUTH / RESEND / CF / SENTRY)
  SECRET_ASSIGNMENT_RE.lastIndex = 0;
  let match;
  while ((match = SECRET_ASSIGNMENT_RE.exec(text)) !== null) {
    const keyName = match[1];
    const candidateVal = match[2];
    if (!isLikelyPlaceholderValue(candidateVal)) {
      violations.push({
        rule: 'HARDCODED_SECRET_ASSIGNMENT',
        path: relPath,
        detail: `Detected hardcoded literal assignment for ${keyName} (value redacted)`,
      });
      break;
    }
  }

  // 7. PayOS & Data Moat secret env var identifiers must NEVER appear in client bundles, app.asar, or app.asar.unpacked (AUD-LOW-1)
  if (scope === 'client_chunk' || scope === 'app_asar' || scope === 'app_asar_unpacked') {
    for (const ident of PAYOS_SECRET_IDENTIFIERS) {
      if (text.includes(ident)) {
        violations.push({
          rule: 'PAYOS_SECRET_IDENTIFIER_EXPOSURE',
          path: relPath,
          detail: `Forbidden PayOS secret identifier "${ident}" found in ${scope}`,
        });
      }
    }
    for (const ident of DATA_MOAT_SECRET_IDENTIFIERS) {
      if (text.includes(ident)) {
        violations.push({
          rule: 'DATA_MOAT_SECRET_IDENTIFIER_EXPOSURE',
          path: relPath,
          detail: `Forbidden server secret identifier "${ident}" found in ${scope}`,
        });
      }
    }
  }

  return violations;
}

/**
 * Audits packaged Electron resources (or a standalone output directory) with FAIL-CLOSED guarantees:
 * - Forbidden runtime data directories (`data/`, `.wordnest-data/`, `drafts/`) at top-level or nested under standalone
 * - Forbidden sensitive runtime files & backup/temp/lock variants (`wordnest-auth-db.json.bak`, etc.)
 * - Forbidden `.env` files & variants (`.env_local`, `prod.env`, `.envrc`, etc.)
 * - Symlink escape / dangling symlink / symlink loop / internal symlink target scanning
 * - Fail-closed on unreadable files/dirs (`EACCES`, `EIO`, etc.)
 * - Content-verified binary detection (disguised `.png`/`.pdf`/`.zip` containing UTF-8 secrets are scanned)
 * - Hardened `app.asar` & `app.asar.unpacked` scanning (bounds, truncation, path traversal, symlinks, PayOS identifiers)
 */
function auditPackagedResources({
  resourcesDir,
  standaloneDir,
  projectDir,
  extraLiveSecrets = [],
  requireFreeSampleExplanations = false,
}) {
  const violations = [];
  let scannedFiles = 0;
  let scannedAsarEntries = 0;

  const liveSecrets = [
    ...collectBuildHostSecretValues(projectDir),
    ...extraLiveSecrets
      .filter((s) => s && typeof s.value === 'string' && s.value.length >= MIN_SECRET_VALUE_LENGTH)
      .map((s) => ({
        keyName: s.keyName || 'test-secret',
        valueBuf: Buffer.from(s.value, 'utf8'),
      })),
  ];

  const resolvedResources = resourcesDir ? path.resolve(resourcesDir) : null;
  const resolvedStandalone = standaloneDir
    ? path.resolve(standaloneDir)
    : resolvedResources
      ? path.join(resolvedResources, 'standalone')
      : null;

  if (resolvedResources && !fs.existsSync(resolvedResources)) {
    violations.push({
      rule: 'MISSING_AUDIT_TARGET',
      path: resolvedResources,
      detail: 'Packaged resources directory does not exist',
    });
    return { ok: false, scannedFiles, scannedAsarEntries, violations };
  }
  if (!resolvedResources && (!resolvedStandalone || !fs.existsSync(resolvedStandalone))) {
    violations.push({
      rule: 'MISSING_AUDIT_TARGET',
      path: resolvedStandalone || '(none)',
      detail: 'Standalone directory does not exist',
    });
    return { ok: false, scannedFiles, scannedAsarEntries, violations };
  }

  // Check forbidden top-level directories under standalone
  if (resolvedStandalone && fs.existsSync(resolvedStandalone)) {
    for (const dirName of FORBIDDEN_STANDALONE_RUNTIME_DIRS) {
      const candidate = path.join(resolvedStandalone, dirName);
      if (fs.existsSync(candidate)) {
        violations.push({
          rule: 'FORBIDDEN_STANDALONE_RUNTIME_DIR',
          path: `standalone/${dirName}`,
          detail: `Forbidden local runtime directory "standalone/${dirName}" must not be packaged`,
        });
      }
    }
  }

  function classifyScope(relFromRoot) {
    if (relFromRoot.startsWith('standalone/.next/static/')) return 'client_chunk';
    if (relFromRoot.startsWith('app.asar/')) return 'app_asar';
    if (relFromRoot.startsWith('app.asar.unpacked/')) return 'app_asar_unpacked';
    return 'standalone_or_resource';
  }

  function checkFileNameViolations(name, displayRel) {
    const lowerName = String(name || '').toLowerCase();
    if (isForbiddenEnvFileName(lowerName)) {
      violations.push({
        rule: 'FORBIDDEN_ENV_FILE',
        path: displayRel,
        detail: `Forbidden environment file "${name}" packaged in output`,
      });
    }
    if (isForbiddenRuntimeDataFileName(lowerName)) {
      violations.push({
        rule: 'FORBIDDEN_RUNTIME_DATA_FILE',
        path: displayRel,
        detail: `Forbidden runtime data file "${name}" packaged in output`,
      });
    }
    if (FORBIDDEN_SERVER_IP_FILES.has(lowerName) || lowerName.startsWith('wkg-core.json.')) {
      violations.push({
        rule: 'FORBIDDEN_WKG_IP_FILE',
        path: displayRel,
        detail: `Forbidden server-only knowledge graph file "${name}" must not be packaged`,
      });
    }
  }

  // AUD-V3-MED-1: Strictly anchored legitimate dependency roots only.
  // Arbitrary nested `node_modules` inside `standalone/public/`, `.next/static/`, `standalone/src/`,
  // or `app.asar.unpacked/` MUST remain in `full` scan mode.
  function isInsideNodeModules(displayRel) {
    return (
      displayRel.startsWith('standalone/node_modules/') ||
      displayRel.startsWith('standalone/.next/node_modules/')
    );
  }

  function getDirScanMode(displayRel) {
    if (
      displayRel === 'standalone/node_modules' ||
      displayRel === 'standalone/.next/node_modules' ||
      isInsideNodeModules(displayRel)
    ) {
      return 'dep';
    }
    return 'full';
  }

  // AUD-V3-LOW-1: Strictly anchored to standalone Next.js build output (`standalone/.next/...`).
  // Arbitrary `.next` directories inside `standalone/public/.next/...` receive NO exemptions.
  function isInsideNextBuildDir(displayRel) {
    return displayRel === 'standalone/.next' || displayRel.startsWith('standalone/.next/');
  }

  function scanSingleFile(filePath, displayRel) {
    scannedFiles += 1;
    let stat;
    try {
      stat = fs.statSync(filePath);
    } catch (err) {
      violations.push({
        rule: 'UNREADABLE_PACKAGED_ARTIFACT',
        path: displayRel,
        detail: `Unable to stat packaged file (${err && err.code ? err.code : 'ERR'})`,
      });
      return;
    }

    if (stat.size === 0) return;

    if (isInsideNodeModules(displayRel)) {
      if (liveSecrets.length > 0 && stat.size <= MAX_LIVE_SECRET_SCAN_BYTES) {
        try {
          const buf = fs.readFileSync(filePath);
          for (const secret of liveSecrets) {
            if (buf.includes(secret.valueBuf)) {
              violations.push({
                rule: 'LIVE_SECRET_VALUE_LEAK',
                path: displayRel,
                detail: `Detected live secret value matching ${secret.keyName} (value redacted)`,
              });
            }
          }
        } catch (err) {
          violations.push({
            rule: 'UNREADABLE_PACKAGED_ARTIFACT',
            path: displayRel,
            detail: `Unable to read packaged dependency file (${err && err.code ? err.code : 'ERR'})`,
          });
        }
      }
      return;
    }

    if (stat.size > MAX_LIVE_SECRET_SCAN_BYTES) {
      return;
    }

    let buf;
    try {
      buf = fs.readFileSync(filePath);
    } catch (err) {
      violations.push({
        rule: 'UNREADABLE_PACKAGED_ARTIFACT',
        path: displayRel,
        detail: `Unable to read packaged file (${err && err.code ? err.code : 'ERR'})`,
      });
      return;
    }

    violations.push(
      ...scanBufferForSecrets({
        relPath: displayRel,
        buf,
        scope: classifyScope(displayRel),
        liveSecrets,
      })
    );
  }

  function scanFilesystemDir(rootDir, displayPrefix) {
    let boundaryRealPath;
    try {
      boundaryRealPath = fs.realpathSync(rootDir);
    } catch (err) {
      violations.push({
        rule: 'UNREADABLE_PACKAGED_ARTIFACT',
        path: displayPrefix || rootDir,
        detail: `Unable to resolve realpath of audit root (${err && err.code ? err.code : 'ERR'})`,
      });
      return;
    }

    // AUD-V2-MED-1: Track visited directories per scan mode ('dep' vs 'full').
    // A directory previously visited only in reduced 'dep' mode MUST still be scanned
    // in 'full' mode if later reached via a symlink from a full-scan path (e.g. public/).
    // A 'full' scan subsumes 'dep', avoiding unnecessary duplicate scans within or below the same mode.
    const visitedRealDirs = new Set([`full:${boundaryRealPath}`, `dep:${boundaryRealPath}`]);
    const activeDirStack = new Set([boundaryRealPath]);

    function walk(dir, relPrefix) {
      let entries;
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch (err) {
        violations.push({
          rule: 'UNREADABLE_PACKAGED_ARTIFACT',
          path: displayPrefix ? `${displayPrefix}/${relPrefix}` : relPrefix || '.',
          detail: `Unable to read packaged directory (${err && err.code ? err.code : 'ERR'})`,
        });
        return;
      }

      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        const displayRel = displayPrefix ? `${displayPrefix}/${rel}` : rel;
        const lowerName = entry.name.toLowerCase();

        // Skip app.asar archive file here when walking resourcesDir; it is parsed explicitly below
        if (resolvedResources && full === path.join(resolvedResources, 'app.asar')) {
          continue;
        }

        checkFileNameViolations(entry.name, displayRel);

        if (entry.isSymbolicLink()) {
          // AUD-HIGH-1: Resolve & validate every symlink strictly (fail on broken/loop/escape; scan safe internal targets)
          let targetReal;
          try {
            targetReal = fs.realpathSync(full);
          } catch (err) {
            violations.push({
              rule: 'SYMLINK_BROKEN_OR_LOOP',
              path: displayRel,
              detail: `Broken or cyclic symlink detected in packaged output (${err && err.code ? err.code : 'ERR'})`,
            });
            continue;
          }

          if (!isPathWithinRoot(targetReal, boundaryRealPath)) {
            violations.push({
              rule: 'SYMLINK_ESCAPES_PACKAGE_ROOT',
              path: displayRel,
              detail: 'Symlink resolves outside packaged resources root',
            });
            continue;
          }

          // Check resolved target basename against forbidden names as well
          checkFileNameViolations(path.basename(targetReal), displayRel);

          let targetStat;
          try {
            targetStat = fs.statSync(targetReal);
          } catch (err) {
            violations.push({
              rule: 'UNREADABLE_PACKAGED_ARTIFACT',
              path: displayRel,
              detail: `Unable to stat symlink target (${err && err.code ? err.code : 'ERR'})`,
            });
            continue;
          }

          if (targetStat.isDirectory()) {
            if (activeDirStack.has(targetReal)) {
              violations.push({
                rule: 'SYMLINK_CYCLE_DETECTED',
                path: displayRel,
                detail: 'Cyclic directory symlink detected inside packaged resources',
              });
              continue;
            }
            const targetBaseLower = path.basename(targetReal).toLowerCase();
            if (
              FORBIDDEN_STANDALONE_RUNTIME_DIRS.has(targetBaseLower) &&
              !isInsideNodeModules(displayRel) &&
              !isInsideNextBuildDir(displayRel)
            ) {
              violations.push({
                rule: 'FORBIDDEN_STANDALONE_RUNTIME_DIR',
                path: displayRel,
                detail: `Symlink points to forbidden runtime directory "${path.basename(targetReal)}"`,
              });
            }
            const scanMode = getDirScanMode(displayRel);
            const visitKey = `${scanMode}:${targetReal}`;
            if (!visitedRealDirs.has(visitKey)) {
              visitedRealDirs.add(visitKey);
              if (scanMode === 'full') {
                visitedRealDirs.add(`dep:${targetReal}`);
              }
              activeDirStack.add(targetReal);
              try {
                walk(targetReal, rel);
              } finally {
                activeDirStack.delete(targetReal);
              }
            }
          } else if (targetStat.isFile()) {
            scanSingleFile(targetReal, displayRel);
          }
          continue;
        }

        if (entry.isDirectory()) {
          // AUD-MED-3: Detect nested forbidden `data/`, `.wordnest-data/`, `drafts/` dirs outside .next & node_modules
          if (
            FORBIDDEN_STANDALONE_RUNTIME_DIRS.has(lowerName) &&
            !isInsideNodeModules(displayRel) &&
            !isInsideNextBuildDir(displayRel)
          ) {
            const isTopStandalone =
              displayRel === `standalone/${entry.name}` || displayRel === entry.name;
            if (!isTopStandalone) {
              violations.push({
                rule: 'FORBIDDEN_STANDALONE_RUNTIME_DIR',
                path: displayRel,
                detail: `Forbidden nested runtime directory "${displayRel}" must not be packaged`,
              });
            }
          }
          let dirReal;
          try {
            dirReal = fs.realpathSync(full);
          } catch (err) {
            violations.push({
              rule: 'UNREADABLE_PACKAGED_ARTIFACT',
              path: displayRel,
              detail: `Unable to resolve directory realpath (${err && err.code ? err.code : 'ERR'})`,
            });
            continue;
          }
          const scanMode = getDirScanMode(displayRel);
          visitedRealDirs.add(`${scanMode}:${dirReal}`);
          if (scanMode === 'full') {
            visitedRealDirs.add(`dep:${dirReal}`);
          }
          activeDirStack.add(dirReal);
          try {
            walk(full, rel);
          } finally {
            activeDirStack.delete(dirReal);
          }
        } else if (entry.isFile()) {
          scanSingleFile(full, displayRel);
        }
      }
    }

    walk(rootDir, '');
  }

  if (resolvedResources && fs.existsSync(resolvedResources)) {
    scanFilesystemDir(resolvedResources, '');

    // Explicitly inspect app.asar archive contents
    const asarPath = path.join(resolvedResources, 'app.asar');
    if (fs.existsSync(asarPath)) {
      let asarParsed;
      try {
        asarParsed = readAsarEntries(asarPath);
      } catch (err) {
        violations.push({
          rule: 'ASAR_CORRUPT_OR_INVALID',
          path: 'app.asar',
          detail: err instanceof Error ? err.message : 'Unable to parse app.asar archive',
        });
        asarParsed = null;
      }

      if (asarParsed) {
        violations.push(...asarParsed.headerViolations);
        const asarEntryPaths = new Set(asarParsed.entries.map((e) => e.relPath));

        for (const entry of asarParsed.entries) {
          scannedAsarEntries += 1;
          const displayRel = `app.asar/${entry.relPath}`;
          const baseName = path.basename(entry.relPath);

          checkFileNameViolations(baseName, displayRel);

          if (entry.isSymlink) {
            const rawTarget = String(entry.linkTarget || '');
            const parentDir = path.posix.dirname(entry.relPath);
            const normalizedTarget = path.posix.normalize(
              parentDir === '.' ? rawTarget : path.posix.join(parentDir, rawTarget)
            );
            const escapesRoot =
              !rawTarget ||
              path.posix.isAbsolute(rawTarget) ||
              rawTarget.includes('\\') ||
              normalizedTarget === '..' ||
              normalizedTarget.startsWith('../');

            if (escapesRoot) {
              violations.push({
                rule: 'ASAR_UNSAFE_SYMLINK',
                path: displayRel,
                detail: 'ASAR symlink escapes archive root or uses absolute target',
              });
            } else {
              checkFileNameViolations(path.posix.basename(normalizedTarget), displayRel);
              if (!asarEntryPaths.has(normalizedTarget)) {
                violations.push({
                  rule: 'ASAR_BROKEN_SYMLINK',
                  path: displayRel,
                  detail: 'ASAR symlink target does not exist inside archive',
                });
              }
            }
            continue;
          }

          if (!entry.unpacked && entry.size > 0 && entry.size <= MAX_LIVE_SECRET_SCAN_BYTES) {
            // AUD-V3-MED-1: Only top-level ASAR `node_modules/` is treated as dependency scope;
            // nested paths like `electron/node_modules/` MUST remain in full scan mode.
            const isAsarNodeModules = entry.relPath.startsWith('node_modules/');
            if (isAsarNodeModules && liveSecrets.length === 0) continue;

            let buf;
            try {
              buf = readAsarEntryBuffer(asarPath, entry);
            } catch (err) {
              violations.push({
                rule: 'ASAR_TRUNCATED_OR_INVALID_ENTRY',
                path: displayRel,
                detail: err instanceof Error ? err.message : 'Failed reading app.asar entry',
              });
              continue;
            }

            if (buf) {
              if (isAsarNodeModules) {
                for (const secret of liveSecrets) {
                  if (buf.includes(secret.valueBuf)) {
                    violations.push({
                      rule: 'LIVE_SECRET_VALUE_LEAK',
                      path: displayRel,
                      detail: `Detected live secret value matching ${secret.keyName} (value redacted)`,
                    });
                  }
                }
              } else {
                violations.push(
                  ...scanBufferForSecrets({
                    relPath: displayRel,
                    buf,
                    scope: 'app_asar',
                    liveSecrets,
                  })
                );
              }
            }
          }
        }
      }
    }
  } else if (resolvedStandalone && fs.existsSync(resolvedStandalone)) {
    scanFilesystemDir(resolvedStandalone, 'standalone');
  }

  // Owner Ruling C-3: Paid exam assets, paid explanations & NFT tracing verification
  const auditPaidContentInTree = (treeRoot, displayPrefix) => {
    if (!treeRoot || !fs.existsSync(treeRoot)) return;

    const paidAssetsDir = path.join(treeRoot, 'src', 'server-data', 'exam-assets');
    if (fs.existsSync(paidAssetsDir)) {
      violations.push({
        rule: 'FORBIDDEN_PAID_EXAM_ASSETS_DIR',
        path: `${displayPrefix}/src/server-data/exam-assets`,
        detail: 'Paid exam-assets directory must not exist in free Desktop standalone output',
      });
    }

    const wkgIpDir = path.join(treeRoot, 'src', 'server-data', 'knowledge-graph');
    if (fs.existsSync(wkgIpDir)) {
      violations.push({
        rule: 'FORBIDDEN_WKG_IP_DIR',
        path: `${displayPrefix}/src/server-data/knowledge-graph`,
        detail: 'Server-only WKG knowledge-graph directory must not ship in Desktop standalone output',
      });
    }

    const explDir = path.join(treeRoot, 'src', 'server-data', 'exam-explanations');
    const explDirExists = fs.existsSync(explDir);
    if (explDirExists || requireFreeSampleExplanations) {
      if (!explDirExists) {
        violations.push({
          rule: 'MISSING_FREE_SAMPLE_EXPLANATION',
          path: `${displayPrefix}/src/server-data/exam-explanations`,
          detail: 'Required free sample explanations directory is missing',
        });
      } else {
        const present = new Set(fs.readdirSync(explDir));
        for (const reqFree of FREE_SAMPLE_EXPLANATION_FILES) {
          if (!present.has(reqFree)) {
            violations.push({
              rule: 'MISSING_FREE_SAMPLE_EXPLANATION',
              path: `${displayPrefix}/src/server-data/exam-explanations/${reqFree}`,
              detail: `Required free sample explanation JSON "${reqFree}" is missing`,
            });
          }
        }
        for (const name of present) {
          if (!FREE_SAMPLE_EXPLANATION_SET.has(name)) {
            violations.push({
              rule: 'FORBIDDEN_PAID_EXPLANATION_JSON',
              path: `${displayPrefix}/src/server-data/exam-explanations/${name}`,
              detail: 'Paid or non-allowlisted explanation JSON must not ship in free Desktop installer',
            });
          }
        }
      }
    }

    // Walk tree for any stray paid exam asset files or `.nft.json` paid asset references
    const walkPaid = (dir, relPrefix) => {
      let entries;
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (entry.name === 'node_modules') continue;
        const full = path.join(dir, entry.name);
        const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          walkPaid(full, rel);
          continue;
        }
        if (isPaidExamAssetFileName(rel, entry.name)) {
          violations.push({
            rule: 'FORBIDDEN_PAID_EXAM_ASSET',
            path: `${displayPrefix}/${rel}`,
            detail: 'Paid exam asset or mini-lc clip must not be present in free Desktop package',
          });
        }
        if (entry.name.endsWith('.nft.json')) {
          try {
            const nft = JSON.parse(fs.readFileSync(full, 'utf8'));
            const files = Array.isArray(nft?.files) ? nft.files : [];
            for (const f of files) {
              const s = String(f || '').replace(/\\/g, '/');
              if (
                s.includes('src/server-data/exam-assets/') ||
                (s.includes('src/server-data/exam-explanations/') &&
                  !FREE_SAMPLE_EXPLANATION_FILES.some((freeName) => s.endsWith(`/${freeName}`)))
              ) {
                violations.push({
                  rule: 'FORBIDDEN_NFT_PAID_ASSET_REFERENCE',
                  path: `${displayPrefix}/${rel}`,
                  detail: `NFT manifest traces paid asset: ${s}`,
                });
                break;
              }
              if (s.includes('src/server-data/knowledge-graph/') || s.endsWith('/wkg-core.json')) {
                violations.push({
                  rule: 'FORBIDDEN_NFT_WKG_IP_REFERENCE',
                  path: `${displayPrefix}/${rel}`,
                  detail: `NFT manifest traces server-only WKG IP asset: ${s}`,
                });
                break;
              }
            }
          } catch {
            // ignore unreadable nft json
          }
        }
      }
    };
    walkPaid(treeRoot, '');
  };

  if (resolvedStandalone && fs.existsSync(resolvedStandalone)) {
    auditPaidContentInTree(resolvedStandalone, 'standalone');
  }

  return {
    ok: violations.length === 0,
    scannedFiles,
    scannedAsarEntries,
    violations,
  };
}

function assertPackagedResourcesClean(opts) {
  const result = auditPackagedResources(opts);
  if (!result.ok) {
    const summaryLines = result.violations
      .slice(0, 25)
      .map((v) => ` - [${v.rule}] ${v.path}: ${v.detail}`);
    const extra =
      result.violations.length > 25
        ? `\n ... and ${result.violations.length - 25} more violations`
        : '';
    throw new Error(
      `[packaging-security] HARD GATE FAILED: Found ${result.violations.length} security violation(s) in packaged output:\n${summaryLines.join('\n')}${extra}`
    );
  }
  return result;
}

module.exports = {
  FORBIDDEN_RUNTIME_DATA_FILES,
  FORBIDDEN_STANDALONE_RUNTIME_DIRS,
  FORBIDDEN_STANDALONE_TOP_DIRS: FORBIDDEN_STANDALONE_RUNTIME_DIRS,
  FREE_SAMPLE_EXPLANATION_FILES,
  PAID_WORDNEST_EXAM_IDS,
  SENSITIVE_ENV_KEYS,
  PAYOS_SECRET_IDENTIFIERS,
  DATA_MOAT_SECRET_IDENTIFIERS,
  FORBIDDEN_SERVER_IP_FILES,
  MIN_SECRET_VALUE_LENGTH,
  isForbiddenEnvFileName,
  isForbiddenRuntimeDataFileName,
  isPaidExamAssetFileName,
  isVerifiedBinaryBuffer,
  stripPaidAssetsFromStandalone,
  stripRuntimeDataFromStandalone,
  collectBuildHostSecretValues,
  readAsarEntries,
  auditPackagedResources,
  assertPackagedResourcesClean,
};
