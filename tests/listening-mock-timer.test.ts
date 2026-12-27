import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import {
  MAX_AUDIO_TRANSCRIPT_DRIFT_SEC,
  MAX_LISTENING_AUDIO_DURATION_SEC,
  assertBuiltToeicAudioValidity,
  validateBuiltToeicAudioDuration,
} from '../scripts/build-toeic-audio.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SRC_ROOT = path.join(REPO_ROOT, 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const candidateBase = path.join(SRC_ROOT, specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const full = candidateBase + ext;
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!fs.existsSync(candidateBase)) {
        for (const ext of ['.ts', '.tsx', '/index.ts']) {
          const full = candidateBase + ext;
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && (url.endsWith('.tsx') || url.endsWith('.ts'))) {
      const filePath = fileURLToPath(url);
      if (filePath.startsWith(SRC_ROOT)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const transpiled = ts.transpileModule(raw, {
          fileName: filePath,
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
            jsx: ts.JsxEmit.ReactJSX,
            esModuleInterop: true,
          },
        });
        return {
          format: 'module',
          source: transpiled.outputText,
          shortCircuit: true,
        };
      }
    }
    return nextLoad(url, context);
  },
});

const timerMod = (await import(
  pathToFileURL(path.join(SRC_ROOT, 'components/exam/studio/ExamCountdownTimer.tsx')).href
)) as {
  LISTENING_MOCK_GRACE_SEC: number;
  createListeningAudioGuardState: (params: {
    isListeningExam: boolean;
    hasAudioSource: boolean;
    q100EndSec?: number | null;
  }) => {
    isListeningExam: boolean;
    hasAudioSource: boolean;
    hasAudioStarted: boolean;
    isAudioPlaying: boolean;
    audioCurrentSec: number;
    audioDurationSec: number;
    q100EndSec?: number | null;
    audioEndedAtMs?: number | null;
  };
  resetListeningAudioGuardState: (
    guard: {
      isListeningExam: boolean;
      hasAudioSource: boolean;
      hasAudioStarted: boolean;
      isAudioPlaying: boolean;
      audioCurrentSec: number;
      audioDurationSec: number;
      q100EndSec?: number | null;
      audioEndedAtMs?: number | null;
    },
    params: {
      isListeningExam: boolean;
      hasAudioSource: boolean;
      q100EndSec?: number | null;
    }
  ) => {
    isListeningExam: boolean;
    hasAudioSource: boolean;
    hasAudioStarted: boolean;
    isAudioPlaying: boolean;
    audioCurrentSec: number;
    audioDurationSec: number;
    q100EndSec?: number | null;
    audioEndedAtMs?: number | null;
  };
  resolveTimeUpAttempt: (params: {
    mode: 'tutor' | 'mock' | 'review';
    guard: {
      isListeningExam: boolean;
      hasAudioSource: boolean;
      hasAudioStarted: boolean;
      isAudioPlaying: boolean;
      audioCurrentSec: number;
      audioDurationSec: number;
      q100EndSec?: number | null;
      audioEndedAtMs?: number | null;
    } | null;
    nowMs: number;
    onTimeUp: () => boolean | void;
    graceSec?: number;
  }) => { fired: boolean; rearmSec: number };
  computeListeningMockSafeDurationSec: (
    durationMin: number,
    actualAudioDurationSec?: number | null,
    q100EndSec?: number | null,
    graceSec?: number
  ) => number;
  shouldHoldTimerForListeningAudioStart: (params: {
    mode: 'tutor' | 'mock' | 'review';
    isListeningExam: boolean;
    hasAudioSource: boolean;
    hasAudioStarted: boolean;
  }) => boolean;
  shouldDeferAutoSubmitForActiveAudio: (params: {
    mode: 'tutor' | 'mock' | 'review';
    isListeningExam: boolean;
    isAudioPlaying: boolean;
    audioCurrentSec: number;
    audioDurationSec: number;
    q100EndSec?: number | null;
    audioEndedAtMs?: number | null;
    nowMs?: number;
    graceSec?: number;
  }) => { defer: boolean; remainingGraceSec: number };
};

const {
  LISTENING_MOCK_GRACE_SEC,
  createListeningAudioGuardState,
  resetListeningAudioGuardState,
  resolveTimeUpAttempt,
  computeListeningMockSafeDurationSec,
  shouldDeferAutoSubmitForActiveAudio,
  shouldHoldTimerForListeningAudioStart,
} = timerMod;

