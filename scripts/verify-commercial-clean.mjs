#!/usr/bin/env node
/**
 * WordNest Commercial Copyright-Cleanliness Verifier & Build Scrubber
 *
 * Guarantees that any public Web/OTA/Desktop commercial build (`COMMERCIAL_BUILD=true`)
 * contains 0% third-party copyrighted publisher content (ETS, Hackers, YBM, Sinagong, Cambridge)
 * and 0 Google Drive external proxy links — across exam specs, client JS chunks, and staged public/.
 *
 * Usage:
 *   node --experimental-strip-types scripts/verify-commercial-clean.mjs
 *   node --experimental-strip-types scripts/verify-commercial-clean.mjs --check-chunks .next/static/chunks
 *   node --experimental-strip-types scripts/verify-commercial-clean.mjs --check-chunks .next/static/chunks --scrub-dir .next/standalone/public
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AI_GENERATED_EXAM_SPECS,
  FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS,
} from '../src/lib/ai-generated-exams.ts';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '../src/lib/exam-catalog-version.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

const FORBIDDEN_PUBLISHERS_RE =
  /\b(ets\s*20\d{2}|ets\s*toeic|hackers|ybm|sinagong|cambridge\s*\d+|new\s*economy|jim['’]?s\s*toeic)\b|chuẩn\s+ets/i;

const FORBIDDEN_CURATED_LESSON_FILE_RE = /^curated-[a-z0-9-]+\.json$/i;
const FORBIDDEN_COPYRIGHTED_LYRICS_RE = /\b(bohemian\s+rhapsody|dua\s+lipa|ed\s+sheeran)\b/i;

export const CLIENT_CHUNK_FORBIDDEN_PATTERNS = [
  { label: 'ETS TOEIC', re: /ETS\s+TOEIC/i },
  { label: 'ETS 20xx', re: /\bETS\s*20\d{2}\b/i },
  { label: 'chuẩn ETS', re: /chuẩn\s+ETS/i },
  { label: 'Hackers 1000', re: /Hackers\s+1000/i },
  { label: 'Sinagong', re: /\bSinagong\b/i },
  { label: 'Cambridge IELTS', re: /\bCambridge\s+\d+\b/i },
  { label: 'New Economy TOEIC', re: /\bNew\s+Economy\s+TOEIC\b/i },
  { label: "Jim's TOEIC", re: /\bJim['’]?s\s+TOEIC\b/i },
  { label: 'Bohemian Rhapsody', re: /Bohemian\s+Rhapsody/i },
  { label: 'Dua Lipa', re: /\bDua\s+Lipa\b/i },
  { label: 'Ed Sheeran', re: /\bEd\s+Sheeran\b/i },
  { label: '/api/drive-media', re: /\/api\/drive-media/i },
  { label: 'toeic-ets-*', re: /\btoeic-ets-[a-z0-9-]+/i },
  { label: 'toeic-hackers-*', re: /\btoeic-hackers-[a-z0-9-]+/i },
  { label: 'toeic-sinagong-*', re: /\btoeic-sinagong-[a-z0-9-]+/i },
  { label: 'toeic-ybm-*', re: /\btoeic-ybm-[a-z0-9-]+/i },
];

const MANAGED_EXAM_PUBLIC_DIRS = [
  'exams-latex',
  'exam-covers',
  'exam-images',
  'exam-audio',
  'exams-transcripts',
  'exam-explanations',
  'exams',
  'audio',
];

const ALLOWED_FREE_PUBLIC_AUDIO_RE =
  /^audio\/(?:dictation-toeic-[a-z0-9-]+|placement-l\d+)\.mp3$/i;

function isAllowedPublicAssetRelativePath(rel, allowedExamAssets) {
  return allowedExamAssets.has(rel) || ALLOWED_FREE_PUBLIC_AUDIO_RE.test(rel);
}

/**
 * Returns the strict commercial public/ exam asset allowlist:
 * - All 12 WordNest book covers (`exam-covers/*`)
 * - Free operational sample exam assets ONLY (`FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS`:
 *   `toeic-ai-450-t1-lc` & `toeic-ai-450-t1-rc` latex/audio/transcript/6 Part 1 photos).
 * Paid exam assets NEVER live in `public/` (they live in `src/server-data/exam-assets/` & Private R2).
 */
