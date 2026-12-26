'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { computeRemainingSecondsFromDeadline, formatClock } from './studio-helpers';

export interface ExamCountdownTimerProps {
  durationSec: number;
  mode: 'tutor' | 'mock' | 'review';
  onTimeUp: () => void;
  onTickSec?: (sec: number) => void;
}

/**
 * Isolated wall-clock countdown badge (H1 + T4-02):
 * - Anchors against `deadlineAt = Date.now() + remainingSec * 1000` so background tab throttling
 *   or OS sleep never causes clock drift.
 * - Syncs immediately on `visibilitychange` & window `focus`.
 * - Fires `onTimeUp` strictly once when `mode === 'mock'` reaches 0.
 * - Only triggers local React re-render when the integer second changes.
 */
export const ExamCountdownTimer = React.memo(function ExamCountdownTimer({
  durationSec,
  mode,
  onTimeUp,
  onTickSec,
}: ExamCountdownTimerProps) {
  const initialSec = Math.max(0, Math.floor(durationSec));
  const [remainingSec, setRemainingSec] = useState(initialSec);
  const remainingSecRef = useRef(initialSec);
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

  useEffect(() => {
    if (mode === 'review') {
      deadlineAtRef.current = null;
      return;
    }

    const startRem = remainingSecRef.current;
    const deadlineAt = Date.now() + startRem * 1000;
    deadlineAtRef.current = deadlineAt;

    const syncFromClock = () => {
      if (deadlineAtRef.current === null) return;
      const next = computeRemainingSecondsFromDeadline(deadlineAtRef.current, Date.now());
      if (next !== remainingSecRef.current) {
        remainingSecRef.current = next;
        setRemainingSec(next);
        onTickSecRef.current?.(next);
      }
      if (next === 0 && mode === 'mock' && !timeUpFiredRef.current) {
        timeUpFiredRef.current = true;
        onTimeUpRef.current();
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
  }, [mode]);

  const isLowTime = mode !== 'review' && remainingSec <= 180;
  return (
    <div
      data-testid="exam-countdown-timer"
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-mono text-xs font-bold tabular-nums"
      style={{
        borderColor: isLowTime ? 'rgba(220,38,38,0.45)' : 'var(--border)',
        backgroundColor: isLowTime ? 'rgba(220,38,38,0.08)' : 'var(--bg)',
        color: isLowTime ? '#DC2626' : 'var(--text)',
      }}
    >
      <Clock className="w-3.5 h-3.5" />
      {formatClock(remainingSec)}
    </div>
  );
});
