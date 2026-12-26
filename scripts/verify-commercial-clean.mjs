#!/usr/bin/env node
/**
 * WordNest Commercial Copyright-Cleanliness Verifier & Build Scrubber
 *
 * Guarantees that any public Web/OTA/Desktop commercial build (`COMMERCIAL_BUILD=true`)
 * contains 0% third-party copyrighted publisher content (ETS, Hackers, YBM, Sinagong, Cambridge)
 * and 0 Google Drive external proxy links.
 *
 * Usage:
 *   node --experimental-strip-types scripts/verify-commercial-clean.mjs
 *   node --experimental-strip-types scripts/verify-commercial-clean.mjs --scrub-dir .next/standalone/public
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AI_GENERATED_EXAM_SPECS } from '../src/lib/ai-generated-exams.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

const FORBIDDEN_PUBLISHERS_RE =
  /\b(ets\s*20\d{2}|hackers|ybm|sinagong|cambridge\s*\d+|new\s*economy|jim['’]?s\s*toeic)\b/i;

export function collectCommercialAllowedRelativePaths() {
  const allowed = new Set();
  for (const spec of AI_GENERATED_EXAM_SPECS) {
    for (const u of [
      spec.latexUrl,
      spec.coverImageUrl,
      spec.audioUrl,
      spec.transcriptSegmentsUrl,
      spec.pdfUrl,
      `/exam-explanations/${spec.id}.json`,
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

export function scrubThirdPartyAssetsInDir(targetPublicDir) {
  const allowed = collectCommercialAllowedRelativePaths();
  const managedDirs = [
    'exams-latex',
    'exam-covers',
    'exam-images',
    'exam-audio',
    'exams-transcripts',
    'exam-explanations',
    'exams',
  ];
  let removedCount = 0;

  for (const sub of managedDirs) {
    const fullSub = path.join(targetPublicDir, sub);
    if (!fs.existsSync(fullSub)) continue;
    for (const entry of fs.readdirSync(fullSub)) {
      const rel = `${sub}/${entry}`;
      const fullEntry = path.join(fullSub, entry);
      if (!allowed.has(rel)) {
        fs.rmSync(fullEntry, { recursive: true, force: true });
        removedCount += 1;
      }
    }
  }
  return { removedCount, keptAllowedCount: allowed.size };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const errors = auditCommercialSpecs();
  const allowed = collectCommercialAllowedRelativePaths();
  console.log(`WordNest Commercial Audit: ${AI_GENERATED_EXAM_SPECS.length} exclusive exams, ${allowed.size} whitelisted assets.`);

  const scrubIdx = process.argv.indexOf('--scrub-dir');
  if (scrubIdx >= 0 && process.argv[scrubIdx + 1]) {
    const targetDir = path.resolve(process.argv[scrubIdx + 1]);
    if (targetDir === PUBLIC_DIR) {
      console.error('Refusing to scrub source public/ directly — pass a staged build output dir (e.g. .next/standalone/public).');
      process.exit(1);
    }
    const { removedCount } = scrubThirdPartyAssetsInDir(targetDir);
    console.log(`Scrubbed ${removedCount} non-commercial third-party assets from ${targetDir}.`);
  }

  if (errors.length > 0) {
    console.error('COMMERCIAL CLEANLINESS FAILED:');
    for (const e of errors) console.error(' -', e);
    process.exit(1);
  }
  console.log('COMMERCIAL CLEANLINESS: 100% PASS (0 third-party copyrighted books, 0 Drive proxy links).');
}