describe('MR-18: Build-Time TOEIC Listening Audio Duration & Sync Gate', () => {
  it('passes valid Listening audio (<= 2640s, drift <= 2s, Q100.endSec <= 2640s)', () => {
    const res = validateBuiltToeicAudioDuration({
      examId: 'toeic-ai-600-t2-lc',
      ffprobeDurationSec: 2611.1,
      transcript: {
        examId: 'toeic-ai-600-t2-lc',
        totalDurationSec: 2611,
        segments: [
          { qStart: 71, qEnd: 100, startSec: 1850, endSec: 1865, text: 'Directions' },
          { qStart: 98, qEnd: 100, startSec: 2530, endSec: 2611, text: 'Q98-100 talk' },
        ],
      },
    });
    assert.equal(res.ok, true);
    assert.equal(res.errors.length, 0);
    assert.equal(res.q100EndSec, 2611);
    assert.doesNotThrow(() =>
      assertBuiltToeicAudioValidity({
        examId: 'toeic-ai-600-t2-lc',
        ffprobeDurationSec: 2640.0,
        transcript: {
          examId: 'toeic-ai-600-t2-lc',
          totalDurationSec: 2640,
          segments: [{ qStart: 98, qEnd: 100, startSec: 2550, endSec: 2640, text: 'Q98-100' }],
        },
      })
    );
  });

  it('rejects oversized MP3 (> 2640s), transcript drift (> 2s), and Q100.endSec > 2640s with clear errors', () => {
    assert.equal(MAX_LISTENING_AUDIO_DURATION_SEC, 2640);
    assert.equal(MAX_AUDIO_TRANSCRIPT_DRIFT_SEC, 2);

    const overCap = validateBuiltToeicAudioDuration({
      examId: 'toeic-ai-850-t2-lc',
      ffprobeDurationSec: 3304.3,
      transcript: {
        examId: 'toeic-ai-850-t2-lc',
        totalDurationSec: 3304,
        segments: [{ qStart: 98, qEnd: 100, startSec: 3200, endSec: 3304, text: 'Q98-100' }],
      },
    });
    assert.equal(overCap.ok, false);
    assert.ok(overCap.errors.some((e) => e.includes('ffprobeDurationSec') && e.includes('2640s')));
    assert.ok(overCap.errors.some((e) => e.includes('Q100.endSec') && e.includes('2640s')));

    const driftFail = validateBuiltToeicAudioDuration({
      examId: 'toeic-ai-drift-lc',
      ffprobeDurationSec: 2500.0,
      transcript: {
        examId: 'toeic-ai-drift-lc',
        totalDurationSec: 2505,
        segments: [{ qStart: 98, qEnd: 100, startSec: 2420, endSec: 2500, text: 'Q98-100' }],
      },
    });
    assert.equal(driftFail.ok, false);
    assert.ok(driftFail.errors.some((e) => e.includes('exceeds allowed drift 2s')));

    assert.throws(
      () =>
        assertBuiltToeicAudioValidity({
          examId: 'toeic-ai-over-q100',
          ffprobeDurationSec: 2639,
          transcript: {
            examId: 'toeic-ai-over-q100',
            totalDurationSec: 2639,
            segments: [{ qStart: 98, qEnd: 100, startSec: 2570, endSec: 2645, text: 'Q98-100' }],
          },
        }),
      /Q100\.endSec=2645s.*exceeds hard cap 2640s/
    );
  });
});

