'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { combineAbortSignals, createTimeoutAbortSignal } from '@/lib/abort-signal';
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  History,
  ListChecks,
  Loader2,
  Mic,
  MicOff,
  PenTool,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { claimAudioChannel, releaseAudioChannel } from '@/lib/audio-coordinator';
import { stripSpeechMarkup } from '@/lib/bilingual-speech';
import {
  convertBandToToeicSwScore,
  getToeicSwProficiencyLevel,
  SPEAKING_PART_FILTERS,
  SPEAKING_PROMPTS,
  TOEIC_SPEAKING_FILTERS,
  TOEIC_SPEAKING_PROMPTS,
  TOEIC_SW_SCALE_MAX,
  TOEIC_WRITING_FILTERS,
  TOEIC_WRITING_PROMPTS,
  WRITING_PROMPTS,
  WRITING_TASK_FILTERS,
  type SpeakingPartType,
  type SwBandVocabItem,
} from '@/lib/speaking-writing-prompts';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { speakEnglish } from '@/lib/speech';
import { clearSwDraft, loadSwDraft, saveSwDraft } from '@/lib/sw-draft-storage';
import { DEFAULT_TUTOR_VOICE_ID } from '@/lib/tutor-voices';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { SwGradingHistoryItem } from '@/types/wordnest';

export const MAX_SPEAKING_RECORD_SEC = 180;
const SPEAKING_WARN_REMAINING_SEC = 15;

interface SpeakingEvalResponse {
  provider: string;
  transcript?: string;
  estimatedBand: number;
  criteria: {
    fluency: number;
    lexical: number;
    grammar: number;
    pronunciation: number;
  };
  mentorReplyVi: string;
  pronunciationTipsVi: string[];
  band8Upgrade: string;
  followUpQuestion: string;
}

interface WritingEvalResponse {
  provider: string;
  estimatedBand: number;
  wordCount: number;
  criteria: {
    taskResponse: number;
    coherence: number;
    lexical: number;
    grammar: number;
  };
  mentorReplyVi: string;
  strengthsVi: string[];
  fixes: Array<{ original: string; upgraded: string; reasonVi: string }>;
  band8SampleParagraph?: string;
}

interface SpeakingWritingStudioProps {
  initialSkill: 'speaking' | 'writing';
  onBack: () => void;
}

type StudioTab = 'speaking' | 'writing' | 'history';
type HelperPanelTab = 'outline' | 'vocab' | 'sample';

