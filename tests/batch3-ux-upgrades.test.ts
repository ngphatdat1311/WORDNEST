import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { PLAN_ENTITLEMENTS } from '../src/lib/plan-entitlements.ts';
import { mergeWordNestBackups } from '../src/lib/sync-merge.ts';
import { buildToeicAnalyticsReport } from '../src/lib/toeic-analytics.ts';
import type { ExamAttemptSummary } from '../src/types/exam.ts';
import type { WordNestBackupV1 } from '../src/types/wordnest.ts';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function makeBackup(overrides: Partial<WordNestBackupV1> = {}): WordNestBackupV1 {
  return {
    version: 1,
    exportedAt: '2026-12-27T00:00:00.000Z',
    words: [],
    examHistory: [],
    examMistakes: [],
    ...overrides,
  };
}

test('UX-301 — Part-only Practice Mode (scoped grading, weak-part direct launch, and LC Part audio seek)', () => {
  const editorSrc = readSrc('src/components/exam/WordPaperEditor.tsx');
  assert.ok(editorSrc.includes('initialPartNumber?: number | null'));
  assert.ok(editorSrc.includes('onActivePartChange?:'));

  const studioSrc = readSrc('src/components/exam/ExamStudio.tsx');
  assert.ok(studioSrc.includes('activePartScope'));
  assert.ok(studioSrc.includes('scopedExam'));

  const progressSrc = readSrc('src/components/ProgressView.tsx');
  assert.ok(progressSrc.includes('wn_exam_target_part'));
  assert.ok(progressSrc.includes('wn_exam_target_section'));

  const examViewSrc = readSrc('src/components/ExamView.tsx');
  assert.ok(examViewSrc.includes('wn_exam_target_part'));
  assert.ok(examViewSrc.includes('initialPartNumber={activeSession.initialPartNumber}'));
});

test('UX-302 — Pause Timer curtain, 100-Q Mock OMR Sheet, post-submit Review Filters, and Reopen History Exam', () => {
  const timerSrc = readSrc('src/components/exam/studio/ExamCountdownTimer.tsx');
  assert.ok(timerSrc.includes('btn-exam-pause-timer') && timerSrc.includes('paused?: boolean'));

  const headerSrc = readSrc('src/components/exam/studio/ExamHeaderBar.tsx');
  assert.ok(headerSrc.includes('exam-paused-overlay') && headerSrc.includes('btn-resume-paused-exam'));

  const omrSrc = readSrc('src/components/exam/studio/MockOmrSheet.tsx');
  assert.ok(omrSrc.includes('mock-omr-sheet') && omrSrc.includes('omr-cell-'));

  const tutorPanelSrc = readSrc('src/components/exam/studio/TutorDrawerPanel.tsx');
  assert.ok(tutorPanelSrc.includes('<MockOmrSheet'));

  const editorSrc = readSrc('src/components/exam/WordPaperEditor.tsx');
  assert.ok(
    editorSrc.includes('review-filter-bar') &&
      editorSrc.includes('review-filter-${rf.id}') &&
      editorSrc.includes("id: 'wrong'") &&
      editorSrc.includes("id: 'flagged'")
  );

  const examViewSrc = readSrc('src/components/ExamView.tsx');
  assert.ok(examViewSrc.includes('btn-reopen-history-exam'));
});

test('UX-303 — 3-mode Paper Surface (Paper/Sepia/Dark), ProgressView dark-mode contrast tokens, Ctrl+K exam/deck indexing, and J/K/F/A-D shortcuts', () => {
  const cssSrc = readSrc('src/app/globals.css');
  assert.ok(cssSrc.includes('[data-paper-surface="sepia"]') && cssSrc.includes('[data-paper-surface="dark"]'));

  const editorSrc = readSrc('src/components/exam/WordPaperEditor.tsx');
  assert.ok(editorSrc.includes('paper-surface-toggle') && editorSrc.includes('data-paper-surface={paperSurface}'));

  const paletteSrc = readSrc('src/components/CommandPalette.tsx');
  assert.ok(paletteSrc.includes('AI_GENERATED_EXAM_SPECS') && paletteSrc.includes('ALL_VOCAB_DECKS'));
  assert.ok(paletteSrc.includes('wordnest:open-exam-id'));

  const shortcutsSrc = readSrc('src/components/exam/studio/useExamShortcuts.ts');
  assert.ok(shortcutsSrc.includes("key === 'J'") && shortcutsSrc.includes("key === 'K'") && shortcutsSrc.includes("key === 'F'"));
});

