'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Pause, Play } from 'lucide-react';
import { computeRemainingSecondsFromDeadline, formatClock } from './studio-helpers';

export const LISTENING_MOCK_GRACE_SEC = 15;

export interface ListeningMockAudioGuardState {
  isListeningExam: boolean;
  hasAudioSource: boolean;
  hasAudioStarted: boolean;
  isAudioPlaying: boolean;
  audioCurrentSec: number;
  audioDurationSec: number;
  q100EndSec?: number | null;
  audioEndedAtMs?: number | null;
}

export function createListeningAudioGuardState(params: {
  isListeningExam: boolean;
  hasAudioSource: boolean;
  q100EndSec?: number | null;
}): ListeningMockAudioGuardState {
  return {
    isListeningExam: params.isListeningExam,
    hasAudioSource: params.hasAudioSource,
    hasAudioStarted: false,
    isAudioPlaying: false,
    audioCurrentSec: 0,
    audioDurationSec: 0,
    q100EndSec: params.q100EndSec ?? null,
    audioEndedAtMs: null,
  };
}

/**
 * MR-19 / R3-MED-2: Resets all mutable Listening audio guard fields in-place
 * whenever an exam is retaken (`examId`, `timerResetKey`, or `mode` changes).
 */
export function resetListeningAudioGuardState(
  guard: ListeningMockAudioGuardState,
  params: {
    isListeningExam: boolean;
    hasAudioSource: boolean;
    q100EndSec?: number | null;
  }
): ListeningMockAudioGuardState {
  guard.isListeningExam = params.isListeningExam;
  guard.hasAudioSource = params.hasAudioSource;
  guard.hasAudioStarted = false;
  guard.isAudioPlaying = false;
  guard.audioCurrentSec = 0;
  guard.audioDurationSec = 0;
  guard.q100EndSec = params.q100EndSec ?? null;
  guard.audioEndedAtMs = null;
  return guard;
}

/**
 * MR-19: Computes a safe total duration (in seconds) for Listening Mock exams.
 * Whenever actual audio duration (or Q100 end timestamp) exceeds `durationMin * 60`
 * (or comes within the 15s post-audio grace buffer), extends the deadline to
 * `Math.max(durationMin * 60, Math.ceil(actualAudioDurationSec) + 15)`.
 */
export function computeListeningMockSafeDurationSec(
  durationMin: number,
  actualAudioDurationSec?: number | null,
  q100EndSec?: number | null,
  graceSec: number = LISTENING_MOCK_GRACE_SEC
): number {
  const baseSec = Math.max(60, Math.round((Number.isFinite(durationMin) ? durationMin : 0) * 60));
  const audioDur =
    typeof actualAudioDurationSec === 'number' &&
    Number.isFinite(actualAudioDurationSec) &&
    actualAudioDurationSec > 0
      ? Math.ceil(actualAudioDurationSec)
      : 0;
  const q100End =
    typeof q100EndSec === 'number' && Number.isFinite(q100EndSec) && q100EndSec > 0
      ? Math.ceil(q100EndSec)
      : 0;
  const effectiveAudioSec = Math.max(audioDur, q100End);
  if (effectiveAudioSec <= 0) return baseSec;
  return Math.max(baseSec, effectiveAudioSec + Math.max(0, Math.ceil(graceSec)));
}

/**
 * MR-19: In Listening Mock mode with an audio track, holds the countdown clock
 * until actual audio playback begins so learners never lose exam time while
 * waiting for audio buffering or reading directions before pressing Play.
 */
export function shouldHoldTimerForListeningAudioStart(params: {
  mode: 'tutor' | 'mock' | 'review';
  isListeningExam: boolean;
  hasAudioSource: boolean;
  hasAudioStarted: boolean;
}): boolean {
  return (
    params.mode === 'mock' &&
    params.isListeningExam &&
    params.hasAudioSource &&
    !params.hasAudioStarted
  );
}

