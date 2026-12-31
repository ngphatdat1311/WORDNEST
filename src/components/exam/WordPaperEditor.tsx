'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  BookOpen,
  Check,
  Copy,
  Eraser,
  Highlighter,
  ImageOff,
  Languages,
  Loader2,
  MessageSquarePlus,
  Minus,
  Plus,
  RotateCw,
  Sparkles,
  StickyNote,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import { isQuestionAnswerCorrect } from '@/lib/exam-catalog';
import {
  parseLatexExamDocument,
  type LatexBlockNode,
  type LatexInlineNode,
} from '@/lib/latex-exam';
import { resolveMediaUrl } from '@/lib/media-url';
import type { WordPaperAnnotation } from '@/types/exam';
import {
  InlineQuestionAnswerControls,
  ListeningAudioBar,
  type InteractiveExamControls,
} from './InlineAnswerDock';
import type { PdfTeacherFocus } from './PdfExamViewer';
import {
  clearTeacherMarks,
  computeRangeAnchorMetadata,
  highlightTeacherQuotesInPaper,
  HL_STYLES,
  replayMissingAnnotations,
  unwrapFormatById,
  wrapRangeTextNodes,
  type HighlightColor,
} from './paper/teacher-mark-dom';

interface WordPaperEditorProps {
  latexSource: string;
  examTitle: string;
  hasPdfOriginal: boolean;
  isCustomPdf?: boolean;
  typesetting?: boolean;
  teacherFocus?: PdfTeacherFocus | null;
  teacherMarks?: PdfTeacherFocus[];
  onClearTeacherMarks?: () => void;
  interactiveExam?: InteractiveExamControls;
  annotations: WordPaperAnnotation[];
  onAnnotationsChange: (next: WordPaperAnnotation[]) => void;
  onAnnotationCreated?: (ann: WordPaperAnnotation) => void;
  onSwitchToPdf?: () => void;
  onRequestAiTypeset?: () => void;
  onUpdateLatexSource?: (nextTex: string) => void;
  onAskTeacherSelection?: (payload: { quote: string; note?: string }) => void;
  onWordLookup?: (word: string, sentence: string) => void;
  /** Optional Part number (1..7) to focus on initial open (UX-301) */
  initialPartNumber?: number | null;
  /** Notifies parent when learner filters to a single Part so grading & audio seek scope to that Part (UX-301) */
  onActivePartChange?: (
    part: { partNum: number; label: string; questionNumbers: number[] } | null
  ) => void;
}

type PaperSurfaceMode = 'paper' | 'sepia' | 'dark';
type ReviewFilterMode = 'all' | 'wrong' | 'flagged';


/**
 * Exam illustration figure with resilient `onError` fallback and 1-click retry (T4-12)
 * so Part 1 photos and Part 3–7 charts recover cleanly from offline/network blips.
 */
