#!/usr/bin/env node
/**
 * WordNest OTA Exam Catalog Publisher (Metadata & Free Samples Only — MR-03 / D3 / W2A-S3)
 *
 * SECURITY CONTRACT:
 * - ZERO `answerKeys` are EVER emitted into `ota-catalog.json` or public GitHub Releases.
 * - ZERO paid exam assets (`.tex`, `.mp3`, transcripts, Part 1 `.jpg`, `mini-lc-*.mp3`) are packed
 *   into the public GitHub Release bundle; paid assets are distributed exclusively via Worker Private R2.
 * - Defaults to `--dry-run`; requires `--upload --confirm-public-metadata-only` for any remote upload.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  AI_GENERATED_EXAM_SPECS,
  FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS,
} from '../src/lib/ai-generated-exams-meta.ts';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '../src/lib/exam-catalog-version.ts';
import { writeCommercialManifestInDir } from './verify-commercial-clean.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist-exam-pack');
const RELEASE_REPO =
  process.env.WORDNEST_RELEASES_REPO ||
  process.env.WORDNEST_RELEASE_REPO ||
  'ngphatdat1311/WORDNEST-releases';
const RELEASE_TAG = 'exam-catalog-latest';

function cleanRel(u) {
  return String(u || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\\/g, '/');
}

export function buildPublicOtaMetadataPack(rootDir = ROOT) {
  const publicDir = path.join(rootDir, 'public');
  const assetRelSet = new Set();

  for (const spec of AI_GENERATED_EXAM_SPECS) {
    // Always allow public covers for catalog cards
    if (spec.coverImageUrl && !spec.coverImageUrl.startsWith('http')) {
      const rel = cleanRel(spec.coverImageUrl);
      if (rel.startsWith('exam-covers/')) assetRelSet.add(rel);
    }

    // Only operational free sample exams may include content assets in public metadata pack
    if (FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(spec.id)) {
      for (const u of [spec.latexUrl, spec.transcriptSegmentsUrl, spec.audioUrl]) {
        if (u && !u.startsWith('http://') && !u.startsWith('https://') && !u.startsWith('/api/')) {
          assetRelSet.add(cleanRel(u));
        }
      }
      if (spec.track === 'toeic_lr' && spec.skill === 'listening') {
        for (let q = 1; q <= 6; q++) {
          assetRelSet.add(`exam-images/${spec.id}-q${q}.jpg`);
        }
      }
    }
  }

  const assets = Array.from(assetRelSet).sort();
  const assetChecksums = {};
  const missingAssets = [];
  for (const rel of assets) {
    const fullPath = path.join(publicDir, rel);
    if (!fs.existsSync(fullPath)) {
      missingAssets.push(rel);
      continue;
    }
    const digest = crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
    assetChecksums[rel] = digest;
  }
  if (missingAssets.length > 0) {
    throw new Error(
      `[publish-exam-pack] Refusing to publish OTA pack with ${missingAssets.length} missing public asset(s): ${missingAssets.slice(0, 5).join(', ')}`
    );
  }

  // Strictly ZERO `answerKeys` in OTA catalog (MR-03); include SHA-256 checksums for OTA integrity
  const otaCatalog = {
    catalogVersion: LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion,
    updatedAt: LOCAL_EXAM_CATALOG_MANIFEST.updatedAt,
    highlights: LOCAL_EXAM_CATALOG_MANIFEST.highlights,
    exams: AI_GENERATED_EXAM_SPECS,
    assets,
    assetChecksums,
  };

  return { publicDir, assets, otaCatalog };
}

function main() {
  const args = new Set(process.argv.slice(2));
  const shouldUpload =
    args.has('--upload') &&
    args.has('--confirm-public-metadata-only') &&
    !args.has('--dry-run');

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const { publicDir, assets, otaCatalog } = buildPublicOtaMetadataPack(ROOT);
  const copiedFiles = [];

  for (const rel of assets) {
    const src = path.join(publicDir, rel);
    if (!fs.existsSync(src)) continue;
    const flatName = rel.replace(/\//g, '__');
    const dst = path.join(OUT_DIR, flatName);
    fs.copyFileSync(src, dst);
    copiedFiles.push(dst);
  }

  const otaCatalogPath = path.join(OUT_DIR, 'ota-catalog.json');
  fs.writeFileSync(otaCatalogPath, JSON.stringify(otaCatalog, null, 2));
  copiedFiles.push(otaCatalogPath);

  // Always emit a commercial-clean manifest (24 exclusive WordNest exams, 0 third-party books)
  writeCommercialManifestInDir(OUT_DIR);
  copiedFiles.push(path.join(OUT_DIR, 'exams-manifest.json'));

  console.log(
    `[publish-exam-pack] Packed metadata-only OTA Catalog v${otaCatalog.catalogVersion} (${otaCatalog.exams.length} specs, 0 answerKeys, 0 paid assets, ${copiedFiles.length} files) -> ${OUT_DIR}`
  );

  if (!shouldUpload) {
    console.log(
      '[publish-exam-pack] Dry-run mode (default). Pass --upload --confirm-public-metadata-only to publish.'
    );
    return;
  }

  console.log(`Uploading metadata-only OTA Exam Pack to ${RELEASE_REPO}@${RELEASE_TAG}...`);
  try {
    execFileSync('gh', ['release', 'view', RELEASE_TAG, '--repo', RELEASE_REPO], { stdio: 'ignore' });
  } catch {
    execFileSync(
      'gh',
      [
        'release',
        'create',
        RELEASE_TAG,
        '--repo',
        RELEASE_REPO,
        '--title',
        'WordNest OTA Exam Catalog (Metadata Only)',
        '--notes',
        `Auto-synced WordNest Exam Catalog v${otaCatalog.catalogVersion} (metadata-only, zero answer keys).`,
      ],
      { stdio: 'inherit' }
    );
  }
  execFileSync(
    'gh',
    ['release', 'upload', RELEASE_TAG, ...copiedFiles, '--repo', RELEASE_REPO, '--clobber'],
    { stdio: 'inherit' }
  );
  console.log(`OTA Exam Pack v${otaCatalog.catalogVersion} published!`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
