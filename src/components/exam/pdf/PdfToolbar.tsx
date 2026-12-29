'use client';

import React from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Hand,
  Highlighter,
  Loader2,
  Maximize2,
  MousePointer2,
  PenTool,
  ScanSearch,
  Sparkles,
  StickyNote,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { StudentPdfHighlight } from '@/types/exam';
import {
  HIGHLIGHT_FILL,
  STUDENT_BRUSH_COLORS,
  ZOOM_PRESETS,
  type StudentBrushColor,
  type TeacherResolvedSummaryItem,
  type ToolMode,
} from './pdf-types';

interface PdfToolbarProps {
  isScanned: boolean;
  pdfTitle?: string;
  currentPage: number;
  totalPages: number;
  zoom: number;
  effectiveTool: ToolMode;
  brushColor: StudentBrushColor;
  showNotesList: boolean;
  studentHighlightsCount: number;
  currentPageNeedsOcr: boolean;
  currentPageHasOcr: boolean;
  scanningPage?: number | null;
  hasScanHandler: boolean;
  onScanCurrentPage: () => void;
  onScrollToPage: (page: number) => void;
  onApplyZoom: (nextZoomOrUpdater: number | ((z: number) => number)) => void;
  onSetToolMode: (mode: ToolMode) => void;
  onSetBrushColor: (color: StudentBrushColor) => void;
  onToggleNotesList: () => void;
}