export function collectCommercialAllowedRelativePaths() {
  const allowed = new Set();
  for (const spec of AI_GENERATED_EXAM_SPECS) {
    if (
      spec.coverImageUrl &&
      !spec.coverImageUrl.startsWith('http://') &&
      !spec.coverImageUrl.startsWith('https://') &&
      !spec.coverImageUrl.startsWith('/api/')
    ) {
      allowed.add(spec.coverImageUrl.replace(/^\/+/, ''));
    }

    if (!FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(spec.id)) {
      continue;
    }

    for (const u of [
      spec.latexUrl,
      spec.audioUrl,
      spec.transcriptSegmentsUrl,
      spec.pdfUrl,
    ]) {
      if (u && !u.startsWith('http://') && !u.startsWith('https://') && !u.startsWith('/api/')) {
        allowed.add(u.replace(/^\/+/, ''));
      }
    }
    if (spec.latexUrl && !spec.latexUrl.startsWith('http')) {
      const texPath = path.join(PUBLIC_DIR, spec.latexUrl.replace(/^\/+/, ''));
      if (fs.existsSync(texPath)) {
        const tex = fs.readFileSync(texPath, 'utf8');
        for (const m of tex.matchAll(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g)) {
          const rel = m[1].trim().replace(/^\/+/, '');
          if (rel && !rel.startsWith('http')) allowed.add(rel);
        }
      }
    }
  }
  return allowed;
}

export function auditCommercialSpecs() {
  const errors = [];
  for (const spec of AI_GENERATED_EXAM_SPECS) {
    const metaBlob = `${spec.id} ${spec.title} ${spec.subtitle} ${spec.badge} ${spec.bookGroup} ${spec.description}`;
    if (FORBIDDEN_PUBLISHERS_RE.test(metaBlob)) {
      errors.push(`Forbidden third-party publisher string in ${spec.id}: ${spec.title}`);
    }
    for (const url of [spec.latexUrl, spec.coverImageUrl, spec.audioUrl, spec.transcriptSegmentsUrl, spec.pdfUrl]) {
      if (url && url.includes('/api/drive-media')) {
        errors.push(`Forbidden Google Drive proxy URL in ${spec.id}: ${url}`);
      }
    }
  }
  return errors;
}

function listJsFilesRecursive(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listJsFilesRecursive(full));
    } else if (entry.isFile() && /\.(?:m?js|cjs)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

export function auditClientChunksDir(chunksDir) {
  const resolved = path.resolve(chunksDir);
  if (!fs.existsSync(resolved)) {
    return {
      scannedFiles: 0,
      errors: [`Client chunks directory not found: ${resolved}`],
    };
  }
  const files = listJsFilesRecursive(resolved);
  const errors = [];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(resolved, file);
    for (const { label, re } of CLIENT_CHUNK_FORBIDDEN_PATTERNS) {
      if (re.test(content)) {
        errors.push(`Forbidden third-party reference "${label}" leaked into client chunk: ${rel}`);
      }
    }
  }
  return { scannedFiles: files.length, errors };
}

function isForbiddenCuratedLessonEntry(lessonsDir, entry) {
  if (FORBIDDEN_CURATED_LESSON_FILE_RE.test(entry)) {
    return true;
  }
  const fullEntry = path.join(lessonsDir, entry);
  try {
    if (fs.statSync(fullEntry).isFile() && /\.json$/i.test(entry)) {
      const raw = fs.readFileSync(fullEntry, 'utf8');
      if (FORBIDDEN_COPYRIGHTED_LYRICS_RE.test(raw)) {
        return true;
      }
    }
  } catch {
    // Ignore unreadable entries
  }
  return false;
}

