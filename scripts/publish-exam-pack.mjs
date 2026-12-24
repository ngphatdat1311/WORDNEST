#!/usr/bin/env node
/**
 * WordNest OTA Exam Pack Publisher (Zero GitHub Actions · Zero App Rebuild)
 *
 * Packages all AI-generated exams (metadata, answer keys, .tex, covers, Part 1 photos,
 * timed transcripts, and audio MP3s) into a flat release bundle (`dist-exam-pack/`)
 * and optionally uploads it directly to the public `ngphatdat1311/WORDNEST-releases`
 * release tag `exam-catalog-latest` via GitHub CLI (`gh`).
 *
 * Usage:
 *   node --experimental-strip-types scripts/publish-exam-pack.mjs [--upload]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AI_GENERATED_EXAM_SPECS } from '../src/lib/ai-generated-exams.ts';
import { OFFICIAL_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '../src/lib/exam-catalog-version.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUT_DIR = path.join(ROOT, 'dist-exam-pack');
const RELEASE_REPO = process.env.WORDNEST_RELEASE_REPO || 'ngphatdat1311/WORDNEST-releases';
const RELEASE_TAG = 'exam-catalog-latest';

function cleanRel(u) {
  return String(u || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\\/g, '/');
}

function main() {
  const shouldUpload = process.argv.includes('--upload');
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const assetRelSet = new Set();
  const answerKeys = {};

  for (const spec of AI_GENERATED_EXAM_SPECS) {
    if (OFFICIAL_EXAM_ANSWER_KEYS[spec.id]) {
      // Store compact string for minimal OTA payload size
      const map = OFFICIAL_EXAM_ANSWER_KEYS[spec.id];
      let compact = '';
      for (let i = 0; i < spec.qSpec.count; i++) {
        compact += map[spec.qSpec.startNum + i] || '';
      }
      if (compact.length === spec.qSpec.count) {
        answerKeys[spec.id] = compact;
      } else {
        answerKeys[spec.id] = map;
      }
    }

    for (const u of [spec.latexUrl, spec.coverImageUrl, spec.transcriptSegmentsUrl, spec.audioUrl, spec.pdfUrl]) {
      if (u && !u.startsWith('http://') && !u.startsWith('https://') && !u.startsWith('/api/')) {
        assetRelSet.add(cleanRel(u));
      }
    }

    // Discover embedded Part 1 / graphic images inside .tex
    if (spec.latexUrl && !spec.latexUrl.startsWith('http')) {
      const texFile = path.join(PUBLIC_DIR, cleanRel(spec.latexUrl));
      if (fs.existsSync(texFile)) {
        const tex = fs.readFileSync(texFile, 'utf8');
        const imgRe = /\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g;
        let m;
        while ((m = imgRe.exec(tex)) !== null) {
          const imgRel = cleanRel(m[1]);
          if (imgRel && !imgRel.startsWith('http')) assetRelSet.add(imgRel);
        }
      }
    }
  }

  const assets = Array.from(assetRelSet).sort();
  const copiedFiles = [];

  for (const rel of assets) {
    const src = path.join(PUBLIC_DIR, rel);
    if (!fs.existsSync(src)) {
      console.warn(`[WARN] Missing asset file: public/${rel}`);
      continue;
    }
    const flatName = rel.replace(/\//g, '__');
    const dst = path.join(OUT_DIR, flatName);
    fs.copyFileSync(src, dst);
    copiedFiles.push(dst);
  }

  const otaCatalog = {
    catalogVersion: LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion,
    updatedAt: LOCAL_EXAM_CATALOG_MANIFEST.updatedAt,
    highlights: LOCAL_EXAM_CATALOG_MANIFEST.highlights,
    exams: AI_GENERATED_EXAM_SPECS,
    answerKeys,
    assets,
  };

  const otaCatalogPath = path.join(OUT_DIR, 'ota-catalog.json');
  fs.writeFileSync(otaCatalogPath, JSON.stringify(otaCatalog, null, 2));
  copiedFiles.push(otaCatalogPath);

  const manifestPath = path.join(OUT_DIR, 'exams-manifest.json');
  fs.copyFileSync(path.join(PUBLIC_DIR, 'exams-manifest.json'), manifestPath);
  copiedFiles.push(manifestPath);

  console.log(
    `Packed OTA Exam Catalog v${otaCatalog.catalogVersion} (${otaCatalog.exams.length} AI exams, ${copiedFiles.length} files) -> ${OUT_DIR}`
  );

  if (shouldUpload) {
    console.log(`Uploading OTA Exam Pack to ${RELEASE_REPO}@${RELEASE_TAG}...`);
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
          'WordNest OTA Exam Catalog (Live Updates)',
          '--notes',
          `Auto-synced WordNest Exam Catalog v${otaCatalog.catalogVersion} (${LOCAL_EXAM_CATALOG_MANIFEST.totalExams} exams). No app reinstall required.`,
        ],
        { stdio: 'inherit' }
      );
    }
    execFileSync(
      'gh',
      ['release', 'upload', RELEASE_TAG, ...copiedFiles, '--repo', RELEASE_REPO, '--clobber'],
      { stdio: 'inherit' }
    );
    console.log(`OTA Exam Pack v${otaCatalog.catalogVersion} published live to all Desktop/Web apps!`);
  }
}

main();
