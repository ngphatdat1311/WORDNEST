'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  FileText,
  Flag,
  GraduationCap,
  Lightbulb,
  ListChecks,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  PanelLeft,
  PanelLeftClose,
  Send,
  Settings2,
  Sparkles,
  Square,
  Strikethrough,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  BilingualVoicePlayer,
  stripSpeechMarkup,
  warmupTutorVoice,
} from '@/lib/bilingual-speech';
import { isLeechWord } from '@/lib/srs';
import {
  buildOfflineTeachingActions,
  gradeExamAttempt,
  isQuestionAnswerCorrect,
  SKILL_TAG_LABELS_VI,
  TEACHER_PERSONAS,
} from '@/lib/exam-catalog';
import {
  extractPlainTextFromLatex,
  generateLatexFromExamPaper,
} from '@/lib/latex-exam';
import {
  updateCustomPdfLatex,
  updateCustomPdfOcrText,
} from '@/lib/pdf-exam-storage';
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
import { AntigravityConnectionModal } from './AntigravityConnectionModal';
import {
  PdfExamViewer,
  type PdfExamViewerHandle,
  type PdfExtractedInfo,
  type PdfTeacherFocus,
} from './PdfExamViewer';
import { EducatorPortraitSvg, TeacherAvatar } from './TeacherAvatar';
import { TeacherControlPanel } from './TeacherControlPanel';
import { WordPaperEditor } from './WordPaperEditor';

interface ExamStudioProps {
  exam: ExamPaper;
  initialMode: 'tutor' | 'mock';
  initialQuestionId?: string;
  onBack: () => void;
}

const DEFAULT_STARTER_CHIPS = [
  'Thầy ơi câu này nên bắt đầu soi từ đâu?',
  'Câu này có bẫy gì không thầy?',
  'Chốt đáp án & giải thích ngắn giúp mình',
];

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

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
          label: a.label || 'Thầy Huy · Dẫn chứng',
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
          label: 'Thầy Huy · Chú ý bẫy',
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

