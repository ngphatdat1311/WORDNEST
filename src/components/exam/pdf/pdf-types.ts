import type React from 'react';
import type { PdfOverlayHighlight, StudentPdfHighlight } from '@/types/exam';
import type { InteractiveExamControls } from '../InlineAnswerDock';

export interface PdfExtractedInfo {
  pageCount: number;
  isScanned: boolean;
  pagesText: Record<number, string>;
}

export interface PdfTeacherFocus {
  id: string;
  page?: number;
  quote?: string;
  color: 'gold' | 'green' | 'blue' | 'red';
  kind?: 'highlight' | 'underline';
  label?: string;
  questionNumber?: number;
  anchorId?: string;
}

export interface PdfExamViewerHandle {
  scrollToPage: (page: number) => void;
  getCurrentPage: () => number;
  capturePageImage: (page?: number) => string | null;
}

export interface PdfExamViewerProps {
  /** Optional ref prop so callers using `next/dynamic` retain full imperative handle access (T9-02). */
  viewerRef?: React.Ref<PdfExamViewerHandle>;
  pdfUrl?: string;
  pdfStorageId?: string;
  pdfTitle?: string;
  teacherFocus?: PdfTeacherFocus | null;
  teacherMarks?: PdfTeacherFocus[];
  onClearTeacherMarks?: () => void;
  interactiveExam?: InteractiveExamControls;
  studentHighlights: StudentPdfHighlight[];
  ocrPagesText?: Record<number, string>;
  scanningPage?: number | null;
  onStudentHighlightsChange: (next: StudentPdfHighlight[]) => void;
  onHighlightCreated?: (hl: StudentPdfHighlight) => void;
  onHighlightNoteSaved?: (hl: StudentPdfHighlight) => void;
  onAskTeacherSelection?: (payload: { page: number; quote: string; note?: string }) => void;
  onScanPageRequest?: (pageNumber: number, imageBase64: string) => void;
  onExtractedInfo?: (info: PdfExtractedInfo) => void;
  onActivePageChange?: (page: number) => void;
}

export interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface IndexedTextToken {
  str: string;
  norm: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PageMeta {
  pageNumber: number;
  width: number; // at scale 1
  height: number; // at scale 1
  tokens: IndexedTextToken[];
  fullText: string;
}

export type ToolMode = 'select' | 'highlight' | 'pan';
export type StudentBrushColor = 'gold' | 'green' | 'red' | 'blue';
export const STUDENT_BRUSH_COLORS: readonly StudentBrushColor[] = ['gold', 'green', 'red', 'blue'];

export interface PendingSelection {
  page: number;
  text: string;
  rects: NormalizedRect[];
  anchorX: number; // 0..1
  anchorY: number; // 0..1
}

export interface ScanDragState {
  page: number;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

export interface TeacherResolvedHighlight extends PdfOverlayHighlight {
  focusId: string;
  isFirstOfFocus: boolean;
}

export interface TeacherResolvedUnmatched {
  focus: PdfTeacherFocus;
  page: number;
}

export interface TeacherResolvedSummaryItem {
  focus: PdfTeacherFocus;
  page: number;
  matched: boolean;
}

export const HIGHLIGHT_FILL: Record<
  PdfOverlayHighlight['color'],
  { bg: string; border: string; dot: string }
> = {
  gold: { bg: 'rgba(250, 204, 21, 0.36)', border: 'rgba(202, 138, 4, 0.88)', dot: '#FACC15' },
  green: { bg: 'rgba(74, 222, 128, 0.30)', border: 'rgba(22, 163, 74, 0.85)', dot: '#4ADE80' },
  blue: { bg: 'rgba(96, 165, 250, 0.30)', border: 'rgba(37, 99, 235, 0.85)', dot: '#60A5FA' },
  red: { bg: 'rgba(251, 113, 133, 0.28)', border: 'rgba(225, 29, 72, 0.88)', dot: '#FB7185' },
};

export const ZOOM_PRESETS = [0.75, 1.0, 1.25, 1.5, 1.75];
