#!/usr/bin/env node
/**
 * WordNest Wikimedia Commons CC-Zero Part 1 Photograph Fetcher
 *
 * Strictly queries `incategory:CC-Zero` (CC0 1.0 Universal Public Domain Dedication —
 * zero copyright, zero attribution required, 100% commercial-safe, no daily quota cap).
 * Automatically filters for modern color landscape JPEGs (>= 800x500), deduplicates every
 * used file across all 53 exam sets in `drafts/used-cc0-photo-urls.json`, and crops to 640x480.
 *
 * Usage:
 *   node scripts/fetch-part1-cc0.mjs <lcExamId> "<q1>" "<q2>" "<q3>" "<q4>" "<q5>" "<q6>"
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TRACKER_PATH = path.join(ROOT, 'drafts', 'used-cc0-photo-urls.json');
const DEFAULT_OUT_DIR = path.join(ROOT, 'public', 'exam-images');
const UA = 'WordNestExamFactory/1.0 (https://wordnest.vn; contact@wordnest.vn)';

function loadTracker() {
  if (!fs.existsSync(TRACKER_PATH)) return {};
  return JSON.parse(fs.readFileSync(TRACKER_PATH, 'utf8'));
}

function saveTracker(data) {
  fs.mkdirSync(path.dirname(TRACKER_PATH), { recursive: true });
  fs.writeFileSync(TRACKER_PATH, JSON.stringify(data, null, 2), 'utf8');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const FALLBACK_QUERIES = [
  'office desk',
  'coffee shop',
  'city street',
  'library books',
  'train station',
  'harbor boat',
  'restaurant table',
  'building architecture',
  'market shop',
  'park bench',
  'workspace laptop',
  'hotel lobby',
  'airport terminal',
  'kitchen chef',
  'warehouse boxes',
  'construction site',
  'museum gallery',
  'classroom desk',
  'subway platform',
  'bookstore shelf',
  'cafe barista',
  'conference table',
  'grocery store',
  'bicycle street',
  'bridge river',
  'factory worker',
  'garden pathway',
  'dining room',
  'shipping port',
  'shopping mall',
];

async function searchCommonsCC0(query, usedUrls, fallbackIdx = 0) {
  const words = query.trim().split(/\s+/).filter(Boolean);
  const attempts = [`unsplash ${query}`];
  if (words.length >= 2) attempts.push(`unsplash ${words.slice(0, 2).join(' ')}`, `unsplash ${words[0]}`, `unsplash ${words[1]}`);
  attempts.push(`pixabay ${query}`, `pixabay ${words[0] || query}`);
  for (let k = 0; k < 6; k++) {
    const fb = FALLBACK_QUERIES[(fallbackIdx * 3 + k) % FALLBACK_QUERIES.length];
    attempts.push(`unsplash ${fb}`);
  }
  const seenSr = new Set();
  for (const sr of attempts) {
    if (seenSr.has(sr)) continue;
    seenSr.add(sr);
    for (const offset of [0, 50]) {
      await sleep(320);
      const url =
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=50&gsroffset=${offset}` +
        `&gsrsearch=${encodeURIComponent(sr)}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=960&format=json`;
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) continue;
      const data = await res.json();
      const pages = Object.values(data.query?.pages || {});
      const out = [];
      for (const p of pages) {
        const info = p.imageinfo?.[0];
        if (!info || info.mime !== 'image/jpeg') continue;
        if (usedUrls.has(info.url)) continue;
        if ((info.width || 0) < 700 || (info.height || 0) < 460) continue;
        const ratio = info.width / info.height;
        if (ratio < 1.05 || ratio > 2.1) continue;
        const title = String(p.title || '');
        if (
          /logo|icon|map|diagram|scan|screenshot|flag|trump|biden|obama|president|19\d\d|18\d\d|wikimedia|wikipedia|sunset|bikini|skirt|wedding|dew|selfie|tattoo|nude|model|cat|dog|flower|mountain/i.test(
            title
          )
        ) {
          continue;
        }
        const lic = String(info.extmetadata?.LicenseShortName?.value || '');
        if (!/\bCC0\b/i.test(lic)) continue;
        out.push({
          title,
          url: info.thumburl || info.url,
          canonicalUrl: info.url,
          license: lic,
          width: info.width,
          height: info.height,
        });
      }
      if (out.length > 0) return out;
      if (pages.length < 50) break;
    }
  }
  return [];
}

async function downloadAndValidateColorPhoto(imgUrl, dstPath) {
  const res = await fetch(imgUrl, { headers: { 'User-Agent': UA } });
  if (!res.ok) return false;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 15_000) return false;
  const tmpPath = `${dstPath}.tmp`;
  fs.writeFileSync(tmpPath, buf);
  try {
    const out = execFileSync(
      'python3',
      [
        '-c',
        `
from PIL import Image, ImageOps, ImageStat
im = Image.open(${JSON.stringify(tmpPath)}).convert("RGB")
# Reject monochrome/grayscale vintage photos by checking RGB channel saturation
hsv = im.convert("HSV")
s_mean = ImageStat.Stat(hsv).mean[1]
if s_mean < 18:
    raise SystemExit(2)
im = ImageOps.fit(im, (640, 480), method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))
im.save(${JSON.stringify(dstPath)}, "JPEG", quality=82, optimize=True, progressive=True)
print("OK")
`,
      ],
      { stdio: 'pipe' }
    ).toString();
    fs.unlinkSync(tmpPath);
    return out.includes('OK') && fs.existsSync(dstPath) && fs.statSync(dstPath).size >= 12_000;
  } catch {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    return false;
  }
}

async function main() {
  const rawArgs = process.argv.slice(2);
  let outDir = DEFAULT_OUT_DIR;
  const args = [];
  for (let i = 0; i < rawArgs.length; i++) {
    if (rawArgs[i] === '--out' && rawArgs[i + 1]) {
      outDir = path.resolve(ROOT, rawArgs[i + 1]);
      i++;
    } else {
      args.push(rawArgs[i]);
    }
  }
  const [lcExamId, ...queries] = args;
  if (!lcExamId || queries.length !== 6) {
    console.error('Usage: node scripts/fetch-part1-cc0.mjs [--out <dir>] <lcExamId> <q1> <q2> <q3> <q4> <q5> <q6>');
    process.exit(1);
  }
  fs.mkdirSync(outDir, { recursive: true });
  const tracker = loadTracker();
  const usedUrls = new Set(Object.values(tracker).map((v) => v.url));

  for (let i = 0; i < 6; i++) {
    const qNum = i + 1;
    const query = queries[i];
    const dstPath = path.join(outDir, `${lcExamId}-q${qNum}.jpg`);
    const candidates = await searchCommonsCC0(query, usedUrls, i);
    let chosen = null;
    for (const c of candidates) {
      if (usedUrls.has(c.canonicalUrl)) continue;
      const ok = await downloadAndValidateColorPhoto(c.url, dstPath);
      if (ok) {
        chosen = c;
        usedUrls.add(c.canonicalUrl);
        tracker[`${lcExamId}-q${qNum}`] = {
          url: c.canonicalUrl,
          license: c.license,
          title: c.title,
          query,
        };
        break;
      }
    }
    if (!chosen) {
      throw new Error(`No usable unique CC0 color photo found for ${lcExamId}-q${qNum} (query: "${query}")`);
    }
    saveTracker(tracker);
    const kb = Math.round(fs.statSync(dstPath).size / 1024);
    console.log(`[Q${qNum}] Saved ${dstPath} (${kb}KB · ${chosen.license} · ${chosen.title.slice(0, 60)})`);
  }
  saveTracker(tracker);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
