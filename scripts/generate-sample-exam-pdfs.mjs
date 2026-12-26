#!/usr/bin/env node
/**
 * Generate authentic Cambridge IELTS & ETS TOEIC sample A4 PDF exam booklets
 * into public/exams/ directly from EXAM_CATALOG so text-layer quotes match 100%.
 *
 * Usage: node --experimental-strip-types scripts/generate-sample-exam-pdfs.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { EXAM_CATALOG } from '../src/lib/exam-sample-catalog.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public', 'exams');

function findChromeExecutable() {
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
  throw new Error('No Chrome/Chromium executable found for PDF generation.');
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildIeltsHtml(exam) {
  const passage = exam.passages[0];
  const tfng = exam.questions.filter((q) => q.type === 'tfng');
  const mcq = exam.questions.filter((q) => q.type === 'mcq');
  const gap = exam.questions.filter((q) => q.type === 'gap_fill');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @page {
    size: A4;
    margin: 14mm 15mm 16mm 15mm;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Liberation Serif", "Times New Roman", Georgia, serif;
    color: #111;
    font-size: 11pt;
    line-height: 1.5;
  }
  .page {
    page-break-after: always;
    position: relative;
    min-height: 264mm;
    display: flex;
    flex-direction: column;
  }
  .page:last-child { page-break-after: auto; }
  .top-banner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #111;
    padding-bottom: 5px;
    margin-bottom: 10px;
    font-family: "Liberation Sans", Arial, sans-serif;
    font-size: 9pt;
    letter-spacing: 0.04em;
  }
  .top-banner .brand {
    font-weight: 700;
    text-transform: uppercase;
  }
  .section-box {
    border: 1.5px solid #111;
    padding: 8px 12px;
    margin-bottom: 14px;
    background: #f8f8f6;
    font-family: "Liberation Sans", Arial, sans-serif;
    font-size: 9.3pt;
    line-height: 1.45;
  }
  .section-box strong { font-size: 10pt; letter-spacing: 0.03em; }
  .passage-title {
    text-align: center;
    font-size: 15pt;
    font-weight: 700;
    margin: 6px 0 4px 0;
  }
  .passage-subtitle {
    text-align: center;
    font-style: italic;
    font-size: 10.2pt;
    color: #333;
    margin: 0 0 14px 0;
  }
  .para {
    display: flex;
    gap: 10px;
    margin-bottom: 11px;
    text-align: justify;
  }
  .para-letter {
    font-family: "Liberation Sans", Arial, sans-serif;
    font-weight: 700;
    font-size: 11pt;
    min-width: 18px;
    padding-top: 1px;
  }
  .q-block {
    margin-bottom: 14px;
  }
  .q-heading {
    font-family: "Liberation Sans", Arial, sans-serif;
    font-weight: 700;
    font-size: 10.5pt;
    margin: 0 0 4px 0;
  }
  .q-instruction {
    font-size: 9.8pt;
    margin: 0 0 8px 0;
  }
  .legend-box {
    border: 1px solid #222;
    padding: 6px 10px;
    margin: 6px 0 10px 0;
    font-size: 9.2pt;
    display: grid;
    grid-template-columns: 92px 1fr;
    row-gap: 3px;
    background: #fafafa;
  }
  .legend-box b {
    font-family: "Liberation Sans", Arial, sans-serif;
  }
  .q-item {
    display: flex;
    gap: 8px;
    margin-bottom: 7px;
    font-size: 10.2pt;
  }
  .q-num {
    font-family: "Liberation Sans", Arial, sans-serif;
    font-weight: 700;
    min-width: 22px;
  }
  .mcq-opts {
    margin: 3px 0 0 24px;
    list-style: none;
    padding: 0;
    font-size: 9.7pt;
  }
  .mcq-opts li {
    margin-bottom: 2px;
  }
  .mcq-opts .opt-l {
    font-family: "Liberation Sans", Arial, sans-serif;
    font-weight: 700;
    display: inline-block;
    width: 18px;
  }
  .summary-box {
    border: 1.2px solid #222;
    padding: 10px 14px;
    margin-top: 6px;
    background: #fcfcfb;
  }
  .summary-box-title {
    text-align: center;
    font-family: "Liberation Sans", Arial, sans-serif;
    font-weight: 700;
    font-size: 10pt;
    margin-bottom: 8px;
    text-transform: uppercase;
  }
  .footer {
    margin-top: auto;
    padding-top: 8px;
    border-top: 1px solid #999;
    display: flex;
    justify-content: space-between;
    font-family: "Liberation Sans", Arial, sans-serif;
    font-size: 8.5pt;
    color: #444;
  }
</style>
</head>
<body>
  <!-- PAGE 1: READING PASSAGE -->
  <div class="page">
    <div class="top-banner">
      <span class="brand">IELTS ACADEMIC · READING</span>
      <span>WORDNEST PRACTICE BOOKLET · TEST 1</span>
    </div>

    <div class="section-box">
      <strong>READING PASSAGE 1</strong><br />
      You should spend about <strong>${exam.durationMin} minutes</strong> on <strong>Questions 1–${exam.questions.length}</strong>, which are based on Reading Passage 1 below.
    </div>

    <div class="passage-title">${esc(passage.title)}</div>
    <div class="passage-subtitle">${esc(passage.subtitle || '')}</div>

    ${passage.paragraphs
      .map(
        (p) => `
      <div class="para">
        <div class="para-letter">${esc(p.heading || '')}</div>
        <div>${p.sentences.map((s) => esc(s.text)).join(' ')}</div>
      </div>`
      )
      .join('')}

    <div class="footer">
      <span>IELTS Academic Reading — Passage 1</span>
      <span>Page 1 &nbsp;&nbsp;|&nbsp;&nbsp; <strong>Turn over &blacktriangleright;</strong></span>
    </div>
  </div>

  <!-- PAGE 2: QUESTIONS -->
  <div class="page">
    <div class="top-banner">
      <span class="brand">IELTS ACADEMIC · READING</span>
      <span>QUESTIONS 1–${exam.questions.length}</span>
    </div>

    <div class="q-block">
      <div class="q-heading">Questions 1–${tfng.length}</div>
      <div class="q-instruction">Do the following statements agree with the information given in Reading Passage 1? Choose <strong>TRUE</strong>, <strong>FALSE</strong>, or <strong>NOT GIVEN</strong> on your Answer Sheet.</div>
      <div class="legend-box">
        <b>TRUE</b><span>if the statement agrees with the information</span>
        <b>FALSE</b><span>if the statement contradicts the information</span>
        <b>NOT GIVEN</b><span>if there is no information on this</span>
      </div>
      ${tfng
        .map(
          (q) => `
        <div class="q-item">
          <span class="q-num">${q.number}</span>
          <span>${esc(q.prompt)}</span>
        </div>`
        )
        .join('')}
    </div>

    <div class="q-block">
      <div class="q-heading">Questions ${mcq[0]?.number}–${mcq[mcq.length - 1]?.number}</div>
      <div class="q-instruction">Choose the correct letter, <strong>A, B, C</strong> or <strong>D</strong>.</div>
      ${mcq
        .map(
          (q) => `
        <div style="margin-bottom: 8px;">
          <div class="q-item" style="margin-bottom: 2px;">
            <span class="q-num">${q.number}</span>
            <span><strong>${esc(q.prompt)}</strong></span>
          </div>
          <ul class="mcq-opts">
            ${(q.options || [])
              .map((o) => `<li><span class="opt-l">${esc(o.label)}</span> ${esc(o.text)}</li>`)
              .join('')}
          </ul>
        </div>`
        )
        .join('')}
    </div>

    <div class="q-block">
      <div class="q-heading">Questions ${gap[0]?.number}–${gap[gap.length - 1]?.number}</div>
      <div class="q-instruction">Complete the summary below. Choose <strong>ONE WORD ONLY</strong> from the passage for each answer.</div>
      <div class="summary-box">
        <div class="summary-box-title">Benefits, Maintenance &amp; Affordable Alternatives</div>
        ${gap
          .map(
            (q) => `
          <div class="q-item" style="margin-bottom: 6px;">
            <span class="q-num">${q.number}</span>
            <span>${esc(q.prompt).replace('______', '<strong>(' + q.number + ') _______________</strong>')}</span>
          </div>`
          )
          .join('')}
      </div>
    </div>

    <div class="footer">
      <span>IELTS Academic Reading — Questions 1–${exam.questions.length}</span>
      <span>Page 2 &nbsp;&nbsp;|&nbsp;&nbsp; End of Passage 1</span>
    </div>
  </div>
</body>
</html>`;
}

function buildToeicHtml(exam) {
  const part5 = exam.questions.filter((q) => q.number >= 1 && q.number <= 4);
  const part6 = exam.questions.filter((q) => q.number >= 5 && q.number <= 8);
  const part7 = exam.questions.filter((q) => q.number >= 9 && q.number <= 12);
  const p6Passage = exam.passages.find((p) => p.id === 'toeic-p6');
  const p7Passage = exam.passages.find((p) => p.id === 'toeic-p7');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @page {
    size: A4;
    margin: 10mm 12mm 11mm 12mm;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Liberation Sans", Arial, Helvetica, sans-serif;
    color: #111;
    font-size: 8.8pt;
    line-height: 1.38;
  }
  .page {
    page-break-after: always;
    min-height: 265mm;
    display: flex;
    flex-direction: column;
  }
  .page:last-child { page-break-after: auto; }
  .ets-bar {
    background: #1d2733;
    color: #fff;
    padding: 6px 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-weight: 700;
    letter-spacing: 0.06em;
    font-size: 9.5pt;
    margin-bottom: 10px;
  }
  .part-header {
    border-top: 2px solid #1d2733;
    border-bottom: 1px solid #1d2733;
    padding: 4px 0;
    margin: 6px 0 8px 0;
    font-size: 10pt;
  }
  .part-header strong {
    font-size: 10.8pt;
    margin-right: 8px;
  }
  .two-col {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 16px;
    row-gap: 9px;
  }
  .q-card {
    break-inside: avoid;
    margin-bottom: 4px;
  }
  .q-stem {
    margin-bottom: 3px;
  }
  .q-num {
    font-weight: 700;
    margin-right: 4px;
  }
  .opts {
    list-style: none;
    margin: 0;
    padding-left: 14px;
  }
  .opts li {
    margin-bottom: 1.5px;
  }
  .doc-frame {
    border: 1.2px solid #333;
    padding: 9px 12px;
    margin: 6px 0 10px 0;
    background: #fafafa;
    font-family: "Liberation Serif", Georgia, serif;
    font-size: 9.6pt;
    line-height: 1.48;
  }
  .doc-frame-head {
    font-family: "Liberation Sans", Arial, sans-serif;
    font-weight: 700;
    font-size: 9.2pt;
    text-transform: uppercase;
    border-bottom: 1px solid #888;
    padding-bottom: 4px;
    margin-bottom: 7px;
    letter-spacing: 0.03em;
  }
  .doc-frame p {
    margin: 0 0 6px 0;
  }
  .doc-frame p:last-child { margin-bottom: 0; }
  .footer {
    margin-top: auto;
    padding-top: 7px;
    border-top: 1px solid #aaa;
    display: flex;
    justify-content: space-between;
    font-size: 8.2pt;
    color: #555;
  }
</style>
</head>
<body>
  <!-- PAGE 1: PART 5 & PART 6 -->
  <div class="page">
    <div class="ets-bar">
      <span>READING TEST</span>
      <span>TOEIC INTENSIVE · PART 5 &amp; PART 6</span>
    </div>

    <div class="part-header">
      <strong>PART 5</strong>
      <span>Directions: A word or phrase is missing in each of the sentences below. Select the best answer to complete the sentence and mark (A), (B), (C), or (D) on your Answer Sheet.</span>
    </div>

    <div class="two-col" style="margin-bottom: 12px;">
      ${part5
        .map(
          (q) => `
        <div class="q-card">
          <div class="q-stem"><span class="q-num">${q.number}.</span>${esc(q.prompt)}</div>
          <ul class="opts">
            ${(q.options || [])
              .map((o) => `<li>(${esc(o.label)}) ${esc(o.text)}</li>`)
              .join('')}
          </ul>
        </div>`
        )
        .join('')}
    </div>

    <div class="part-header">
      <strong>PART 6</strong>
      <span>Directions: Read the text that follows. A word, phrase, or sentence is missing in parts of the text. Select the best answer for Questions 5–8.</span>
    </div>

    <div style="font-style: italic; font-size: 8.8pt; margin-bottom: 4px;">
      Questions 5–8 refer to the following memorandum.
    </div>

    <div class="doc-frame">
      <div class="doc-frame-head">MEMORANDUM — HARBORLINE LOGISTICS</div>
      ${p6Passage.paragraphs[0].sentences
        .map((s) => `<p>${esc(s.text)}</p>`)
        .join('')}
    </div>

    <div class="two-col">
      ${part6
        .map(
          (q) => `
        <div class="q-card">
          <div class="q-stem"><span class="q-num">${q.number}.</span>${esc(q.prompt)}</div>
          <ul class="opts">
            ${(q.options || [])
              .map((o) => `<li>(${esc(o.label)}) ${esc(o.text)}</li>`)
              .join('')}
          </ul>
        </div>`
        )
        .join('')}
    </div>

    <div class="footer">
      <span>TOEIC Reading Practice — Parts 5 &amp; 6</span>
      <span>Page 1 &nbsp;&nbsp;|&nbsp;&nbsp; <strong>GO ON TO THE NEXT PAGE &blacktriangleright;</strong></span>
    </div>
  </div>

  <!-- PAGE 2: PART 7 DOUBLE PASSAGE -->
  <div class="page">
    <div class="ets-bar">
      <span>READING TEST</span>
      <span>TOEIC INTENSIVE · PART 7 DOUBLE PASSAGE</span>
    </div>

    <div class="part-header">
      <strong>PART 7</strong>
      <span>Directions: Read the two texts below and choose the best answer to each question (Questions 9–12).</span>
    </div>

    <div style="font-style: italic; font-size: 8.8pt; margin-bottom: 4px;">
      Questions 9–12 refer to the following e-mail and revised delivery notice.
    </div>

    ${p7Passage.paragraphs
      .map(
        (doc) => `
      <div class="doc-frame">
        <div class="doc-frame-head">${esc(doc.heading || '')}</div>
        ${doc.sentences.map((s) => `<p>${esc(s.text)}</p>`).join('')}
      </div>`
      )
      .join('')}

    <div class="two-col" style="margin-top: 6px;">
      ${part7
        .map(
          (q) => `
        <div class="q-card">
          <div class="q-stem"><span class="q-num">${q.number}.</span><strong>${esc(q.prompt)}</strong></div>
          <ul class="opts">
            ${(q.options || [])
              .map((o) => `<li>(${esc(o.label)}) ${esc(o.text)}</li>`)
              .join('')}
          </ul>
        </div>`
        )
        .join('')}
    </div>

    <div class="footer">
      <span>TOEIC Reading Practice — Part 7</span>
      <span>Page 2 &nbsp;&nbsp;|&nbsp;&nbsp; END OF TEST</span>
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({
    executablePath: findChromeExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const ielts = EXAM_CATALOG.find((e) => e.id === 'ielts-academic-sample-1');
    const toeic = EXAM_CATALOG.find((e) => e.id === 'toeic-lr-sample-1');

    const jobs = [
      { name: 'ielts-academic-sample-1.pdf', html: buildIeltsHtml(ielts) },
      { name: 'toeic-lr-sample-1.pdf', html: buildToeicHtml(toeic) },
    ];

    for (const job of jobs) {
      const page = await browser.newPage();
      await page.setContent(job.html, { waitUntil: 'load' });
      const pdfPath = path.join(outDir, job.name);
      await page.pdf({
        path: pdfPath,
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
      });
      await page.close();
      const sizeKb = (fs.statSync(pdfPath).size / 1024).toFixed(1);
      console.log(`Generated ${pdfPath} (${sizeKb} KB)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
