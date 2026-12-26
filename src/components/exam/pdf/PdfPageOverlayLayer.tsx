'use client';

import React from 'react';
import { PenTool, Sparkles, StickyNote, Trash2, X } from 'lucide-react';
import type { StudentPdfHighlight } from '@/types/exam';
import { clamp01 } from './pdf-text-extraction';
import {
  HIGHLIGHT_FILL,
  STUDENT_BRUSH_COLORS,
  type IndexedTextToken,
  type NormalizedRect,
  type PendingSelection,
  type ScanDragState,
  type StudentBrushColor,
  type TeacherResolvedHighlight,
  type TeacherResolvedUnmatched,
  type ToolMode,
} from './pdf-types';

interface PdfPageOverlayLayerProps {
  pageNumber: number;
  pageCssW: number;
  pageCssH: number;
  tokens: IndexedTextToken[];
  effectiveTool: ToolMode;
  brushColor: StudentBrushColor;
  pageStudentHls: StudentPdfHighlight[];
  pageTeacherHls: TeacherResolvedHighlight[];
  pageTeacherUnmatched: TeacherResolvedUnmatched[];
  activeDraft: ScanDragState | null;
  pageSelection: PendingSelection | null;
  activeHlOnPage: StudentPdfHighlight | null;
  activeHighlightId: string | null;
  noteDraft: string;
  hasPendingSelection: boolean;
  getPageWrapper: (pageNumber: number) => HTMLDivElement | undefined;
  registerTeacherMarkRef: (focusId: string, el: HTMLDivElement | null) => void;
  onTextLayerMouseUp: (pageNumber: number, e: React.MouseEvent<HTMLDivElement>) => void;
  onSelectStudentHighlight: (hl: StudentPdfHighlight) => void;
  onCommitStudentHighlight: (params: {
    page: number;
    rects: NormalizedRect[];
    text?: string;
    color: StudentBrushColor;
    openNoteEditor?: boolean;
  }) => void;
  onClearPendingSelection: () => void;
  onChangeHighlightColor: (hlId: string, color: StudentBrushColor) => void;
  onDeleteHighlight: (hlId: string) => void;
  onCloseHighlightPopover: () => void;
  onNoteDraftChange: (value: string) => void;
  onSaveHighlightNote: (hl: StudentPdfHighlight) => void;
  onAskTeacherSelection?: (payload: { page: number; quote: string; note?: string }) => void;
}