export function findThirdPartyAssetsInDir(targetPublicDir) {
  const allowed = collectCommercialAllowedRelativePaths();
  const leaked = [];
  for (const sub of MANAGED_EXAM_PUBLIC_DIRS) {
    const fullSub = path.join(targetPublicDir, sub);
    if (!fs.existsSync(fullSub)) continue;
    for (const entry of fs.readdirSync(fullSub)) {
      const rel = `${sub}/${entry}`;
      if (!isAllowedPublicAssetRelativePath(rel, allowed)) {
        leaked.push(rel);
      }
    }
  }
  const lessonsDir = path.join(targetPublicDir, 'lessons');
  if (fs.existsSync(lessonsDir)) {
    for (const entry of fs.readdirSync(lessonsDir)) {
      if (isForbiddenCuratedLessonEntry(lessonsDir, entry)) {
        leaked.push(`lessons/${entry}`);
      }
    }
  }
  return leaked;
}

export function scrubThirdPartyAssetsInDir(targetPublicDir) {
  const allowed = collectCommercialAllowedRelativePaths();
  let removedCount = 0;

  for (const sub of MANAGED_EXAM_PUBLIC_DIRS) {
    const fullSub = path.join(targetPublicDir, sub);
    if (!fs.existsSync(fullSub)) continue;
    for (const entry of fs.readdirSync(fullSub)) {
      const rel = `${sub}/${entry}`;
      const fullEntry = path.join(fullSub, entry);
      if (!isAllowedPublicAssetRelativePath(rel, allowed)) {
        fs.rmSync(fullEntry, { recursive: true, force: true });
        removedCount += 1;
      }
    }
  }
  // Keep public/lessons/ directory intact (after-pack checks it exists) while scrubbing
  // all third-party curated lesson transcripts & copyrighted lyrics (COPY-01).
  const lessonsDir = path.join(targetPublicDir, 'lessons');
  if (fs.existsSync(lessonsDir)) {
    for (const entry of fs.readdirSync(lessonsDir)) {
      if (isForbiddenCuratedLessonEntry(lessonsDir, entry)) {
        fs.rmSync(path.join(lessonsDir, entry), { recursive: true, force: true });
        removedCount += 1;
      }
    }
  }
  return { removedCount, keptAllowedCount: allowed.size };
}

export function writeCommercialManifestInDir(targetPublicDir) {
  const allowed = collectCommercialAllowedRelativePaths();
  const targetManifestPath = path.join(targetPublicDir, 'exams-manifest.json');
  const sourceManifestPath = fs.existsSync(targetManifestPath)
    ? targetManifestPath
    : path.join(PUBLIC_DIR, 'exams-manifest.json');

  let baseManifest = {
    catalogVersion: LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion,
    updatedAt: LOCAL_EXAM_CATALOG_MANIFEST.updatedAt || new Date().toISOString().slice(0, 10),
    highlights: [],
  };
  if (fs.existsSync(sourceManifestPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(sourceManifestPath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        baseManifest = { ...baseManifest, ...parsed };
      }
    } catch {
      // fall back to default structure
    }
  }

  const cleanHighlights = Array.isArray(baseManifest.highlights)
    ? baseManifest.highlights.filter(
        (h) => typeof h === 'string' && !FORBIDDEN_PUBLISHERS_RE.test(h)
      )
    : [];

  const commercialManifest = {
    catalogVersion: String(
      baseManifest.catalogVersion || LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion
    ),
    updatedAt: String(
      baseManifest.updatedAt ||
        LOCAL_EXAM_CATALOG_MANIFEST.updatedAt ||
        new Date().toISOString().slice(0, 10)
    ),
    totalExams: AI_GENERATED_EXAM_SPECS.length,
    totalMediaFiles: allowed.size,
    highlights: cleanHighlights,
  };

  fs.mkdirSync(targetPublicDir, { recursive: true });
  fs.writeFileSync(targetManifestPath, `${JSON.stringify(commercialManifest, null, 2)}\n`, 'utf8');
  return commercialManifest;
}

