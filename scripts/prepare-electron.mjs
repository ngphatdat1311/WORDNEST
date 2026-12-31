import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const {
  FREE_SAMPLE_EXPLANATION_FILES,
  assertPackagedResourcesClean,
  stripPaidAssetsFromStandalone,
  stripRuntimeDataFromStandalone,
} = require('./verify-packaging-security.cjs');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = process.cwd();
const standaloneDir = path.join(root, '.next', 'standalone');
const staticSrc = path.join(root, '.next', 'static');
const staticDst = path.join(standaloneDir, '.next', 'static');
const publicSrc = path.join(root, 'public');
const publicDst = path.join(standaloneDir, 'public');
const serverExplanationsSrc = path.join(root, 'src', 'server-data', 'exam-explanations');
const serverExplanationsDst = path.join(
  standaloneDir,
  'src',
  'server-data',
  'exam-explanations'
);
const serverAssetsDst = path.join(standaloneDir, 'src', 'server-data', 'exam-assets');

if (!fs.existsSync(standaloneDir)) {
  console.error('Error: .next/standalone not found. Run "npm run build" first.');
  process.exit(1);
}

if (!fs.existsSync(staticSrc)) {
  console.error('Error: .next/static not found. Run "npm run build" first.');
  process.exit(1);
}

if (!fs.existsSync(publicSrc)) {
  console.error('Error: public/ directory not found.');
  process.exit(1);
}

// Clean stale static/public copies before copying fresh build outputs
fs.rmSync(staticDst, { recursive: true, force: true });
fs.cpSync(staticSrc, staticDst, { recursive: true, force: true });

fs.rmSync(publicDst, { recursive: true, force: true });
fs.cpSync(publicSrc, publicDst, { recursive: true, force: true });

// Owner Ruling C-3: Unconditionally remove any NFT-traced paid exam-assets directory
fs.rmSync(serverAssetsDst, { recursive: true, force: true });

// Owner Ruling C-3: Retain ONLY the 2 operational free TOEIC sample explanation JSONs
if (!fs.existsSync(serverExplanationsSrc)) {
  console.error('Error: src/server-data/exam-explanations directory not found.');
  process.exit(1);
}
fs.rmSync(serverExplanationsDst, { recursive: true, force: true });
fs.mkdirSync(serverExplanationsDst, { recursive: true });
for (const freeFile of FREE_SAMPLE_EXPLANATION_FILES) {
  const src = path.join(serverExplanationsSrc, freeFile);
  if (!fs.existsSync(src)) {
    console.error(`Error: Missing required free sample explanation JSON: ${src}`);
    process.exit(1);
  }
  fs.copyFileSync(src, path.join(serverExplanationsDst, freeFile));
}

// Strip any accidental paid assets that may have leaked into `.next/standalone/public` or `src/server-data`
const paidStrip = stripPaidAssetsFromStandalone(standaloneDir);
if (paidStrip.removedPaths.length > 0) {
  console.log(
    `[prepare-electron] Stripped ${paidStrip.removedPaths.length} paid exam asset(s) from .next/standalone.`
  );
}

// Strip any accidental local .env* files and build-host runtime data directories/files
const { removedPaths } = stripRuntimeDataFromStandalone(standaloneDir);
if (removedPaths.length > 0) {
  console.log(
    `[prepare-electron] Stripped ${removedPaths.length} local runtime/env item(s) from .next/standalone (${removedPaths.join(', ')}).`
  );
}

// WordNest uses `images: { unoptimized: true }` and renders PDFs in the browser canvas,
// so native sharp/@img/@napi-rs binaries are never needed at runtime and break macOS Universal merges.
for (const unusedPkg of ['@img', 'sharp', '@napi-rs']) {
  const pkgPath = path.join(standaloneDir, 'node_modules', unusedPkg);
  if (fs.existsSync(pkgPath)) {
    fs.rmSync(pkgPath, { recursive: true, force: true });
  }
}

// By default, ALWAYS scrub third-party copyrighted publisher assets from `.next/standalone/public`,
// rewrite `exams-manifest.json` to exclusive WordNest exams only, and audit client JS chunks.
const includeExternalExams = process.env.WORDNEST_INCLUDE_EXTERNAL_EXAMS === '1';
if (includeExternalExams && (process.env.CI === 'true' || process.env.COMMERCIAL_BUILD === 'true')) {
  console.error(
    '[prepare-electron] WORDNEST_INCLUDE_EXTERNAL_EXAMS=1 is strictly forbidden when CI=true or COMMERCIAL_BUILD=true.'
  );
  process.exit(1);
}
if (!includeExternalExams) {
  const chunksDir = path.join(staticDst, 'chunks');
  let verifiedDirect = false;
  try {
    const mod = await import('./verify-commercial-clean.mjs');
    const { removedCount } = mod.scrubThirdPartyAssetsInDir(publicDst);
    const manifest = mod.writeCommercialManifestInDir(publicDst);
    const remaining = mod.findThirdPartyAssetsInDir(publicDst);
    const chunkAudit = mod.auditClientChunksDir(chunksDir);
    if (remaining.length > 0) {
      console.error(
        `[prepare-electron] Commercial scrub failed: ${remaining.length} third-party files remain (${remaining.slice(0, 5).join(', ')}).`
      );
      process.exit(1);
    }
    if (chunkAudit.errors.length > 0) {
      console.error('[prepare-electron] Client chunk commercial audit failed:');
      for (const err of chunkAudit.errors) console.error(' -', err);
      process.exit(1);
    }
    console.log(
      `[prepare-electron] Commercial scrub complete: removed ${removedCount} third-party assets, manifest totalExams=${manifest.totalExams}, audited ${chunkAudit.scannedFiles} client chunks (0 leaks).`
    );
    verifiedDirect = true;
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ERR_UNKNOWN_FILE_EXTENSION') {
      const verifyScript = path.join(__dirname, 'verify-commercial-clean.mjs');
      execFileSync(
        process.execPath,
        ['--experimental-strip-types', verifyScript, '--check-chunks', chunksDir, '--scrub-dir', publicDst],
        { stdio: 'inherit' }
      );
      verifiedDirect = true;
    } else {
      throw err;
    }
  }
  if (!verifiedDirect) {
    console.error('[prepare-electron] Commercial verification did not complete.');
    process.exit(1);
  }
} else {
  console.warn('[prepare-electron] WORDNEST_INCLUDE_EXTERNAL_EXAMS=1 set — skipping commercial asset scrub.');
}

const securityAudit = assertPackagedResourcesClean({
  standaloneDir,
  projectDir: root,
  requireFreeSampleExplanations: true,
});
console.log(
  `[prepare-electron] Packaging security gate passed: scanned ${securityAudit.scannedFiles} standalone files (0 secret/runtime-data/paid-asset leaks; 2 free sample explanations verified).`
);

console.log('Prepared .next/standalone with static assets and commercial-clean public/ for Electron.');
