import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  clearExamDraft,
  loadExamDraft,
  saveExamDraft,
} from '../src/lib/exam-draft-storage.ts';
import { PLACEMENT_TEST_QUESTIONS } from '../src/lib/placement-test.ts';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('UX-201 — Mobile 1-hand touch targets (>=40/44px), -5s/+5s audio controls, and Wordlist mobile action menu', () => {
  const examViewSrc = readSrc('src/components/ExamView.tsx');
  assert.ok(examViewSrc.includes('min-h-[44px] sm:min-h-0'), 'ExamView primary buttons must meet 44px on Mobile');

  const tutorPanelSrc = readSrc('src/components/exam/studio/TutorDrawerPanel.tsx');
  assert.ok(tutorPanelSrc.includes('min-w-[44px] min-h-[44px]'), 'TutorDrawerPanel nav arrows must be 44x44 on Mobile');

  const listeningBarSrc = readSrc('src/components/exam/ListeningAudioBar.tsx');
  assert.ok(listeningBarSrc.includes('exam-audio-back-mobile') && listeningBarSrc.includes('exam-audio-fwd-mobile'));

  const wordlistSrc = readSrc('src/components/WordlistView.tsx');
  assert.ok(wordlistSrc.includes('wordlist-mobile-more-btn') && wordlistSrc.includes('wordlist-mobile-action-menu'));
});

test('UX-202 — Compact HomeView quick-start strip, Streak Freeze tap popover, and accurate StarterChecklist Step 1 logic', () => {
  const checklistSrc = readSrc('src/components/StarterChecklistCard.tsx');
  assert.ok(
    checklistSrc.includes('done: Boolean(placementProfile),'),
    'Step 1 must only be marked done when placementProfile actually exists'
  );
  assert.ok(checklistSrc.includes('checklist-toggle-expand-btn'), 'StarterChecklistCard must be collapsible');

  const homeSrc = readSrc('src/components/HomeView.tsx');
  assert.ok(homeSrc.includes('streak-freeze-btn') && homeSrc.includes('streak-freeze-popover'));
  assert.ok(homeSrc.includes('home-quick-start-strip') && homeSrc.includes('home-mobile-quick-vocab'));
});

test('UX-203 — ExamStudio Mobile 1-hand bottom-thumb Cô My switcher and collapsible Question Recap box', () => {
  const tutorPanelSrc = readSrc('src/components/exam/studio/TutorDrawerPanel.tsx');
  assert.ok(tutorPanelSrc.includes('mobile-question-recap'));
  assert.ok(tutorPanelSrc.includes('mobile-thumb-tutor-fab'));
});

test('UX-204 — LoginGate hides unconfigured Google OAuth, persists OTP draft, adds 5-Q Free Trial, and upgrades Placement Test with static MP3s + 10-Q review', () => {
  const loginFormSrc = readSrc('src/components/auth/LoginPasswordForm.tsx');
  assert.ok(loginFormSrc.includes('if (!googleEnabled) return null;'));

  const otpFormSrc = readSrc('src/components/auth/RegisterOtpForm.tsx');
  assert.ok(otpFormSrc.includes('wn_register_otp_draft_v1'));

  const loginGateSrc = readSrc('src/components/LoginGate.tsx');
  assert.ok(loginGateSrc.includes('login-quick-trial-btn') && loginGateSrc.includes('QuickTrialModal'));

  const landingSrc = readSrc('src/app/gioi-thieu/page.tsx');
  assert.ok(landingSrc.includes('LandingTrialButton'));

  // 3 listening questions all ship real static MP3 files in public/audio/
  const listeningQs = PLACEMENT_TEST_QUESTIONS.filter((q) => q.skill === 'listening');
  assert.equal(listeningQs.length, 3);
  for (const q of listeningQs) {
    assert.ok(q.audioUrl && q.audioUrl.startsWith('/audio/placement-'), `Missing static MP3 for ${q.id}`);
    const mp3Path = path.join(ROOT, 'public', q.audioUrl.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(mp3Path), `MP3 file missing on disk: ${mp3Path}`);
    assert.ok(fs.statSync(mp3Path).size > 10_000, `MP3 file too small: ${mp3Path}`);
  }
  const v4 = PLACEMENT_TEST_QUESTIONS.find((q) => q.id === 'pt-v4');
  assert.ok(v4 && !/exacerbate/i.test(JSON.stringify(v4)), 'pt-v4 should use practical TOEIC business vocab instead of exacerbate');

  const wizardSrc = readSrc('src/components/OnboardingWizard.tsx');
  assert.ok(wizardSrc.includes('placement-dont-know-btn'));
  assert.ok(wizardSrc.includes('placement-review-toggle-btn'));
  assert.ok(wizardSrc.includes('placement-review-list'));
});

test('UX-205 — Web Media Session API + audioCurrentSec persistence in ExamDraftStorage', () => {
  const listeningBarSrc = readSrc('src/components/exam/ListeningAudioBar.tsx');
  assert.ok(listeningBarSrc.includes('navigator.mediaSession') && listeningBarSrc.includes('MediaMetadata'));

  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, v); },
  };
  saveExamDraft(
    {
      examId: 'toeic-ai-450-t1-lc',
      examTitle: 'WordNest TOEIC 450–550 · Bộ 1 (LC)',
      mode: 'tutor',
      answers: {},
      flagged: {},
      qIndex: 5,
      remainingSec: 2500,
      totalQuestions: 100,
      audioCurrentSec: 184,
    },
    mockStorage
  );
  const loaded = loadExamDraft('toeic-ai-450-t1-lc', mockStorage);
  assert.ok(loaded, 'Draft with audioCurrentSec >= 3 must persist even before answering');
  assert.equal(loaded.audioCurrentSec, 184);
  clearExamDraft('toeic-ai-450-t1-lc', mockStorage);
});
