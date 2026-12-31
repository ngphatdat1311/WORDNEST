'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Flag, Grid3X3 } from 'lucide-react';
import type { ExamQuestion } from '@/types/exam';

interface MockOmrSheetProps {
  questions: ExamQuestion[];
  answers: Record<string, string>;
  flagged: Record<string, boolean>;
  activeQIndex: number;
  onSelectQuestion: (idx: number) => void;
}

/**
 * Interactive 100-question OMR Bubble Sheet shown in the right pane during Mock Test mode (UX-302).
 * Replaces the previously empty right column with instant visual tracking of Answered / Blank / Flagged items.
 */
export const MockOmrSheet = React.memo(function MockOmrSheet({
  questions,
  answers,
  flagged,
  activeQIndex,
  onSelectQuestion,
}: MockOmrSheetProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'blank' | 'flagged'>('all');
  const [collapsed, setCollapsed] = useState(false);

  const stats = useMemo(() => {
    let answered = 0;
    let flaggedCount = 0;
    for (const q of questions) {
      if ((answers[q.id] || '').trim()) answered++;
      if (flagged[q.id]) flaggedCount++;
    }
    return {
      answered,
      blank: Math.max(0, questions.length - answered),
      flaggedCount,
    };
  }, [questions, answers, flagged]);

  const visibleIndices = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const hasAns = Boolean((answers[q.id] || '').trim());
      const isFlagged = Boolean(flagged[q.id]);
      if (filterMode === 'blank' && hasAns) continue;
      if (filterMode === 'flagged' && !isFlagged) continue;
      out.push(i);
    }
    return out;
  }, [questions, answers, flagged, filterMode]);

  const groupedVisible = useMemo(() => {
    const groups: Array<{ label: string; indices: number[]; answeredInGroup: number }> = [];
    const groupMap = new Map<string, { label: string; indices: number[]; answeredInGroup: number }>();
    for (const idx of visibleIndices) {
      const q = questions[idx];
      const label = (q.partLabel || '').trim() || 'Câu hỏi';
      let bucket = groupMap.get(label);
      if (!bucket) {
        bucket = { label, indices: [], answeredInGroup: 0 };
        groupMap.set(label, bucket);
        groups.push(bucket);
      }
      bucket.indices.push(idx);
      if ((answers[q.id] || '').trim()) {
        bucket.answeredInGroup++;
      }
    }
    return groups;
  }, [visibleIndices, questions, answers]);

  const showPartDividers = groupedVisible.length > 1;

  const renderCell = (idx: number) => {
    const q = questions[idx];
    const ans = (answers[q.id] || '').trim();
    const isFlagged = Boolean(flagged[q.id]);
    const isActive = idx === activeQIndex;
    return (
      <button
        key={q.id}
        type="button"
        data-testid={`omr-cell-${q.number}`}
        onClick={() => onSelectQuestion(idx)}
        title={`Câu ${q.number}${ans ? ` · Đã chọn ${ans}` : ' · Chưa làm'}${isFlagged ? ' · Đã cắm cờ' : ''}`}
        className="relative h-9 rounded-lg border text-[11px] font-semibold tabular-nums flex flex-col items-center justify-center leading-tight cursor-pointer transition-all hover:opacity-90"
        style={{
          backgroundColor: ans
            ? 'var(--accent)'
            : isFlagged
              ? 'var(--amber-soft)'
              : isActive
                ? 'var(--accent-soft)'
                : 'var(--bg)',
          borderColor: isActive
            ? 'var(--text)'
            : isFlagged
              ? 'var(--amber-border)'
              : ans
                ? 'var(--accent)'
                : 'var(--border)',
          color: ans ? 'var(--accent-fg)' : isFlagged ? 'var(--amber-text)' : 'var(--text)',
          boxShadow: isActive ? '0 0 0 1.5px var(--accent)' : 'none',
        }}
      >
        <span>{q.number}</span>
        {ans && <span className="text-[9px] font-bold opacity-90">{ans}</span>}
        {isFlagged && (
          <Flag
            className="w-2.5 h-2.5 absolute top-0.5 right-0.5"
            style={{ color: ans ? 'var(--amber-soft)' : 'var(--amber)' }}
          />
        )}
      </button>
    );
  };

  return (
    <div
      data-testid="mock-omr-sheet"
      className="flex-1 flex flex-col min-h-0 overflow-hidden"
    >
      <div
        className="px-3.5 py-2.5 border-b space-y-2 shrink-0"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text)' }}>
            <Grid3X3 className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
            <span>Phiếu tô OMR ({stats.answered}/{questions.length})</span>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Mở bảng OMR' : 'Thu gọn bảng OMR'}
            className="p-1 rounded-lg border cursor-pointer hover:opacity-80"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--text3)' }}
          >
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
          {(
            [
              { id: 'all' as const, label: `Tất cả (${questions.length})` },
              { id: 'blank' as const, label: `Còn trống (${stats.blank})` },
              { id: 'flagged' as const, label: `Cắm cờ (${stats.flaggedCount})` },
            ] as const
          ).map((f) => {
            const active = filterMode === f.id;
            return (
              <button
                key={f.id}
                type="button"
                data-testid={`omr-filter-${f.id}`}
                onClick={() => setFilterMode(f.id)}
                className="px-2 py-1 rounded-lg border font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent-fg)' : 'var(--text2)',
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {!collapsed && (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3">
          {visibleIndices.length === 0 ? (
            <p className="text-xs text-center py-8" style={{ color: 'var(--text3)' }}>
              {filterMode === 'blank'
                ? 'Tuyệt vời! Bạn đã điền đủ tất cả các câu.'
                : 'Chưa có câu nào được cắm cờ xem lại.'}
            </p>
          ) : showPartDividers ? (
            <div className="space-y-3.5">
              {groupedVisible.map((group) => (
                <div key={group.label} className="space-y-1.5">
                  <div
                    className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg border text-[10.5px] font-bold"
                    style={{
                      backgroundColor: 'var(--zone-tint)',
                      borderColor: 'var(--zone-border)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <span className="truncate">{group.label}</span>
                    <span className="tabular-nums shrink-0 opacity-85">
                      {group.answeredInGroup}/{group.indices.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1.5">
                    {group.indices.map(renderCell)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1.5">
              {visibleIndices.map(renderCell)}
            </div>
          )}
        </div>
      )}

      <div
        className="px-3.5 py-2 border-t text-[10.5px] flex items-center justify-between gap-2 shrink-0"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text3)' }}
      >
        <span>Phím tắt: A–D chọn · J/K đổi câu · F cắm cờ</span>
      </div>
    </div>
  );
});
