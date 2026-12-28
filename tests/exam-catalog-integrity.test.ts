import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DRIVE_LIBRARY_EXAMS } from '../src/lib/drive-exam-catalog.ts';
import { OFFICIAL_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';
import { ALLOWED_DRIVE_MEDIA } from '../src/lib/drive-media-allowlist.server.ts';
import { parseLatexExamDocument, type LatexBlockNode, type LatexInlineNode } from '../src/lib/latex-exam.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const SERVER_ASSETS_DIR = path.join(ROOT, 'src', 'server-data', 'exam-assets');

function extractAssetRelPath(assetUrl: string): string {
  if (assetUrl.startsWith('/api/exam-pack-asset?')) {
    const parsed = new URL(assetUrl, 'http://localhost');
    return (parsed.searchParams.get('path') || '').replace(/^\/+/, '');
  }
  return assetUrl.replace(/^\/+/, '');
}

function resolveAssetPath(assetUrl: string): string {
  const rel = extractAssetRelPath(assetUrl);
  const publicCandidate = path.join(PUBLIC_DIR, rel);
  if (fs.existsSync(publicCandidate)) return publicCandidate;
  const serverCandidate = path.join(SERVER_ASSETS_DIR, rel);
  if (fs.existsSync(serverCandidate)) return serverCandidate;
  return publicCandidate;
}

function collectParsedText(nodes: LatexBlockNode[] | LatexInlineNode[], out: string[] = []): string[] {
  for (const n of nodes) {
    if (n.kind === 'text') out.push(n.value);
    else if (n.kind === 'bold' || n.kind === 'italic' || n.kind === 'underline') collectParsedText(n.children, out);
    else if (n.kind === 'paragraph' || n.kind === 'center') collectParsedText(n.inlines, out);
    else if (n.kind === 'list') {
      for (const it of n.items) collectParsedText(it.inlines, out);
    } else if (n.kind === 'box') collectParsedText(n.body, out);
    else if (n.kind === 'table') {
      for (const r of n.rows) for (const c of r) collectParsedText(c, out);
    }
  }
  return out;
}

describe('Exam Library & AGENTS.md Integrity Guardrails', () => {
  it('enforces isCustomPdf=false, valid <25KB covers, 0 watermarks, 0 duplicate items, and 100% qSpec alignment across all library exams', () => {
    assert.ok(DRIVE_LIBRARY_EXAMS.length >= 55, 'Expected full library exam catalog');

    for (const exam of DRIVE_LIBRARY_EXAMS) {
      assert.equal(exam.isCustomPdf, false, `${exam.id} must have isCustomPdf=false (C3)`);
      assert.equal(exam.isLibraryDriveExam, true, `${exam.id} must have isLibraryDriveExam=true`);
      assert.ok(exam.coverImageUrl, `${exam.id} missing coverImageUrl`);

      const coverPath = resolveAssetPath(exam.coverImageUrl);
      assert.ok(fs.existsSync(coverPath), `${exam.id} cover file missing: ${coverPath}`);
      assert.ok(
        fs.statSync(coverPath).size <= 25 * 1024,
        `${exam.id} cover exceeds 25KB: ${coverPath}`
      );

      if (exam.latexUrl) {
        const texPath = resolveAssetPath(exam.latexUrl);
        assert.ok(fs.existsSync(texPath), `${exam.id} LaTeX file missing: ${texPath}`);
        const tex = fs.readFileSync(texPath, 'utf8');
        assert.equal(
          /(qrios|riosity|griost|discord\.gg|nh[oóôeé]m\s+(?:discord|zalo)|\bqu[eé]s?t\s*[qo]r\b|hackers\.co\.kr|hackersingang|hackerscokr)/i.test(
            tex
          ),
          false,
          `${exam.id} contains watermark in ${exam.latexUrl}`
        );
        assert.equal(
          /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(tex),
          false,
          `${exam.id} contains ASCII control chars in ${exam.latexUrl}`
        );
        assert.equal(
          /G[O0]\s+ON\s+TO\s+THE\s+NEXT/i.test(tex),
          false,
          `${exam.id} contains stray PDF page footer in ${exam.latexUrl}`
        );
        assert.equal(
          /\\blank\[\d+\]\d|\d\\blank\[\d+\]/.test(tex),
          false,
          `${exam.id} contains digit-embedded \\blank[N] in ${exam.latexUrl}`
        );

        const nums = [...tex.matchAll(/\\item\[(\d{1,3})\.?\]/g)].map((m) => Number(m[1]));
        assert.equal(
          nums.length,
          new Set(nums).size,
          `${exam.id} has duplicate \\item[N.] question numbers`
        );

        // Enforce 0 two-column OCR interleaving & 0 duplicate (A)-(D) option sets per question
        const itemMatches = [...tex.matchAll(/\\item\[(\d{1,3})\.?\]/g)];
        for (let i = 0; i < itemMatches.length; i++) {
          const qn = Number(itemMatches[i][1]);
          const start = (itemMatches[i].index ?? 0) + itemMatches[i][0].length;
          const end = i + 1 < itemMatches.length ? (itemMatches[i + 1].index ?? tex.length) : tex.length;
          const body = tex
            .slice(start, end)
            .split(/\\section\*|\\subsection\*|\\begin\{exambox\}|\\end\{enumerate\}/)[0];
          const midNums = [...body.matchAll(/(?:^|\s)(\d{1,3})[.,]\s+(?:[A-Z]|===|---|\\blank)/g)]
            .map((m) => Number(m[1]))
            .filter((n) => n !== qn && ((n > qn && n <= qn + 15) || (n >= 101 && n <= 200 && Math.abs(n - qn) <= 10)));
          assert.equal(
            midNums.length,
            0,
            `${exam.id} Q${qn} contains 2-column interleaved question(s): ${midNums.join(', ')}`
          );
          const aCount = (body.match(/\(A\)/g) || []).length;
          assert.ok(
            aCount <= 1,
            `${exam.id} Q${qn} has duplicate (A) option sets (${aCount}) from 2-column OCR merge`
          );
        }

        const qNums = new Set(exam.questions.map((q) => q.number));
        for (const n of nums) {
          assert.ok(
            qNums.has(n),
            `${exam.id} LaTeX question ${n} is missing from qSpec questions`
          );
        }

        // Every TOEIC Listening exam must have all 6 valid Part 1 photographs on disk
        if (exam.track === 'toeic_lr' && exam.skill === 'listening') {
          const imgs = [...tex.matchAll(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g)].map(
            (m) => m[1]
          );
          assert.ok(
            imgs.length >= 6,
            `${exam.id} expected >= 6 Part 1 photographs, found ${imgs.length}`
          );
          for (const imgUrl of imgs) {
            const imgPath = resolveAssetPath(imgUrl);
            assert.ok(fs.existsSync(imgPath), `${exam.id} broken image ref: ${imgUrl}`);
          }
        }
      }
    }
  });

  it('keeps ALLOWED_DRIVE_MEDIA server-only and forbids removed exam-gen/VieNeu legacy routes', () => {
    assert.ok(Object.keys(ALLOWED_DRIVE_MEDIA).length > 500, 'Server allowlist must remain populated');
    assert.equal(
      Object.hasOwn(ALLOWED_DRIVE_MEDIA, 'constructor'),
      false,
      'Prototype property lookup must not match allowlist'
    );
    const forbiddenRoutes = [
      'src/app/api/exam-pdf-scan/route.ts',
      'src/app/api/exam-latex-typeset/route.ts',
      'scripts/vieneu-tts-server.py',
    ];
    for (const rel of forbiddenRoutes) {
      assert.equal(
        fs.existsSync(path.join(ROOT, rel)),
        false,
        `Forbidden AGENTS.md file still exists: ${rel}`
      );
    }
  });

  it('validates all 49 official publisher Answer Keys map to real exams with 100 valid A-D entries and zero fabricated keys', () => {
    const examById = new Map(DRIVE_LIBRARY_EXAMS.map((e) => [e.id, e]));
    const keyEntries = Object.entries(OFFICIAL_EXAM_ANSWER_KEYS);
    assert.ok(keyEntries.length >= 49, `Expected >= 49 official book keys, got ${keyEntries.length}`);

    for (const [examId, keyMap] of keyEntries) {
      const exam = examById.get(examId);
      assert.ok(exam, `Answer key references unknown exam id: ${examId}`);
      const qNums = Object.keys(keyMap).map(Number);
      assert.equal(qNums.length, 100, `${examId} expected 100 official answers, got ${qNums.length}`);
      for (const n of qNums) {
        assert.match(keyMap[n], /^[ABCD]$/, `${examId} Q${n} invalid answer: ${keyMap[n]}`);
      }
      const keyedQs = exam.questions.filter((q) => q.hasAnswerKey !== false && Boolean(q.correctAnswer));
      assert.equal(keyedQs.length, 100, `${examId} expected 100 keyed questions attached`);
    }

    // Unkeyed exams must never fabricate AI-guessed answers
    for (const exam of DRIVE_LIBRARY_EXAMS) {
      if (!OFFICIAL_EXAM_ANSWER_KEYS[exam.id]) {
        const fabricated = exam.questions.filter((q) => q.hasAnswerKey !== false || Boolean(q.correctAnswer));
        assert.equal(
          fabricated.length,
          0,
          `${exam.id} has no official key yet must have 0 fabricated answers`
        );
      }
    }
  });

  it('guarantees all static LaTeX exam files are clean single-column with zero orphan files and zero unparsed LaTeX environments', () => {
    const publicLatexDir = path.join(PUBLIC_DIR, 'exams-latex');
    const serverLatexDir = path.join(SERVER_ASSETS_DIR, 'exams-latex');
    const publicFiles = fs.readdirSync(publicLatexDir).filter((f) => f.endsWith('.tex')).sort();
    const serverFiles = fs.existsSync(serverLatexDir)
      ? fs.readdirSync(serverLatexDir).filter((f) => f.endsWith('.tex')).sort()
      : [];
    const latexFileEntries = [
      ...publicFiles.map((file) => ({ file, fullPath: path.join(publicLatexDir, file) })),
      ...serverFiles.map((file) => ({ file, fullPath: path.join(serverLatexDir, file) })),
    ].sort((a, b) => a.file.localeCompare(b.file));

    const duplicateFiles = latexFileEntries
      .map((entry) => entry.file)
      .filter((file, idx, arr) => arr.indexOf(file) !== idx);
    assert.equal(
      duplicateFiles.length,
      0,
      `Duplicate .tex files found across public/ and src/server-data/exam-assets/: ${duplicateFiles.join(', ')}`
    );

    const expectedFiles = new Set(
      DRIVE_LIBRARY_EXAMS.map((e) => (e.latexUrl ? path.basename(extractAssetRelPath(e.latexUrl)) : '')).filter(Boolean)
    );
    assert.equal(
      latexFileEntries.length,
      expectedFiles.size,
      `Expected exact ${expectedFiles.size} referenced .tex files (0 orphans), found ${latexFileEntries.length}`
    );
    const actualFiles = new Set(latexFileEntries.map((entry) => entry.file));
    const orphans = [...actualFiles].filter((f) => !expectedFiles.has(f));
    const missing = [...expectedFiles].filter((f) => !actualFiles.has(f));
    assert.deepEqual(orphans, [], `Found orphan .tex files: ${orphans.join(', ')}`);
    assert.deepEqual(missing, [], `Missing referenced .tex files: ${missing.join(', ')}`);

    const violations: string[] = [];
    for (const { file, fullPath } of latexFileEntries) {
      const tex = fs.readFileSync(fullPath, 'utf8');
      const lines = tex.split('\n');
      lines.forEach((line, idx) => {
        const dupOpt = /(\(A\).*\(A\)|\(B\).*\(B\)|\(C\).*\(C\)|\(D\).*\(D\))/.test(line);
        const inlineQ = /\\item\[(\d+)\.\].*\b([1-9]\d|1\d\d|200)\.\s+[A-Z][a-z]/.test(line);
        if (dupOpt || inlineQ) {
          violations.push(`${file}:L${idx + 1}: ${line.slice(0, 100)}`);
        }
      });

      const blocks = parseLatexExamDocument(tex);
      const renderedTexts = collectParsedText(blocks);
      for (const t of renderedTexts) {
        if (/\\(?:begin|end|url)\{/.test(t)) {
          violations.push(`${file}: unparsed LaTeX command -> ${t.slice(0, 80)}`);
        }
      }
      if (file.startsWith('ielts-')) {
        for (const b of blocks) {
          if (b.kind === 'box' && b.body.length === 0) {
            violations.push(`${file}: empty IELTS exambox [${b.title || 'untitled'}]`);
          }
        }
      }
    }
    assert.equal(
      violations.length,
      0,
      `Found LaTeX violations:\n${violations.slice(0, 10).join('\n')}`
    );

    // Explicitly verify tabular table parsing on ETS 2020 RC (Shuttle Bus Schedule)
    const ets20Rc = fs.readFileSync(resolveAssetPath('/exams-latex/toeic-ets-2020-rc.tex'), 'utf8');
    const ets20Blocks = parseLatexExamDocument(ets20Rc);
    const hasTable = ets20Blocks.some(
      (b) => b.kind === 'table' || (b.kind === 'box' && b.body.some((inner) => inner.kind === 'table'))
    );
    assert.equal(hasTable, true, 'Expected ETS 2020 RC tabular schedule to parse as a structured table block');
  });
});
