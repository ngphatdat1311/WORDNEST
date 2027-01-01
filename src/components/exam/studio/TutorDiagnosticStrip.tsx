'use client';

import React from 'react';
import { ArrowRight, Check, X } from 'lucide-react';

interface TutorDiagnosticStripProps {
  userChoice?: string;
  correctAnswer?: string;
  className?: string;
}

function normalizeChoiceLetter(raw?: string): string {
  const cleaned = (raw || '').trim().toUpperCase().replace(/[()]/g, '');
  return cleaned;
}

/**
 * Visual Wrong -> Right comparison strip shown at the top of Cô My's response
 * whenever the learner picked an incorrect option.
 */
export const TutorDiagnosticStrip = React.memo(function TutorDiagnosticStrip({
  userChoice,
  correctAnswer,
  className = '',
}: TutorDiagnosticStripProps) {
  const picked = normalizeChoiceLetter(userChoice);
  const right = normalizeChoiceLetter(correctAnswer);

  if (!picked || !right || picked === right) return null;

  return (
    <div
      data-testid="tutor-diagnostic-strip"
      className={`mb-2 flex flex-wrap items-center gap-1.5 text-[11px] font-bold ${className}`.trim()}
    >
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border"
        style={{
          backgroundColor: 'var(--red-soft)',
          borderColor: 'var(--red-border)',
          color: 'var(--red-text)',
        }}
      >
        <X className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Bạn chọn ({picked})</span>
      </span>
      <ArrowRight
        className="w-3.5 h-3.5 shrink-0"
        style={{ color: 'var(--text3)' }}
        aria-hidden="true"
      />
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border"
        style={{
          backgroundColor: 'var(--green-soft)',
          borderColor: 'var(--green-border)',
          color: 'var(--green-text)',
        }}
      >
        <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Đáp án đúng ({right})</span>
      </span>
    </div>
  );
});