export const PdfToolbar = React.memo(function PdfToolbar({
  isScanned,
  pdfTitle,
  currentPage,
  totalPages,
  zoom,
  effectiveTool,
  brushColor,
  showNotesList,
  studentHighlightsCount,
  currentPageNeedsOcr,
  currentPageHasOcr,
  scanningPage,
  hasScanHandler,
  onScanCurrentPage,
  onScrollToPage,
  onApplyZoom,
  onSetToolMode,
  onSetBrushColor,
  onToggleNotesList,
}: PdfToolbarProps) {
  return (
    <div
      className="px-2.5 py-2 border-b flex items-center justify-between gap-2 flex-wrap shrink-0"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
    >
      {/* Left: Mode badge + Scan OCR button */}
      <div className="flex items-center gap-1.5 min-w-0">
        <span
          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0"
          style={{
            backgroundColor: isScanned ? 'rgba(59,130,246,0.12)' : 'var(--accent-soft)',
            color: isScanned ? '#2563EB' : 'var(--accent)',
          }}
          title={
            isScanned
              ? 'PDF dạng ảnh scan — Bấm Quét AI để đọc chữ hoặc tô trực tiếp lên ảnh'
              : 'PDF văn bản chuẩn — Quét chọn chữ trực tiếp để tô sáng & ghi chú'
          }
        >
          {isScanned ? <ScanSearch className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
          {isScanned ? 'Bản Scan' : 'Đề PDF'}
        </span>

        {currentPageNeedsOcr && hasScanHandler && (
          <button
            type="button"
            disabled={scanningPage === currentPage}
            onClick={onScanCurrentPage}
            className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border transition-colors disabled:opacity-60 cursor-pointer"
            style={{
              borderColor: 'rgba(59,130,246,0.4)',
              backgroundColor: 'rgba(59,130,246,0.1)',
              color: '#2563EB',
            }}
            title="AI quét toàn bộ chữ trên trang scan này để hiểu sâu và giảng bài chính xác"
          >
            {scanningPage === currentPage ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            {scanningPage === currentPage ? 'Đang quét...' : `AI quét Tr.${currentPage}`}
          </button>
        )}

        {currentPageHasOcr && (
          <span
            className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
            style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
            title="AI đã quét & lưu toàn bộ nội dung chữ trang này"
          >
            <Check className="w-3 h-3" />
            AI đã đọc Tr.{currentPage}
          </span>
        )}

        {pdfTitle && !currentPageNeedsOcr && (
          <span
            className="text-xs font-medium truncate hidden 2xl:inline max-w-[180px]"
            style={{ color: 'var(--text3)' }}
          >
            {pdfTitle}
          </span>
        )}
      </div>

      {/* Center: Page Jump + Smooth Zoom */}
      <div className="flex items-center gap-1.5">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={currentPage <= 1 || totalPages === 0}
            onClick={() => onScrollToPage(currentPage - 1)}
            className="p-1 rounded-md border disabled:opacity-35 hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            aria-label="Trang trước"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span
            className="text-[11px] font-semibold tabular-nums px-1.5"
            style={{ color: 'var(--text2)' }}
          >
            {totalPages > 0 ? `${currentPage}/${totalPages}` : '—'}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages || totalPages === 0}
            onClick={() => onScrollToPage(currentPage + 1)}
            className="p-1 rounded-md border disabled:opacity-35 hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            aria-label="Trang sau"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="h-4 w-px" style={{ backgroundColor: 'var(--border)' }} />

        {/* Zoom controls + presets */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onApplyZoom((z) => z - 0.15)}
            className="p-1 rounded-md border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            title="Thu nhỏ (Ctrl + Cuộn xuống)"
            aria-label="Thu nhỏ PDF"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <select
            value={ZOOM_PRESETS.includes(zoom) ? String(zoom) : 'custom'}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (Number.isFinite(val) && val > 0) onApplyZoom(val);
            }}
            aria-label="Mức phóng to PDF"
            className="text-[11px] font-mono font-semibold px-1 py-0.5 rounded-md border outline-none cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--card)',
              color: 'var(--text2)',
            }}
          >
            {!ZOOM_PRESETS.includes(zoom) && (
              <option value="custom">{Math.round(zoom * 100)}%</option>
            )}
            {ZOOM_PRESETS.map((p) => (
              <option key={p} value={String(p)}>
                {Math.round(p * 100)}%
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onApplyZoom((z) => z + 0.15)}
            className="p-1 rounded-md border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            title="Phóng to (Ctrl + Cuộn lên)"
            aria-label="Phóng to PDF"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => onApplyZoom(1)}
              className="p-1 rounded-md border hover:opacity-80 cursor-pointer"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
              title="Vừa chiều ngang (100%)"
              aria-label="Vừa chiều ngang"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Mouse Tool Switcher (Select / Quick Highlight / Hand Pan) + Notes Counter */}
      <div className="flex items-center gap-1">
        <div
          className="inline-flex items-center rounded-lg border p-0.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
        >
          <button
            type="button"
            onClick={() => onSetToolMode('select')}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: effectiveTool === 'select' ? 'var(--accent-soft)' : 'transparent',
              color: effectiveTool === 'select' ? 'var(--accent)' : 'var(--text3)',
            }}
            title="Chọn chữ tự do — bôi đen chữ để tô sáng, ghi chú hoặc hỏi Gia sư AI"
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Chọn</span>
          </button>
          <button
            type="button"
            onClick={() => onSetToolMode('highlight')}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: effectiveTool === 'highlight' ? 'var(--accent-soft)' : 'transparent',
              color: effectiveTool === 'highlight' ? 'var(--accent)' : 'var(--text3)',
            }}
            title={
              isScanned
                ? 'Tô nhanh trên bản scan (giới hạn gọn trong trang đề)'
                : 'Tô sáng nhanh theo chữ — bôi đen chữ nào tự tô sáng ngay chữ đó'
            }
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Tô chữ</span>
          </button>
          <button
            type="button"
            onClick={() => onSetToolMode('pan')}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: effectiveTool === 'pan' ? 'var(--accent-soft)' : 'transparent',
              color: effectiveTool === 'pan' ? 'var(--accent)' : 'var(--text3)',
            }}
            title="Kéo trượt trang đề bằng chuột (hoặc giữ phím Space + kéo)"
          >
            <Hand className="w-3.5 h-3.5" />
          </button>
        </div>

        {effectiveTool === 'highlight' && (
          <div className="flex items-center gap-1 pl-0.5">
            {STUDENT_BRUSH_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onSetBrushColor(c)}
                className="w-4 h-4 rounded-full border transition-transform cursor-pointer"
                style={{
                  backgroundColor: HIGHLIGHT_FILL[c].dot,
                  borderColor: brushColor === c ? '#111' : 'transparent',
                  transform: brushColor === c ? 'scale(1.15)' : 'scale(1)',
                }}
                aria-label={`Chọn màu tô ${c}`}
              />
            ))}
          </div>
        )}

        {studentHighlightsCount > 0 && (
          <button
            type="button"
            onClick={onToggleNotesList}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer"
            style={{
              borderColor: showNotesList ? 'var(--accent)' : 'var(--border)',
              backgroundColor: showNotesList ? 'var(--accent-soft)' : 'var(--card)',
              color: showNotesList ? 'var(--accent)' : 'var(--text2)',
            }}
            title="Xem tất cả đoạn em đã tô sáng & ghi chú (Gia sư AI đều nhìn thấy)"
          >
            <StickyNote className="w-3 h-3" />
            {studentHighlightsCount}
          </button>
        )}
      </div>
    </div>
  );
});