/**
 * MR-19: Prevents premature auto-submit in Listening Mock mode while audio is
 * still actively playing before Q100 finishes, or within the 15-second grace
 * window immediately following audio completion.
 */
export function shouldDeferAutoSubmitForActiveAudio(params: {
  mode: 'tutor' | 'mock' | 'review';
  isListeningExam: boolean;
  isAudioPlaying: boolean;
  audioCurrentSec: number;
  audioDurationSec: number;
  q100EndSec?: number | null;
  audioEndedAtMs?: number | null;
  nowMs?: number;
  graceSec?: number;
}): { defer: boolean; remainingGraceSec: number } {
  if (params.mode !== 'mock' || !params.isListeningExam) {
    return { defer: false, remainingGraceSec: 0 };
  }
  const graceSec = Math.max(0, Math.ceil(params.graceSec ?? LISTENING_MOCK_GRACE_SEC));
  const audioDur =
    Number.isFinite(params.audioDurationSec) && params.audioDurationSec > 0
      ? params.audioDurationSec
      : 0;
  const q100End =
    typeof params.q100EndSec === 'number' && Number.isFinite(params.q100EndSec) && params.q100EndSec > 0
      ? params.q100EndSec
      : 0;
  const targetEndSec = Math.max(audioDur, q100End);
  const currentSec =
    Number.isFinite(params.audioCurrentSec) && params.audioCurrentSec >= 0
      ? params.audioCurrentSec
      : 0;

  if (params.isAudioPlaying && (targetEndSec <= 0 || currentSec < targetEndSec)) {
    const remainingAudioSec = targetEndSec > 0 ? Math.max(1, Math.ceil(targetEndSec - currentSec)) : 1;
    return {
      defer: true,
      remainingGraceSec: remainingAudioSec + graceSec,
    };
  }

  if (
    typeof params.audioEndedAtMs === 'number' &&
    Number.isFinite(params.audioEndedAtMs) &&
    params.audioEndedAtMs > 0
  ) {
    const nowMs = params.nowMs ?? Date.now();
    const elapsedSinceEndSec = Math.max(0, (nowMs - params.audioEndedAtMs) / 1000);
    if (elapsedSinceEndSec < graceSec) {
      return {
        defer: true,
        remainingGraceSec: Math.max(1, Math.ceil(graceSec - elapsedSinceEndSec)),
      };
    }
  }

  return { defer: false, remainingGraceSec: 0 };
}

/**
 * MR-19 / R3-MED-2: Evaluates a zero-second timer tick in `mock` mode.
 * - First defers if `shouldDeferAutoSubmitForActiveAudio` reports active audio or grace window.
 * - Then invokes `onTimeUp()`; if `onTimeUp()` returns `false` (e.g., active audio race),
 *   auto-submit is NOT locked (`fired: false`) and the caller MUST re-arm the deadline
 *   with `rearmSec` seconds so auto-submit can never be permanently dropped.
 */
export function resolveTimeUpAttempt(params: {
  mode: 'tutor' | 'mock' | 'review';
  guard: ListeningMockAudioGuardState | null | undefined;
  nowMs: number;
  onTimeUp: () => boolean | void;
  graceSec?: number;
}): { fired: boolean; rearmSec: number } {
  if (params.mode !== 'mock') {
    return { fired: false, rearmSec: 0 };
  }
  const graceSec = Math.max(1, Math.ceil(params.graceSec ?? LISTENING_MOCK_GRACE_SEC));
  const checkDeferral = () =>
    params.guard
      ? shouldDeferAutoSubmitForActiveAudio({
          mode: params.mode,
          isListeningExam: params.guard.isListeningExam,
          isAudioPlaying: params.guard.isAudioPlaying,
          audioCurrentSec: params.guard.audioCurrentSec,
          audioDurationSec: params.guard.audioDurationSec,
          q100EndSec: params.guard.q100EndSec,
          audioEndedAtMs: params.guard.audioEndedAtMs,
          nowMs: params.nowMs,
          graceSec,
        })
      : { defer: false, remainingGraceSec: 0 };

  const preCheck = checkDeferral();
  if (preCheck.defer) {
    return { fired: false, rearmSec: Math.max(1, preCheck.remainingGraceSec) };
  }

  const accepted = params.onTimeUp();
  if (accepted === false) {
    const postCheck = checkDeferral();
    return {
      fired: false,
      rearmSec: postCheck.defer ? Math.max(1, postCheck.remainingGraceSec) : graceSec,
    };
  }

  return { fired: true, rearmSec: 0 };
}

