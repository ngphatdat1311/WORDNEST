#!/usr/bin/env node
/**
 * WordNest Bespoke Editorial Book Cover Renderer (Zero API Quota · Pixel-Perfect Vietnamese)
 *
 * Renders a 360x480 (<25KB) luxury exam book cover to `public/exam-covers/<baseId>.jpg`.
 * Usage:
 *   node scripts/render-book-cover.mjs <baseId>
 *   Example: node scripts/render-book-cover.mjs toeic-ai-450-t2
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome/Chromium binary found.');
}

const PALETTES = {
  '450': [
    { bg1: '#C2410C', bg2: '#7C2D12', accent: '#FDBA74', pill: 'NỀN TẢNG A2+ · B1', range: '450–550' },
    { bg1: '#B45309', bg2: '#78350F', accent: '#FDE68A', pill: 'NỀN TẢNG A2+ · B1', range: '450–550' },
    { bg1: '#BE123C', bg2: '#881337', accent: '#FDA4AF', pill: 'NỀN TẢNG A2+ · B1', range: '450–550' },
  ],
  '600': [
    { bg1: '#1D4ED8', bg2: '#1E3A8A', accent: '#93C5FD', pill: 'TRUNG CẤP B1 · B1+', range: '600–700' },
    { bg1: '#0369A1', bg2: '#0C4A6E', accent: '#7DD3FC', pill: 'TRUNG CẤP B1 · B1+', range: '600–700' },
    { bg1: '#4338CA', bg2: '#312E81', accent: '#C7D2FE', pill: 'TRUNG CẤP B1 · B1+', range: '600–700' },
  ],
  '750': [
    { bg1: '#0F766E', bg2: '#134E4A', accent: '#5EEAD4', pill: 'KHÁ–GIỎI B2', range: '750–850' },
    { bg1: '#047857', bg2: '#064E3B', accent: '#6EE7B7', pill: 'KHÁ–GIỎI B2', range: '750–850' },
    { bg1: '#15803D', bg2: '#14532D', accent: '#86EFAC', pill: 'KHÁ–GIỎI B2', range: '750–850' },
  ],
  '850': [
    { bg1: '#1E293B', bg2: '#0F172A', accent: '#E5C068', pill: 'CHUYÊN SÂU C1', range: '850–990' },
    { bg1: '#3B0764', bg2: '#1E1B4B', accent: '#E9D5FF', pill: 'CHUYÊN SÂU C1', range: '850–990' },
    { bg1: '#27272A', bg2: '#09090B', accent: '#F5D08A', pill: 'CHUYÊN SÂU C1', range: '850–990' },
  ],
};

function buildHtml(levelKey, testNum) {
  const variants = PALETTES[levelKey];
  const p = variants[(testNum - 1) % variants.length];
  const motifType = testNum % 4;

  const motifSvg =
    motifType === 0
      ? `<circle cx="310" cy="70" r="115" fill="none" stroke="${p.accent}" stroke-opacity="0.18" stroke-width="1.5"/>
         <circle cx="310" cy="70" r="80" fill="none" stroke="${p.accent}" stroke-opacity="0.14" stroke-width="1"/>
         <circle cx="40" cy="430" r="110" fill="none" stroke="${p.accent}" stroke-opacity="0.14" stroke-width="1.5"/>`
      : motifType === 1
        ? `<path d="M-20 120 Q 180 40 380 130" fill="none" stroke="${p.accent}" stroke-opacity="0.22" stroke-width="1.5"/>
           <path d="M-20 145 Q 180 65 380 155" fill="none" stroke="${p.accent}" stroke-opacity="0.13" stroke-width="1"/>
           <path d="M-20 380 Q 190 320 380 400" fill="none" stroke="${p.accent}" stroke-opacity="0.18" stroke-width="1.5"/>`
        : motifType === 2
          ? `<polygon points="290,24 344,78 290,132 236,78" fill="none" stroke="${p.accent}" stroke-opacity="0.20" stroke-width="1.2"/>
             <polygon points="70,350 124,404 70,458 16,404" fill="none" stroke="${p.accent}" stroke-opacity="0.16" stroke-width="1.2"/>`
          : `<line x1="20" y1="88" x2="340" y2="88" stroke="${p.accent}" stroke-opacity="0.18" stroke-width="1"/>
             <line x1="20" y1="392" x2="340" y2="392" stroke="${p.accent}" stroke-opacity="0.18" stroke-width="1"/>
             <circle cx="180" cy="240" r="155" fill="none" stroke="${p.accent}" stroke-opacity="0.10" stroke-width="1"/>`;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 360px; height: 480px; overflow: hidden;
    font-family: 'Noto Sans', 'DejaVu Sans', system-ui, -apple-system, sans-serif;
    background: linear-gradient(155deg, ${p.bg1} 0%, ${p.bg2} 100%);
    color: #ffffff;
    position: relative;
  }
  .frame {
    position: absolute; inset: 16px;
    border: 1.5px solid rgba(255,255,255,0.22);
    border-radius: 10px;
    display: flex; flex-direction: column; justify-content: space-between;
    padding: 26px 24px 24px;
    z-index: 2;
  }
  .top {
    display: flex; flex-direction: column; align-items: center; gap: 10px;
  }
  .brand {
    font-size: 15px; font-weight: 800; letter-spacing: 5px;
    color: ${p.accent};
  }
  .pill {
    font-size: 10px; font-weight: 700; letter-spacing: 1.6px;
    padding: 4px 12px; border-radius: 999px;
    border: 1px solid rgba(255,255,255,0.26);
    background: rgba(0,0,0,0.16);
    color: rgba(255,255,255,0.92);
  }
  .center {
    text-align: center;
    display: flex; flex-direction: column; align-items: center; gap: 8px;
  }
  .kicker {
    font-size: 12px; font-weight: 700; letter-spacing: 3px;
    color: rgba(255,255,255,0.78);
  }
  .title {
    font-size: 46px; font-weight: 900; letter-spacing: -1px; line-height: 1.05;
    color: #ffffff;
    text-shadow: 0 4px 18px rgba(0,0,0,0.22);
  }
  .divider {
    width: 56px; height: 3px; border-radius: 2px;
    background: ${p.accent}; margin: 8px 0 6px;
  }
  .subtitle {
    font-size: 14px; font-weight: 700; letter-spacing: 1.8px;
    color: ${p.accent};
  }
  .bottom {
    display: flex; justify-content: space-between; align-items: center;
    border-top: 1px solid rgba(255,255,255,0.18);
    padding-top: 14px;
    font-size: 11px; font-weight: 600; color: rgba(255,255,255,0.82);
  }
  .badge-num {
    font-size: 12px; font-weight: 800;
    color: ${p.bg2}; background: ${p.accent};
    padding: 3px 10px; border-radius: 6px;
  }
</style>
</head>
<body>
  <svg width="360" height="480" viewBox="0 0 360 480" style="position:absolute;inset:0;z-index:1;">
    ${motifSvg}
  </svg>
  <div class="frame">
    <div class="top">
      <div class="brand">WORDNEST</div>
      <div class="pill">${p.pill}</div>
    </div>
    <div class="center">
      <div class="kicker">TOEIC THỰC CHIẾN</div>
      <div class="title">${p.range}</div>
      <div class="divider"></div>
      <div class="subtitle">BỘ ĐỀ THỰC CHIẾN · SỐ ${testNum}</div>
    </div>
    <div class="bottom">
      <span>200 CÂU · LC + RC</span>
      <span class="badge-num">BỘ #${testNum}</span>
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  const ids = process.argv.slice(2);
  if (ids.length === 0) {
    console.error('Usage: node scripts/render-book-cover.mjs <baseId> [baseId2 ...]');
    process.exit(1);
  }
  fs.mkdirSync(path.join(ROOT, 'public', 'exam-covers'), { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: findChrome() });
  const page = await browser.newPage({ viewport: { width: 360, height: 480 }, deviceScaleFactor: 1 });
  try {
    for (const baseId of ids) {
      const m = /^toeic-ai-(450|600|750|850)-t(\d+)$/.exec(baseId);
      if (!m) throw new Error(`Invalid baseId: ${baseId}`);
      await page.setContent(buildHtml(m[1], Number(m[2])), { waitUntil: 'load' });
      const outPath = path.join(ROOT, 'public', 'exam-covers', `${baseId}.jpg`);
      await page.screenshot({ path: outPath, type: 'jpeg', quality: 84 });
      const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
      console.log(`Rendered cover -> ${outPath} (${kb} KB)`);
    }
  } finally {
    await browser.close();
  }
}

main();
