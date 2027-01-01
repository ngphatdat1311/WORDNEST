#!/usr/bin/env node
/**
 * WordNest Precision 4-Layer Client Bundle Cleanliness Scanner (MR-02 / F5 / F10 / F11 / W2A-S3)
 *
 * Layer 1 (F10): Exact Client-Root Static Import Graph (`'use client'` roots + `public/sw.js` ONLY;
 *   explicitly excludes Server Components, `src/app/api/**`, `src/proxy.ts`, and `import type`).
 * Layer 2 (F11): Full `1–200` + Minified/Transformed Emitted Client Chunk Inspection:
 *   1) Numeric answer-map detector (LC 1–100 & RC 101–200, quoted & unquoted minified)
 *   2) Compact, reversed, concatenated (`"A"+"B"`) & joined-array (`["A","B",...].join("")`) key detector
 *   3) Base64 (`atob(...)` / literal) & `String.fromCharCode(65..68)` heuristics
 *   4) Forbidden symbols, Custom Bank IDs (`bank-food-`, etc.) & non-empty `correctAnswer:"A".."D"`
 *
 * Usage:
 *   node --experimental-strip-types scripts/verify-client-bundle-clean.mjs [--root <dir>] [--chunks-dir <dir>] [--skip-chunks]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AI_EXAM_ANSWER_KEYS } from '../src/lib/ai-exam-answer-keys.ts';
import { FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS } from '../src/lib/ai-generated-exams-meta.ts';
import { PLACEMENT_TEST_QUESTIONS } from '../src/lib/placement-test.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '..');

export const FORBIDDEN_CLIENT_TARGET_PATTERNS = [
  /^src\/lib\/ai-exam-answer-keys(?:\.server)?\.ts$/,
  /^src\/lib\/generated-exams-registry(?:\.server)?\.ts$/,
  /^src\/lib\/exam-answer-keys\.ts$/,
  /^src\/lib\/custom-question-bank(?:\.server)?\.ts$/,
  /^src\/lib\/bank-expansion\//,
  /^src\/server-data\//,
];

const FORBIDDEN_SYMBOLS = [
  'AI_EXAM_ANSWER_KEYS',
  'OFFICIAL_EXAM_ANSWER_KEYS',
  'GENERATED_EXAM_REGISTRY',
  'expandAnswerKeyString',
];

const CUSTOM_BANK_ID_RE =
  /["'](?:bank-(?:food|fin|tech|office|travel|health)-|mini-lc-bank-)[a-z0-9-]+["']/i;

const NON_EMPTY_CORRECT_ANSWER_RE = /\bcorrectAnswer["']?\s*:\s*["']([A-D])["']/g;

const PUBLIC_PLACEMENT_ANSWER_BY_ID = new Map(
  PLACEMENT_TEST_QUESTIONS.filter((q) => typeof q.id === 'string' && q.id.startsWith('pt-')).map(
    (q) => [q.id, String(q.correctAnswer).trim().toUpperCase()]
  )
);

const PAID_OR_BANK_ID_IN_OBJECT_RE = /\b(?:toeic-ai-|bank-|mini-lc-bank-)/i;

/**
 * Finds the innermost JS object literal `{ ... }` enclosing `targetIndex` and returns
 * its raw text plus its top-level text (nested `{...}` and `[...]` bodies omitted).
 * Returns null if no clean enclosing object literal is found within a bounded window.
 */
