import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DRIVE_LIBRARY_EXAMS } from '../src/lib/drive-exam-catalog.ts';
import {
  extractReferencedQuestionNumbers,
  loadExamLatexContext,
  loadExamTranscriptContext,
  loadLocalExamImageBase64,
  pickAudioTrackForQuestion,
  stripLatexToReadableText,
} from '../src/lib/exam-knowledge.server.ts';

describe('Omniscient Server Exam Knowledge & Audio Mapping Engine', () => {
  it('extracts explicit question numbers and ranges from Vietnamese & English student messages', () => {
    assert.deepEqual(
      extractReferencedQuestionNumbers('Thầy ơi giải giúp em câu 27 với câu 32-34 nhé', 1),
      [1, 27, 32, 33, 34]
    );
    assert.deepEqual(
      extractReferencedQuestionNumbers('What does question 105 mean?', 101),
      [101, 105]
    );
  });

  it('loads ETS 2026 Listening LaTeX content, Part 1 photograph image, and maps exact per-question MP3 tracks', async () => {
    const ets26 = DRIVE_LIBRARY_EXAMS.find((e) => e.id === 'toeic-ets-2026-lc');
    assert.ok(ets26);

    const ctx = await loadExamLatexContext(ets26, [1]);
    assert.ok(ctx.examTextExcerpt.includes('ETS TOEIC 2026'));
    assert.ok(ctx.questionImagePaths.some((p) => p.includes('toeic-ets-2026-lc-q1.jpg')));

    const photo = await loadLocalExamImageBase64(ctx.questionImagePaths[0]);
    assert.ok(photo && photo.mimeType === 'image/jpeg' && photo.data.length > 5000);

    // Exact per-question track mapping for Q1, Q27, and grouped Q89-91
    const t1 = pickAudioTrackForQuestion(ets26, 1);
    assert.ok(t1?.isExactQuestionClip && t1.label.includes('E26-T01-01'));

    const t27 = pickAudioTrackForQuestion(ets26, 27);
    assert.ok(t27?.isExactQuestionClip && t27.label.includes('E26-T01-27'));

    const t90 = pickAudioTrackForQuestion(ets26, 90);
    assert.ok(t90?.isExactQuestionClip && t90.label.includes('89-91'));
  });

  it('maps YBM Vol 3 Part-level tracks and ETS 2024 full-test tracks cleanly', () => {
    const ybm3 = DRIVE_LIBRARY_EXAMS.find((e) => e.id === 'toeic-ybm-vol3-lc');
    assert.ok(ybm3);
    const p2 = pickAudioTrackForQuestion(ybm3, 25, { testIndex: 0 });
    assert.ok(p2 && /Part02/i.test(p2.label) && p2.partHint === 2);

    const ets24 = DRIVE_LIBRARY_EXAMS.find((e) => e.id === 'toeic-ets-2024-lc');
    assert.ok(ets24);
    const fullTrack = pickAudioTrackForQuestion(ets24, 15, { testIndex: 0 });
    assert.ok(fullTrack && fullTrack.label === 'Test 01' && !fullTrack.isExactQuestionClip);
  });

  it('strips LaTeX formatting cleanly into readable text', () => {
    const out = stripLatexToReadableText(
      '\\section*{PART 5}\n\\item[101.] The \\textbf{manager} will \\underline{approve} the budget.'
    );
    assert.ok(out.includes('PART 5'));
    assert.ok(out.includes('Câu 101. The manager will approve the budget.'));
  });

  it('loads pre-built timecoded transcript JSON by question number and playback timestamp (currentSec)', async () => {
    const ets20 = DRIVE_LIBRARY_EXAMS.find((e) => e.id === 'toeic-ets-2020-p1');
    assert.ok(ets20);

    const byQ = await loadExamTranscriptContext(ets20, [7]);
    assert.ok(byQ.matchedSegmentCount >= 1);
    assert.ok(byQ.transcriptExcerpt.includes('Who wants to organize the patient files?'));

    const byTime = await loadExamTranscriptContext(ets20, [999], { currentSec: 360, durationSec: 2700 });
    assert.ok(byTime.matchedSegmentCount >= 1);
    assert.ok(byTime.transcriptExcerpt.includes('Miranda'));
  });
});