export function SpeakingWritingStudio({ initialSkill, onBack }: SpeakingWritingStudioProps) {
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);
  const words = useWordNestStore((s) => s.words);
  const addWord = useWordNestStore((s) => s.addWord);
  const bulkAddWords = useWordNestStore((s) => s.bulkAddWords);
  const createFolder = useWordNestStore((s) => s.createFolder);
  const swGradingHistory = useWordNestStore((s) => s.swGradingHistory);
  const recordSwGradingAttempt = useWordNestStore((s) => s.recordSwGradingAttempt);
  const deleteSwGradingAttempt = useWordNestStore((s) => s.deleteSwGradingAttempt);
  const showToast = useWordNestStore((s) => s.showToast);

  const [tab, setTab] = useState<StudioTab>(initialSkill);
  const [swTrack, setSwTrack] = useState<'toeic_sw' | 'ielts_sw'>('toeic_sw');
  const [helperTab, setHelperTab] = useState<HelperPanelTab>('outline');
  const [showSample, setShowSample] = useState(false);

  const activeSpPool = swTrack === 'toeic_sw' ? TOEIC_SPEAKING_PROMPTS : SPEAKING_PROMPTS;
  const activeWrPool = swTrack === 'toeic_sw' ? TOEIC_WRITING_PROMPTS : WRITING_PROMPTS;
  const activeSpFilters = swTrack === 'toeic_sw' ? TOEIC_SPEAKING_FILTERS : SPEAKING_PART_FILTERS;
  const activeWrFilters = swTrack === 'toeic_sw' ? TOEIC_WRITING_FILTERS : WRITING_TASK_FILTERS;

  // Filters
  const [spPartFilter, setSpPartFilter] = useState<'all' | SpeakingPartType>('all');
  const [wrTaskFilter, setWrTaskFilter] = useState<'all' | 'task1' | 'task2'>('all');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'speaking' | 'writing'>('all');

  // Speaking state (lazy-hydrated per promptId from localStorage — T5-09)
  const [spId, setSpId] = useState<string>(TOEIC_SPEAKING_PROMPTS[0].id);
  const [customSpQuestion, setCustomSpQuestion] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [spDraftText, setSpDraftText] = useState<string>(
    () => loadSwDraft('speaking', TOEIC_SPEAKING_PROMPTS[0].id)?.text ?? ''
  );
  const [spDraftRestored, setSpDraftRestored] = useState<boolean>(() =>
    Boolean(loadSwDraft('speaking', TOEIC_SPEAKING_PROMPTS[0].id)?.text.trim())
  );
  const [spLoading, setSpLoading] = useState(false);
  const [spResult, setSpResult] = useState<SpeakingEvalResponse | null>(null);

  // Writing state (lazy-hydrated per promptId from localStorage — T5-09)
  const [wrId, setWrId] = useState<string>(TOEIC_WRITING_PROMPTS[0].id);
  const [essay, setEssay] = useState<string>(
    () => loadSwDraft('writing', TOEIC_WRITING_PROMPTS[0].id)?.text ?? ''
  );
  const [wrDraftRestored, setWrDraftRestored] = useState<boolean>(() =>
    Boolean(loadSwDraft('writing', TOEIC_WRITING_PROMPTS[0].id)?.text.trim())
  );
  const [wrLoading, setWrLoading] = useState(false);
  const [wrResult, setWrResult] = useState<WritingEvalResponse | null>(null);

  // Voice playback state
  const [speakingVoice, setSpeakingVoice] = useState(false);
  const [coachSpeaking, setCoachSpeaking] = useState(false);
  const [coachVoiceLoading, setCoachVoiceLoading] = useState(false);

  const coachAudioRef = useRef<HTMLAudioElement | null>(null);
  const coachAudioUrlRef = useRef<string | null>(null);
  const coachTtsAbortRef = useRef<AbortController | null>(null);
  const coachVoiceSessionRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isStartingMicRef = useRef(false);
  const micSessionTokenRef = useRef(0);
  const discardNextRecordingRef = useRef(false);
  const spAbortRef = useRef<AbortController | null>(null);
  const wrAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  // Latest draft refs for synchronous flush on prompt switch / pagehide / unmount (T5-09)
  const spIdRef = useRef(spId);
  const wrIdRef = useRef(wrId);
  const spDraftTextRef = useRef(spDraftText);
  const essayRef = useRef(essay);
  const hydratedSpIdRef = useRef<string>(TOEIC_SPEAKING_PROMPTS[0].id);
  const hydratedWrIdRef = useRef<string>(TOEIC_WRITING_PROMPTS[0].id);

  useEffect(() => {
    spIdRef.current = spId;
  }, [spId]);
  useEffect(() => {
    wrIdRef.current = wrId;
  }, [wrId]);
  useEffect(() => {
    spDraftTextRef.current = spDraftText;
  }, [spDraftText]);
  useEffect(() => {
    essayRef.current = essay;
  }, [essay]);

  const filteredSpPrompts = useMemo(
    () =>
      spPartFilter === 'all'
        ? activeSpPool
        : activeSpPool.filter((p) => p.partType === spPartFilter),
    [activeSpPool, spPartFilter]
  );

  const filteredWrPrompts = useMemo(
    () =>
      wrTaskFilter === 'all'
        ? activeWrPool
        : activeWrPool.filter((p) => p.taskGroup === wrTaskFilter),
    [activeWrPool, wrTaskFilter]
  );

  const currentSp = useMemo(
    () =>
      filteredSpPrompts.find((p) => p.id === spId) ||
      activeSpPool.find((p) => p.id === spId) ||
      filteredSpPrompts[0] ||
      activeSpPool[0],
    [filteredSpPrompts, activeSpPool, spId]
  );

  const currentWr = useMemo(
    () =>
      filteredWrPrompts.find((p) => p.id === wrId) ||
      activeWrPool.find((p) => p.id === wrId) ||
      filteredWrPrompts[0] ||
      activeWrPool[0],
    [filteredWrPrompts, activeWrPool, wrId]
  );

  const activeSpQuestion = customSpQuestion || currentSp.question;
  const essayWordCount = essay.trim() ? essay.trim().split(/\s+/).filter(Boolean).length : 0;

  const existingWordSet = useMemo(
    () => new Set(words.map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  const filteredHistory = useMemo(
    () =>
      historyFilter === 'all'
        ? swGradingHistory
        : swGradingHistory.filter((item) => item.skill === historyFilter),
    [swGradingHistory, historyFilter]
  );

  const flushCurrentDraftsSync = () => {
    if (hydratedWrIdRef.current === wrIdRef.current) {
      saveSwDraft('writing', wrIdRef.current, essayRef.current);
    }
    if (hydratedSpIdRef.current === spIdRef.current) {
      saveSwDraft('speaking', spIdRef.current, spDraftTextRef.current);
    }
  };

  const stopAllMicTracks = (extraStream?: MediaStream | null) => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const streams = new Set<MediaStream>();
    if (extraStream) streams.add(extraStream);
    if (mediaStreamRef.current) streams.add(mediaStreamRef.current);
    streams.forEach((stream) => {
      try {
        stream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // Ignore
          }
        });
      } catch {
        // Ignore
      }
    });
    mediaStreamRef.current = null;
  };

  const cancelActiveRecording = (discard = true) => {
    micSessionTokenRef.current += 1;
    isStartingMicRef.current = false;
    discardNextRecordingRef.current = discard;
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // Ignore
    }
    mediaRecorderRef.current = null;
    stopAllMicTracks();
    if (mountedRef.current) {
      setIsRecording(false);
    }
  };

  const stopCoachTtsVoice = () => {
    coachVoiceSessionRef.current += 1;
    coachTtsAbortRef.current?.abort();
    coachTtsAbortRef.current = null;
    if (coachAudioRef.current) {
      try {
        coachAudioRef.current.onended = null;
        coachAudioRef.current.onerror = null;
        coachAudioRef.current.pause();
      } catch {
        // Ignore
      }
      coachAudioRef.current = null;
    }
    if (coachAudioUrlRef.current) {
      try {
        URL.revokeObjectURL(coachAudioUrlRef.current);
      } catch {
        // Ignore
      }
      coachAudioUrlRef.current = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore
    }
    releaseAudioChannel('tutor_voice');
    if (mountedRef.current) {
      setCoachVoiceLoading(false);
      setCoachSpeaking(false);
    }
  };

  // Flush current Speaking & Writing drafts synchronously on pagehide / hidden tab / unmount (T5-09)
  useEffect(() => {
    const handlePageHide = () => flushCurrentDraftsSync();
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushCurrentDraftsSync();
    };
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushCurrentDraftsSync();
    };
  }, []);

  // Debounced auto-save for Writing essay per promptId (T5-09)
  useEffect(() => {
    if (hydratedWrIdRef.current !== wrId) return;
    const timer = window.setTimeout(() => {
      saveSwDraft('writing', wrId, essay);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [wrId, essay]);

  // Debounced auto-save for Speaking draft notes per promptId (T5-09)
  useEffect(() => {
    if (hydratedSpIdRef.current !== spId) return;
    const timer = window.setTimeout(() => {
      saveSwDraft('speaking', spId, spDraftText);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [spId, spDraftText]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      spAbortRef.current?.abort();
      wrAbortRef.current?.abort();
      stopCoachTtsVoice();
      cancelActiveRecording(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (recordedUrl) {
        try {
          URL.revokeObjectURL(recordedUrl);
        } catch {
          // Ignore
        }
      }
    };
  }, [recordedUrl]);

  const stopVoice = () => {
    stopCoachTtsVoice();
    if (mountedRef.current) {
      setSpeakingVoice(false);
    }
  };

  const playEnglishPrompt = (englishText: string) => {
    const clean = stripSpeechMarkup(englishText).trim();
    if (!clean) return;
    stopCoachTtsVoice();
    setSpeakingVoice(true);
    try {
      speakEnglish(clean, 0.95);
      const estMs = Math.min(25000, Math.max(2500, clean.split(/\s+/).length * 420));
      setTimeout(() => {
        if (mountedRef.current) setSpeakingVoice(false);
      }, estMs);
    } catch {
      setSpeakingVoice(false);
    }
  };

  const playWebSpeechFallback = (text: string, sessionId: number) => {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      !mountedRef.current ||
      coachVoiceSessionRef.current !== sessionId
    ) {
      if (mountedRef.current && coachVoiceSessionRef.current === sessionId) {
        setCoachVoiceLoading(false);
        setCoachSpeaking(false);
      }
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'vi-VN';
      utter.rate = Math.max(0.85, Math.min(1.25, teacherSettings.voiceRate || 1.0));
      claimAudioChannel('tutor_voice', () => {
        if (coachVoiceSessionRef.current === sessionId) {
          stopCoachTtsVoice();
        }
      });
      setCoachVoiceLoading(false);
      setCoachSpeaking(true);
      const finish = () => {
        if (coachVoiceSessionRef.current === sessionId) {
          releaseAudioChannel('tutor_voice');
          if (mountedRef.current) {
            setCoachSpeaking(false);
            setCoachVoiceLoading(false);
          }
        }
      };
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } catch {
      if (mountedRef.current && coachVoiceSessionRef.current === sessionId) {
        setCoachVoiceLoading(false);
        setCoachSpeaking(false);
      }
    }
  };

  // Real `/api/tutor-tts` voice feedback with BYOK, turnId, AbortController & Blob URL cleanup (T5-11)
  const toggleCoachFeedbackVoice = async (mentorReplyVi: string, feedbackKey: string) => {
    if (coachSpeaking || coachVoiceLoading) {
      stopCoachTtsVoice();
      return;
    }
    const cleanText = stripSpeechMarkup(mentorReplyVi).trim();
    if (!cleanText) return;

    stopVoice();
    const sessionId = ++coachVoiceSessionRef.current;
    const controller = new AbortController();
    coachTtsAbortRef.current = controller;
    setCoachVoiceLoading(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '').trim();
      if (cleanKey) headers['x-gemini-key'] = cleanKey;

      const res = await fetch('/api/tutor-tts', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          text: cleanText,
          voiceId: teacherSettings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID,
          rate: teacherSettings.voiceRate || 1.0,
          turnId: feedbackKey,
        }),
      });

      if (!mountedRef.current || controller.signal.aborted || coachVoiceSessionRef.current !== sessionId) {
        return;
      }

      if (!res.ok) {
        playWebSpeechFallback(cleanText, sessionId);
        return;
      }

      const blob = await res.blob();
      if (!mountedRef.current || controller.signal.aborted || coachVoiceSessionRef.current !== sessionId) {
        return;
      }
      if (!blob || blob.size < 64) {
        playWebSpeechFallback(cleanText, sessionId);
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      if (!mountedRef.current || controller.signal.aborted || coachVoiceSessionRef.current !== sessionId) {
        URL.revokeObjectURL(objectUrl);
        return;
      }
      if (coachAudioUrlRef.current) {
        URL.revokeObjectURL(coachAudioUrlRef.current);
      }
      coachAudioUrlRef.current = objectUrl;

      const audio = new Audio(objectUrl);
      audio.setAttribute('playsinline', 'true');
      coachAudioRef.current = audio;

      claimAudioChannel('tutor_voice', () => {
        if (coachVoiceSessionRef.current === sessionId) {
          stopCoachTtsVoice();
        }
      });

      const cleanupAfterPlay = () => {
        if (coachAudioUrlRef.current === objectUrl) {
          URL.revokeObjectURL(objectUrl);
          coachAudioUrlRef.current = null;
        } else {
          URL.revokeObjectURL(objectUrl);
        }
        if (coachAudioRef.current === audio) {
          coachAudioRef.current = null;
        }
        if (coachVoiceSessionRef.current === sessionId) {
          releaseAudioChannel('tutor_voice');
          if (mountedRef.current) {
            setCoachSpeaking(false);
            setCoachVoiceLoading(false);
          }
        }
      };

      audio.onended = cleanupAfterPlay;
      audio.onerror = cleanupAfterPlay;
      setCoachVoiceLoading(false);
      setCoachSpeaking(true);
      await audio.play();
    } catch (err) {
      if (
        controller.signal.aborted ||
        coachVoiceSessionRef.current !== sessionId ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return;
      }
      playWebSpeechFallback(cleanText, sessionId);
    } finally {
      if (coachTtsAbortRef.current === controller) {
        coachTtsAbortRef.current = null;
      }
    }
  };

  const handleSelectSpeakingPrompt = (nextId: string) => {
    if (nextId === spId && !customSpQuestion) return;
    stopVoice();
    cancelActiveRecording(true);
    // Flush old prompt draft before loading next prompt draft (T5-09)
    if (hydratedSpIdRef.current === spId) {
      saveSwDraft('speaking', spId, spDraftTextRef.current);
    }
    const nextDraft = loadSwDraft('speaking', nextId);
    const nextText = nextDraft?.text ?? '';
    hydratedSpIdRef.current = nextId;
    spIdRef.current = nextId;
    spDraftTextRef.current = nextText;
    setSpId(nextId);
    setSpDraftText(nextText);
    setSpDraftRestored(Boolean(nextText.trim()));
    setCustomSpQuestion(null);
    setSpResult(null);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setRecordSec(0);
    setShowSample(false);
  };

  const handleSelectWritingPrompt = (nextId: string) => {
    if (nextId === wrId) return;
    stopVoice();
    // Flush old prompt essay draft before loading next prompt draft (T5-09)
    if (hydratedWrIdRef.current === wrId) {
      saveSwDraft('writing', wrId, essayRef.current);
    }
    const nextDraft = loadSwDraft('writing', nextId);
    const nextText = nextDraft?.text ?? '';
    hydratedWrIdRef.current = nextId;
    wrIdRef.current = nextId;
    essayRef.current = nextText;
    setWrId(nextId);
    setEssay(nextText);
    setWrDraftRestored(Boolean(nextText.trim()));
    setWrResult(null);
    setShowSample(false);
  };

  const handleClearWritingDraft = () => {
    clearSwDraft('writing', wrId);
    essayRef.current = '';
    setEssay('');
    setWrDraftRestored(false);
    showToast('Đã xóa bản nháp bài viết của đề này.', 'default');
  };

  const handleClearSpeakingDraft = () => {
    clearSwDraft('speaking', spId);
    spDraftTextRef.current = '';
    setSpDraftText('');
    setSpDraftRestored(false);
    showToast('Đã xóa ghi chú nháp của đề Speaking này.', 'default');
  };

  const handleSaveBandVocabItem = (item: SwBandVocabItem, folderTitle: string) => {
    const key = item.word.trim().toLowerCase();
    if (existingWordSet.has(key)) return;
    const folder = createFolder(folderTitle);
    addWord({
      word: item.word,
      phonetic: item.phonetic,
      meaning: item.meaning,
      example: item.example,
      type: item.type,
      level: item.level,
      folderIds: folder ? [folder.id] : undefined,
    });
    showToast(`Đã lưu "${item.word}" vào Sổ từ FSRS!`, 'success');
  };

  const handleSaveAllBandVocab = (items: readonly SwBandVocabItem[], folderTitle: string) => {
    const folder = createFolder(folderTitle);
    const res = bulkAddWords(
      items.map((item) => ({
        word: item.word,
        phonetic: item.phonetic,
        meaning: item.meaning,
        example: item.example,
        type: item.type,
        level: item.level,
      })),
      folder?.id
    );
    showToast(
      res.added > 0
        ? `Đã lưu ${res.added} cụm từ Band 7.5+ vào "${folder?.name || 'Sổ từ'}"!`
        : 'Toàn bộ cụm từ của đề này đã có sẵn trong Sổ từ!',
      'success'
    );
  };

  const handleSaveUpgradeToFsrs = (phrase: string, meaningVi: string, exampleSentence?: string) => {
    const cleanPhrase = stripSpeechMarkup(phrase).trim().slice(0, 120);
    if (!cleanPhrase) return;
    const key = cleanPhrase.toLowerCase();
    if (existingWordSet.has(key)) {
      showToast('Cụm nâng cấp này đã có sẵn trong Sổ từ FSRS!', 'default');
      return;
    }
    const folderTitle = swTrack === 'toeic_sw' ? 'TOEIC S&W · Nâng cấp Cô My' : 'IELTS S&W · Nâng cấp Cô My';
    const folder = createFolder(folderTitle);
    const res = addWord({
      word: cleanPhrase,
      phonetic: '',
      meaning: stripSpeechMarkup(meaningVi).trim().slice(0, 220) || 'Cụm diễn đạt nâng cấp từ Cô My',
      example: exampleSentence ? stripSpeechMarkup(exampleSentence).trim().slice(0, 260) : cleanPhrase,
      type: 'phrase',
      level: 'medium',
      folderIds: folder ? [folder.id] : undefined,
    });
    if (res && 'blockedByPlanLimit' in res && res.blockedByPlanLimit) {
      showToast('Sổ từ gói Miễn phí đã đạt giới hạn. Nâng cấp Tự Học để lưu không giới hạn!', 'default');
      return;
    }
    showToast(`Đã lưu cụm nâng cấp vào "${folder?.name || 'Sổ từ FSRS'}"!`, 'success');
  };

  const toggleSpeakingRecord = async () => {
    if (isRecording) {
      discardNextRecordingRef.current = false;
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        } else {
          mediaRecorderRef.current = null;
          stopAllMicTracks();
          setIsRecording(false);
        }
      } catch {
        mediaRecorderRef.current = null;
        stopAllMicTracks();
        setIsRecording(false);
      }
      return;
    }

    if (isStartingMicRef.current) return;

    stopVoice();
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      showToast('Thiết bị không hỗ trợ thu âm Micro — bạn có thể gõ câu trả lời nháp bên dưới.', 'default');
      return;
    }

    isStartingMicRef.current = true;
    const sessionToken = ++micSessionTokenRef.current;
    discardNextRecordingRef.current = false;
    let acquiredStream: MediaStream | null = null;

    try {
      acquiredStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current || micSessionTokenRef.current !== sessionToken) {
        stopAllMicTracks(acquiredStream);
        return;
      }
      mediaStreamRef.current = acquiredStream;
      const chunks: BlobPart[] = [];
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(acquiredStream, { mimeType: preferredMime })
        : new MediaRecorder(acquiredStream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onerror = () => {
        stopAllMicTracks(acquiredStream);
        if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;
        if (!mountedRef.current) return;
        setIsRecording(false);
        showToast('Lỗi thu âm Micro — đã tự động tắt Micro an toàn.', 'error');
      };
      recorder.onstop = () => {
        stopAllMicTracks(acquiredStream);
        if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;
        if (!mountedRef.current || discardNextRecordingRef.current) {
          discardNextRecordingRef.current = false;
          return;
        }
        setIsRecording(false);
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size >= 400) {
          setRecordedBlob(blob);
          setRecordedUrl(URL.createObjectURL(blob));
        }
      };

      setRecordedBlob(null);
      setRecordedUrl(null);
      setRecordSec(0);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => {
        setRecordSec((prev) => {
          const next = prev + 1;
          if (next === MAX_SPEAKING_RECORD_SEC - SPEAKING_WARN_REMAINING_SEC) {
            showToast(
              `Còn ${SPEAKING_WARN_REMAINING_SEC} giây trước khi tự dừng ghi âm (tối đa ${MAX_SPEAKING_RECORD_SEC}s).`,
              'default'
            );
          }
          if (next >= MAX_SPEAKING_RECORD_SEC) {
            if (recordTimerRef.current) {
              clearInterval(recordTimerRef.current);
              recordTimerRef.current = null;
            }
            try {
              if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                mediaRecorderRef.current.stop();
              } else {
                stopAllMicTracks(acquiredStream);
                if (mountedRef.current) setIsRecording(false);
              }
            } catch {
              stopAllMicTracks(acquiredStream);
              if (mountedRef.current) setIsRecording(false);
            }
            if (mountedRef.current) {
              showToast(
                `Đã đạt giới hạn tối đa ${MAX_SPEAKING_RECORD_SEC}s — bản thu âm đã sẵn sàng để Cô My chấm!`,
                'default'
              );
            }
            return MAX_SPEAKING_RECORD_SEC;
          }
          return next;
        });
      }, 1000);
      recorder.start();
    } catch {
      stopAllMicTracks(acquiredStream);
      mediaRecorderRef.current = null;
      if (mountedRef.current) {
        setIsRecording(false);
        showToast('Không thể mở Micro (vui lòng cấp quyền Micro cho WordNest).', 'error');
      }
    } finally {
      if (micSessionTokenRef.current === sessionToken) {
        isStartingMicRef.current = false;
      }
    }
  };

  const handleEvaluateSpeaking = async () => {
    if (spLoading) return;
    if (!recordedBlob && !spDraftText.trim()) {
      showToast('Hãy bấm Micro trả lời (hoặc gõ nháp) trước khi nhờ Cô My chấm nhé!', 'default');
      return;
    }
    spAbortRef.current?.abort();
    const controller = new AbortController();
    spAbortRef.current = controller;
    setSpLoading(true);
    setSpResult(null);

    const reqTimeout = createTimeoutAbortSignal(25_000);
    const reqCombined = combineAbortSignals([controller.signal, reqTimeout.signal]);
    try {
      const headers: Record<string, string> = {};
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanKey) headers['x-gemini-key'] = cleanKey;

      const form = new FormData();
      form.append('mode', 'speaking_eval');
      form.append(
        'meta',
        JSON.stringify({
          promptId: customSpQuestion ? '' : currentSp.id,
          track: swTrack,
          partLabel: customSpQuestion
            ? swTrack === 'toeic_sw'
              ? 'TOEIC Speaking Follow-up'
              : 'IELTS Speaking Follow-up'
            : currentSp.partLabel,
          question: activeSpQuestion,
          typedAnswer: spDraftText.trim(),
        })
      );
      if (recordedBlob) {
        form.append('audio', recordedBlob, 'speaking.webm');
      }

      const res = await fetch('/api/tutor-companion', {
        method: 'POST',
        headers,
        body: form,
        signal: reqCombined.signal,
      });
      const data = (await res.json().catch(() => null)) as (SpeakingEvalResponse & { error?: string }) | null;
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok || !data?.mentorReplyVi) {
        showToast(data?.error || 'Không thể chấm bài nói lúc này.', 'error');
        return;
      }
      setSpResult(data);
      recordSwGradingAttempt({
        id: `sw_sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        skill: 'speaking',
        promptId: currentSp.id,
        taskLabel: customSpQuestion ? 'IELTS Speaking Follow-up' : currentSp.partLabel,
        topic: currentSp.topic,
        questionOrPrompt: activeSpQuestion,
        userSubmission: data.transcript || spDraftText.trim() || `(Bản thu âm ${recordSec}s)`,
        estimatedBand: data.estimatedBand,
        criteria: {
          c1Label: 'Fluency',
          c1: data.criteria.fluency,
          c2Label: 'Lexical',
          c2: data.criteria.lexical,
          c3Label: 'Grammar',
          c3: data.criteria.grammar,
          c4Label: 'Pronunciation',
          c4: data.criteria.pronunciation,
        },
        mentorReplyVi: data.mentorReplyVi,
        tipsOrStrengthsVi: data.pronunciationTipsVi,
        band8Upgrade: data.band8Upgrade,
        followUpQuestion: data.followUpQuestion,
        createdAt: new Date().toISOString(),
      });
      showToast(
        swTrack === 'toeic_sw'
          ? `Đã lưu kết quả TOEIC Speaking (${convertBandToToeicSwScore(data.estimatedBand)}/200) vào Lịch sử!`
          : `Đã lưu kết quả Speaking Band ${data.estimatedBand.toFixed(1)} vào Lịch sử!`,
        'success'
      );
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      if (mountedRef.current) showToast('Lỗi kết nối khi chấm IELTS Speaking.', 'error');
    } finally {
      reqCombined.cleanup();
      reqTimeout.cleanup();
      if (mountedRef.current && spAbortRef.current === controller) {
        spAbortRef.current = null;
        setSpLoading(false);
      }
    }
  };

  const handleEvaluateWriting = async () => {
    if (wrLoading) return;
    if (essayWordCount < 15) {
      showToast('Viết tối thiểu 15 từ để Cô My chấm & sửa từng câu cho bạn nhé!', 'default');
      return;
    }
    wrAbortRef.current?.abort();
    const controller = new AbortController();
    wrAbortRef.current = controller;
    setWrLoading(true);
    setWrResult(null);

    const reqTimeout = createTimeoutAbortSignal(25_000);
    const reqCombined = combineAbortSignals([controller.signal, reqTimeout.signal]);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanKey) headers['x-gemini-key'] = cleanKey;

      const res = await fetch('/api/tutor-companion', {
        method: 'POST',
        headers,
        signal: reqCombined.signal,
        body: JSON.stringify({
          mode: 'writing_eval',
          promptId: currentWr.id,
          track: swTrack,
          taskLabel: currentWr.taskLabel,
          prompt: currentWr.prompt,
          essay: essay.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as (WritingEvalResponse & { error?: string }) | null;
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok || !data?.mentorReplyVi) {
        showToast(data?.error || 'Không thể chấm bài viết lúc này.', 'error');
        return;
      }
      setWrResult(data);
      recordSwGradingAttempt({
        id: `sw_wr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        skill: 'writing',
        promptId: currentWr.id,
        taskLabel: currentWr.taskLabel,
        topic: currentWr.topic,
        questionOrPrompt: currentWr.prompt,
        userSubmission: essay.trim(),
        wordCount: data.wordCount || essayWordCount,
        estimatedBand: data.estimatedBand,
        criteria: {
          c1Label: 'Task Resp.',
          c1: data.criteria.taskResponse,
          c2Label: 'Coherence',
          c2: data.criteria.coherence,
          c3Label: 'Lexical',
          c3: data.criteria.lexical,
          c4Label: 'Grammar',
          c4: data.criteria.grammar,
        },
        mentorReplyVi: data.mentorReplyVi,
        tipsOrStrengthsVi: data.strengthsVi,
        fixes: data.fixes,
        band8Upgrade: data.band8SampleParagraph,
        createdAt: new Date().toISOString(),
      });
      showToast(`Đã lưu kết quả Writing Band ${data.estimatedBand.toFixed(1)} vào Lịch sử!`, 'success');
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      if (mountedRef.current) showToast('Lỗi kết nối khi chấm IELTS Writing.', 'error');
    } finally {
      reqCombined.cleanup();
      reqTimeout.cleanup();
      if (mountedRef.current && wrAbortRef.current === controller) {
        wrAbortRef.current = null;
        setWrLoading(false);
      }
    }
  };

  const handleOpenHistoryItem = (item: SwGradingHistoryItem) => {
    stopVoice();
    cancelActiveRecording(true);
    flushCurrentDraftsSync();
    if (item.skill === 'speaking') {
      setSpPartFilter('all');
      hydratedSpIdRef.current = item.promptId;
      spIdRef.current = item.promptId;
      spDraftTextRef.current = item.userSubmission;
      setSpId(item.promptId);
      setCustomSpQuestion(null);
      setSpDraftText(item.userSubmission);
      setSpDraftRestored(false);
      setSpResult({
        provider: 'history',
        transcript: item.userSubmission,
        estimatedBand: item.estimatedBand,
        criteria: {
          fluency: item.criteria.c1,
          lexical: item.criteria.c2,
          grammar: item.criteria.c3,
          pronunciation: item.criteria.c4,
        },
        mentorReplyVi: item.mentorReplyVi,
        pronunciationTipsVi: item.tipsOrStrengthsVi || [],
        band8Upgrade: item.band8Upgrade || '',
        followUpQuestion: item.followUpQuestion || '',
      });
      setTab('speaking');
    } else {
      setWrTaskFilter('all');
      hydratedWrIdRef.current = item.promptId;
      wrIdRef.current = item.promptId;
      essayRef.current = item.userSubmission;
      setWrId(item.promptId);
      setEssay(item.userSubmission);
      setWrDraftRestored(false);
      setWrResult({
        provider: 'history',
        estimatedBand: item.estimatedBand,
        wordCount: item.wordCount || item.userSubmission.split(/\s+/).filter(Boolean).length,
        criteria: {
          taskResponse: item.criteria.c1,
          coherence: item.criteria.c2,
          lexical: item.criteria.c3,
          grammar: item.criteria.c4,
        },
        mentorReplyVi: item.mentorReplyVi,
        strengthsVi: item.tipsOrStrengthsVi || [],
        fixes: item.fixes || [],
        band8SampleParagraph: item.band8Upgrade,
      });
      setTab('writing');
    }
  };

  const renderStudyHelperCard = (
    outlineVi: readonly string[],
    bandVocab: readonly SwBandVocabItem[],
    sampleAnswer: string,
    folderTitle: string
  ) => {
    const savedCount = bandVocab.filter((v) => existingWordSet.has(v.word.trim().toLowerCase())).length;
    const allSaved = savedCount === bandVocab.length;

    return (
      <div
        data-testid="sw-study-toolkit"
        className="rounded-2xl border p-3.5 space-y-3"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            {[
              { id: 'outline' as const, label: 'Dàn ý gợi ý', shortLabel: 'Dàn ý', icon: ListChecks },
              {
                id: 'vocab' as const,
                label: swTrack === 'toeic_sw' ? `Từ vựng công sở (${bandVocab.length})` : `Từ vựng 7.5+ (${bandVocab.length})`,
                shortLabel: swTrack === 'toeic_sw' ? `Từ vựng (${bandVocab.length})` : `Từ 7.5+ (${bandVocab.length})`,
                icon: BookOpen,
              },
              { id: 'sample' as const, label: 'Bài mẫu', shortLabel: 'Bài mẫu', icon: Sparkles },
            ].map((item) => {
              const Icon = item.icon;
              const active = helperTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`sw-helper-tab-${item.id}`}
                  onClick={() => setHelperTab(item.id)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-text)' : 'var(--text3)',
                  }}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {helperTab === 'vocab' && (
            <button
              type="button"
              data-testid="sw-save-all-vocab-btn"
              disabled={allSaved}
              onClick={() => handleSaveAllBandVocab(bandVocab, folderTitle)}
              className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-65"
              style={{
                backgroundColor: allSaved ? 'rgba(22,163,74,0.12)' : 'var(--card)',
                borderColor: allSaved ? 'rgba(22,163,74,0.35)' : 'var(--border2)',
                color: allSaved ? '#15803D' : 'var(--accent-text)',
              }}
            >
              {allSaved ? <BookmarkCheck className="w-3 h-3" /> : <BookmarkPlus className="w-3 h-3" />}
              {allSaved ? 'Đã có đủ 8 cụm' : `Lưu ${bandVocab.length - savedCount} cụm vào FSRS`}
            </button>
          )}
        </div>

        {helperTab === 'outline' && (
          <ol className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
            {outlineVi.map((step, i) => (
              <li key={i} className="flex items-start gap-2">
                <span
                  className="w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}

        {helperTab === 'vocab' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-0.5">
            {bandVocab.map((item) => {
              const key = item.word.trim().toLowerCase();
              const isSaved = existingWordSet.has(key);
              return (
                <div
                  key={key}
                  className="rounded-xl border p-2.5 flex flex-col justify-between gap-1.5"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-snug" style={{ color: 'var(--text)' }}>
                          {item.word}
                        </div>
                        <div className="text-[10.5px] font-mono" style={{ color: 'var(--text3)' }}>
                          {item.phonetic}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakEnglish(item.word, 0.92)}
                        aria-label={`Nghe phát âm ${item.word}`}
                        className="w-6 h-6 rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80"
                        style={{ borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                      >
                        <Volume2 className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--text2)' }}>
                      {item.meaning}
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => handleSaveBandVocabItem(item, folderTitle)}
                      className="px-2 py-0.5 rounded-md border text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-75"
                      style={{
                        backgroundColor: isSaved ? 'rgba(22,163,74,0.12)' : 'var(--bg)',
                        borderColor: isSaved ? 'rgba(22,163,74,0.35)' : 'var(--border)',
                        color: isSaved ? '#15803D' : 'var(--text2)',
                      }}
                    >
                      {isSaved ? <Check className="w-2.5 h-2.5" /> : <BookmarkPlus className="w-2.5 h-2.5" />}
                      {isSaved ? 'Đã có' : 'Lưu FSRS'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {helperTab === 'sample' && (
          <div className="space-y-2.5">
            {!showSample ? (
              <div className="rounded-xl border border-dashed p-4 text-center space-y-2" style={{ borderColor: 'var(--border2)', backgroundColor: 'var(--card)' }}>
                <p className="text-xs" style={{ color: 'var(--text2)' }}>
                  Bài mẫu Band 8.0 được <strong>ẩn mặc định</strong> để bạn tự lên ý tưởng trước. Bấm mở khi cần tham khảo cách diễn đạt!
                </p>
                <button
                  type="button"
                  data-testid="sw-reveal-sample-btn"
                  onClick={() => setShowSample(true)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Mở xem bài mẫu tham khảo
                </button>
              </div>
            ) : (
              <div className="rounded-xl border p-3.5 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold" style={{ color: 'var(--green-text)' }}>
                    Bài mẫu tham khảo Band 8.0
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => playEnglishPrompt(sampleAnswer)}
                      className="px-2 py-0.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      style={{ borderColor: 'var(--border)', color: 'var(--accent-text)' }}
                    >
                      <Volume2 className="w-3 h-3" />
                      Nghe đọc
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSample(false)}
                      className="px-2 py-0.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                    >
                      <EyeOff className="w-3 h-3" />
                      Ẩn lại
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: 'var(--text)' }}>
                  {sampleAnswer}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const spCurrentIdx = filteredSpPrompts.findIndex((p) => p.id === currentSp.id);
  const wrCurrentIdx = filteredWrPrompts.findIndex((p) => p.id === currentWr.id);

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10" data-testid="speaking-writing-studio">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={() => {
              flushCurrentDraftsSync();
              cancelActiveRecording(true);
              stopVoice();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại Phòng Đề
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-serif-display text-lg sm:text-xl font-bold leading-snug">
                {swTrack === 'toeic_sw'
                  ? 'Phòng Luyện TOEIC Speaking & Writing (Thang 0–200)'
                  : 'Phòng Luyện IELTS Speaking & Writing (24 Đề)'}
              </h1>
              {SHOW_IELTS_TRACK && (
                <button
                  type="button"
                  data-testid="sw-track-toggle"
                  onClick={() => {
                    const next = swTrack === 'toeic_sw' ? 'ielts_sw' : 'toeic_sw';
                    setSwTrack(next);
                    setSpPartFilter('all');
                    setWrTaskFilter('all');
                    setSpId(next === 'toeic_sw' ? TOEIC_SPEAKING_PROMPTS[0].id : SPEAKING_PROMPTS[0].id);
                    setWrId(next === 'toeic_sw' ? TOEIC_WRITING_PROMPTS[0].id : WRITING_PROMPTS[0].id);
                  }}
                  className="px-2 py-0.5 rounded-lg border text-[10.5px] font-bold cursor-pointer"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--accent-text)' }}
                >
                  Đổi sang {swTrack === 'toeic_sw' ? 'IELTS' : 'TOEIC S&W'}
                </button>
              )}
            </div>
            <p className="text-xs" style={{ color: 'var(--text3)' }}>
              {swTrack === 'toeic_sw'
                ? '11 câu TOEIC Speaking (Q1–11) + 8 câu TOEIC Writing (Q1–8) · Chấm chuẩn thang 0–200 kèm Cô My 1-1'
                : '12 đề Speaking + 12 đề Writing · Đủ dàn ý, từ vựng Band 7.5+ lưu 1 chạm FSRS & Cô My chấm 4 tiêu chí'}
            </p>
          </div>
        </div>

        {/* 3-Tab Switcher: Speaking / Writing / History */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-2xl border self-start sm:self-auto shrink-0 max-w-full overflow-x-auto"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
        >
          <button
            type="button"
            data-testid="sw-tab-speaking"
            onClick={() => {
              flushCurrentDraftsSync();
              stopVoice();
              setTab('speaking');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            style={{
              backgroundColor: tab === 'speaking' ? 'var(--accent)' : 'transparent',
              color: tab === 'speaking' ? '#fff' : 'var(--text2)',
            }}
          >
            <Mic className="w-3.5 h-3.5 shrink-0" />
            <span>Speaking ({activeSpPool.length})</span>
          </button>
          <button
            type="button"
            data-testid="sw-tab-writing"
            onClick={() => {
              flushCurrentDraftsSync();
              cancelActiveRecording(true);
              stopVoice();
              setTab('writing');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            style={{
              backgroundColor: tab === 'writing' ? 'var(--accent)' : 'transparent',
              color: tab === 'writing' ? '#fff' : 'var(--text2)',
            }}
          >
            <PenTool className="w-3.5 h-3.5 shrink-0" />
            <span>Writing ({activeWrPool.length})</span>
          </button>
          <button
            type="button"
            data-testid="sw-tab-history"
            onClick={() => {
              flushCurrentDraftsSync();
              cancelActiveRecording(true);
              stopVoice();
              setTab('history');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            style={{
              backgroundColor: tab === 'history' ? 'var(--accent)' : 'transparent',
              color: tab === 'history' ? '#fff' : 'var(--text2)',
            }}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>Lịch sử ({swGradingHistory.length})</span>
          </button>
        </div>
      </div>

      {/* ═══ TAB 1: SPEAKING (12 PROMPTS) ═══ */}
      {tab === 'speaking' && (
        <div className="space-y-4">
          {/* Speaking Part Filter & Horizontal Prompt Picker */}
          <div
            className="rounded-2xl border p-3.5 space-y-2.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {activeSpFilters.map((f) => {
                  const active = spPartFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      data-testid={`sw-sp-filter-${f.id}`}
                      onClick={() => {
                        setSpPartFilter(f.id);
                        const nextList =
                          f.id === 'all'
                            ? activeSpPool
                            : activeSpPool.filter((p) => p.partType === f.id);
                        if (nextList[0] && !nextList.some((p) => p.id === spId)) {
                          handleSelectSpeakingPrompt(nextList[0].id);
                        }
                      }}
                      className="px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        color: active ? '#fff' : 'var(--text2)',
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Đề Speaking trước"
                  disabled={spCurrentIdx <= 0}
                  onClick={() => {
                    if (spCurrentIdx > 0) handleSelectSpeakingPrompt(filteredSpPrompts[spCurrentIdx - 1].id);
                  }}
                  className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-35"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-semibold tabular-nums px-1.5" style={{ color: 'var(--text3)' }}>
                  {Math.max(1, spCurrentIdx + 1)}/{filteredSpPrompts.length}
                </span>
                <button
                  type="button"
                  aria-label="Đề Speaking tiếp"
                  disabled={spCurrentIdx >= filteredSpPrompts.length - 1}
                  onClick={() => {
                    if (spCurrentIdx < filteredSpPrompts.length - 1) {
                      handleSelectSpeakingPrompt(filteredSpPrompts[spCurrentIdx + 1].id);
                    }
                  }}
                  className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-35"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {filteredSpPrompts.map((item, idx) => {
                const active = !customSpQuestion && currentSp.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`sw-sp-prompt-${item.id}`}
                    onClick={() => handleSelectSpeakingPrompt(item.id)}
                    className="px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? 'var(--accent-text)' : 'var(--text2)',
                    }}
                  >
                    <span className="font-bold mr-1">#{idx + 1}</span>
                    {item.topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Speaking Prompt, Toolkit & Recorder */}
            <div
              className="lg:col-span-6 rounded-3xl border p-5 space-y-4"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: 'rgba(30,86,72,0.12)', color: 'var(--teal-text)' }}
                >
                  {customSpQuestion ? 'Câu hỏi nối tiếp từ Giám khảo' : currentSp.partLabel}
                </span>
                <span className="text-[11px] font-medium inline-flex items-center gap-1" style={{ color: 'var(--text3)' }}>
                  <Clock className="w-3 h-3" />
                  Gợi ý nói ~{currentSp.targetSec}s
                </span>
              </div>

              <div className="rounded-2xl p-4 border space-y-2" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-serif-display text-base font-semibold leading-snug">
                    &ldquo;{activeSpQuestion}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      speakingVoice ? stopVoice() : playEnglishPrompt(activeSpQuestion)
                    }
                    className="p-2 rounded-xl border shrink-0 cursor-pointer hover:opacity-85"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
                    title={speakingVoice ? 'Dừng đọc' : 'Nghe câu hỏi tiếng Anh'}
                    aria-label="Nghe câu hỏi Speaking"
                  >
                    {speakingVoice ? (
                      <Square className="w-3.5 h-3.5 fill-current" style={{ color: '#DC2626' }} />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--teal-text)' }} />
                    )}
                  </button>
                </div>
                {!customSpQuestion && currentSp.cuePoints && (
                  <ul className="list-disc pl-5 text-xs space-y-1 pt-1" style={{ color: 'var(--text2)' }}>
                    {currentSp.cuePoints.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Study Toolkit: Outline / Band 7.5+ Vocab / Hidden Sample */}
              {renderStudyHelperCard(
                currentSp.outlineVi,
                currentSp.bandVocab,
                currentSp.sampleAnswer,
                'IELTS Speaking · Cụm từ Band 7.5+'
              )}

              {/* Voice Recorder */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void toggleSpeakingRecord()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-white cursor-pointer transition-transform active:scale-95 tabular-nums"
                    style={{ backgroundColor: isRecording ? '#DC2626' : 'var(--accent)' }}
                  >
                    {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    {isRecording
                      ? `Đang thu âm (${recordSec}s / ${MAX_SPEAKING_RECORD_SEC}s) · Bấm dừng`
                      : recordedBlob
                        ? 'Thu âm lại'
                        : 'Bấm Micro trả lời'}
                  </button>

                  <button
                    type="button"
                    data-testid="sw-sp-grade-btn"
                    disabled={spLoading || isRecording || (!recordedBlob && !spDraftText.trim())}
                    onClick={() => void handleEvaluateSpeaking()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold text-white cursor-pointer disabled:opacity-45"
                    style={{ backgroundColor: '#1E5648' }}
                  >
                    {spLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GraduationCap className="w-3.5 h-3.5" />}
                    {spLoading
                      ? 'Cô My đang chấm...'
                      : swTrack === 'toeic_sw'
                        ? 'Gửi Cô My chấm điểm'
                        : 'Gửi Cô My chấm Band'}
                  </button>
                </div>
                {isRecording && MAX_SPEAKING_RECORD_SEC - recordSec <= SPEAKING_WARN_REMAINING_SEC && (
                  <p className="text-[11px] font-semibold" style={{ color: '#DC2626' }}>
                    Sắp đạt giới hạn ghi âm tối đa {MAX_SPEAKING_RECORD_SEC}s (còn{' '}
                    {Math.max(0, MAX_SPEAKING_RECORD_SEC - recordSec)}s)...
                  </p>
                )}
              </div>

              {recordedUrl && (
                <div className="rounded-2xl p-3 border space-y-1.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--text3)' }}>
                    Bản thu âm của bạn ({recordSec}s) — Cô My sẽ nghe trực tiếp file này:
                  </div>
                  <audio controls src={recordedUrl} className="w-full h-9" />
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold block" style={{ color: 'var(--text3)' }}>
                    Hoặc gõ câu trả lời tiếng Anh (nếu đang ở nơi không tiện nói to):
                  </label>
                  <div className="flex items-center gap-2 text-[10.5px]">
                    {spDraftRestored && spDraftText.trim().length > 0 && (
                      <span
                        data-testid="sw-sp-draft-restored-badge"
                        className="px-2 py-0.5 rounded-md font-semibold"
                        style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                      >
                        Đã khôi phục bản nháp
                      </span>
                    )}
                    {spDraftText.trim().length > 0 && (
                      <button
                        type="button"
                        data-testid="sw-sp-clear-draft-btn"
                        onClick={handleClearSpeakingDraft}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border hover:opacity-80 cursor-pointer"
                        style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                        Xóa nháp
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={3}
                  data-testid="sw-sp-draft-input"
                  value={spDraftText}
                  onChange={(e) => {
                    setSpDraftText(e.target.value);
                    if (spDraftRestored) setSpDraftRestored(false);
                  }}
                  placeholder="Gõ nháp ý tưởng hoặc câu trả lời tiếng Anh..."
                  className="w-full rounded-2xl border p-3 text-xs leading-relaxed outline-none resize-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>
            </div>

            {/* Right: Cô My Speaking Band Scorecard & Feedback */}
            <div
              className="lg:col-span-6 rounded-3xl border p-5 space-y-4"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              {!spResult ? (
                <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center p-6 space-y-2.5">
                  <GraduationCap className="w-9 h-9" style={{ color: 'var(--teal-text)' }} />
                  <div className="font-serif-display font-bold text-base">
                    {swTrack === 'toeic_sw'
                      ? 'Bảng chấm chuẩn TOEIC Speaking (Thang 0–200)'
                      : 'Bảng chấm chuẩn 4 tiêu chí IELTS Speaking'}
                  </div>
                  <p className="text-xs max-w-sm leading-relaxed" style={{ color: 'var(--text3)' }}>
                    {swTrack === 'toeic_sw'
                      ? 'Xem nhanh Dàn ý gợi ý & cụm từ công sở bên trái, rồi bấm Micro trả lời đúng thời lượng Q1–Q11. Cô My sẽ chấm điểm quy đổi thang 0–200 và gợi ý câu nâng cấp.'
                      : 'Xem nhanh Dàn ý gợi ý & cụm từ Band 7.5+ bên trái, rồi bấm Micro trả lời trong 30–120 giây. Cô My sẽ chấm đủ 4 tiêu chí, đọc nhận xét và lưu tự động vào Lịch sử.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4" data-testid="sw-sp-scorecard">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--text3)' }}>
                        {swTrack === 'toeic_sw'
                          ? 'Điểm quy đổi TOEIC Speaking (Thang 0–200)'
                          : 'Điểm ước lượng IELTS Speaking'}
                      </div>
                      <div className="font-serif-display text-2xl font-bold" style={{ color: 'var(--teal-text)' }}>
                        {swTrack === 'toeic_sw'
                          ? `${convertBandToToeicSwScore(spResult.estimatedBand)} / ${TOEIC_SW_SCALE_MAX}`
                          : `Band ${spResult.estimatedBand.toFixed(1)}`}
                      </div>
                      {swTrack === 'toeic_sw' && (
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                          {getToeicSwProficiencyLevel(convertBandToToeicSwScore(spResult.estimatedBand)).labelVi}
                        </div>
                      )}
                      <p
                        data-testid="sw-sp-ai-disclosure"
                        className="text-[11px] leading-relaxed mt-1"
                        style={{ color: 'var(--text3)' }}
                      >
                        Điểm số &amp; nhận xét do AI ước lượng để luyện tập, không phải điểm thi chính thức của ETS/IIG.
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="sw-sp-coach-voice-btn"
                      onClick={() =>
                        void toggleCoachFeedbackVoice(
                          spResult.mentorReplyVi,
                          `sw_sp_${currentSp.id}_${spResult.estimatedBand}`
                        )
                      }
                      className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--teal-text)' }}
                    >
                      {coachVoiceLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : coachSpeaking ? (
                        <Square className="w-3 h-3 fill-current text-red-600" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      {coachVoiceLoading
                        ? 'Đang mở giọng Cô My...'
                        : coachSpeaking
                          ? 'Dừng giọng Cô My'
                          : 'Nghe Cô My nhận xét'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: 'Fluency', vi: 'Độ trôi chảy', val: spResult.criteria.fluency },
                      { label: 'Lexical', vi: 'Từ vựng', val: spResult.criteria.lexical },
                      { label: 'Grammar', vi: 'Ngữ pháp', val: spResult.criteria.grammar },
                      { label: 'Pronunciation', vi: 'Phát âm', val: spResult.criteria.pronunciation },
                    ].map((c) => (
                      <div
                        key={c.label}
                        className="rounded-2xl border p-2.5 text-center"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="text-[10px] font-bold" style={{ color: 'var(--text2)' }}>
                          {c.label}
                        </div>
                        <div className="text-[9.5px]" style={{ color: 'var(--text3)' }}>
                          {c.vi}
                        </div>
                        <div className="text-base font-bold mt-0.5 tabular-nums">{c.val.toFixed(1)}</div>
                      </div>
                    ))}
                  </div>

                  <div
                    className="rounded-2xl p-3.5 border text-xs leading-relaxed space-y-1.5"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="font-bold text-[11px]" style={{ color: 'var(--teal-text)' }}>
                      Nhận xét trực tiếp của Cô My:
                    </div>
                    <p>{stripSpeechMarkup(spResult.mentorReplyVi)}</p>
                  </div>

                  {spResult.pronunciationTipsVi.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold" style={{ color: 'var(--text2)' }}>
                        Điểm phát âm &amp; ngữ điệu cần chỉnh ngay:
                      </div>
                      <ul className="space-y-1 text-xs" style={{ color: 'var(--text2)' }}>
                        {spResult.pronunciationTipsVi.map((tip, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent-text)' }} />
                            <span>{stripSpeechMarkup(tip)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {spResult.band8Upgrade && (
                    <div
                      className="rounded-2xl p-3.5 border space-y-1.5"
                      style={{ backgroundColor: 'var(--green-soft)', borderColor: 'var(--green-border)' }}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold" style={{ color: 'var(--green-text)' }}>
                          {swTrack === 'toeic_sw'
                            ? 'Phiên bản nâng cấp TOEIC 170+ (giữ đúng ý của bạn):'
                            : 'Phiên bản nâng cấp Band 8.0+ (giữ đúng ý của bạn):'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveUpgradeToFsrs(
                                spResult.band8Upgrade,
                                spResult.mentorReplyVi || currentSp.topic,
                                spResult.band8Upgrade
                              )
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg border cursor-pointer"
                            style={{
                              backgroundColor: 'var(--card)',
                              borderColor: 'var(--border)',
                              color: existingWordSet.has(stripSpeechMarkup(spResult.band8Upgrade).trim().slice(0, 120).toLowerCase())
                                ? 'var(--green-text)'
                                : 'var(--accent-text)',
                            }}
                          >
                            {existingWordSet.has(stripSpeechMarkup(spResult.band8Upgrade).trim().slice(0, 120).toLowerCase()) ? (
                              <>
                                <BookmarkCheck className="w-3 h-3" />
                                Đã lưu FSRS
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="w-3 h-3" />
                                Lưu vào FSRS
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => playEnglishPrompt(spResult.band8Upgrade)}
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg border cursor-pointer"
                            style={{
                              backgroundColor: 'var(--card)',
                              borderColor: 'var(--border)',
                              color: 'var(--teal-text)',
                            }}
                          >
                            <Volume2 className="w-3 h-3" />
                            Nghe mẫu
                          </button>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                        {stripSpeechMarkup(spResult.band8Upgrade)}
                      </p>
                    </div>
                  )}

                  {spResult.followUpQuestion && (
                    <div
                      className="rounded-2xl p-3 border flex items-center justify-between gap-3"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="text-xs min-w-0">
                        <span className="font-bold block text-[11px]" style={{ color: 'var(--accent-text)' }}>
                          Câu hỏi nối tiếp từ Giám khảo:
                        </span>
                        <span>{stripSpeechMarkup(spResult.followUpQuestion)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          cancelActiveRecording(true);
                          setCustomSpQuestion(spResult.followUpQuestion);
                          setSpResult(null);
                          setRecordedBlob(null);
                          setRecordedUrl(null);
                          setSpDraftText('');
                          playEnglishPrompt(spResult.followUpQuestion);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white shrink-0 cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <RefreshCw className="w-3 h-3" />
                        Trả lời tiếp
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══ TAB 2: WRITING (12 PROMPTS) ═══ */}
      {tab === 'writing' && (
        <div className="space-y-4">
          {/* Writing Task Filter & Horizontal Prompt Picker */}
          <div
            className="rounded-2xl border p-3.5 space-y-2.5"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {activeWrFilters.map((f) => {
                  const active = wrTaskFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      data-testid={`sw-wr-filter-${f.id}`}
                      onClick={() => {
                        setWrTaskFilter(f.id);
                        const nextList =
                          f.id === 'all'
                            ? activeWrPool
                            : activeWrPool.filter((p) => p.taskGroup === f.id);
                        if (nextList[0] && !nextList.some((p) => p.id === wrId)) {
                          handleSelectWritingPrompt(nextList[0].id);
                        }
                      }}
                      className="px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        color: active ? '#fff' : 'var(--text2)',
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Đề Writing trước"
                  disabled={wrCurrentIdx <= 0}
                  onClick={() => {
                    if (wrCurrentIdx > 0) handleSelectWritingPrompt(filteredWrPrompts[wrCurrentIdx - 1].id);
                  }}
                  className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-35"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-semibold tabular-nums px-1.5" style={{ color: 'var(--text3)' }}>
                  {Math.max(1, wrCurrentIdx + 1)}/{filteredWrPrompts.length}
                </span>
                <button
                  type="button"
                  aria-label="Đề Writing tiếp"
                  disabled={wrCurrentIdx >= filteredWrPrompts.length - 1}
                  onClick={() => {
                    if (wrCurrentIdx < filteredWrPrompts.length - 1) {
                      handleSelectWritingPrompt(filteredWrPrompts[wrCurrentIdx + 1].id);
                    }
                  }}
                  className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-35"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {filteredWrPrompts.map((item, idx) => {
                const active = currentWr.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`sw-wr-prompt-${item.id}`}
                    onClick={() => handleSelectWritingPrompt(item.id)}
                    className="px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? 'var(--accent-text)' : 'var(--text2)',
                    }}
                  >
                    <span className="font-bold mr-1">#{idx + 1}</span>
                    {item.topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Writing Prompt, Toolkit & Editor */}
            <div
              className="lg:col-span-6 rounded-3xl border p-5 space-y-4"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: 'rgba(30,86,72,0.12)', color: 'var(--teal-text)' }}
                >
                  {currentWr.taskLabel}
                </span>
                <span className="text-[11px] font-semibold" style={{ color: 'var(--text3)' }}>
                  Tối thiểu {currentWr.targetWords} từ
                </span>
              </div>

              <div
                className="rounded-2xl p-4 border text-xs sm:text-sm font-medium leading-relaxed"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                {currentWr.prompt}
              </div>

              {/* Study Toolkit: Outline / Band 7.5+ Vocab / Hidden Sample */}
              {renderStudyHelperCard(
                currentWr.outlineVi,
                currentWr.bandVocab,
                currentWr.sampleAnswer,
                'IELTS Writing · Cụm từ Band 7.5+'
              )}

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--text3)' }}>
                  <div className="flex items-center gap-2">
                    <span>Bài viết tiếng Anh của bạn:</span>
                    {wrDraftRestored && essay.trim().length > 0 && (
                      <span
                        data-testid="sw-wr-draft-restored-badge"
                        className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold"
                        style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                      >
                        Đã khôi phục bản nháp
                      </span>
                    )}
                    {essay.trim().length > 0 && (
                      <button
                        type="button"
                        data-testid="sw-wr-clear-draft-btn"
                        onClick={handleClearWritingDraft}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] hover:opacity-80 cursor-pointer"
                        style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                        Xóa nháp
                      </button>
                    )}
                  </div>
                  <span
                    className="font-bold tabular-nums"
                    style={{
                      color: essayWordCount >= currentWr.targetWords ? 'var(--green-text)' : 'var(--text2)',
                    }}
                  >
                    {essayWordCount} / {currentWr.targetWords} từ khuyến nghị
                  </span>
                </div>
                <textarea
                  rows={9}
                  data-testid="sw-wr-essay-input"
                  value={essay}
                  onChange={(e) => {
                    setEssay(e.target.value);
                    if (wrDraftRestored) setWrDraftRestored(false);
                  }}
                  placeholder="Viết bài luận (hoặc 1 đoạn thân bài để Cô My sửa chi tiết từng câu)..."
                  className="w-full rounded-2xl border p-3.5 text-xs sm:text-sm leading-relaxed outline-none"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>

              <button
                type="button"
                data-testid="sw-wr-grade-btn"
                disabled={wrLoading || essayWordCount < 15}
                onClick={() => void handleEvaluateWriting()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-white cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {wrLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
                {wrLoading ? 'Cô My đang chấm 4 tiêu chí & sửa từng câu...' : 'Chấm Band & Sửa bài 1-1 cùng Cô My'}
              </button>
            </div>

            {/* Right: Writing Scorecard & Line-by-line Fixes */}
            <div
              className="lg:col-span-6 rounded-3xl border p-5 space-y-4"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              {!wrResult ? (
                <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center p-6 space-y-2.5">
                  <PenTool className="w-9 h-9" style={{ color: 'var(--teal-text)' }} />
                  <div className="font-serif-display font-bold text-base">
                    {swTrack === 'toeic_sw'
                      ? 'Bảng chấm chuẩn TOEIC Writing (Thang 0–200)'
                      : 'Bảng chấm chuẩn 4 tiêu chí IELTS Writing'}
                  </div>
                  <p className="text-xs max-w-sm leading-relaxed" style={{ color: 'var(--text3)' }}>
                    {swTrack === 'toeic_sw'
                      ? 'Luyện trọn bộ 8 câu chuẩn thi (Q1–5 Viết câu tả tranh · Q6–7 Trả lời Email · Q8 Luận 300 từ). Cô My sẽ chấm điểm quy đổi thang 0–200 và sửa từng câu viết sai.'
                      : 'Xem Dàn ý gợi ý, lưu cụm từ Band 7.5+ rồi viết thử ít nhất 15 từ. Cô My sẽ chấm đủ 4 tiêu chí (TR, CC, LR, GRA), gạch đỏ lỗi sai → nâng cấp xanh từng câu và lưu vào Lịch sử.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4" data-testid="sw-wr-scorecard">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--text3)' }}>
                        {swTrack === 'toeic_sw'
                          ? `Điểm quy đổi TOEIC Writing (${wrResult.wordCount} từ)`
                          : `Điểm ước lượng IELTS Writing (${wrResult.wordCount} từ)`}
                      </div>
                      <div className="font-serif-display text-2xl font-bold" style={{ color: 'var(--teal-text)' }}>
                        {swTrack === 'toeic_sw'
                          ? `${convertBandToToeicSwScore(wrResult.estimatedBand)} / ${TOEIC_SW_SCALE_MAX}`
                          : `Band ${wrResult.estimatedBand.toFixed(1)}`}
                      </div>
                      {swTrack === 'toeic_sw' && (
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                          {getToeicSwProficiencyLevel(convertBandToToeicSwScore(wrResult.estimatedBand)).labelVi}
                        </div>
                      )}
                      <p
                        data-testid="sw-wr-ai-disclosure"
                        className="text-[11px] leading-relaxed mt-1"
                        style={{ color: 'var(--text3)' }}
                      >
                        Điểm số &amp; nhận xét do AI ước lượng để luyện tập, không phải điểm thi chính thức của ETS/IIG.
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="sw-wr-coach-voice-btn"
                      onClick={() =>
                        void toggleCoachFeedbackVoice(
                          wrResult.mentorReplyVi,
                          `sw_wr_${currentWr.id}_${wrResult.estimatedBand}`
                        )
                      }
                      className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--teal-text)' }}
                    >
                      {coachVoiceLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : coachSpeaking ? (
                        <Square className="w-3 h-3 fill-current text-red-600" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      {coachVoiceLoading
                        ? 'Đang mở giọng Cô My...'
                        : coachSpeaking
                          ? 'Dừng giọng Cô My'
                          : 'Nghe Cô My nhận xét'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: 'Task Resp.', vi: 'Đáp ứng đề', val: wrResult.criteria.taskResponse },
                      { label: 'Coherence', vi: 'Mạch lạc', val: wrResult.criteria.coherence },
                      { label: 'Lexical', vi: 'Từ vựng', val: wrResult.criteria.lexical },
                      { label: 'Grammar', vi: 'Ngữ pháp', val: wrResult.criteria.grammar },
                    ].map((c) => (
                      <div
                        key={c.label}
                        className="rounded-2xl border p-2.5 text-center"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="text-[10px] font-bold" style={{ color: 'var(--text2)' }}>
                          {c.label}
                        </div>
                        <div className="text-[9.5px]" style={{ color: 'var(--text3)' }}>
                          {c.vi}
                        </div>
                        <div className="text-base font-bold mt-0.5 tabular-nums">{c.val.toFixed(1)}</div>
                      </div>
                    ))}
                  </div>

                  <div
                    className="rounded-2xl p-3.5 border text-xs leading-relaxed"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="font-bold text-[11px] mb-1" style={{ color: 'var(--teal-text)' }}>
                      Nhận xét tổng quan của Cô My:
                    </div>
                    {stripSpeechMarkup(wrResult.mentorReplyVi)}
                  </div>

                  {wrResult.fixes.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold" style={{ color: 'var(--text2)' }}>
                        Sửa trực tiếp từng câu (Gốc gạch đỏ → Nâng cấp màu xanh):
                      </div>
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {wrResult.fixes.map((fix, i) => {
                          const upgradedClean = stripSpeechMarkup(fix.upgraded).trim().slice(0, 120);
                          const savedFix = existingWordSet.has(upgradedClean.toLowerCase());
                          return (
                            <div
                              key={i}
                              className="rounded-2xl border p-3 text-xs space-y-1.5"
                              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                            >
                              <div className="line-through opacity-80" style={{ color: 'var(--red-text)' }}>
                                {stripSpeechMarkup(fix.original)}
                              </div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="font-semibold" style={{ color: 'var(--green-text)' }}>
                                  → {stripSpeechMarkup(fix.upgraded)}
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSaveUpgradeToFsrs(fix.upgraded, fix.reasonVi, fix.upgraded)
                                  }
                                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg border shrink-0 cursor-pointer"
                                  style={{
                                    backgroundColor: 'var(--card)',
                                    borderColor: 'var(--border)',
                                    color: savedFix ? 'var(--green-text)' : 'var(--accent-text)',
                                  }}
                                >
                                  {savedFix ? (
                                    <>
                                      <BookmarkCheck className="w-3 h-3" />
                                      Đã lưu
                                    </>
                                  ) : (
                                    <>
                                      <BookmarkPlus className="w-3 h-3" />
                                      Lưu FSRS
                                    </>
                                  )}
                                </button>
                              </div>
                              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                                {stripSpeechMarkup(fix.reasonVi)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {wrResult.band8SampleParagraph && (
                    <div
                      className="rounded-2xl p-3.5 border space-y-1"
                      style={{ backgroundColor: 'var(--green-soft)', borderColor: 'var(--green-border)' }}
                    >
                      <div className="text-[11px] font-bold" style={{ color: 'var(--green-text)' }}>
                        Đoạn mẫu nâng cấp Band 8.0+:
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                        {stripSpeechMarkup(wrResult.band8SampleParagraph)}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══ TAB 3: GRADING HISTORY ═══ */}
      {tab === 'history' && (
        <div
          data-testid="sw-history-panel"
          className="rounded-3xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-lg font-bold">
                Lịch sử bài Speaking &amp; Writing đã chấm
              </h2>
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                Đối chiếu điểm Band tăng dần qua các tuần và mở xem lại từng lỗi Cô My đã sửa.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {[
                { id: 'all' as const, label: `Tất cả (${swGradingHistory.length})` },
                {
                  id: 'speaking' as const,
                  label: `Speaking (${swGradingHistory.filter((x) => x.skill === 'speaking').length})`,
                },
                {
                  id: 'writing' as const,
                  label: `Writing (${swGradingHistory.filter((x) => x.skill === 'writing').length})`,
                },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistoryFilter(f.id)}
                  className="px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: historyFilter === f.id ? 'var(--accent)' : 'var(--bg)',
                    borderColor: historyFilter === f.id ? 'var(--accent)' : 'var(--border)',
                    color: historyFilter === f.id ? '#fff' : 'var(--text2)',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-10 text-center space-y-2" style={{ borderColor: 'var(--border2)', backgroundColor: 'var(--bg)' }}>
              <History className="w-8 h-8 mx-auto opacity-40" />
              <p className="text-sm font-semibold">Chưa có bài Speaking / Writing nào được chấm</p>
              <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--text3)' }}>
                Hãy thử làm 1 đề Speaking hoặc Writing rồi gửi Cô My chấm Band — kết quả 4 tiêu chí sẽ tự động lưu tại đây để bạn theo dõi tiến bộ.
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTab('speaking')}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Luyện Speaking ngay
                </button>
                <button
                  type="button"
                  onClick={() => setTab('writing')}
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--text)' }}
                >
                  Luyện Writing ngay
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  data-testid={`sw-history-item-${item.id}`}
                  className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor:
                            item.skill === 'speaking' ? 'var(--accent-soft)' : 'rgba(30,86,72,0.12)',
                          color: item.skill === 'speaking' ? 'var(--accent-text)' : 'var(--teal-text)',
                        }}
                      >
                        {item.skill === 'speaking' ? 'Speaking' : 'Writing'} · {item.taskLabel}
                      </span>
                      <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                        {new Date(item.createdAt).toLocaleString('vi-VN', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="font-serif-display font-semibold text-sm truncate">
                      {item.topic}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: 'var(--text2)' }}>
                      <span>{item.criteria.c1Label}: <strong>{item.criteria.c1.toFixed(1)}</strong></span>
                      <span>·</span>
                      <span>{item.criteria.c2Label}: <strong>{item.criteria.c2.toFixed(1)}</strong></span>
                      <span>·</span>
                      <span>{item.criteria.c3Label}: <strong>{item.criteria.c3.toFixed(1)}</strong></span>
                      <span>·</span>
                      <span>{item.criteria.c4Label}: <strong>{item.criteria.c4.toFixed(1)}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div
                      className="px-3 py-1.5 rounded-xl text-center"
                      style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                    >
                      <div className="text-[10px] font-semibold">Overall</div>
                      <div className="text-base font-bold leading-none tabular-nums">
                        {item.estimatedBand.toFixed(1)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenHistoryItem(item)}
                      className="px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border2)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      Xem lại bài
                    </button>
                    <button
                      type="button"
                      aria-label={`Xóa lịch sử bài ${item.topic}`}
                      onClick={() => {
                        deleteSwGradingAttempt(item.id);
                        showToast('Đã xóa bài khỏi lịch sử.', 'default');
                      }}
                      className="p-2 rounded-xl border cursor-pointer hover:text-red-600"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text3)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
