#!/usr/bin/env node
/**
 * WordNest Cloudflare R2 Media & Private Paid Asset Uploader
 *
 * Supports 3 upload targets via `--target <public|private|all>` (default: `public`):
 *
 * 1. `--target public` -> `R2_BUCKET` (default `wordnest-media`, bound to `media.wordnest.io.vn`):
 *    Uploads ONLY WordNest's public commercial media (12 book covers + 1 free TOEIC 450 T1 LC MP3
 *    + 6 free Part 1 photos = 19 files, ~13.58 MB) with:
 *    - Safe Cache-Control (`max-age=86400, stale-while-revalidate=604800` for unhashed keys;
 *      `public, max-age=31536000, immutable` for versioned/content-hashed keys)
 *    - Bucket CORS configuration for `https://wordnest.vn`, `https://app.wordnest.vn`, and `http://localhost:3000`
 *      supporting HTTP Range 206 audio streaming
 *
 * 2. `--target private` -> `R2_PRIVATE_BUCKET` (default `wordnest-exam-assets-private`, bound to Worker `EXAM_ASSETS`):
 *    Uploads ALL 160 paid server-only exam assets from `src/server-data/exam-assets/`
 *    (`exam-audio/`, `exam-images/`, `exams-latex/`, `exams-transcripts/`, `audio/` — ~186 MB)
 *    preserving exact object keys matching `cloudflare/d1-worker/src/asset-routes.ts` with
 *    `Cache-Control: private, no-store, max-age=0` (and ZERO public CORS rules).
 *
 * 3. `--target all` -> Runs BOTH public (`wordnest-media`) and private (`wordnest-exam-assets-private`) syncs.
 *
 * Prerequisites:
 *   1. Create public R2 bucket `wordnest-media` (bind `media.wordnest.io.vn`) & private bucket `wordnest-exam-assets-private`.
 *   2. Enable `[[r2_buckets]]` binding `EXAM_ASSETS` in `cloudflare/d1-worker/wrangler.toml`.
 *   3. Sign in once with `npx wrangler login`.
 *
 * Usage:
 *   npm run upload:r2 -- --dry-run
 *   npm run upload:r2:private -- --dry-run
 *   npm run upload:r2:all -- --dry-run
 *   R2_BUCKET=wordnest-media npm run upload:r2 -- --configure-cors
 *   R2_BUCKET=wordnest-media R2_PRIVATE_BUCKET=wordnest-exam-assets-private npm run upload:r2:all
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collectCommercialAllowedRelativePaths } from './verify-commercial-clean.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const PRIVATE_ASSETS_DIR = path.join(ROOT, 'src', 'server-data', 'exam-assets');

const R2_PREFIXES = ['exam-audio/', 'exam-images/', 'exam-covers/'];
export const R2_PRIVATE_ASSET_DIRS = [
  'exam-audio',
  'exam-images',
  'exams-latex',
  'exams-transcripts',
  'audio',
];

export const R2_ALLOWED_CORS_ORIGINS = [
  'https://wordnest.io.vn',
  'https://www.wordnest.io.vn',
  'https://staging.wordnest.io.vn',
  'https://wordnest.vn',
  'https://app.wordnest.vn',
  'http://localhost:3000',
];

export const R2_DEFAULT_CACHE_CONTROL = 'public, max-age=86400, stale-while-revalidate=604800';
export const R2_IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';
export const R2_PRIVATE_CACHE_CONTROL = 'private, no-store, max-age=0';

const VERSIONED_OR_HASHED_KEY_RE =
  /(?:^|\/)v\d+\/|(?:[.-][a-f0-9]{8,})\.[a-z0-9]{2,5}$/i;

function guessContentType(relPath) {
  const lower = relPath.toLowerCase();
  if (lower.endsWith('.tex')) return 'text/plain; charset=utf-8';
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return 'application/octet-stream';
}

export function resolveCacheControlForKey(key) {
  const cleanKey = String(key || '').trim();
  if (VERSIONED_OR_HASHED_KEY_RE.test(cleanKey)) {
    return R2_IMMUTABLE_CACHE_CONTROL;
  }
  return R2_DEFAULT_CACHE_CONTROL;
}

export function buildR2CorsConfig(allowedOrigins = R2_ALLOWED_CORS_ORIGINS) {
  return {
    rules: [
      {
        allowed: {
          origins: [...allowedOrigins],
          methods: ['GET', 'HEAD'],
          headers: ['Range', 'If-None-Match', 'If-Modified-Since'],
        },
        exposeHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'ETag'],
        maxAgeSeconds: 86400,
      },
    ],
  };
}

export function listR2CommercialMediaFiles() {
  const allowed = collectCommercialAllowedRelativePaths();
  const files = [];
  for (const rel of Array.from(allowed).sort()) {
    if (!R2_PREFIXES.some((p) => rel.startsWith(p))) continue;
    const absPath = path.join(PUBLIC_DIR, rel);
    if (!fs.existsSync(absPath)) continue;
    files.push({
      key: rel,
      absPath,
      sizeBytes: fs.statSync(absPath).size,
      contentType: guessContentType(rel),
      cacheControl: resolveCacheControlForKey(rel),
    });
  }
  return files;
}

function collectFilesRecursive(baseDir, relPrefix) {
  const entries = fs.readdirSync(baseDir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const absPath = path.join(baseDir, entry.name);
    const relKey = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(absPath, relKey));
    } else if (entry.isFile()) {
      results.push({
        key: relKey.replace(/\\/g, '/'),
        absPath,
        sizeBytes: fs.statSync(absPath).size,
        contentType: guessContentType(relKey),
        cacheControl: R2_PRIVATE_CACHE_CONTROL,
      });
    }
  }
  return results;
}

export function listR2PrivateExamAssetFiles(rootDir = PRIVATE_ASSETS_DIR) {
  const files = [];
  for (const dirName of R2_PRIVATE_ASSET_DIRS) {
    const absDir = path.join(rootDir, dirName);
    if (!fs.existsSync(absDir)) continue;
    files.push(...collectFilesRecursive(absDir, dirName));
  }
  return files.sort((a, b) => a.key.localeCompare(b.key));
}

export function parseR2UploadTarget(argv = process.argv.slice(2)) {
  let raw = 'public';
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--target' && argv[i + 1]) {
      raw = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--target=')) {
      raw = arg.slice('--target='.length);
    }
  }
  const normalized = String(raw || '').trim().toLowerCase();
  if (normalized === 'public' || normalized === 'private' || normalized === 'all') {
    return normalized;
  }
  throw new Error(
    `Invalid --target "${raw}". Expected one of: public, private, all.`
  );
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function uploadWithRetry(
  operation,
  { maxAttempts = 3, baseDelayMs = 500, sleepFn = defaultSleep, onRetry } = {}
) {
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation(attempt);
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts) break;
      const delayMs = baseDelayMs * 2 ** (attempt - 1);
      if (typeof onRetry === 'function') {
        onRetry({ attempt, maxAttempts, delayMs, error: err });
      }
      await sleepFn(delayMs);
    }
  }
  throw lastError;
}

export function configureR2BucketCors(
  bucket,
  { dryRun = false, execFn = execFileSync, allowedOrigins = R2_ALLOWED_CORS_ORIGINS } = {}
) {
  const corsConfig = buildR2CorsConfig(allowedOrigins);
  if (dryRun) {
    console.log(
      `  [DRY-RUN] CORS SET r2://${bucket} origins=[${allowedOrigins.join(', ')}] methods=[GET, HEAD] expose=[Content-Range, Accept-Ranges, Content-Length]`
    );
    return corsConfig;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordnest-r2-cors-'));
  const tmpFile = path.join(tmpDir, 'cors.json');
  try {
    fs.writeFileSync(tmpFile, JSON.stringify(corsConfig, null, 2), 'utf8');
    console.log(`  Configuring CORS for R2 bucket "${bucket}"...`);
    execFn('npx', ['wrangler', 'r2', 'bucket', 'cors', 'set', bucket, '--file', tmpFile], {
      stdio: 'inherit',
    });
    return corsConfig;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function syncFilesToBucket({ bucket, files, label, dryRun, configureCors }) {
  const totalMb = (files.reduce((acc, f) => acc + f.sizeBytes, 0) / (1024 * 1024)).toFixed(2);
  console.log(
    `WordNest R2 ${label} Sync -> bucket "${bucket}" (${files.length} files, ${totalMb} MB)`
  );

  if (configureCors) {
    configureR2BucketCors(bucket, { dryRun });
  }

  for (const f of files) {
    const cacheControl = f.cacheControl || resolveCacheControlForKey(f.key);
    if (dryRun) {
      console.log(
        `  [DRY-RUN] PUT r2://${bucket}/${f.key} (${f.contentType}, ${(f.sizeBytes / 1024).toFixed(1)} KB, Cache-Control: ${cacheControl})`
      );
      continue;
    }
    console.log(`  Uploading ${f.key} (${(f.sizeBytes / 1024).toFixed(1)} KB)...`);
    await uploadWithRetry(
      () => {
        execFileSync(
          'npx',
          [
            'wrangler',
            'r2',
            'object',
            'put',
            `${bucket}/${f.key}`,
            '--file',
            f.absPath,
            '--content-type',
            f.contentType,
            '--cache-control',
            cacheControl,
            '--remote',
          ],
          { stdio: 'inherit' }
        );
      },
      {
        maxAttempts: 3,
        baseDelayMs: 500,
        onRetry: ({ attempt, maxAttempts, delayMs, error }) => {
          console.warn(
            `    Retry ${attempt}/${maxAttempts - 1} for ${f.key} after ${delayMs}ms (${error instanceof Error ? error.message : String(error)})`
          );
        },
      }
    );
  }
}

async function runCli() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const corsOnly = args.includes('--configure-cors');
  const skipCors = args.includes('--skip-cors');
  const target = parseR2UploadTarget(args);
  const publicBucket = (process.env.R2_BUCKET || 'wordnest-media').trim();
  const privateBucket = (
    process.env.R2_PRIVATE_BUCKET || 'wordnest-exam-assets-private'
  ).trim();

  if (corsOnly) {
    configureR2BucketCors(publicBucket, { dryRun });
    console.log(
      dryRun
        ? 'CORS dry-run complete.'
        : `CORS configured on public R2 bucket "${publicBucket}".`
    );
    return;
  }

  if (target === 'public' || target === 'all') {
    const publicFiles = listR2CommercialMediaFiles();
    await syncFilesToBucket({
      bucket: publicBucket,
      files: publicFiles,
      label: 'Public Media',
      dryRun,
      configureCors: !skipCors,
    });
  }

  if (target === 'private' || target === 'all') {
    const privateFiles = listR2PrivateExamAssetFiles();
    if (privateFiles.length === 0) {
      throw new Error(
        `No private exam assets found in ${PRIVATE_ASSETS_DIR}. Expected 160 paid files.`
      );
    }
    await syncFilesToBucket({
      bucket: privateBucket,
      files: privateFiles,
      label: 'Private Paid Exam Assets',
      dryRun,
      configureCors: false,
    });
  }

  if (dryRun) {
    console.log(
      `Dry-run complete (target=${target}). Remove --dry-run to upload to Cloudflare R2.`
    );
  } else if (target === 'private') {
    console.log(
      `Done! Private bucket "${privateBucket}" synced. Ensure [[r2_buckets]] binding = "EXAM_ASSETS" is enabled in cloudflare/d1-worker/wrangler.toml.`
    );
  } else if (target === 'all') {
    console.log(
      `Done! Synced public bucket "${publicBucket}" (NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.io.vn) & private bucket "${privateBucket}" (EXAM_ASSETS).`
    );
  } else {
    console.log(
      `Done! Set NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.io.vn in your production environment.`
    );
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli().catch((err) => {
    console.error('[upload-media-to-r2] Failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}
