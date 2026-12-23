import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DRIVE_LIBRARY_EXAMS } from '../src/lib/drive-exam-catalog.ts';
import { OFFICIAL_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';
import { ALLOWED_DRIVE_MEDIA } from '../src/lib/drive-media-allowlist.server.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Exam Library & AGENTS.md Integrity Guardrails', () => {
  it('enforces isCustomPdf=false, valid <25KB covers, 0 watermarks, 0 duplicate items, and 100% qSpec alignment across all library exams', () => {
    assert.ok(DRIVE_LIBRARY_EXAMS.length >= 55, 'Expected full library exam catalog');

    for (const exam of DRIVE_LIBRARY_EXAMS) {
      assert.equal(exam.isCustomPdf, false, `${exam.id} must have isCustomPdf=false (C3)`);
      assert.equal(exam.isLibraryDriveExam, true, `${exam.id} must have isLibraryDriveExam=true`);
      assert.ok(exam.coverImageUrl, `${exam.id} missing coverImageUrl`);

      const coverPath = path.join(ROOT, 'public', exam.coverImageUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(coverPath), `${exam.id} cover file missing: ${coverPath}`);
      assert.ok(
        fs.statSync(coverPath).size <= 25 * 1024,
        `${exam.id} cover exceeds 25KB: ${coverPath}`
      );

      if (exam.latexUrl) {
        const texPath = path.join(ROOT, 'public', exam.latexUrl.replace(/^\//, ''));
        assert.ok(fs.existsSync(texPath), `${exam.id} LaTeX file missing: ${texPath}`);
        const tex = fs.readFileSync(texPath, 'utf8');
        assert.equal(
          /qriosity|discord\.gg/i.test(tex),
          false,
          `${exam.id} contains watermark in ${exam.latexUrl}`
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
          const midNums = [...body.matchAll(/(?:^|\s)(\d{1,3})\.\s+[A-Z]/g)]
            .map((m) => Number(m[1]))
            .filter((n) => n > qn && n <= qn + 15);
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
            const imgPath = path.join(ROOT, 'public', imgUrl.replace(/^\//, ''));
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

  it('guarantees all 60 static LaTeX exam files are clean single-column with zero 2-column interleaved lines', () => {
    const latexDir = path.join(ROOT, 'public', 'exams-latex');
    const files = fs.readdirSync(latexDir).filter((f) => f.endsWith('.tex')).sort();
    assert.ok(files.length >= 60, `Expected >= 60 .tex files, found ${files.length}`);

    const violations: string[] = [];
    for (const file of files) {
      const lines = fs.readFileSync(path.join(latexDir, file), 'utf8').split('\n');
      lines.forEach((line, idx) => {
        const dupOpt = /(\(A\).*\(A\)|\(B\).*\(B\)|\(C\).*\(C\)|\(D\).*\(D\))/.test(line);
        const inlineQ = /\\item\[(\d+)\.\].*\b([1-9]\d|1\d\d|200)\.\s+[A-Z][a-z]/.test(line);
        if (dupOpt || inlineQ) {
          violations.push(`${file}:L${idx + 1}: ${line.slice(0, 100)}`);
        }
      });
    }
    assert.equal(
      violations.length,
      0,
      `Found 2-column interleaved LaTeX lines:\n${violations.slice(0, 10).join('\n')}`
    );
  });
});