test('UX-304 — 3-device paid cap & cloud sync merge for examDrafts and 6-game Arcade stats', () => {
  assert.equal(PLAN_ENTITLEMENTS.free.maxActiveDevices, 2);
  assert.equal(PLAN_ENTITLEMENTS.self_study.maxActiveDevices, 3);
  assert.equal(PLAN_ENTITLEMENTS.pro.maxActiveDevices, 3);
  assert.equal(PLAN_ENTITLEMENTS.club.maxActiveDevices, 3);

  const local = makeBackup({
    examDrafts: {
      'toeic-ai-450-t1-rc': { updatedAt: '2026-12-27T01:00:00.000Z', answers: { q101: 'A' } },
      'toeic-ai-600-t1-lc': { updatedAt: '2026-12-27T02:00:00.000Z', answers: { q1: 'B' } },
    },
    arcadeSync: {
      profile: {
        xp: 120,
        coins: 45,
        daily: {
          date: '2026-12-27',
          gamesPlayed: 5,
          maxCombo: 6,
          correctWords: 32,
          claimedIds: ['q_daily_1'],
        },
      },
      scoreBoard: {
        flash_sprint: { bestScore: 420, bestStreak: 7, gamesPlayed: 3, lastPlayedAt: '2026-12-27T01:00:00.000Z' },
      },
    },
  });
  const remote = makeBackup({
    examDrafts: {
      'toeic-ai-450-t1-rc': { updatedAt: '2026-12-27T03:00:00.000Z', answers: { q101: 'C', q102: 'D' } },
      'toeic-ai-600-t1-lc': { updatedAt: '2026-12-26T20:00:00.000Z', answers: { q1: 'A' } },
    },
    arcadeSync: {
      profile: {
        xp: 240,
        coins: 80,
        daily: {
          date: '2026-12-27',
          gamesPlayed: 4,
          maxCombo: 9,
          correctWords: 48,
          claimedIds: ['q_daily_2'],
        },
      },
      scoreBoard: {
        flash_sprint: { bestScore: 380, bestStreak: 11, gamesPlayed: 5, lastPlayedAt: '2026-12-27T02:30:00.000Z' },
        boss_battle: { bestScore: 950, bestStreak: 5, gamesPlayed: 2, lastPlayedAt: '2026-12-27T02:00:00.000Z' },
      },
    },
  });

  const merged = mergeWordNestBackups(local, remote);
  const rcDraft = merged.examDrafts?.['toeic-ai-450-t1-rc'] as { answers?: Record<string, string> };
  const lcDraft = merged.examDrafts?.['toeic-ai-600-t1-lc'] as { answers?: Record<string, string> };
  assert.equal(rcDraft?.answers?.q101, 'C', 'Newer remote draft must win');
  assert.equal(lcDraft?.answers?.q1, 'B', 'Newer local draft must win');

  const arcadeProfile = merged.arcadeSync?.profile as {
    xp: number;
    coins: number;
    daily: { gamesPlayed: number; maxCombo: number; correctWords: number; claimedIds: string[] };
  };
  assert.equal(arcadeProfile.xp, 240);
  assert.equal(arcadeProfile.coins, 80);
  assert.equal(arcadeProfile.daily.gamesPlayed, 5);
  assert.equal(arcadeProfile.daily.maxCombo, 9);
  assert.equal(arcadeProfile.daily.correctWords, 48);
  assert.deepEqual([...arcadeProfile.daily.claimedIds].sort(), ['q_daily_1', 'q_daily_2']);

  const sprint = merged.arcadeSync?.scoreBoard?.flash_sprint as Record<string, unknown>;
  assert.equal(sprint.bestScore, 420);
  assert.equal(sprint.bestStreak, 11);
  assert.equal(sprint.gamesPlayed, 5);
  assert.ok(merged.arcadeSync?.scoreBoard?.boss_battle);
});

test('UX-305 — Separate drill vs full/section TOEIC forecast & Landscape/Dark/Copy-Image Share Card', () => {
  const fullRcAttempt: ExamAttemptSummary = {
    id: 'att-full-rc',
    examId: 'toeic-ai-600-t1-rc',
    examTitle: 'WordNest TOEIC 600-700 · Bộ 1 (RC)',
    track: 'toeic_lr',
    mode: 'mock',
    correctCount: 80,
    totalCount: 100,
    scoreLabel: '395/495',
    numericScore: 395,
    durationSec: 4200,
    completedAt: '2026-12-26T10:00:00.000Z',
    skillBreakdown: {
      toeic_part5: { correct: 24, total: 30 },
      toeic_part6: { correct: 12, total: 16 },
      toeic_part7: { correct: 44, total: 54 },
    },
  };
  const tinyDrillAttempt: ExamAttemptSummary = {
    id: 'att-tiny-drill',
    examId: 'wn-custom-123',
    examTitle: 'Đề tự lắp 10 câu',
    track: 'toeic_lr',
    mode: 'tutor',
    correctCount: 2,
    totalCount: 10,
    scoreLabel: '105/495',
    numericScore: 105,
    durationSec: 300,
    completedAt: '2026-12-27T01:00:00.000Z',
    skillBreakdown: {
      toeic_part5: { correct: 2, total: 10 },
    },
  };

  // Full RC attempt (80%) must NOT be dragged down to 20% by a 10-question custom drill
  const reportWithFull = buildToeicAnalyticsReport({
    examHistory: [fullRcAttempt, tinyDrillAttempt],
    examMistakes: [],
    studyGoalTrack: 'toeic_550',
    placementProfile: null,
  });
  assert.equal(reportWithFull.forecastBasis, 'full_exam');
  assert.ok(
    reportWithFull.predictedReading >= 350,
    `Full RC 80% should keep Reading forecast >= 350, got ${reportWithFull.predictedReading}`
  );

  // When only small drills exist, forecastBasis is marked drill_estimate
  const reportDrillOnly = buildToeicAnalyticsReport({
    examHistory: [tinyDrillAttempt],
    examMistakes: [],
    studyGoalTrack: 'toeic_550',
    placementProfile: null,
  });
  assert.equal(reportDrillOnly.forecastBasis, 'drill_estimate');

  const shareSrc = readSrc('src/components/ShareableResultCardModal.tsx');
  assert.ok(shareSrc.includes('share-aspect-landscape'));
  assert.ok(shareSrc.includes('share-card-theme-toggle'));
  assert.ok(shareSrc.includes('btn-copy-share-image'));
  assert.ok(shareSrc.includes('1200'));
});