function extractEnclosingObjectTopLevel(content, targetIndex) {
  const windowStart = Math.max(0, targetIndex - 2000);
  const windowEnd = Math.min(content.length, targetIndex + 2000);

  const openBraceCandidates = [];
  for (let i = targetIndex - 1; i >= windowStart; i--) {
    if (content[i] === '{') openBraceCandidates.push(i);
  }

  for (const openIdx of openBraceCandidates) {
    let quote = null;
    let braceDepth = 0;
    let bracketDepth = 0;
    let reachedTargetAtTopLevel = false;
    const topLevelChars = [];

    for (let i = openIdx; i < windowEnd; i++) {
      const ch = content[i];

      if (i === targetIndex) {
        if (quote === null && braceDepth === 1 && bracketDepth === 0) {
          reachedTargetAtTopLevel = true;
        } else {
          break;
        }
      }

      if (quote !== null) {
        if (ch === '\\') {
          if (braceDepth === 1 && bracketDepth === 0) {
            topLevelChars.push(ch);
            if (i + 1 < windowEnd) topLevelChars.push(content[i + 1]);
          }
          i++;
          continue;
        }
        if (ch === quote) quote = null;
        if (braceDepth === 1 && bracketDepth === 0) topLevelChars.push(ch);
        continue;
      }

      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch;
        if (braceDepth === 1 && bracketDepth === 0) topLevelChars.push(ch);
        continue;
      }

      if (ch === '{') {
        braceDepth++;
        if (braceDepth === 1 && bracketDepth === 0) topLevelChars.push(ch);
        continue;
      }

      if (ch === '}') {
        if (braceDepth === 1 && bracketDepth === 0) {
          topLevelChars.push(ch);
          if (reachedTargetAtTopLevel) {
            return {
              raw: content.slice(openIdx, i + 1),
              topLevel: topLevelChars.join(''),
            };
          }
          break;
        }
        braceDepth--;
        if (braceDepth < 0) break;
        continue;
      }

      if (ch === '[') {
        bracketDepth++;
        continue;
      }

      if (ch === ']') {
        if (bracketDepth > 0) bracketDepth--;
        continue;
      }

      if (braceDepth === 1 && bracketDepth === 0) {
        topLevelChars.push(ch);
      }
    }
  }

  return null;
}