export interface UseListeningMockAudioGuardParams {
  examId: string;
  isListeningExam: boolean;
  hasAudioSource: boolean;
  durationMin: number;
  mode: 'tutor' | 'mock' | 'review';
  timerResetKey?: number;
  timedSegments: ReadonlyArray<{ qStart: number; qEnd: number; endSec: number }>;
  onAudioPlayStateChange: (playing: boolean) => void;
  onAudioTimeUpdate: (info: {
    trackTitle: string;
    currentSec: number;
    durationSec: number;
    segmentUrl?: string;
    testIndex?: number;
  }) => void;
}

/**
 * MR-19 / R3-HIGH-3 / R3-MED-2:
 * Isolated Listening audio-sync hook extracted out of `ExamStudio.tsx`.
 * - Tracks audio start, live playback cursor, and actual MP3 duration.
 * - Automatically resets audio-start, duration, and guard ref state whenever `examId`,
 *   `mode`, `timerResetKey`, or explicit retake reset fires.
 */
export function useListeningMockAudioGuard({
  examId,
  isListeningExam,
  hasAudioSource,
  durationMin,
  mode,
  timerResetKey = 0,
  timedSegments,
  onAudioPlayStateChange,
  onAudioTimeUpdate,
}: UseListeningMockAudioGuardParams) {
  const [manualResetCount, setManualResetCount] = useState(0);
  const sessionKey = `${examId}::${mode}::${timerResetKey}::${manualResetCount}`;
  const [audioSession, setAudioSession] = useState<{
    key: string;
    started: boolean;
    durationSec: number;
  }>({ key: sessionKey, started: false, durationSec: 0 });

  const hasListeningAudioStarted = audioSession.key === sessionKey && audioSession.started;
  const actualListeningAudioDurationSec =
    audioSession.key === sessionKey ? audioSession.durationSec : 0;

  const q100EndSec = useMemo(() => {
    if (!isListeningExam || timedSegments.length === 0) return null;
    const q100Segs = timedSegments.filter(
      (s) => s.qStart <= 100 && s.qEnd >= 100 && Number.isFinite(s.endSec)
    );
    if (q100Segs.length === 0) return null;
    return Math.max(...q100Segs.map((s) => s.endSec));
  }, [isListeningExam, timedSegments]);

  const listeningAudioGuardRef = useRef<ListeningMockAudioGuardState | null>(
    createListeningAudioGuardState({
      isListeningExam,
      hasAudioSource,
      q100EndSec,
    })
  );

  const metaRef = useRef({ isListeningExam, hasAudioSource, q100EndSec });
  useEffect(() => {
    metaRef.current = { isListeningExam, hasAudioSource, q100EndSec };
    if (!listeningAudioGuardRef.current) return;
    listeningAudioGuardRef.current.isListeningExam = isListeningExam;
    listeningAudioGuardRef.current.hasAudioSource = hasAudioSource;
    listeningAudioGuardRef.current.q100EndSec = q100EndSec;
  }, [isListeningExam, hasAudioSource, q100EndSec]);

  // Reset mutable guard ref whenever examId, mode, or timerResetKey changes (retake safety)
  const prevSessionKeyRef = useRef(sessionKey);
  useEffect(() => {
    if (prevSessionKeyRef.current === sessionKey) return;
    prevSessionKeyRef.current = sessionKey;
    if (listeningAudioGuardRef.current) {
      resetListeningAudioGuardState(listeningAudioGuardRef.current, metaRef.current);
    }
  }, [sessionKey]);

  const resetListeningAudioGuard = useCallback(() => {
    if (listeningAudioGuardRef.current) {
      resetListeningAudioGuardState(listeningAudioGuardRef.current, metaRef.current);
    }
    setManualResetCount((c) => c + 1);
  }, []);

  const safeListeningTotalDurationSec = useMemo(
    () =>
      isListeningExam && mode === 'mock'
        ? computeListeningMockSafeDurationSec(
            durationMin,
            actualListeningAudioDurationSec,
            q100EndSec
          )
        : Math.max(60, Math.round(durationMin * 60)),
    [isListeningExam, mode, durationMin, actualListeningAudioDurationSec, q100EndSec]
  );

  const waitingForAudioStart = shouldHoldTimerForListeningAudioStart({
    mode,
    isListeningExam,
    hasAudioSource,
    hasAudioStarted: hasListeningAudioStarted,
  });

  const handleStudioAudioPlayStateChange = useCallback(
    (playing: boolean) => {
      onAudioPlayStateChange(playing);
      const guard = listeningAudioGuardRef.current;
      if (guard) {
        guard.isAudioPlaying = playing;
        if (playing) {
          guard.hasAudioStarted = true;
          guard.audioEndedAtMs = null;
        } else if (
          guard.audioDurationSec > 0 &&
          guard.audioCurrentSec >= Math.max(0, guard.audioDurationSec - 2) &&
          guard.audioEndedAtMs === null
        ) {
          guard.audioEndedAtMs = Date.now();
        }
      }
      if (playing) {
        setAudioSession((prev) =>
          prev.key === sessionKey && prev.started
            ? prev
            : {
                key: sessionKey,
                started: true,
                durationSec: prev.key === sessionKey ? prev.durationSec : 0,
              }
        );
      }
    },
    [onAudioPlayStateChange, sessionKey]
  );

  const handleStudioAudioTimeUpdate = useCallback(
    (info: {
      trackTitle: string;
      currentSec: number;
      durationSec: number;
      segmentUrl?: string;
      testIndex?: number;
    }) => {
      onAudioTimeUpdate(info);
      const guard = listeningAudioGuardRef.current;
      let startedNow = false;
      if (guard) {
        guard.audioCurrentSec = Math.max(0, info.currentSec || 0);
        if (Number.isFinite(info.durationSec) && info.durationSec > 0) {
          guard.audioDurationSec = info.durationSec;
        }
        if (info.currentSec > 0 && guard.isAudioPlaying && !guard.hasAudioStarted) {
          guard.hasAudioStarted = true;
          startedNow = true;
        }
      }
      const hasValidDuration = Number.isFinite(info.durationSec) && info.durationSec > 0;
      if (startedNow || hasValidDuration) {
        setAudioSession((prev) => {
          const prevStarted = prev.key === sessionKey ? prev.started : false;
          const prevDur = prev.key === sessionKey ? prev.durationSec : 0;
          const nextStarted = prevStarted || startedNow;
          const nextDur =
            hasValidDuration && info.durationSec > prevDur ? info.durationSec : prevDur;
          if (prev.key === sessionKey && nextStarted === prevStarted && nextDur === prevDur) {
            return prev;
          }
          return { key: sessionKey, started: nextStarted, durationSec: nextDur };
        });
      }
    },
    [onAudioTimeUpdate, sessionKey]
  );

  const shouldDeferAutoSubmitNow = useCallback(
    (nowMs?: number) => {
      const guard = listeningAudioGuardRef.current;
      if (!guard || mode !== 'mock') return false;
      return shouldDeferAutoSubmitForActiveAudio({
        mode,
        isListeningExam: guard.isListeningExam,
        isAudioPlaying: guard.isAudioPlaying,
        audioCurrentSec: guard.audioCurrentSec,
        audioDurationSec: guard.audioDurationSec,
        q100EndSec: guard.q100EndSec,
        audioEndedAtMs: guard.audioEndedAtMs,
        nowMs,
      }).defer;
    },
    [mode]
  );

  return {
    listeningAudioGuardRef,
    safeListeningTotalDurationSec,
    waitingForAudioStart,
    handleStudioAudioPlayStateChange,
    handleStudioAudioTimeUpdate,
    shouldDeferAutoSubmitNow,
    resetListeningAudioGuard,
  };
}

