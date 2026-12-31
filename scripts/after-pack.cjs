const fs = require('fs');
const path = require('path');
const {
  FREE_SAMPLE_EXPLANATION_FILES,
  assertPackagedResourcesClean,
} = require('./verify-packaging-security.cjs');

const MANAGED_EXAM_DIRS = [
  'exams-latex',
  'exam-covers',
  'exam-images',
  'exam-audio',
  'exams-transcripts',
  'exam-explanations',
  'exams',
];
const EXCLUSIVE_FILE_PREFIX_RE = /^(?:toeic-ai|wordnest)-[a-z0-9-]+/i;
const FORBIDDEN_THIRD_PARTY_SLUG_RE =
  /(?:^|[-_/])(?:ets|hackers|ybm|sinagong|cambridge|mindset|complete-\d|new-economy|jims?)(?:[-_/.]|$)/i;

/**
 * electron-builder intentionally strips `node_modules` inside `extraResources`.
 * Next.js `output: 'standalone'` REQUIRES `.next/standalone/node_modules` next to `server.js`,
 * otherwise the packaged Desktop App crashes on startup with `Cannot find module 'next'`.
 *
 * This afterPack hook copies `.next/standalone/node_modules` into the exact platform resources
 * directory on Windows, macOS (x64/arm64/universal), and Linux, asserts `next` and exclusive
 * WordNest assets are present, and guarantees 0 third-party copyrighted files leak into the bundle.
 */
