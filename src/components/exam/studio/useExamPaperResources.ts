'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { generateLatexFromExamPaper } from '@/lib/latex-exam';
import { updateCustomPdfLatex } from '@/lib/pdf-exam-storage';
import type { ExamMode, ExamPaper } from '@/types/exam';
import { buildQuestionAudioMap } from './studio-helpers';

const LATEX_CACHE_VERSION = 'v2113';

export interface PreloadedTranscriptSegment {
  qStart: number;
  qEnd: number;
  part?: string | number;
  startSec: number;
  endSec: number;
  text: string;
}

export interface ListeningPlaybackState {
  trackTitle: string;
  currentSec: number;
  durationSec: number;
  segmentUrl?: string;
  testIndex?: number;
}

interface UseExamPaperResourcesParams {
  exam: ExamPaper;
  mode: ExamMode;
  showToast: (msg: string, variant?: 'default' | 'success' | 'error') => void;
}

export function useExamPaperResources({ exam, mode, showToast }: UseExamPaperResourcesParams) {
  const initialLatex = useMemo(() => {
    if (exam.latexSource && exam.latexSource.trim().length > 20) return exam.latexSource;
    if (typeof window !== 'undefined') {
      try {
        for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
          const k = window.sessionStorage.key(i);
          if (
            k &&
            k.startsWith('wn_latex_cache_') &&
            !k.startsWith(`wn_latex_cache_${LATEX_CACHE_VERSION}_`)
          ) {
            window.sessionStorage.removeItem(k);
          }
        }
        if (!exam.latexUrl) {
          const cached = window.sessionStorage.getItem(
            `wn_latex_cache_${LATEX_CACHE_VERSION}_${exam.id}`
          );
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

  const hasPdfSource = Boolean(exam.pdfUrl || exam.pdfStorageId);
  const isIeltsTextbookPdf = Boolean(exam.pdfUrl && /^ielts-(?:mindset|complete)-/i.test(exam.id));
  const [latexSource, setLatexSource] = useState<string>(initialLatex);
  const [latexError, setLatexError] = useState<string | null>(null);
  const [latexRetryTick, setLatexRetryTick] = useState<number>(0);
  const [paperMode, setPaperMode] = useState<'word' | 'pdf'>(() =>
    isIeltsTextbookPdf ? 'pdf' : initialLatex || exam.latexUrl ? 'word' : 'pdf'
  );
  const [typesettingLatex, setTypesettingLatex] = useState(() =>
    Boolean(!isIeltsTextbookPdf && exam.latexUrl && !initialLatex)
  );

  const preloadedTranscriptRef = useRef<string>('');
  const preloadedSegmentsRef = useRef<PreloadedTranscriptSegment[]>([]);
  const typesetAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      typesetAbortRef.current?.abort();
    };
  }, []);

  // Instant load of pre-generated static .tex file
  useEffect(() => {
    if (!exam.latexUrl || latexSource) return;
    let cancelled = false;
    const controller = new AbortController();
    const bustUrl = `${exam.latexUrl}${exam.latexUrl.includes('?') ? '&' : '?'}v=${LATEX_CACHE_VERSION}${latexRetryTick > 0 ? `&r=${latexRetryTick}` : ''}`;
    fetch(bustUrl, { signal: controller.signal, cache: 'no-cache' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((tex) => {
        if (cancelled) return;
        if (tex && tex.trim().length > 30) {
          setLatexSource(tex);
          setLatexError(null);
          if (!isIeltsTextbookPdf) setPaperMode('word');
        } else if (hasPdfSource) {
          setPaperMode('pdf');
        } else {
          setLatexError('Không thể tải nội dung đề thi. Vui lòng kiểm tra kết nối mạng và thử lại.');
        }
      })
      .catch(() => {
        if (cancelled) return;
        if (hasPdfSource) {
          setPaperMode('pdf');
        } else {
          setLatexError('Kết nối bị gián đoạn khi tải đề thi. Vui lòng bấm Thử tải lại.');
        }
      })
      .finally(() => {
        if (!cancelled) setTypesettingLatex(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [exam.latexUrl, latexSource, isIeltsTextbookPdf, hasPdfSource, latexRetryTick]);

  const retryLatex = useCallback(() => {
    setLatexError(null);
    setTypesettingLatex(true);
    setLatexRetryTick((v) => v + 1);
  }, []);

  // Listening transcript & per-question audio cues
  const [timedSegments, setTimedSegments] = useState<PreloadedTranscriptSegment[]>([]);
  const [audioSeekRequest, setAudioSeekRequest] = useState<{
    seq: number;
    startSec: number;
    endSec?: number;
    questionNumber: number;
    autoPlay: boolean;
    seekOnly?: boolean;
  } | null>(null);
  const [playingQuestionNumber, setPlayingQuestionNumber] = useState<number | null>(null);
  const playingQuestionNumberRef = useRef<number | null>(null);
  const isAudioPlayingRef = useRef(false);
  const seekSeqRef = useRef(0);
  const [audioDurationHintSec, setAudioDurationHintSec] = useState<number>(2700);
  const audioDurationHintSecRef = useRef<number>(2700);
  const listeningStateRef = useRef<ListeningPlaybackState | null>(null);
  const audioCurrentSecRef = useRef<number>(0);

  useEffect(() => {
    playingQuestionNumberRef.current = playingQuestionNumber;
  }, [playingQuestionNumber]);

  useEffect(() => {
    audioDurationHintSecRef.current = audioDurationHintSec;
  }, [audioDurationHintSec]);

  useEffect(() => {
    preloadedTranscriptRef.current = '';
    preloadedSegmentsRef.current = [];
    // Never fetch Listening transcript text/segments prematurely while in authentic Mock Test mode (T4-13)
    if (mode === 'mock') {
      return;
    }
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
  }, [exam.transcriptTextUrl, exam.transcriptSegmentsUrl, mode]);

  const questionAudioMap = useMemo(
    () => buildQuestionAudioMap(timedSegments, exam, audioDurationHintSec),
    [timedSegments, exam, audioDurationHintSec]
  );
  const questionAudioMapRef = useRef(questionAudioMap);
  useEffect(() => {
    questionAudioMapRef.current = questionAudioMap;
  }, [questionAudioMap]);

  const handlePlayQuestionAudio = useCallback((questionNumber: number) => {
    const cue = questionAudioMapRef.current[questionNumber];
    if (!cue) return;
    const isCurrentlyPlayingThis =
      isAudioPlayingRef.current && playingQuestionNumberRef.current === questionNumber;
    seekSeqRef.current += 1;
    if (isCurrentlyPlayingThis) {
      setAudioSeekRequest({
        seq: seekSeqRef.current,
        startSec: cue.startSec,
        endSec: cue.endSec,
        questionNumber,
        autoPlay: false,
      });
      setPlayingQuestionNumber(null);
    } else {
      setAudioSeekRequest({
        seq: seekSeqRef.current,
        startSec: cue.startSec,
        endSec: cue.endSec,
        questionNumber,
        autoPlay: true,
      });
      setPlayingQuestionNumber(questionNumber);
    }
  }, []);

  const stopQuestionAudio = useCallback(() => {
    seekSeqRef.current += 1;
    setAudioSeekRequest({
      seq: seekSeqRef.current,
      startSec: 0,
      questionNumber: 0,
      autoPlay: false,
    });
    isAudioPlayingRef.current = false;
    setPlayingQuestionNumber(null);
  }, []);

  const handleAudioPlayStateChange = useCallback((playing: boolean) => {
    isAudioPlayingRef.current = playing;
    if (!playing) {
      setPlayingQuestionNumber(null);
    }
  }, []);

  const handleRestoreAudioSec = useCallback((sec: number) => {
    const clean = Math.max(0, Math.floor(sec));
    if (clean <= 0) return;
    audioCurrentSecRef.current = clean;
    seekSeqRef.current += 1;
    setAudioSeekRequest({
      seq: seekSeqRef.current,
      startSec: clean,
      questionNumber: 0,
      autoPlay: false,
      seekOnly: true,
    });
  }, []);

  const handleAudioTimeUpdate = useCallback((info: ListeningPlaybackState) => {
    listeningStateRef.current = info;
    audioCurrentSecRef.current = Math.max(0, Math.floor(info.currentSec || 0));
    if (
      info.durationSec > 60 &&
      Math.abs(info.durationSec - audioDurationHintSecRef.current) > 30
    ) {
      setAudioDurationHintSec(Math.round(info.durationSec));
    }
    if (!isAudioPlayingRef.current) return;
    const sec = info.currentSec;
    let matchedQ: number | null = null;
    for (const [qStr, cue] of Object.entries(questionAudioMapRef.current)) {
      if (sec >= cue.startSec - 0.2 && sec < cue.endSec) {
        matchedQ = Number(qStr);
        break;
      }
    }
    setPlayingQuestionNumber((prev) => (prev === matchedQ ? prev : matchedQ));
  }, []);

  const handleAiTypesetCustomPdf = useCallback(async () => {
    typesetAbortRef.current?.abort();
    const controller = new AbortController();
    typesetAbortRef.current = controller;
    setTypesettingLatex(true);
    try {
      showToast(
        'Đề trong thư viện đã được biên soạn sẵn theo bản đọc chuẩn và không cần tạo lại.',
        'default'
      );
      return;
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        return;
      }
      if (mountedRef.current) showToast('Lỗi kết nối khi biên tập LaTeX.', 'error');
    } finally {
      if (mountedRef.current && typesetAbortRef.current === controller) {
        typesetAbortRef.current = null;
        setTypesettingLatex(false);
      }
    }
  }, [showToast]);

  const handleRequestAiTypesetSync = useCallback(() => {
    void handleAiTypesetCustomPdf();
  }, [handleAiTypesetCustomPdf]);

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

  const handleUpdateLatexSourceSync = useCallback(
    (tex: string) => {
      void handleUpdateLatexSource(tex);
    },
    [handleUpdateLatexSource]
  );

  const handleSwitchToPdf = useCallback(() => {
    setPaperMode('pdf');
  }, []);

  return {
    latexSource,
    latexError,
    retryLatex,
    paperMode,
    setPaperMode,
    typesettingLatex,
    preloadedTranscriptRef,
    preloadedSegmentsRef,
    timedSegments,
    listeningStateRef,
    audioCurrentSecRef,
    questionAudioMap,
    audioSeekRequest,
    playingQuestionNumber,
    handlePlayQuestionAudio,
    handleRestoreAudioSec,
    stopQuestionAudio,
    handleAudioPlayStateChange,
    handleAudioTimeUpdate,
    handleRequestAiTypesetSync,
    handleUpdateLatexSourceSync,
    handleSwitchToPdf,
  };
}
