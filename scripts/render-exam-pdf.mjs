#!/usr/bin/env node
/**
 * WordNest Academic Exam PDF Exporter (for Admin Review & Print Preview)
 *
 * Usage:
 *   node --experimental-strip-types scripts/render-exam-pdf.mjs <input.tex> <output.pdf> [--answers-json=path]
 *
 * Parses a WordNest LaTeX (.tex) exam with the exact production parser (src/lib/latex-exam.ts),
 * embeds Part 1 photographs / graphics directly as data URIs, renders crisp ETS-style Academic Paper HTML,
 * and exports a print-ready PDF using Playwright Chromium.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { parseLatexExamDocument } from '../src/lib/latex-exam.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome/Chromium binary found for PDF export.');
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveImgDataUri(src) {
  if (!src) return '';
  if (src.startsWith('data:') || src.startsWith('https://')) return src;
  const rel = src.replace(/^\/+/, '');
  const full = path.join(PUBLIC_DIR, rel);
  if (!fs.existsSync(full)) return '';
  const ext = path.extname(full).toLowerCase();
  const mime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const b64 = fs.readFileSync(full).toString('base64');
  return `data:${mime};base64,${b64}`;
}

function renderInlinesHtml(nodes) {
  return nodes
    .map((n) => {
      if (n.kind === 'text') return escHtml(n.value).replace(/\n/g, '<br/>');
      if (n.kind === 'bold') return `<strong>${renderInlinesHtml(n.children)}</strong>`;
      if (n.kind === 'italic') return `<em>${renderInlinesHtml(n.children)}</em>`;
      if (n.kind === 'underline') return `<span class="u">${renderInlinesHtml(n.children)}</span>`;
      if (n.kind === 'math') return `<span class="math">${escHtml(n.value)}</span>`;
      if (n.kind === 'blank') {
        const badge = n.number ? `<span class="blank-num">${escHtml(n.number)}</span>` : '';
        return `<span class="blank">${badge}<span class="blank-line"></span></span>`;
      }
      if (n.kind === 'image') {
        const dataUri = resolveImgDataUri(n.src);
        if (!dataUri) return `<div class="missing-img">[Missing image: ${escHtml(n.src)}]</div>`;
        return `<figure class="exam-fig"><img src="${dataUri}" alt="${escHtml(n.caption || 'Photograph')}" />${
          n.caption ? `<figcaption>${escHtml(n.caption)}</figcaption>` : ''
        }</figure>`;
      }
      return '';
    })
    .join('');
}

function renderBlocksHtml(blocks) {
  return blocks
    .map((b) => {
      if (b.kind === 'title') {
        return `<header class="paper-header">
          ${b.badge ? `<div class="paper-badge">${escHtml(b.badge)} · WORDNEST ACADEMIC PAPER</div>` : ''}
          <h1>${escHtml(b.title)}</h1>
          ${b.subtitle ? `<p class="paper-sub">${escHtml(b.subtitle)}</p>` : ''}
        </header>`;
      }
      if (b.kind === 'section') {
        return `<h2 class="sec-h">${escHtml(b.text)}</h2>`;
      }
      if (b.kind === 'subsection') {
        return `<h3 class="subsec-h">${escHtml(b.text)}</h3>`;
      }
      if (b.kind === 'rule') {
        return `<hr class="paper-hr" />`;
      }
      if (b.kind === 'image') {
        const dataUri = resolveImgDataUri(b.src);
        if (!dataUri) return `<div class="missing-img">[Missing image: ${escHtml(b.src)}]</div>`;
        return `<figure class="exam-fig"><img src="${dataUri}" alt="${escHtml(b.caption || 'Graphic')}" />${
          b.caption ? `<figcaption>${escHtml(b.caption)}</figcaption>` : ''
        }</figure>`;
      }
      if (b.kind === 'box') {
        return `<section class="exam-box">
          ${b.title ? `<div class="exam-box-title">${escHtml(b.title)}</div>` : ''}
          <div class="exam-box-body">${renderBlocksHtml(b.body)}</div>
        </section>`;
      }
      if (b.kind === 'center') {
        return `<div class="center-line">${renderInlinesHtml(b.inlines)}</div>`;
      }
      if (b.kind === 'table') {
        const tableRows =
          b.tableRows ||
          b.rows.map((row) => row.map((inlines) => ({ inlines, colSpan: 1, align: 'left' })));
        const rowsHtml = tableRows
          .map(
            (row, rIdx) =>
              `<tr>${row
                .map((cell) => {
                  const spanAttr = cell.colSpan && cell.colSpan > 1 ? ` colspan="${cell.colSpan}"` : '';
                  const alignStyle =
                    cell.align === 'center'
                      ? ' style="text-align:center"'
                      : cell.align === 'right'
                        ? ' style="text-align:right"'
                        : '';
                  return rIdx === 0
                    ? `<th${spanAttr}${alignStyle}>${renderInlinesHtml(cell.inlines)}</th>`
                    : `<td${spanAttr}${alignStyle}>${renderInlinesHtml(cell.inlines)}</td>`;
                })
                .join('')}</tr>`
          )
          .join('');
        return `<table class="exam-table"><tbody>${rowsHtml}</tbody></table>`;
      }
      if (b.kind === 'paragraph') {
        return `<p class="para">${renderInlinesHtml(b.inlines)}</p>`;
      }
      if (b.kind === 'list') {
        const itemsHtml = b.items
          .map(
            (it) =>
              `<div class="q-item"><span class="q-label">${escHtml(it.label || '•')}</span><div class="q-body">${renderInlinesHtml(it.inlines)}</div></div>`
          )
          .join('');
        return `<div class="q-list">${itemsHtml}</div>`;
      }
      return '';
    })
    .join('\n');
}

function buildAnswerKeySection(answersObj) {
  const entries = Object.entries(answersObj)
    .map(([k, v]) => [Number(k), String(v).trim().toUpperCase()])
    .filter(([n, v]) => Number.isFinite(n) && /^[A-D]$/.test(v))
    .sort((a, b) => a[0] - b[0]);
  if (entries.length === 0) return '';

  const dist = { A: 0, B: 0, C: 0, D: 0 };
  for (const [, v] of entries) dist[v] = (dist[v] || 0) + 1;

  const cells = entries
    .map(([n, v]) => `<div class="ak-cell"><strong>${n}.</strong> ${v}</div>`)
    .join('');

  return `<div class="page-break"></div>
  <section class="ak-section">
    <h2 class="sec-h">ADMIN REVIEW · OFFICIAL ANSWER KEY (${entries.length} QUESTIONS)</h2>
    <p class="para">
      Distribution check —
      <strong>A:</strong> ${dist.A} (${Math.round((dist.A / entries.length) * 100)}%) ·
      <strong>B:</strong> ${dist.B} (${Math.round((dist.B / entries.length) * 100)}%) ·
      <strong>C:</strong> ${dist.C} (${Math.round((dist.C / entries.length) * 100)}%) ·
      <strong>D:</strong> ${dist.D} (${Math.round((dist.D / entries.length) * 100)}%)
    </p>
    <div class="ak-grid">${cells}</div>
  </section>`;
}

async function main() {
  const args = process.argv.slice(2);
  const posArgs = args.filter((a) => !a.startsWith('--'));
  const answersFlag = args.find((a) => a.startsWith('--answers-json='));

  if (posArgs.length < 2) {
    console.error(
      'Usage: node --experimental-strip-types scripts/render-exam-pdf.mjs <input.tex> <output.pdf> [--answers-json=path]'
    );
    process.exit(1);
  }

  const inputTexPath = path.resolve(posArgs[0]);
  const outputPdfPath = path.resolve(posArgs[1]);
  if (!fs.existsSync(inputTexPath)) {
    throw new Error(`Input .tex file not found: ${inputTexPath}`);
  }

  const tex = fs.readFileSync(inputTexPath, 'utf8');
  const blocks = parseLatexExamDocument(tex);
  let answerKeyHtml = '';
  if (answersFlag) {
    const akPath = path.resolve(answersFlag.slice('--answers-json='.length));
    if (fs.existsSync(akPath)) {
      const rawAk = JSON.parse(fs.readFileSync(akPath, 'utf8'));
      answerKeyHtml = buildAnswerKeySection(rawAk.answers || rawAk);
    }
  }

  const titleNode = blocks.find((b) => b.kind === 'title');
  const docTitle = titleNode && titleNode.kind === 'title' ? titleNode.title : path.basename(inputTexPath);

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escHtml(docTitle)}</title>
<style>
  @page { size: A4; margin: 16mm 15mm 18mm 15mm; }
  * { box-sizing: border-box; }
  body {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 10.5pt;
    line-height: 1.5;
    color: #171717;
    margin: 0;
  }
  .paper-header {
    text-align: center;
    border-bottom: 2px solid #171717;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .paper-badge {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #525252;
    text-transform: uppercase;
  }
  .paper-header h1 {
    font-size: 16pt;
    margin: 4px 0 3px;
    line-height: 1.25;
  }
  .paper-sub {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 8.5pt;
    color: #525252;
    margin: 0;
  }
  .sec-h {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 11pt;
    font-weight: 800;
    letter-spacing: 0.04em;
    border-bottom: 1.5px solid #262626;
    padding-bottom: 3px;
    margin: 18px 0 8px;
    page-break-after: avoid;
  }
  .subsec-h {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 9.8pt;
    font-weight: 700;
    margin: 12px 0 6px;
    page-break-after: avoid;
  }
  .exam-box {
    border: 1px solid #404040;
    border-radius: 6px;
    padding: 10px 12px;
    margin: 10px 0 12px;
    background: #fafafa;
    page-break-inside: avoid;
  }
  .exam-box-title {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 9pt;
    font-weight: 700;
    border-bottom: 1px solid #d4d4d4;
    padding-bottom: 4px;
    margin-bottom: 6px;
    color: #171717;
  }
  .para { margin: 0 0 6px; }
  .center-line { text-align: center; font-weight: 600; margin: 6px 0; }
  .paper-hr { border: 0; border-top: 1px dashed #a3a3a3; margin: 14px 0; }
  .q-list { margin: 6px 0 10px; }
  .q-item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 9px;
    page-break-inside: avoid;
  }
  .q-label {
    font-family: system-ui, -apple-system, sans-serif;
    font-weight: 700;
    min-width: 28px;
    flex-shrink: 0;
  }
  .q-body { flex: 1; }
  .u { text-decoration: underline; text-underline-offset: 2px; }
  .blank { display: inline-flex; align-items: baseline; gap: 3px; margin: 0 2px; }
  .blank-num {
    font-family: system-ui, sans-serif;
    font-size: 8pt;
    font-weight: 700;
    padding: 0 4px;
    border: 1px solid #737373;
    border-radius: 3px;
    background: #f5f5f5;
  }
  .blank-line {
    display: inline-block;
    width: 48px;
    border-bottom: 1.5px solid #171717;
  }
  .exam-fig {
    margin: 8px auto;
    text-align: center;
    page-break-inside: avoid;
  }
  .exam-fig img {
    max-width: 100%;
    max-height: 230px;
    width: auto;
    height: auto;
    border: 1px solid #d4d4d4;
    border-radius: 4px;
  }
  .exam-fig figcaption {
    font-family: system-ui, sans-serif;
    font-size: 8pt;
    color: #525252;
    margin-top: 3px;
  }
  .exam-table {
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0;
    font-family: system-ui, sans-serif;
    font-size: 9pt;
    page-break-inside: avoid;
  }
  .exam-table th, .exam-table td {
    border: 1px solid #737373;
    padding: 5px 8px;
    text-align: left;
  }
  .exam-table th { background: #ececec; font-weight: 700; }
  .page-break { page-break-before: always; }
  .ak-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
    font-family: system-ui, sans-serif;
    font-size: 9.5pt;
    margin-top: 10px;
  }
  .ak-cell {
    border: 1px solid #d4d4d4;
    border-radius: 4px;
    padding: 4px 8px;
    background: #fafafa;
  }
</style>
</head>
<body>
${renderBlocksHtml(blocks)}
${answerKeyHtml}
</body>
</html>`;

  fs.mkdirSync(path.dirname(outputPdfPath), { recursive: true });
  const browser = await chromium.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({
      path: outputPdfPath,
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `<div style="width:100%;font-size:8px;font-family:system-ui,sans-serif;color:#737373;text-align:center;padding:0 15mm;">WordNest AI Academic Paper · ${escHtml(docTitle)} · Page <span class="pageNumber"></span> / <span class="totalPages"></span></div>`,
      margin: { top: '14mm', right: '14mm', bottom: '16mm', left: '14mm' },
    });
  } finally {
    await browser.close();
  }

  const stat = fs.statSync(outputPdfPath);
  console.log(`PDF exported cleanly -> ${outputPdfPath} (${(stat.size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error('render-exam-pdf failed:', err);
  process.exit(1);
});