exports.default = async function afterPack(context) {
  const projectDir = context.packager.projectDir;
  const srcNodeModules = path.join(projectDir, '.next', 'standalone', 'node_modules');

  if (!fs.existsSync(srcNodeModules)) {
    throw new Error(
      `[afterPack] Missing ${srcNodeModules}. Run "npm run build:electron" before electron-builder.`
    );
  }

  let resourcesDir;
  if (context.electronPlatformName === 'darwin') {
    const appName = `${context.packager.appInfo.productFilename}.app`;
    resourcesDir = path.join(context.appOutDir, appName, 'Contents', 'Resources');
  } else {
    resourcesDir = path.join(context.appOutDir, 'resources');
  }

  const standaloneDir = path.join(resourcesDir, 'standalone');
  const dstNodeModules = path.join(standaloneDir, 'node_modules');

  if (!fs.existsSync(standaloneDir)) {
    throw new Error(`[afterPack] Expected standalone directory at ${standaloneDir}`);
  }

  fs.rmSync(dstNodeModules, { recursive: true, force: true });
  fs.cpSync(srcNodeModules, dstNodeModules, {
    recursive: true,
    force: true,
    dereference: true,
  });

  // Copy standalone-bootstrap.cjs into resources/ outside app.asar so ELECTRON_RUN_AS_NODE=1
  // can launch it directly without Electron's asar filesystem patch.
  const srcBootstrapScript = path.join(projectDir, 'electron', 'standalone-bootstrap.cjs');
  const dstBootstrapScript = path.join(resourcesDir, 'standalone-bootstrap.cjs');
  if (!fs.existsSync(srcBootstrapScript) || !fs.statSync(srcBootstrapScript).isFile()) {
    throw new Error(`[afterPack] Missing required bootstrap script: ${srcBootstrapScript}`);
  }
  fs.copyFileSync(srcBootstrapScript, dstBootstrapScript);

  // Owner Ruling C-3: Replace packaged server-only exam explanations with ONLY the 2 free operational
  // TOEIC 450 T1 sample JSONs, failing closed if either required source file is missing.
  const srcServerExplanations = path.join(projectDir, 'src', 'server-data', 'exam-explanations');
  const dstServerExplanations = path.join(standaloneDir, 'src', 'server-data', 'exam-explanations');
  if (!fs.existsSync(srcServerExplanations)) {
    throw new Error(
      `[afterPack] Missing required server explanations directory: ${srcServerExplanations}`
    );
  }
  for (const freeFile of FREE_SAMPLE_EXPLANATION_FILES) {
    const srcFile = path.join(srcServerExplanations, freeFile);
    if (!fs.existsSync(srcFile) || !fs.statSync(srcFile).isFile()) {
      throw new Error(
        `[afterPack] Missing required free sample explanation JSON: ${srcFile}`
      );
    }
  }
  fs.rmSync(dstServerExplanations, { recursive: true, force: true });
  fs.mkdirSync(dstServerExplanations, { recursive: true });
  for (const freeFile of FREE_SAMPLE_EXPLANATION_FILES) {
    fs.copyFileSync(
      path.join(srcServerExplanations, freeFile),
      path.join(dstServerExplanations, freeFile)
    );
  }

  // Hard verification gate so CI can NEVER publish an unbootable or copyright-leaking installer
  const standalonePublicDir = path.join(standaloneDir, 'public');
  const nextPkg = path.join(dstNodeModules, 'next', 'package.json');
  const requiredFiles = path.join(standaloneDir, '.next', 'required-server-files.json');
  const staticDir = path.join(standaloneDir, '.next', 'static');
  const lessonsDir = path.join(standalonePublicDir, 'lessons');
  const pdfWorkerFile = path.join(standalonePublicDir, 'pdf.worker.min.mjs');
  const exclusiveSampleTex = path.join(standalonePublicDir, 'exams-latex', 'toeic-ai-450-t1-lc.tex');
  const exclusiveCover = path.join(standalonePublicDir, 'exam-covers', 'toeic-ai-450-t1.jpg');
  const exclusiveTranscript = path.join(standalonePublicDir, 'exams-transcripts', 'toeic-ai-450-t1-lc.json');
  const serverExplanationSampleLc = path.join(dstServerExplanations, 'toeic-ai-450-t1-lc.json');
  const serverExplanationSampleRc = path.join(dstServerExplanations, 'toeic-ai-450-t1-rc.json');
  const examsManifest = path.join(standalonePublicDir, 'exams-manifest.json');
  const examsLatexDir = path.join(standalonePublicDir, 'exams-latex');
  const examImagesDir = path.join(standalonePublicDir, 'exam-images');
  const examCoversDir = path.join(standalonePublicDir, 'exam-covers');
  const examsTranscriptsDir = path.join(standalonePublicDir, 'exams-transcripts');
  const tutorBridgeScript = path.join(resourcesDir, 'antigravity-tutor-bridge.py');
  for (const requiredPath of [
    nextPkg,
    requiredFiles,
    staticDir,
    lessonsDir,
    pdfWorkerFile,
    exclusiveSampleTex,
    exclusiveCover,
    exclusiveTranscript,
    serverExplanationSampleLc,
    serverExplanationSampleRc,
    examsManifest,
    examsLatexDir,
    examImagesDir,
    examCoversDir,
    examsTranscriptsDir,
    tutorBridgeScript,
    dstBootstrapScript,
  ]) {
    if (!fs.existsSync(requiredPath)) {
      throw new Error(`[afterPack] Verification failed: ${requiredPath} not found!`);
    }
  }

  // Block bypassing commercial cleanliness checks in CI or commercial builds (COPY-06)
  if (
    process.env.WORDNEST_INCLUDE_EXTERNAL_EXAMS === '1' &&
    (process.env.CI === 'true' || process.env.COMMERCIAL_BUILD === 'true')
  ) {
    throw new Error(
      '[afterPack] WORDNEST_INCLUDE_EXTERNAL_EXAMS=1 is strictly forbidden when CI=true or COMMERCIAL_BUILD=true.'
    );
  }

  // Assert 0 third-party copyrighted files or public exam-explanations exist in packaged standalone/public
  if (process.env.WORDNEST_INCLUDE_EXTERNAL_EXAMS !== '1') {
    const leaked = [];
    for (const sub of MANAGED_EXAM_DIRS) {
      const fullSub = path.join(standalonePublicDir, sub);
      if (!fs.existsSync(fullSub)) continue;
      for (const entry of fs.readdirSync(fullSub)) {
        const rel = `${sub}/${entry}`;
        if (sub === 'exams' || sub === 'exam-explanations') {
          leaked.push(rel);
          continue;
        }
        if (!EXCLUSIVE_FILE_PREFIX_RE.test(entry) || FORBIDDEN_THIRD_PARTY_SLUG_RE.test(entry)) {
          leaked.push(rel);
        }
      }
    }
    // Block third-party curated dictation JSONs & copyrighted lyrics (COPY-01)
    if (fs.existsSync(lessonsDir)) {
      for (const entry of fs.readdirSync(lessonsDir)) {
        const rel = `lessons/${entry}`;
        const fullEntry = path.join(lessonsDir, entry);
        if (/^curated-[a-z0-9-]+\.json$/i.test(entry)) {
          leaked.push(rel);
          continue;
        }
        if (fs.statSync(fullEntry).isFile() && /\.json$/i.test(entry)) {
          const raw = fs.readFileSync(fullEntry, 'utf8');
          if (/\b(bohemian\s+rhapsody|dua\s+lipa|ed\s+sheeran)\b/i.test(raw)) {
            leaked.push(rel);
          }
        }
      }
    }
    if (leaked.length > 0) {
      throw new Error(
        `[afterPack] Commercial cleanliness gate failed: found ${leaked.length} third-party assets in standalone/public (${leaked.slice(0, 5).join(', ')})`
      );
    }

    const parsedManifest = JSON.parse(fs.readFileSync(examsManifest, 'utf8'));
    if (typeof parsedManifest.totalExams !== 'number' || parsedManifest.totalExams > 40) {
      throw new Error(
        `[afterPack] Commercial manifest gate failed: unexpected totalExams=${parsedManifest.totalExams} in ${examsManifest}`
      );
    }
  }

  // Hard packaging security gate (P35-CRIT-1): scan resources/standalone, resources/app.asar,
  // resources/app.asar.unpacked, and all other packaged resources for local runtime DBs, .env*,
  // API keys, PayOS/D1 secrets, and Bearer tokens. Fails build immediately on any violation.
  const securityAudit = assertPackagedResourcesClean({
    resourcesDir,
    standaloneDir,
    projectDir,
    requireFreeSampleExplanations: true,
  });

  console.log(
    `[afterPack] Verified commercial-clean & secret-clean standalone runtime (${context.electronPlatformName}/${context.arch}): ${dstNodeModules} (scanned ${securityAudit.scannedFiles} files + ${securityAudit.scannedAsarEntries} app.asar entries, 0 security violations)`
  );
};