function isKnownPublicPlacementAnswerMatch(content, matchIndex, answerLetter) {
  const enclosing = extractEnclosingObjectTopLevel(content, matchIndex);
  if (!enclosing) return false;
  if (PAID_OR_BANK_ID_IN_OBJECT_RE.test(enclosing.raw)) return false;

  const idMatches = [
    ...enclosing.topLevel.matchAll(/(?:^|[{,])\s*["']?id["']?\s*:\s*["']([^"']+)["']/g),
  ];
  if (idMatches.length !== 1) return false;

  const id = idMatches[0][1];
  const expectedAnswer = PUBLIC_PLACEMENT_ANSWER_BY_ID.get(id);
  if (!expectedAnswer || expectedAnswer !== answerLetter) return false;

  const answerMatches = [
    ...enclosing.topLevel.matchAll(/\bcorrectAnswer["']?\s*:\s*["'][A-D]["']/g),
  ];
  if (answerMatches.length !== 1) return false;

  return true;
}

const NUMERIC_ANSWER_ENTRY_RE = /\b(?:[1-9]|[1-9]\d|1\d\d|200)["']?\s*:\s*["'][A-D]["']/g;

const LETTER_ARRAY_JOIN_RE =
  /\[\s*(?:["'][A-D]["']\s*,\s*){7,}["'][A-D]["']\s*,?\s*\]\s*\.join\s*\(/;

const FROM_CHAR_CODE_RE =
  /String\.fromCharCode\s*\(\s*(?:6[5-8]\s*,\s*){7,}6[5-8]\s*\)/;

const ATOB_LITERAL_RE = /\batob\s*\(\s*["']([A-Za-z0-9+/=]{12,})["']\s*\)/g;
const BASE64_CANDIDATE_RE = /["']([A-Za-z0-9+/]{16,}={0,2})["']/g;

function buildPaidKeyWindows() {
  const windows = new Set();
  for (const [examId, keyMap] of Object.entries(AI_EXAM_ANSWER_KEYS)) {
    if (FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(examId)) continue;
    const nums = Object.keys(keyMap)
      .map(Number)
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => a - b);
    const compact = nums.map((n) => String(keyMap[n] || '').trim().toUpperCase()).join('');
    if (compact.length < 12) continue;
    const reversed = compact.split('').reverse().join('');
    // Sample sliding 12-char windows across start, middle, and end (1–200)
    for (const seq of [compact, reversed]) {
      for (let i = 0; i <= seq.length - 12; i += 6) {
        windows.add(seq.slice(i, i + 12));
      }
      windows.add(seq.slice(0, 12));
      windows.add(seq.slice(-12));
    }
  }
  return Array.from(windows);
}

const PAID_KEY_WINDOWS = buildPaidKeyWindows();

/**
 * Strips leading whitespace and JS/TS comments to check whether the first
 * statement in a source file is the `'use client'` or `"use client"` directive (`F10`).
 */
export function isUseClientModule(source) {
  let i = 0;
  const len = source.length;
  while (i < len) {
    // Skip whitespace & BOM
    while (i < len && (source[i] === '\uFEFF' || /\s/.test(source[i]))) i++;
    if (source.startsWith('//', i)) {
      const nl = source.indexOf('\n', i);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (source.startsWith('/*', i)) {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }
    break;
  }
  const rest = source.slice(i);
  return /^['"]use client['"]\s*;?/.test(rest);
}

/**
 * Extracts runtime import/export/require/dynamic-import module specifiers from TS/JS source,
 * explicitly ignoring erased `import type` and `export type` statements (`F10`).
 */
export function extractRuntimeImportSpecifiers(source) {
  // Strip block and line comments without breaking string literals roughly
  const cleaned = source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');

  const specs = new Set();

  // 1. Static import / export ... from '...'
  const importExportRe =
    /(?:^|[;\n])\s*(import|export)\s+(?!type\b)([\s\S]*?)\s+from\s*['"]([^'"]+)['"]/gm;
  let m;
  while ((m = importExportRe.exec(cleaned)) !== null) {
    const clause = m[2].trim();
    const spec = m[3].trim();
    // Skip `import { type Foo, type Bar } from '...'` where every specifier is type-only
    if (clause.startsWith('{') && clause.endsWith('}')) {
      const inner = clause.slice(1, -1).trim();
      const parts = inner
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length > 0 && parts.every((p) => p.startsWith('type '))) {
        continue;
      }
    }
    specs.add(spec);
  }

  // 2. Side-effect import `'...'`
  const sideEffectRe = /(?:^|[;\n])\s*import\s+['"]([^'"]+)['"]/gm;
  while ((m = sideEffectRe.exec(cleaned)) !== null) {
    specs.add(m[1].trim());
  }

  // 3. Dynamic `import('...')`
  const dynamicImportRe = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((m = dynamicImportRe.exec(cleaned)) !== null) {
    specs.add(m[1].trim());
  }

  // 4. CommonJS `require('...')`
  const requireRe = /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((m = requireRe.exec(cleaned)) !== null) {
    specs.add(m[1].trim());
  }

  return Array.from(specs);
}

function resolveModulePath(fromFile, specifier, rootDir) {
  let baseCandidate = null;
  if (specifier.startsWith('@/')) {
    baseCandidate = path.join(rootDir, 'src', specifier.slice(2));
  } else if (specifier.startsWith('./') || specifier.startsWith('../')) {
    baseCandidate = path.resolve(path.dirname(fromFile), specifier);
  } else {
    return null;
  }

  const candidates = [
    baseCandidate,
    `${baseCandidate}.ts`,
    `${baseCandidate}.tsx`,
    `${baseCandidate}.js`,
    `${baseCandidate}.jsx`,
    `${baseCandidate}.mjs`,
    `${baseCandidate}.cjs`,
    path.join(baseCandidate, 'index.ts'),
    path.join(baseCandidate, 'index.tsx'),
    path.join(baseCandidate, 'index.js'),
  ];

  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) {
      return c;
    }
  }
  return null;
}

function isForbiddenTargetRel(relPosix) {
  return FORBIDDEN_CLIENT_TARGET_PATTERNS.some((re) => re.test(relPosix));
}

function collectSourceFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(full, out);
    } else if (/\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Layer 1 (`F10`): Scans all `'use client'` modules under `src/` + `public/sw.js`
 * and verifies ZERO transitive runtime edges reach forbidden server-only key/bank modules.
 */
export function scanClientImportGraph(rootDir = REPO_ROOT) {
  const srcDir = path.join(rootDir, 'src');
  const allSrcFiles = collectSourceFiles(srcDir);
  const clientRoots = [];

  for (const file of allSrcFiles) {
    const rel = path.relative(rootDir, file).replace(/\\/g, '/');
    // Explicitly exclude API routes and proxy.ts (F10)
    if (rel.startsWith('src/app/api/') || rel === 'src/proxy.ts') continue;
    const content = fs.readFileSync(file, 'utf8');
    if (isUseClientModule(content)) {
      clientRoots.push(file);
    }
  }

  const swFile = path.join(rootDir, 'public', 'sw.js');
  if (fs.existsSync(swFile)) {
    clientRoots.push(swFile);
  }

  const violations = [];
  const fileSpecsCache = new Map();

  const getSpecs = (filePath) => {
    if (!fileSpecsCache.has(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8');
      fileSpecsCache.set(filePath, extractRuntimeImportSpecifiers(content));
    }
    return fileSpecsCache.get(filePath);
  };

  for (const rootFile of clientRoots) {
    const rootRel = path.relative(rootDir, rootFile).replace(/\\/g, '/');
    const visited = new Set([rootFile]);
    const queue = [{ file: rootFile, chain: [rootRel] }];

    while (queue.length > 0) {
      const { file, chain } = queue.shift();
      const specs = getSpecs(file);
      for (const spec of specs) {
        const resolved = resolveModulePath(file, spec, rootDir);
        if (!resolved) continue;
        const targetRel = path.relative(rootDir, resolved).replace(/\\/g, '/');
        if (isForbiddenTargetRel(targetRel)) {
          violations.push({
            layer: 1,
            rule: 'FORBIDDEN_CLIENT_IMPORT_EDGE',
            root: rootRel,
            target: targetRel,
            chain: [...chain, targetRel],
          });
          continue;
        }
        if (!visited.has(resolved)) {
          visited.add(resolved);
          queue.push({ file: resolved, chain: [...chain, targetRel] });
        }
      }
    }
  }

  return {
    ok: violations.length === 0,
    clientRootCount: clientRoots.length,
    violations,
  };
}

function normalizeStringConcatenations(code) {
  // Collapse adjacent string concatenations like "CADBAD"+"BACBAC" or 'CAD'+'BAD'
  return code.replace(/(["'])([A-D]{3,})\1\s*\+\s*(["'])([A-D]{3,})\3/g, (_m, q, a, _q2, b) => `${q}${a}${b}${q}`);
}

/**
 * Layer 2 (`F11`): Scans a single emitted client JS chunk string for paid answer keys,
 * numeric 1–200 maps, split arrays, concatenated strings, base64/charCode encodings,
 * forbidden symbols, and Custom Bank items.
 */
export function scanChunkContent(content, displayPath = 'chunk.js') {
  const violations = [];

  // 1. Forbidden symbols
  for (const sym of FORBIDDEN_SYMBOLS) {
    if (content.includes(sym)) {
      violations.push({
        layer: 2,
        rule: 'FORBIDDEN_SERVER_SYMBOL',
        path: displayPath,
        detail: `Found forbidden symbol "${sym}"`,
      });
    }
  }

  // 2. Custom Bank IDs
  const bankMatch = content.match(CUSTOM_BANK_ID_RE);
  if (bankMatch) {
    violations.push({
      layer: 2,
      rule: 'CUSTOM_BANK_ITEM_LEAK',
      path: displayPath,
      detail: `Found Custom Bank identifier ${bankMatch[0]}`,
    });
  }

  // 3. Non-empty `correctAnswer:"A".."D"` paired with exam/bank schema
  //    Allow ONLY verified public placement diagnostic records (`pt-*` from src/lib/placement-test.ts).
  NON_EMPTY_CORRECT_ANSWER_RE.lastIndex = 0;
  let caMatch;
  while ((caMatch = NON_EMPTY_CORRECT_ANSWER_RE.exec(content)) !== null) {
    if (!isKnownPublicPlacementAnswerMatch(content, caMatch.index, caMatch[1])) {
      violations.push({
        layer: 2,
        rule: 'NON_EMPTY_CORRECT_ANSWER',
        path: displayPath,
        detail: 'Found non-empty correctAnswer ("A".."D") literal in client chunk',
      });
      break;
    }
  }

  // 4. Full 1–200 Numeric Answer-Map Detector (LC 1–100 & RC 101–200, minified & unquoted)
  NUMERIC_ANSWER_ENTRY_RE.lastIndex = 0;
  const positions = [];
  let nm;
  while ((nm = NUMERIC_ANSWER_ENTRY_RE.exec(content)) !== null) {
    positions.push(nm.index);
  }
  for (let i = 0; i <= positions.length - 4; i++) {
    if (positions[i + 3] - positions[i] <= 500) {
      violations.push({
        layer: 2,
        rule: 'NUMERIC_ANSWER_MAP_LEAK',
        path: displayPath,
        detail: 'Detected >= 4 numeric answer-key entries (1..200) within 500 chars',
      });
      break;
    }
  }

  // 5. Joined single-letter array `["C","A","D","B",...].join("")`
  if (LETTER_ARRAY_JOIN_RE.test(content)) {
    violations.push({
      layer: 2,
      rule: 'SPLIT_LETTER_ARRAY_LEAK',
      path: displayPath,
      detail: 'Detected >= 8-element A-D single-letter array .join() pattern',
    });
  }

  // 6. String.fromCharCode(65..68, ...)
  if (FROM_CHAR_CODE_RE.test(content)) {
    violations.push({
      layer: 2,
      rule: 'CHARCODE_ANSWER_KEY_LEAK',
      path: displayPath,
      detail: 'Detected String.fromCharCode sequence of ASCII A-D answer letters',
    });
  }

  // 7. Compact, reversed & concatenated paid key windows
  let normalized = content;
  for (let pass = 0; pass < 3; pass++) {
    const next = normalizeStringConcatenations(normalized);
    if (next === normalized) break;
    normalized = next;
  }
  for (const win of PAID_KEY_WINDOWS) {
    if (normalized.includes(win)) {
      violations.push({
        layer: 2,
        rule: 'COMPACT_PAID_KEY_WINDOW_LEAK',
        path: displayPath,
        detail: 'Matched 12-char paid exam answer key window (raw/reversed/concatenated)',
      });
      break;
    }
  }

  // 8. Base64 (`atob(...)` and raw base64 candidates) decoding to `[A-D]{10,}`
  const checkBase64 = (b64) => {
    try {
      const decoded = Buffer.from(b64, 'base64').toString('utf8');
      if (/^[A-D]{10,}$/.test(decoded)) {
        return true;
      }
      for (const win of PAID_KEY_WINDOWS) {
        if (decoded.includes(win)) return true;
      }
    } catch {
      // ignore invalid base64
    }
    return false;
  };

  ATOB_LITERAL_RE.lastIndex = 0;
  let am;
  let foundB64 = false;
  while ((am = ATOB_LITERAL_RE.exec(content)) !== null) {
    if (checkBase64(am[1])) {
      violations.push({
        layer: 2,
        rule: 'BASE64_PAID_KEY_LEAK',
        path: displayPath,
        detail: 'Detected atob() base64-encoded paid answer key sequence',
      });
      foundB64 = true;
      break;
    }
  }

  if (!foundB64) {
    BASE64_CANDIDATE_RE.lastIndex = 0;
    let bm;
    while ((bm = BASE64_CANDIDATE_RE.exec(content)) !== null) {
      if (bm[1].length > 256) continue;
      if (checkBase64(bm[1])) {
        violations.push({
          layer: 2,
          rule: 'BASE64_PAID_KEY_LEAK',
          path: displayPath,
          detail: 'Detected base64 literal decoding to paid answer key sequence',
        });
        break;
      }
    }
  }

  return violations;
}

export function scanEmittedChunks(chunksDir) {
  if (!fs.existsSync(chunksDir)) {
    return {
      ok: false,
      scannedChunkCount: 0,
      violations: [
        {
          layer: 2,
          rule: 'MISSING_CHUNKS_DIR',
          path: chunksDir,
          detail: 'Emitted client chunks directory does not exist (run npm run build first)',
        },
      ],
    };
  }

  const jsFiles = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) jsFiles.push(full);
    }
  };
  walk(chunksDir);

  const violations = [];
  if (jsFiles.length === 0) {
    violations.push({
      layer: 2,
      rule: 'ZERO_CHUNKS_SCANNED',
      path: chunksDir,
      detail: 'scannedChunkCount === 0 — refusing to pass empty chunk audit',
    });
  }

  for (const file of jsFiles) {
    const rel = path.relative(chunksDir, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    violations.push(...scanChunkContent(content, rel));
  }

  return {
    ok: violations.length === 0,
    scannedChunkCount: jsFiles.length,
    violations,
  };
}

export function runFullBundleAudit(options = {}) {
  const rootDir = options.rootDir || REPO_ROOT;
  const chunksDir = options.chunksDir || path.join(rootDir, '.next', 'static', 'chunks');
  const skipChunks = Boolean(options.skipChunks);

  const layer1 = scanClientImportGraph(rootDir);
  const layer2 = skipChunks
    ? { ok: true, scannedChunkCount: 0, violations: [] }
    : scanEmittedChunks(chunksDir);

  const violations = [...layer1.violations, ...layer2.violations];
  return {
    ok: violations.length === 0,
    clientRootCount: layer1.clientRootCount,
    scannedChunkCount: layer2.scannedChunkCount,
    layer1,
    layer2,
    violations,
  };
}

function resolveVercelChunksDir(rootDir, requestedDir) {
  const resolved = path.resolve(requestedDir);
  if (fs.existsSync(resolved) || process.env.VERCEL !== '1') {
    return resolved;
  }
  const candidates = [
    path.resolve(rootDir, '.next/static/immutable/chunks'),
    '/vercel/output/static/_next/static/immutable/chunks',
    '/vercel/output/static/_next/static/chunks',
    path.resolve(rootDir, '../output/static/_next/static/chunks'),
    path.resolve(rootDir, '.vercel/output/static/_next/static/chunks'),
    path.resolve(rootDir, '.next/standalone/.next/static/chunks'),
    path.resolve(rootDir, '.next/build/static/chunks'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  const searchRoots = [
    path.resolve(rootDir, '.next'),
    '/vercel/output',
    path.resolve(rootDir, '../output'),
    path.resolve(rootDir, '.vercel/output'),
  ];
  const findStaticChunks = (dir, depth = 0) => {
    if (depth > 6 || !fs.existsSync(dir)) return null;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      const parentName = path.basename(dir);
      if (entry.name === 'chunks' && (parentName === 'static' || parentName === 'immutable')) {
        return full;
      }
      const nested = findStaticChunks(full, depth + 1);
      if (nested) return nested;
    }
    return null;
  };
  for (const sr of searchRoots) {
    const found = findStaticChunks(sr);
    if (found) return found;
  }
  return resolved;
}

function main() {
  const args = process.argv.slice(2);
  let rootDir = REPO_ROOT;
  let chunksDir = path.join(REPO_ROOT, '.next', 'static', 'chunks');
  let skipChunks = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--root' && args[i + 1]) rootDir = path.resolve(args[++i]);
    else if (args[i] === '--chunks-dir' && args[i + 1]) chunksDir = path.resolve(args[++i]);
    else if (args[i] === '--skip-chunks') skipChunks = true;
  }

  chunksDir = resolveVercelChunksDir(rootDir, chunksDir);

  const report = runFullBundleAudit({ rootDir, chunksDir, skipChunks });
  console.log(
    `[verify-client-bundle-clean] Layer 1 client roots=${report.clientRootCount}, Layer 2 chunks=${report.scannedChunkCount}, violations=${report.violations.length}`
  );
  if (!report.ok) {
    for (const v of report.violations.slice(0, 30)) {
      console.error(
        ` - [L${v.layer} ${v.rule}] ${v.path || v.root}: ${v.detail || v.chain?.join(' -> ')}`
      );
    }
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
