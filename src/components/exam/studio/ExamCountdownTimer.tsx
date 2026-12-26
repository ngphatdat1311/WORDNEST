'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { formatClock } from './studio-helpers';

export interface ExamCountdownTimerProps {
  durationSec: number;
  mode: 'tutor' | 'mock' | 'review';
  onTimeUp: () => void;
  onTickSec?: (sec: number) => void;
}

/**
 * Isolated 1s countdown badge (H1): prevents the 1s setInterval tick from re-rendering
 * the entire 100-question ExamStudio & WordPaperEditor tree every second!
 */
export const ExamCountdownTimer = React.memo(function ExamCountdownTimer({
  durationSec,
  mode,
  onTimeUp,
  onTickSec,
}: ExamCountdownTimerProps) {
  const [remainingSec, setRemainingSec] = useState(durationSec);
  const onTimeUpRef = useRef(onTimeUp);
  const onTickSecRef = useRef(onTickSec);
  useEffect(() => {
    onTimeUpRef.current = onTimeUp;
    onTickSecRef.current = onTickSec;
  }, [onTimeUp, onTickSec]);

  useEffect(() => {
    onTickSecRef.current?.(remainingSec);
  }, [remainingSec]);

  useEffect(() => {
    if (mode === 'review') return;
    const timer = setInterval(() => {
      setRemainingSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    if (mode === 'mock' && remainingSec === 0) {
      onTimeUpRef.current();
    }
  }, [mode, remainingSec]);

  const isLowTime = mode !== 'review' && remainingSec <= 180;
  return (
    <div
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