export const PdfTeacherMarksStrip = React.memo(function PdfTeacherMarksStrip({
  summary,
  onJumpToMark,
  onClearTeacherMarks,
}: {
  summary: TeacherResolvedSummaryItem[];
  onJumpToMark: (focusId: string, page: number) => void;
  onClearTeacherMarks?: () => void;
}) {
  if (summary.length === 0) return null;
  return (
    <div
      data-teacher-marks-bar="true"
      className="border-b px-2.5 py-1.5 flex items-center justify-between gap-2 flex-wrap shrink-0"
      style={{
        borderColor: 'rgba(202, 138, 4, 0.35)',
        backgroundColor: 'rgba(254, 249, 195, 0.55)',
      }}
    >
      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
        <span
          className="inline-flex items-center gap-1 text-[11px] font-bold shrink-0"
          style={{ color: '#92400E' }}
        >
          <PenTool className="w-3 h-3" />
          Cô My đã đánh dấu ({summary.length}):
        </span>
        {summary.map((item) => {
          const pal = HIGHLIGHT_FILL[item.focus.color];
          const isUnderline = item.focus.kind === 'underline';
          return (
            <button
              key={item.focus.id}
              type="button"
              onClick={() => onJumpToMark(item.focus.id, item.page)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-transform hover:scale-[1.02] cursor-pointer"
              style={{
                backgroundColor: '#fff',
                borderColor: pal.border,
                color: '#111827',
              }}
              title={`Nhảy tới dấu "${item.focus.label || item.focus.quote}" ở Trang ${item.page}`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: pal.border }}
              />
              <span className="truncate max-w-[180px]">
                {item.focus.label || (isUnderline ? 'Gạch chân bẫy' : 'Dẫn chứng')}
              </span>
              <span className="text-[10px] font-mono opacity-70">Tr.{item.page}</span>
            </button>
          );
        })}
      </div>
      {onClearTeacherMarks && (
        <button
          type="button"
          onClick={onClearTeacherMarks}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold hover:opacity-80 cursor-pointer shrink-0"
          style={{ backgroundColor: 'rgba(17,24,39,0.08)', color: '#374151' }}
          title="Xóa các nét bút của Cô My trên đề"
        >
          <X className="w-3 h-3" />
          Xóa dấu
        </button>
      )}
    </div>
  );
});

export const PdfStudentNotesDrawer = React.memo(function PdfStudentNotesDrawer({
  studentHighlights,
  onSelectHighlight,
  onDeleteHighlight,
  onClose,
}: {
  studentHighlights: StudentPdfHighlight[];
  onSelectHighlight: (hl: StudentPdfHighlight) => void;
  onDeleteHighlight: (hlId: string) => void;
  onClose: () => void;
}) {
  if (studentHighlights.length === 0) return null;
  return (
    <div
      className="border-b px-3 py-2 max-h-44 overflow-y-auto space-y-1.5 shrink-0"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
    >
      <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: 'var(--text2)' }}>
        <span>Nét tô &amp; Ghi chú của em ({studentHighlights.length}) · Giáo viên AI đã thấy</span>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded hover:opacity-70"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {studentHighlights.map((hl) => (
        <div
          key={hl.id}
          onClick={() => onSelectHighlight(hl)}
          className="rounded-lg border px-2.5 py-1.5 flex items-start justify-between gap-2 text-xs cursor-pointer hover:opacity-85"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="min-w-0 flex items-start gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
              style={{ backgroundColor: HIGHLIGHT_FILL[hl.color].dot }}
            />
            <div className="min-w-0">
              <p className="text-[11px] font-medium truncate">
                [Tr.{hl.page}] {hl.text ? `"${hl.text}"` : 'Vùng tô trên bản scan'}
              </p>
              {hl.note && (
                <p className="text-[11px] italic truncate" style={{ color: 'var(--accent-text)' }}>
                  Ghi chú: {hl.note}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteHighlight(hl.id);
            }}
            className="p-0.5 rounded hover:opacity-70 shrink-0"
            style={{ color: 'var(--text3)' }}
            aria-label="Xóa nét tô"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
});