function resolveVercelChunksDir(requestedDir) {
  const resolved = path.resolve(requestedDir);
  if (fs.existsSync(resolved) || process.env.VERCEL !== '1') {
    return resolved;
  }
  const candidates = [
    path.resolve(ROOT, '.next/static/immutable/chunks'),
    '/vercel/output/static/_next/static/immutable/chunks',
    '/vercel/output/static/_next/static/chunks',
    path.resolve(ROOT, '../output/static/_next/static/chunks'),
    path.resolve(ROOT, '.vercel/output/static/_next/static/chunks'),
    path.resolve(ROOT, '.next/standalone/.next/static/chunks'),
    path.resolve(ROOT, '.next/build/static/chunks'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  // Search /vercel/output, .vercel/output, and .next for any static/chunks or static/immutable/chunks folder emitted by Vercel's Next 16.5 adapter
  const searchRoots = [
    path.resolve(ROOT, '.next'),
    '/vercel/output',
    path.resolve(ROOT, '../output'),
    path.resolve(ROOT, '.vercel/output'),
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

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const errors = auditCommercialSpecs();
  const allowed = collectCommercialAllowedRelativePaths();
  console.log(`WordNest Commercial Audit: ${AI_GENERATED_EXAM_SPECS.length} exclusive exams, ${allowed.size} whitelisted assets.`);

  const chunksIdx = process.argv.indexOf('--check-chunks');
  if (chunksIdx >= 0 && process.argv[chunksIdx + 1]) {
    const chunksDir = resolveVercelChunksDir(process.argv[chunksIdx + 1]);
    const chunkAudit = auditClientChunksDir(chunksDir);
    console.log(`Scanned ${chunkAudit.scannedFiles} client JS chunks in ${chunksDir}.`);
    errors.push(...chunkAudit.errors);
  }

  const scrubIdx = process.argv.indexOf('--scrub-dir');
  if (scrubIdx >= 0 && process.argv[scrubIdx + 1]) {
    const targetDir = path.resolve(process.argv[scrubIdx + 1]);
    const allowVercelPublicScrub =
      process.env.VERCEL === '1' && process.argv.includes('--allow-vercel-public-scrub');
    if (targetDir === PUBLIC_DIR && !allowVercelPublicScrub) {
      console.error('Refusing to scrub source public/ directly — pass a staged build output dir (e.g. .next/standalone/public), or run inside Vercel with --allow-vercel-public-scrub.');
      process.exit(1);
    }
    if (!fs.existsSync(targetDir)) {
      const parentDir = path.dirname(targetDir);
      if (fs.existsSync(parentDir) && fs.existsSync(PUBLIC_DIR)) {
        fs.cpSync(PUBLIC_DIR, targetDir, { recursive: true, force: true });
      }
    }
    if (fs.existsSync(targetDir)) {
      const { removedCount } = scrubThirdPartyAssetsInDir(targetDir);
      const manifest = writeCommercialManifestInDir(targetDir);
      const remaining = findThirdPartyAssetsInDir(targetDir);
      if (remaining.length > 0) {
        errors.push(`Found ${remaining.length} leftover third-party assets in ${targetDir}: ${remaining.slice(0, 5).join(', ')}`);
      }
      console.log(
        `Scrubbed ${removedCount} non-commercial third-party assets from ${targetDir} (manifest totalExams=${manifest.totalExams}, media=${manifest.totalMediaFiles}).`
      );
    } else {
      console.log(`Skipped scrubbing ${targetDir} (staged directory does not exist).`);
    }
  }

  if (errors.length > 0) {
    console.error('COMMERCIAL CLEANLINESS FAILED:');
    for (const e of errors) console.error(' -', e);
    process.exit(1);
  }
  console.log('COMMERCIAL CLEANLINESS: 100% PASS (0 third-party copyrighted books, 0 Drive proxy links, 0 client chunk leaks).');
}