export function ExamStudio({ exam, initialMode, initialQuestionId, onBack }: ExamStudioProps) {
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

  // Compact persistent Learner Profile fed to Thầy Huy so he remembers student weaknesses & FSRS leeches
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

  // Expanded / Fullscreen workspace (hide sidebar automatically)
  const [expandedWorkspace, setExpandedWorkspace] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Resizable desktop split divider (Left Paper width %, default 58%)
  const [paperWidthPct, setPaperWidthPct] = useState(58);
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Paper mode: Word (LaTeX typeset) vs Original PDF
  const initialLatex = useMemo(() => {
    if (exam.latexSource && exam.latexSource.trim().length > 20) return exam.latexSource;
    if (!exam.isCustomPdf) return generateLatexFromExamPaper(exam);
    return '';
  }, [exam]);

  const [latexSource, setLatexSource] = useState<string>(initialLatex);
  const [paperMode, setPaperMode] = useState<'word' | 'pdf'>(() =>
    initialLatex ? 'word' : 'pdf'
  );
  const [typesettingLatex, setTypesettingLatex] = useState(false);

  const [mode, setMode] = useState<ExamMode>(initialMode);
  const [qIndex, setQIndex] = useState(() => {
    if (!initialQuestionId) return 0;
    const found = exam.questions.findIndex((q) => q.id === initialQuestionId);
    return found >= 0 ? found : 0;
  });
  const [mobilePane, setMobilePane] = useState<'paper' | 'sheet'>('paper');
  const [rightFocus, setRightFocus] = useState<'balanced' | 'chat'>('balanced');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [userStruckOpts, setUserStruckOpts] = useState<Record<string, boolean>>({});
  const [strikeToolActive, setStrikeToolActive] = useState(false);

  // Word & PDF annotations (both fed live into Thầy Huy's desk awareness!)
  const pdfViewerRef = useRef<PdfExamViewerHandle | null>(null);
  const [pdfInfo, setPdfInfo] = useState<PdfExtractedInfo | null>(null);
  const [ocrPagesText, setOcrPagesText] = useState<Record<number, string>>(
    () => exam.ocrPagesText || {}
  );
  const [scanningPage, setScanningPage] = useState<number | null>(null);
  const [activePdfPage, setActivePdfPage] = useState<number>(1);
  const [pdfTeacherMarks, setPdfTeacherMarks] = useState<PdfTeacherFocus[]>([]);
  const [studentHighlights, setStudentHighlights] = useState<StudentPdfHighlight[]>([]);
  const [wordAnnotations, setWordAnnotations] = useState<WordPaperAnnotation[]>([]);
  const [lookupCtx, setLookupCtx] = useState<{ word: string; sentence: string } | null>(null);
  const recentActionsRef = useRef<string[]>([]);
  const questionCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const gapInputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const pushStudentAction = useCallback((desc: string) => {
    const clean = desc.trim();
    if (!clean) return;
    recentActionsRef.current = [...recentActionsRef.current.slice(-7), clean];
  }, []);

  // Timer
  const [remainingSec, setRemainingSec] = useState(exam.durationMin * 60);
  const startedAtRef = useRef<number>(0);
  const submittedRef = useRef(false);

  // Grading / Review state
  const [attemptResult, setAttemptResult] = useState<{
    summary: ExamAttemptSummary;
    perQuestionCorrect: Record<string, boolean>;
  } | null>(null);
  const [vocabImported, setVocabImported] = useState(false);

  // Live AI Teacher state (Thầy Huy 1-1)
  const persona = TEACHER_PERSONAS.minh;
  const [annotations, setAnnotations] = useState<PaperAnnotation[]>([]);
  const [theoryCard, setTheoryCard] = useState<ActiveTheoryCard | null>(null);
  const [activeAnchorId, setActiveAnchorId] = useState<string | null>(null);
  const [avatarEmotion, setAvatarEmotion] = useState<AvatarEmotion>('encouraging');
  const [mouthLevel, setMouthLevel] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [captionText, setCaptionText] = useState(() => stripSpeechMarkup(persona.greetingVi));
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<TutorChatMessage[]>(() =>
    initialMode === 'tutor'
      ? [
          {
            id: 'greet',
            role: 'teacher',
            text: stripSpeechMarkup(persona.greetingVi),
            spokenText: persona.greetingVi,
            replyChips: DEFAULT_STARTER_CHIPS,
            proactive: true,
            createdAt: new Date().toISOString(),
          },
        ]
      : []
  );

  // Modals & Connection & Mic
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connStatus, setConnStatus] = useState<TutorConnectionStatus | null>(null);
  const [listeningMic, setListeningMic] = useState(false);

  const voicePlayerRef = useRef<BilingualVoicePlayer | null>(null);
  const tutorAbortRef = useRef<AbortController | null>(null);
  const typesetAbortRef = useRef<AbortController | null>(null);
  const scanAbortRef = useRef<AbortController | null>(null);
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

  // Group questions neatly by Part for crystal-clear Answer Sheet scanning
  const groupedQuestions = useMemo(() => {
    const groups: Array<{ partLabel: string; items: Array<{ q: ExamQuestion; idx: number }> }> = [];
    for (let idx = 0; idx < exam.questions.length; idx++) {
      const q = exam.questions[idx];
      const label = exam.isCustomPdf
        ? `Phiếu trả lời (${exam.questions[0]?.number}–${exam.questions[exam.questions.length - 1]?.number})`
        : q.partLabel;
      const last = groups[groups.length - 1];
      if (last && last.partLabel === label) {
        last.items.push({ q, idx });
      } else {
        groups.push({ partLabel: label, items: [{ q, idx }] });
      }
    }
    return groups;
  }, [exam.questions, exam.isCustomPdf]);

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

  // Cleanup voice (including AudioContext!), STT/MediaRecorder, fetches, and fullscreen on unmount
  useEffect(() => {
    mountedRef.current = true;
    startedAtRef.current = Date.now();
    const player = new BilingualVoicePlayer();
    voicePlayerRef.current = player;
    return () => {
      mountedRef.current = false;
      player.dispose();
      tutorAbortRef.current?.abort();
      typesetAbortRef.current?.abort();
      scanAbortRef.current?.abort();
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

  // Silent initial connection check + Edge Neural TTS WebSocket warm-up for instant first speech
  useEffect(() => {
    if (teacherSettings.voiceEnabled) {
      warmupTutorVoice();
    }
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
  }, [geminiApiKey, teacherSettings.localEndpoint, teacherSettings.voiceEnabled]);

  const stopSpeaking = useCallback(() => {
    voicePlayerRef.current?.stop();
    setSpeaking(false);
    setMouthLevel(0);
  }, []);

  const speakUtterance = useCallback(
    (rawMarkup: string, forceVoice = false) => {
      if (!rawMarkup.trim()) return;
      if (!forceVoice && !teacherSettings.voiceEnabled) return;
      void voicePlayerRef.current?.speak(rawMarkup, {
        persona: 'minh',
        voiceId: teacherSettings.voiceId || 'namminh_vi',
        vieneuVoice: teacherSettings.vieneuVoice || 'Adam',
        rate: teacherSettings.voiceRate,
        onMouthLevel: (lvl) => {
          if (mountedRef.current) setMouthLevel(lvl);
        },
        onSpeakingChange: (isSpk) => {
          if (mountedRef.current) setSpeaking(isSpk);
        },
      });
    },
    [
      teacherSettings.voiceEnabled,
      teacherSettings.voiceId,
      teacherSettings.vieneuVoice,
      teacherSettings.voiceRate,
    ]
  );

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

  // Execute TeachingActions onto Paper (Word/PDF) + Answer Sheet + Single-Voice Speech
  const autoAnnotate = teacherSettings.autoAnnotate;
  const applyTeachingActions = useCallback(
    (
      actions: TeachingAction[],
      opts: { allowVoice: boolean; replaceAnnotations?: boolean; question?: ExamQuestion }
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
      if (parsed.movedAnchor) setActiveAnchorId(parsed.movedAnchor);
      if (parsed.nextEmotion) setAvatarEmotion(parsed.nextEmotion);

      if (parsed.fullSpeech) {
        setCaptionText(stripSpeechMarkup(parsed.fullSpeech));
        if (opts.allowVoice) {
          speakUtterance(parsed.fullSpeech);
        }
      }
    },
    [autoAnnotate, speakUtterance, setTheoryCard]
  );

  // Genuine 1-on-1 AI Teacher conversation (hits real AI whenever available!)
  const requestTeacherTurn = useCallback(
    async (params: {
      trigger: 'proactive_enter' | 'proactive_stuck' | 'after_answer' | 'student_ask' | 'review';
      question: ExamQuestion;
      userAnswer?: string;
      studentMessage?: string;
      allowVoice: boolean;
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
        });
        if (instant.actions.length === 0) return;

        applyTeachingActions(instant.actions, {
          allowVoice: params.allowVoice,
          replaceAnnotations: params.replaceAnnotations,
          question: params.question,
        });
        const display = stripSpeechMarkup(instant.summaryText);
        if (params.recordInChat && display) {
          setChatMessages((prev) => [
            ...prev,
            {
              id: `t_${Date.now()}`,
              role: 'teacher',
              text: display,
              spokenText: instant.summaryText,
              replyChips: instant.replyChips,
              provider: 'instant-coach',
              latencyMs: 1,
              proactive: params.trigger.startsWith('proactive'),
              createdAt: new Date().toISOString(),
            },
          ]);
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
        const latexPlainText = latexSource ? extractPlainTextFromLatex(latexSource).slice(0, 7200) : '';
        const pageText =
          ocrPagesText[currentPageNum] ||
          pdfInfo?.pagesText?.[currentPageNum] ||
          latexPlainText ||
          '';
        const shouldCaptureScan = Boolean(
          paperMode === 'pdf' && (exam.isCustomPdf || pdfInfo?.isScanned) && pageText.length < 45
        );
        const pageImageBase64 = shouldCaptureScan
          ? pdfViewerRef.current?.capturePageImage(currentPageNum) || undefined
          : undefined;
        const studentWorkspace = buildStudentWorkspaceSnapshot(params.question, currentPageNum);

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
            chatHistory: chatMessagesRef.current.slice(-8).map((m) => ({ role: m.role, text: m.text })),
            pdfPageNumber: currentPageNum,
            pdfPageText: pageText || undefined,
            pdfPageImageBase64: pageImageBase64,
            studentWorkspace,
            learnerProfile,
            customExamContext: exam.isCustomPdf
              ? {
                  title: exam.title,
                  track: exam.track,
                  questionNumber: params.question.number,
                  questionType: params.question.type,
                  correctAnswer: params.question.correctAnswer,
                  isScanned: Boolean(pdfInfo?.isScanned || exam.pdfIsScanned),
                }
              : undefined,
          }),
        });

        if (!mountedRef.current || controller.signal.aborted) return;

        const contentType = (res.headers.get('content-type') || '').toLowerCase();

        // Real-time NDJSON streaming path: live text deltas + clause-by-clause TTS!
        if (res.ok && contentType.includes('application/x-ndjson') && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let ndBuf = '';
          let streamMsgId: string | null = null;
          let streamedText = '';
          let voiceStreamToken: number | null = null;
          let finalData: {
            actions?: TeachingAction[];
            summaryText?: string;
            replyChips?: string[];
            provider?: string;
            latencyMs?: number;
          } | null = null;

          const ensureVoiceStream = () => {
            if (!params.allowVoice || !teacherSettings.voiceEnabled) return null;
            if (voiceStreamToken === null && voicePlayerRef.current) {
              voiceStreamToken = voicePlayerRef.current.beginStream({
                persona: 'minh',
                voiceId: teacherSettings.voiceId || 'namminh_vi',
                vieneuVoice: teacherSettings.vieneuVoice || 'Adam',
                rate: teacherSettings.voiceRate,
                onMouthLevel: (lvl) => {
                  if (mountedRef.current) setMouthLevel(lvl);
                },
                onSpeakingChange: (isSpk) => {
                  if (mountedRef.current) setSpeaking(isSpk);
                },
              });
            }
            return voiceStreamToken;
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

            if (ev.type === 'delta' && typeof ev.text === 'string' && ev.text) {
              streamedText += ev.text;
              setThinking(false);
              setAvatarEmotion('explaining');
              setCaptionText(streamedText);
              if (params.recordInChat) {
                if (!streamMsgId) {
                  streamMsgId = `t_${Date.now()}`;
                  const createdId = streamMsgId;
                  const snapshot = streamedText;
                  setChatMessages((prev) => [
                    ...prev,
                    {
                      id: createdId,
                      role: 'teacher',
                      text: snapshot,
                      spokenText: snapshot,
                      replyChips: DEFAULT_STARTER_CHIPS,
                      proactive: params.trigger.startsWith('proactive'),
                      createdAt: new Date().toISOString(),
                    },
                  ]);
                } else {
                  const targetId = streamMsgId;
                  const snapshot = streamedText;
                  setChatMessages((prev) =>
                    prev.map((m) =>
                      m.id === targetId ? { ...m, text: snapshot, spokenText: snapshot } : m
                    )
                  );
                }
              }
            } else if (ev.type === 'clause' && typeof ev.text === 'string' && ev.text.trim()) {
              const tok = ensureVoiceStream();
              if (tok !== null) {
                voicePlayerRef.current?.enqueueClause(ev.text, tok);
              }
            } else if (ev.type === 'done') {
              finalData = {
                actions: Array.isArray(ev.actions) ? (ev.actions as TeachingAction[]) : [],
                summaryText: typeof ev.summaryText === 'string' ? ev.summaryText : '',
                replyChips: Array.isArray(ev.replyChips) ? (ev.replyChips as string[]) : [],
                provider: typeof ev.provider === 'string' ? ev.provider : undefined,
                latencyMs: typeof ev.latencyMs === 'number' ? ev.latencyMs : undefined,
              };
            }
          };

          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              ndBuf += decoder.decode(value, { stream: true });
              const lines = ndBuf.split(/\r?\n/);
              ndBuf = lines.pop() || '';
              for (const line of lines) processNdLine(line);
            }
            if (ndBuf.trim()) processNdLine(ndBuf);
          } finally {
            if (voiceStreamToken !== null) {
              voicePlayerRef.current?.endStream(voiceStreamToken);
            }
          }

          if (!mountedRef.current || controller.signal.aborted) return;

          const donePayload = finalData as {
            actions?: TeachingAction[];
            summaryText?: string;
            replyChips?: string[];
            provider?: string;
            latencyMs?: number;
          } | null;
          const finalActions = donePayload?.actions || [];
          if (finalActions.length > 0) {
            applyTeachingActions(finalActions, {
              allowVoice: params.allowVoice && voiceStreamToken === null,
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
            .join(' ');
          const display = stripSpeechMarkup(spokenJoin || donePayload?.summaryText || streamedText);
          const finalChips =
            Array.isArray(donePayload?.replyChips) && donePayload.replyChips.length > 0
              ? donePayload.replyChips
              : DEFAULT_STARTER_CHIPS;

          if (params.recordInChat && display) {
            if (streamMsgId) {
              const targetId = streamMsgId;
              setChatMessages((prev) =>
                prev.map((m) =>
                  m.id === targetId
                    ? {
                        ...m,
                        text: display,
                        spokenText: spokenJoin || display,
                        replyChips: finalChips,
                        provider: donePayload?.provider,
                        latencyMs: donePayload?.latencyMs,
                      }
                    : m
                )
              );
            } else {
              setChatMessages((prev) => [
                ...prev,
                {
                  id: `t_${Date.now()}`,
                  role: 'teacher',
                  text: display,
                  spokenText: spokenJoin || display,
                  replyChips: finalChips,
                  provider: donePayload?.provider,
                  latencyMs: donePayload?.latencyMs,
                  proactive: params.trigger.startsWith('proactive'),
                  createdAt: new Date().toISOString(),
                },
              ]);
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
          showToast(data?.error || 'Thầy Huy tạm thời bận, bạn thử lại nhé.', 'error');
          setAvatarEmotion('idle');
          return;
        }

        if (data.actions.length === 0) {
          setAvatarEmotion('idle');
          return;
        }

        applyTeachingActions(data.actions, {
          allowVoice: params.allowVoice,
          replaceAnnotations: params.replaceAnnotations,
          question: params.question,
        });

        const spokenJoin = data.actions
          .filter((a): a is Extract<TeachingAction, { type: 'speak' }> => a.type === 'speak')
          .map((a) => a.text)
          .join(' ');
        const display = stripSpeechMarkup(spokenJoin || data.summaryText || '');

        if (params.recordInChat && display) {
          setChatMessages((prev) => [
            ...prev,
            {
              id: `t_${Date.now()}`,
              role: 'teacher',
              text: display,
              spokenText: spokenJoin || display,
              replyChips:
                Array.isArray(data.replyChips) && data.replyChips.length > 0
                  ? data.replyChips
                  : DEFAULT_STARTER_CHIPS,
              provider: data.provider,
              latencyMs: data.latencyMs,
              proactive: params.trigger.startsWith('proactive'),
              createdAt: new Date().toISOString(),
            },
          ]);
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
      exam.isCustomPdf,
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
      teacherSettings.voiceId,
      teacherSettings.vieneuVoice,
      teacherSettings.voiceRate,
      learnerProfile,
      activePdfPage,
      ocrPagesText,
      pdfInfo,
      latexSource,
      paperMode,
      buildStudentWorkspaceSnapshot,
      applyTeachingActions,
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
        const msg = `Ê chuẩn bài luôn! Đoạn "${ann.text.slice(0, 55)}" bạn vừa đánh dấu chính là chìa khóa chốt câu ${currentQuestion.number} đó — bạn chốt đáp án luôn được rồi nha!`;
        setCaptionText(msg);
        setAvatarEmotion('celebrating');
        if (teacherSettings.companionLevel === 'active') speakUtterance(msg);
        return;
      }
      if (currentQuestion && phrasesOverlap(ann.text, currentQuestion.trapQuote)) {
        const msg = `Khoan đã nha! Cụm "${ann.text.slice(0, 55)}" bạn vừa đánh dấu là chỗ đề hay gài bẫy ở câu ${currentQuestion.number} đó — nhìn kỹ vế sau đi!`;
        setCaptionText(msg);
        setAvatarEmotion('thinking');
        if (teacherSettings.companionLevel === 'active') speakUtterance(msg);
        return;
      }

      if (ann.note) {
        setCaptionText(
          `Mình thấy ghi chú "${ann.note.slice(0, 65)}" của bạn rồi nha! Muốn mình kiểm tra xem hướng suy luận đó đúng không thì hỏi thẳng mình nhé.`
        );
        setAvatarEmotion('encouraging');
      } else if (teacherSettings.companionLevel === 'active') {
        setCaptionText(
          `Mình thấy bạn vừa ${verb.toLowerCase()} "${ann.text.slice(0, 50)}" rồi đó — cần bàn thêm về đoạn này cứ nói mình nghe!`
        );
        setAvatarEmotion('listening');
      }
    },
    [mode, teacherSettings.companionLevel, currentQuestion, pushStudentAction, speakUtterance]
  );

  // Live Teacher reaction when user highlights on PDF original view
  const handlePdfHighlightCreated = useCallback(
    (hl: StudentPdfHighlight) => {
      const snippet = hl.text ? `"${hl.text.slice(0, 60)}"` : 'vùng trên bản scan';
      pushStudentAction(`Tô sáng ${snippet} ở Tr.${hl.page}`);
      if (mode === 'mock' || teacherSettings.companionLevel === 'silent') return;
      if (hl.text && currentQuestion && phrasesOverlap(hl.text, currentQuestion.evidenceQuote)) {
        const msg = `Chuẩn bài luôn! Cụm "${hl.text.slice(0, 55)}" bạn vừa tô đúng là dẫn chứng chốt câu ${currentQuestion.number} rồi!`;
        setCaptionText(msg);
        setAvatarEmotion('celebrating');
        if (teacherSettings.companionLevel === 'active') speakUtterance(msg);
      }
    },
    [mode, teacherSettings.companionLevel, currentQuestion, pushStudentAction, speakUtterance]
  );

  const handleAskTeacherSelection = useCallback(
    (payload: { page?: number; quote: string; note?: string }) => {
      if (mode === 'mock') {
        showToast('Đang ở chế độ Thi Thử chuẩn — nộp bài để trò chuyện cùng Thầy Huy nhé!', 'default');
        return;
      }
      stopSpeaking();
      const userPrompt = payload.note
        ? `Thầy ơi mình vừa đánh dấu đoạn "${payload.quote}" và ghi chú "${payload.note}". Theo thầy suy luận này ổn cho câu ${currentQuestion.number} không?`
        : `Thầy ơi mình vừa bôi đen đoạn "${payload.quote}" trên đề. Chỗ này liên quan sao tới câu ${currentQuestion.number} vậy thầy?`;

      pushStudentAction(`Hỏi thầy về "${payload.quote.slice(0, 45)}"`);
      // On mobile/tablet where Paper & Answer/Chat panes are tabbed, switch to chat pane so user sees Thầy Huy reply immediately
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
        allowVoice: teacherSettings.voiceEnabled,
        replaceAnnotations: true,
        recordInChat: true,
      });
    },
    [
      mode,
      currentQuestion,
      answers,
      teacherSettings.voiceEnabled,
      stopSpeaking,
      pushStudentAction,
      requestTeacherTurn,
      showToast,
    ]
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

      const res = await fetch('/api/exam-latex-typeset', {
        method: 'POST',
        headers,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]),
        body: JSON.stringify({
          title: exam.title,
          track: exam.track,
          pagesText,
          pageImages,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        latexSource?: string;
        note?: string;
        truncated?: boolean;
        processedPages?: number;
        totalPages?: number;
        error?: string;
      } | null;

      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok || !data?.latexSource) {
        showToast(data?.error || 'Không thể biên tập LaTeX lúc này.', 'error');
        return;
      }

      setLatexSource(data.latexSource);
      setPaperMode('word');
      if (exam.isCustomPdf) {
        await updateCustomPdfLatex(exam.id, data.latexSource);
      }
      if (!mountedRef.current) return;
      const truncNote =
        data.truncated || pageCount > 8
          ? ` (hiển thị ${data.processedPages || Math.min(8, pageCount)}/${pageCount} trang đầu — mở Bản gốc PDF để xem toàn bộ)`
          : '';
      showToast(
        (data.note || 'Đã biên tập xong đề thi chuẩn LaTeX — bạn thao tác như Word luôn nhé!') + truncNote,
        'success'
      );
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
    exam.id,
    exam.title,
    exam.track,
    exam.isCustomPdf,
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

  // AI OCR Scan for PDF original view
  const handleScanPdfPage = useCallback(
    async (pageNumber: number, imageBase64: string) => {
      scanAbortRef.current?.abort();
      const controller = new AbortController();
      scanAbortRef.current = controller;
      setScanningPage(pageNumber);
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
        if (cleanKey) headers['x-gemini-key'] = cleanKey;

        const res = await fetch('/api/exam-pdf-scan', {
          method: 'POST',
          headers,
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
          body: JSON.stringify({
            pageNumber,
            pageImageBase64: imageBase64,
            track: exam.track,
          }),
        });
        const data = (await res.json().catch(() => null)) as { text?: string; error?: string } | null;
        if (!mountedRef.current || controller.signal.aborted) return;
        if (!res.ok || !data?.text) {
          showToast(data?.error || 'Không thể quét trang scan lúc này.', 'error');
          return;
        }
        setOcrPagesText((prev) => ({ ...prev, [pageNumber]: data.text! }));
        if (exam.isCustomPdf) {
          await updateCustomPdfOcrText(exam.id, pageNumber, data.text);
        }
        if (mountedRef.current) showToast(`AI đã đọc xong Trang ${pageNumber}!`, 'success');
      } catch (err) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
        if (mountedRef.current) showToast('Lỗi kết nối khi quét PDF.', 'error');
      } finally {
        if (mountedRef.current && scanAbortRef.current === controller) {
          scanAbortRef.current = null;
          setScanningPage(null);
        }
      }
    },
    [exam.id, exam.isCustomPdf, exam.track, geminiApiKey, showToast]
  );

  // Submit & grade exam
  const handleSubmitExam = useCallback(
    (autoSubmitted = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      stopSpeaking();

      const elapsedSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const { summary, mistakes, perQuestionCorrect } = gradeExamAttempt({
        exam,
        answers,
        mode: initialMode,
        durationSec: elapsedSec,
      });

      recordExamAttempt(summary, mistakes);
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
          ? `Rồi hết giờ nha bạn! Bạn đạt ${summary.correctCount}/${summary.totalCount} (${summary.scoreLabel}). Bấm vào câu nào bị sai để mình chỉ thẳng chỗ bẫy trên đề nha!`
          : `Xong bài rồi đó bạn! Bạn đúng ${summary.correctCount}/${summary.totalCount} (${summary.scoreLabel}). Muốn mình mổ xẻ câu nào trước thì bấm thẳng vào câu đó ha!`
        : `Xong phiếu trả lời rồi nè (${summary.scoreLabel})! Bấm vào câu nào bạn muốn chữa để mình cùng phân tích trực tiếp trên đề nhé!`;

      setCaptionText(wrapMsg);
      setAvatarEmotion(hasKeyed && ratio >= 0.7 ? 'celebrating' : 'encouraging');
      setChatMessages((prev) => [
        ...prev,
        {
          id: `sum_${Date.now()}`,
          role: 'teacher',
          text: wrapMsg,
          spokenText: wrapMsg,
          replyChips: ['Chữa giúp mình các câu sai đi thầy', 'Mình hay dính bẫy dạng nào nhất?'],
          proactive: true,
          createdAt: new Date().toISOString(),
        },
      ]);
      if (teacherSettings.companionLevel !== 'silent') {
        speakUtterance(wrapMsg);
      }
    },
    [
      exam,
      answers,
      initialMode,
      recordExamAttempt,
      stopSpeaking,
      teacherSettings.companionLevel,
      speakUtterance,
    ]
  );

  const handleSubmitExamRef = useRef(handleSubmitExam);
  useEffect(() => {
    handleSubmitExamRef.current = handleSubmitExam;
  }, [handleSubmitExam]);

  // Drift-free countdown timer (never tears down interval when answers change; no side effects inside state updater)
  useEffect(() => {
    if (mode === 'review') return;
    const timer = setInterval(() => {
      setRemainingSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [mode]);

  // Auto-submit cleanly in an effect once mock exam reaches 00:00
  useEffect(() => {
    if (mode === 'mock' && remainingSec === 0 && !submittedRef.current) {
      handleSubmitExamRef.current(true);
    }
  }, [mode, remainingSec]);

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
        allowVoice: teacherSettings.companionLevel === 'active',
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
        if (teacherSettings.companionLevel === 'active') {
          void requestTeacherTurn({
            trigger: 'after_answer',
            question: q,
            userAnswer: val,
            allowVoice: true,
            replaceAnnotations: true,
            recordInChat: true,
          });
        } else if (teacherSettings.companionLevel === 'gentle' && changes === 3) {
          void requestTeacherTurn({
            trigger: 'proactive_stuck',
            question: q,
            userAnswer: val,
            allowVoice: false,
            replaceAnnotations: false,
            recordInChat: true,
          });
        }
      }
    },
    [mode, exam.isCustomPdf, teacherSettings.companionLevel, pushStudentAction, requestTeacherTurn]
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
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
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
    setPaperWidthPct(Math.max(42, Math.min(72, Math.round(pct * 10) / 10)));
  };

  const handleSplitPointerUp = () => {
    if (isResizingSplit) setIsResizingSplit(false);
  };

  const selectQuestionRow = (idx: number, opts?: { scrollSheet?: boolean }) => {
    const q = exam.questions[idx];
    if (!q) return;
    setQIndex(idx);
    setTheoryCard(null);
    setAnnotations([]);

    if (opts?.scrollSheet) {
      const card = questionCardRefs.current.get(q.id);
      card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    if (paperMode === 'pdf' && q.questionPage) {
      pdfViewerRef.current?.scrollToPage(
        mode === 'review' ? q.evidencePage || q.questionPage : q.questionPage
      );
    }

    if (mode === 'review' && !exam.isCustomPdf) {
      void requestTeacherTurn({
        trigger: 'review',
        question: q,
        userAnswer: answers[q.id],
        allowVoice: teacherSettings.voiceEnabled,
        replaceAnnotations: true,
        recordInChat: true,
      });
    }
  };

  const toggleOptionElimination = (q: ExamQuestion, optId: string, optLabel: string) => {
    if (mode === 'review') return;
    const key = `${q.id}_${optId}`;
    const nextVal = !userStruckOpts[key];
    setUserStruckOpts((prev) => ({ ...prev, [key]: nextVal }));
    pushStudentAction(
      nextVal
        ? `Gạch loại đáp án ${optLabel} ở Câu ${q.number}`
        : `Bỏ gạch loại đáp án ${optLabel} ở Câu ${q.number}`
    );
  };

  const handleSendStudentChat = (overrideText?: string) => {
    const text = (overrideText ?? chatInput).trim();
    if (!text) return;
    if (mode === 'mock') {
      showToast('Đang ở chế độ Thi Thử chuẩn — nộp bài để trò chuyện cùng Thầy Huy nhé!', 'default');
      return;
    }

    stopSpeaking();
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

    void requestTeacherTurn({
      trigger: mode === 'review' ? 'review' : 'student_ask',
      question: currentQuestion,
      userAnswer: answers[currentQuestion.id],
      studentMessage: text,
      allowVoice: teacherSettings.voiceEnabled,
      replaceAnnotations: true,
      recordInChat: true,
    });
  };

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

    stopSpeaking();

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
        showToast('Thiết bị hiện tại chưa hỗ trợ Micro — bạn gõ chat với Thầy Huy nhé!', 'default');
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
        showToast('Đang thu âm câu hỏi song ngữ Việt–Anh — bấm lại nút Micro để gửi cho Thầy Huy!', 'default');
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

  const isLowTime = mode !== 'review' && remainingSec <= 180;
  const teacherActive = mode !== 'mock' && teacherSettings.companionLevel !== 'silent';

  const statusDotColor =
    connStatus?.activeProvider === 'antigravity_local'
      ? '#16A34A'
      : connStatus?.activeProvider === 'local_openai' || connStatus?.activeProvider === 'gemini'
        ? '#2563EB'
        : '#D97706';

  const statusShortLabel =
    connStatus?.activeProvider === 'antigravity_local'
      ? 'Antigravity'
      : connStatus?.activeProvider === 'local_openai'
        ? 'Local AI'
        : connStatus?.activeProvider === 'gemini'
          ? 'Gemini'
          : 'Offline';

  const handleExtractedInfo = useCallback((info: PdfExtractedInfo) => {
    setPdfInfo(info);
  }, []);

  const handleActivePageChange = useCallback((page: number) => {
    setActivePdfPage(page);
  }, []);

  const totalDeskMarks = wordAnnotations.length + studentHighlights.length;
  const latestTeacherMsg = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i--) {
      if (chatMessages[i].role === 'teacher') return chatMessages[i];
    }
    return null;
  }, [chatMessages]);
  const activeReplyChips =
    latestTeacherMsg?.replyChips && latestTeacherMsg.replyChips.length > 0
      ? latestTeacherMsg.replyChips
      : DEFAULT_STARTER_CHIPS;

  return (
    <div
      className={
        expandedWorkspace
          ? 'fixed inset-0 z-40 flex flex-col gap-2.5 p-2.5 sm:p-3 overflow-hidden'
          : 'space-y-3'
      }
      style={expandedWorkspace ? { backgroundColor: 'var(--bg)' } : undefined}
    >
      {/* ═══ MINIMAL 1-LINE HEADER ═══ */}
      <div
        className="rounded-2xl border px-3 py-2 flex items-center justify-between gap-2.5 shrink-0"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
              }
              onBack();
            }}
            className="p-1.5 rounded-xl border hover:opacity-80 transition-opacity shrink-0 cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            aria-label="Quay lại danh sách đề"
            title="Quay lại kho đề"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span
            className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 hidden sm:inline-block"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            {exam.badge}
          </span>
          <h1 className="font-semibold text-sm truncate" title={exam.title}>
            {exam.title}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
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

          <button
            type="button"
            onClick={() => setExpandedWorkspace((v) => !v)}
            className="hidden lg:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border text-xs font-medium hover:opacity-85 transition-opacity cursor-pointer"
            style={{
              borderColor: expandedWorkspace ? 'var(--accent)' : 'var(--border)',
              backgroundColor: expandedWorkspace ? 'var(--accent-soft)' : 'var(--bg)',
              color: expandedWorkspace ? 'var(--accent)' : 'var(--text2)',
            }}
            title={expandedWorkspace ? 'Hiện lại thanh bên trái' : 'Ẩn thanh bên'}
          >
            {expandedWorkspace ? (
              <PanelLeft className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftClose className="w-3.5 h-3.5" />
            )}
            <span className="hidden xl:inline">
              {expandedWorkspace ? 'Hiện thanh bên' : 'Ẩn thanh bên'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border text-xs font-medium hover:opacity-85 transition-opacity cursor-pointer"
            style={{
              borderColor: isFullscreen ? 'var(--accent)' : 'var(--border)',
              backgroundColor: isFullscreen ? 'var(--accent-soft)' : 'var(--bg)',
              color: isFullscreen ? 'var(--accent)' : 'var(--text2)',
            }}
            title={isFullscreen ? 'Thoát toàn màn hình (Esc)' : 'Mở toàn màn hình'}
            aria-label="Toàn màn hình"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden xl:inline">{isFullscreen ? 'Thoát' : 'Toàn màn hình'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="p-1.5 rounded-xl border hover:opacity-80 transition-opacity cursor-pointer"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            title="Cài đặt Thầy Huy & giọng nói"
            aria-label="Cài đặt Giáo viên AI"
          >
            <Settings2 className="w-4 h-4" />
          </button>

          {mode !== 'review' ? (
            <button
              type="button"
              onClick={() => handleSubmitExam(false)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Nộp bài ({answeredCount}/{exam.questions.length})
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
            <span className="font-serif-display text-lg font-bold" style={{ color: 'var(--accent)' }}>
              {attemptResult.summary.scoreLabel}
            </span>
            <span className="text-xs" style={{ color: 'var(--text2)' }}>
              Đúng <strong>{attemptResult.summary.correctCount}/{attemptResult.summary.totalCount}</strong> ·{' '}
              {formatClock(attemptResult.summary.durationSec)}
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
                ? `Đã lưu ${exam.vocabHighlights.length} từ SRS`
                : `Lưu ${exam.vocabHighlights.length} từ vựng vào SRS`}
            </button>
          )}
        </div>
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
          <ListChecks className="w-3.5 h-3.5" />
          Phiếu Đáp Án ({answeredCount}/{exam.questions.length})
        </button>
      </div>

      {/* ═══ MAIN RESIZABLE 2-PANE WORKSPACE ═══ */}
      <div
        ref={splitContainerRef}
        className={`flex flex-col lg:flex-row items-stretch min-h-0 ${
          expandedWorkspace ? 'flex-1' : 'lg:h-[calc(100vh-11rem)] lg:min-h-[600px]'
        } ${isResizingSplit ? 'select-none' : ''}`}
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
          {paperMode === 'word' && latexSource ? (
            <WordPaperEditor
              latexSource={latexSource}
              examTitle={exam.title}
              hasPdfOriginal={hasPdfSource}
              isCustomPdf={exam.isCustomPdf}
              typesetting={typesettingLatex}
              teacherMarks={pdfTeacherMarks}
              onClearTeacherMarks={() => setPdfTeacherMarks([])}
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
            <div className="flex flex-col h-full gap-2">
              {/* Quick switch bar back to Word LaTeX paper */}
              <div
                className="rounded-xl border px-3 py-1.5 flex items-center justify-between gap-2 shrink-0"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                  <FileText className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  Đang xem bản gốc PDF
                </span>
                <div className="flex items-center gap-1.5">
                  {latexSource ? (
                    <button
                      type="button"
                      onClick={() => setPaperMode('word')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Chuyển sang trang Word (LaTeX)
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={typesettingLatex}
                      onClick={() => void handleAiTypesetCustomPdf()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {typesettingLatex ? 'Đang biên tập LaTeX...' : 'AI chuyển PDF → Word (LaTeX)'}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 min-h-0">
                <PdfExamViewer
                  ref={pdfViewerRef}
                  pdfUrl={exam.pdfUrl}
                  pdfStorageId={exam.pdfStorageId}
                  pdfTitle={exam.title}
                  teacherMarks={pdfTeacherMarks}
                  onClearTeacherMarks={() => setPdfTeacherMarks([])}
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
          onDoubleClick={() => setPaperWidthPct(58)}
          className="hidden lg:flex w-3 shrink-0 items-center justify-center cursor-col-resize group"
        >
          <div
            className="w-1 h-14 rounded-full transition-all group-hover:h-24"
            style={{ backgroundColor: isResizingSplit ? 'var(--accent)' : 'var(--border)' }}
          />
        </div>

        {/* RIGHT PANE: ULTRA-CLEAN ANSWER SHEET + LIVE 1-ON-1 CONVERSATION WITH THẦY HUY */}
        <section
          className={`flex-1 flex flex-col gap-2.5 min-h-[520px] lg:min-h-0 lg:h-full min-w-0 ${
            mobilePane === 'sheet' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* 1. REDESIGNED SPACIOUS, EFFORTLESS-TO-TICK ANSWER SHEET */}
          <div
            className={`rounded-2xl border flex flex-col min-h-0 overflow-hidden transition-all ${
              rightFocus === 'chat' ? 'flex-[0.38]' : 'flex-[0.58]'
            }`}
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {/* Answer Sheet Header + Mini Question Jump Bar */}
            <div
              className="px-3.5 py-2 border-b space-y-2 shrink-0"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <span className="text-xs font-bold">Phiếu trả lời</span>
                  <span
                    className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {answeredCount}/{exam.questions.length}
                  </span>
                </div>

                {mode !== 'review' && (
                  <button
                    type="button"
                    onClick={() => setStrikeToolActive((v) => !v)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer"
                    style={{
                      borderColor: strikeToolActive ? '#DC2626' : 'var(--border)',
                      backgroundColor: strikeToolActive ? 'rgba(220,38,38,0.1)' : 'var(--card)',
                      color: strikeToolActive ? '#DC2626' : 'var(--text2)',
                    }}
                    title="Bật để bấm gạch bỏ đáp án nhiễu (hoặc chuột phải / Shift+Click)"
                  >
                    <Strikethrough className="w-3.5 h-3.5" />
                    {strikeToolActive ? 'Đang gạch loại' : 'Gạch loại'}
                  </button>
                )}
              </div>

              {/* Compact Clickable Question Navigator */}
              <div className="flex items-center gap-1 flex-wrap">
                {exam.questions.map((q, idx) => {
                  const isActive = idx === qIndex;
                  const answered = Boolean((answers[q.id] || '').trim());
                  const isFlagged = Boolean(flagged[q.id]);
                  const hasKey = q.hasAnswerKey !== false && Boolean(q.correctAnswer.trim());
                  const ok =
                    mode === 'review' && hasKey
                      ? isQuestionAnswerCorrect(q, answers[q.id] || '')
                      : null;

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => selectQuestionRow(idx, { scrollSheet: true })}
                      className="relative w-7 h-7 rounded-lg text-[11px] font-bold border transition-all cursor-pointer tabular-nums"
                      style={{
                        borderColor: isActive
                          ? 'var(--accent)'
                          : ok === true
                            ? '#16A34A'
                            : ok === false
                              ? '#DC2626'
                              : answered
                                ? 'var(--accent)'
                                : 'var(--border)',
                        backgroundColor:
                          ok === true
                            ? '#16A34A'
                            : ok === false
                              ? '#DC2626'
                              : isActive
                                ? 'var(--accent)'
                                : answered
                                  ? 'var(--accent-soft)'
                                  : 'var(--card)',
                        color:
                          ok !== null || isActive
                            ? '#fff'
                            : answered
                              ? 'var(--accent)'
                              : 'var(--text2)',
                      }}
                    >
                      {q.number}
                      {isFlagged && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Grouped Spacious Answer Cards */}
            <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-4">
              {groupedQuestions.map((group, groupIdx) => (
                <div key={`${group.partLabel}-${groupIdx}`} className="space-y-2">
                  <div
                    className="text-[11px] font-bold uppercase tracking-wider px-1 flex items-center justify-between"
                    style={{ color: 'var(--text3)' }}
                  >
                    <span>{group.partLabel}</span>
                    <span>{group.items.length} câu</span>
                  </div>

                  <div className="space-y-2">
                    {group.items.map(({ q, idx }) => {
                      const isActive = idx === qIndex;
                      const userVal = answers[q.id] || '';
                      const hasKey = q.hasAnswerKey !== false && Boolean(q.correctAnswer.trim());
                      const isCorrect =
                        mode === 'review' && hasKey
                          ? isQuestionAnswerCorrect(q, userVal)
                          : null;
                      const isFlagged = Boolean(flagged[q.id]);

                      return (
                        <div
                          key={q.id}
                          ref={(el) => {
                            if (el) questionCardRefs.current.set(q.id, el);
                            else questionCardRefs.current.delete(q.id);
                          }}
                          data-anchor-id={`q_${q.id}`}
                          onClick={() => selectQuestionRow(idx)}
                          className="rounded-xl border p-2.5 space-y-2 transition-all cursor-pointer"
                          style={{
                            borderColor: isActive
                              ? 'var(--accent)'
                              : isCorrect === true
                                ? 'rgba(22,163,74,0.4)'
                                : isCorrect === false
                                  ? 'rgba(220,38,38,0.4)'
                                  : 'var(--border)',
                            backgroundColor: isActive
                              ? 'var(--accent-soft)'
                              : isCorrect === true
                                ? 'rgba(22,163,74,0.04)'
                                : isCorrect === false
                                  ? 'rgba(220,38,38,0.04)'
                                  : 'var(--bg)',
                          }}
                        >
                          {/* Row Header: Question Badge + Status + Flag */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="px-2 py-0.5 rounded-md text-xs font-bold tabular-nums"
                                style={{
                                  backgroundColor: isActive ? 'var(--accent)' : 'var(--card)',
                                  color: isActive ? '#fff' : 'var(--text)',
                                  border: isActive ? 'none' : '1px solid var(--border)',
                                }}
                              >
                                Câu {q.number}
                              </span>
                              {userVal.trim() && mode !== 'review' && (
                                <span
                                  className="text-[11px] font-bold"
                                  style={{ color: 'var(--accent)' }}
                                >
                                  Đã chọn: {userVal}
                                </span>
                              )}
                              {mode === 'review' && hasKey && (
                                <span className="inline-flex items-center gap-1 text-xs font-bold">
                                  {isCorrect ? (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                      <span className="text-emerald-700">Đúng</span>
                                    </>
                                  ) : (
                                    <>
                                      <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                      <span className="text-rose-600">
                                        Đáp án: <strong className="text-emerald-700">{q.correctAnswer}</strong>
                                      </span>
                                    </>
                                  )}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              {mode !== 'review' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = !flagged[q.id];
                                    setFlagged((prev) => ({ ...prev, [q.id]: next }));
                                    pushStudentAction(
                                      next ? `Cắm cờ phân vân Câu ${q.number}` : `Bỏ cờ Câu ${q.number}`
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium hover:opacity-80 cursor-pointer"
                                  style={{
                                    color: isFlagged ? '#D97706' : 'var(--text3)',
                                    backgroundColor: isFlagged ? 'rgba(245,158,11,0.12)' : 'transparent',
                                  }}
                                  title="Đánh dấu câu phân vân"
                                >
                                  <Flag className="w-3 h-3" />
                                  {isFlagged ? 'Xem lại' : ''}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Large, Comfortable, Effortless Answer Controls */}
                          <div onClick={(e) => e.stopPropagation()}>
                            {q.type === 'gap_fill' ? (
                              <input
                                ref={(el) => {
                                  if (el) gapInputRefs.current.set(q.id, el);
                                  else gapInputRefs.current.delete(q.id);
                                }}
                                type="text"
                                value={userVal}
                                disabled={mode === 'review'}
                                onFocus={() => setQIndex(idx)}
                                onChange={(e) => handleGapDraftChange(idx, q, e.target.value)}
                                onBlur={(e) => {
                                  const committed = e.target.value.trim();
                                  if (committed) handleSelectAnswer(idx, q, committed);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    const committed = e.currentTarget.value.trim();
                                    if (committed) handleSelectAnswer(idx, q, committed);
                                    const nextQ = exam.questions[idx + 1];
                                    if (nextQ) {
                                      setQIndex(idx + 1);
                                      gapInputRefs.current.get(nextQ.id)?.focus();
                                    }
                                  }
                                }}
                                placeholder={`Điền đáp án câu ${q.number} (nhấn Enter qua câu tiếp)...`}
                                className="w-full h-9 px-3 rounded-xl border text-xs font-semibold outline-none transition-colors"
                                style={{
                                  borderColor: isActive ? 'var(--accent)' : 'var(--border)',
                                  backgroundColor: 'var(--card)',
                                  color: 'var(--text)',
                                }}
                              />
                            ) : q.type === 'tfng' ? (
                              <div className="grid grid-cols-3 gap-2">
                                {(['TRUE', 'FALSE', 'NOT GIVEN'] as const).map((optId) => {
                                  const selected = userVal === optId;
                                  const optAnchor = `q_${q.id}_opt_${optId}`;
                                  const aiCircled = annotations.some(
                                    (a) => a.kind === 'circle' && a.anchorId === optAnchor
                                  );
                                  const isRightOpt =
                                    mode === 'review' && hasKey && q.correctAnswer === optId;
                                  const isWrongPick =
                                    mode === 'review' && hasKey && selected && q.correctAnswer !== optId;

                                  return (
                                    <button
                                      key={optId}
                                      type="button"
                                      disabled={mode === 'review'}
                                      onClick={() => handleSelectAnswer(idx, q, optId)}
                                      className="h-9 rounded-xl text-xs font-bold border transition-all cursor-pointer active:scale-[0.98]"
                                      style={{
                                        borderColor:
                                          isRightOpt || aiCircled
                                            ? '#16A34A'
                                            : isWrongPick
                                              ? '#DC2626'
                                              : selected
                                                ? 'var(--accent)'
                                                : 'var(--border)',
                                        backgroundColor: isRightOpt
                                          ? '#16A34A'
                                          : isWrongPick
                                            ? '#DC2626'
                                            : selected
                                              ? 'var(--accent)'
                                              : 'var(--card)',
                                        color:
                                          isRightOpt || isWrongPick || selected
                                            ? '#fff'
                                            : 'var(--text)',
                                      }}
                                    >
                                      {optId}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="grid grid-cols-4 gap-2">
                                {(
                                  q.options || [
                                    { id: 'A', label: 'A', text: 'A' },
                                    { id: 'B', label: 'B', text: 'B' },
                                    { id: 'C', label: 'C', text: 'C' },
                                    { id: 'D', label: 'D', text: 'D' },
                                  ]
                                ).map((opt) => {
                                  const selected = userVal === opt.id;
                                  const strikeKey = `${q.id}_${opt.id}`;
                                  const optAnchor = `q_${q.id}_opt_${opt.id}`;
                                  const aiStruck = annotations.some(
                                    (a) => a.kind === 'strikethrough' && a.anchorId === optAnchor
                                  );
                                  const aiCircled = annotations.some(
                                    (a) => a.kind === 'circle' && a.anchorId === optAnchor
                                  );
                                  const isStruck = Boolean(userStruckOpts[strikeKey]) || aiStruck;
                                  const isRightOpt =
                                    mode === 'review' && hasKey && q.correctAnswer === opt.id;
                                  const isWrongPick =
                                    mode === 'review' && hasKey && selected && q.correctAnswer !== opt.id;

                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      disabled={mode === 'review'}
                                      onClick={(e) => {
                                        if (strikeToolActive || e.shiftKey) {
                                          toggleOptionElimination(q, opt.id, opt.label);
                                        } else {
                                          handleSelectAnswer(idx, q, opt.id);
                                        }
                                      }}
                                      onContextMenu={(e) => {
                                        e.preventDefault();
                                        toggleOptionElimination(q, opt.id, opt.label);
                                      }}
                                      title="Bấm chọn · Chuột phải hoặc Shift+Click để gạch bỏ"
                                      className={`h-9 rounded-xl text-sm font-bold border transition-all cursor-pointer active:scale-[0.98] ${
                                        isStruck ? 'line-through opacity-40' : ''
                                      }`}
                                      style={{
                                        borderColor:
                                          isRightOpt || aiCircled
                                            ? '#16A34A'
                                            : isWrongPick
                                              ? '#DC2626'
                                              : selected
                                                ? 'var(--accent)'
                                                : 'var(--border)',
                                        backgroundColor: isRightOpt
                                          ? '#16A34A'
                                          : isWrongPick
                                            ? '#DC2626'
                                            : selected
                                              ? 'var(--accent)'
                                              : 'var(--card)',
                                        color:
                                          isRightOpt || isWrongPick || selected
                                            ? '#fff'
                                            : 'var(--text)',
                                      }}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Theory Formula Card when Thầy Huy explains a rule */}
              {theoryCard && (
                <div
                  className="rounded-xl border p-3 space-y-1"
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
            </div>
          </div>

          {/* 2. LIVE 1-ON-1 CONVERSATION PANEL WITH THẦY HUY */}
          <div
            className={`rounded-2xl border flex flex-col min-h-0 overflow-hidden transition-all ${
              rightFocus === 'chat' ? 'flex-[0.62]' : 'flex-[0.42]'
            }`}
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {/* Teacher Status Top Bar */}
            <div
              className="px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="relative shrink-0">
                  <EducatorPortraitSvg
                    persona="minh"
                    emotion={avatarEmotion}
                    mouthLevel={mouthLevel}
                    blinking={blinking}
                    size={38}
                  />
                  {speaking && (
                    <span
                      className="absolute -inset-0.5 rounded-full animate-ping pointer-events-none"
                      style={{ border: `2px solid ${persona.accentColor}`, opacity: 0.4 }}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold" style={{ color: persona.accentColor }}>
                      {persona.name}
                    </span>
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                      style={{ backgroundColor: 'var(--card)', color: 'var(--text3)' }}
                    >
                      Câu {currentQuestion.number}
                    </span>
                    {mode !== 'mock' && (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'rgba(22,163,74,0.1)', color: '#15803D' }}
                        title="Thầy Huy nhìn thấy mọi nét tô, in đậm, gạch chân, ghi chú và đáp án bạn chọn"
                      >
                        <Eye className="w-2.5 h-2.5" />
                        {totalDeskMarks > 0 ? `Thấy ${totalDeskMarks} dấu` : 'Đang kèm 1-1'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(true)}
                  className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-1 rounded-lg border hover:opacity-80 cursor-pointer"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                  title="Kiểm tra kết nối Antigravity Local / Gemini"
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusDotColor }} />
                  <Cpu className="w-2.5 h-2.5" />
                  {statusShortLabel}
                </button>

                {mode !== 'mock' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (speaking) stopSpeaking();
                        else updateTeacherSettings({ voiceEnabled: !teacherSettings.voiceEnabled });
                      }}
                      className="p-1.5 rounded-lg border hover:opacity-80 cursor-pointer"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                      title={speaking ? 'Dừng nói' : teacherSettings.voiceEnabled ? 'Tắt giọng' : 'Bật giọng'}
                      aria-label={speaking ? 'Dừng giọng nói Thầy Huy' : 'Bật tắt giọng đọc'}
                    >
                      {speaking ? (
                        <Square className="w-3.5 h-3.5 fill-current" style={{ color: '#DC2626' }} />
                      ) : teacherSettings.voiceEnabled ? (
                        <Volume2 className="w-3.5 h-3.5" style={{ color: persona.accentColor }} />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" style={{ color: 'var(--text3)' }} />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setRightFocus((v) => (v === 'chat' ? 'balanced' : 'chat'))}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg border hover:opacity-85 cursor-pointer"
                      style={{
                        borderColor: rightFocus === 'chat' ? 'var(--accent)' : 'var(--border)',
                        backgroundColor: rightFocus === 'chat' ? 'var(--accent-soft)' : 'var(--card)',
                        color: rightFocus === 'chat' ? 'var(--accent)' : 'var(--text2)',
                      }}
                      title={rightFocus === 'chat' ? 'Thu gọn khung trò chuyện' : 'Mở rộng khung trò chuyện 1-1'}
                    >
                      <MessageCircle className="w-3 h-3" />
                      {rightFocus === 'chat' ? 'Thu gọn' : 'Mở rộng'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Live Back-and-Forth Dialogue Feed */}
            {mode === 'mock' ? (
              <div className="flex-1 flex items-center justify-center p-4 text-center text-xs" style={{ color: 'var(--text3)' }}>
                Đang ở chế độ Thi Thử chuẩn — nộp bài để trò chuyện trực tiếp &amp; chữa đề cùng Thầy Huy.
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2">
                  {chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'student' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className="max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed"
                        style={{
                          backgroundColor: msg.role === 'student' ? 'var(--accent)' : 'var(--bg)',
                          color: msg.role === 'student' ? '#fff' : 'var(--text)',
                          border: msg.role === 'student' ? 'none' : '1px solid var(--border)',
                        }}
                      >
                        <div>{msg.text}</div>
                        {msg.role === 'teacher' && (msg.spokenText || msg.text) && (
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => speakUtterance(msg.spokenText || msg.text, true)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md hover:opacity-80 cursor-pointer"
                              style={{ color: persona.accentColor, backgroundColor: 'var(--card)' }}
                              title="Nghe lại lời Thầy Huy giảng"
                            >
                              <Volume2 className="w-2.5 h-2.5" />
                              Nghe lại
                            </button>
                            {msg.latencyMs ? (
                              <span className="text-[9px]" style={{ color: 'var(--text3)' }}>
                                {msg.latencyMs < 1000 ? `${msg.latencyMs}ms` : `${(msg.latencyMs / 1000).toFixed(1)}s`}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {thinking && (
                    <div className="flex justify-start">
                      <div
                        className="rounded-2xl px-3 py-2 text-xs italic border"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
                      >
                        Thầy Huy đang xem bài của bạn và trả lời...
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Natural Interactive Reply Chips + Voice/Text Input */}
                <div
                  className="px-3 pb-2.5 pt-2 border-t space-y-2 shrink-0"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {activeReplyChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        disabled={thinking}
                        onClick={() => handleSendStudentChat(chip)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border hover:opacity-85 transition-opacity disabled:opacity-50 cursor-pointer"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--card)',
                          color: 'var(--text2)',
                        }}
                      >
                        <Sparkles className="w-2.5 h-2.5 shrink-0" style={{ color: persona.accentColor }} />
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
                      className="inline-flex items-center gap-1 px-2.5 h-9 rounded-xl border text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                      style={{
                        borderColor: listeningMic ? '#DC2626' : 'var(--border)',
                        backgroundColor: listeningMic ? 'rgba(220,38,38,0.12)' : 'var(--card)',
                        color: listeningMic ? '#DC2626' : persona.accentColor,
                      }}
                      title="Bấm nói chuyện trực tiếp với Thầy Huy"
                      aria-label="Bấm để nói"
                    >
                      {listeningMic ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      <span className="hidden sm:inline">{listeningMic ? 'Đang nghe...' : 'Nói'}</span>
                    </button>
                    <input
                      ref={chatInputRef}
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={`Trò chuyện với Thầy Huy về câu ${currentQuestion.number}...`}
                      className="flex-1 h-9 px-3 rounded-xl border text-xs outline-none"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--card)',
                        color: 'var(--text)',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={thinking || !chatInput.trim()}
                      className="h-9 w-9 rounded-xl text-white disabled:opacity-45 shrink-0 inline-flex items-center justify-center cursor-pointer"
                      style={{ backgroundColor: persona.accentColor }}
                      aria-label="Gửi tin nhắn"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Optional Floating Avatar if user picks "follow" or compact "badge" mode */}
      {teacherActive &&
        (teacherSettings.avatarPlacement === 'follow' || teacherSettings.avatarPlacement === 'badge') && (
          <TeacherAvatar
            persona="minh"
            emotion={avatarEmotion}
            mouthLevel={mouthLevel}
            speaking={speaking}
            thinking={thinking}
            captionText={captionText}
            placement={teacherSettings.avatarPlacement}
            activeAnchorId={activeAnchorId}
            voiceEnabled={teacherSettings.voiceEnabled}
            onToggleVoice={() => {
              if (speaking) stopSpeaking();
              else updateTeacherSettings({ voiceEnabled: !teacherSettings.voiceEnabled });
            }}
            onStopSpeaking={stopSpeaking}
            onFocusChat={() => chatInputRef.current?.focus()}
            onOpenSettings={() => setShowSettingsModal(true)}
            onCyclePlacement={() =>
              updateTeacherSettings({
                avatarPlacement:
                  teacherSettings.avatarPlacement === 'follow' ? 'badge' : 'pinned',
              })
            }
          />
        )}

      {/* Word Lookup Popover on Double-Click */}
      {lookupCtx && (
        <WordLookupPopover
          word={lookupCtx.word}
          contextSentence={lookupCtx.sentence}
          onClose={() => setLookupCtx(null)}
        />
      )}

      {/* Modals */}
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