describe('MR-19: Defensive Listening Mock Timer', () => {
  it('computes safe deadline Math.max(durationMin*60, ceil(actualAudioDurationSec) + 15)', () => {
    assert.equal(LISTENING_MOCK_GRACE_SEC, 15);
    // Standard compliant 43m31s audio inside 45m mock exam -> stays 2700s
    assert.equal(computeListeningMockSafeDurationSec(45, 2611.1), 2700);
    // Unknown audio duration -> stays 2700s
    assert.equal(computeListeningMockSafeDurationSec(45, 0), 2700);
    assert.equal(computeListeningMockSafeDurationSec(45, null), 2700);
    // Oversized 45m58s (450-t1-lc) -> ceil(2758.1) + 15 = 2774s
    assert.equal(computeListeningMockSafeDurationSec(45, 2758.1), 2774);
    // Oversized 55m04s (850-t2-lc) -> ceil(3304.3) + 15 = 3320s
    assert.equal(computeListeningMockSafeDurationSec(45, 3304.3), 3320);
    // Uses Q100 endSec if greater than audioDurationSec
    assert.equal(computeListeningMockSafeDurationSec(45, 2600, 2710), 2725);
  });

  it('holds countdown in Listening mock mode until actual audio playback starts', () => {
    assert.equal(
      shouldHoldTimerForListeningAudioStart({
        mode: 'mock',
        isListeningExam: true,
        hasAudioSource: true,
        hasAudioStarted: false,
      }),
      true
    );
    assert.equal(
      shouldHoldTimerForListeningAudioStart({
        mode: 'mock',
        isListeningExam: true,
        hasAudioSource: true,
        hasAudioStarted: true,
      }),
      false
    );
    // Reading mock exam starts immediately (never waits for audio)
    assert.equal(
      shouldHoldTimerForListeningAudioStart({
        mode: 'mock',
        isListeningExam: false,
        hasAudioSource: false,
        hasAudioStarted: false,
      }),
      false
    );
    // Tutor mode never holds timer
    assert.equal(
      shouldHoldTimerForListeningAudioStart({
        mode: 'tutor',
        isListeningExam: true,
        hasAudioSource: true,
        hasAudioStarted: false,
      }),
      false
    );
  });

  it('never forces auto-submit while audio is actively playing before Q100 finishes + 15s grace', () => {
    // Active audio at 52:00 / 55:04 (184s left) -> must defer with 184 + 15 = 199s
    const midAudio = shouldDeferAutoSubmitForActiveAudio({
      mode: 'mock',
      isListeningExam: true,
      isAudioPlaying: true,
      audioCurrentSec: 3120,
      audioDurationSec: 3304,
    });
    assert.equal(midAudio.defer, true);
    assert.equal(midAudio.remainingGraceSec, 199);

    // Audio just finished 5 seconds ago -> still within 15s grace (10s left)
    const tEnd = 1_750_000_000_000;
    const inGrace = shouldDeferAutoSubmitForActiveAudio({
      mode: 'mock',
      isListeningExam: true,
      isAudioPlaying: false,
      audioCurrentSec: 3304,
      audioDurationSec: 3304,
      audioEndedAtMs: tEnd,
      nowMs: tEnd + 5_000,
    });
    assert.equal(inGrace.defer, true);
    assert.equal(inGrace.remainingGraceSec, 10);

    // Audio finished 16 seconds ago -> grace elapsed, auto-submit allowed
    const afterGrace = shouldDeferAutoSubmitForActiveAudio({
      mode: 'mock',
      isListeningExam: true,
      isAudioPlaying: false,
      audioCurrentSec: 3304,
      audioDurationSec: 3304,
      audioEndedAtMs: tEnd,
      nowMs: tEnd + 16_000,
    });
    assert.equal(afterGrace.defer, false);
    assert.equal(afterGrace.remainingGraceSec, 0);

    // Non-listening Reading mock exam -> never deferred
    const rcMock = shouldDeferAutoSubmitForActiveAudio({
      mode: 'mock',
      isListeningExam: false,
      isAudioPlaying: true,
      audioCurrentSec: 100,
      audioDurationSec: 3000,
    });
    assert.equal(rcMock.defer, false);
  });

  it('R3-MED-2: resets all Listening audio guard fields cleanly on exam retake (examId / timerResetKey / mode reset)', () => {
    const guard = createListeningAudioGuardState({
      isListeningExam: true,
      hasAudioSource: true,
      q100EndSec: 2611,
    });
    // Simulate a completed prior Listening mock attempt
    guard.hasAudioStarted = true;
    guard.isAudioPlaying = true;
    guard.audioCurrentSec = 2610;
    guard.audioDurationSec = 2611;
    guard.audioEndedAtMs = 1_750_000_000_000;

    // Retake resets all mutable audio tracking state back to fresh initial values
    resetListeningAudioGuardState(guard, {
      isListeningExam: true,
      hasAudioSource: true,
      q100EndSec: 2611,
    });

    assert.equal(guard.hasAudioStarted, false);
    assert.equal(guard.isAudioPlaying, false);
    assert.equal(guard.audioCurrentSec, 0);
    assert.equal(guard.audioDurationSec, 0);
    assert.equal(guard.audioEndedAtMs, null);
    assert.equal(guard.q100EndSec, 2611);
    assert.equal(
      shouldHoldTimerForListeningAudioStart({
        mode: 'mock',
        isListeningExam: guard.isListeningExam,
        hasAudioSource: guard.hasAudioSource,
        hasAudioStarted: guard.hasAudioStarted,
      }),
      true,
      'After retake reset, timer must hold again until learner starts audio'
    );
  });

  it('R3-MED-2: never permanently drops auto-submit when onTimeUp returns false (re-arms deadline & fires after grace)', () => {
    const guard = createListeningAudioGuardState({
      isListeningExam: true,
      hasAudioSource: true,
      q100EndSec: 2600,
    });
    guard.hasAudioStarted = true;
    guard.audioDurationSec = 2600;
    guard.audioCurrentSec = 2595;
    guard.isAudioPlaying = true;

    let callbackCalls = 0;
    const t0 = 1_760_000_000_000;

    // 1) Guard pre-check detects active audio -> defers without calling onTimeUp and returns rearmSec
    const deferredByGuard = resolveTimeUpAttempt({
      mode: 'mock',
      guard,
      nowMs: t0,
      onTimeUp: () => {
        callbackCalls++;
        return true;
      },
    });
    assert.equal(deferredByGuard.fired, false);
    assert.equal(deferredByGuard.rearmSec, 20); // 5s audio left + 15s grace
    assert.equal(callbackCalls, 0);

    // 2) Race condition: pre-check passes (audio paused/stale), but onTimeUp detects active audio & returns false
    guard.isAudioPlaying = false;
    guard.audioEndedAtMs = null;
    const deferredByCallback = resolveTimeUpAttempt({
      mode: 'mock',
      guard,
      nowMs: t0 + 10_000,
      onTimeUp: () => {
        callbackCalls++;
        // Simulate concurrent audio end setting audioEndedAtMs inside race
        guard.audioEndedAtMs = t0 + 8_000;
        return false;
      },
    });
    assert.equal(deferredByCallback.fired, false, 'Must NOT lock timeUpFired when onTimeUp returns false');
    assert.equal(deferredByCallback.rearmSec, 13, 'Must re-arm deadline with remaining 13s grace');
    assert.equal(callbackCalls, 1);

    // 3) Fallback re-arm when onTimeUp returns false even with no guard deferral state
    const fallbackRearm = resolveTimeUpAttempt({
      mode: 'mock',
      guard: null,
      nowMs: t0 + 11_000,
      onTimeUp: () => {
        callbackCalls++;
        return false;
      },
    });
    assert.equal(fallbackRearm.fired, false);
    assert.equal(fallbackRearm.rearmSec, LISTENING_MOCK_GRACE_SEC);
    assert.equal(callbackCalls, 2);

    // 4) Once grace window elapses, next tick fires cleanly and locks auto-submit
    const finalSubmit = resolveTimeUpAttempt({
      mode: 'mock',
      guard,
      nowMs: t0 + 25_000, // 17s after audioEndedAtMs (t0 + 8_000) > 15s grace
      onTimeUp: () => {
        callbackCalls++;
        return true;
      },
    });
    assert.equal(finalSubmit.fired, true);
    assert.equal(finalSubmit.rearmSec, 0);
    assert.equal(callbackCalls, 3);
  });

  it('wires extracted useListeningMockAudioGuard cleanly across ExamStudio -> ExamHeaderBar -> ExamCountdownTimer & useExamDraft', () => {
    const studioSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/exam/ExamStudio.tsx'),
      'utf8'
    );
    const headerSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/exam/studio/ExamHeaderBar.tsx'),
      'utf8'
    );
    const timerSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/exam/studio/ExamCountdownTimer.tsx'),
      'utf8'
    );
    const draftSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/exam/studio/useExamDraft.ts'),
      'utf8'
    );

    assert.ok(studioSrc.includes('useListeningMockAudioGuard'));
    assert.ok(studioSrc.includes('shouldDeferAutoSubmitNow'));
    assert.ok(studioSrc.includes('onTimerReset: resetListeningAudioGuard'));
    assert.ok(studioSrc.includes('safeTotalDurationSec: safeListeningTotalDurationSec'));
    assert.ok(headerSrc.includes('waitingForAudioStart'));
    assert.ok(headerSrc.includes('listeningAudioGuardRef'));
    assert.ok(headerSrc.includes('onAutoSubmitOnTimeUp: () => boolean | void'));
    assert.ok(timerSrc.includes('export function useListeningMockAudioGuard'));
    assert.ok(timerSrc.includes('resolveTimeUpAttempt'));
    assert.ok(timerSrc.includes('resetListeningAudioGuardState'));
    assert.ok(timerSrc.includes('shouldDeferAutoSubmitForActiveAudio'));
    assert.ok(timerSrc.includes('safeTotalDurationSec'));
    assert.ok(draftSrc.includes('safeTotalDurationSec'));
    assert.ok(draftSrc.includes('onTimerReset'));
  });
});
