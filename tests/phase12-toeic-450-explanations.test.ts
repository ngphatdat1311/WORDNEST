import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_EXAM_ANSWER_KEYS } from '../src/lib/exam-answer-keys.ts';
import {
  EXAMS_WITH_STATIC_EXPLANATIONS,
  getStaticQuestionExplanation,
  hasStaticExamExplanations,
  registerStaticExamExplanations,
} from '../src/lib/exam-static-explanations.ts';
import type { ExamQuestion } from '../src/types/exam.ts';

const ROOT = process.cwd();

interface StaticJsonFile {
  examId: string;
  count: number;
  questions: Record<
    string,
    {
      answer: string;
      explanationVi: string;
      evidenceQuote: string;
      trapNoteVi: string;
      theoryTitle?: string;
      theoryFormula?: string;
    }
  >;
}

function readExplFile(examId: string): StaticJsonFile {
  const filePath = path.join(ROOT, 'src', 'server-data', 'exam-explanations', `${examId}.json`);
  assert.ok(fs.existsSync(filePath), `Missing static explanations file: ${filePath}`);
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as StaticJsonFile;
}

test('Phase 12: TOEIC 450-550 Set 1 ships complete 200/200 static Vietnamese explanations aligned 100% with official answer keys', () => {
  const specs = [
    { examId: 'toeic-ai-450-t1-lc', start: 1, end: 100 },
    { examId: 'toeic-ai-450-t1-rc', start: 101, end: 200 },
  ];

  let totalChecked = 0;

  for (const { examId, start, end } of specs) {
    assert.ok(
      EXAMS_WITH_STATIC_EXPLANATIONS.has(examId),
      `${examId} must be registered in EXAMS_WITH_STATIC_EXPLANATIONS`
    );
    assert.equal(hasStaticExamExplanations(examId), true);

    const officialKeys = OFFICIAL_EXAM_ANSWER_KEYS[examId];
    assert.ok(officialKeys, `Missing OFFICIAL_EXAM_ANSWER_KEYS for ${examId}`);

    const data = readExplFile(examId);
    assert.equal(data.examId, examId);
    assert.equal(data.count, 100);

    for (let qNum = start; qNum <= end; qNum++) {
      const entry = data.questions[String(qNum)];
      assert.ok(entry, `Missing explanation for ${examId} Q${qNum}`);
      assert.equal(
        entry.answer,
        officialKeys[qNum],
        `Answer mismatch at ${examId} Q${qNum}: JSON=${entry.answer}, Key=${officialKeys[qNum]}`
      );
      assert.ok(
        entry.explanationVi.trim().length >= 25,
        `explanationVi too short at ${examId} Q${qNum}`
      );
      assert.ok(
        entry.evidenceQuote.trim().length >= 8,
        `evidenceQuote too short at ${examId} Q${qNum}`
      );
      assert.ok(
        entry.trapNoteVi.trim().length >= 15,
        `trapNoteVi too short at ${examId} Q${qNum}`
      );

      // All 30 Part 5 grammar questions (Q101-130) must include grammar title & formula
      if (examId === 'toeic-ai-450-t1-rc' && qNum >= 101 && qNum <= 130) {
        assert.ok(
          (entry.theoryTitle || '').trim().length >= 5,
          `Missing theoryTitle at Part 5 Q${qNum}`
        );
        assert.ok(
          (entry.theoryFormula || '').trim().length >= 5,
          `Missing theoryFormula at Part 5 Q${qNum}`
        );
      }

      totalChecked++;
    }
  }

  assert.equal(totalChecked, 200);
});

test('Phase 12: registerStaticExamExplanations + getStaticQuestionExplanation resolves Tier-1 static_bank with grammar rules', () => {
  const rcData = readExplFile('toeic-ai-450-t1-rc');
  const parsed: Record<number, {
    explanationVi: string;
    evidenceQuote?: string;
    trapNoteVi?: string;
    theoryTitle?: string;
    theoryFormula?: string;
  }> = {};
  for (const [k, v] of Object.entries(rcData.questions)) {
    parsed[Number(k)] = v;
  }
  registerStaticExamExplanations('toeic-ai-450-t1-rc', parsed);

  const q107: ExamQuestion = {
    id: 'q-107',
    number: 107,
    partLabel: 'Part 5',
    type: 'mcq',
    prompt: 'The outdoor company picnic was moved indoors ___ it started raining heavily.',
    options: [
      { id: 'A', label: 'A', text: 'because of' },
      { id: 'B', label: 'B', text: 'so' },
      { id: 'C', label: 'C', text: 'because' },
      { id: 'D', label: 'D', text: 'but' },
    ],
    correctAnswer: 'C',
    explanationVi: '',
    skillTags: ['grammar_conjunction'],
    socraticHintVi: 'Xem sau chỗ trống là mệnh đề hay cụm danh từ.',
  };

  const resolved = getStaticQuestionExplanation('toeic-ai-450-t1-rc', q107);
  assert.ok(resolved);
  assert.equal(resolved.source, 'static_bank');
  assert.match(resolved.explanationVi, /because/i);
  assert.ok(resolved.theoryTitle && resolved.theoryTitle.length > 0);
  assert.ok(resolved.theoryFormula && resolved.theoryFormula.length > 0);
  assert.ok(resolved.trapNoteVi && resolved.trapNoteVi.includes('because of'));
});

test('Phase 12: TOEIC 450-550 Set 1 LaTeX headers have zero "AI" branding leaks and all media assets exist', () => {
  for (const id of ['toeic-ai-450-t1-lc', 'toeic-ai-450-t1-rc']) {
    const tex = fs.readFileSync(path.join(ROOT, 'public', 'exams-latex', `${id}.tex`), 'utf8');
    const badgeLine = tex.match(/\\badge\{[^}]+\}/)?.[0] || '';
    const titleLine = tex.match(/\\title\{[^}]+\}/)?.[0] || '';
    assert.ok(badgeLine.length > 0, `Missing \\badge in ${id}.tex`);
    assert.ok(titleLine.length > 0, `Missing \\title in ${id}.tex`);
    assert.equal(/\bAI\b/.test(badgeLine), false, `Found "AI" leak in badge: ${badgeLine}`);
    assert.equal(/\bAI\b/.test(titleLine), false, `Found "AI" leak in title: ${titleLine}`);
  }

  // Verify 6 Part 1 photos, cover, audio MP3, and transcript JSON
  for (let i = 1; i <= 6; i++) {
    const imgPath = path.join(ROOT, 'public', 'exam-images', `toeic-ai-450-t1-lc-q${i}.jpg`);
    assert.ok(fs.existsSync(imgPath) && fs.statSync(imgPath).size > 5_000, `Missing Part 1 photo q${i}`);
  }
  const coverPath = path.join(ROOT, 'public', 'exam-covers', 'toeic-ai-450-t1.jpg');
  assert.ok(fs.existsSync(coverPath) && fs.statSync(coverPath).size > 5_000, 'Missing book cover');

  const audioPath = path.join(ROOT, 'public', 'exam-audio', 'toeic-ai-450-t1-lc.mp3');
  assert.ok(fs.existsSync(audioPath) && fs.statSync(audioPath).size > 1_000_000, 'Missing LC MP3 audio');

  const transcriptPath = path.join(ROOT, 'public', 'exams-transcripts', 'toeic-ai-450-t1-lc.json');
  const transcript = JSON.parse(fs.readFileSync(transcriptPath, 'utf8')) as {
    segments?: unknown[];
  };
  assert.ok(Array.isArray(transcript.segments) && transcript.segments.length >= 40, 'Transcript segments missing');
});
