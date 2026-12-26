#!/usr/bin/env node
/**
 * WordNest Cloudflare R2 Media Uploader (`media.wordnest.vn`)
 *
 * Uploads ONLY WordNest's exclusive commercial media (5 MP3 audio files,
 * 30 Part 1 photos, and 5 book covers) to a Cloudflare R2 bucket with:
 * - Safe Cache-Control (`max-age=86400, stale-while-revalidate=604800` for unhashed keys;
 *   `immutable` strictly for versioned/content-hashed keys)
 * - Bucket CORS configuration for `https://wordnest.vn`, `https://app.wordnest.vn`, and `http://localhost:3000`
 *   supporting HTTP Range 206 audio streaming
 * - 3x retry with exponential backoff on transient upload failures
 *
 * Prerequisites:
 *   1. Create R2 bucket (e.g. `wordnest-media`) in Cloudflare Dashboard.
 *   2. Bind custom domain `media.wordnest.vn` to that R2 bucket.
 *   3. Sign in once with `npx wrangler login`.
 *
 * Usage:
 *   node --experimental-strip-types scripts/upload-media-to-r2.mjs --dry-run
 *   R2_BUCKET=wordnest-media node --experimental-strip-types scripts/upload-media-to-r2.mjs --configure-cors
 *   R2_BUCKET=wordnest-media node --experimental-strip-types scripts/upload-media-to-r2.mjs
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

const R2_PREFIXES = ['exam-audio/', 'exam-images/', 'exam-covers/'];

export const R2_ALLOWED_CORS_ORIGINS = [
  'https://wordnest.vn',
  'https://app.wordnest.vn',
  'http://localhost:3000',
];

export const R2_DEFAULT_CACHE_CONTROL = 'public, max-age=86400, stale-while-revalidate=604800';
export const R2_IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

const VERSIONED_OR_HASHED_KEY_RE =
  /(?:^|\/)v\d+\/|(?:[.-][a-f0-9]{8,})\.[a-z0-9]{2,5}$/i;

function guessContentType(relPath) {
  const lower = relPath.toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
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

async function runCli() {
  const dryRun = process.argv.includes('--dry-run');
  const corsOnly = process.argv.includes('--configure-cors');
  const skipCors = process.argv.includes('--skip-cors');
  const bucket = (process.env.R2_BUCKET || 'wordnest-media').trim();

  if (corsOnly) {
    configureR2BucketCors(bucket, { dryRun });
    console.log(dryRun ? 'CORS dry-run complete.' : `CORS configured on R2 bucket "${bucket}".`);
    return;
  }

  const files = listR2CommercialMediaFiles();
  const totalMb = (files.reduce((acc, f) => acc + f.sizeBytes, 0) / (1024 * 1024)).toFixed(2);

  console.log(
    `WordNest R2 Media Sync -> bucket "${bucket}" (${files.length} exclusive files, ${totalMb} MB)`
  );

  if (!skipCors) {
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

  console.log(
    dryRun
      ? 'Dry-run complete. Set R2_BUCKET=wordnest-media and run without --dry-run to upload.'
      : `Done! Set NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.vn in your production environment.`
  );
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli().catch((err) => {
    console.error('[upload-media-to-r2] Failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}
