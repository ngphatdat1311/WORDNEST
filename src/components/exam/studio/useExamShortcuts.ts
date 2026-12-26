'use client';

import { useEffect } from 'react';
import type { ExamMode, ExamQuestion } from '@/types/exam';

interface UseExamShortcutsParams {
  questions: ExamQuestion[];
  qIndex: number;
  mode: ExamMode;
  isPaused: boolean;
  onChangeIndex: (updater: (prev: number) => number) => void;
  onSelectAnswer: (idx: number, q: ExamQuestion, val: string) => void;
  onToggleFlag: (q: ExamQuestion) => void;
}

/**
 * Keyboard shortcuts for ExamStudio (UX-303):
 * - A/B/C/D: select MCQ option (or T/F/N for TFNG)
 * - J / K: next / previous question
 * - F: toggle flag on current question
 */
export function useExamShortcuts({
  questions,
  qIndex,
  mode,
  isPaused,
  onChangeIndex,
  onSelectAnswer,
  onToggleFlag,
}: UseExamShortcutsParams) {
  useEffect(() => {
    if (isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return;
      const t = e.target as HTMLElement | null;
      if (t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable)) return;
      const key = e.key.toUpperCase();
      if (key === 'J') {
        onChangeIndex((i) => Math.min(questions.length - 1, i + 1));
        return;
      }
      if (key === 'K') {
        onChangeIndex((i) => Math.max(0, i - 1));
        return;
      }
      const q = questions[qIndex];
      if (!q) return;
      if (key === 'F' && q.type !== 'tfng') {
        onToggleFlag(q);
        return;
      }
      if (mode === 'review' || q.type === 'gap_fill') return;
      if (q.type === 'tfng') {
        if (key === 'T') onSelectAnswer(qIndex, q, 'TRUE');
        else if (key === 'F') onSelectAnswer(qIndex, q, 'FALSE');
        else if (key === 'N') onSelectAnswer(qIndex, q, 'NOT GIVEN');
      } else if (['A', 'B', 'C', 'D'].includes(key)) {
        const allowedIds = q.options?.length ? q.options.map((o) => o.id) : ['A', 'B', 'C', 'D'];
        if (allowedIds.includes(key)) onSelectAnswer(qIndex, q, key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qIndex, mode, isPaused, questions, onChangeIndex, onSelectAnswer, onToggleFlag]);
}
