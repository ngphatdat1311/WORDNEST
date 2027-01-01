#!/usr/bin/env node
/**
 * WordNest Client JS Chunk Performance Budget Verifier
 *
 * Scans Next.js client static chunks (`.next/static/chunks`) and reports
 * warnings / blocks CI if any single JS chunk exceeds the configured raw-byte ceiling
 * (default: 450 KB raw).
 *
 * Usage:
 *   node scripts/verify-perf-budget.mjs
 *   node scripts/verify-perf-budget.mjs --chunks-dir .next/static/chunks --max-kb 450
 *   node scripts/verify-perf-budget.mjs --chunks-dir .next/static/chunks --max-kb 450 --warn-only
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export const DEFAULT_MAX_CHUNK_KB = 450;
export const DEFAULT_WARN_CHUNK_KB = 300;

function collectJsFiles(dirPath) {
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      const stat = fs.statSync(fullPath);
      results.push({
        file: path.relative(dirPath, fullPath),
        bytes: stat.size,
        kb: Number((stat.size / 1024).toFixed(2)),
      });
    }
  }
  return results;
}

export function auditChunkPerfBudget({
  chunksDir = path.join(ROOT, '.next/static/chunks'),
  maxKb = DEFAULT_MAX_CHUNK_KB,
  warnKb = DEFAULT_WARN_CHUNK_KB,
} = {}) {
  if (!fs.existsSync(chunksDir)) {
    throw new Error(`Chunks directory not found: ${chunksDir}`);
  }
  const maxBytes = maxKb * 1024;
  const warnBytes = warnKb * 1024;
  const files = collectJsFiles(chunksDir).sort((a, b) => b.bytes - a.bytes);
  const violations = files.filter((f) => f.bytes > maxBytes);
  const warnings = files.filter((f) => f.bytes > warnBytes && f.bytes <= maxBytes);
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);

  return {
    ok: violations.length === 0,
    chunksDir,
    maxKb,
    warnKb,
    chunkCount: files.length,
    totalKb: Number((totalBytes / 1024).toFixed(2)),
    largest: files[0] || null,
    top5: files.slice(0, 5),
    warnings,
    violations,
  };
}

function parseArgs(argv) {
  const getFlag = (name) => {
    const idx = argv.indexOf(name);
    return idx >= 0 && argv[idx + 1] && !argv[idx + 1].startsWith('--') ? argv[idx + 1].trim() : '';
  };
  const chunksDirArg = getFlag('--chunks-dir');
  const maxKbArg = Number(getFlag('--max-kb') || DEFAULT_MAX_CHUNK_KB);
  const warnKbArg = Number(getFlag('--warn-kb') || DEFAULT_WARN_CHUNK_KB);
  const warnOnly = argv.includes('--warn-only');
  return {
    chunksDir: chunksDirArg ? path.resolve(ROOT, chunksDirArg) : path.join(ROOT, '.next/static/chunks'),
    maxKb: Number.isFinite(maxKbArg) && maxKbArg > 0 ? maxKbArg : DEFAULT_MAX_CHUNK_KB,
    warnKb: Number.isFinite(warnKbArg) && warnKbArg > 0 ? warnKbArg : DEFAULT_WARN_CHUNK_KB,
    warnOnly,
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const report = auditChunkPerfBudget(opts);

  console.log(
    `[perf-budget] Scanned ${report.chunkCount} JS chunks in ${path.relative(ROOT, report.chunksDir)} (total ${report.totalKb} KB, cap ${report.maxKb} KB/chunk)`
  );
  for (const item of report.top5) {
    console.log(`  - ${item.file}: ${item.kb} KB (${item.bytes} bytes)`);
  }
  for (const w of report.warnings) {
    console.warn(`[perf-budget] WARN: ${w.file} is ${w.kb} KB (> ${report.warnKb} KB warning threshold)`);
  }
  if (!report.ok) {
    for (const v of report.violations) {
      console.error(`[perf-budget] VIOLATION: ${v.file} is ${v.kb} KB (exceeds ${report.maxKb} KB raw cap)`);
    }
    if (!opts.warnOnly) {
      process.exit(1);
    }
  }
  console.log('[perf-budget] PASS: All client JS chunks are within the performance budget.');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    main();
  } catch (err) {
    console.error(`[perf-budget] ERROR: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