export interface ExamCountdownTimerProps {
  durationSec: number;
  /** Optional safe total budget (seconds) when Listening audio duration exceeds base exam durationMin*60. */
  safeTotalDurationSec?: number;
  mode: 'tutor' | 'mock' | 'review';
  paused?: boolean;
  /** MR-19: Optional ref holding live Listening audio playback state so mock mode never auto-submits mid-audio. */
  listeningAudioGuardRef?: React.RefObject<ListeningMockAudioGuardState | null>;
  /** MR-19: Holds timer in Listening mock mode until the learner starts audio playback. */
  waitingForAudioStart?: boolean;
  onTogglePause?: () => void;
  /** Return `false` to defer auto-submit (e.g. active Listening audio race) and re-arm the timer. */
  onTimeUp: () => boolean | void;
  onTickSec?: (sec: number) => void;
}

/**
 * Isolated wall-clock countdown badge (H1 + T4-02 + MR-19):
 * - Anchors against `deadlineAt = Date.now() + remainingSec * 1000` so background tab throttling
 *   or OS sleep never causes clock drift.
 * - Syncs immediately on `visibilitychange` & window `focus`.
 * - In Listening `mock` mode: holds countdown until audio starts, expands deadline safely when
 *   actual audio exceeds `durationMin * 60`, and never auto-submits while audio is still playing
 *   before Q100 finishes + 15s grace.
 * - Fires `onTimeUp` strictly once when `mode === 'mock'` reaches 0 and audio guard permits.
 * - Only triggers local React re-render when the integer second changes.
 */