export const PdfPageOverlayLayer = React.memo(function PdfPageOverlayLayer({
  pageNumber,
  pageCssW,
  pageCssH,
  tokens,
  effectiveTool,
  brushColor,
  pageStudentHls,
  pageTeacherHls,
  pageTeacherUnmatched,
  activeDraft,
  pageSelection,
  activeHlOnPage,
  activeHighlightId,
  noteDraft,
  hasPendingSelection,
  getPageWrapper,
  registerTeacherMarkRef,
  onTextLayerMouseUp,
  onSelectStudentHighlight,
  onCommitStudentHighlight,
  onClearPendingSelection,
  onChangeHighlightColor,
  onDeleteHighlight,
  onCloseHighlightPopover,
  onNoteDraftChange,
  onSaveHighlightNote,
  onAskTeacherSelection,
}: PdfPageOverlayLayerProps) {
  const hasTextTokens = tokens.length > 0;

  return (
    <>
      {/* Layer 2: Student & AI Teacher Highlight Overlay (strictly inside page bounds) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Student Highlights (multi-line text-locked or clamped scan box) */}
        {pageStudentHls.map((hl) => {
          const palette = HIGHLIGHT_FILL[hl.color];
          const isSelected = hl.id === activeHighlightId;
          return (
            <React.Fragment key={hl.id}>
              {hl.rects.map((r, rIdx) => (
                <div
                  key={`${hl.id}_${rIdx}`}
                  onClick={(e) => {
                    if (effectiveTool === 'pan') return;
                    e.stopPropagation();
                    onSelectStudentHighlight(hl);
                  }}
                  title={
                    hl.note
                      ? `Ghi chú: ${hl.note} (Bấm để sửa hoặc hỏi AI)`
                      : 'Bấm để thêm ghi chú, hỏi AI hoặc xóa nét tô'
                  }
                  className={`absolute rounded-[2px] transition-shadow ${
                    effectiveTool === 'pan' ? 'pointer-events-none' : 'pointer-events-auto cursor-pointer'
                  }`}
                  style={{
                    left: `${r.x * 100}%`,
                    top: `${r.y * 100}%`,
                    width: `${r.w * 100}%`,
                    height: `${r.h * 100}%`,
                    backgroundColor: palette.bg,
                    boxShadow: isSelected ? `0 0 0 1.5px ${palette.border}` : undefined,
                    mixBlendMode: 'multiply',
                  }}
                >
                  {rIdx === 0 && hl.note && (
                    <span
                      className="absolute -top-2.5 -right-2 w-4 h-4 rounded-full inline-flex items-center justify-center shadow-xs pointer-events-none"
                      style={{ backgroundColor: palette.border, color: '#fff' }}
                    >
                      <StickyNote className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>
              ))}
            </React.Fragment>
          );
        })}

        {/* AI Teacher Highlights & Hand-Drawn Wavy Underlines */}
        {pageTeacherHls.map((hl) => {
          const palette = HIGHLIGHT_FILL[hl.color];
          const isUnderline = hl.kind === 'underline';
          const labelBelow = hl.y < 0.065;
          return (
            <div
              key={hl.id}
              data-teacher-mark="true"
              data-teacher-mark-kind={isUnderline ? 'underline' : 'highlight'}
              ref={(el) => {
                if (!hl.isFirstOfFocus) return;
                registerTeacherMarkRef(hl.focusId, el);
              }}
              className="absolute z-10 rounded-[3px] transition-all"
              style={{
                left: `${Math.max(0, hl.x - 0.004) * 100}%`,
                top: `${Math.max(0, hl.y - 0.002) * 100}%`,
                width: `${Math.min(1 - Math.max(0, hl.x - 0.004), hl.w + 0.008) * 100}%`,
                height: `${Math.min(1 - Math.max(0, hl.y - 0.002), hl.h + 0.004) * 100}%`,
                backgroundColor: isUnderline
                  ? hl.color === 'blue'
                    ? 'rgba(96, 165, 250, 0.14)'
                    : 'rgba(251, 113, 133, 0.15)'
                  : palette.bg,
                boxShadow: isUnderline
                  ? undefined
                  : `0 0 0 1.5px ${palette.border}, 0 2px 8px rgba(202, 138, 4, 0.25)`,
                borderBottom: isUnderline ? undefined : `2.5px solid ${palette.border}`,
              }}
            >
              {isUnderline && (
                <svg
                  viewBox="0 0 120 8"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="absolute left-0 right-0 -bottom-[4px] w-full h-[7px] pointer-events-none"
                >
                  <path
                    d="M0 4 Q 3 0.5, 6 4 T 12 4 T 18 4 T 24 4 T 30 4 T 36 4 T 42 4 T 48 4 T 54 4 T 60 4 T 66 4 T 72 4 T 78 4 T 84 4 T 90 4 T 96 4 T 102 4 T 108 4 T 114 4 T 120 4"
                    fill="none"
                    stroke={palette.border}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              )}
              {hl.label && (
                <span
                  className={`absolute ${
                    labelBelow ? '-bottom-6' : '-top-6'
                  } left-0 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-md whitespace-nowrap z-20`}
                  style={{ backgroundColor: palette.border, color: '#fff' }}
                >
                  <PenTool className="w-2.5 h-2.5 shrink-0" />
                  {hl.label}
                </span>
              )}
            </div>
          );
        })}

        {/* Scanned / Unmatched Quote Callout Banner so student ALWAYS sees Cô My's note on the page */}
        {pageTeacherUnmatched.length > 0 && (
          <div className="absolute top-2.5 left-2.5 right-2.5 z-20 space-y-1.5 pointer-events-none">
            {pageTeacherUnmatched.map(({ focus }) => {
              const palette = HIGHLIGHT_FILL[focus.color];
              return (
                <div
                  key={focus.id}
                  data-teacher-mark="true"
                  data-teacher-mark-kind="callout"
                  ref={(el) => registerTeacherMarkRef(focus.id, el)}
                  className="rounded-xl border-2 px-3 py-2 shadow-lg backdrop-blur-xs"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.94)',
                    borderColor: palette.border,
                  }}
                >
                  <div
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide mb-0.5"
                    style={{ color: palette.border }}
                  >
                    <PenTool className="w-3 h-3" />
                    {focus.label || 'Cô My chỉ điểm trên trang này'}
                  </div>
                  {focus.quote && (
                    <p className="text-[11px] font-medium text-neutral-900 line-clamp-2">
                      &ldquo;{focus.quote}&rdquo;
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pending text selection preview */}
        {pageSelection &&
          pageSelection.rects.map((r, idx) => (
            <div
              key={`psel_${idx}`}
              className="absolute rounded-[2px]"
              style={{
                left: `${r.x * 100}%`,
                top: `${r.y * 100}%`,
                width: `${r.w * 100}%`,
                height: `${r.h * 100}%`,
                backgroundColor: 'rgba(59, 130, 246, 0.25)',
              }}
            />
          ))}

        {/* Live clamped scan drag box */}
        {activeDraft && (
          <div
            className="absolute rounded-[3px]"
            style={{
              left: `${Math.min(activeDraft.startX, activeDraft.currX) * 100}%`,
              top: `${Math.min(activeDraft.startY, activeDraft.currY) * 100}%`,
              width: `${Math.abs(activeDraft.currX - activeDraft.startX) * 100}%`,
              height: `${Math.max(Math.abs(activeDraft.currY - activeDraft.startY), 0.018) * 100}%`,
              backgroundColor: HIGHLIGHT_FILL[brushColor].bg,
              border: `1px dashed ${HIGHLIGHT_FILL[brushColor].border}`,
            }}
          />
        )}
      </div>

      {/* Layer 3: Exact Aligned Selectable Text Layer (Digital PDFs — strict text-locked highlighting!) */}
      {hasTextTokens && effectiveTool !== 'pan' && (
        <div
          onMouseUp={(e) => onTextLayerMouseUp(pageNumber, e)}
          onClick={(e) => {
            // Prevent container onClick from clearing popovers right after mouseUp opens one
            const wrapper = getPageWrapper(pageNumber);
            if (!wrapper) return;
            const pr = wrapper.getBoundingClientRect();
            const cx = clamp01((e.clientX - pr.left) / pr.width);
            const cy = clamp01((e.clientY - pr.top) / pr.height);
            const hit = pageStudentHls.some((h) =>
              h.rects.some(
                (r) =>
                  cx >= r.x - 0.005 &&
                  cx <= r.x + r.w + 0.005 &&
                  cy >= r.y - 0.005 &&
                  cy <= r.y + r.h + 0.005
              )
            );
            if (hit || hasPendingSelection) e.stopPropagation();
          }}
          className="absolute inset-0 overflow-hidden select-text"
          style={{
            cursor: 'text',
          }}
        >
          {tokens.map((tok, tIdx) => (
            <span
              key={tIdx}
              style={{
                position: 'absolute',
                left: `${tok.x * 100}%`,
                top: `${tok.y * 100}%`,
                width: `${tok.w * 100}%`,
                height: `${tok.h * 100}%`,
                fontSize: `${Math.max(6, tok.h * pageCssH * 0.85)}px`,
                lineHeight: 1,
                color: 'transparent',
                whiteSpace: 'pre',
                overflow: 'hidden',
                userSelect: 'text',
              }}
            >
              {tok.str}
            </span>
          ))}
        </div>
      )}

      {/* Floating Text-Selection Mini Action Bar (clamped strictly inside page!) */}
      {pageSelection && (
        <div
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute z-20 rounded-xl border shadow-lg px-2 py-1.5 flex items-center gap-1.5"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            left: `${Math.max(8, Math.min(pageCssW - 255, pageSelection.anchorX * pageCssW - 115))}px`,
            top:
              pageSelection.anchorY * pageCssH > 48
                ? `${pageSelection.anchorY * pageCssH - 42}px`
                : `${(pageSelection.rects[0].y + pageSelection.rects[0].h) * pageCssH + 8}px`,
          }}
        >
          {STUDENT_BRUSH_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                onCommitStudentHighlight({
                  page: pageNumber,
                  rects: pageSelection.rects,
                  text: pageSelection.text,
                  color: c,
                });
                onClearPendingSelection();
              }}
              className="w-5 h-5 rounded-full border hover:scale-110 transition-transform cursor-pointer"
              style={{
                backgroundColor: HIGHLIGHT_FILL[c].dot,
                borderColor: HIGHLIGHT_FILL[c].border,
              }}
              title={`Tô sáng màu ${
                c === 'gold'
                  ? 'vàng'
                  : c === 'green'
                    ? 'xanh lá'
                    : c === 'blue'
                      ? 'xanh dương'
                      : 'hồng'
              }`}
            />
          ))}

          <span className="h-4 w-px" style={{ backgroundColor: 'var(--border)' }} />

          <button
            type="button"
            onClick={() => {
              onCommitStudentHighlight({
                page: pageNumber,
                rects: pageSelection.rects,
                text: pageSelection.text,
                color: brushColor,
                openNoteEditor: true,
              });
              onClearPendingSelection();
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold hover:opacity-85 cursor-pointer"
            style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
          >
            <StickyNote className="w-3 h-3" />
            Ghi chú
          </button>

          {onAskTeacherSelection && (
            <button
              type="button"
              onClick={() => {
                onAskTeacherSelection({
                  page: pageNumber,
                  quote: pageSelection.text,
                });
                onClearPendingSelection();
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold text-white hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Sparkles className="w-3 h-3" />
              Hỏi AI
            </button>
          )}
        </div>
      )}

      {/* Floating Highlight Note & Action Popover (clamped strictly inside page!) */}
      {activeHlOnPage && activeHlOnPage.rects[0] && (
        <div
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute z-20 w-64 rounded-2xl border shadow-xl p-2.5 space-y-2"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            left: `${Math.max(8, Math.min(pageCssW - 264, activeHlOnPage.rects[0].x * pageCssW))}px`,
            top:
              activeHlOnPage.rects[0].y * pageCssH > 155
                ? `${activeHlOnPage.rects[0].y * pageCssH - 146}px`
                : `${(activeHlOnPage.rects[0].y + activeHlOnPage.rects[0].h) * pageCssH + 8}px`,
          }}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              {STUDENT_BRUSH_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChangeHighlightColor(activeHlOnPage.id, c)}
                  className="w-4 h-4 rounded-full border cursor-pointer"
                  style={{
                    backgroundColor: HIGHLIGHT_FILL[c].dot,
                    borderColor: activeHlOnPage.color === c ? '#111' : 'transparent',
                  }}
                  aria-label={`Đổi màu ${c}`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onDeleteHighlight(activeHlOnPage.id)}
                className="p-1 rounded hover:bg-black/5 cursor-pointer"
                style={{ color: '#DC2626' }}
                title="Xóa nét tô này"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onCloseHighlightPopover}
                className="p-1 rounded hover:bg-black/5 cursor-pointer"
                style={{ color: 'var(--text3)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {activeHlOnPage.text && (
            <p
              className="text-[11px] italic line-clamp-2 px-2 py-1 rounded-lg"
              style={{ backgroundColor: 'var(--bg)', color: 'var(--text2)' }}
            >
              &ldquo;{activeHlOnPage.text}&rdquo;
            </p>
          )}

          <div className="flex items-center gap-1">
            <input
              type="text"
              value={noteDraft}
              onChange={(e) => onNoteDraftChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSaveHighlightNote(activeHlOnPage);
              }}
              placeholder="Ghi chú (Gia sư AI sẽ thấy)..."
              className="flex-1 px-2 py-1 rounded-lg border text-[11px] outline-none"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg)',
                color: 'var(--text)',
              }}
              autoFocus
            />
            <button
              type="button"
              onClick={() => onSaveHighlightNote(activeHlOnPage)}
              className="px-2 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Lưu
            </button>
          </div>

          {onAskTeacherSelection && (
            <button
              type="button"
              onClick={() => {
                onAskTeacherSelection({
                  page: pageNumber,
                  quote: activeHlOnPage.text || `vùng em vừa tô trên Trang ${pageNumber}`,
                  note: noteDraft.trim() || activeHlOnPage.note,
                });
                onCloseHighlightPopover();
              }}
              className="w-full py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center justify-center gap-1 hover:opacity-85 cursor-pointer"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
              }}
            >
              <Sparkles className="w-3 h-3" />
              Hỏi Gia sư AI về đoạn này
            </button>
          )}
        </div>
      )}

      {/* Subtle corner page badge */}
      <div
        className="absolute bottom-2 right-2 text-[10px] font-mono px-1.5 py-0.5 rounded opacity-65 pointer-events-none select-none"
        style={{ backgroundColor: 'rgba(17,24,39,0.72)', color: '#fff' }}
      >
        Trang {pageNumber}
      </div>
    </>
  );
});
