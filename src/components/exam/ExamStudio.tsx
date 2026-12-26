'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  Clock,
  Flag,
  GraduationCap,
  Lightbulb,
  Loader2,
  Lock,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  PanelLeft,
  PanelLeftClose,
  RotateCcw,
  Save,
  Send,
  Settings2,
  Share2,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ShareableResultCardModal } from '@/components/ShareableResultCardModal';
import { stripSpeechMarkup } from '@/lib/bilingual-speech';
import {
  claimAudioChannel,
  installMobileAudioUnlock,
  releaseAudioChannel,
} from '@/lib/audio-coordinator';
import {
  clearExamDraft,
  loadExamDraft,
  saveExamDraft,
  type ExamDraftRecord,
} from '@/lib/exam-draft-storage';
import {
  STATIC_EXAM_EXPLANATIONS,
  getStaticQuestionExplanation,
  loadStaticExamExplanations,
} from '@/lib/exam-static-explanations';
import { DEFAULT_TUTOR_VOICE_ID, findTutorVoicePreset } from '@/lib/tutor-voices';
import { getContextualQuickPrompts } from '@/lib/tutor-quick-prompts';
import {
  canAccessExam,
  canViewStaticExplanation,
  getPlanEntitlements,
} from '@/lib/plan-entitlements';
import { isLeechWord } from '@/lib/srs';
import {
  buildOfflineTeachingActions,
  gradeExamAttempt,
  isCustomExamPaper,
  SKILL_TAG_LABELS_VI,
  TEACHER_PERSONAS,
} from '@/lib/exam-catalog';
import {
  extractQuestionWindowFromLatex,
  generateLatexFromExamPaper,
} from '@/lib/latex-exam';
import { updateCustomPdfLatex } from '@/lib/pdf-exam-storage';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  ActiveTheoryCard,
  AvatarEmotion,
  ExamAttemptSummary,
  ExamMode,
  ExamPaper,
  ExamQuestion,
  PaperAnnotation,
  StudentActivitySnapshot,
  StudentPdfHighlight,
  TeachingAction,
  TutorChatMessage,
  TutorConnectionStatus,
  WordPaperAnnotation,
} from '@/types/exam';
import { WordLookupPopover } from '../WordLookupPopover';
import { splitSpokenScriptIntoClauses } from '@/lib/tutor-stream-parser';
import { AntigravityConnectionModal } from './AntigravityConnectionModal';
import type { InteractiveExamControls } from './InlineAnswerDock';
import {
  PdfExamViewer,
  type PdfExamViewerHandle,
  type PdfExtractedInfo,
  type PdfTeacherFocus,
} from './PdfExamViewer';
import { EducatorPortraitSvg } from './TeacherAvatar';
import { ExamWarmupModal } from './ExamWarmupModal';
import { QuestionReportModal } from './QuestionReportModal';
import { TeacherControlPanel } from './TeacherControlPanel';
import { WordPaperEditor } from './WordPaperEditor';

interface ExamStudioProps {
  exam: ExamPaper;
  initialMode: 'tutor' | 'mock';
  initialQuestionId?: string;
  onBack: () => void;
}

const DEFAULT_STARTER_CHIPS = [
  'Soi dẫn chứng & bẫy',
  'Chốt đáp án chi tiết',
  'Từ vựng & công thức',
];

function renderInlineChatFormatting(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\([A-D]\))/g);
  return parts.map((part, pIdx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={pIdx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2 && !part.startsWith('**')) {
      return (
        <em key={pIdx} className="italic opacity-90">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const inner = part.slice(1, -1);
      // Long English sentences inside backticks look cramped in 11px monospace; render them as soft serif quotes!
      if (inner.length > 28) {
        return (
          <span
            key={pIdx}
            className="inline-block my-0.5 px-2 py-0.5 rounded-lg italic font-serif text-[13px] leading-relaxed border"
            style={{
              backgroundColor: 'var(--bg2)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            “{inner}”
          </span>
        );
      }
      return (
        <code
          key={pIdx}
          className="px-1.5 py-0.5 rounded font-mono text-[11.5px] font-semibold"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          {inner}
        </code>
      );
    }
    if (/^\([A-D]\)$/.test(part)) {
      return (
        <span
          key={pIdx}
          className="inline-flex items-center justify-center px-1.5 py-0.2 mx-0.5 rounded-md text-[11px] font-extrabold align-baseline"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-text)',
          }}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={pIdx}>{part}</React.Fragment>;
  });
}

function isStructuredWhiteboardMessage(text: string): boolean {
  return /^#{1,4}\s+.+$/m.test(text);
}

function renderRichChatText(text: string): React.ReactNode {
  const lines = text.split('\n');
  type BoardSection = {
    heading: string | null;
    kind: 'default' | 'answer' | 'tip' | 'expand';
    bodyLines: string[];
  };

  const classifyHeading = (h: string): BoardSection['kind'] => {
    const low = h.toLowerCase();
    if (/mẹo|tip|lưu ý|bẫy|tránh/i.test(low)) return 'tip';
    if (/mở rộng|từ vựng|paraphrase|cấu trúc|ăn điểm/i.test(low)) return 'expand';
    if (/chốt|đáp án|dẫn chứng|transcript|trọng tâm/i.test(low)) return 'answer';
    return 'default';
  };

  const sections: BoardSection[] = [];
  let current: BoardSection = { heading: null, kind: 'default', bodyLines: [] };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const hMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (hMatch) {
      if (current.heading || current.bodyLines.length > 0) sections.push(current);
      current = {
        heading: hMatch[1].trim(),
        kind: classifyHeading(hMatch[1]),
        bodyLines: [],
      };
    } else {
      current.bodyLines.push(trimmed);
    }
  }
  if (current.heading || current.bodyLines.length > 0) sections.push(current);

  const renderBodyLines = (bodyLines: string[]) => (
    <div className="space-y-1.5">
      {bodyLines.map((line, lIdx) => {
        if (/^---+$/.test(line)) {
          return (
            <hr
              key={lIdx}
              className="my-1.5 border-0 border-t"
              style={{ borderColor: 'var(--border)' }}
            />
          );
        }
        if (/^[•\-*+]\s+/.test(line)) {
          return (
            <div key={lIdx} className="flex items-start gap-2 pl-0.5">
              <span
                className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span className="flex-1 leading-relaxed text-[13px]">
                {renderInlineChatFormatting(line.replace(/^[•\-*+]\s+/, ''))}
              </span>
            </div>
          );
        }
        const numMatch = line.match(/^(\d{1,2})[.)]\s+(.+)$/);
        if (numMatch) {
          return (
            <div key={lIdx} className="flex items-start gap-2 pl-0.5">
              <span
                className="mt-0.5 text-[11px] font-bold tabular-nums shrink-0 min-w-[16px]"
                style={{ color: 'var(--accent-text)' }}
              >
                {numMatch[1]}.
              </span>
              <span className="flex-1 leading-relaxed text-[13px]">
                {renderInlineChatFormatting(numMatch[2])}
              </span>
            </div>
          );
        }
        return (
          <p key={lIdx} className="leading-relaxed text-[13px] m-0">
            {renderInlineChatFormatting(line)}
          </p>
        );
      })}
    </div>
  );

  // Structured Whiteboard Card rendering when sections exist
  const hasStructuredBoard = sections.some((s) => s.heading !== null);
  if (!hasStructuredBoard) {
    return renderBodyLines(sections.flatMap((s) => s.bodyLines));
  }

  return (
    <div className="space-y-2.5">
      {sections.map((sec, sIdx) => {
        if (!sec.heading) {
          return <div key={sIdx}>{renderBodyLines(sec.bodyLines)}</div>;
        }
        if (sec.kind === 'tip') {
          return (
            <div
              key={sIdx}
              className="rounded-xl border-l-[3px] px-3 py-2 space-y-1"
              style={{
                backgroundColor: 'var(--amber-soft)',
                borderLeftColor: 'var(--gold)',
              }}
            >
              <div
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: 'var(--amber-text)' }}
              >
                {renderInlineChatFormatting(sec.heading)}
              </div>
              {renderBodyLines(sec.bodyLines)}
            </div>
          );
        }
        if (sec.kind === 'expand') {
          return (
            <div
              key={sIdx}
              className="rounded-xl border-l-[3px] px-3 py-2 space-y-1"
              style={{
                backgroundColor: 'var(--green-soft)',
                borderLeftColor: 'var(--green-border)',
              }}
            >
              <div
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: 'var(--green-text)' }}
              >
                {renderInlineChatFormatting(sec.heading)}
              </div>
              {renderBodyLines(sec.bodyLines)}
            </div>
          );
        }
        return (
          <div
            key={sIdx}
            className="rounded-xl border px-3 py-2 space-y-1.5"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            <div
              className="text-[11px] font-bold uppercase tracking-wide pb-1 border-b"
              style={{ color: 'var(--accent-text)', borderColor: 'var(--border)' }}
            >
              {renderInlineChatFormatting(sec.heading)}
            </div>
            {renderBodyLines(sec.bodyLines)}
          </div>
        );
      })}
    </div>
  );
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Isolated 1s countdown badge (H1): prevents the 1s setInterval tick from re-rendering
 * the entire 100-question ExamStudio & WordPaperEditor tree every second!
 */