function ExamPaperImage({
  src,
  caption,
  figureClassName,
}: {
  src: string;
  caption?: string;
  figureClassName: string;
}) {
  const [trackedSrc, setTrackedSrc] = useState(src);
  const [failed, setFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  if (trackedSrc !== src) {
    setTrackedSrc(src);
    setFailed(false);
    setRetryCount(0);
  }

  const resolvedSrc = resolveMediaUrl(src) || src;
  const effectiveSrc =
    retryCount > 0
      ? `${resolvedSrc}${resolvedSrc.includes('?') ? '&' : '?'}retry=${retryCount}`
      : resolvedSrc;

  return (
    <figure
      data-wn-ui="true"
      className={figureClassName}
    >
      {failed ? (
        <div
          data-testid="exam-image-fallback"
          role="status"
          className="flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-lg border border-dashed text-center font-sans"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg2)' }}
        >
          <ImageOff className="w-6 h-6" style={{ color: 'var(--text3)' }} />
          <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
            Không tải được hình minh họa đề thi
          </p>
          <p className="text-[11px] max-w-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            Vui lòng kiểm tra lại kết nối mạng rồi bấm thử tải lại. Nếu phiên đăng nhập vừa hết hạn, hãy tải lại trang để tiếp tục nhé.
          </p>
          <button
            type="button"
            onClick={() => {
              setRetryCount((c) => c + 1);
              setFailed(false);
            }}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] cursor-pointer transition-colors"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--card)',
              color: 'var(--text)',
            }}
          >
            <RotateCw className="w-3.5 h-3.5" />
            {retryCount > 0 ? `Thử tải lại ảnh (lần ${retryCount + 1})` : 'Thử tải lại ảnh'}
          </button>
        </div>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          key={`${src}_${retryCount}`}
          src={effectiveSrc}
          alt={caption || 'Hình minh họa đề thi'}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="mx-auto max-h-[300px] sm:max-h-[340px] max-w-full w-auto h-auto rounded-lg object-contain"
        />
      )}
      {caption && (
        <figcaption className="mt-1.5 text-center font-sans text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

function renderInlineNodes(nodes: LatexInlineNode[], keyPrefix: string): React.ReactNode {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}_${idx}`;
    if (node.kind === 'text') {
      if (node.value === '\n') return <br key={key} />;
      return <React.Fragment key={key}>{node.value}</React.Fragment>;
    }
    if (node.kind === 'bold') {
      return (
        <strong key={key} className="font-bold text-[var(--text)]">
          {renderInlineNodes(node.children, key)}
        </strong>
      );
    }
    if (node.kind === 'italic') {
      return (
        <em key={key} className="italic">
          {renderInlineNodes(node.children, key)}
        </em>
      );
    }
    if (node.kind === 'underline') {
      return (
        <span key={key} className="underline underline-offset-2 decoration-[var(--text2)]">
          {renderInlineNodes(node.children, key)}
        </span>
      );
    }
    if (node.kind === 'math') {
      return (
        <span
          key={key}
          className="font-serif italic px-0.5 text-[1.03em] text-[var(--text)]"
          data-latex-math="true"
        >
          {node.value}
        </span>
      );
    }
    if (node.kind === 'blank') {
      return (
        <span
          key={key}
          className="inline-flex items-baseline gap-1 mx-1 font-sans font-bold text-[var(--text)]"
        >
          {node.number && (
            <span className="text-[0.82em] px-1.5 py-0.2 rounded bg-[var(--bg2)] border border-[var(--border)]">
              {node.number}
            </span>
          )}
          <span className="inline-block min-w-[78px] border-b-2 border-[var(--text)] translate-y-[-2px]">
            &nbsp;
          </span>
        </span>
      );
    }
    if (node.kind === 'image') {
      return (
        <ExamPaperImage
          key={`${key}_${node.src}`}
          src={node.src}
          caption={node.caption}
          figureClassName="my-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-2 shadow-xs max-w-[520px]"
        />
      );
    }
    return null;
  });
}

type QuestionLookupMap = Map<
  number,
  { question: InteractiveExamControls['questions'][number]; index: number }
>;

function renderBlockNodes(
  blocks: LatexBlockNode[],
  interactiveExam?: InteractiveExamControls,
  hideListeningScript = false,
  reviewFilter: ReviewFilterMode = 'all',
  questionLookup?: QuestionLookupMap
): React.ReactNode {
  return blocks.map((block) => {
    if (block.kind === 'title') {
      return (
        <header
          key={block.id}
          className="pb-4 mb-5 border-b-2 border-[var(--text)] text-center space-y-1.5"
        >
          {block.badge && (
            <div className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text2)]">
              {block.badge} · ACADEMIC PAPER
            </div>
          )}
          <h2 className="font-serif text-[1.4em] font-bold text-[var(--text)] leading-snug">
            {block.title}
          </h2>
          {block.subtitle && (
            <p className="font-sans text-[0.82em] text-[var(--text2)]">{block.subtitle}</p>
          )}
        </header>
      );
    }

    if (block.kind === 'section') {
      return (
        <h3
          key={block.id}
          className="font-sans text-[1.05em] font-bold tracking-wide text-[var(--text)] mt-6 mb-2.5 pb-1 border-b border-[var(--border)]"
        >
          {block.text}
        </h3>
      );
    }

    if (block.kind === 'subsection') {
      return (
        <h4
          key={block.id}
          className="font-sans text-[0.95em] font-bold text-[var(--text)] mt-4 mb-1.5"
        >
          {block.text}
        </h4>
      );
    }

    if (block.kind === 'rule') {
      return <hr key={block.id} className="my-6 border-t-2 border-dashed border-[var(--border)]" />;
    }

    if (block.kind === 'image') {
      return (
        <ExamPaperImage
          key={`${block.id}_${block.src}`}
          src={block.src}
          caption={block.caption}
          figureClassName="my-4 mx-auto rounded-xl border border-[var(--border)] bg-[var(--card)] p-2.5 shadow-xs max-w-[540px]"
        />
      );
    }

    if (block.kind === 'box') {
      if (hideListeningScript && block.title && /^script$/i.test(block.title.trim())) {
        return (
          <div
            key={block.id}
            data-wn-ui="true"
            className="my-4 rounded-xl border border-dashed px-4 py-3 text-xs font-sans italic"
            style={{
              borderColor: 'var(--blue-border)',
              backgroundColor: 'var(--blue-soft)',
              color: 'var(--blue-text)',
            }}
          >
            🎧 Đang ẩn Transcript để luyện nghe chuẩn phòng thi — bấm &ldquo;Hiện Script đối chiếu&rdquo; ở thanh Audio bên trên sau khi nghe xong.
          </div>
        );
      }
      return (
        <div
          key={block.id}
          className="my-4 rounded-lg border border-[var(--border2)] bg-[var(--bg2)] px-4 py-3 space-y-2"
        >
          {block.title && (
            <div className="font-sans text-[0.82em] font-bold uppercase tracking-wider text-[var(--text)] pb-1.5 border-b border-[var(--border)]">
              {block.title}
            </div>
          )}
          <div className="space-y-2">
            {renderBlockNodes(
              block.body,
              interactiveExam,
              hideListeningScript,
              reviewFilter,
              questionLookup
            )}
          </div>
        </div>
      );
    }

    if (block.kind === 'center') {
      return (
        <div key={block.id} className="my-2.5 text-center font-medium text-[var(--text)]">
          {renderInlineNodes(block.inlines, block.id)}
        </div>
      );
    }

    if (block.kind === 'table') {
      const tableRows =
        block.tableRows ||
        block.rows.map((row) =>
          row.map((inlines) => ({ inlines, colSpan: 1 as number | undefined, align: 'left' as const }))
        );
      return (
        <div key={block.id} className="my-3 overflow-x-auto">
          <table className="w-full border-collapse text-[0.92em] font-sans">
            <tbody>
              {tableRows.map((row, rIdx) => (
                <tr
                  key={`${block.id}_r${rIdx}`}
                  className={
                    rIdx === 0
                      ? 'bg-[var(--bg2)] font-semibold text-[var(--text)]'
                      : 'odd:bg-[var(--card)] even:bg-[var(--bg2)]'
                  }
                >
                  {row.map((cell, cIdx) => {
                    const Tag = rIdx === 0 ? 'th' : 'td';
                    const alignClass =
                      cell.align === 'center'
                        ? 'text-center'
                        : cell.align === 'right'
                          ? 'text-right'
                          : 'text-left';
                    return (
                      <Tag
                        key={`${block.id}_r${rIdx}_c${cIdx}`}
                        colSpan={cell.colSpan && cell.colSpan > 1 ? cell.colSpan : undefined}
                        className={`border border-[var(--border2)] px-2.5 py-1.5 ${alignClass} align-top`}
                      >
                        {renderInlineNodes(cell.inlines, `${block.id}_r${rIdx}_c${cIdx}`)}
                      </Tag>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if (block.kind === 'paragraph') {
      if (hideListeningScript && block.label && /^script$/i.test(block.label.trim())) {
        return (
          <div
            key={block.id}
            data-wn-ui="true"
            className="mb-3 rounded-xl border border-dashed px-3.5 py-2.5 text-xs font-sans italic"
            style={{
              borderColor: 'var(--blue-border)',
              backgroundColor: 'var(--blue-soft)',
              color: 'var(--blue-text)',
            }}
          >
            🎧 Đang ẩn Transcript để luyện nghe chuẩn phòng thi — bấm &ldquo;Hiện Script đối chiếu&rdquo; ở thanh Audio bên trên sau khi nghe xong.
          </div>
        );
      }
      if (block.label) {
        return (
          <div key={block.id} className="flex items-start gap-3 mb-3.5 text-justify">
            <span className="font-sans font-bold text-[0.95em] text-[var(--text)] min-w-[22px] pt-0.5 select-none">
              {block.label}
            </span>
            <p className="flex-1 m-0">{renderInlineNodes(block.inlines, block.id)}</p>
          </div>
        );
      }
      return (
        <p key={block.id} className="mb-3 text-justify">
          {renderInlineNodes(block.inlines, block.id)}
        </p>
      );
    }

    if (block.kind === 'list') {
      return (
        <div key={block.id} className="my-3 space-y-3">
          {block.items.map((item, idx) => {
            const rawLabel = item.label || (block.ordered ? `${idx + 1}.` : '');
            const numMatch = rawLabel.match(/^(\d{1,3})\.?$/);
            const qNum = numMatch ? Number(numMatch[1]) : null;
            const lookedUp =
              qNum !== null && questionLookup ? questionLookup.get(qNum) : undefined;
            const matchedQIdx =
              lookedUp !== undefined
                ? lookedUp.index
                : qNum !== null && interactiveExam
                  ? interactiveExam.questions.findIndex((q) => q.number === qNum)
                  : -1;
            const matchedQ =
              lookedUp !== undefined
                ? lookedUp.question
                : matchedQIdx >= 0 && interactiveExam
                  ? interactiveExam.questions[matchedQIdx]
                  : null;

            // Avoid rendering duplicate static (A)...(B)... options line ONLY when matchedQ.options
            // actually contains full option text (hasFullText === true); otherwise keep the paper's
            // (A)...(D) text intact so students can read all choices above the compact [A][B][C][D] pills!
            const matchedQHasFullText = Boolean(
              matchedQ?.options?.some(
                (o) =>
                  Boolean(o.text) &&
                  o.text.trim() !== o.label.trim() &&
                  !/^\([A-D]\)\s*Listen/i.test(o.text)
              )
            );
            const optIdx = item.inlines.findIndex(
              (n) =>
                n.kind === 'bold' &&
                n.children.some((c) => c.kind === 'text' && /^\(?A\)?$/.test(c.value.trim()))
            );
            const rawOptTail =
              optIdx > 0
                ? item.inlines
                    .slice(optIdx)
                    .map((n) =>
                      n.kind === 'text'
                        ? n.value
                        : n.kind === 'bold' || n.kind === 'italic' || n.kind === 'underline'
                          ? n.children.map((c) => (c.kind === 'text' ? c.value : '')).join('')
                          : ''
                    )
                    .join('')
                : '';
            const isDummyStatementOptions =
              optIdx > 0 &&
              /^\s*\(?A\)?\s*(?:Statement|Response|Option)\s*A\b/i.test(rawOptTail);

            // Extract real (A)-(D) option texts from LaTeX so Part 3-7 & Reading render as crisp clickable full-text cards!
            // Guard: require strictly 3..4 UNIQUE option labels (A-D) so 2-column OCR lines never get stripped or duplicated!
            const parsedLatexOptions: Array<{ id: string; label: string; text: string }> | null =
              matchedQ && !matchedQHasFullText && !isDummyStatementOptions && optIdx > 0
                ? (() => {
                    const matches = Array.from(
                      rawOptTail.matchAll(/\(([A-D])\)\s*([\s\S]*?)(?=\([A-D]\)|$)/g)
                    );
                    if (matches.length >= 3 && matches.length <= 4) {
                      const opts = matches.map((m) => ({
                        id: m[1].toUpperCase(),
                        label: m[1].toUpperCase(),
                        text: m[2].replace(/\s+/g, ' ').trim(),
                      }));
                      const uniqueIds = new Set(opts.map((o) => o.id));
                      if (uniqueIds.size === opts.length && opts.every((o) => o.text.length > 0)) {
                        return opts;
                      }
                    }
                    return null;
                  })()
                : null;

            const effectiveMatchedQ =
              matchedQ && parsedLatexOptions
                ? { ...matchedQ, options: parsedLatexOptions }
                : matchedQ;

            const stemInlines =
              matchedQ && (matchedQHasFullText || isDummyStatementOptions || parsedLatexOptions) && optIdx > 0
                ? item.inlines.slice(0, optIdx)
                : item.inlines;

            // Never leak raw Mini-Listening spoken script in the question stem while the learner is still taking the test
            const stemPlainText = stemInlines
              .map((n) =>
                n.kind === 'text'
                  ? n.value
                  : n.kind === 'bold' || n.kind === 'italic' || n.kind === 'underline'
                    ? n.children.map((c) => (c.kind === 'text' ? c.value : '')).join('')
                    : ''
              )
              .join('')
              .trim();
            const shouldMaskRawAudioScript = Boolean(
              effectiveMatchedQ?.audioScript &&
                interactiveExam &&
                interactiveExam.mode !== 'review' &&
                stemPlainText
                  .toLowerCase()
                  .includes(effectiveMatchedQ.audioScript.trim().toLowerCase())
            );
            const displayedStemInlines: LatexInlineNode[] = shouldMaskRawAudioScript
              ? [
                  {
                    kind: 'text',
                    value:
                      '[Mini-Listening · Part 2] Bấm nút "Nghe câu hỏi" bên dưới để nghe lời thoại và chọn phản hồi phù hợp nhất (A, B hoặc C).',
                  },
                ]
              : stemInlines;

            const isFocusedQuestion =
              matchedQIdx >= 0 && interactiveExam && interactiveExam.activeQIndex === matchedQIdx;

            // Post-submit Review Filter (All / Wrong only / Flagged only — UX-302)
            if (
              interactiveExam?.mode === 'review' &&
              reviewFilter !== 'all' &&
              effectiveMatchedQ
            ) {
              if (reviewFilter === 'flagged' && !interactiveExam.flagged[effectiveMatchedQ.id]) {
                return null;
              }
              if (reviewFilter === 'wrong') {
                const userAns = (interactiveExam.answers[effectiveMatchedQ.id] || '').trim();
                const hasKey =
                  effectiveMatchedQ.hasAnswerKey !== false &&
                  Boolean(effectiveMatchedQ.correctAnswer.trim());
                if (hasKey && isQuestionAnswerCorrect(effectiveMatchedQ, userAns)) {
                  return null;
                }
              }
            }

            return (
              <div
                key={`${block.id}_i_${idx}`}
                data-question-number={qNum ?? undefined}
                className={`flex items-start gap-2.5 rounded-xl transition-colors ${
                  isFocusedQuestion ? 'border-l-[3px] pl-3 py-1.5 -ml-3' : ''
                }`}
                style={
                  isFocusedQuestion
                    ? {
                        borderColor: '#8C6B43',
                        backgroundColor: 'rgba(140, 107, 67, 0.055)',
                      }
                    : undefined
                }
              >
                <span className="font-sans font-bold text-[0.92em] text-[var(--text)] min-w-[26px] shrink-0 pt-0.5">
                  {item.label || (block.ordered ? `${idx + 1}.` : '•')}
                </span>
                <div className="flex-1 leading-relaxed">
                  <div>{renderInlineNodes(displayedStemInlines, `${block.id}_i_${idx}`)}</div>
                  {effectiveMatchedQ && interactiveExam && (
                    <InlineQuestionAnswerControls
                      question={effectiveMatchedQ}
                      qIndex={matchedQIdx}
                      controls={interactiveExam}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    return null;
  });
}


export const WordPaperEditor = React.memo(function WordPaperEditor({
  latexSource,
  isCustomPdf,
  typesetting,
  teacherFocus,
  teacherMarks,
  interactiveExam,
  annotations,
  onAnnotationsChange,
  onAnnotationCreated,
  onRequestAiTypeset,
  onAskTeacherSelection,
  onWordLookup,
  initialPartNumber,
  onActivePartChange,
}: WordPaperEditorProps) {
  const paperRef = useRef<HTMLDivElement | null>(null);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const [fontSize, setFontSize] = useState(17);
  const [paperSurface, setPaperSurface] = useState<PaperSurfaceMode>(() => {
    if (typeof document === 'undefined') return 'paper';
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'paper';
  });
  const [reviewFilter, setReviewFilter] = useState<ReviewFilterMode>('all');
  const [activeHlColor, setActiveHlColor] = useState<HighlightColor>('gold');
  const [instantHighlight, setInstantHighlight] = useState(false);
  const [showCommentsPanel, setShowCommentsPanel] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [mobileToolsExpanded, setMobileToolsExpanded] = useState(false);

  // Floating Word mini-toolbar anchored smartly inside viewport (never clipped by scroll/header)
  const [floatMenu, setFloatMenu] = useState<{
    text: string;
    sentence: string;
    x: number;
    y: number;
    placement: 'top' | 'bottom';
    showNoteInput: boolean;
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [copiedSelection, setCopiedSelection] = useState(false);
  const [quickTranslate, setQuickTranslate] = useState<{
    loading: boolean;
    vi?: string;
    ms?: number;
    error?: string;
  } | null>(null);
  const quickTranslateCacheRef = useRef<Map<string, string>>(new Map());
  const quickTranslateAbortRef = useRef<AbortController | null>(null);

  const blocks = useMemo(() => parseLatexExamDocument(latexSource), [latexSource]);
  const [selectedPartIdx, setSelectedPartIdx] = useState<'all' | number>('all');

  const partSections = useMemo(() => {
    const out: Array<{
      idx: number;
      partNum: number;
      label: string;
      blockStart: number;
      blockEnd: number;
      questionNumbers: number[];
    }> = [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.kind === 'section') {
        const clean = b.text.replace(/\s+/g, ' ').trim();
        const shortMatch = clean.match(/^(PART\s*(\d+)|PASSAGE\s*(\d+)|SECTION\s*(\d+))/i);
        const partNum = shortMatch
          ? Number(shortMatch[2] || shortMatch[3] || shortMatch[4] || out.length + 1)
          : out.length + 1;
        const label = shortMatch
          ? shortMatch[1].replace(/\s+/g, ' ').replace(/^./, (ch) => ch.toUpperCase())
          : clean.slice(0, 18);
        out.push({
          idx: out.length,
          partNum,
          label,
          blockStart: i,
          blockEnd: blocks.length,
          questionNumbers: [],
        });
      }
    }
    for (let i = 0; i < out.length; i++) {
      if (i < out.length - 1) out[i].blockEnd = out[i + 1].blockStart;
      const nums = new Set<number>();
      const collectQNums = (nodes: LatexBlockNode[]) => {
        for (const node of nodes) {
          if (node.kind === 'list') {
            for (const item of node.items) {
              const m = (item.label || '').match(/(\d+)/);
              if (m) nums.add(Number(m[1]));
            }
          } else if (node.kind === 'box') {
            collectQNums(node.body);
          }
        }
      };
      collectQNums(blocks.slice(out[i].blockStart, out[i].blockEnd));
      out[i].questionNumbers = Array.from(nums).sort((a, b) => a - b);
    }
    return out;
  }, [blocks]);

  const appliedInitialPartRef = useRef<number | null>(null);
  useEffect(() => {
    if (!initialPartNumber || partSections.length < 2) return;
    if (appliedInitialPartRef.current === initialPartNumber) return;
    const found = partSections.find((s) => s.partNum === initialPartNumber);
    if (found) {
      appliedInitialPartRef.current = initialPartNumber;
      queueMicrotask(() => setSelectedPartIdx(found.idx));
    }
  }, [initialPartNumber, partSections]);

  const effectivePartIdx =
    selectedPartIdx !== 'all' && selectedPartIdx < partSections.length ? selectedPartIdx : 'all';

  const onActivePartChangeRef = useRef(onActivePartChange);
  useEffect(() => {
    onActivePartChangeRef.current = onActivePartChange;
  }, [onActivePartChange]);

  useEffect(() => {
    const cb = onActivePartChangeRef.current;
    if (!cb) return;
    if (effectivePartIdx === 'all' || partSections.length < 2) {
      cb(null);
      return;
    }
    const sec = partSections[effectivePartIdx];
    cb(
      sec
        ? { partNum: sec.partNum, label: sec.label, questionNumbers: sec.questionNumbers }
        : null
    );
  }, [effectivePartIdx, partSections]);

  const visibleBlocks = useMemo(() => {
    if (effectivePartIdx === 'all' || partSections.length < 2) return blocks;
    const sec = partSections[effectivePartIdx];
    const headerBlocks = blocks.slice(0, partSections[0].blockStart);
    const partBlocks = blocks.slice(sec.blockStart, sec.blockEnd);
    return [...headerBlocks, ...partBlocks];
  }, [blocks, effectivePartIdx, partSections]);

  const hideListeningScript = Boolean(interactiveExam?.isListening && !showTranscript);
  const questionLookup = useMemo<QuestionLookupMap>(() => {
    const map: QuestionLookupMap = new Map();
    const qs = interactiveExam?.questions;
    if (!qs) return map;
    for (let i = 0; i < qs.length; i++) {
      map.set(qs[i].number, { question: qs[i], index: i });
    }
    return map;
  }, [interactiveExam?.questions]);

  // Render paper body with live interactive inline answer buttons
  const renderedPaperTree = useMemo(
    () =>
      renderBlockNodes(
        visibleBlocks,
        interactiveExam,
        hideListeningScript,
        reviewFilter,
        questionLookup
      ),
    [visibleBlocks, interactiveExam, hideListeningScript, reviewFilter, questionLookup]
  );

  // Replay persisted Word annotations onto fresh DOM only when paper structure or annotations change
  // (never re-scan the entire 100-question DOM TreeWalker on every A/B/C/D answer click).
  useEffect(() => {
    const el = paperRef.current;
    if (!el || annotations.length === 0) return;
    replayMissingAnnotations(el, annotations);
  }, [visibleBlocks, hideListeningScript, reviewFilter, annotations]);

  const activeTeacherMarks = useMemo<PdfTeacherFocus[]>(() => {
    if (teacherMarks && teacherMarks.length > 0) return teacherMarks;
    if (teacherFocus) return [teacherFocus];
    return [];
  }, [teacherMarks, teacherFocus]);
  const placedTeacherMarksRef = useRef<Map<string, HTMLElement>>(new Map());

  // Apply subtle editorial evidence underlines on LaTeX paper (without hijacking student scroll!)
  useEffect(() => {
    const el = paperRef.current;
    if (!el) return;
    if (activeTeacherMarks.length === 0) {
      clearTeacherMarks(el);
      placedTeacherMarksRef.current.clear();
      return;
    }
    const placed = highlightTeacherQuotesInPaper(el, activeTeacherMarks);
    placedTeacherMarksRef.current = placed;
  }, [activeTeacherMarks, latexSource]);

  const applyFormatToRange = useCallback(
    (kind: WordPaperAnnotation['kind'], color?: HighlightColor, note?: string) => {
      const container = paperRef.current;
      const sel = window.getSelection();
      const range =
        savedRangeRef.current ||
        (sel && sel.rangeCount > 0 && !sel.isCollapsed ? sel.getRangeAt(0).cloneRange() : null);

      if (!container || !range || range.collapsed) return;
      if (!container.contains(range.commonAncestorContainer)) return;

      const selectedText = range.toString().replace(/\s+/g, ' ').trim();
      if (selectedText.length < 1) return;
      if (kind === 'note' && !note?.trim()) return;

      const anchorMeta = computeRangeAnchorMetadata(container, range);
      const id = `wf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const wrapped = wrapRangeTextNodes(range, container, id, kind, color);
      if (!wrapped) return;

      sel?.removeAllRanges();
      savedRangeRef.current = null;
      setFloatMenu(null);
      setNoteInput('');

      const created: WordPaperAnnotation = {
        id,
        kind,
        color: kind === 'highlight' || kind === 'note' ? color || activeHlColor : undefined,
        text: selectedText,
        note: note?.trim() || undefined,
        createdAt: new Date().toISOString(),
        ...anchorMeta,
      };
      onAnnotationsChange([...annotations, created]);
      onAnnotationCreated?.(created);
    },
    [activeHlColor, annotations, onAnnotationsChange, onAnnotationCreated]
  );

  // Word keyboard shortcuts: Ctrl+B (Bold), Ctrl+U (Underline), Ctrl+Z (Undo last format)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFloatMenu(null);
        savedRangeRef.current = null;
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && paperRef.current?.contains(sel.anchorNode)) {
          e.preventDefault();
          applyFormatToRange('bold');
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && paperRef.current?.contains(sel.anchorNode)) {
          e.preventDefault();
          applyFormatToRange('underline');
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (annotations.length > 0 && paperRef.current) {
          const last = annotations[annotations.length - 1];
          e.preventDefault();
          unwrapFormatById(paperRef.current, last.id);
          onAnnotationsChange(annotations.slice(0, -1));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [annotations, applyFormatToRange, onAnnotationsChange]);

  const floatMenuRef = useRef(floatMenu);
  useEffect(() => {
    floatMenuRef.current = floatMenu;
  }, [floatMenu]);

  const openSelectionToolbar = useCallback(
    (allowDismissWhenEmpty = true) => {
      const container = paperRef.current;
      const wrap = scrollWrapRef.current;
      if (!container || !wrap) return;

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        if (allowDismissWhenEmpty) {
          setFloatMenu(null);
          savedRangeRef.current = null;
        }
        return;
      }

      const range = sel.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) return;
      const ancestorEl =
        range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? (range.commonAncestorContainer as HTMLElement)
          : range.commonAncestorContainer.parentElement;
      if (ancestorEl?.closest('[data-wn-ui="true"]')) return;

      const text = sel.toString().replace(/\s+/g, ' ').trim();
      if (text.length < 2) {
        if (allowDismissWhenEmpty) setFloatMenu(null);
        return;
      }

      savedRangeRef.current = range.cloneRange();

      if (instantHighlight) {
        applyFormatToRange('highlight', activeHlColor);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
      // Flip below selection when near top header / sticky audio bar so toolbar is NEVER obscured
      const placement: 'top' | 'bottom' = rect.top < 220 && rect.bottom + 90 < vh ? 'bottom' : 'top';
      const rawCenterX = rect.left + rect.width * 0.5;
      const halfToolbar = Math.min(205, vw * 0.46);
      const clampedX = Math.max(halfToolbar + 10, Math.min(vw - halfToolbar - 10, rawCenterX));
      const clampedY =
        placement === 'top'
          ? Math.max(72, rect.top - 10)
          : Math.min(vh - 70, rect.bottom + 10);

      const sentence =
        sel.anchorNode?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 260) || text;

      quickTranslateAbortRef.current?.abort();
      setQuickTranslate(null);
      setCopiedSelection(false);
      setFloatMenu({
        text,
        sentence,
        x: clampedX,
        y: clampedY,
        placement,
        showNoteInput: false,
      });
      setNoteInput('');
    },
    [instantHighlight, activeHlColor, applyFormatToRange]
  );

  const handlePaperMouseUp = useCallback(() => {
    openSelectionToolbar(true);
  }, [openSelectionToolbar]);

  const touchSelectionTimerRef = useRef<number | null>(null);
  const handlePaperTouchEnd = useCallback(() => {
    if (touchSelectionTimerRef.current !== null) {
      window.clearTimeout(touchSelectionTimerRef.current);
    }
    // Wait briefly so iOS/Android selection handles settle before reading getSelection() (T4-12)
    touchSelectionTimerRef.current = window.setTimeout(() => {
      touchSelectionTimerRef.current = null;
      openSelectionToolbar(false);
    }, 80);
  }, [openSelectionToolbar]);

  // Debounced `selectionchange` support for Mobile/Touch handle dragging (T4-12)
  useEffect(() => {
    let debounceTimer: number | null = null;
    const onSelectionChange = () => {
      if (floatMenuRef.current?.showNoteInput) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.closest('[data-wn-selection-toolbar="true"]'))
      ) {
        return;
      }
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        if (floatMenuRef.current?.showNoteInput) return;
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (!paperRef.current?.contains(range.commonAncestorContainer)) return;
        const nextText = sel.toString().replace(/\s+/g, ' ').trim();
        if (nextText.length >= 2 && nextText !== floatMenuRef.current?.text) {
          openSelectionToolbar(false);
        }
      }, 180);
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      if (touchSelectionTimerRef.current !== null) {
        window.clearTimeout(touchSelectionTimerRef.current);
      }
    };
  }, [openSelectionToolbar]);

  const handleQuickTranslateSelection = useCallback(async (textToTranslate: string) => {
    const clean = textToTranslate.replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!clean) return;
    const cacheKey = clean.toLowerCase();
    const cached = quickTranslateCacheRef.current.get(cacheKey);
    if (cached) {
      setQuickTranslate({ loading: false, vi: cached, ms: 0 });
      return;
    }
    quickTranslateAbortRef.current?.abort();
    const controller = new AbortController();
    quickTranslateAbortRef.current = controller;
    setQuickTranslate({ loading: true });
    const t0 = performance.now();
    try {
      const res = await fetch(`/api/translate?text=${encodeURIComponent(clean)}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('translate failed');
      const data = (await res.json()) as { vi?: string };
      const vi = (data.vi || '').trim();
      if (!vi) throw new Error('empty');
      if (quickTranslateCacheRef.current.size > 120) {
        const firstKey = quickTranslateCacheRef.current.keys().next().value;
        if (firstKey) quickTranslateCacheRef.current.delete(firstKey);
      }
      quickTranslateCacheRef.current.set(cacheKey, vi);
      setQuickTranslate({ loading: false, vi, ms: Math.round(performance.now() - t0) });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setQuickTranslate({ loading: false, error: 'Chưa dịch được lúc này. Thử lại nhé!' });
    }
  }, []);

  // Dismiss floating toolbar cleanly on scroll so it never floats over the sticky audio/header bar
  useEffect(() => {
    const wrap = scrollWrapRef.current;
    if (!wrap || !floatMenu) return;
    const onScroll = () => {
      setFloatMenu(null);
      setQuickTranslate(null);
    };
    wrap.addEventListener('scroll', onScroll, { passive: true });
    return () => wrap.removeEventListener('scroll', onScroll);
  }, [floatMenu]);

  const handleUndoLast = () => {
    if (annotations.length === 0) return;
    const last = annotations[annotations.length - 1];
    unwrapFormatById(paperRef.current, last.id);
    onAnnotationsChange(annotations.slice(0, -1));
  };

  const handleDeleteAnnotation = (id: string) => {
    unwrapFormatById(paperRef.current, id);
    onAnnotationsChange(annotations.filter((a) => a.id !== id));
  };

  const handleClearAllFormats = () => {
    for (const a of annotations) {
      unwrapFormatById(paperRef.current, a.id);
    }
    onAnnotationsChange([]);
  };

  const wordCountSelection = floatMenu ? floatMenu.text.split(/\s+/).filter(Boolean).length : 0;

  return (
    <div
      className="flex flex-col h-full rounded-2xl border overflow-hidden"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
    >
      {/* ═══ COMPACT PAPER FORMATTING BAR (collapsed behind "Công cụ" toggle on Mobile < md for max reading space) ═══ */}
      <div
        data-testid="paper-formatting-bar"
        className={`${
          mobileToolsExpanded ? 'flex' : 'hidden md:flex'
        } px-3 py-1.5 border-b items-center justify-between gap-2 overflow-x-auto no-scrollbar md:flex-wrap shrink-0`}
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
      >
        {/* Left: Highlight / Bold / Underline / Strike / Undo */}
        <div className="flex items-center gap-1 shrink-0 md:flex-wrap">
          {isCustomPdf && onRequestAiTypeset && (
            <button
              type="button"
              disabled={typesetting}
              onClick={onRequestAiTypeset}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer disabled:opacity-50 mr-1"
              style={{
                borderColor: 'rgba(59,130,246,0.4)',
                backgroundColor: 'rgba(59,130,246,0.1)',
                color: '#2563EB',
              }}
              title="AI đọc lại file PDF và biên tập chuẩn LaTeX sắc nét"
            >
              {typesetting ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              {typesetting ? 'Đang biên tập...' : 'AI dàn trang'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setInstantHighlight((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer"
            style={{
              borderColor: instantHighlight ? 'var(--accent)' : 'var(--border)',
              backgroundColor: instantHighlight ? 'var(--accent-soft)' : 'var(--card)',
              color: instantHighlight ? 'var(--accent)' : 'var(--text2)',
            }}
            title="Bật để bôi đen chữ là tự tô sáng ngay lập tức như bút dạ quang"
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Bút tô</span>
          </button>

          <div className="flex items-center gap-1 px-1">
            {(['gold', 'green', 'red', 'blue'] as HighlightColor[]).map((c) => (
              <button
                key={c}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setActiveHlColor(c);
                  const sel = window.getSelection();
                  if (sel && !sel.isCollapsed) {
                    applyFormatToRange('highlight', c);
                  }
                }}
                className="w-4 h-4 rounded-full border transition-transform cursor-pointer"
                style={{
                  backgroundColor: HL_STYLES[c].dot,
                  borderColor: activeHlColor === c ? '#111' : 'rgba(0,0,0,0.15)',
                  transform: activeHlColor === c ? 'scale(1.18)' : 'scale(1)',
                }}
                title={`Màu tô ${HL_STYLES[c].label}`}
                aria-label={`Màu tô ${HL_STYLES[c].label}`}
              />
            ))}
          </div>

          <span className="h-4 w-px" style={{ backgroundColor: 'var(--border)' }} />

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyFormatToRange('bold');
            }}
            className="p-1.5 rounded-md border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            title="In đậm chữ đang chọn (Ctrl+B)"
            aria-label="In đậm"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyFormatToRange('underline');
            }}
            className="p-1.5 rounded-md border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            title="Gạch chân chữ đang chọn (Ctrl+U)"
            aria-label="Gạch chân"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyFormatToRange('strike');
            }}
            className="p-1.5 rounded-md border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            title="Gạch ngang chữ đang chọn"
            aria-label="Gạch ngang"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>

          {annotations.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleUndoLast}
                className="p-1.5 rounded-md border hover:opacity-80 cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                title="Hoàn tác thao tác gần nhất (Ctrl+Z)"
                aria-label="Hoàn tác"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCommentsPanel((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: showCommentsPanel ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: showCommentsPanel ? 'var(--accent-soft)' : 'var(--card)',
                  color: showCommentsPanel ? 'var(--accent)' : 'var(--text2)',
                }}
                title="Danh sách nét tô, gạch chân & ghi chú trên bài"
              >
                <StickyNote className="w-3 h-3" />
                {annotations.length}
              </button>
            </>
          )}
        </div>

        {/* Right: 3-Mode Paper Surface (Giấy / Sepia / Tối) + Font Size A-/A+ (UX-303) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            data-testid="paper-surface-toggle"
            role="group"
            aria-label="Màu nền tờ đề thi"
            className="inline-flex items-center rounded-lg border p-0.5 text-[10.5px] font-semibold"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
          >
            {(
              [
                { id: 'paper' as const, label: 'Giấy' },
                { id: 'sepia' as const, label: 'Sepia' },
                { id: 'dark' as const, label: 'Tối' },
              ] as const
            ).map((s) => {
              const active = paperSurface === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`paper-surface-${s.id}`}
                  onClick={() => setPaperSurface(s.id)}
                  className="px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? '#fff' : 'var(--text2)',
                  }}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.max(13, s - 1))}
            className="p-1 rounded-md border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            title="Giảm cỡ chữ"
            aria-label="Giảm cỡ chữ"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="text-[11px] font-mono w-7 text-center" style={{ color: 'var(--text3)' }}>
            {fontSize}
          </span>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.min(22, s + 1))}
            className="p-1 rounded-md border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
            title="Tăng cỡ chữ"
            aria-label="Tăng cỡ chữ"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Unified Mobile Tools Toggle + Horizontal Part-by-Part Practice Filter (zero right-edge clipping) */}
      <div
        data-testid="part-filter-bar"
        className={`${
          partSections.length >= 2 ? 'flex' : 'flex md:hidden'
        } px-2.5 sm:px-3 py-1.5 border-b items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0`}
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
      >
        <button
          type="button"
          data-testid="mobile-paper-tools-toggle"
          onClick={() => setMobileToolsExpanded((v) => !v)}
          aria-expanded={mobileToolsExpanded}
          className="md:hidden inline-flex items-center gap-1 px-2.5 min-h-[34px] py-1 rounded-full text-[11px] font-semibold border shrink-0 cursor-pointer transition-colors"
          style={{
            backgroundColor: mobileToolsExpanded || instantHighlight ? 'var(--accent-soft)' : 'var(--bg)',
            borderColor: mobileToolsExpanded || instantHighlight ? 'var(--accent)' : 'var(--border)',
            color: mobileToolsExpanded || instantHighlight ? 'var(--accent-text)' : 'var(--text2)',
          }}
        >
          <Highlighter className="w-3.5 h-3.5 shrink-0" />
          <span>Công cụ</span>
        </button>

        {partSections.length >= 2 && (
          <>
            <span
              className="hidden md:inline text-[10.5px] font-semibold shrink-0 mr-0.5"
              style={{ color: 'var(--text3)' }}
            >
              Luyện từng phần:
            </span>
            <button
              type="button"
              onClick={() => setSelectedPartIdx('all')}
              className="px-2.5 min-h-[34px] md:min-h-0 py-1 md:py-0.5 rounded-full text-[11px] font-semibold border shrink-0 cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor: effectivePartIdx === 'all' ? 'var(--accent)' : 'var(--bg)',
                borderColor: effectivePartIdx === 'all' ? 'var(--accent)' : 'var(--border)',
                color: effectivePartIdx === 'all' ? '#fff' : 'var(--text2)',
              }}
            >
              Toàn đề
            </button>
            {partSections.map((sec) => {
              const active = effectivePartIdx === sec.idx;
              return (
                <button
                  key={sec.idx}
                  type="button"
                  onClick={() => setSelectedPartIdx(sec.idx)}
                  className="px-2.5 min-h-[34px] md:min-h-0 py-1 md:py-0.5 rounded-full text-[11px] font-semibold border shrink-0 cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                >
                  {sec.label}
                </button>
              );
            })}
            {/* Trailing spacer prevents right-edge clipping of the last pill (e.g. PART 4) when scrolled */}
            <span className="w-3 shrink-0" aria-hidden="true" />
          </>
        )}

        {/* Post-Submit Review Filter Chips (All / Wrong / Flagged — UX-302) */}
        {interactiveExam?.mode === 'review' && (
          <div
            data-testid="review-filter-bar"
            className="flex items-center gap-1 ml-auto pl-2 border-l shrink-0"
            style={{ borderColor: 'var(--border)' }}
          >
            {(
              [
                { id: 'all' as const, label: 'Tất cả' },
                { id: 'wrong' as const, label: 'Chỉ câu sai' },
                { id: 'flagged' as const, label: 'Cắm cờ' },
              ] as const
            ).map((rf) => {
              const active = reviewFilter === rf.id;
              return (
                <button
                  key={rf.id}
                  type="button"
                  data-testid={`review-filter-${rf.id}`}
                  onClick={() => setReviewFilter(rf.id)}
                  className="px-2.5 min-h-[34px] md:min-h-0 py-1 md:py-0.5 rounded-full text-[11px] font-semibold border shrink-0 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? '#fff' : 'var(--text2)',
                  }}
                >
                  {rf.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Mobile 1-tap Paper Surface cycle button (Giấy → Sepia → Tối — UX-303) */}
        <button
          type="button"
          data-testid="mobile-paper-surface-btn"
          onClick={() =>
            setPaperSurface((prev) =>
              prev === 'paper' ? 'sepia' : prev === 'sepia' ? 'dark' : 'paper'
            )
          }
          className="md:hidden ml-auto px-2.5 min-h-[34px] py-1 rounded-full text-[11px] font-semibold border shrink-0 cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: paperSurface === 'dark' ? '#1E293B' : paperSurface === 'sepia' ? '#F5ECD7' : 'var(--bg)',
            borderColor: 'var(--border)',
            color: paperSurface === 'dark' ? '#F1F5F9' : paperSurface === 'sepia' ? '#5C4328' : 'var(--text2)',
          }}
          title="Đổi màu nền tờ đề (Giấy / Sepia / Tối)"
        >
          {paperSurface === 'paper' ? 'Nền: Giấy' : paperSurface === 'sepia' ? 'Nền: Sepia' : 'Nền: Tối'}
        </button>
      </div>

      {/* TOEIC / IELTS Listening Audio Player Bar */}
      {interactiveExam?.isListening && (
        <ListeningAudioBar
          controls={interactiveExam}
          showTranscript={showTranscript}
          onToggleTranscript={() => setShowTranscript((v) => !v)}
        />
      )}

      {/* Timed Listening Transcript Drawer (JSON segments — shown on Script toggle outside Mock mode, UX-105) */}
      {interactiveExam?.isListening &&
        interactiveExam.mode !== 'mock' &&
        showTranscript &&
        interactiveExam.timedSegments &&
        interactiveExam.timedSegments.length > 0 && (
          <div
            data-testid="listening-transcript-drawer"
            className="border-b px-3.5 py-2.5 max-h-[26vh] overflow-y-auto space-y-2 shrink-0"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold sticky top-0 py-0.5" style={{ color: 'var(--blue-text)', backgroundColor: 'var(--card)' }}>
              <span>Transcript đầy đủ theo mốc giây ({interactiveExam.timedSegments.length} đoạn) · Bấm để nhảy tới đúng câu</span>
              <button
                type="button"
                onClick={() => setShowTranscript(false)}
                className="p-1 rounded hover:opacity-75 cursor-pointer shrink-0"
                aria-label="Đóng bảng Transcript"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {interactiveExam.timedSegments.map((seg, segIdx) => {
                const isActiveSeg =
                  interactiveExam.playingQuestionNumber != null &&
                  interactiveExam.playingQuestionNumber >= seg.qStart &&
                  interactiveExam.playingQuestionNumber <= seg.qEnd;
                const mm = String(Math.floor(seg.startSec / 60)).padStart(2, '0');
                const ss = String(Math.floor(seg.startSec % 60)).padStart(2, '0');
                const qLabel =
                  seg.qStart === seg.qEnd ? `Câu ${seg.qStart}` : `Câu ${seg.qStart}–${seg.qEnd}`;
                return (
                  <div
                    key={`${seg.qStart}-${seg.qEnd}-${segIdx}`}
                    className="rounded-xl border px-3 py-2 text-xs leading-relaxed space-y-1 transition-colors"
                    style={{
                      backgroundColor: isActiveSeg ? 'var(--blue-soft)' : 'var(--bg)',
                      borderColor: isActiveSeg ? 'var(--blue)' : 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[11px]" style={{ color: 'var(--accent-text)' }}>
                        {seg.part ? `${seg.part} · ` : ''}
                        {qLabel}
                      </span>
                      {interactiveExam.onPlayQuestionAudio && (
                        <button
                          type="button"
                          onClick={() => interactiveExam.onPlayQuestionAudio?.(seg.qStart)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] font-mono font-semibold cursor-pointer hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            color: 'var(--blue-text)',
                          }}
                          title={`Nghe đoạn ${qLabel} từ ${mm}:${ss}`}
                        >
                          ▶ {mm}:{ss}
                        </button>
                      )}
                    </div>
                    <p className="whitespace-pre-line text-[11.5px] select-text" style={{ color: 'var(--text2)' }}>
                      {seg.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {/* Collapsible Student Word Comments & Marks Drawer */}
      {showCommentsPanel && annotations.length > 0 && (
        <div
          className="border-b px-3.5 py-2.5 max-h-44 overflow-y-auto space-y-1.5 shrink-0"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
        >
          <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: 'var(--text2)' }}>
            <span>Đánh dấu &amp; Ghi chú trên bài ({annotations.length}) · Cô My đang thấy tất cả</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearAllFormats}
                className="inline-flex items-center gap-1 text-[10px] font-medium hover:underline cursor-pointer"
                style={{ color: 'var(--red-text)' }}
              >
                <Eraser className="w-3 h-3" />
                Xóa hết
              </button>
              <button
                type="button"
                onClick={() => setShowCommentsPanel(false)}
                className="p-0.5 rounded hover:opacity-70 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {annotations.map((ann) => (
            <div
              key={ann.id}
              className="rounded-lg border px-2.5 py-1.5 flex items-start justify-between gap-2 text-xs"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded"
                    style={{
                      backgroundColor: ann.color ? HL_STYLES[ann.color].bg : 'var(--card)',
                      color: ann.color ? '#111' : 'var(--text)',
                    }}
                  >
                    {ann.kind === 'highlight'
                      ? 'Tô sáng'
                      : ann.kind === 'bold'
                        ? 'In đậm'
                        : ann.kind === 'underline'
                          ? 'Gạch chân'
                          : ann.kind === 'strike'
                            ? 'Gạch bỏ'
                            : 'Ghi chú'}
                  </span>
                  <span className="text-[11px] truncate font-medium">&ldquo;{ann.text}&rdquo;</span>
                </div>
                {ann.note && (
                  <p className="text-[11px] italic" style={{ color: 'var(--accent-text)' }}>
                    → {ann.note}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {onAskTeacherSelection && (
                  <button
                    type="button"
                    onClick={() => onAskTeacherSelection({ quote: ann.text, note: ann.note })}
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded hover:opacity-85 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    Hỏi Cô My
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteAnnotation(ann.id)}
                  className="p-1 rounded hover:bg-black/5 cursor-pointer"
                  style={{ color: 'var(--text3)' }}
                  aria-label="Xóa đánh dấu"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ═══ CRISP A4 ACADEMIC LATEX PAPER (WORD-STYLE INTERACTION) ═══ */}
      <div
        ref={scrollWrapRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 relative"
        style={{ backgroundColor: 'var(--bg2)' }}
        onClick={(e) => {
          if (e.target === scrollWrapRef.current) setFloatMenu(null);
        }}
      >
        {/* Floating Viewport-Aware Selection Toolbar (Never Obscured · Word-like Selection) */}
        {floatMenu && (
          <div
            data-wn-selection-toolbar="true"
            onMouseDown={(e) => e.preventDefault()}
            className="fixed z-60 rounded-2xl border shadow-2xl px-2.5 py-2 space-y-2 backdrop-blur-md wn-pop-in"
            style={{
              left: `${floatMenu.x}px`,
              top: `${floatMenu.y}px`,
              transform:
                floatMenu.placement === 'top'
                  ? 'translate(-50%, -100%)'
                  : 'translate(-50%, 0)',
              maxWidth: 'min(440px, calc(100vw - 20px))',
              backgroundColor: 'color-mix(in srgb, var(--card) 96%, transparent)',
              borderColor: 'var(--border)',
              boxShadow: '0 14px 36px -8px rgba(15, 23, 42, 0.22), 0 4px 12px rgba(15, 23, 42, 0.08)',
            }}
          >
            <div className="flex items-center gap-1 flex-wrap">
              {onWordLookup && wordCountSelection <= 2 ? (
                <button
                  type="button"
                  onClick={() => {
                    const cleanWord = floatMenu.text.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '') || floatMenu.text;
                    onWordLookup(cleanWord, floatMenu.sentence);
                    setFloatMenu(null);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue-text)' }}
                  title="Tra từ điển & phát âm"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Tra từ
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleQuickTranslateSelection(floatMenu.text)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: 'var(--blue-soft)', color: 'var(--blue-text)' }}
                  title="Dịch nhanh đoạn vừa bôi đen"
                >
                  <Languages className="w-3.5 h-3.5" />
                  Dịch nhanh
                </button>
              )}

              {onAskTeacherSelection && (
                <button
                  type="button"
                  onClick={() => {
                    onAskTeacherSelection({ quote: floatMenu.text });
                    setFloatMenu(null);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Sparkles className="w-3 h-3" />
                  Hỏi Cô My
                </button>
              )}

              <span className="h-4 w-px mx-0.5" style={{ backgroundColor: 'var(--border)' }} />

              {(['gold', 'green', 'red', 'blue'] as HighlightColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => applyFormatToRange('highlight', c)}
                  className="w-5 h-5 rounded-full border hover:scale-110 transition-transform cursor-pointer"
                  style={{ backgroundColor: HL_STYLES[c].dot, borderColor: HL_STYLES[c].border }}
                  title={`Tô ${HL_STYLES[c].label}`}
                />
              ))}

              <span className="h-4 w-px mx-0.5" style={{ backgroundColor: 'var(--border)' }} />

              <button
                type="button"
                onClick={() => applyFormatToRange('bold')}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                title="In đậm"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyFormatToRange('underline')}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                title="Gạch chân"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyFormatToRange('strike')}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                title="Gạch ngang"
              >
                <Strikethrough className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setFloatMenu((prev) => (prev ? { ...prev, showNoteInput: !prev.showNoteInput } : null))
                }
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                title="Gắn ghi chú bên lề (Cô My sẽ đọc được)"
                aria-label="Ghi chú"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(floatMenu.text).catch(() => {});
                  setCopiedSelection(true);
                  window.setTimeout(() => setCopiedSelection(false), 1200);
                }}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                title="Sao chép đoạn bôi đen"
                aria-label="Sao chép"
              >
                {copiedSelection ? (
                  <Check className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {quickTranslate && (
              <div
                className="rounded-xl border px-2.5 py-2 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                {quickTranslate.loading ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text3)' }}>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Đang dịch...
                  </span>
                ) : quickTranslate.error ? (
                  <span className="text-[11px]" style={{ color: 'var(--red-text)' }}>{quickTranslate.error}</span>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">{quickTranslate.vi}</p>
                    <button
                      type="button"
                      onClick={() => setQuickTranslate(null)}
                      className="p-0.5 rounded hover:bg-black/5 shrink-0 cursor-pointer"
                      aria-label="Đóng bản dịch"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {floatMenu.showNoteInput && (
              <div className="flex items-center gap-1 pt-0.5">
                <input
                  type="text"
                  value={noteInput}
                  onMouseDown={(e) => e.stopPropagation()}
                  onChange={(e) => setNoteInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && noteInput.trim()) {
                      applyFormatToRange('note', activeHlColor, noteInput);
                    }
                  }}
                  placeholder="Ghi chú của bạn (Cô My thấy ngay)..."
                  className="flex-1 min-w-[200px] px-2 py-1 rounded-lg border text-[11px] outline-none"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--text)',
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  disabled={!noteInput.trim()}
                  onClick={() => {
                    if (!noteInput.trim()) return;
                    applyFormatToRange('note', activeHlColor, noteInput.trim());
                  }}
                  className="px-2 py-1 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Lưu
                </button>
              </div>
            )}
          </div>
        )}

        {/* The A4 Academic Paper Sheet (supports Paper / Sepia / Dark Mode — UX-303) */}
        <article
          ref={paperRef}
          data-paper-surface={paperSurface}
          onMouseUp={handlePaperMouseUp}
          onTouchEnd={handlePaperTouchEnd}
          className="mx-auto max-w-[940px] min-h-full bg-[var(--card)] text-[var(--text)] rounded-lg shadow-md border border-[var(--border)] px-7 sm:px-12 py-8 sm:py-10 font-serif select-text transition-colors"
          style={{
            fontSize: `${fontSize}px`,
            lineHeight: 1.72,
          }}
        >
          {typesetting ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 font-sans text-sm text-[var(--text3)]">
              <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--accent-text)' }} />
              <p className="font-semibold text-[var(--text)]">
                AI đang quét PDF và biên tập chuẩn LaTeX sắc nét...
              </p>
              <p className="text-xs">Chỉ mất vài giây — xong là bạn bôi đen, tô sáng &amp; ghi chú mượt như Word!</p>
            </div>
          ) : (
            renderedPaperTree
          )}
        </article>
      </div>
    </div>
  );
});
