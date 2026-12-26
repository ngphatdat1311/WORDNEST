#!/usr/bin/env node
/**
 * WordNest Cloudflare R2 Media Uploader (`media.wordnest.vn`)
 *
 * Uploads ONLY WordNest's exclusive commercial media (5 MP3 audio files,
 * 30 Part 1 photos, and 5 book covers) to a Cloudflare R2 bucket with
 * immutable cache headers and clean Content-Type.
 *
 * Prerequisites:
 *   1. Create R2 bucket (e.g. `wordnest-media`) in Cloudflare Dashboard.
 *   2. Bind custom domain `media.wordnest.vn` to that R2 bucket.
 *   3. Sign in once with `npx wrangler login`.
 *
 * Usage:
 *   node --experimental-strip-types scripts/upload-media-to-r2.mjs --dry-run
 *   R2_BUCKET=wordnest-media node --experimental-strip-types scripts/upload-media-to-r2.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collectCommercialAllowedRelativePaths } from './verify-commercial-clean.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

const R2_PREFIXES = ['exam-audio/', 'exam-images/', 'exam-covers/'];

function guessContentType(relPath) {
  const lower = relPath.toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'application/octet-stream';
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
    });
  }
  return files;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const dryRun = process.argv.includes('--dry-run');
  const bucket = (process.env.R2_BUCKET || 'wordnest-media').trim();
  const files = listR2CommercialMediaFiles();
  const totalMb = (files.reduce((acc, f) => acc + f.sizeBytes, 0) / (1024 * 1024)).toFixed(2);

  console.log(`WordNest R2 Media Sync -> bucket "${bucket}" (${files.length} exclusive files, ${totalMb} MB)`);

  for (const f of files) {
    if (dryRun) {
      console.log(`  [DRY-RUN] PUT r2://${bucket}/${f.key} (${f.contentType}, ${(f.sizeBytes / 1024).toFixed(1)} KB)`);
      continue;
    }
    console.log(`  Uploading ${f.key} (${(f.sizeBytes / 1024).toFixed(1)} KB)...`);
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
        'public, max-age=31536000, immutable',
        '--remote',
      ],
      { stdio: 'inherit' }
    );
  }

  console.log(
    dryRun
      ? 'Dry-run complete. Set R2_BUCKET=wordnest-media and run without --dry-run to upload.'
      : `Done! Set NEXT_PUBLIC_MEDIA_BASE_URL=https://media.wordnest.vn in your production environment.`
  );
}