const ExamCountdownTimer = React.memo(function ExamCountdownTimer({
  durationSec,
  mode,
  onTimeUp,
  onTickSec,
}: {
  durationSec: number;
  mode: 'tutor' | 'mock' | 'review';
  onTimeUp: () => void;
  onTickSec?: (sec: number) => void;
}) {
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

function normalizeOverlap(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function phrasesOverlap(selected: string, target?: string): boolean {
  if (!selected || !target) return false;
  const a = normalizeOverlap(selected);
  const b = normalizeOverlap(target);
  if (a.length < 4 || b.length < 4) return false;
  if (a.includes(b) || b.includes(a)) return true;
  const aWords = new Set(a.split(' ').filter((w) => w.length >= 4));
  const bWords = b.split(' ').filter((w) => w.length >= 4);
  if (aWords.size === 0 || bWords.length === 0) return false;
  let hits = 0;
  for (const w of bWords) {
    if (aWords.has(w)) hits++;
  }
  return hits >= Math.min(2, bWords.length) && hits / Math.min(aWords.size, bWords.length) >= 0.45;
}

function extractTeachingStateUpdate(
  actions: TeachingAction[],
  autoAnnotate: boolean,
  question?: ExamQuestion
) {
  const nextAnns: PaperAnnotation[] = [];
  let nextTheory: ActiveTheoryCard | null = null;
  const speechChunks: string[] = [];
  let movedAnchor: string | null = null;
  let nextEmotion: AvatarEmotion | null = null;
  const focusMarks: PdfTeacherFocus[] = [];
  const seenFocusKeys = new Set<string>();

  const pushFocusMark = (mark: PdfTeacherFocus) => {
    const cleanQuote = (mark.quote || '').trim();
    if (!cleanQuote) return;
    const dedupeKey = `${mark.kind || 'highlight'}:${cleanQuote.toLowerCase().replace(/\s+/g, ' ')}`;
    if (seenFocusKeys.has(dedupeKey)) return;
    seenFocusKeys.add(dedupeKey);
    focusMarks.push(mark);
  };

  const parseFocusQuestionNumber = (anchorId?: string, label?: string): number | undefined => {
    const aMatch = String(anchorId || '').match(/_q(\d{1,3})(?:_|$)/i);
    if (aMatch) return parseInt(aMatch[1], 10);
    const lMatch = String(label || '').match(/(?:câu|cau|question|q\.?)\s*#?\s*(\d{1,3})\b/i);
    if (lMatch) return parseInt(lMatch[1], 10);
    return question?.number;
  };

  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    if (a.type === 'move_avatar') {
      movedAnchor = a.anchorId;
      if (a.emotion) nextEmotion = a.emotion;
    } else if (a.type === 'highlight' && autoAnnotate) {
      nextAnns.push({
        id: `ann_h_${i}_${Date.now()}`,
        kind: 'highlight',
        anchorId: a.anchorId,
        quote: a.quote,
        color: a.color,
        label: a.label,
      });
      if (a.quote) {
        pushFocusMark({
          id: `tf_hl_${Date.now()}_${i}`,
          page: question?.evidencePage,
          quote: a.quote,
          color: a.color,
          kind: 'highlight',
          label: a.label || 'Cô My · Dẫn chứng',
          anchorId: a.anchorId,
          questionNumber: parseFocusQuestionNumber(a.anchorId, a.label),
        });
      }
      if (!movedAnchor) movedAnchor = a.anchorId;
    } else if (a.type === 'underline' && autoAnnotate) {
      nextAnns.push({
        id: `ann_u_${i}_${Date.now()}`,
        kind: 'underline',
        anchorId: a.anchorId,
        quote: a.quote,
        style: a.style || 'wavy',
        color: a.color || 'red',
      });
      if (a.quote) {
        pushFocusMark({
          id: `tf_ul_${Date.now()}_${i}`,
          page: question?.questionPage || question?.evidencePage,
          quote: a.quote,
          color: a.color === 'blue' ? 'blue' : 'red',
          kind: 'underline',
          label: 'Cô My · Chú ý bẫy',
          anchorId: a.anchorId,
          questionNumber: parseFocusQuestionNumber(a.anchorId),
        });
      }
      if (!movedAnchor) movedAnchor = a.anchorId;
    } else if (a.type === 'circle' && autoAnnotate) {
      nextAnns.push({
        id: `ann_c_${i}_${Date.now()}`,
        kind: 'circle',
        anchorId: a.anchorId,
        color: a.color || 'green',
      });
    } else if (a.type === 'strikethrough' && autoAnnotate) {
      nextAnns.push({
        id: `ann_s_${i}_${Date.now()}`,
        kind: 'strikethrough',
        anchorId: a.anchorId,
        color: 'red',
      });
    } else if (a.type === 'theory_card') {
      nextTheory = {
        id: `tc_${Date.now()}`,
        anchorId: a.anchorId,
        title: a.title,
        formula: a.formula,
        example: a.example,
      };
    } else if (a.type === 'speak') {
      speechChunks.push(a.text);
    }
  }

  return {
    nextAnns,
    nextTheory,
    movedAnchor,
    nextEmotion,
    focusMarks: focusMarks.slice(0, 6),
    fullSpeech: speechChunks.join(' ').trim(),
  };
}

export function ExamStudio({
  exam: rawExam,
  initialMode,
  initialQuestionId,
  onBack,
}: ExamStudioProps) {
  const [staticKeyEntry, setStaticKeyEntry] = useState<{
    examId: string;
    map: Record<string, string>;
  } | null>(null);

  const activePlanTier = useWordNestStore((s) => s.activePlanTier);
  const isCustomExam = useMemo(() => isCustomExamPaper(rawExam), [rawExam]);
  const examAccess = useMemo(
    () => canAccessExam(activePlanTier, rawExam.id, { isCustomExam }),
    [activePlanTier, rawExam.id, isCustomExam]
  );

  useEffect(() => {
    if (!examAccess.allowed || !rawExam.answerKeyJsonUrl) return;
    let cancelled = false;
    const controller = new AbortController();
    fetch(rawExam.answerKeyJsonUrl, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || typeof data !== 'object') return;
        const map =
          data.answers && typeof data.answers === 'object'
            ? (data.answers as Record<string, string>)
            : (data as Record<string, string>);
        setStaticKeyEntry({ examId: rawExam.id, map });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [examAccess.allowed, rawExam.id, rawExam.answerKeyJsonUrl]);

  const staticKeyMap = staticKeyEntry?.examId === rawExam.id ? staticKeyEntry.map : null;

  // Lazy-load 0đ Tier-1 static Vietnamese explanations from entitlement-gated `/api/exam-explanations`
  // (populated after `mode` is initialized below — never fetched while in `mock` mode or when exam is locked).
  const [staticExplRevision, setStaticExplRevision] = useState(0);

  const exam = useMemo<ExamPaper>(() => {
    const staticBank = STATIC_EXAM_EXPLANATIONS[rawExam.id];
    if (!staticKeyMap && !staticBank) return rawExam;
    return {
      ...rawExam,
      questions: rawExam.questions.map((q) => {
        const key = staticKeyMap?.[String(q.number)] ?? staticKeyMap?.[q.id];
        const expl = staticBank?.[q.number];
        if (!key && !expl) return q;
        return {
          ...q,
          ...(typeof key === 'string' && key.trim()
            ? { correctAnswer: key.trim(), hasAnswerKey: true }
            : {}),
          ...(expl
            ? {
                explanationVi: expl.explanationVi || q.explanationVi,
                evidenceQuote: expl.evidenceQuote || q.evidenceQuote,
                trapNoteVi: expl.trapNoteVi || q.trapNoteVi,
                theoryTitle: expl.theoryTitle || q.theoryTitle,
                theoryFormula: expl.theoryFormula || q.theoryFormula,
              }
            : {}),
        };
      }),
    };
    // staticExplRevision triggers re-hydration once lazy JSON finishes loading
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawExam, staticKeyMap, staticExplRevision]);
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);
  const updateTeacherSettings = useWordNestStore((s) => s.updateTeacherSettings);
  const recordExamAttempt = useWordNestStore((s) => s.recordExamAttempt);
  const createFolder = useWordNestStore((s) => s.createFolder);
  const bulkAddWords = useWordNestStore((s) => s.bulkAddWords);
  const showToast = useWordNestStore((s) => s.showToast);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const learnerLevel = useWordNestStore((s) => s.learnerLevel);
  const words = useWordNestStore((s) => s.words);
  const examMistakes = useWordNestStore((s) => s.examMistakes);

  // Compact persistent Learner Profile fed to Cô My so he remembers student weaknesses & FSRS leeches
  const learnerProfile = useMemo(() => {
    const leechWords = words
      .filter((w) => isLeechWord(w))
      .slice(0, 6)
      .map((w) => w.word);
    const skillCounts = new Map<string, number>();
    for (const m of examMistakes.slice(0, 40)) {
      for (const tag of m.skillTags || []) {
        skillCounts.set(tag, (skillCounts.get(tag) || 0) + 1);
      }
    }
    const weakSkills = Array.from(skillCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([tag]) => SKILL_TAG_LABELS_VI[tag] || tag);
    return {
      level: learnerLevel,
      weakSkills,
      leechWords,
      recentMistakeCount: examMistakes.length,
    };
  }, [learnerLevel, words, examMistakes]);

  // Sidebar visibility: keep left sidebar visible by default so navigation stays crisp & standard
  const [expandedWorkspace, setExpandedWorkspace] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Resizable desktop split divider (Left Paper width %, default 64%)
  const [paperWidthPct, setPaperWidthPct] = useState(64);
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Paper mode: always default to Word (LaTeX typeset) so students start working immediately!
  const LATEX_CACHE_VERSION = 'v2113';
  const initialLatex = useMemo(() => {
    if (exam.latexSource && exam.latexSource.trim().length > 20) return exam.latexSource;
    if (typeof window !== 'undefined') {
      try {
        // Purge legacy unversioned sessionStorage caches so updated single-column .tex always loads fresh
        for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
          const k = window.sessionStorage.key(i);
          if (k && k.startsWith('wn_latex_cache_') && !k.startsWith(`wn_latex_cache_${LATEX_CACHE_VERSION}_`)) {
            window.sessionStorage.removeItem(k);
          }
        }
        if (!exam.latexUrl) {
          const cached = window.sessionStorage.getItem(`wn_latex_cache_${LATEX_CACHE_VERSION}_${exam.id}`);
          if (cached && cached.trim().length > 20) return cached;
        }
      } catch {
        // Ignore storage errors
      }
    }
    if (!exam.isCustomPdf && !exam.isLibraryDriveExam && !exam.latexUrl) {
      return generateLatexFromExamPaper(exam);
    }
    return '';
  }, [exam]);

  const isIeltsTextbookPdf = Boolean(
    exam.pdfUrl && /^ielts-(?:mindset|complete)-/i.test(exam.id)
  );
  const [latexSource, setLatexSource] = useState<string>(initialLatex);
  const [paperMode, setPaperMode] = useState<'word' | 'pdf'>(() =>
    isIeltsTextbookPdf ? 'pdf' : initialLatex || exam.latexUrl ? 'word' : 'pdf'
  );
  const [typesettingLatex, setTypesettingLatex] = useState(() =>
    Boolean(!isIeltsTextbookPdf && exam.latexUrl && !initialLatex)
  );
  const preloadedTranscriptRef = useRef<string>('');
  const preloadedSegmentsRef = useRef<
    Array<{ qStart: number; qEnd: number; part: number; startSec: number; endSec: number; text: string }>
  >([]);

  // Instant load of pre-generated static .tex file (always cache-busted by app version so updates take effect immediately!)
  useEffect(() => {
    if (!exam.latexUrl || latexSource) return;
    let cancelled = false;
    const controller = new AbortController();
    const bustUrl = `${exam.latexUrl}${exam.latexUrl.includes('?') ? '&' : '?'}v=${LATEX_CACHE_VERSION}`;
    fetch(bustUrl, { signal: controller.signal, cache: 'no-cache' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((tex) => {
        if (cancelled) return;
        if (tex && tex.trim().length > 30) {
          setLatexSource(tex);
          if (!isIeltsTextbookPdf) setPaperMode('word');
        } else {
          setPaperMode('pdf');
        }
      })
      .catch(() => {
        if (!cancelled) setPaperMode('pdf');
      })
      .finally(() => {
        if (!cancelled) setTypesettingLatex(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [exam.latexUrl, latexSource, isIeltsTextbookPdf]);

  const [timedSegments, setTimedSegments] = useState<
    Array<{ qStart?: number; qEnd?: number; startSec?: number; endSec?: number }>
  >([]);
  const [audioSeekRequest, setAudioSeekRequest] = useState<{
    seq: number;
    startSec: number;
    questionNumber: number;
    autoPlay: boolean;
  } | null>(null);
  const [playingQuestionNumber, setPlayingQuestionNumber] = useState<number | null>(null);
  const isAudioPlayingRef = useRef(false);
  const seekSeqRef = useRef(0);

  // Preload static Listening transcript text & timecoded segments so Cô My immediately knows exact spoken lines at any timestamp (e.g. 14:30)!
  useEffect(() => {
    preloadedTranscriptRef.current = '';
    preloadedSegmentsRef.current = [];
    const controller = new AbortController();
    if (exam.transcriptTextUrl) {
      fetch(exam.transcriptTextUrl, { signal: controller.signal })
        .then((res) => (res.ok ? res.text() : ''))
        .then((txt) => {
          if (txt) preloadedTranscriptRef.current = txt;
        })
        .catch(() => {});
    }
    if (exam.transcriptSegmentsUrl) {
      fetch(exam.transcriptSegmentsUrl, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (Array.isArray(data?.segments)) {
            preloadedSegmentsRef.current = data.segments;
            setTimedSegments(data.segments);
          } else {
            setTimedSegments([]);
          }
        })
        .catch(() => {});
    }
    return () => controller.abort();
  }, [exam.transcriptTextUrl, exam.transcriptSegmentsUrl]);

  const [audioDurationHintSec, setAudioDurationHintSec] = useState<number>(2700);

  // Build per-question audio timestamp map:
  // 1. Prefer exact timed transcript segments (narrowest span so Part Directions never override individual questions)
  // 2. Fallback to ETS standard pacing (scaled to actual audio duration) so ALL Listening exams show per-question speaker buttons!
  const questionAudioMap = useMemo(() => {
    const map: Record<number, { startSec: number; endSec: number; span: number; estimated?: boolean }> = {};
    for (const seg of timedSegments) {
      const qStart = Number(seg.qStart);
      const qEnd = Number(seg.qEnd);
      const startSec = Number(seg.startSec);
      const endSec = Number(seg.endSec);
      if (
        !Number.isFinite(qStart) ||
        !Number.isFinite(qEnd) ||
        !Number.isFinite(startSec) ||
        !Number.isFinite(endSec) ||
        qEnd < qStart
      ) {
        continue;
      }
      const span = qEnd - qStart;
      // Skip broad Part Directions blocks (span >= 5) when mapping individual questions
      if (span >= 5) continue;
      for (let q = qStart; q <= qEnd; q++) {
        if (!map[q] || span < map[q].span) {
          map[q] = { startSec, endSec, span, estimated: false };
        }
      }
    }

    const clean: Record<number, { startSec: number; endSec: number; estimated?: boolean }> = {};
    for (const [k, v] of Object.entries(map)) {
      clean[Number(k)] = { startSec: v.startSec, endSec: v.endSec, estimated: false };
    }

    // Fill fallback estimates for Listening exams without preloaded timed transcript JSON
    const hasAudio = Boolean(exam.audioUrl || (exam.audioTracks && exam.audioTracks.length > 0));
    if (exam.skill === 'listening' && hasAudio && exam.questions.length > 0) {
      const totalDur = Math.max(60, audioDurationHintSec || 2700);
      const scale = totalDur / 2700;
      const isToeic = exam.track === 'toeic_lr';

      for (let idx = 0; idx < exam.questions.length; idx++) {
        const qNum = exam.questions[idx].number;
        if (clean[qNum]) continue;

        if (isToeic && qNum >= 1 && qNum <= 100) {
          let baseStart = 0;
          let baseEnd = 30;
          if (qNum <= 6) {
            // Part 1 (Q1-6): ~35s..245s (~35s/question)
            baseStart = 35 + (qNum - 1) * 35;
            baseEnd = baseStart + 35;
          } else if (qNum <= 31) {
            // Part 2 (Q7-31): ~275s..875s (~24s/question)
            baseStart = 275 + (qNum - 7) * 24;
            baseEnd = baseStart + 24;
          } else if (qNum <= 70) {
            // Part 3 (Q32-70, 13 conversations x 3): ~905s..1945s (~80s/group)
            const grp = Math.floor((qNum - 32) / 3);
            baseStart = 905 + grp * 80;
            baseEnd = baseStart + 80;
          } else {
            // Part 4 (Q71-100, 10 talks x 3): ~1975s..2700s (~72s/group)
            const grp = Math.floor((qNum - 71) / 3);
            baseStart = 1975 + grp * 72;
            baseEnd = Math.min(2700, baseStart + 72);
          }
          clean[qNum] = {
            startSec: Math.round(baseStart * scale),
            endSec: Math.round(baseEnd * scale),
            estimated: true,
          };
        } else {
          // IELTS or general Listening: evenly distribute across audio duration
          const perQ = totalDur / exam.questions.length;
          clean[qNum] = {
            startSec: Math.round(idx * perQ),
            endSec: Math.round((idx + 1) * perQ),
            estimated: true,
          };
        }
      }
    }

    return clean;
  }, [timedSegments, exam, audioDurationHintSec]);

  const handlePlayQuestionAudio = useCallback(
    (questionNumber: number) => {
      const cue = questionAudioMap[questionNumber];
      if (!cue) return;
      const isCurrentlyPlayingThis =
        isAudioPlayingRef.current && playingQuestionNumber === questionNumber;
      seekSeqRef.current += 1;
      if (isCurrentlyPlayingThis) {
        setAudioSeekRequest({
          seq: seekSeqRef.current,
          startSec: cue.startSec,
          questionNumber,
          autoPlay: false,
        });
        setPlayingQuestionNumber(null);
      } else {
        setAudioSeekRequest({
          seq: seekSeqRef.current,
          startSec: cue.startSec,
          questionNumber,
          autoPlay: true,
        });
        setPlayingQuestionNumber(questionNumber);
      }
    },
    [questionAudioMap, playingQuestionNumber]
  );

  const handleAudioPlayStateChange = useCallback((playing: boolean) => {
    isAudioPlayingRef.current = playing;
    if (!playing) {
      setPlayingQuestionNumber(null);
    }
  }, []);

  const [mode, setMode] = useState<ExamMode>(initialMode);

  // Fetch server-gated Tier-1 static explanations ONLY in `tutor` or `review` mode (never during `mock` test or locked exams)
  useEffect(() => {
    if (!examAccess.allowed || mode === 'mock') return;
    let cancelled = false;
    void loadStaticExamExplanations(rawExam.id, { planTier: activePlanTier }).then((loaded) => {
      if (!cancelled && loaded) {
        setStaticExplRevision((v) => v + 1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [rawExam.id, mode, activePlanTier, examAccess.allowed]);
  const [showExamWelcome, setShowExamWelcome] = useState<boolean>(true);
  const [welcomeFading, setWelcomeFading] = useState<boolean>(false);

  // Auto-dismiss the lightweight "Chúc bạn thi tốt" welcome splash smoothly after 2.2s
  useEffect(() => {
    if (!showExamWelcome) return;
    const fadeTimer = window.setTimeout(() => setWelcomeFading(true), 2000);
    const hideTimer = window.setTimeout(() => {
      setShowExamWelcome(false);
      setWelcomeFading(false);
    }, 2320);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [showExamWelcome]);

  const dismissExamWelcome = useCallback(() => {
    setWelcomeFading(true);
    window.setTimeout(() => {
      setShowExamWelcome(false);
      setWelcomeFading(false);
    }, 180);
  }, []);
  const [qIndex, setQIndex] = useState(() => {
    if (!initialQuestionId) return 0;
    const found = exam.questions.findIndex((q) => q.id === initialQuestionId);
    return found >= 0 ? found : 0;
  });
  const [mobilePane, setMobilePane] = useState<'paper' | 'sheet'>('paper');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [userStruckOpts, setUserStruckOpts] = useState<Record<string, boolean>>({});

  // Auto-Draft Save & Resume (Đợt 11)
  const [pendingDraft, setPendingDraft] = useState<ExamDraftRecord | null>(() =>
    loadExamDraft(exam.id)
  );
  const [timerSeedSec, setTimerSeedSec] = useState<number>(exam.durationMin * 60);
  const [timerResetKey, setTimerResetKey] = useState<number>(0);
  const liveRemainingSecRef = useRef<number>(exam.durationMin * 60);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Unlock mobile iOS/Android audio autoplay on first gesture
  useEffect(() => {
    return installMobileAudioUnlock();
  }, []);

  // Auto-save draft on every answer / flag / question change while taking the exam
  useEffect(() => {
    if (mode === 'review' || pendingDraft) return;
    const count = Object.values(answers).filter((v) => String(v || '').trim().length > 0).length;
    if (count === 0) return;
    saveExamDraft({
      examId: exam.id,
      examTitle: exam.title,
      mode: initialMode,
      answers,
      flagged,
      qIndex,
      remainingSec: liveRemainingSecRef.current,
      totalQuestions: exam.questions.length,
    });
  }, [answers, flagged, qIndex, mode, pendingDraft, exam.id, exam.title, exam.questions.length, initialMode]);

  const handleResumeDraft = useCallback(() => {
    if (!pendingDraft) return;
    const restoredQIdx = Math.min(
      Math.max(0, pendingDraft.qIndex),
      Math.max(0, exam.questions.length - 1)
    );
    setAnswers(pendingDraft.answers || {});
    setFlagged(pendingDraft.flagged || {});
    setQIndex(restoredQIdx);
    const nextRem = Math.max(30, pendingDraft.remainingSec || exam.durationMin * 60);
    liveRemainingSecRef.current = nextRem;
    setTimerSeedSec(nextRem);
    setTimerResetKey((k) => k + 1);
    setPendingDraft(null);
    showToast(
      `Đã khôi phục ${pendingDraft.answeredCount}/${exam.questions.length} câu làm dở (Câu ${exam.questions[restoredQIdx]?.number || restoredQIdx + 1}).`,
      'success'
    );
  }, [pendingDraft, exam.questions, exam.durationMin, showToast]);

  const handleDiscardDraft = useCallback(() => {
    clearExamDraft(exam.id);
    setPendingDraft(null);
    setAnswers({});
    setFlagged({});
    setQIndex(0);
    liveRemainingSecRef.current = exam.durationMin * 60;
    setTimerSeedSec(exam.durationMin * 60);
    setTimerResetKey((k) => k + 1);
    showToast('Đã xóa nháp cũ — bắt đầu làm lại từ đầu!', 'default');
  }, [exam.id, exam.durationMin, showToast]);

  // Word & PDF annotations (both fed live into Cô My's desk awareness!)
  const pdfViewerRef = useRef<PdfExamViewerHandle | null>(null);
  const [pdfInfo, setPdfInfo] = useState<PdfExtractedInfo | null>(null);
  const [ocrPagesText] = useState<Record<number, string>>(
    () => exam.ocrPagesText || {}
  );
  const [scanningPage, setScanningPage] = useState<number | null>(null);
  const [activePdfPage, setActivePdfPage] = useState<number>(1);
  const [pdfTeacherMarks, setPdfTeacherMarks] = useState<PdfTeacherFocus[]>([]);
  const [studentHighlights, setStudentHighlights] = useState<StudentPdfHighlight[]>([]);
  const [wordAnnotations, setWordAnnotations] = useState<WordPaperAnnotation[]>([]);
  const [lookupCtx, setLookupCtx] = useState<{ word: string; sentence: string } | null>(null);
  const recentActionsRef = useRef<string[]>([]);
  const listeningStateRef = useRef<{
    trackTitle: string;
    currentSec: number;
    durationSec: number;
    segmentUrl?: string;
    testIndex?: number;
  } | null>(null);

  const pushStudentAction = useCallback((desc: string) => {
    const clean = desc.trim();
    if (!clean) return;
    recentActionsRef.current = [...recentActionsRef.current.slice(-7), clean];
  }, []);

  // Timer
  const startedAtRef = useRef<number>(0);
  const submittedRef = useRef(false);

  // Grading / Review state
  const [attemptResult, setAttemptResult] = useState<{
    summary: ExamAttemptSummary;
    perQuestionCorrect: Record<string, boolean>;
  } | null>(null);
  const [vocabImported, setVocabImported] = useState(false);
  const [showShareResultModal, setShowShareResultModal] = useState(false);

  // Live AI Teacher state (Cô My 1-1 — Text Chat + Direct On-Paper Marks, zero distracting TTS)
  const persona = TEACHER_PERSONAS.minh;
  const [annotations, setAnnotations] = useState<PaperAnnotation[]>([]);
  const [theoryCard, setTheoryCard] = useState<ActiveTheoryCard | null>(null);
  const [avatarEmotion, setAvatarEmotion] = useState<AvatarEmotion>('encouraging');
  const [thinking, setThinking] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<TutorChatMessage[]>(() =>
    initialMode === 'tutor'
      ? [
          {
            id: 'greet',
            role: 'teacher',
            text: 'Chọn câu cần hỏi hoặc bôi đen đoạn trên đề, cô My giải thích ngay tại đây.',
            replyChips: DEFAULT_STARTER_CHIPS,
            proactive: true,
            createdAt: new Date().toISOString(),
          },
        ]
      : []
  );

  // Modals & Connection & Mic
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showWarmupModal, setShowWarmupModal] = useState(false);
  const [voicePlayingMsgId, setVoicePlayingMsgId] = useState<string | null>(null);
  const [voiceLoadingMsgId, setVoiceLoadingMsgId] = useState<string | null>(null);
  const voicePlayingMsgIdRef = useRef<string | null>(null);
  const tutorAudioRef = useRef<HTMLAudioElement | null>(null);
  const tutorAudioUrlRef = useRef<string | null>(null);
  const tutorVoiceAbortRef = useRef<AbortController | null>(null);
  const voiceQueueRef = useRef<{
    sessionId: number;
    msgId: string | null;
    items: Array<{ text: string; promise?: Promise<string | null> }>;
    draining: boolean;
  }>({ sessionId: 0, msgId: null, items: [], draining: false });
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connStatus, setConnStatus] = useState<TutorConnectionStatus | null>(null);
  const [listeningMic, setListeningMic] = useState(false);

  const tutorAbortRef = useRef<AbortController | null>(null);
  const typesetAbortRef = useRef<AbortController | null>(null);
  const sttAbortRef = useRef<AbortController | null>(null);
  const speechRecRef = useRef<{ stop: () => void; abort?: () => void } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chatMessagesRef = useRef<TutorChatMessage[]>(chatMessages);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const seenPartsRef = useRef<Set<string>>(new Set());
  const answerChangeCountRef = useRef<Record<string, number>>({});
  const mountedRef = useRef(true);

  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);

  const currentQuestion: ExamQuestion = exam.questions[qIndex] || exam.questions[0];
  const hasPdfSource = Boolean(exam.pdfUrl || exam.pdfStorageId);

  // Sync browser/OS Fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (fs) setExpandedWorkspace(true);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        setExpandedWorkspace(true);
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setExpandedWorkspace((v) => !v);
    }
  };

  // Cleanup STT/MediaRecorder, fetches, and fullscreen on unmount
  useEffect(() => {
    mountedRef.current = true;
    startedAtRef.current = Date.now();
    return () => {
      mountedRef.current = false;
      tutorAbortRef.current?.abort();
      tutorVoiceAbortRef.current?.abort();
      try {
        tutorAudioRef.current?.pause();
      } catch {
        // Ignore
      }
      if (tutorAudioUrlRef.current) {
        URL.revokeObjectURL(tutorAudioUrlRef.current);
        tutorAudioUrlRef.current = null;
      }
      typesetAbortRef.current?.abort();
      sttAbortRef.current?.abort();
      try {
        speechRecRef.current?.abort?.();
        speechRecRef.current?.stop();
      } catch {
        // Ignore
      }
      speechRecRef.current = null;
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore
      }
      mediaRecorderRef.current = null;
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const stopTutorVoice = useCallback(() => {
    voiceQueueRef.current.sessionId += 1;
    voiceQueueRef.current.items = [];
    voiceQueueRef.current.draining = false;
    voiceQueueRef.current.msgId = null;
    tutorVoiceAbortRef.current?.abort();
    tutorVoiceAbortRef.current = null;
    try {
      tutorAudioRef.current?.pause();
    } catch {
      // ignore
    }
    tutorAudioRef.current = null;
    if (tutorAudioUrlRef.current) {
      URL.revokeObjectURL(tutorAudioUrlRef.current);
      tutorAudioUrlRef.current = null;
    }
    voicePlayingMsgIdRef.current = null;
    setVoiceLoadingMsgId(null);
    setVoicePlayingMsgId(null);
    releaseAudioChannel('tutor_voice');
  }, []);

  const fetchVoiceClauseBlobUrl = useCallback(
    async (text: string, signal: AbortSignal, turnId?: string): Promise<string | null> => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '').trim();
        if (cleanKey) headers['x-gemini-key'] = cleanKey;
        const res = await fetch('/api/tutor-tts', {
          method: 'POST',
          headers,
          signal,
          body: JSON.stringify({
            text,
            voiceId: teacherSettings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID,
            rate: teacherSettings.voiceRate || 1.0,
            ...(turnId ? { turnId } : {}),
          }),
        });
        if (!res.ok || signal.aborted) return null;
        const blob = await res.blob();
        if (signal.aborted) return null;
        return URL.createObjectURL(blob);
      } catch {
        return null;
      }
    },
    [geminiApiKey, teacherSettings.tutorVoiceId, teacherSettings.voiceRate]
  );

  const drainTutorVoiceQueue = useCallback(
    async (sessionId: number, msgId: string) => {
      const q = voiceQueueRef.current;
      if (q.draining) return;
      q.draining = true;
      try {
        while (mountedRef.current && q.sessionId === sessionId && q.items.length > 0) {
          const item = q.items.shift()!;
          const ctrl = tutorVoiceAbortRef.current || new AbortController();
          tutorVoiceAbortRef.current = ctrl;
          // Start current item if not yet prefetched, and prefetch at most 1 lookahead clause
          const currentPromise = item.promise || fetchVoiceClauseBlobUrl(item.text, ctrl.signal, msgId);
          if (q.items[0] && !q.items[0].promise) {
            q.items[0].promise = fetchVoiceClauseBlobUrl(q.items[0].text, ctrl.signal, msgId);
          }

          if (voicePlayingMsgIdRef.current !== msgId) {
            setVoiceLoadingMsgId(msgId);
          }
          const url = await currentPromise;
          if (!mountedRef.current || q.sessionId !== sessionId) {
            if (url) URL.revokeObjectURL(url);
            return;
          }
          if (!url) continue;

          // Ensure lookahead starts while current clause is actively playing
          if (q.items[0] && !q.items[0].promise) {
            q.items[0].promise = fetchVoiceClauseBlobUrl(q.items[0].text, ctrl.signal, msgId);
          }

          tutorAudioUrlRef.current = url;
          const audio = new Audio(url);
          audio.setAttribute('playsinline', 'true');
          tutorAudioRef.current = audio;
          claimAudioChannel('tutor_voice', () => {
            try {
              audio.pause();
            } catch {
              // ignore
            }
          });
          setVoiceLoadingMsgId(null);
          voicePlayingMsgIdRef.current = msgId;
          setVoicePlayingMsgId(msgId);

          await new Promise<void>((resolve) => {
            audio.onended = () => resolve();
            audio.onerror = () => resolve();
            audio.play().catch(() => resolve());
          });

          if (tutorAudioUrlRef.current === url) {
            URL.revokeObjectURL(url);
            tutorAudioUrlRef.current = null;
          } else {
            URL.revokeObjectURL(url);
          }
          if (tutorAudioRef.current === audio) {
            tutorAudioRef.current = null;
          }
        }
      } finally {
        if (q.sessionId === sessionId) {
          q.draining = false;
          if (q.items.length === 0 && mountedRef.current) {
            voicePlayingMsgIdRef.current = null;
            setVoiceLoadingMsgId(null);
            setVoicePlayingMsgId(null);
          }
        }
      }
    },
    [fetchVoiceClauseBlobUrl]
  );

  const enqueueTutorVoiceClause = useCallback(
    (msgId: string, clauseText: string) => {
      const clean = String(clauseText || '').trim();
      if (!clean) return;
      const q = voiceQueueRef.current;
      if (q.msgId !== msgId) {
        stopTutorVoice();
        const ctrl = new AbortController();
        tutorVoiceAbortRef.current = ctrl;
        q.msgId = msgId;
      }
      const ctrl = tutorVoiceAbortRef.current || new AbortController();
      tutorVoiceAbortRef.current = ctrl;
      const sessionId = q.sessionId;
      // Only immediately start fetching if queue is empty or 1 lookahead slot is free (prevents Edge TTS burst 429!)
      const shouldStartNow = !q.draining || q.items.length === 0;
      q.items.push({
        text: clean,
        promise: shouldStartNow ? fetchVoiceClauseBlobUrl(clean, ctrl.signal, msgId) : undefined,
      });
      void drainTutorVoiceQueue(sessionId, msgId);
    },
    [stopTutorVoice, fetchVoiceClauseBlobUrl, drainTutorVoiceQueue]
  );

  const playTutorVoice = useCallback(
    async (msgId: string, script: string) => {
      const clean = String(script || '').trim();
      if (!clean) return;
      if (voicePlayingMsgId === msgId || voiceLoadingMsgId === msgId) {
        stopTutorVoice();
        return;
      }
      const activePreset = findTutorVoicePreset(teacherSettings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID);
      const clauses = splitSpokenScriptIntoClauses(clean);
      if (activePreset.provider === 'gemini') {
        if (clauses.length <= 1) {
          enqueueTutorVoiceClause(msgId, clean);
        } else {
          // 2-chunk pipeline matches streaming order (Sentence 1 fast + rest merged) -> instant cache HIT!
          enqueueTutorVoiceClause(msgId, clauses[0]);
          const rest = clauses.slice(1).join(' ').replace(/\s+/g, ' ').trim();
          if (rest) enqueueTutorVoiceClause(msgId, rest);
        }
        return;
      }
      for (const clause of clauses) {
        enqueueTutorVoiceClause(msgId, clause);
      }
    },
    [
      voicePlayingMsgId,
      voiceLoadingMsgId,
      stopTutorVoice,
      enqueueTutorVoiceClause,
      teacherSettings.tutorVoiceId,
    ]
  );

  // Natural blinking
  useEffect(() => {
    let t1: ReturnType<typeof setTimeout>;
    let t2: ReturnType<typeof setTimeout>;
    const loop = () => {
      t1 = setTimeout(() => {
        setBlinking(true);
        t2 = setTimeout(() => {
          setBlinking(false);
          loop();
        }, 130);
      }, 3000 + Math.random() * 2800);
    };
    loop();
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Silent initial connection check (no TTS warmup needed)
  useEffect(() => {
    const controller = new AbortController();
    const headers: Record<string, string> = {};
    const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
    if (cleanKey) headers['x-gemini-key'] = cleanKey;

    fetch(
      `/api/exam-tutor?action=status&localEndpoint=${encodeURIComponent(teacherSettings.localEndpoint || '')}`,
      { headers, signal: controller.signal }
    )
      .then((r) => (r.ok ? (r.json() as Promise<TutorConnectionStatus>) : null))
      .then((data) => {
        if (data && mountedRef.current) setConnStatus(data);
      })
      .catch(() => {});

    return () => controller.abort();
  }, [geminiApiKey, teacherSettings.localEndpoint]);

  const appendTeacherMessage = useCallback((msg: TutorChatMessage) => {
    setChatMessages((prev) => [...prev.slice(-59), msg]);
  }, []);

  // Build live desk snapshot combining Word marks, PDF highlights, eliminations & flags
  const buildStudentWorkspaceSnapshot = useCallback(
    (question: ExamQuestion, pageNum: number): StudentActivitySnapshot => {
      const eliminatedOptions = (question.options || [])
        .filter((o) => Boolean(userStruckOpts[`${question.id}_${o.id}`]))
        .map((o) => o.label);
      const flaggedNumbers = exam.questions
        .filter((q) => Boolean(flagged[q.id]))
        .map((q) => q.number);

      const mergedHighlights: StudentActivitySnapshot['highlights'] = [
        ...wordAnnotations.slice(-8).map((a) => ({
          page: pageNum,
          color: (a.color === 'green' || a.color === 'red' ? a.color : 'gold') as
            | 'gold'
            | 'green'
            | 'red',
          text: `[${a.kind}] ${a.text}`,
          note: a.note,
        })),
        ...studentHighlights.slice(-6).map((h) => ({
          page: h.page,
          color: h.color,
          text: h.text,
          note: h.note,
        })),
      ].slice(-12);

      return {
        activePage: pageNum,
        highlights: mergedHighlights,
        eliminatedOptions,
        flaggedNumbers,
        recentActions: recentActionsRef.current.slice(-8),
      };
    },
    [userStruckOpts, flagged, exam.questions, wordAnnotations, studentHighlights]
  );

  // Execute TeachingActions onto Paper (Word/PDF) + Answer Sheet (instant, zero TTS overhead!)
  const autoAnnotate = teacherSettings.autoAnnotate;
  const applyTeachingActions = useCallback(
    (
      actions: TeachingAction[],
      opts: { replaceAnnotations?: boolean; question?: ExamQuestion }
    ) => {
      if (!actions.length) return;
      const parsed = extractTeachingStateUpdate(actions, autoAnnotate, opts.question);

      if (parsed.nextAnns.length > 0) {
        setAnnotations((prev) =>
          opts.replaceAnnotations ? parsed.nextAnns : [...prev, ...parsed.nextAnns]
        );
      }
      if (parsed.focusMarks.length > 0) {
        setPdfTeacherMarks(parsed.focusMarks);
      }
      if (parsed.nextTheory) setTheoryCard(parsed.nextTheory);
      if (parsed.nextEmotion) setAvatarEmotion(parsed.nextEmotion);
    },
    [autoAnnotate, setTheoryCard]
  );

  // Genuine 1-on-1 AI Teacher conversation (text-first streaming + direct on-paper marks, zero TTS overhead!)
  const requestTeacherTurn = useCallback(
    async (params: {
      trigger: 'proactive_enter' | 'proactive_stuck' | 'after_answer' | 'student_ask' | 'review';
      question: ExamQuestion;
      userAnswer?: string;
      studentMessage?: string;
      replaceAnnotations?: boolean;
      recordInChat?: boolean;
    }) => {
      // Only use instant offline coach for explicit offline mode OR silent proactive nudges
      const useInstant =
        teacherSettings.backendMode === 'offline' ||
        (!exam.isCustomPdf &&
          teacherSettings.speedProfile === 'fast' &&
          (params.trigger === 'proactive_enter' || params.trigger === 'proactive_stuck'));

      if (useInstant) {
        const instant = buildOfflineTeachingActions({
          question: params.question,
          pedagogy: teacherSettings.pedagogy,
          trigger: params.trigger,
          userAnswer: params.userAnswer,
          studentMessage: params.studentMessage,
          personaId: 'minh',
          examMeta: {
            title: exam.title,
            track: exam.track,
            skill: exam.skill,
            durationMin: exam.durationMin,
            totalQuestions: exam.questions.length,
          },
        });
        if (instant.actions.length === 0) return;

        applyTeachingActions(instant.actions, {
          replaceAnnotations: params.replaceAnnotations,
          question: params.question,
        });
        const display = stripSpeechMarkup(instant.summaryText);
        if (params.recordInChat && display) {
          appendTeacherMessage({
            id: `t_${Date.now()}`,
            role: 'teacher',
            text: display,
            replyChips: instant.replyChips,
            provider: 'instant-coach',
            latencyMs: 1,
            proactive: params.trigger.startsWith('proactive'),
            createdAt: new Date().toISOString(),
          });
        }
        return;
      }

      tutorAbortRef.current?.abort();
      const controller = new AbortController();
      tutorAbortRef.current = controller;

      setThinking(true);
      setAvatarEmotion('thinking');

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
        if (cleanKey) headers['x-gemini-key'] = cleanKey;

        const currentPageNum = pdfViewerRef.current?.getCurrentPage() || activePdfPage || 1;
        const latexPlainText = latexSource
          ? extractQuestionWindowFromLatex(latexSource, params.question.number, 6500)
          : '';
        // Preloaded Listening transcript: prioritize exact timestamp segment + active question segment!
        let transcriptExcerpt = '';
        const segs = preloadedSegmentsRef.current;
        if (segs.length > 0) {
          const blocks: string[] = [];
          const lState = listeningStateRef.current;
          if (lState && lState.currentSec > 0) {
            const maxSegEnd = segs[segs.length - 1]?.endSec || 2700;
            const totalDur = lState.durationSec > 10 ? lState.durationSec : maxSegEnd;
            const scaledSec =
              totalDur > 0 && Math.abs(totalDur - maxSegEnd) > 30
                ? Math.round((lState.currentSec / totalDur) * maxSegEnd)
                : Math.round(lState.currentSec);
            const timeSeg =
              segs.find((s) => scaledSec >= s.startSec && scaledSec <= s.endSec) ||
              segs.reduce((best, s) =>
                Math.abs((s.startSec + s.endSec) / 2 - scaledSec) <
                Math.abs((best.startSec + best.endSec) / 2 - scaledSec)
                  ? s
                  : best
              );
            if (timeSeg) {
              const qLabel =
                timeSeg.qStart === timeSeg.qEnd
                  ? `Câu ${timeSeg.qStart}`
                  : `Câu ${timeSeg.qStart}–${timeSeg.qEnd}`;
              blocks.push(
                `[AUDIO ĐANG PHÁT TẠI ${formatClock(lState.currentSec)} · Part ${timeSeg.part} · ${qLabel}]:\n${timeSeg.text}`
              );
            }
          }
          const qSeg = segs.find(
            (s) => params.question.number >= s.qStart && params.question.number <= s.qEnd
          );
          if (qSeg && !blocks.some((b) => b.includes(qSeg.text.slice(0, 40)))) {
            const qLabel =
              qSeg.qStart === qSeg.qEnd ? `Câu ${qSeg.qStart}` : `Câu ${qSeg.qStart}–${qSeg.qEnd}`;
            blocks.push(
              `[TRANSCRIPT NẠP SẴN · Part ${qSeg.part} · ${qLabel}]:\n${qSeg.text}`
            );
          }
          transcriptExcerpt = blocks.join('\n\n');
        } else if (preloadedTranscriptRef.current) {
          const fullTr = preloadedTranscriptRef.current;
          const qRe = new RegExp(`(?:^|\\s)(?:Question\\s*)?${params.question.number}[.)\\s]`, 'i');
          const hitIdx = fullTr.search(qRe);
          transcriptExcerpt =
            hitIdx >= 0
              ? `[TRÍCH ĐOẠN TRANSCRIPT CÂU ${params.question.number}]:\n${fullTr.slice(
                  Math.max(0, hitIdx - 120),
                  hitIdx + 1600
                )}`
              : `[TRÍCH ĐOẠN TRANSCRIPT]:\n${fullTr.slice(0, 1800)}`;
        }
        // Always include printed question stem/options alongside Listening transcript so Cô My sees both!
        const paperContext =
          ocrPagesText[currentPageNum] || pdfInfo?.pagesText?.[currentPageNum] || latexPlainText || '';
        const pageText = [transcriptExcerpt, paperContext].filter(Boolean).join('\n\n').slice(0, 7800);
        const shouldCaptureScan = Boolean(
          paperMode === 'pdf' && (exam.isCustomPdf || pdfInfo?.isScanned) && pageText.length < 45
        );
        const pageImageBase64 = shouldCaptureScan
          ? pdfViewerRef.current?.capturePageImage(currentPageNum) || undefined
          : undefined;
        const studentWorkspace = buildStudentWorkspaceSnapshot(params.question, currentPageNum);

        const storeSnap = useWordNestStore.getState();
        const learnerDbSnapshot = {
          words: storeSnap.words.slice(0, 400).map((w) => ({
            word: w.word,
            meaning: w.meaning,
            type: w.type,
            mastery: w.mastery,
            category: w.category,
            folderIds: w.folderIds,
          })),
          folders: storeSnap.folders.slice(0, 40).map((f) => ({ id: f.id, name: f.name })),
          savedExamIds: storeSnap.savedExamIds.slice(0, 60),
          examHistory: storeSnap.examHistory.slice(0, 15).map((h) => ({
            examTitle: h.examTitle,
            scoreLabel: h.scoreLabel,
            completedAt: h.completedAt,
          })),
          examMistakes: storeSnap.examMistakes.slice(0, 15).map((m) => ({
            examTitle: m.examTitle,
            questionNumber: m.questionNumber,
            explanationVi: m.explanationVi,
            skillTags: m.skillTags,
          })),
          streakCount: storeSnap.streak.count,
          dailyGoal: storeSnap.dailyGoal,
        };

        const res = await fetch('/api/exam-tutor', {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            stream: true,
            examId: exam.id,
            questionId: params.question.id,
            persona: 'minh',
            pedagogy: teacherSettings.pedagogy,
            backendMode: teacherSettings.backendMode,
            speedProfile: teacherSettings.speedProfile,
            localEndpoint: teacherSettings.localEndpoint,
            localModel: teacherSettings.localModel,
            trigger: params.trigger,
            userAnswer: params.userAnswer,
            studentMessage: params.studentMessage,
            chatHistory: chatMessagesRef.current
              .filter(
                (m) =>
                  !/^Chọn câu cần hỏi hoặc bôi đen đoạn trên đề/i.test((m.text || '').trim())
              )
              .slice(-8)
              .map((m) => ({
                role: m.role,
                text: m.text,
                ...(m.questionId ? { questionId: m.questionId } : {}),
              })),
            pdfPageNumber: currentPageNum,
            pdfPageText: pageText || undefined,
            pdfPageImageBase64: pageImageBase64,
            activeAudioContext: listeningStateRef.current || undefined,
            learnerDbSnapshot,
            studentWorkspace,
            learnerProfile,
            customExamContext:
              exam.isCustomPdf || !exam.isLibraryDriveExam
                ? {
                    title: exam.title,
                    badge: exam.badge,
                    track: exam.track,
                    isCustomPdf: Boolean(exam.isCustomPdf),
                    questionNumber: params.question.number,
                    questionType: params.question.type,
                    partLabel: params.question.partLabel,
                    prompt: params.question.prompt,
                    options: params.question.options,
                    correctAnswer: params.question.correctAnswer,
                    explanationVi: params.question.explanationVi,
                    trapNoteVi: params.question.trapNoteVi,
                    theoryFormula: params.question.theoryFormula,
                    isScanned: Boolean(pdfInfo?.isScanned || exam.pdfIsScanned),
                  }
                : undefined,
          }),
        });

        if (!mountedRef.current || controller.signal.aborted) return;

        const contentType = (res.headers.get('content-type') || '').toLowerCase();

        // Real-time NDJSON text streaming path (pure fast text + direct on-paper marks, zero TTS latency!)
        if (res.ok && contentType.includes('application/x-ndjson') && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let ndBuf = '';
          let streamMsgId: string | null = null;
          let streamedText = '';
          let streamedVoiceClauses = 0;
          let finalData: {
            actions?: TeachingAction[];
            summaryText?: string;
            voiceScript?: string;
            replyChips?: string[];
            provider?: string;
            latencyMs?: number;
          } | null = null;

          const ensureStreamMsgId = () => {
            if (!streamMsgId) {
              streamMsgId = `t_${Date.now()}`;
              const createdId = streamMsgId;
              appendTeacherMessage({
                id: createdId,
                role: 'teacher',
                text: streamedText || 'Đang giảng & ghi bảng trọng tâm...',
                questionId: params.question.id,
                replyChips: DEFAULT_STARTER_CHIPS,
                proactive: params.trigger.startsWith('proactive'),
                createdAt: new Date().toISOString(),
              });
            }
            return streamMsgId;
          };

          const activeVoicePreset = findTutorVoicePreset(
            teacherSettings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID
          );
          const isTwoChunkGeminiVoice = activeVoicePreset.provider === 'gemini';
          let sentFirstGeminiClause = false;
          const restGeminiClauses: string[] = [];
          let flushedRestGeminiVoice = false;

          const flushRestGeminiVoiceIfReady = () => {
            if (flushedRestGeminiVoice || restGeminiClauses.length === 0) return;
            flushedRestGeminiVoice = true;
            const targetId = ensureStreamMsgId();
            const merged = restGeminiClauses.join(' ').replace(/\s+/g, ' ').trim();
            if (merged) {
              streamedVoiceClauses += 1;
              enqueueTutorVoiceClause(targetId, merged);
            }
          };

          const processNdLine = (line: string) => {
            const trimmed = line.trim();
            if (!trimmed) return;
            let ev: Record<string, unknown>;
            try {
              ev = JSON.parse(trimmed) as Record<string, unknown>;
            } catch {
              return;
            }
            if (!mountedRef.current || controller.signal.aborted) return;

            if (ev.type === 'clause' && typeof ev.text === 'string' && ev.text.trim()) {
              if (
                params.recordInChat &&
                teacherSettings.voiceEnabled &&
                !params.trigger.startsWith('proactive')
              ) {
                setThinking(false);
                setAvatarEmotion('explaining');
                if (isTwoChunkGeminiVoice) {
                  if (!sentFirstGeminiClause) {
                    // Fire Sentence 1 IMMEDIATELY so Aoede starts speaking ~3s sooner while rest prefetches!
                    sentFirstGeminiClause = true;
                    const targetId = ensureStreamMsgId();
                    streamedVoiceClauses += 1;
                    enqueueTutorVoiceClause(targetId, ev.text.trim());
                  } else {
                    restGeminiClauses.push(ev.text.trim());
                  }
                } else {
                  const targetId = ensureStreamMsgId();
                  streamedVoiceClauses += 1;
                  enqueueTutorVoiceClause(targetId, ev.text);
                }
              }
            } else if (ev.type === 'delta' && typeof ev.text === 'string' && ev.text) {
              if (isTwoChunkGeminiVoice) {
                flushRestGeminiVoiceIfReady();
              }
              streamedText += ev.text;
              setThinking(false);
              setAvatarEmotion('explaining');
              if (params.recordInChat) {
                const targetId = ensureStreamMsgId();
                const snapshot = streamedText;
                setChatMessages((prev) =>
                  prev.map((m) => (m.id === targetId ? { ...m, text: snapshot } : m))
                );
              }
            } else if (ev.type === 'done') {
              if (isTwoChunkGeminiVoice) {
                flushRestGeminiVoiceIfReady();
              }
              finalData = {
                actions: Array.isArray(ev.actions) ? (ev.actions as TeachingAction[]) : [],
                summaryText: typeof ev.summaryText === 'string' ? ev.summaryText : '',
                voiceScript: typeof ev.voiceScript === 'string' ? ev.voiceScript : '',
                replyChips: Array.isArray(ev.replyChips) ? (ev.replyChips as string[]) : [],
                provider: typeof ev.provider === 'string' ? ev.provider : undefined,
                latencyMs: typeof ev.latencyMs === 'number' ? ev.latencyMs : undefined,
              };
            }
          };

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            ndBuf += decoder.decode(value, { stream: true });
            const lines = ndBuf.split(/\r?\n/);
            ndBuf = lines.pop() || '';
            for (const line of lines) processNdLine(line);
          }
          if (ndBuf.trim()) processNdLine(ndBuf);

          if (!mountedRef.current || controller.signal.aborted) return;

          const donePayload = finalData as {
            actions?: TeachingAction[];
            summaryText?: string;
            voiceScript?: string;
            replyChips?: string[];
            provider?: string;
            latencyMs?: number;
          } | null;
          const finalActions = donePayload?.actions || [];
          if (finalActions.length > 0) {
            applyTeachingActions(finalActions, {
              replaceAnnotations: params.replaceAnnotations,
              question: params.question,
            });
          } else if (!streamedText) {
            setAvatarEmotion('idle');
            return;
          }

          const spokenJoin = finalActions
            .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
            .map((a) => a.text)
            .join('\n\n');
          const bestText =
            (donePayload?.summaryText && donePayload.summaryText.length >= spokenJoin.length
              ? donePayload.summaryText
              : '') ||
            (streamedText && streamedText.length >= spokenJoin.length ? streamedText : '') ||
            spokenJoin ||
            donePayload?.summaryText ||
            streamedText;
          const display = stripSpeechMarkup(bestText);
          const voiceScript = (donePayload?.voiceScript || '').trim();
          const finalChips =
            Array.isArray(donePayload?.replyChips) && donePayload.replyChips.length > 0
              ? donePayload.replyChips
              : DEFAULT_STARTER_CHIPS;

          if (params.recordInChat && display) {
            const finalMsgId = streamMsgId || `t_${Date.now()}`;
            if (streamMsgId) {
              const targetId = streamMsgId;
              setChatMessages((prev) =>
                prev.map((m) =>
                  m.id === targetId
                    ? {
                        ...m,
                        text: display,
                        spokenText: voiceScript || undefined,
                        replyChips: finalChips,
                        provider: donePayload?.provider,
                        latencyMs: donePayload?.latencyMs,
                      }
                    : m
                )
              );
            } else {
              appendTeacherMessage({
                id: finalMsgId,
                role: 'teacher',
                text: display,
                spokenText: voiceScript || undefined,
                replyChips: finalChips,
                provider: donePayload?.provider,
                latencyMs: donePayload?.latencyMs,
                proactive: params.trigger.startsWith('proactive'),
                createdAt: new Date().toISOString(),
              });
            }
            if (
              teacherSettings.voiceEnabled &&
              voiceScript &&
              streamedVoiceClauses === 0 &&
              !params.trigger.startsWith('proactive')
            ) {
              void playTutorVoice(finalMsgId, voiceScript);
            }
          }
          return;
        }

        const data = (await res.json().catch(() => null)) as {
          actions?: TeachingAction[];
          summaryText?: string;
          replyChips?: string[];
          provider?: string;
          latencyMs?: number;
          error?: string;
        } | null;

        if (!mountedRef.current || controller.signal.aborted) return;
        if (!res.ok || !data || !Array.isArray(data.actions)) {
          showToast(data?.error || 'Cô My tạm thời bận, bạn thử lại nhé.', 'error');
          setAvatarEmotion('idle');
          return;
        }

        if (data.actions.length === 0) {
          setAvatarEmotion('idle');
          return;
        }

        applyTeachingActions(data.actions, {
          replaceAnnotations: params.replaceAnnotations,
          question: params.question,
        });

        const spokenJoin = data.actions
          .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
          .map((a) => a.text)
          .join('\n\n');
        const display = stripSpeechMarkup(spokenJoin || data.summaryText || '');

        if (params.recordInChat && display) {
          appendTeacherMessage({
            id: `t_${Date.now()}`,
            role: 'teacher',
            text: display,
            replyChips:
              Array.isArray(data.replyChips) && data.replyChips.length > 0
                ? data.replyChips
                : DEFAULT_STARTER_CHIPS,
            provider: data.provider,
            latencyMs: data.latencyMs,
            proactive: params.trigger.startsWith('proactive'),
            createdAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setAvatarEmotion('idle');
      } finally {
        if (mountedRef.current && tutorAbortRef.current === controller) {
          tutorAbortRef.current = null;
          setThinking(false);
        }
      }
    },
    [
      exam.id,
      exam.badge,
      exam.durationMin,
      exam.isCustomPdf,
      exam.isLibraryDriveExam,
      exam.questions.length,
      exam.skill,
      exam.title,
      exam.track,
      exam.pdfIsScanned,
      geminiApiKey,
      teacherSettings.pedagogy,
      teacherSettings.backendMode,
      teacherSettings.speedProfile,
      teacherSettings.localEndpoint,
      teacherSettings.localModel,
      teacherSettings.voiceEnabled,
      teacherSettings.tutorVoiceId,
      learnerProfile,
      activePdfPage,
      ocrPagesText,
      pdfInfo,
      latexSource,
      paperMode,
      buildStudentWorkspaceSnapshot,
      applyTeachingActions,
      appendTeacherMessage,
      enqueueTutorVoiceClause,
      playTutorVoice,
      showToast,
    ]
  );

  // Live Teacher reaction when user formats/highlights/notes on Word LaTeX paper
  const handleWordAnnotationCreated = useCallback(
    (ann: WordPaperAnnotation) => {
      const verb =
        ann.kind === 'bold'
          ? 'In đậm'
          : ann.kind === 'underline'
            ? 'Gạch chân'
            : ann.kind === 'strike'
              ? 'Gạch bỏ'
              : ann.kind === 'note'
                ? 'Ghi chú'
                : 'Tô sáng';
      pushStudentAction(
        `${verb} "${ann.text.slice(0, 60)}"${ann.note ? ` (Note: "${ann.note.slice(0, 50)}")` : ''}`
      );

      if (mode === 'mock' || teacherSettings.companionLevel === 'silent') return;

      if (currentQuestion && phrasesOverlap(ann.text, currentQuestion.evidenceQuote)) {
        const msg = `🎯 Chuẩn bài luôn! Đoạn **"${ann.text.slice(0, 65)}"** bạn vừa đánh dấu chính là chìa khóa chốt **Câu ${currentQuestion.number}** đó — bạn đối chiếu lại là chọn được ngay!`;
        setAvatarEmotion('celebrating');
        appendTeacherMessage({
          id: `t_ann_${Date.now()}`,
          role: 'teacher',
          text: msg,
          proactive: true,
          createdAt: new Date().toISOString(),
        });
        return;
      }
      if (currentQuestion && phrasesOverlap(ann.text, currentQuestion.trapQuote)) {
        const msg = `⚠️ Khoan đã nha! Cụm **"${ann.text.slice(0, 65)}"** bạn vừa đánh dấu là chỗ đề hay gài bẫy ở **Câu ${currentQuestion.number}** — đọc kỹ vế đối chiếu trong bài trước khi chốt nhé!`;
        setAvatarEmotion('thinking');
        appendTeacherMessage({
          id: `t_trap_${Date.now()}`,
          role: 'teacher',
          text: msg,
          proactive: true,
          createdAt: new Date().toISOString(),
        });
        return;
      }

      if (ann.note) {
        setAvatarEmotion('encouraging');
      } else if (teacherSettings.companionLevel === 'active') {
        setAvatarEmotion('listening');
      }
    },
    [mode, teacherSettings.companionLevel, currentQuestion, pushStudentAction, appendTeacherMessage]
  );

  // Live Teacher reaction when user highlights on PDF original view
  const handlePdfHighlightCreated = useCallback(
    (hl: StudentPdfHighlight) => {
      const snippet = hl.text ? `"${hl.text.slice(0, 60)}"` : 'vùng trên bản scan';
      pushStudentAction(`Tô sáng ${snippet} ở Tr.${hl.page}`);
      if (mode === 'mock' || teacherSettings.companionLevel === 'silent') return;
      if (hl.text && currentQuestion && phrasesOverlap(hl.text, currentQuestion.evidenceQuote)) {
        const msg = `🎯 Chuẩn bài luôn! Cụm **"${hl.text.slice(0, 65)}"** bạn vừa tô trên PDF đúng là dẫn chứng chốt **Câu ${currentQuestion.number}** rồi!`;
        setAvatarEmotion('celebrating');
        appendTeacherMessage({
          id: `t_pdfhl_${Date.now()}`,
          role: 'teacher',
          text: msg,
          proactive: true,
          createdAt: new Date().toISOString(),
        });
      }
    },
    [mode, teacherSettings.companionLevel, currentQuestion, pushStudentAction, appendTeacherMessage]
  );

  const handleAskTeacherSelection = useCallback(
    (payload: { page?: number; quote: string; note?: string }) => {
      if (mode === 'mock') {
        showToast('Đang ở chế độ Thi Thử chuẩn — nộp bài để trò chuyện cùng Cô My nhé!', 'default');
        return;
      }
      const userPrompt = payload.note
        ? `Cô ơi mình vừa đánh dấu đoạn "${payload.quote}" và ghi chú "${payload.note}". Theo cô suy luận này ổn cho câu ${currentQuestion.number} không?`
        : `Cô ơi mình vừa bôi đen đoạn "${payload.quote}" trên đề. Chỗ này liên quan sao tới câu ${currentQuestion.number} vậy cô?`;

      pushStudentAction(`Hỏi Cô My về "${payload.quote.slice(0, 45)}"`);
      setMobilePane('sheet');
      setChatMessages((prev) => [
        ...prev,
        {
          id: `s_${Date.now()}`,
          role: 'student',
          text: userPrompt,
          createdAt: new Date().toISOString(),
        },
      ]);

      void requestTeacherTurn({
        trigger: mode === 'review' ? 'review' : 'student_ask',
        question: currentQuestion,
        userAnswer: answers[currentQuestion.id],
        studentMessage: userPrompt,
        replaceAnnotations: true,
        recordInChat: true,
      });
    },
    [mode, currentQuestion, answers, pushStudentAction, requestTeacherTurn, showToast]
  );

  // Convert an uploaded custom PDF into crisp LaTeX right from the studio!
  const handleAiTypesetCustomPdf = useCallback(async () => {
    typesetAbortRef.current?.abort();
    const controller = new AbortController();
    typesetAbortRef.current = controller;
    setTypesettingLatex(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanKey) headers['x-gemini-key'] = cleanKey;

      const pagesText: Array<{ page: number; text: string }> = [];
      const pageCount = pdfInfo?.pageCount || exam.pdfPageCount || 1;
      for (let p = 1; p <= Math.min(8, pageCount); p++) {
        pagesText.push({
          page: p,
          text: ocrPagesText[p] || pdfInfo?.pagesText?.[p] || '',
        });
      }

      const pageImages: Array<{ page: number; imageBase64: string }> = [];
      if (pdfInfo?.isScanned || pagesText.every((p) => p.text.length < 40)) {
        const curImg = pdfViewerRef.current?.capturePageImage(activePdfPage);
        if (curImg) pageImages.push({ page: activePdfPage, imageBase64: curImg });
      }

      showToast(
        'Đề thư viện đã được biên tập sẵn bằng LaTeX tĩnh (không dùng AI sinh lại đề theo chuẩn AGENTS.md).',
        'default'
      );
      return;
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      if (mountedRef.current) showToast('Lỗi kết nối khi biên tập LaTeX.', 'error');
    } finally {
      if (mountedRef.current && typesetAbortRef.current === controller) {
        typesetAbortRef.current = null;
        setTypesettingLatex(false);
      }
    }
  }, [
    exam.pdfPageCount,
    geminiApiKey,
    pdfInfo,
    ocrPagesText,
    activePdfPage,
    showToast,
  ]);

  const handleUpdateLatexSource = useCallback(
    async (nextTex: string) => {
      setLatexSource(nextTex);
      if (exam.isCustomPdf) {
        await updateCustomPdfLatex(exam.id, nextTex);
      }
      showToast('Đã cập nhật bố cục LaTeX lên trang đề!', 'success');
    },
    [exam.id, exam.isCustomPdf, showToast]
  );

  // Local PDF scan notice (forbidden Gemini PDF OCR route removed per AGENTS.md)
  const handleScanPdfPage = useCallback(
    async (pageNumber: number, _imageBase64: string) => {
      void _imageBase64;
      setScanningPage(null);
      showToast(
        `Trang ${pageNumber} đã sẵn sàng — bạn có thể bôi đen trực tiếp hoặc chuyển sang bản Đề chuẩn LaTeX.`,
        'default'
      );
    },
    [showToast]
  );

  // Submit & grade exam
  const handleSubmitExam = useCallback(
    (autoSubmitted = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;

      const elapsedSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const freeExplLimit = getPlanEntitlements(activePlanTier).staticExplanationFreeLimit;
      const maxExplanations =
        isCustomExam || !Number.isFinite(freeExplLimit) ? null : freeExplLimit;
      const { summary, mistakes, perQuestionCorrect } = gradeExamAttempt({
        exam,
        answers,
        mode: initialMode,
        durationSec: elapsedSec,
        maxExplanations,
      });

      recordExamAttempt(summary, mistakes);
      clearExamDraft(exam.id);
      setPendingDraft(null);
      setAttemptResult({ summary, perQuestionCorrect });
      setMode('review');

      const hasKeyed = exam.questions.some(
        (q) => q.hasAnswerKey !== false && Boolean(q.correctAnswer.trim())
      );
      const ratio = summary.totalCount > 0 ? summary.correctCount / summary.totalCount : 0;
      if (hasKeyed && ratio >= 0.7) {
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.65 },
          disableForReducedMotion: true,
        });
      }

      const wrapMsg = hasKeyed
        ? autoSubmitted
          ? `⏱️ **Hết giờ làm bài!** Bạn đạt **${summary.correctCount}/${summary.totalCount} (${summary.scoreLabel})**.\n\nBấm vào bất kỳ câu nào bị sai bên Phiếu trả lời hoặc bấm **"Hỏi Cô My"** để mình gạch thẳng chỗ bẫy trên đề và chữa chi tiết nhé!`
          : `🎉 **Hoàn thành bài làm!** Bạn đúng **${summary.correctCount}/${summary.totalCount} (${summary.scoreLabel})**.\n\nMuốn mình mổ xẻ câu nào trước thì bấm thẳng vào câu đó để xem dẫn chứng tô vàng & bẫy gạch đỏ ngay trên đề nhé!`
        : `✅ **Đã lưu phiếu trả lời (${summary.scoreLabel})!** Bấm vào câu nào bạn muốn chữa để mình phân tích trực tiếp trên đề nhé!`;

      setAvatarEmotion(hasKeyed && ratio >= 0.7 ? 'celebrating' : 'encouraging');
      appendTeacherMessage({
        id: `sum_${Date.now()}`,
        role: 'teacher',
        text: wrapMsg,
        replyChips: ['Chữa giúp mình câu đang chọn chi tiết', 'Mình hay dính bẫy dạng nào nhất?'],
        proactive: true,
        createdAt: new Date().toISOString(),
      });
    },
    [exam, answers, initialMode, activePlanTier, isCustomExam, recordExamAttempt, appendTeacherMessage]
  );

  const handleSubmitExamRef = useRef(handleSubmitExam);
  useEffect(() => {
    handleSubmitExamRef.current = handleSubmitExam;
  }, [handleSubmitExam]);

  const handleAutoSubmitOnTimeUp = useCallback(() => {
    if (!submittedRef.current) {
      handleSubmitExamRef.current(true);
    }
  }, []);

  // Proactive Companion Trigger #1: Entering a new Part
  useEffect(() => {
    if (mode !== 'tutor' || exam.isCustomPdf) return;
    if (teacherSettings.companionLevel === 'silent' || teacherSettings.companionLevel === 'on_demand') {
      return;
    }

    const partKey = currentQuestion.partLabel;
    const isNewPart = !seenPartsRef.current.has(partKey);
    const shouldFire =
      teacherSettings.companionLevel === 'active'
        ? isNewPart || Boolean(currentQuestion.trapQuote)
        : isNewPart;

    if (!shouldFire) return;
    seenPartsRef.current.add(partKey);

    const delayMs = teacherSettings.proactiveFrequency === 'low' ? 900 : 250;
    const t = setTimeout(() => {
      void requestTeacherTurn({
        trigger: 'proactive_enter',
        question: currentQuestion,
        userAnswer: answers[currentQuestion.id],
        replaceAnnotations: true,
        recordInChat: true,
      });
    }, delayMs);

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qIndex, mode, teacherSettings.companionLevel]);

  // Auto-scroll conversation log to newest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chatMessages.length, thinking]);

  // Draft typing handler for gap_fill inputs (updates local state without spamming AI Teacher per keystroke)
  const handleGapDraftChange = useCallback(
    (idx: number, q: ExamQuestion, val: string) => {
      if (mode === 'review') return;
      setQIndex(idx);
      setAnswers((prev) => ({ ...prev, [q.id]: val }));
    },
    [mode]
  );

  const handleSelectAnswer = useCallback(
    (idx: number, q: ExamQuestion, val: string) => {
      if (mode === 'review') return;
      setQIndex(idx);
      setAnswers((prev) => ({ ...prev, [q.id]: val }));
      const changes = (answerChangeCountRef.current[q.id] || 0) + 1;
      answerChangeCountRef.current[q.id] = changes;
      if (val.trim()) {
        pushStudentAction(`Chọn "${val.trim()}" cho Câu ${q.number}`);
      }

      if (mode === 'tutor' && val.trim() && !exam.isCustomPdf) {
        const hasInstantTier1 = Boolean(getStaticQuestionExplanation(exam.id, q));
        if (teacherSettings.companionLevel === 'active' && !hasInstantTier1) {
          void requestTeacherTurn({
            trigger: 'after_answer',
            question: q,
            userAnswer: val,
            replaceAnnotations: true,
            recordInChat: true,
          });
        } else if (
          teacherSettings.companionLevel === 'gentle' &&
          changes === 3 &&
          !hasInstantTier1
        ) {
          void requestTeacherTurn({
            trigger: 'proactive_stuck',
            question: q,
            userAnswer: val,
            replaceAnnotations: false,
            recordInChat: true,
          });
        }
      }
    },
    [mode, exam.id, exam.isCustomPdf, teacherSettings.companionLevel, pushStudentAction, requestTeacherTurn]
  );

  // Fast keyboard ticking (A/B/C/D for MCQ, T/F/N for TFNG) when not typing in an input or inside an open dialog
  useEffect(() => {
    if (mode === 'review') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const q = exam.questions[qIndex];
      if (!q || q.type === 'gap_fill') return;
      const key = e.key.toUpperCase();
      if (q.type === 'tfng') {
        if (key === 'T') handleSelectAnswer(qIndex, q, 'TRUE');
        else if (key === 'F') handleSelectAnswer(qIndex, q, 'FALSE');
        else if (key === 'N') handleSelectAnswer(qIndex, q, 'NOT GIVEN');
      } else if (['A', 'B', 'C', 'D'].includes(key)) {
        handleSelectAnswer(qIndex, q, key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qIndex, mode, exam.questions, handleSelectAnswer]);

  // Smooth Draggable Split Divider handlers
  const handleSplitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setIsResizingSplit(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizingSplit) return;
    const container = splitContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    setPaperWidthPct(Math.max(48, Math.min(78, Math.round(pct * 10) / 10)));
  };

  const handleSplitPointerUp = () => {
    if (isResizingSplit) setIsResizingSplit(false);
  };

  const selectQuestionRow = useCallback(
    (idx: number) => {
      const q = exam.questions[idx];
      if (!q) return;
      setQIndex(idx);
      setTheoryCard(null);
      setAnnotations([]);

      if (paperMode === 'word') {
        const el = document.querySelector(`[data-question-number="${q.number}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (paperMode === 'pdf' && q.questionPage) {
        pdfViewerRef.current?.scrollToPage(
          mode === 'review' ? q.evidencePage || q.questionPage : q.questionPage
        );
      }

      if (mode === 'review' && !exam.isCustomPdf) {
        void requestTeacherTurn({
          trigger: 'review',
          question: q,
          userAnswer: answers[q.id],
          replaceAnnotations: true,
          recordInChat: true,
        });
      }
    },
    [exam.questions, exam.isCustomPdf, paperMode, mode, answers, requestTeacherTurn]
  );

  const toggleOptionElimination = useCallback(
    (q: ExamQuestion, optId: string, optLabel: string) => {
      if (mode === 'review') return;
      const key = `${q.id}_${optId}`;
      const nextVal = !userStruckOpts[key];
      setUserStruckOpts((prev) => ({ ...prev, [key]: nextVal }));
      pushStudentAction(
        nextVal
          ? `Gạch loại đáp án ${optLabel} ở Câu ${q.number}`
          : `Bỏ gạch loại đáp án ${optLabel} ở Câu ${q.number}`
      );
    },
    [mode, userStruckOpts, pushStudentAction]
  );

  const handleToggleFlag = useCallback(
    (q: ExamQuestion) => {
      if (mode === 'review') return;
      const next = !flagged[q.id];
      setFlagged((prev) => ({ ...prev, [q.id]: next }));
      pushStudentAction(next ? `Cắm cờ phân vân Câu ${q.number}` : `Bỏ cờ Câu ${q.number}`);
    },
    [mode, flagged, pushStudentAction]
  );

  const handleSendStudentChat = useCallback(
    (overrideText?: string, targetQuestion?: ExamQuestion) => {
      const text = (overrideText ?? chatInput).trim();
      if (!text) return;
      if (mode === 'mock') {
        showToast('Đang ở chế độ Thi Thử chuẩn — nộp bài để trò chuyện cùng Cô My nhé!', 'default');
        return;
      }

      let q = targetQuestion || currentQuestion;
      if (!targetQuestion) {
        const mentionedMatch = text.match(/(?:câu|cau|question|q\.?)\s*#?\s*(\d{1,3})\b/i);
        if (mentionedMatch) {
          const mNum = parseInt(mentionedMatch[1], 10);
          const mIdx = exam.questions.findIndex((item) => item.number === mNum);
          if (mIdx >= 0) {
            q = exam.questions[mIdx];
            if (mIdx !== qIndex) setQIndex(mIdx);
          }
        }
      }
      setMobilePane('sheet');
      setChatInput('');
      setChatMessages((prev) => [
        ...prev,
        {
          id: `s_${Date.now()}`,
          role: 'student',
          text,
          createdAt: new Date().toISOString(),
        },
      ]);

      const audioCtx =
        listeningStateRef.current && exam.skill === 'listening'
          ? ` [Đang nghe Audio: "${listeningStateRef.current.trackTitle}" tại mốc ${formatClock(
              listeningStateRef.current.currentSec
            )}]`
          : '';

      void requestTeacherTurn({
        trigger: mode === 'review' ? 'review' : 'student_ask',
        question: q,
        userAnswer: answers[q.id],
        studentMessage: text + audioCtx,
        replaceAnnotations: true,
        recordInChat: true,
      });
    },
    [chatInput, mode, currentQuestion, answers, exam.skill, exam.questions, qIndex, requestTeacherTurn, showToast]
  );

  const interactiveExamControls = useMemo<InteractiveExamControls>(
    () => ({
      questions: exam.questions,
      answers,
      mode,
      activeQIndex: qIndex,
      userStruckOpts,
      flagged,
      annotations,
      activePlanTier,
      isCustomExam,
      isListening: exam.skill === 'listening',
      audioUrl: exam.audioUrl,
      audioTracks: exam.audioTracks,
      transcriptPdfUrl: exam.transcriptPdfUrl,
      answerKeyPdfUrl: exam.answerKeyPdfUrl,
      questionAudioMap,
      audioSeekRequest,
      playingQuestionNumber,
      onPlayQuestionAudio: handlePlayQuestionAudio,
      onAudioPlayStateChange: handleAudioPlayStateChange,
      onAudioTimeUpdate: (info) => {
        listeningStateRef.current = info;
        if (info.durationSec > 60 && Math.abs(info.durationSec - audioDurationHintSec) > 30) {
          setAudioDurationHintSec(Math.round(info.durationSec));
        }
        if (!isAudioPlayingRef.current) return;
        const sec = info.currentSec;
        let matchedQ: number | null = null;
        for (const [qStr, cue] of Object.entries(questionAudioMap)) {
          if (sec >= cue.startSec - 0.2 && sec < cue.endSec) {
            matchedQ = Number(qStr);
            break;
          }
        }
        setPlayingQuestionNumber((prev) => (prev === matchedQ ? prev : matchedQ));
      },
      onSelectQuestion: (idx) => selectQuestionRow(idx),
      onSelectAnswer: handleSelectAnswer,
      onGapDraftChange: handleGapDraftChange,
      onToggleStrike: toggleOptionElimination,
      onToggleFlag: handleToggleFlag,
      onAskTeacherQuestion: (idx, q) => {
        selectQuestionRow(idx);
        const audioNote = listeningStateRef.current
          ? ` (đang nghe ${listeningStateRef.current.trackTitle} ở mốc ${formatClock(listeningStateRef.current.currentSec)})`
          : '';
        handleSendStudentChat(
          `Hướng dẫn chi tiết câu ${q.number}${audioNote}: khúc này trong đề/băng nghe nói gì và chọn đáp án nào vậy cô?`,
          q
        );
      },
    }),
    [
      exam.questions,
      exam.skill,
      exam.audioUrl,
      exam.audioTracks,
      exam.transcriptPdfUrl,
      exam.answerKeyPdfUrl,
      questionAudioMap,
      audioSeekRequest,
      playingQuestionNumber,
      audioDurationHintSec,
      handlePlayQuestionAudio,
      handleAudioPlayStateChange,
      answers,
      mode,
      qIndex,
      userStruckOpts,
      flagged,
      annotations,
      activePlanTier,
      isCustomExam,
      selectQuestionRow,
      handleSelectAnswer,
      handleGapDraftChange,
      toggleOptionElimination,
      handleToggleFlag,
      handleSendStudentChat,
    ]
  );

  const handleVoiceMicInput = async () => {
    if (mode === 'mock') return;

    // Toggle OFF cleanly if already listening (either Web Speech OR MediaRecorder STT)
    if (listeningMic) {
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // Ignore
        }
        speechRecRef.current = null;
        setListeningMic(false);
        setAvatarEmotion('idle');
        return;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          setListeningMic(false);
        }
        return;
      }
      setListeningMic(false);
      return;
    }

    const isElectronDesktop =
      typeof window !== 'undefined' &&
      Boolean((window as unknown as { wordnestDesktop?: { isDesktop?: boolean } }).wordnestDesktop?.isDesktop);

    const SpeechRec =
      typeof window !== 'undefined' && !isElectronDesktop
        ? (window as unknown as {
            SpeechRecognition?: new () => {
              lang: string;
              interimResults: boolean;
              onresult: ((e: { results: ArrayLike<{ isFinal?: boolean; [idx: number]: { transcript: string } }> }) => void) | null;
              onerror: ((e?: { error?: string }) => void) | null;
              onend: (() => void) | null;
              start: () => void;
              stop: () => void;
              abort?: () => void;
            };
            webkitSpeechRecognition?: new () => {
              lang: string;
              interimResults: boolean;
              onresult: ((e: { results: ArrayLike<{ isFinal?: boolean; [idx: number]: { transcript: string } }> }) => void) | null;
              onerror: ((e?: { error?: string }) => void) | null;
              onend: (() => void) | null;
              start: () => void;
              stop: () => void;
              abort?: () => void;
            };
          }).SpeechRecognition ||
          (window as unknown as {
            webkitSpeechRecognition?: new () => {
              lang: string;
              interimResults: boolean;
              onresult: ((e: { results: ArrayLike<{ isFinal?: boolean; [idx: number]: { transcript: string } }> }) => void) | null;
              onerror: ((e?: { error?: string }) => void) | null;
              onend: (() => void) | null;
              start: () => void;
              stop: () => void;
              abort?: () => void;
            };
          }).webkitSpeechRecognition
        : undefined;

    // On Electron Desktop (where Chromium lacks Google Speech API keys) or browsers without Web Speech,
    // use MediaRecorder -> /api/tutor-stt (Gemini Bilingual VI+EN audio transcription)!
    if (!SpeechRec) {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        showToast('Thiết bị hiện tại chưa hỗ trợ Micro — bạn gõ chat với Cô My nhé!', 'default');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!mountedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;
        const chunks: BlobPart[] = [];
        const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : '';
        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          mediaRecorderRef.current = null;
          if (!mountedRef.current) return;
          setListeningMic(false);
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size < 400) {
            setAvatarEmotion('idle');
            return;
          }

          sttAbortRef.current?.abort();
          const controller = new AbortController();
          sttAbortRef.current = controller;
          setThinking(true);
          setAvatarEmotion('thinking');
          try {
            const form = new FormData();
            form.append('audio', blob, 'question.webm');
            const headers: Record<string, string> = {};
            const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
            if (cleanKey) headers['x-gemini-key'] = cleanKey;

            const res = await fetch('/api/tutor-stt', {
              method: 'POST',
              headers,
              body: form,
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18_000)]),
            });
            const data = (await res.json().catch(() => null)) as {
              transcript?: string;
              error?: string;
            } | null;
            if (!mountedRef.current || controller.signal.aborted) return;
            if (!res.ok) {
              setThinking(false);
              setAvatarEmotion('idle');
              showToast(data?.error || 'Không thể nhận diện giọng nói lúc này.', 'error');
              return;
            }
            const spoken = (data?.transcript || '').trim();
            setThinking(false);
            if (spoken) {
              handleSendStudentChat(spoken);
            } else {
              setAvatarEmotion('idle');
              showToast('Chưa nghe rõ giọng nói — bạn nói gần mic hơn một chút nhé!', 'default');
            }
          } catch (err) {
            if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
            if (mountedRef.current) {
              setThinking(false);
              setAvatarEmotion('idle');
              showToast('Lỗi kết nối nhận diện giọng nói.', 'error');
            }
          } finally {
            if (sttAbortRef.current === controller) sttAbortRef.current = null;
          }
        };

        setListeningMic(true);
        setAvatarEmotion('listening');
        showToast('Đang thu âm câu hỏi song ngữ Việt–Anh — bấm lại nút Micro để gửi cho Cô My!', 'default');
        recorder.start();
      } catch {
        setListeningMic(false);
        setAvatarEmotion('idle');
        showToast('Không mở được Micro (hãy kiểm tra quyền truy cập Micro của máy).', 'error');
      }
      return;
    }

    setListeningMic(true);
    setAvatarEmotion('listening');
    try {
      const rec = new SpeechRec();
      speechRecRef.current = rec;
      rec.lang = 'vi-VN';
      rec.interimResults = true;
      rec.onresult = (e) => {
        if (!mountedRef.current) return;
        let interim = '';
        let finalText = '';
        for (let i = 0; i < e.results.length; i++) {
          const item = e.results[i];
          const text = item?.[0]?.transcript || '';
          if (item?.isFinal) finalText += text;
          else interim += text;
        }
        if (interim.trim()) {
          setChatInput(interim.trim());
        }
        if (finalText.trim()) {
          speechRecRef.current = null;
          setListeningMic(false);
          setChatInput('');
          handleSendStudentChat(finalText.trim());
        }
      };
      rec.onerror = (ev) => {
        speechRecRef.current = null;
        if (!mountedRef.current) return;
        setListeningMic(false);
        setAvatarEmotion('idle');
        const code = ev?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          showToast('Trình duyệt chưa được cấp quyền Micro.', 'error');
        } else if (code === 'network') {
          showToast('Dịch vụ nhận diện giọng nói trình duyệt đang gián đoạn — hãy thử gõ chat nhé.', 'error');
        } else if (code && code !== 'aborted' && code !== 'no-speech') {
          showToast('Chưa nhận diện được giọng nói, bạn thử lại nhé!', 'default');
        }
      };
      rec.onend = () => {
        speechRecRef.current = null;
        if (mountedRef.current) setListeningMic(false);
      };
      rec.start();
    } catch {
      speechRecRef.current = null;
      setListeningMic(false);
      setAvatarEmotion('idle');
    }
  };

  const handleImportExamVocab = () => {
    if (vocabImported || exam.vocabHighlights.length === 0) return;
    const folder = createFolder(exam.track === 'ielts_academic' ? 'IELTS Reading' : 'TOEIC LR');
    const res = bulkAddWords(
      exam.vocabHighlights.map((v) => ({
        word: v.word,
        phonetic: v.phonetic,
        meaning: v.meaning,
        example: v.example,
        type: v.type,
        level: v.level,
        folderId: folder?.id,
        notes: `Từ vựng trích từ đề: ${exam.title}`,
      }))
    );
    setVocabImported(true);
    showToast(
      `Đã nạp ${res.added} từ học thuật vào thư mục "${folder?.name || 'Từ điển'}"!`,
      'success'
    );
  };

  const answeredCount = useMemo(
    () => exam.questions.filter((q) => Boolean((answers[q.id] || '').trim())).length,
    [exam.questions, answers]
  );

  const handleExtractedInfo = useCallback((info: PdfExtractedInfo) => {
    setPdfInfo(info);
  }, []);

  const handleActivePageChange = useCallback((page: number) => {
    setActivePdfPage(page);
  }, []);

  const latestTeacherMsg = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i--) {
      if (chatMessages[i].role === 'teacher') return chatMessages[i];
    }
    return null;
  }, [chatMessages]);
  const contextualQuickPrompts = useMemo(
    () =>
      getContextualQuickPrompts({
        questionNumber: currentQuestion?.number,
        partLabel: currentQuestion?.partLabel,
        skillTags: currentQuestion?.skillTags,
        examId: exam.id,
        hasAnswered: Boolean(currentQuestion && answers[currentQuestion.id]),
        isReviewMode: mode === 'review',
      }),
    [currentQuestion, exam.id, answers, mode]
  );

  const activeReplyChips =
    latestTeacherMsg?.questionId === currentQuestion?.id &&
    latestTeacherMsg?.replyChips &&
    latestTeacherMsg.replyChips.length > 0
      ? latestTeacherMsg.replyChips
      : contextualQuickPrompts.length > 0
        ? contextualQuickPrompts
        : DEFAULT_STARTER_CHIPS;

  if (!examAccess.allowed) {
    return (
      <div
        data-testid="exam-studio-locked-gate"
        className="fixed top-14 bottom-16 lg:top-0 lg:bottom-0 left-0 lg:left-64 right-0 z-30 flex items-center justify-center p-4"
        style={{ backgroundColor: 'var(--bg)' }}
      >
        <div
          className="w-full max-w-md rounded-3xl border p-6 text-center shadow-lg space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-serif-display text-lg font-bold" style={{ color: 'var(--text)' }}>
              Bộ đề này yêu cầu gói Tự Học trở lên
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              {examAccess.reasonVi ||
                'Gói Trải Nghiệm mở miễn phí bộ đề mẫu TOEIC 450–550 · Bộ 1. Nâng cấp gói Tự Học (149k/năm) để mở toàn bộ 5 Bộ Đề Thực Chiến & 200/200 lời giải chi tiết!'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
            <Link
              href="/bang-gia"
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Lock className="w-3.5 h-3.5" />
              Mở khóa từ gói Tự Học
            </Link>
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text)' }}
            >
              Quay lại kho đề
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        expandedWorkspace
          ? 'fixed inset-0 z-40 flex flex-col gap-2.5 p-2.5 sm:p-3 overflow-hidden'
          : 'fixed top-14 bottom-16 lg:top-0 lg:bottom-0 left-0 lg:left-64 right-0 z-30 flex flex-col gap-2.5 p-2.5 sm:p-3 overflow-hidden'
      }
      style={{ backgroundColor: 'var(--bg)' }}
    >
      {/* ═══ LIGHTWEIGHT EXAM WELCOME SPLASH ("CHÚC BẠN THI TỐT") ═══ */}
      {showExamWelcome && (
        <div
          data-exam-welcome="true"
          onClick={dismissExamWelcome}
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm transition-opacity duration-200 cursor-pointer ${
            welcomeFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.42)' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="wn-splash-card w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {exam.badge}
            </div>
            <div className="space-y-1">
              <h2 className="font-serif-display text-xl font-bold leading-snug" style={{ color: 'var(--text)' }}>
                Chúc bạn làm bài thật tốt!
              </h2>
              <p className="text-sm font-medium" style={{ color: 'var(--text2)' }}>
                {exam.title}
              </p>
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                {exam.questions.length} câu · {exam.durationMin} phút ·{' '}
                {mode === 'mock' ? 'Thi thử' : 'Học kèm Cô My'}
              </p>
            </div>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={dismissExamWelcome}
                className="w-full py-2.5 px-4 rounded-xl text-sm font-bold text-white cursor-pointer hover:opacity-90 transition-opacity"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Bắt đầu ngay
              </button>
              <button
                type="button"
                onClick={() => {
                  dismissExamWelcome();
                  setShowWarmupModal(true);
                }}
                className="w-full py-2 px-4 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Ôn nhanh Từ vựng &amp; Dạng câu trước
              </button>
              <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg2)' }}>
                <div
                  className="h-full w-full rounded-full wn-splash-progress"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ MINIMAL 1-LINE HEADER ═══ */}
      <div
        className="rounded-2xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
              }
              onBack();
            }}
            className="w-8 h-8 rounded-xl border inline-flex items-center justify-center hover:opacity-80 transition-opacity shrink-0 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            aria-label="Quay lại danh sách đề"
            title="Quay lại kho đề"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span
            className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 hidden sm:inline-block"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            {exam.badge}
          </span>
          <h1 className="font-semibold text-xs sm:text-sm truncate" title={exam.title}>
            {exam.title}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap justify-end w-full sm:w-auto shrink-0">
          {/* Compact segmented LaTeX / PDF switch directly in Top Bar (reclaims full toolbar row!) */}
          {hasPdfSource && (
            <div
              className="inline-flex items-center rounded-xl border p-0.5 text-[11px] font-bold"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              role="group"
              aria-label="Chế độ hiển thị đề"
            >
              <button
                type="button"
                onClick={() => setPaperMode('word')}
                className="px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                style={{
                  backgroundColor: paperMode === 'word' ? 'var(--accent)' : 'transparent',
                  color: paperMode === 'word' ? '#fff' : 'var(--text2)',
                }}
              >
                LaTeX
              </button>
              <button
                type="button"
                onClick={() => setPaperMode('pdf')}
                className="px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                style={{
                  backgroundColor: paperMode === 'pdf' ? 'var(--accent)' : 'transparent',
                  color: paperMode === 'pdf' ? '#fff' : 'var(--text2)',
                }}
              >
                PDF
              </button>
            </div>
          )}

          {mode !== 'review' && answeredCount > 0 && (
            <span
              data-testid="exam-draft-saved-pill"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-semibold"
              style={{ backgroundColor: 'rgba(22,163,74,0.1)', color: '#15803D' }}
              title="Bài làm được tự động lưu sau mỗi câu chọn — lỡ tải lại trang hay mất mạng vẫn giữ nguyên"
            >
              <Save className="w-3 h-3" />
              Đã tự lưu nháp
            </span>
          )}

          <ExamCountdownTimer
            key={timerResetKey}
            durationSec={timerSeedSec}
            mode={mode}
            onTimeUp={handleAutoSubmitOnTimeUp}
            onTickSec={(sec) => {
              liveRemainingSecRef.current = sec;
            }}
          />

          <button
            type="button"
            data-testid="btn-studio-warmup"
            onClick={() => setShowWarmupModal(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold hover:opacity-85 transition-opacity cursor-pointer"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-text)',
            }}
            title="Ôn nhanh Từ vựng & Dạng câu trong đề (lưu vào FSRS v5)"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">Ôn từ vựng</span>
          </button>

          <button
            type="button"
            onClick={() => setExpandedWorkspace((v) => !v)}
            className="hidden lg:inline-flex items-center justify-center p-1.5 rounded-xl border hover:opacity-85 transition-opacity cursor-pointer"
            style={{
              borderColor: expandedWorkspace ? 'var(--accent)' : 'var(--border)',
              backgroundColor: expandedWorkspace ? 'var(--accent-soft)' : 'var(--bg)',
              color: expandedWorkspace ? 'var(--accent)' : 'var(--text2)',
            }}
            title={expandedWorkspace ? 'Hiện lại thanh bên trái' : 'Ẩn thanh bên trái'}
            aria-label={expandedWorkspace ? 'Hiện lại thanh bên trái' : 'Ẩn thanh bên trái'}
          >
            {expandedWorkspace ? (
              <PanelLeft className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="hidden sm:inline-flex items-center justify-center p-1.5 rounded-xl border hover:opacity-85 transition-opacity cursor-pointer"
            style={{
              borderColor: isFullscreen ? 'var(--accent)' : 'var(--border)',
              backgroundColor: isFullscreen ? 'var(--accent-soft)' : 'var(--bg)',
              color: isFullscreen ? 'var(--accent)' : 'var(--text2)',
            }}
            title={isFullscreen ? 'Thoát toàn màn hình (Esc)' : 'Mở toàn màn hình'}
            aria-label="Toàn màn hình"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="p-1.5 rounded-xl border hover:opacity-80 transition-opacity cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            title="Cài đặt Cô My"
            aria-label="Cài đặt Cô My"
          >
            <Settings2 className="w-4 h-4" />
          </button>

          {mode !== 'review' ? (
            <button
              type="button"
              onClick={() => handleSubmitExam(false)}
              className="px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <span className="sm:hidden">Nộp ({answeredCount}/{exam.questions.length})</span>
              <span className="hidden sm:inline">Nộp bài ({answeredCount}/{exam.questions.length})</span>
            </button>
          ) : (
            <span
              className="text-xs font-bold px-3 py-1.5 rounded-xl"
              style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#15803D' }}
            >
              {attemptResult?.summary.scoreLabel}
            </span>
          )}
        </div>
      </div>

      {/* ═══ SCORE SUMMARY BANNER (AFTER SUBMIT) ═══ */}
      {mode === 'review' && attemptResult && (
        <div
          className="rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-serif-display text-lg font-bold" style={{ color: 'var(--accent-text)' }}>
              {attemptResult.summary.scoreLabel}
            </span>
            <span className="text-xs" style={{ color: 'var(--text2)' }}>
              {attemptResult.summary.unkeyed ? (
                <>
                  Chưa có bộ đáp án tự chấm — mở PDF Đáp án hoặc hỏi Cô My đối chiếu ·{' '}
                  {formatClock(attemptResult.summary.durationSec)}
                </>
              ) : (
                <>
                  Đúng <strong>{attemptResult.summary.correctCount}/{attemptResult.summary.totalCount}</strong> ·{' '}
                  {formatClock(attemptResult.summary.durationSec)}
                </>
              )}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(attemptResult.summary.skillBreakdown)
                .slice(0, 4)
                .map(([tag, stat]) => {
                  const ok = stat.correct === stat.total;
                  return (
                    <span
                      key={tag}
                      className="text-[11px] px-2 py-0.5 rounded-md font-medium"
                      style={{
                        backgroundColor: ok ? 'rgba(22,163,74,0.1)' : 'rgba(220,38,38,0.08)',
                        color: ok ? '#15803D' : '#B91C1C',
                      }}
                    >
                      {SKILL_TAG_LABELS_VI[tag] || tag} {stat.correct}/{stat.total}
                    </span>
                  );
                })}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              data-testid="btn-studio-share-card"
              onClick={() => setShowShareResultModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Share2 className="w-3.5 h-3.5" />
              Tải Thẻ Thành Tích
            </button>
            {exam.vocabHighlights.length > 0 && (
              <button
                type="button"
                disabled={vocabImported}
                onClick={handleImportExamVocab}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-60 cursor-pointer"
                style={{
                  borderColor: vocabImported ? 'rgba(22,163,74,0.35)' : 'var(--accent)',
                  backgroundColor: vocabImported ? 'rgba(22,163,74,0.1)' : 'var(--accent-soft)',
                  color: vocabImported ? '#15803D' : 'var(--accent)',
                }}
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                {vocabImported
                  ? `Đã lưu ${exam.vocabHighlights.length} từ vào Sổ từ`
                  : `Lưu ${exam.vocabHighlights.length} từ vào Sổ từ`}
              </button>
            )}
          </div>
        </div>
      )}

      {attemptResult && (
        <ShareableResultCardModal
          open={showShareResultModal}
          data={{
            badgeText: exam.badge || 'WORDNEST TOEIC',
            headline: 'KẾT QUẢ HOÀN THÀNH BÀI THI',
            scoreBig: attemptResult.summary.scoreLabel.replace(/^TOEIC\s*(?:Listening|Reading)?\s*/i, ''),
            scoreUnit: attemptResult.summary.unkeyed
              ? `Hoàn thành ${attemptResult.summary.answeredCount}/${attemptResult.summary.totalCount} câu`
              : `Đúng ${attemptResult.summary.correctCount}/${attemptResult.summary.totalCount} câu (${Math.round(
                  (attemptResult.summary.correctCount / Math.max(1, attemptResult.summary.totalCount)) * 100
                )}%)`,
            subtitle: exam.title,
            metrics: [
              {
                label: 'Câu làm đúng',
                value: `${attemptResult.summary.correctCount}/${attemptResult.summary.totalCount}`,
              },
              { label: 'Thời gian', value: formatClock(attemptResult.summary.durationSec) },
              { label: 'Chế độ', value: attemptResult.summary.mode === 'mock' ? 'Thi thử' : 'Học kèm Cô My' },
            ],
            defaultLearnerName: 'Học viên WordNest',
          }}
          onClose={() => setShowShareResultModal(false)}
          onToast={showToast}
        />
      )}

      {/* Mobile Pane Toggle */}
      <div className="flex lg:hidden gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setMobilePane('paper')}
          className="flex-1 py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5"
          style={{
            borderColor: mobilePane === 'paper' ? 'var(--accent)' : 'var(--border)',
            backgroundColor: mobilePane === 'paper' ? 'var(--accent-soft)' : 'var(--card)',
            color: mobilePane === 'paper' ? 'var(--accent)' : 'var(--text2)',
          }}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Đề thi ({paperMode === 'word' ? 'Word · LaTeX' : 'PDF'})
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('sheet')}
          className="flex-1 py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5"
          style={{
            borderColor: mobilePane === 'sheet' ? 'var(--accent)' : 'var(--border)',
            backgroundColor: mobilePane === 'sheet' ? 'var(--accent-soft)' : 'var(--card)',
            color: mobilePane === 'sheet' ? 'var(--accent)' : 'var(--text2)',
          }}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          Chat Cô My ({answeredCount}/{exam.questions.length})
        </button>
      </div>

      {/* ═══ MAIN RESIZABLE 2-PANE WORKSPACE ═══ */}
      <div
        ref={splitContainerRef}
        className={`flex flex-col lg:flex-row items-stretch flex-1 min-h-0 ${
          isResizingSplit ? 'select-none' : ''
        }`}
      >
        {/* LEFT PANE: WORD-STYLE LATEX EXAM PAPER (WITH 1-CLICK ORIGINAL PDF TOGGLE) */}
        <section
          className={`min-h-[520px] lg:min-h-0 lg:h-full min-w-0 flex flex-col ${
            mobilePane === 'paper' ? 'flex flex-1 lg:flex-none' : 'hidden lg:flex'
          }`}
          style={{
            flexBasis: `${paperWidthPct}%`,
            flexGrow: 0,
            flexShrink: 0,
          }}
        >
          {paperMode === 'word' && !latexSource && typesettingLatex ? (
            <div
              className="flex flex-col items-center justify-center h-full rounded-2xl border p-8 text-center gap-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <Sparkles className="w-7 h-7 animate-pulse" style={{ color: 'var(--accent-text)' }} />
              <div className="space-y-1">
                <p className="text-sm font-bold">Đang tự động biên tập đề chuẩn LaTeX...</p>
                <p className="text-xs" style={{ color: 'var(--text3)' }}>
                  Hệ thống đang trích xuất &amp; dàn trang {exam.title} để bạn làm bài trực tiếp ngay trên đề.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaperMode('pdf')}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--text2)' }}
              >
                Mở ngay Bản gốc PDF
              </button>
            </div>
          ) : paperMode === 'word' && latexSource ? (
            <WordPaperEditor
              latexSource={latexSource}
              examTitle={exam.title}
              hasPdfOriginal={hasPdfSource}
              isCustomPdf={exam.isCustomPdf}
              typesetting={typesettingLatex}
              teacherMarks={pdfTeacherMarks}
              onClearTeacherMarks={() => setPdfTeacherMarks([])}
              interactiveExam={interactiveExamControls}
              annotations={wordAnnotations}
              onAnnotationsChange={setWordAnnotations}
              onAnnotationCreated={handleWordAnnotationCreated}
              onSwitchToPdf={hasPdfSource ? () => setPaperMode('pdf') : undefined}
              onRequestAiTypeset={exam.isCustomPdf ? () => void handleAiTypesetCustomPdf() : undefined}
              onUpdateLatexSource={(tex) => void handleUpdateLatexSource(tex)}
              onAskTeacherSelection={(p) => handleAskTeacherSelection(p)}
              onWordLookup={(word, sentence) => setLookupCtx({ word, sentence })}
            />
          ) : (
            <div className="flex flex-col h-full min-h-0">
              <div className="flex-1 min-h-0">
                <PdfExamViewer
                  ref={pdfViewerRef}
                  pdfUrl={exam.pdfUrl}
                  pdfStorageId={exam.pdfStorageId}
                  pdfTitle={exam.title}
                  interactiveExam={interactiveExamControls}
                  studentHighlights={studentHighlights}
                  ocrPagesText={ocrPagesText}
                  scanningPage={scanningPage}
                  onStudentHighlightsChange={setStudentHighlights}
                  onHighlightCreated={handlePdfHighlightCreated}
                  onHighlightNoteSaved={(hl) => {
                    if (hl.note?.trim()) {
                      pushStudentAction(`Ghi chú PDF Trang ${hl.page}: "${hl.note.trim().slice(0, 60)}"`);
                    }
                  }}
                  onAskTeacherSelection={(p) => handleAskTeacherSelection(p)}
                  onScanPageRequest={handleScanPdfPage}
                  onExtractedInfo={handleExtractedInfo}
                  onActivePageChange={handleActivePageChange}
                />
              </div>
            </div>
          )}
        </section>

        {/* DRAGGABLE VERTICAL SPLIT HANDLE */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để thay đổi độ rộng đề thi và phiếu trả lời"
          title="Kéo trái/phải để phóng rộng đề thi · Nhấp đúp để đặt lại"
          onPointerDown={handleSplitPointerDown}
          onPointerMove={handleSplitPointerMove}
          onPointerUp={handleSplitPointerUp}
          onPointerCancel={handleSplitPointerUp}
          onDoubleClick={() => setPaperWidthPct(66)}
          className="hidden lg:flex w-3 shrink-0 items-center justify-center cursor-col-resize group"
        >
          <div
            className="w-1 h-14 rounded-full transition-all group-hover:h-24"
            style={{ backgroundColor: isResizingSplit ? 'var(--accent)' : 'var(--border)' }}
          />
        </div>

        {/* RIGHT PANE: FULL-HEIGHT 1-ON-1 CHAT WITH CÔ MY (Answers ticked directly on Paper/PDF!) */}
        <section
          data-teacher-chat-pane="true"
          className={`flex-1 flex flex-col min-h-0 h-full min-w-0 ${
            mobilePane === 'sheet' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div
            className="flex-1 rounded-2xl border flex flex-col min-h-0 overflow-hidden"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {/* Teacher Header + Compact Question Jump Progress Bar */}
            <div
              className="px-3.5 py-2.5 border-b space-y-2 shrink-0"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <EducatorPortraitSvg
                      persona="minh"
                      emotion={avatarEmotion}
                      mouthLevel={0}
                      blinking={blinking}
                      size={38}
                    />
                    <span
                      className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
                      style={{ backgroundColor: '#16A34A', borderColor: 'var(--bg)' }}
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold block leading-tight" style={{ color: persona.accentColor }}>
                      {persona.name}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (teacherSettings.voiceEnabled) {
                        stopTutorVoice();
                        updateTeacherSettings({ voiceEnabled: false });
                      } else {
                        updateTeacherSettings({ voiceEnabled: true });
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg border cursor-pointer transition-colors"
                    style={{
                      borderColor: teacherSettings.voiceEnabled ? 'var(--accent)' : 'var(--border)',
                      backgroundColor: teacherSettings.voiceEnabled ? 'var(--accent-soft)' : 'var(--card)',
                      color: teacherSettings.voiceEnabled ? 'var(--accent-text)' : 'var(--text3)',
                    }}
                    title={
                      teacherSettings.voiceEnabled
                        ? 'Đang bật giọng giảng trực tiếp (bấm để tắt tự phát)'
                        : 'Đang tắt tự phát giọng giảng (bấm để bật)'
                    }
                  >
                    {teacherSettings.voiceEnabled ? (
                      <Volume2 className="w-3 h-3" />
                    ) : (
                      <VolumeX className="w-3 h-3" />
                    )}
                    {teacherSettings.voiceEnabled ? 'Giọng bật' : 'Giọng tắt'}
                  </button>
                </div>
              </div>

              {/* Compact, zero-clip Question Navigator & Progress Bar */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={qIndex <= 0}
                    onClick={() => selectQuestionRow(Math.max(0, qIndex - 1))}
                    className="w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-35 hover:opacity-80 cursor-pointer"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                    aria-label="Câu trước"
                  >
                    ‹
                  </button>
                  <select
                    value={qIndex}
                    onChange={(e) => selectQuestionRow(Number(e.target.value))}
                    aria-label="Nhảy tới câu hỏi"
                    className="h-7 px-2 rounded-lg border text-[11px] font-bold outline-none cursor-pointer tabular-nums"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {exam.questions.map((q, idx) => {
                      const ans = (answers[q.id] || '').trim();
                      return (
                        <option key={q.id} value={idx}>
                          Câu {q.number} / {exam.questions.length}
                          {ans ? ` · ${ans}` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="button"
                    disabled={qIndex >= exam.questions.length - 1}
                    onClick={() => selectQuestionRow(Math.min(exam.questions.length - 1, qIndex + 1))}
                    className="w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-35 hover:opacity-80 cursor-pointer"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                    aria-label="Câu tiếp theo"
                  >
                    ›
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="btn-report-question"
                    onClick={() => setReportModalOpen(true)}
                    title={`Báo lỗi Câu ${currentQuestion?.number || qIndex + 1}`}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-semibold hover:opacity-85 cursor-pointer"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--card)',
                      color: 'var(--text3)',
                    }}
                  >
                    <Flag className="w-3 h-3" />
                    <span className="hidden sm:inline">Báo lỗi</span>
                  </button>
                  <span
                    className="text-[11px] font-semibold tabular-nums"
                    style={{ color: 'var(--text3)' }}
                  >
                    Đã làm <strong style={{ color: 'var(--accent-text)' }}>{answeredCount}</strong>/{exam.questions.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Main 1-on-1 Dialogue Feed */}
            {mode === 'mock' ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
                <GraduationCap className="w-8 h-8 opacity-50" />
                <p className="font-semibold" style={{ color: 'var(--text2)' }}>
                  Đang ở chế độ Thi Thử chuẩn phòng thi
                </p>
                <p>Chọn đáp án trực tiếp trên đề bên trái. Nộp bài xong để chữa từng câu cùng Cô My nhé!</p>
              </div>
            ) : (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-3 space-y-2.5">
                  {/* Tier 1 — Instant Static Vietnamese Explanation (0đ API) + Tier 2 Ask Cô My */}
                  {(() => {
                    const userChoice = (answers[currentQuestion.id] || '').trim();
                    const showTier1 = mode === 'review' || Boolean(userChoice);
                    if (!showTier1) return null;
                    const questionOrder = Math.max(
                      1,
                      exam.questions.findIndex((q) => q.id === currentQuestion.id) + 1
                    );
                    const explGate = canViewStaticExplanation(activePlanTier, questionOrder, {
                      isCustomExam,
                    });
                    const staticExpl = explGate.allowed
                      ? getStaticQuestionExplanation(exam.id, currentQuestion)
                      : null;
                    const hasKey =
                      currentQuestion.hasAnswerKey !== false &&
                      Boolean((currentQuestion.correctAnswer || '').trim());
                    const isCorrectChoice =
                      hasKey &&
                      userChoice.toUpperCase() === currentQuestion.correctAnswer.trim().toUpperCase();
                    const canRevealAnswerBadge = hasKey && (explGate.allowed || mode === 'review');

                    return (
                      <div
                        data-testid="tier1-static-explanation-card"
                        data-expl-rev={staticExplRevision}
                        className="rounded-2xl border p-3.5 space-y-2 text-xs"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: canRevealAnswerBadge
                            ? isCorrectChoice
                              ? 'rgba(22,163,74,0.35)'
                              : 'rgba(220,38,38,0.3)'
                            : 'var(--border)',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Giải nhanh · Câu {currentQuestion.number}
                            </span>
                            {canRevealAnswerBadge && (
                              <span
                                className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                                style={{
                                  backgroundColor: isCorrectChoice
                                    ? 'rgba(22,163,74,0.12)'
                                    : 'rgba(220,38,38,0.1)',
                                  color: isCorrectChoice ? '#15803D' : '#B91C1C',
                                }}
                              >
                                Đáp án: {currentQuestion.correctAnswer}
                                {userChoice ? ` · Bạn chọn: ${userChoice}` : ''}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            data-testid="btn-tier2-ask-co-my"
                            disabled={thinking}
                            onClick={() =>
                              void requestTeacherTurn({
                                trigger: mode === 'review' ? 'review' : 'student_ask',
                                question: currentQuestion,
                                userAnswer: userChoice || undefined,
                                studentMessage: `Giải thích chi tiết giúp mình Câu ${currentQuestion.number} và chỉ rõ bẫy cần tránh nhé!`,
                                replaceAnnotations: true,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            <Sparkles className="w-3 h-3" />
                            Hỏi sâu thêm Cô My
                          </button>
                        </div>

                        {!explGate.allowed ? (
                          <div
                            data-testid="free-explanation-gate"
                            className="flex flex-col items-center justify-center p-3.5 text-center gap-2 rounded-xl border"
                            style={{
                              backgroundColor: 'var(--card)',
                              borderColor: 'var(--border2)',
                            }}
                          >
                            <div
                              className="inline-flex items-center gap-1.5 text-xs font-bold"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              <Lock className="w-3.5 h-3.5" />
                              Lời giải chi tiết từ câu {explGate.freePreviewLimit + 1}
                            </div>
                            <p
                              className="text-[11px] leading-snug max-w-[260px]"
                              style={{ color: 'var(--text2)' }}
                            >
                              Nâng cấp gói <strong>Tự Học (149k/năm)</strong> hoặc <strong>Gia Sư Pro</strong> để mở đủ 200/200 câu giải thích &amp; bẫy đề.
                            </p>
                            <Link
                              href="/bang-gia"
                              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white hover:opacity-90"
                              style={{ backgroundColor: 'var(--accent)' }}
                            >
                              Xem gói nâng cấp →
                            </Link>
                          </div>
                        ) : staticExpl ? (
                          <div className="space-y-1.5 leading-relaxed" style={{ color: 'var(--text)' }}>
                            <p>{staticExpl.explanationVi}</p>
                            {(staticExpl.theoryTitle || staticExpl.theoryFormula) && (
                              <div
                                data-testid="tier1-grammar-rule"
                                className="px-2.5 py-1.5 rounded-lg border text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  borderColor: 'var(--border)',
                                  color: 'var(--accent-text)',
                                }}
                              >
                                {staticExpl.theoryTitle && (
                                  <span className="font-bold">Ngữ pháp: {staticExpl.theoryTitle}</span>
                                )}
                                {staticExpl.theoryFormula && (
                                  <code className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-black/5">
                                    {staticExpl.theoryFormula}
                                  </code>
                                )}
                              </div>
                            )}
                            {staticExpl.evidenceQuote && (
                              <div
                                className="px-2.5 py-1.5 rounded-lg border text-[11px] italic"
                                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                              >
                                Dẫn chứng: &ldquo;{staticExpl.evidenceQuote}&rdquo;
                              </div>
                            )}
                            {staticExpl.trapNoteVi && (
                              <div
                                className="px-2.5 py-1.5 rounded-lg text-[11px] flex items-start gap-1.5"
                                style={{ backgroundColor: 'rgba(245,158,11,0.1)', color: 'var(--text)' }}
                              >
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                                <span>
                                  <strong className="text-amber-700">Bẫy hay gặp:</strong> {staticExpl.trapNoteVi}
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                            {hasKey
                              ? `Đáp án chuẩn của Câu ${currentQuestion.number} là ${currentQuestion.correctAnswer}. Nếu vẫn còn băn khoăn, bấm "Hỏi sâu thêm Cô My" ở góc trên để cô phân tích cặn kẽ.`
                              : `Bấm "Hỏi sâu thêm Cô My" để cô soi ngữ cảnh và chốt đáp án chi tiết cho Câu ${currentQuestion.number}.`}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {chatMessages.map((msg) => {
                    const isStructuredBoard =
                      msg.role === 'teacher' && isStructuredWhiteboardMessage(msg.text);
                    return (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'student' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={
                          isStructuredBoard
                            ? 'w-full text-sm leading-relaxed'
                            : 'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed'
                        }
                        style={
                          isStructuredBoard
                            ? { color: 'var(--text)' }
                            : {
                                backgroundColor: msg.role === 'student' ? 'var(--accent)' : 'var(--bg)',
                                color: msg.role === 'student' ? '#fff' : 'var(--text)',
                                border: msg.role === 'student' ? 'none' : '1px solid var(--border)',
                              }
                        }
                      >
                        <div className="break-words">{renderRichChatText(msg.text)}</div>
                        {msg.role === 'teacher' && (msg.spokenText || voicePlayingMsgId === msg.id || voiceLoadingMsgId === msg.id || msg.latencyMs) ? (
                          <div className="mt-2 pt-1.5 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                            {msg.spokenText || voicePlayingMsgId === msg.id || voiceLoadingMsgId === msg.id ? (
                              <button
                                type="button"
                                onClick={() =>
                                  voicePlayingMsgId === msg.id || voiceLoadingMsgId === msg.id
                                    ? stopTutorVoice()
                                    : msg.spokenText && void playTutorVoice(msg.id, msg.spokenText)
                                }
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85 transition-colors"
                                style={{
                                  borderColor: voicePlayingMsgId === msg.id ? 'var(--accent)' : 'var(--border)',
                                  backgroundColor: voicePlayingMsgId === msg.id ? 'var(--accent)' : 'var(--card)',
                                  color: voicePlayingMsgId === msg.id ? '#fff' : 'var(--text2)',
                                }}
                                title="Nghe lời cô My giảng trực tiếp (không đọc lại bảng ghi)"
                              >
                                {voiceLoadingMsgId === msg.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : voicePlayingMsgId === msg.id ? (
                                  <Square className="w-2.5 h-2.5 fill-current" />
                                ) : (
                                  <Volume2 className="w-3 h-3" />
                                )}
                                {voicePlayingMsgId === msg.id
                                  ? 'Đang giảng · Dừng'
                                  : voiceLoadingMsgId === msg.id
                                    ? 'Đang vào giọng...'
                                    : 'Nghe cô giảng'}
                              </button>
                            ) : (
                              <span />
                            )}
                            {msg.latencyMs ? (
                              <span className="text-[10px] tabular-nums" style={{ color: 'var(--text3)' }}>
                                {msg.latencyMs < 1000 ? `${msg.latencyMs}ms` : `${(msg.latencyMs / 1000).toFixed(1)}s`}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    );
                  })}

                  {/* Theory Formula Card right inside Chat */}
                  {theoryCard && (
                    <div
                      className="rounded-2xl border p-3 space-y-1"
                      style={{
                        borderColor: 'rgba(59,130,246,0.35)',
                        backgroundColor: 'rgba(59,130,246,0.06)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: '#2563EB' }}>
                          <Lightbulb className="w-3.5 h-3.5" />
                          {theoryCard.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTheoryCard(null)}
                          className="p-0.5 rounded hover:opacity-75 cursor-pointer"
                          aria-label="Đóng thẻ lý thuyết"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs font-mono font-semibold whitespace-pre-line">
                        {theoryCard.formula}
                      </p>
                      {theoryCard.example && (
                        <p className="text-[11px] italic" style={{ color: 'var(--text3)' }}>
                          VD: {theoryCard.example}
                        </p>
                      )}
                    </div>
                  )}

                  {thinking && (
                    <div className="flex justify-start">
                      <div
                        className="rounded-2xl px-3.5 py-2 text-xs border inline-flex items-center gap-2"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
                      >
                        <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: persona.accentColor }} />
                        <span>Đang xem câu hỏi...</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick Chips + Text/Mic Input */}
                <div
                  className="px-3 pb-3 pt-2 border-t space-y-2 shrink-0"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-x pr-6 pb-0.5">
                    {activeReplyChips.slice(0, 3).map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        data-testid="tutor-quick-prompt-chip"
                        disabled={thinking}
                        onClick={() => handleSendStudentChat(chip)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border hover:opacity-85 transition-opacity disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--card)',
                          color: 'var(--text2)',
                        }}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendStudentChat();
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <button
                      type="button"
                      onClick={handleVoiceMicInput}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 cursor-pointer"
                      style={{
                        borderColor: listeningMic ? '#DC2626' : 'var(--border)',
                        backgroundColor: listeningMic ? 'rgba(220,38,38,0.12)' : 'var(--card)',
                        color: listeningMic ? '#DC2626' : persona.accentColor,
                      }}
                      title="Nhập câu hỏi bằng Micro"
                      aria-label="Nhập câu hỏi bằng Micro"
                    >
                      {listeningMic ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                    <input
                      ref={chatInputRef}
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={`Hỏi Cô My về câu ${currentQuestion.number}...`}
                      className="flex-1 h-9 px-3 rounded-xl border text-xs outline-none"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--card)',
                        color: 'var(--text)',
                      }}
                    />
                    {thinking ? (
                      <button
                        type="button"
                        onClick={() => {
                          tutorAbortRef.current?.abort();
                          stopTutorVoice();
                          setThinking(false);
                          setAvatarEmotion('idle');
                        }}
                        className="h-9 w-9 rounded-xl border shrink-0 inline-flex items-center justify-center cursor-pointer hover:opacity-85"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--card)',
                          color: 'var(--red-text)',
                        }}
                        title="Dừng trả lời"
                        aria-label="Dừng trả lời"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!chatInput.trim()}
                        className="h-9 w-9 rounded-xl text-white disabled:opacity-45 shrink-0 inline-flex items-center justify-center cursor-pointer"
                        style={{ backgroundColor: persona.accentColor }}
                        aria-label="Gửi tin nhắn"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </form>
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Word Lookup Popover on Double-Click */}
      {lookupCtx && (
        <WordLookupPopover
          word={lookupCtx.word}
          contextSentence={lookupCtx.sentence}
          onClose={() => setLookupCtx(null)}
        />
      )}

      {/* Modals */}
      {pendingDraft && mode !== 'review' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Khôi phục bài làm dở"
            data-testid="exam-draft-resume-modal"
            className="w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-1.5">
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <Save className="w-3.5 h-3.5" />
                Phát hiện bài làm dở tự động lưu
              </span>
              <h2 className="font-serif-display text-lg font-bold leading-snug">
                Tiếp tục từ Câu {exam.questions[Math.min(pendingDraft.qIndex, Math.max(0, exam.questions.length - 1))]?.number || pendingDraft.qIndex + 1}?
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                Bạn đã làm <strong>{pendingDraft.answeredCount}/{exam.questions.length} câu</strong> (còn{' '}
                <strong>{formatClock(pendingDraft.remainingSec)}</strong>). Toàn bộ đáp án đã chọn vẫn được giữ nguyên.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                data-testid="btn-resume-exam-draft"
                onClick={handleResumeDraft}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-92"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Tiếp tục làm bài ({pendingDraft.answeredCount} câu)
              </button>
              <button
                type="button"
                data-testid="btn-discard-exam-draft"
                onClick={handleDiscardDraft}
                className="py-2.5 px-4 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Làm lại từ đầu
              </button>
            </div>
          </div>
        </div>
      )}

      {reportModalOpen && currentQuestion && (
        <QuestionReportModal
          examId={exam.id}
          examTitle={exam.title}
          questionId={currentQuestion.id}
          questionNumber={currentQuestion.number}
          onClose={() => setReportModalOpen(false)}
          onSubmitted={(qNum) => {
            setReportModalOpen(false);
            showToast(`Cảm ơn bạn! Đã ghi nhận báo lỗi cho Câu ${qNum}.`, 'success');
          }}
        />
      )}

      {showWarmupModal && (
        <ExamWarmupModal exam={exam} onClose={() => setShowWarmupModal(false)} />
      )}

      <TeacherControlPanel
        open={showSettingsModal}
        settings={teacherSettings}
        onChange={updateTeacherSettings}
        onClose={() => setShowSettingsModal(false)}
      />

      <AntigravityConnectionModal
        open={showConnectModal}
        settings={teacherSettings}
        geminiApiKey={geminiApiKey}
        status={connStatus}
        onStatusUpdate={setConnStatus}
        onChangeSettings={updateTeacherSettings}
        onClose={() => setShowConnectModal(false)}
      />

      {mode === 'mock' && (
        <div
          className="fixed bottom-4 right-4 z-30 rounded-full border px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 shadow-sm"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text3)' }}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          Chế độ Thi Thử chuẩn
        </div>
      )}
    </div>
  );
}