export const ExamCountdownTimer = React.memo(function ExamCountdownTimer({
  durationSec,
  safeTotalDurationSec,
  mode,
  paused = false,
  listeningAudioGuardRef,
  waitingForAudioStart = false,
  onTogglePause,
  onTimeUp,
  onTickSec,
}: ExamCountdownTimerProps) {
  const initialSec = Math.max(0, Math.floor(durationSec));
  const [remainingSec, setRemainingSec] = useState(initialSec);
  const remainingSecRef = useRef(initialSec);
  const appliedSafeTotalRef = useRef(
    Math.max(initialSec, Math.floor(safeTotalDurationSec ?? initialSec))
  );
  const deadlineAtRef = useRef<number | null>(null);
  const timeUpFiredRef = useRef(false);
  const onTimeUpRef = useRef(onTimeUp);
  const onTickSecRef = useRef(onTickSec);

  useEffect(() => {
    onTimeUpRef.current = onTimeUp;
    onTickSecRef.current = onTickSec;
  }, [onTimeUp, onTickSec]);

  useEffect(() => {
    onTickSecRef.current?.(remainingSecRef.current);
  }, []);

  // MR-19: When actual audio metadata reveals a duration exceeding base budget,
  // extend the live countdown and deadline by the exact delta without resetting elapsed time.
  useEffect(() => {
    if (mode === 'review') return;
    const nextSafe = Math.floor(safeTotalDurationSec ?? 0);
    if (!Number.isFinite(nextSafe) || nextSafe <= appliedSafeTotalRef.current) return;
    const deltaSec = nextSafe - appliedSafeTotalRef.current;
    appliedSafeTotalRef.current = nextSafe;

    const nextRem = remainingSecRef.current + deltaSec;
    remainingSecRef.current = nextRem;
    if (deadlineAtRef.current !== null) {
      deadlineAtRef.current += deltaSec * 1000;
    }
    setRemainingSec(nextRem);
    onTickSecRef.current?.(nextRem);
  }, [safeTotalDurationSec, mode]);

  const effectivelyPaused = paused || waitingForAudioStart;

  useEffect(() => {
    if (mode === 'review' || effectivelyPaused) {
      deadlineAtRef.current = null;
      return;
    }

    const startRem = remainingSecRef.current;
    const deadlineAt = Date.now() + startRem * 1000;
    deadlineAtRef.current = deadlineAt;

    const syncFromClock = () => {
      if (deadlineAtRef.current === null) return;
      const nowMs = Date.now();
      let next = computeRemainingSecondsFromDeadline(deadlineAtRef.current, nowMs);

      if (next === 0 && mode === 'mock' && !timeUpFiredRef.current) {
        timeUpFiredRef.current = true;
        const outcome = resolveTimeUpAttempt({
          mode,
          guard: listeningAudioGuardRef?.current,
          nowMs,
          onTimeUp: () => onTimeUpRef.current(),
        });
        if (outcome.fired) {
          if (remainingSecRef.current !== 0) {
            remainingSecRef.current = 0;
            setRemainingSec(0);
            onTickSecRef.current?.(0);
          }
          return;
        }
        // Deferred by active audio or callback returning false: unlock and re-arm deadline
        timeUpFiredRef.current = false;
        next = Math.max(1, outcome.rearmSec);
        deadlineAtRef.current = nowMs + next * 1000;
      }

      if (next !== remainingSecRef.current) {
        remainingSecRef.current = next;
        setRemainingSec(next);
        onTickSecRef.current?.(next);
      }
    };

    const timer = window.setInterval(syncFromClock, 500);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncFromClock();
      }
    };
    const handleFocus = () => {
      syncFromClock();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    syncFromClock();

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      if (deadlineAtRef.current !== null) {
        const frozen = computeRemainingSecondsFromDeadline(deadlineAtRef.current, Date.now());
        remainingSecRef.current = frozen;
        onTickSecRef.current?.(frozen);
        deadlineAtRef.current = null;
      }
    };
  }, [mode, effectivelyPaused, listeningAudioGuardRef]);

  const isLowTime = mode !== 'review' && !waitingForAudioStart && remainingSec <= 180;
  return (
    <div className="inline-flex items-center gap-1">
      <div
        data-testid="exam-countdown-timer"
        data-waiting-audio={waitingForAudioStart ? 'true' : 'false'}
        title={
          waitingForAudioStart
            ? 'Đồng hồ sẽ tự bắt đầu đếm ngược ngay khi bạn bấm phát băng nghe'
            : undefined
        }
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-mono text-xs font-bold tabular-nums"
        style={{
          borderColor:
            paused || waitingForAudioStart
              ? 'var(--accent)'
              : isLowTime
                ? 'rgba(220,38,38,0.45)'
                : 'var(--border)',
          backgroundColor:
            paused || waitingForAudioStart
              ? 'var(--accent-soft)'
              : isLowTime
                ? 'rgba(220,38,38,0.08)'
                : 'var(--bg)',
          color:
            paused || waitingForAudioStart
              ? 'var(--accent-text)'
              : isLowTime
                ? '#DC2626'
                : 'var(--text)',
        }}
      >
        <Clock className="w-3.5 h-3.5" />
        {formatClock(remainingSec)}
      </div>
      {mode !== 'review' && onTogglePause && (
        <button
          type="button"
          data-testid="btn-exam-pause-timer"
          onClick={onTogglePause}
          aria-label={paused ? 'Tiếp tục làm bài' : 'Tạm dừng đồng hồ'}
          title={paused ? 'Tiếp tục làm bài' : 'Tạm dừng đồng hồ khi có việc bận'}
          className="w-8 h-8 rounded-xl border inline-flex items-center justify-center cursor-pointer hover:opacity-85 shrink-0"
          style={{
            borderColor: paused ? 'var(--accent)' : 'var(--border)',
            backgroundColor: paused ? 'var(--accent)' : 'var(--bg)',
            color: paused ? '#fff' : 'var(--text2)',
          }}
        >
          {paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
        </button>
      )}
    </div>
  );
});
