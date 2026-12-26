#!/usr/bin/env node
/**
 * WordNest Exclusive Media Image Optimizer (T9-08)
 *
 * Safely compresses ONLY WordNest's exclusive commercial images (`toeic-ai-*` and
 * `wordnest-*` in `public/exam-covers/` and `public/exam-images/`) using `sharp`
 * (progressive mozjpeg quality 80 + sensible maxWidth clamp).
 *
 * Guarantees:
 * - NEVER touches legacy third-party files outside the commercial whitelist.
 * - Preserves exact filenames (`.jpg` stays `.jpg`) so `.tex`, catalog, R2 sync,
 *   and `scripts/verify-commercial-clean.mjs` whitelists remain 100% intact.
 * - Only writes back when the optimized output is strictly smaller than the original.
 * - Also inspects `public/images/` (e.g. game cover `.webp` assets) and reports their status.
 *
 * Usage:
 *   node scripts/optimize-media-images.mjs --dry-run
 *   node scripts/optimize-media-images.mjs
 *   node scripts/optimize-media-images.mjs --include-ui
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

export const EXCLUSIVE_FILENAME_RE = /^(?:toeic-ai|wordnest)-[a-z0-9-]+\.(?:jpe?g|png|webp)$/i;
const SUPPORTED_IMAGE_RE = /\.(?:jpe?g|png|webp)$/i;

export const EXCLUSIVE_IMAGE_TARGETS = [
  { subdir: 'exam-covers', maxWidth: 360, quality: 80 },
  { subdir: 'exam-images', maxWidth: 800, quality: 80 },
];

export function discoverExclusiveImageTargets(publicDir = PUBLIC_DIR) {
  const results = [];
  for (const target of EXCLUSIVE_IMAGE_TARGETS) {
    const absDir = path.join(publicDir, target.subdir);
    if (!fs.existsSync(absDir)) continue;
    const entries = fs.readdirSync(absDir).sort();
    for (const name of entries) {
      if (!EXCLUSIVE_FILENAME_RE.test(name)) continue;
      const absPath = path.join(absDir, name);
      if (!fs.statSync(absPath).isFile()) continue;
      results.push({
        relPath: `${target.subdir}/${name}`,
        absPath,
        maxWidth: target.maxWidth,
        quality: target.quality,
      });
    }
  }
  return results;
}

function listFilesRecursive(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listFilesRecursive(full));
    } else if (entry.isFile() && SUPPORTED_IMAGE_RE.test(entry.name)) {
      out.push(full);
    }
  }
  return out.sort();
}

export async function auditUiImages(publicDir = PUBLIC_DIR) {
  const imagesDir = path.join(publicDir, 'images');
  const files = listFilesRecursive(imagesDir);
  const report = [];
  for (const absPath of files) {
    const relPath = path.relative(publicDir, absPath).split(path.sep).join('/');
    const sizeBytes = fs.statSync(absPath).size;
    const meta = await sharp(absPath).metadata();
    report.push({
      relPath,
      absPath,
      sizeBytes,
      width: meta.width || 0,
      height: meta.height || 0,
      format: meta.format || 'unknown',
    });
  }
  return report;
}

export async function optimizeImageBuffer(inputBuffer, ext, { maxWidth = 800, quality = 80 } = {}) {
  const meta = await sharp(inputBuffer).metadata();
  let pipeline = sharp(inputBuffer);
  if (meta.width && meta.width > maxWidth) {
    pipeline = pipeline.resize({ width: maxWidth, withoutEnlargement: true });
  }

  const lowerExt = String(ext || '').toLowerCase();
  let outputBuffer;
  if (lowerExt === '.jpg' || lowerExt === '.jpeg') {
    outputBuffer = await pipeline
      .jpeg({
        quality,
        progressive: true,
        mozjpeg: true,
      })
      .toBuffer();
  } else if (lowerExt === '.webp') {
    outputBuffer = await pipeline
      .webp({
        quality,
        effort: 6,
      })
      .toBuffer();
  } else if (lowerExt === '.png') {
    outputBuffer = await pipeline
      .png({
        compressionLevel: 9,
        palette: true,
      })
      .toBuffer();
  } else {
    outputBuffer = inputBuffer;
  }

  const outMeta = await sharp(outputBuffer).metadata();
  return {
    buffer: outputBuffer,
    beforeBytes: inputBuffer.length,
    afterBytes: outputBuffer.length,
    beforeWidth: meta.width || 0,
    beforeHeight: meta.height || 0,
    afterWidth: outMeta.width || 0,
    afterHeight: outMeta.height || 0,
    savedBytes: Math.max(0, inputBuffer.length - outputBuffer.length),
    wouldShrink: outputBuffer.length < inputBuffer.length,
  };
}

export async function runMediaOptimization({
  publicDir = PUBLIC_DIR,
  dryRun = false,
  includeUi = false,
} = {}) {
  const targets = discoverExclusiveImageTargets(publicDir);
  if (includeUi) {
    const uiFiles = await auditUiImages(publicDir);
    for (const ui of uiFiles) {
      targets.push({
        relPath: ui.relPath,
        absPath: ui.absPath,
        maxWidth: 960,
        quality: 80,
      });
    }
  }

  const items = [];
  let totalBeforeBytes = 0;
  let totalAfterBytes = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  for (const target of targets) {
    const originalBuffer = fs.readFileSync(target.absPath);
    const ext = path.extname(target.absPath);
    const result = await optimizeImageBuffer(originalBuffer, ext, {
      maxWidth: target.maxWidth,
      quality: target.quality,
    });

    totalBeforeBytes += result.beforeBytes;
    if (result.wouldShrink) {
      totalAfterBytes += result.afterBytes;
      updatedCount += 1;
      if (!dryRun) {
        fs.writeFileSync(target.absPath, result.buffer);
      }
    } else {
      totalAfterBytes += result.beforeBytes;
      skippedCount += 1;
    }

    items.push({
      relPath: target.relPath,
      beforeBytes: result.beforeBytes,
      afterBytes: result.wouldShrink ? result.afterBytes : result.beforeBytes,
      savedBytes: result.wouldShrink ? result.savedBytes : 0,
      beforeDims: `${result.beforeWidth}x${result.beforeHeight}`,
      afterDims: result.wouldShrink
        ? `${result.afterWidth}x${result.afterHeight}`
        : `${result.beforeWidth}x${result.beforeHeight}`,
      updated: result.wouldShrink,
    });
  }

  const uiAudit = await auditUiImages(publicDir);
  return {
    dryRun,
    totalFiles: items.length,
    updatedCount,
    skippedCount,
    totalBeforeBytes,
    totalAfterBytes,
    totalSavedBytes: totalBeforeBytes - totalAfterBytes,
    savedPercent:
      totalBeforeBytes > 0
        ? Number((((totalBeforeBytes - totalAfterBytes) / totalBeforeBytes) * 100).toFixed(1))
        : 0,
    items,
    uiAudit,
  };
}

function fmtKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function runCli() {
  const dryRun = process.argv.includes('--dry-run');
  const includeUi = process.argv.includes('--include-ui');
  const asJson = process.argv.includes('--json');

  const summary = await runMediaOptimization({ dryRun, includeUi });

  if (asJson) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  const modeLabel = dryRun ? '[DRY-RUN]' : '[APPLY]';
  console.log(
    `WordNest Exclusive Image Optimizer ${modeLabel} — ${summary.totalFiles} files (${summary.updatedCount} shrunk, ${summary.skippedCount} already optimal)`
  );
  for (const item of summary.items) {
    const tag = item.updated ? (dryRun ? 'WOULD-SHRINK' : 'OPTIMIZED') : 'KEPT';
    const pct =
      item.beforeBytes > 0 ? ((item.savedBytes / item.beforeBytes) * 100).toFixed(1) : '0.0';
    console.log(
      `  [${tag}] ${item.relPath}: ${fmtKb(item.beforeBytes)} -> ${fmtKb(item.afterBytes)} (-${pct}%, ${item.beforeDims} -> ${item.afterDims})`
    );
  }
  console.log(
    `TOTAL EXCLUSIVE: ${fmtKb(summary.totalBeforeBytes)} -> ${fmtKb(summary.totalAfterBytes)} (saved ${fmtKb(summary.totalSavedBytes)}, -${summary.savedPercent}%)`
  );

  if (summary.uiAudit.length > 0) {
    const uiBytes = summary.uiAudit.reduce((acc, f) => acc + f.sizeBytes, 0);
    const nonWebp = summary.uiAudit.filter((f) => f.format !== 'webp').length;
    console.log(
      `PUBLIC UI IMAGES AUDIT (public/images/): ${summary.uiAudit.length} files, ${fmtKb(uiBytes)} total, ${nonWebp} non-WebP`
    );
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli().catch((err) => {
    console.error('[optimize-media-images] Failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}
