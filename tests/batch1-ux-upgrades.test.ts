import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getPublicCheckoutSkuOptions } from '../src/lib/billing-catalog.ts';
import {
  assembleCustomExamPaper,
  assembleMistakeDrillPaper,
} from '../src/lib/custom-question-bank.ts';
import { DICTATION_CATEGORY_LABELS } from '../src/lib/dictation-recommendations.ts';
import { SHOW_IELTS_TRACK } from '../src/lib/feature-flags.ts';
import type { ExamMistakeRecord } from '../src/types/exam.ts';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('UX-101 — Public checkout SKUs clearly separate 12-month Self-Study vs 3-month Pro & VietQR modal renders bankInfo + download/open actions', () => {
  const skus = getPublicCheckoutSkuOptions();
  const selfStudy = skus.find((s) => s.id === 'self_study_year');
  const proQuarter = skus.find((s) => s.id === 'pro_quarter');
  assert.ok(selfStudy && /12 tháng/.test(selfStudy.title), 'self_study_year title must mention 12 tháng');
  assert.ok(proQuarter && /3 tháng/.test(proQuarter.title), 'pro_quarter title must mention 3 tháng');

  const modalSrc = readSrc('src/components/BillingCheckoutModal.tsx');
  assert.ok(modalSrc.includes('billing-auth-precheck-banner'), 'Must pre-check auth before user submits checkout form');
  assert.ok(modalSrc.includes('billing-bank-info-card'), 'Step 2 QR panel must render bankInfo card');
  assert.ok(modalSrc.includes('billing-download-qr-btn'), 'Step 2 QR panel must provide QR download button for 1-phone flow');
  assert.ok(modalSrc.includes('billing-open-payos-btn'), 'Step 2 QR panel must provide PayOS checkoutUrl button');

  const pricingSrc = readSrc('src/app/bang-gia/page.tsx');
  assert.ok(!pricingSrc.includes('EarlyBirdWaitlistCard'), '/bang-gia must not block buyers with EarlyBirdWaitlistCard');
});

test('UX-102 — ExamStudio Free paywall opens BillingCheckoutModal in-place instead of kicking users out to /bang-gia', () => {
  const quickCardSrc = readSrc('src/components/exam/studio/QuickExplanationCard.tsx');
  const inlineDockSrc = readSrc('src/components/exam/InlineAnswerDock.tsx');
  const studioSrc = readSrc('src/components/exam/ExamStudio.tsx');
  const modalsSrc = readSrc('src/components/exam/studio/ExamStudioModals.tsx');
  assert.ok(quickCardSrc.includes('btn-free-gate-open-checkout'));
  assert.ok(inlineDockSrc.includes('controls.onOpenUpgrade'));
  assert.ok(studioSrc.includes('showUpgradeModal') && modalsSrc.includes('BillingCheckoutModal'));
});

test('UX-103 — Custom Question Bank shuffles A/B/C/D evenly (22-28%) across seeds and keeps explanation letters synchronized', () => {
  const paperA = assembleCustomExamPaper({
    mode: 'random',
    topics: [],
    grammars: [],
    levelFilter: 'all',
    formatFilter: 'part5',
    questionCount: 40,
    seed: 20270130,
  });
  const distA: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const q of paperA.questions) {
    distA[q.correctAnswer] = (distA[q.correctAnswer] || 0) + 1;
    const match = (q.explanationVi || '').match(
      /chọn\s+(?:giới từ|liên từ|trạng từ|tính từ|danh từ|ngay)?\s*([A-D])(?![\p{L}\p{N}])/iu
    );
    if (match) {
      assert.equal(
        match[1].toUpperCase(),
        q.correctAnswer,
        `Shuffled explanation letter mismatch for ${q.id}`
      );
    }
  }
  for (const letter of ['A', 'B', 'C', 'D']) {
    const ratio = distA[letter] / paperA.questions.length;
    assert.ok(ratio >= 0.22 && ratio <= 0.28, `Expected balanced ${letter}, got ${distA[letter]}/40`);
  }

  // Mini-Listening keeps 3 options (A/B/C), hidden prompt, and balanced distribution
  const miniPaper = assembleCustomExamPaper({
    mode: 'random',
    topics: [],
    grammars: [],
    levelFilter: 'all',
    formatFilter: 'mini_listening',
    questionCount: 15,
    seed: 999,
  });
  const miniDist: Record<string, number> = { A: 0, B: 0, C: 0 };
  for (const q of miniPaper.questions) {
    assert.equal(q.options?.length, 3);
    assert.ok(!q.prompt.includes('?'), 'Mini-Listening prompt should stay hidden before audio');
    assert.ok(Boolean(q.audioScript), 'Mini-Listening must carry audioScript');
    miniDist[q.correctAnswer] = (miniDist[q.correctAnswer] || 0) + 1;
  }
  assert.equal(miniDist.A, 5);
  assert.equal(miniDist.B, 5);
  assert.equal(miniDist.C, 5);

  // Mistake drill also shuffles options cleanly with different seeds
  const sampleMistakes: ExamMistakeRecord[] = paperA.questions.slice(0, 12).map((q, i) => ({
    id: `m-${i}`,
    examId: paperA.id,
    examTitle: paperA.title,
    track: 'toeic_lr',
    questionId: q.id,
    questionNumber: q.number,
    partLabel: q.partLabel,
    prompt: q.prompt,
    userAnswer: 'A',
    correctAnswer: q.correctAnswer,
    explanationVi: q.explanationVi || '',
    skillTags: q.skillTags || [],
    createdAt: new Date().toISOString(),
  }));
  const drill1 = assembleMistakeDrillPaper(sampleMistakes, { maxQuestions: 12, seed: 101 });
  const drill2 = assembleMistakeDrillPaper(sampleMistakes, { maxQuestions: 12, seed: 202 });
  assert.ok(drill1 && drill2);
  const diffOrderCount = drill1.questions.filter(
    (q, idx) => q.correctAnswer !== drill2.questions[idx]?.correctAnswer
  ).length;
  assert.ok(diffOrderCount >= 4, 'Different seeds should shuffle option positions across mistake drills');
});

