'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Cpu,
  Eraser,
  Flag,
  GraduationCap,
  Highlighter,
  Lightbulb,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Settings2,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  BilingualVoicePlayer,
  stripSpeechMarkup,
} from '@/lib/bilingual-speech';
import {
  gradeExamAttempt,
  isQuestionAnswerCorrect,
  SKILL_TAG_LABELS_VI,
  TEACHER_PERSONAS,
} from '@/lib/exam-catalog';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  ActiveTheoryCard,
  AvatarEmotion,
  ExamAttemptSummary,
  ExamMode,
  ExamPaper,
  ExamQuestion,
  PaperAnnotation,
  TeachingAction,
  TutorChatMessage,
  TutorConnectionStatus,
} from '@/types/exam';
import { WordLookupPopover } from '../WordLookupPopover';
import { AnnotatedText } from './AnnotatedText';
import { AntigravityConnectionModal } from './AntigravityConnectionModal';
import { TeacherAvatar } from './TeacherAvatar';
import { TeacherControlPanel } from './TeacherControlPanel';

interface ExamStudioProps {
  exam: ExamPaper;
  initialMode: 'tutor' | 'mock';
  onBack: () => void;
}

const QUICK_PROMPTS = [
  'Gợi ý hướng làm, đừng nói đáp án!',
  'Bẫy câu này nằm ở đâu?',
  'Giải thích lý thuyết ngữ pháp câu này',
  'Chữa chi tiết & khoanh đáp án giúp em',
];

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ExamStudio({ exam, initialMode, onBack }: ExamStudioProps) {
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);
  const updateTeacherSettings = useWordNestStore((s) => s.updateTeacherSettings);
  const recordExamAttempt = useWordNestStore((s) => s.recordExamAttempt);
  const createFolder = useWordNestStore((s) => s.createFolder);
  const bulkAddWords = useWordNestStore((s) => s.bulkAddWords);
  const showToast = useWordNestStore((s) => s.showToast);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);

  const [mode, setMode] = useState<ExamMode>(initialMode);
  const [qIndex, setQIndex] = useState(0);
  const [mobilePane, setMobilePane] = useState<'passage' | 'question'>('question');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [userStruckOpts, setUserStruckOpts] = useState<Record<string, boolean>>({});
  const [userHighlights, setUserHighlights] = useState<
    Record<string, 'gold' | 'green' | 'blue' | 'pink'>
  >({});
  const [activeBrush, setActiveBrush] = useState<'none' | 'gold' | 'green' | 'blue' | 'pink'>(
    'none'
  );
  const [showPassageVi, setShowPassageVi] = useState(false);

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

  // Live AI Teacher state
  const persona = TEACHER_PERSONAS[teacherSettings.persona] || TEACHER_PERSONAS.mai;
  const [annotations, setAnnotations] = useState<PaperAnnotation[]>([]);
  const [theoryCard, setTheoryCard] = useState<ActiveTheoryCard | null>(null);
  const [activeAnchorId, setActiveAnchorId] = useState<string | null>(null);
  const [avatarEmotion, setAvatarEmotion] = useState<AvatarEmotion>('encouraging');
  const [mouthLevel, setMouthLevel] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [captionText, setCaptionText] = useState(() => stripSpeechMarkup(persona.greetingVi));
  const [chatOpen, setChatOpen] = useState(initialMode === 'tutor');
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<TutorChatMessage[]>(() =>
    initialMode === 'tutor'
      ? [
          {
            id: 'greet',
            role: 'teacher',
            text: stripSpeechMarkup(persona.greetingVi),
            spokenText: persona.greetingVi,
            proactive: true,
            createdAt: new Date().toISOString(),
          },
        ]
      : []
  );

  // Modals & Lookup & Connection
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connStatus, setConnStatus] = useState<TutorConnectionStatus | null>(null);
  const [lookupCtx, setLookupCtx] = useState<{ word: string; sentence: string } | null>(null);
  const [listeningMic, setListeningMic] = useState(false);

  const voicePlayerRef = useRef<BilingualVoicePlayer | null>(null);
  const tutorAbortRef = useRef<AbortController | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const seenPartsRef = useRef<Set<string>>(new Set());
  const answerChangeCountRef = useRef<Record<string, number>>({});
  const mountedRef = useRef(true);

  const currentQuestion: ExamQuestion = exam.questions[qIndex] || exam.questions[0];
  const activePassage = useMemo(() => {
    if (currentQuestion?.passageId) {
      return exam.passages.find((p) => p.id === currentQuestion.passageId) || null;
    }
    return null;
  }, [exam.passages, currentQuestion]);

  // Cleanup voice & abort on unmount
  useEffect(() => {
    mountedRef.current = true;
    startedAtRef.current = Date.now();
    const player = new BilingualVoicePlayer();
    voicePlayerRef.current = player;
    return () => {
      mountedRef.current = false;
      player.stop();
      tutorAbortRef.current?.abort();
    };
  }, []);

  // Silent initial connection check so status badge is live immediately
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
        persona: teacherSettings.persona,
        rate: teacherSettings.voiceRate,
        onMouthLevel: (lvl) => {
          if (mountedRef.current) setMouthLevel(lvl);
        },
        onSpeakingChange: (isSpk) => {
          if (mountedRef.current) setSpeaking(isSpk);
        },
      });
    },
    [teacherSettings.voiceEnabled, teacherSettings.persona, teacherSettings.voiceRate]
  );

  // Execute structured TeachingActions directly on the exam paper
  const applyTeachingActions = useCallback(
    (
      actions: TeachingAction[],
      opts: { allowVoice: boolean; replaceAnnotations?: boolean }
    ) => {
      if (!actions.length) return;
      const nextAnns: PaperAnnotation[] = [];
      let nextTheory: ActiveTheoryCard | null = null;
      let speechChunks: string[] = [];
      let movedAnchor: string | null = null;
      let nextEmotion: AvatarEmotion | null = null;

      for (let i = 0; i < actions.length; i++) {
        const a = actions[i];
        if (a.type === 'scroll_to') {
          const el = document.querySelector<HTMLElement>(
            `[data-anchor-id="${CSS.escape(a.anchorId)}"]`
          );
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (a.type === 'move_avatar') {
          movedAnchor = a.anchorId;
          if (a.emotion) nextEmotion = a.emotion;
        } else if (a.type === 'highlight' && teacherSettings.autoAnnotate) {
          nextAnns.push({
            id: `ann_h_${i}_${Date.now()}`,
            kind: 'highlight',
            anchorId: a.anchorId,
            quote: a.quote,
            color: a.color,
            label: a.label,
          });
          if (!movedAnchor) movedAnchor = a.anchorId;
        } else if (a.type === 'underline' && teacherSettings.autoAnnotate) {
          nextAnns.push({
            id: `ann_u_${i}_${Date.now()}`,
            kind: 'underline',
            anchorId: a.anchorId,
            quote: a.quote,
            style: a.style || 'wavy',
            color: a.color || 'red',
          });
          if (!movedAnchor) movedAnchor = a.anchorId;
        } else if (a.type === 'circle' && teacherSettings.autoAnnotate) {
          nextAnns.push({
            id: `ann_c_${i}_${Date.now()}`,
            kind: 'circle',
            anchorId: a.anchorId,
            color: a.color || 'green',
          });
        } else if (a.type === 'strikethrough' && teacherSettings.autoAnnotate) {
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

      if (nextAnns.length > 0) {
        setAnnotations((prev) => (opts.replaceAnnotations ? nextAnns : [...prev, ...nextAnns]));
      }
      if (nextTheory) setTheoryCard(nextTheory);
      if (movedAnchor) setActiveAnchorId(movedAnchor);
      if (nextEmotion) setAvatarEmotion(nextEmotion);

      const fullSpeech = speechChunks.join(' ').trim();
      if (fullSpeech) {
        setCaptionText(stripSpeechMarkup(fullSpeech));
        if (opts.allowVoice) {
          speakUtterance(fullSpeech);
        }
      }
      speechChunks = [];
    },
    [teacherSettings.autoAnnotate, speakUtterance]
  );

  // Central call to /api/exam-tutor (Antigravity Local -> Local OpenAI -> Gemini -> Offline Smart Coach)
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
      tutorAbortRef.current?.abort();
      const controller = new AbortController();
      tutorAbortRef.current = controller;

      setThinking(true);
      setAvatarEmotion('thinking');

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
        if (cleanKey) headers['x-gemini-key'] = cleanKey;

        const res = await fetch('/api/exam-tutor', {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            examId: exam.id,
            questionId: params.question.id,
            persona: teacherSettings.persona,
            pedagogy: teacherSettings.pedagogy,
            backendMode: teacherSettings.backendMode,
            speedProfile: teacherSettings.speedProfile,
            localEndpoint: teacherSettings.localEndpoint,
            localModel: teacherSettings.localModel,
            trigger: params.trigger,
            userAnswer: params.userAnswer,
            studentMessage: params.studentMessage,
            chatHistory: chatMessages.slice(-4).map((m) => ({ role: m.role, text: m.text })),
          }),
        });

        const data = (await res.json().catch(() => null)) as {
          actions?: TeachingAction[];
          summaryText?: string;
          provider?: string;
          latencyMs?: number;
          error?: string;
        } | null;

        if (!mountedRef.current || controller.signal.aborted) return;
        if (!res.ok || !data || !Array.isArray(data.actions)) {
          showToast(data?.error || 'Giáo viên AI tạm thời bận, hãy thử lại.', 'error');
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
      geminiApiKey,
      teacherSettings.persona,
      teacherSettings.pedagogy,
      teacherSettings.backendMode,
      teacherSettings.speedProfile,
      teacherSettings.localEndpoint,
      teacherSettings.localModel,
      chatMessages,
      applyTeachingActions,
      showToast,
    ]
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
      setChatOpen(true);

      const ratio = summary.totalCount > 0 ? summary.correctCount / summary.totalCount : 0;
      if (ratio >= 0.7) {
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.65 },
          disableForReducedMotion: true,
        });
      }

      const wrapMsg = autoSubmitted
        ? `Hết giờ làm bài! Em đạt ${summary.correctCount}/${summary.totalCount} (${summary.scoreLabel}). Bấm vào từng câu sai để ${persona.name} gạch dẫn chứng và chữa kỹ nhé!`
        : `Hoàn thành đề thi! Em đạt ${summary.correctCount}/${summary.totalCount} (${summary.scoreLabel}). Mình cùng xem lại các câu chưa đúng nhé!`;

      setCaptionText(wrapMsg);
      setAvatarEmotion(ratio >= 0.7 ? 'celebrating' : 'encouraging');
      setChatMessages((prev) => [
        ...prev,
        {
          id: `sum_${Date.now()}`,
          role: 'teacher',
          text: wrapMsg,
          spokenText: wrapMsg,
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
      persona.name,
      teacherSettings.companionLevel,
      speakUtterance,
    ]
  );

  // Countdown timer (active during mock exam & soft elapsed in tutor mode)
  useEffect(() => {
    if (mode === 'review') return;
    const timer = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          if (mode === 'mock') {
            handleSubmitExam(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [mode, handleSubmitExam]);

  // Proactive Companion Trigger #1: Entering a new Part / Question in Tutor mode
  useEffect(() => {
    if (mode !== 'tutor') return;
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

    const delayMs = teacherSettings.proactiveFrequency === 'low' ? 1200 : 500;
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
    // Intentionally triggered only on question navigation + companion settings change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qIndex, mode, teacherSettings.companionLevel]);

  // Proactive Companion Trigger #2: Stuck on an unanswered question > 45–90s in Tutor mode
  useEffect(() => {
    if (mode !== 'tutor') return;
    if (teacherSettings.companionLevel === 'silent' || teacherSettings.companionLevel === 'on_demand') {
      return;
    }
    if (answers[currentQuestion.id]) return;

    const waitMs =
      teacherSettings.proactiveFrequency === 'high'
        ? 35_000
        : teacherSettings.proactiveFrequency === 'medium'
          ? 60_000
          : 90_000;

    const timer = setTimeout(() => {
      void requestTeacherTurn({
        trigger: 'proactive_stuck',
        question: currentQuestion,
        allowVoice: teacherSettings.companionLevel === 'active',
        replaceAnnotations: false,
        recordInChat: true,
      });
    }, waitMs);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qIndex, mode, teacherSettings.companionLevel, teacherSettings.proactiveFrequency, answers[currentQuestion.id]]);

  // Scroll chat to newest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chatMessages.length]);

  const handleSelectAnswer = (q: ExamQuestion, val: string) => {
    if (mode === 'review') return;
    setAnswers((prev) => ({ ...prev, [q.id]: val }));
    const changes = (answerChangeCountRef.current[q.id] || 0) + 1;
    answerChangeCountRef.current[q.id] = changes;

    // Active Companion gives instant brief feedback; Gentle Coach nudges if student toggles >= 3 times
    if (mode === 'tutor' && val.trim()) {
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
  };

  const handleSendStudentChat = (overrideText?: string) => {
    const text = (overrideText ?? chatInput).trim();
    if (!text) return;
    if (mode === 'mock') {
      showToast('Đang ở chế độ Thi Thử chuẩn — nộp bài để mở Giáo viên AI chữa bài nhé!', 'default');
      return;
    }

    stopSpeaking(); // Natural barge-in
    setChatInput('');
    setChatOpen(true);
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

  const handleVoiceMicInput = () => {
    if (mode === 'mock') return;
    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as unknown as {
            SpeechRecognition?: new () => {
              lang: string;
              interimResults: boolean;
              onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
              onerror: (() => void) | null;
              onend: (() => void) | null;
              start: () => void;
              stop: () => void;
            };
            webkitSpeechRecognition?: new () => {
              lang: string;
              interimResults: boolean;
              onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
              onerror: (() => void) | null;
              onend: (() => void) | null;
              start: () => void;
              stop: () => void;
            };
          }).SpeechRecognition ||
          (window as unknown as {
            webkitSpeechRecognition?: new () => {
              lang: string;
              interimResults: boolean;
              onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
              onerror: (() => void) | null;
              onend: (() => void) | null;
              start: () => void;
              stop: () => void;
            };
          }).webkitSpeechRecognition
        : undefined;

    if (!SpeechRec) {
      showToast('Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói — em gõ chat nhé!', 'default');
      return;
    }

    stopSpeaking(); // Barge-in
    setListeningMic(true);
    setAvatarEmotion('listening');
    try {
      const rec = new SpeechRec();
      rec.lang = 'vi-VN';
      rec.interimResults = false;
      rec.onresult = (e) => {
        const spoken = e.results?.[0]?.[0]?.transcript?.trim();
        setListeningMic(false);
        if (spoken) {
          handleSendStudentChat(spoken);
        }
      };
      rec.onerror = () => {
        setListeningMic(false);
        setAvatarEmotion('idle');
      };
      rec.onend = () => {
        setListeningMic(false);
      };
      rec.start();
    } catch {
      setListeningMic(false);
    }
  };

  const handleImportExamVocab = () => {
    if (vocabImported || exam.vocabHighlights.length === 0) return;
    const folder = createFolder(exam.badge === 'IELTS Academic' ? 'IELTS Reading' : 'TOEIC LR');
    const res = bulkAddWords(
      exam.vocabHighlights.map((v) => ({
        word: v.word,
        phonetic: v.phonetic,
        meaning: v.meaning,
        example: v.example,
        type: v.type,
      })),
      folder?.id
    );
    setVocabImported(true);
    showToast(
      `Đã lưu ${res.added} từ đắt giá vào kho Flashcard FSRS v5${folder ? ` (${folder.name})` : ''}!`,
      'success'
    );
  };

  const jumpToQuestion = (idx: number) => {
    const safe = Math.max(0, Math.min(exam.questions.length - 1, idx));
    setQIndex(safe);
    setTheoryCard(null);
    setAnnotations([]);
    setActiveAnchorId(`q_${exam.questions[safe].id}`);
  };

  const answeredCount = exam.questions.filter((q) => Boolean((answers[q.id] || '').trim())).length;
  const showTeacherAvatar =
    mode !== 'mock' && teacherSettings.companionLevel !== 'silent';

  const qAnchorId = `q_${currentQuestion.id}`;
  const struckOptAnchors = new Set(
    annotations.filter((a) => a.kind === 'strikethrough').map((a) => a.anchorId)
  );
  const circledOptAnchors = new Set(
    annotations.filter((a) => a.kind === 'circle').map((a) => a.anchorId)
  );

  return (
    <div className="space-y-4 pb-20 lg:pb-6">
      {/* ═══ STICKY EXAM HEADER BAR ═══ */}
      <div
        className="sticky top-14 lg:top-0 z-20 -mx-2 px-3 py-2.5 rounded-2xl border backdrop-blur-md flex flex-wrap items-center justify-between gap-2"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--card) 92%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kho đề
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {exam.badge}
              </span>
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    mode === 'mock'
                      ? 'var(--red-soft)'
                      : mode === 'review'
                        ? 'var(--green-soft)'
                        : 'var(--gold-soft)',
                  color:
                    mode === 'mock'
                      ? 'var(--red)'
                      : mode === 'review'
                        ? 'var(--green)'
                        : 'var(--gold)',
                }}
              >
                {mode === 'mock' ? 'Thi thử chuẩn' : mode === 'review' ? 'Chữa bài AI' : 'Học kèm AI'}
              </span>
            </div>
            <h1 className="text-xs sm:text-sm font-semibold truncate mt-0.5">{exam.title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Countdown Timer */}
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-mono font-semibold tabular-nums"
            style={{
              backgroundColor: remainingSec < 180 && mode === 'mock' ? 'var(--red-soft)' : 'var(--bg)',
              borderColor: remainingSec < 180 && mode === 'mock' ? 'var(--red)' : 'var(--border)',
              color: remainingSec < 180 && mode === 'mock' ? 'var(--red)' : 'var(--text)',
            }}
          >
            <Clock className="w-3.5 h-3.5" />
            {formatClock(remainingSec)}
          </div>

          {/* Antigravity Connection Status Pill */}
          <button
            type="button"
            onClick={() => setShowConnectModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: connStatus?.antigravityBridgeReachable
                ? 'var(--green-soft)'
                : 'var(--bg)',
              borderColor: connStatus?.antigravityBridgeReachable
                ? 'var(--green)'
                : 'var(--border)',
              color: connStatus?.antigravityBridgeReachable ? 'var(--green)' : 'var(--text2)',
            }}
            title="Kiểm tra kết nối Antigravity Local & chọn mô hình AI"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {connStatus?.antigravityBridgeReachable
                ? 'Antigravity ✓'
                : connStatus?.geminiConfigured
                  ? 'Gemini Fast'
                  : 'Antigravity'}
            </span>
          </button>

          {/* Teacher Control Settings */}
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            title="Cài đặt Giáo viên AI (4 mức độ chủ động, giọng nói, ẩn/hiện)"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Cài đặt GV</span>
          </button>

          {annotations.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setAnnotations([]);
                setTheoryCard(null);
              }}
              className="p-1.5 rounded-xl border cursor-pointer"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
              title="Xóa nét gạch chân / tô sáng của giáo viên"
              aria-label="Xóa nét giảng của giáo viên"
            >
              <Eraser className="w-3.5 h-3.5" />
            </button>
          )}

          {mode !== 'review' && (
            <button
              type="button"
              onClick={() => handleSubmitExam(false)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Nộp bài ({answeredCount}/{exam.questions.length})
            </button>
          )}
        </div>
      </div>

      {/* ═══ POST-EXAM SCORE & REVIEW BANNER ═══ */}
      {mode === 'review' && attemptResult && (
        <div
          className="rounded-3xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center font-serif-display font-bold text-xl text-white shadow-sm"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {attemptResult.summary.correctCount}/{attemptResult.summary.totalCount}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-serif-display text-lg font-bold">
                    {attemptResult.summary.scoreLabel}
                  </h2>
                  <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}>
                    Thời gian: {formatClock(attemptResult.summary.durationSec)}
                  </span>
                </div>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                  Bấm vào bất kỳ câu sai nào bên dưới để {persona.name} gạch chân dẫn chứng &amp; giảng chi tiết!
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const firstWrong = exam.questions.findIndex(
                    (q) => !attemptResult.perQuestionCorrect[q.id]
                  );
                  const targetIdx = firstWrong >= 0 ? firstWrong : 0;
                  jumpToQuestion(targetIdx);
                  void requestTeacherTurn({
                    trigger: 'review',
                    question: exam.questions[targetIdx],
                    userAnswer: answers[exam.questions[targetIdx].id],
                    studentMessage: 'Chữa chi tiết câu này giúp em',
                    allowVoice: teacherSettings.voiceEnabled,
                    replaceAnnotations: true,
                    recordInChat: true,
                  });
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <GraduationCap className="w-4 h-4" />
                Mời {persona.name} chữa câu sai
              </button>

              <button
                type="button"
                disabled={vocabImported}
                onClick={handleImportExamVocab}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                style={{
                  backgroundColor: vocabImported ? 'var(--green-soft)' : 'var(--bg)',
                  borderColor: vocabImported ? 'var(--green)' : 'var(--border)',
                  color: vocabImported ? 'var(--green)' : 'var(--text)',
                }}
              >
                <BookmarkPlus className="w-4 h-4" />
                {vocabImported
                  ? 'Đã lưu vào FSRS v5 ✓'
                  : `Lưu ${exam.vocabHighlights.length} từ đắt giá vào FSRS`}
              </button>
            </div>
          </div>

          {/* Skill Breakdown Pills */}
          <div className="flex flex-wrap gap-2">
            {Object.entries(attemptResult.summary.skillBreakdown).map(([tag, st]) => {
              const allRight = st.correct === st.total;
              return (
                <span
                  key={tag}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-full border"
                  style={{
                    backgroundColor: allRight ? 'var(--green-soft)' : 'var(--red-soft)',
                    borderColor: allRight ? 'var(--green)' : 'var(--red)',
                    color: allRight ? 'var(--green)' : 'var(--red)',
                  }}
                >
                  {SKILL_TAG_LABELS_VI[tag] || tag}: {st.correct}/{st.total}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Pane Switcher when passage exists */}
      {activePassage && (
        <div
          className="lg:hidden p-1 rounded-2xl border grid grid-cols-2 gap-1"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            onClick={() => setMobilePane('passage')}
            className="py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: mobilePane === 'passage' ? 'var(--accent)' : 'transparent',
              color: mobilePane === 'passage' ? '#fff' : 'var(--text2)',
            }}
          >
            📄 Bài đọc ({activePassage.label})
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('question')}
            className="py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: mobilePane === 'question' ? 'var(--accent)' : 'transparent',
              color: mobilePane === 'question' ? '#fff' : 'var(--text2)',
            }}
          >
            ✍️ Câu hỏi #{currentQuestion.number}
          </button>
        </div>
      )}

      {/* ═══ SPLIT-PANE EXAM WORKSPACE ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT PANE: READING PASSAGE / DOUBLE PASSAGE */}
        {activePassage && (
          <div
            className={`${
              mobilePane === 'passage' ? 'block' : 'hidden lg:block'
            } lg:col-span-6 rounded-3xl border overflow-hidden lg:sticky lg:top-20 lg:max-h-[calc(100vh-140px)] flex flex-col`}
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {/* Student Highlight Brush Bar */}
            <div
              className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-1.5">
                <Highlighter className="w-3.5 h-3.5" style={{ color: 'var(--text3)' }} />
                <span className="text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
                  Bút highlight:
                </span>
                {(
                  [
                    { id: 'gold', color: '#EAB308', label: 'Vàng' },
                    { id: 'green', color: '#22C55E', label: 'Xanh lá' },
                    { id: 'blue', color: '#3B82F6', label: 'Xanh dương' },
                    { id: 'pink', color: '#EC4899', label: 'Hồng' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-label={`Bút highlight màu ${b.label}`}
                    onClick={() => setActiveBrush((cur) => (cur === b.id ? 'none' : b.id))}
                    className="w-5 h-5 rounded-full border-2 transition-transform cursor-pointer"
                    style={{
                      backgroundColor: b.color,
                      borderColor: activeBrush === b.id ? 'var(--text)' : 'transparent',
                      transform: activeBrush === b.id ? 'scale(1.18)' : 'scale(1)',
                    }}
                  />
                ))}
              </div>

              {mode !== 'mock' && (
                <button
                  type="button"
                  onClick={() => setShowPassageVi((v) => !v)}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer"
                  style={{
                    backgroundColor: showPassageVi ? 'var(--accent-soft)' : 'var(--card)',
                    borderColor: showPassageVi ? 'var(--accent)' : 'var(--border)',
                    color: showPassageVi ? 'var(--accent)' : 'var(--text2)',
                  }}
                >
                  {showPassageVi ? 'Ẩn dịch Việt' : 'Hiện dịch Việt'}
                </button>
              )}
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <span
                  className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {activePassage.label}
                </span>
                <h2 className="font-serif-display text-lg font-semibold mt-1.5">
                  {activePassage.title}
                </h2>
                {activePassage.subtitle && (
                  <p className="text-xs italic mt-0.5" style={{ color: 'var(--text3)' }}>
                    {activePassage.subtitle}
                  </p>
                )}
              </div>

              <div className="space-y-4 text-sm leading-7">
                {activePassage.paragraphs.map((para) => (
                  <div
                    key={para.id}
                    className="p-3.5 rounded-2xl border space-y-1.5"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    {para.heading && (
                      <span
                        className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-md mb-1"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        {para.heading}
                      </span>
                    )}
                    <p className="space-x-1">
                      {para.sentences.map((sent) => (
                        <span
                          key={sent.anchorId}
                          onClick={() => {
                            if (activeBrush !== 'none') {
                              setUserHighlights((prev) => {
                                const next = { ...prev };
                                if (next[sent.anchorId] === activeBrush) {
                                  delete next[sent.anchorId];
                                } else {
                                  next[sent.anchorId] = activeBrush;
                                }
                                return next;
                              });
                            }
                          }}
                          className={activeBrush !== 'none' ? 'cursor-crosshair' : ''}
                        >
                          <AnnotatedText
                            text={sent.text}
                            anchorId={sent.anchorId}
                            annotations={annotations}
                            userHighlightColor={userHighlights[sent.anchorId] || null}
                            interactiveWords={mode !== 'mock' && activeBrush === 'none'}
                            onWordClick={(word, sentence) => setLookupCtx({ word, sentence })}
                          />{' '}
                        </span>
                      ))}
                    </p>
                    {showPassageVi && mode !== 'mock' && (
                      <div
                        className="pt-2 mt-2 border-t text-xs leading-relaxed space-y-1"
                        style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                      >
                        {para.sentences.map((sent) =>
                          sent.vi ? <p key={`${sent.anchorId}_vi`}>{sent.vi}</p> : null
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {mode !== 'mock' && (
                <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  💡 Mẹo: Chạm vào bất kỳ từ tiếng Anh nào trong bài đọc để tra nghĩa &amp; lưu thẳng vào WordNest FSRS v5!
                </p>
              )}
            </div>
          </div>
        )}

        {/* RIGHT PANE: QUESTION CARD + THEORY CARD + TEACHER CHAT */}
        <div
          className={`${
            activePassage
              ? mobilePane === 'question'
                ? 'block'
                : 'hidden lg:block'
              : 'block'
          } ${activePassage ? 'lg:col-span-6' : 'lg:col-span-12 max-w-3xl mx-auto w-full'} space-y-4`}
        >
          {/* Active Question Card */}
          <div
            className="rounded-3xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
                >
                  {currentQuestion.partLabel}
                </span>
                <div className="flex items-center gap-2 mt-2">
                  <span className="font-serif-display font-bold text-base">
                    Câu {currentQuestion.number} / {exam.questions.length}
                  </span>
                  {mode === 'review' && attemptResult && (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: attemptResult.perQuestionCorrect[currentQuestion.id]
                          ? 'var(--green-soft)'
                          : 'var(--red-soft)',
                        color: attemptResult.perQuestionCorrect[currentQuestion.id]
                          ? 'var(--green)'
                          : 'var(--red)',
                      }}
                    >
                      {attemptResult.perQuestionCorrect[currentQuestion.id] ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Đúng
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" /> Sai (Đáp án: {currentQuestion.correctAnswer})
                        </>
                      )}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {mode !== 'mock' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSendStudentChat(
                        mode === 'review'
                          ? 'Chữa chi tiết & gạch dẫn chứng câu này giúp em'
                          : 'Gợi ý hướng làm câu này, đừng nói đáp án!'
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-xl border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    {mode === 'review' ? `${persona.name} giảng` : 'Gợi ý AI'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setFlagged((prev) => ({
                      ...prev,
                      [currentQuestion.id]: !prev[currentQuestion.id],
                    }))
                  }
                  aria-label="Cắm cờ xem lại câu này"
                  className="p-2 rounded-xl border cursor-pointer"
                  style={{
                    backgroundColor: flagged[currentQuestion.id] ? 'var(--gold-soft)' : 'var(--bg)',
                    borderColor: flagged[currentQuestion.id] ? 'var(--gold)' : 'var(--border)',
                    color: flagged[currentQuestion.id] ? 'var(--gold)' : 'var(--text3)',
                  }}
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Question Prompt with live AI underline/highlight support */}
            <p className="text-sm sm:text-[15px] font-medium leading-relaxed">
              <AnnotatedText
                text={currentQuestion.prompt}
                anchorId={qAnchorId}
                annotations={annotations}
                interactiveWords={mode !== 'mock'}
                onWordClick={(word, sentence) => setLookupCtx({ word, sentence })}
              />
            </p>

            {/* Answer Controls: MCQ / TFNG vs Gap Fill */}
            {currentQuestion.type === 'gap_fill' ? (
              <div className="space-y-2">
                <label className="block text-xs font-medium" style={{ color: 'var(--text3)' }}>
                  Nhập đáp án (chỉ 1 từ nguyên gốc từ bài đọc):
                </label>
                <input
                  type="text"
                  disabled={mode === 'review'}
                  value={answers[currentQuestion.id] || ''}
                  onChange={(e) => handleSelectAnswer(currentQuestion, e.target.value)}
                  placeholder="Gõ từ cần điền..."
                  className="w-full rounded-2xl px-4 py-3 text-sm font-medium border outline-none"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor:
                      mode === 'review'
                        ? isQuestionAnswerCorrect(currentQuestion, answers[currentQuestion.id] || '')
                          ? 'var(--green)'
                          : 'var(--red)'
                        : 'var(--border2)',
                  }}
                />
                {mode === 'review' && (
                  <p className="text-xs font-semibold" style={{ color: 'var(--green)' }}>
                    Đáp án chuẩn: <span className="font-mono">{currentQuestion.correctAnswer}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {currentQuestion.options?.map((opt) => {
                  const optAnchorId = `${qAnchorId}_opt_${opt.id}`;
                  const selected = answers[currentQuestion.id] === opt.id;
                  const teacherStruck = struckOptAnchors.has(optAnchorId);
                  const userStruck = Boolean(userStruckOpts[optAnchorId]);
                  const teacherCircled = circledOptAnchors.has(optAnchorId);
                  const isCorrectOpt = opt.id === currentQuestion.correctAnswer;

                  let borderCol = selected ? 'var(--accent)' : 'var(--border)';
                  let bgCol = selected ? 'var(--accent-soft)' : 'var(--bg)';
                  if (mode === 'review') {
                    if (isCorrectOpt) {
                      borderCol = 'var(--green)';
                      bgCol = 'var(--green-soft)';
                    } else if (selected && !isCorrectOpt) {
                      borderCol = 'var(--red)';
                      bgCol = 'var(--red-soft)';
                    }
                  } else if (teacherCircled) {
                    borderCol = 'var(--green)';
                    bgCol = 'var(--green-soft)';
                  }

                  return (
                    <div
                      key={opt.id}
                      data-anchor-id={optAnchorId}
                      className={`rounded-2xl border transition-all flex items-center gap-2 pr-2 ${
                        teacherCircled ? 'ring-2 ring-emerald-500/70' : ''
                      }`}
                      style={{ backgroundColor: bgCol, borderColor: borderCol }}
                    >
                      <button
                        type="button"
                        disabled={mode === 'review'}
                        onClick={() => handleSelectAnswer(currentQuestion, opt.id)}
                        className={`flex-1 text-left px-3.5 py-3 flex items-start gap-3 cursor-pointer disabled:cursor-default ${
                          teacherStruck || userStruck ? 'line-through opacity-50' : ''
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5"
                          style={{
                            backgroundColor:
                              mode === 'review' && isCorrectOpt
                                ? 'var(--green)'
                                : selected
                                  ? 'var(--accent)'
                                  : 'var(--card)',
                            color:
                              (mode === 'review' && isCorrectOpt) || selected
                                ? '#fff'
                                : 'var(--text2)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          {opt.label.slice(0, 1)}
                        </span>
                        <span className="text-sm leading-snug">{opt.text}</span>
                      </button>

                      {/* Candidate self-elimination strikethrough button */}
                      {mode !== 'review' && (
                        <button
                          type="button"
                          onClick={() =>
                            setUserStruckOpts((prev) => ({
                              ...prev,
                              [optAnchorId]: !prev[optAnchorId],
                            }))
                          }
                          className="text-[11px] px-2 py-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
                          style={{ color: 'var(--text3)' }}
                          title="Gạch loại trừ đáp án này"
                          aria-label={`Gạch loại trừ đáp án ${opt.label}`}
                        >
                          {userStruck ? 'Bỏ gạch' : 'Loại'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Live Teacher Mini Theory Card */}
            {theoryCard && (
              <div
                className="rounded-2xl p-4 border space-y-2"
                style={{
                  backgroundColor: 'var(--gold-soft)',
                  borderColor: 'var(--gold)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--gold)' }}>
                    <BookOpen className="w-4 h-4 shrink-0" />
                    <span>Bảng lý thuyết: {theoryCard.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTheoryCard(null)}
                    aria-label="Đóng bảng lý thuyết"
                    className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <pre
                  className="text-xs font-mono whitespace-pre-wrap rounded-xl p-2.5 border"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  {theoryCard.formula}
                </pre>
                {theoryCard.example && (
                  <p className="text-xs italic" style={{ color: 'var(--text2)' }}>
                    Ví dụ: {theoryCard.example}
                  </p>
                )}
              </div>
            )}

            {/* Next / Prev Question Navigation */}
            <div className="pt-2 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                disabled={qIndex === 0}
                onClick={() => jumpToQuestion(qIndex - 1)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium border cursor-pointer disabled:opacity-35"
                style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                ← Câu trước
              </button>
              <button
                type="button"
                disabled={qIndex >= exam.questions.length - 1}
                onClick={() => jumpToQuestion(qIndex + 1)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-35"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Câu tiếp →
              </button>
            </div>
          </div>

          {/* ═══ QUESTION PALETTE ═══ */}
          <div
            className="rounded-2xl border p-3.5 space-y-2"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
              <span>Bảng câu hỏi ({answeredCount}/{exam.questions.length} đã trả lời)</span>
              <span>⚑ = Đánh dấu xem lại</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {exam.questions.map((q, idx) => {
                const isCur = idx === qIndex;
                const isAns = Boolean((answers[q.id] || '').trim());
                const isFlag = Boolean(flagged[q.id]);
                const revOk = attemptResult?.perQuestionCorrect[q.id];

                let bg = isAns ? 'var(--accent-soft)' : 'var(--bg)';
                let col = isAns ? 'var(--accent)' : 'var(--text2)';
                let border = isCur ? 'var(--accent)' : 'var(--border)';

                if (mode === 'review' && attemptResult) {
                  bg = revOk ? 'var(--green-soft)' : 'var(--red-soft)';
                  col = revOk ? 'var(--green)' : 'var(--red)';
                  border = isCur ? 'var(--text)' : revOk ? 'var(--green)' : 'var(--red)';
                } else if (isCur) {
                  bg = 'var(--accent)';
                  col = '#fff';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => jumpToQuestion(idx)}
                    className="relative w-8 h-8 rounded-xl text-xs font-semibold border cursor-pointer transition-transform hover:scale-105"
                    style={{ backgroundColor: bg, color: col, borderColor: border }}
                  >
                    {q.number}
                    {isFlag && (
                      <span
                        className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: 'var(--gold)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ═══ LIVE TEACHER CHAT & VOICE INTERACTION PANEL ═══ */}
          {mode !== 'mock' && (
            <div
              className="rounded-3xl border overflow-hidden"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                onClick={() => setChatOpen((o) => !o)}
                className="w-full px-4 py-3 border-b flex items-center justify-between text-left cursor-pointer"
                style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <MessageSquare className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <span>Trò chuyện trực tiếp với {persona.name} (Câu #{currentQuestion.number})</span>
                </div>
                <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  {chatOpen ? 'Thu gọn' : 'Mở khung chat'}
                </span>
              </button>

              {chatOpen && (
                <div className="p-4 space-y-3">
                  {/* Quick Student Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        disabled={thinking}
                        onClick={() => handleSendStudentChat(chip)}
                        className="text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-85 disabled:opacity-45"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--text2)',
                        }}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  {/* Conversation Transcript */}
                  <div
                    className="max-h-56 overflow-y-auto space-y-2.5 pr-1"
                  >
                    {chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.role === 'student' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className="max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed space-y-1"
                          style={{
                            backgroundColor:
                              msg.role === 'student' ? 'var(--accent)' : 'var(--bg)',
                            color: msg.role === 'student' ? '#fff' : 'var(--text)',
                            border: msg.role === 'teacher' ? '1px solid var(--border)' : 'none',
                          }}
                        >
                          <p>{msg.text}</p>
                          {msg.role === 'teacher' && (
                            <div
                              className="flex items-center justify-between gap-2 pt-1 text-[10px]"
                              style={{ color: 'var(--text3)' }}
                            >
                              <span>
                                {msg.provider
                                  ? `${msg.provider}${msg.latencyMs ? ` · ${msg.latencyMs}ms` : ''}`
                                  : persona.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => speakUtterance(msg.spokenText || msg.text, true)}
                                className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                                style={{ color: 'var(--accent)' }}
                              >
                                <Volume2 className="w-3 h-3" /> Nghe lại
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    {thinking && (
                      <div className="flex items-center gap-1.5 text-xs italic" style={{ color: 'var(--text3)' }}>
                        <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent)' }} />
                        {persona.name} đang phân tích câu #{currentQuestion.number}...
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Input + Voice Mic */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendStudentChat();
                    }}
                    className="flex items-center gap-2"
                  >
                    <button
                      type="button"
                      onClick={handleVoiceMicInput}
                      aria-label="Nói hỏi giáo viên bằng giọng nói"
                      className="p-2.5 rounded-xl border cursor-pointer shrink-0"
                      style={{
                        backgroundColor: listeningMic ? 'var(--red-soft)' : 'var(--bg)',
                        borderColor: listeningMic ? 'var(--red)' : 'var(--border)',
                        color: listeningMic ? 'var(--red)' : 'var(--text2)',
                      }}
                      title="Bấm nói chuyện bằng giọng nói (Việt / Anh)"
                    >
                      {listeningMic ? <MicOff className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" />}
                    </button>
                    <input
                      ref={chatInputRef}
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={`Nhắn hỏi ${persona.name} (vd: Tại sao câu B sai?)...`}
                      className="flex-1 rounded-xl px-3.5 py-2.5 text-xs border outline-none"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={thinking || !chatInput.trim()}
                      aria-label="Gửi câu hỏi"
                      className="p-2.5 rounded-xl text-white cursor-pointer disabled:opacity-40 shrink-0"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ═══ INTERACTIVE FLOATING TEACHER AVATAR ═══ */}
      {showTeacherAvatar && (
        <TeacherAvatar
          persona={teacherSettings.persona}
          emotion={avatarEmotion}
          mouthLevel={mouthLevel}
          speaking={speaking}
          voiceEnabled={teacherSettings.voiceEnabled}
          placement={teacherSettings.avatarPlacement}
          activeAnchorId={activeAnchorId}
          captionText={captionText}
          thinking={thinking}
          onToggleVoice={() =>
            updateTeacherSettings({ voiceEnabled: !teacherSettings.voiceEnabled })
          }
          onStopSpeaking={stopSpeaking}
          onOpenSettings={() => setShowSettingsModal(true)}
          onFocusChat={() => {
            setChatOpen(true);
            setTimeout(() => chatInputRef.current?.focus(), 60);
          }}
          onCyclePlacement={() =>
            updateTeacherSettings({
              avatarPlacement:
                teacherSettings.avatarPlacement === 'badge' ? 'follow' : 'badge',
            })
          }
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

      {lookupCtx && (
        <WordLookupPopover
          word={lookupCtx.word}
          contextSentence={lookupCtx.sentence}
          onClose={() => setLookupCtx(null)}
        />
      )}
    </div>
  );
}
