'use client';

import React, { useEffect, useState } from 'react';

export const EXAM_ANTI_TAB_SWITCH_KEY = 'wn_exam_anti_tab_switch';

export function setPendingExamAntiTabSwitch(examId: string, enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.sessionStorage.setItem(EXAM_ANTI_TAB_SWITCH_KEY, examId);
    } else {
      window.sessionStorage.removeItem(EXAM_ANTI_TAB_SWITCH_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function useAntiTabSwitchGuard(params: {
  examId: string;
  active: boolean;
  onWarn: (count: number) => void;
}): { enabled: boolean; switchCount: number } {
  const { examId, active, onWarn } = params;
  const [enabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const flagged = window.sessionStorage.getItem(EXAM_ANTI_TAB_SWITCH_KEY);
      if (flagged === examId) {
        window.sessionStorage.removeItem(EXAM_ANTI_TAB_SWITCH_KEY);
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  });
  const [switchCount, setSwitchCount] = useState(0);

  useEffect(() => {
    if (!enabled || !active || typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setSwitchCount((prev) => {
          const next = prev + 1;
          onWarn(next);
          return next;
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, active, onWarn]);

  return { enabled, switchCount };
}

export function AntiTabSwitchBanner({ enabled, switchCount }: { enabled: boolean; switchCount: number }) {
  if (!enabled) return null;
  return (
    <div
      data-testid="exam-anti-tab-banner"
      className="px-4 py-1.5 text-[11px] font-medium border-b flex items-center justify-between gap-2"
      style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border)', color: 'var(--accent-text)' }}
    >
      <span>Bài tập lớp học đang bật chế độ nhắc chống rời tab.</span>
      <span className="font-semibold tabular-nums">Số lần rời tab: {switchCount}</span>
    </div>
  );
}