test('UX-104 — Cô My fixes: review follow-up enabled, preview audition free of quota, Gemini playbackRate applied', () => {
  const tutorRouteSrc = readSrc('src/app/api/exam-tutor/route.ts');
  assert.ok(
    tutorRouteSrc.includes("trigger === 'student_ask' || trigger === 'review'"),
    'Follow-up turn detection must support review mode'
  );

  const ttsRouteSrc = readSrc('src/app/api/tutor-tts/route.ts');
  assert.ok(ttsRouteSrc.includes('isOfficialVoicePreview'));
  assert.ok(ttsRouteSrc.includes('preview_audition_free'));

  const panelSrc = readSrc('src/components/exam/TeacherControlPanel.tsx');
  assert.ok(panelSrc.includes('preview: true'));
  assert.ok(panelSrc.includes('audio.playbackRate'));

  const voiceHookSrc = readSrc('src/components/exam/studio/useTutorVoice.ts');
  assert.ok(voiceHookSrc.includes("provider === 'gemini-tts'") && voiceHookSrc.includes('audio.playbackRate'));
});

test('UX-105 — Listening Script drawer renders timedSegments JSON + A-B loop & endSec auto-stop', () => {
  const editorSrc = readSrc('src/components/exam/WordPaperEditor.tsx');
  const listeningBarSrc = readSrc('src/components/exam/ListeningAudioBar.tsx');
  const resHookSrc = readSrc('src/components/exam/studio/useExamPaperResources.ts');

  assert.ok(editorSrc.includes('listening-transcript-drawer'));
  assert.ok(listeningBarSrc.includes('activeClipRangeRef') && listeningBarSrc.includes('exam-audio-ab-loop'));
  assert.ok(resHookSrc.includes('endSec: cue.endSec'));
});

test('UX-106 — Vocab plan-limit flag, Flashcard SRS default, Arcade/Spelling daily mission, and Wave-1 IELTS cleanup', () => {
  const vocabSliceSrc = readSrc('src/store/slices/vocabSlice.ts');
  assert.ok(vocabSliceSrc.includes('blockedByPlanLimit: true'));
  assert.ok(vocabSliceSrc.includes("if (correct) {\n      get().markDailyMissionDone('vocab');"));

  const deckLibSrc = readSrc('src/components/VocabDeckLibrary.tsx');
  assert.ok(deckLibSrc.includes('res.blockedByPlanLimit'));
  assert.ok(deckLibSrc.includes('SHOW_IELTS_TRACK'));

  const flashcardSrc = readSrc('src/components/FlashcardView.tsx');
  assert.ok(flashcardSrc.includes("isSrsDue(w))") && flashcardSrc.includes("? 'srs'"));

  const bossSrc = readSrc('src/components/game/VocabBossBattleGame.tsx');
  assert.ok(bossSrc.includes('Bạch Tuộc TOEIC 990'));

  const landingSrc = readSrc('src/app/gioi-thieu/page.tsx');
  assert.match(landingSrc, /data-release="WordNest v3\.\d+/);

  if (!SHOW_IELTS_TRACK) {
    assert.ok(!DICTATION_CATEGORY_LABELS.custom.includes('IELTS'));
  }
});
