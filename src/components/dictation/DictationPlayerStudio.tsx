'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  createScrambledChips,
  evaluatePerWordDictation,
  getProgressiveWordHint,
  isDictationWordMatch,
  normalizeToken,
  parseSrtOrLrc,
  selectBlankIndices,
  tokenizeSentence,
} from '@/lib/dictation-engine';
import { combineAbortSignals, createTimeoutAbortSignal } from '@/lib/abort-signal';
import { fetchYoutubeTranscriptWithProgress } from '@/lib/transcript-stream';
import { isGibberishOrSparseTranscript } from '@/lib/vietsub-align';
import { recoverEnglishFromVietnameseIme } from '@/lib/vietnamese-ime-guard';
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { DictationMode, TranscriptSegment } from '@/types/wordnest';
import { ManualTranscriptModal } from './ManualTranscriptModal';
import { WordLookupPopover } from '../WordLookupPopover';
import {
  computeSentenceAccuracy,
  findNextEditableFullSlotIndex,
  findPrevEditableFullSlotIndex,
  PART_SIZE,
  serializeSegmentsToSrt,
  SPEED_OPTIONS,
  type DictationPlayerStudioProps,
} from './studio/dictation-studio-types';
import { useYouTubeDictationPlayer } from './studio/useYouTubeDictationPlayer';
import { useVietsubPipeline } from './studio/useVietsubPipeline';
import { DictationHeaderBar, DictationMediaPlayerCard } from './studio/DictationHeaderBar';
import { DictationTypingArea } from './studio/DictationTypingArea';
import { DictationTranscriptDrawer } from './studio/DictationTranscriptDrawer';

export function DictationPlayerStudio({
  lesson,
  onBack,
  onUpdateSessionAudioSegments,
  loadingAudio = false,
}: DictationPlayerStudioProps) {
  const words = useWordNestStore((s) => s.words);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress[lesson.id]);
  const markSegmentComplete = useWordNestStore((s) => s.markDictationSegmentComplete);
  const setLessonLastIndex = useWordNestStore((s) => s.setLessonLastIndex);
  const updateLessonSegments = useWordNestStore((s) => s.updateLessonSegments);
  const showToast = useWordNestStore((s) => s.showToast);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const updateCloudSync = useWordNestStore((s) => s.updateCloudSync);

  const isAudioLesson = lesson.sourceType === 'audio';

  const savedWordNorms = useMemo(() => {
    const s = new Set<string>();
    words.forEach((w) => {
      const n = normalizeToken(w.word);
      if (n.length >= 3) s.add(n);
    });
    return s;
  }, [words]);

  const [segIndex, setSegIndex] = useState(() => {
    const saved = dictationProgress?.lastSegmentIndex ?? 0;
    return Math.min(saved, Math.max(0, lesson.segments.length - 1));
  });

  const [mode, setMode] = useState<DictationMode>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 'full' : 'tap'
  );
  const [compactVideo, setCompactVideo] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(false);

  // Per-sentence interactive states (independent per-word slots for Full Dictation!)
  const [fullWords, setFullWords] = useState<string[]>([]);
  const [activeFullIdx, setActiveFullIdx] = useState<number | null>(null);
  const [imeMode, setImeMode] = useState<'telex' | 'vni' | 'off'>(() => {
    if (typeof window === 'undefined') return 'telex';
    try {
      const saved = window.localStorage.getItem('wn_dictation_ime_mode_v1');
      if (saved === 'vni' || saved === 'off' || saved === 'telex') return saved;
    } catch {
      // ignore
    }
    return 'telex';
  });
  const imeGuardEnabled = imeMode !== 'off';
  const [autoJumpWord, setAutoJumpWord] = useState(true);
  const lastAutoJumpAtRef = useRef<number>(0);
  const [struggledWords, setStruggledWords] = useState<string[]>([]);
  const [blankInputs, setBlankInputs] = useState<Record<number, string>>({});
  const [tappedChipIds, setTappedChipIds] = useState<string[]>([]);
  const [wrongChipId, setWrongChipId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [completedNow, setCompletedNow] = useState(false);
  const [showVi, setShowVi] = useState(false);
  const [showShadowing, setShowShadowing] = useState(false);

  // Drawers, Modals, Transcript Loading & Part Pagination
  const [showTranscriptDrawer, setShowTranscriptDrawer] = useState(false);
  const [activePart, setActivePart] = useState<number | 'all'>('all');
  const [refreshingFull, setRefreshingFull] = useState(false);
  const [aiTranscribing, setAiTranscribing] = useState(false);
  const [studioLoadProgress, setStudioLoadProgress] = useState(0);
  const [studioLoadStage, setStudioLoadStage] = useState('');
  const [studioLoadElapsed, setStudioLoadElapsed] = useState(0);
  const [maskVideoSubtitles, setMaskVideoSubtitles] = useState(false);
  const [showManualModal, setShowManualModal] = useState(lesson.segments.length === 0);
  const [manualInitialText, setManualInitialText] = useState('');
  const [lookupWord, setLookupWord] = useState<string | null>(null);

  const studioLoadAbortRef = useRef<AbortController | null>(null);
  const studioMountedRef = useRef(true);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navPlayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrongChipTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrongTapsRef = useRef(0);

  const clearAutoAdvanceTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const currentSeg: TranscriptSegment | undefined = lesson.segments[segIndex];
  const completedIds = useMemo(
    () => new Set(dictationProgress?.completedSegmentIds || []),
    [dictationProgress]
  );

  const tokens = useMemo(
    () => (currentSeg ? tokenizeSentence(currentSeg.text) : []),
    [currentSeg]
  );
  const blankIndices = useMemo(
    () => (currentSeg ? selectBlankIndices(currentSeg.text) : []),
    [currentSeg]
  );
  const scrambledChips = useMemo(
    () => (currentSeg ? createScrambledChips(currentSeg.text, segIndex + 11) : []),
    [currentSeg, segIndex]
  );

  const player = useYouTubeDictationPlayer({
    youtubeId: lesson.youtubeId,
    audioUrl: lesson.audioUrl,
    isAudioLesson,
    currentSeg,
    completedNow,
    showToast,
  });

  const vietsub = useVietsubPipeline({
    lesson,
    segIndex,
    currentSeg,
    showVi,
    geminiApiKey,
    studioMountedRef,
    showToast,
  });

  useEffect(() => {
    studioMountedRef.current = true;
    return () => {
      studioMountedRef.current = false;
      studioLoadAbortRef.current?.abort();
      clearAutoAdvanceTimer();
      if (navPlayTimeoutRef.current) clearTimeout(navPlayTimeoutRef.current);
      if (wrongChipTimeoutRef.current) clearTimeout(wrongChipTimeoutRef.current);
    };
  }, [clearAutoAdvanceTimer]);

  const studioLoadBusy = refreshingFull || aiTranscribing;
  useEffect(() => {
    if (!studioLoadBusy) return;
    const startedAt = Date.now();
    const ticker = setInterval(() => {
      if (!studioMountedRef.current) return;
      setStudioLoadElapsed(Math.floor((Date.now() - startedAt) / 1000));
      setStudioLoadProgress((prev) => (prev >= 93 ? prev : Math.min(93, prev + 2)));
    }, 650);
    return () => clearInterval(ticker);
  }, [studioLoadBusy]);

  const suspectBrokenTranscript = useMemo(
    () =>
      Boolean(
        lesson.isCustom &&
          lesson.youtubeId &&
          lesson.segments.length > 0 &&
          isGibberishOrSparseTranscript(lesson.segments, lesson.durationSec)
      ),
    [lesson.isCustom, lesson.youtubeId, lesson.segments, lesson.durationSec]
  );

  const totalParts = Math.ceil(lesson.segments.length / PART_SIZE);

  const selectSegment = useCallback(
    (nextIdx: number) => {
      clearAutoAdvanceTimer();
      player.clearLoopTimer();
      if (navPlayTimeoutRef.current) clearTimeout(navPlayTimeoutRef.current);
      if (wrongChipTimeoutRef.current) clearTimeout(wrongChipTimeoutRef.current);
      wrongTapsRef.current = 0;
      setSegIndex(nextIdx);
      setFullWords([]);
      setActiveFullIdx(null);
      setStruggledWords([]);
      setBlankInputs({});
      setTappedChipIds([]);
      setWrongChipId(null);
      setRevealed(false);
      setCompletedNow(false);
      setLessonLastIndex(lesson.id, nextIdx);
    },
    [lesson.id, setLessonLastIndex, player, clearAutoAdvanceTimer]
  );

  const handleCancelStudioLoad = () => {
    studioLoadAbortRef.current?.abort();
    studioLoadAbortRef.current = null;
    setRefreshingFull(false);
    setAiTranscribing(false);
    setStudioLoadProgress(0);
    setStudioLoadStage('');
    setStudioLoadElapsed(0);
    showToast('Đã hủy tải phụ đề.', 'default');
  };

  const handleRefreshFullTranscript = async () => {
    if (!lesson.youtubeId || !lesson.isCustom || studioLoadBusy) return;
    studioLoadAbortRef.current?.abort();
    const controller = new AbortController();
    studioLoadAbortRef.current = controller;

    setRefreshingFull(true);
    setStudioLoadProgress(10);
    setStudioLoadStage('Đang kiểm tra phụ đề YouTube...');
    setStudioLoadElapsed(0);

    const timeoutAbort = createTimeoutAbortSignal(65000);
    const combinedAbort = combineAbortSignals([controller.signal, timeoutAbort.signal]);

    try {
      const headers: Record<string, string> = {};
      const cleanGeminiKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanGeminiKey) headers['x-gemini-key'] = cleanGeminiKey;

      const result = await fetchYoutubeTranscriptWithProgress(
        `/api/youtube/transcript?url=${encodeURIComponent(lesson.youtubeId)}`,
        {
          headers,
          signal: combinedAbort.signal,
          onProgress: (pct, stage) => {
            if (!studioMountedRef.current || controller.signal.aborted) return;
            setStudioLoadProgress((prev) => Math.max(prev, pct));
            if (stage) setStudioLoadStage(stage);
          },
        }
      );

      if (!studioMountedRef.current || controller.signal.aborted) return;

      if (!result.ok || !result.data) {
        showToast(`Không thể cập nhật phụ đề (HTTP ${result.status})`, 'error');
        return;
      }
      const data = result.data as {
        segments?: TranscriptSegment[];
        transcriptSource?: string;
        warning?: string;
        needsAiKey?: boolean;
      };
      if (data.segments && Array.isArray(data.segments) && data.segments.length > 0) {
        updateLessonSegments(lesson.id, data.segments);
        vietsub.resetViCache();
        selectSegment(Math.min(segIndex, data.segments.length - 1));
        if (data.transcriptSource === 'ai-audio') setShowVi(true);
        showToast(
          data.transcriptSource === 'ai-audio'
            ? `AI đã nghe trực tiếp video và tạo ${data.segments.length} câu phụ đề Anh – Việt!`
            : `Đã bóc trọn bộ ${data.segments.length} câu Full Video từ YouTube!`,
          'success'
        );
      } else {
        if (data.needsAiKey) setShowManualModal(true);
        showToast(data.warning || 'Không tìm thấy thêm phụ đề mới cho video này', 'default');
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'TimeoutError') {
        showToast('Quá thời gian xử lý phụ đề. Vui lòng thử lại!', 'error');
      } else {
        showToast('Lỗi kết nối khi cập nhật phụ đề', 'error');
      }
    } finally {
      timeoutAbort.cleanup();
      combinedAbort.cleanup();
      if (studioLoadAbortRef.current === controller) studioLoadAbortRef.current = null;
      if (studioMountedRef.current) {
        setRefreshingFull(false);
        setStudioLoadProgress(0);
        setStudioLoadStage('');
        setStudioLoadElapsed(0);
      }
    }
  };

  const handleAiTranscribeVideo = async (overrideKey?: string) => {
    if (!lesson.youtubeId || studioLoadBusy) return;
    const keyToUse = (overrideKey ?? geminiApiKey ?? '').replace(/[^\x21-\x7E]/g, '');
    if (overrideKey && keyToUse) updateCloudSync({ geminiApiKey: keyToUse });
    studioLoadAbortRef.current?.abort();
    const controller = new AbortController();
    studioLoadAbortRef.current = controller;

    setAiTranscribing(true);
    setStudioLoadProgress(12);
    setStudioLoadStage('AI đang kết nối & nghe trực tiếp âm thanh video...');
    setStudioLoadElapsed(0);

    const timeoutAbort = createTimeoutAbortSignal(70000);
    const combinedAbort = combineAbortSignals([controller.signal, timeoutAbort.signal]);

    try {
      const headers: Record<string, string> = {};
      if (keyToUse) headers['x-gemini-key'] = keyToUse;

      const result = await fetchYoutubeTranscriptWithProgress(
        `/api/youtube/transcript?url=${encodeURIComponent(lesson.youtubeId)}&forceAi=1`,
        {
          headers,
          signal: combinedAbort.signal,
          onProgress: (pct, stage) => {
            if (!studioMountedRef.current || controller.signal.aborted) return;
            setStudioLoadProgress((prev) => Math.max(prev, pct));
            if (stage) setStudioLoadStage(stage);
          },
        }
      );

      if (!studioMountedRef.current || controller.signal.aborted) return;

      const data = result.data as {
        segments?: TranscriptSegment[];
        warning?: string;
        error?: string;
        needsAiKey?: boolean;
        quotaExceeded?: boolean;
        canUsePersonalKey?: boolean;
      } | null;
      if (!result.ok || !data) {
        if (data?.needsAiKey || (data?.quotaExceeded && data?.canUsePersonalKey)) {
          setShowManualModal(true);
        }
        showToast(
          (typeof data?.error === 'string' && data.error) ||
            'AI không thể xử lý video này lúc này. Vui lòng thử lại sau vài giây!',
          'error'
        );
        return;
      }
      if (Array.isArray(data.segments) && data.segments.length > 0) {
        updateLessonSegments(lesson.id, data.segments);
        vietsub.resetViCache();
        selectSegment(0);
        setShowManualModal(false);
        setShowVi(true);
        showToast(
          data.warning ||
            `AI đã nghe trực tiếp video và tạo ${data.segments.length} câu phụ đề Anh – Việt!`,
          'success'
        );
      } else {
        if (data.needsAiKey) setShowManualModal(true);
        showToast(
          data.warning ||
            'AI chưa bóc được lời thoại từ video này. Hãy kiểm tra video có đang ở chế độ Công khai hoặc thử dán phụ đề thủ công!',
          'error'
        );
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'TimeoutError') {
        showToast('Quá thời gian xử lý AI. Vui lòng thử lại!', 'error');
      } else {
        showToast('Lỗi kết nối mạng khi gọi AI nghe video. Vui lòng thử lại!', 'error');
      }
    } finally {
      timeoutAbort.cleanup();
      combinedAbort.cleanup();
      if (studioLoadAbortRef.current === controller) studioLoadAbortRef.current = null;
      if (studioMountedRef.current) {
        setAiTranscribing(false);
        setStudioLoadProgress(0);
        setStudioLoadStage('');
        setStudioLoadElapsed(0);
      }
    }
  };

  // Call Shared Key Pool directly via /api/youtube/transcript?forceAi=1 (quota-guarded server-side);
  // only fall back to ManualTranscriptModal if the server responds with needsAiKey / quotaExceeded.
  const handleTriggerAiTranscribe = () => {
    void handleAiTranscribeVideo();
  };

  const handleNextSegment = useCallback(() => {
    if (segIndex < lesson.segments.length - 1) {
      const nextIdx = segIndex + 1;
      selectSegment(nextIdx);
      navPlayTimeoutRef.current = setTimeout(
        () => player.playSegment(lesson.segments[nextIdx]),
        120
      );
    }
  }, [segIndex, lesson.segments, player, selectSegment]);

  const handlePrevSegment = useCallback(() => {
    if (segIndex > 0) {
      const prevIdx = segIndex - 1;
      selectSegment(prevIdx);
      navPlayTimeoutRef.current = setTimeout(
        () => player.playSegment(lesson.segments[prevIdx]),
        120
      );
    }
  }, [segIndex, lesson.segments, player, selectSegment]);

  const handleSentenceSuccess = useCallback(
    (accuracy?: number) => {
      if (!currentSeg || completedNow) return;
      player.clearLoopTimer();
      const computedAcc = computeSentenceAccuracy({
        mode,
        blankCount: blankIndices.length,
        tokenCount: tokens.length,
        struggledCount: struggledWords.length,
        wrongTaps: wrongTapsRef.current,
        overrideAccuracy: accuracy,
      });

      setCompletedNow(true);
      playChime('success');
      vibrateLight(20);
      markSegmentComplete(lesson.id, currentSeg.id, segIndex, computedAcc);

      const wasAlreadyDone = completedIds.has(currentSeg.id);
      const nextDoneCount = wasAlreadyDone
        ? completedIds.size
        : completedIds.size + 1;
      if (!wasAlreadyDone && nextDoneCount === lesson.segments.length && lesson.segments.length > 0) {
        playChime('complete');
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.7 },
          disableForReducedMotion: true,
        });
        showToast('Xuất sắc! Bạn đã hoàn thành toàn bộ bài nghe này!', 'success');
        return;
      }

      if (autoAdvance && segIndex < lesson.segments.length - 1) {
        clearAutoAdvanceTimer();
        autoAdvanceTimerRef.current = setTimeout(() => {
          autoAdvanceTimerRef.current = null;
          handleNextSegment();
        }, 1350);
      }
    },
    [
      currentSeg,
      completedNow,
      player,
      mode,
      blankIndices.length,
      tokens.length,
      struggledWords.length,
      markSegmentComplete,
      lesson.id,
      lesson.segments.length,
      segIndex,
      completedIds,
      showToast,
      autoAdvance,
      handleNextSegment,
      clearAutoAdvanceTimer,
    ]
  );

  const fullEval = useMemo(
    () => evaluatePerWordDictation(tokens, fullWords, activeFullIdx),
    [tokens, fullWords, activeFullIdx]
  );

  const focusFullSlot = useCallback((targetIdx: number, caret: 'start' | 'end' = 'start') => {
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLInputElement>(
        `input[data-full-word-idx="${targetIdx}"]`
      );
      if (!el) return;
      el.focus();
      const pos = caret === 'end' ? el.value.length : 0;
      try {
        el.setSelectionRange(pos, pos);
      } catch {
        // Ignore on unsupported input types
      }
    });
  }, []);

  const findNextEditableFullSlot = useCallback(
    (fromIdx: number, wordsSnapshot: string[]): number | null =>
      findNextEditableFullSlotIndex(tokens, fromIdx, wordsSnapshot),
    [tokens]
  );

  const findPrevEditableFullSlot = useCallback(
    (fromIdx: number, wordsSnapshot: string[]): number | null =>
      findPrevEditableFullSlotIndex(tokens, fromIdx, wordsSnapshot),
    [tokens]
  );

  const handleFullWordChange = (
    idx: number,
    rawVal: string,
    selectionStart?: number | null,
    inputEl?: HTMLInputElement | null,
    lastKey?: string | null
  ) => {
    if (!currentSeg || completedNow) return;
    const prevVal = fullWords[idx] || '';
    // UX-404: Swallow a single accidental trailing Spacebar immediately after an auto-jump onto a fresh empty slot
    if (!prevVal && /^\s+$/.test(rawVal) && Date.now() - lastAutoJumpAtRef.current < 450) {
      return;
    }
    const imeRes =
      imeMode !== 'off'
        ? recoverEnglishFromVietnameseIme(prevVal, rawVal, selectionStart, { lastKey, imeMode })
        : { value: rawVal, cursorOffsetDelta: 0 };
    const cleaned = imeRes.value;

    const nextWords = Array.from({ length: tokens.length }, (_, i) => fullWords[i] || '');
    let focusHandled = false;

    if (/\s/.test(cleaned)) {
      const hasTrailingSpace = /\s$/.test(cleaned);
      const parts = cleaned
        .replace(/\s*(--+|—|–)\s*/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

      if (parts.length === 0) {
        nextWords[idx] = '';
      } else {
        let cursor = idx;
        for (let pIdx = 0; pIdx < parts.length; pIdx++) {
          if (pIdx > 0) {
            while (
              cursor < tokens.length &&
              isDictationWordMatch(nextWords[cursor] || '', tokens[cursor].normalized)
            ) {
              cursor++;
            }
          }
          if (cursor >= tokens.length) break;
          nextWords[cursor] = parts[pIdx];
          cursor++;
        }
        if (hasTrailingSpace || parts.length > 1) {
          const nextIdx =
            findNextEditableFullSlot(Math.min(cursor - 1, tokens.length - 1), nextWords) ??
            findNextEditableFullSlot(-1, nextWords);
          if (nextIdx !== null) {
            focusFullSlot(nextIdx, nextWords[nextIdx] ? 'end' : 'start');
            focusHandled = true;
          }
        }
      }
    } else {
      nextWords[idx] = cleaned;
    }

    setFullWords(nextWords);
    const evaluated = evaluatePerWordDictation(tokens, nextWords, idx);
    if (evaluated.isComplete) {
      handleSentenceSuccess();
    } else if (!focusHandled && autoJumpWord && evaluated.slots[idx]?.status === 'correct') {
      const nextEditable =
        findNextEditableFullSlot(idx, nextWords) ?? findNextEditableFullSlot(-1, nextWords);
      if (nextEditable !== null) {
        lastAutoJumpAtRef.current = Date.now();
        focusFullSlot(nextEditable, nextWords[nextEditable] ? 'end' : 'start');
        focusHandled = true;
      }
    }

    if (
      !focusHandled &&
      !/\s/.test(cleaned) &&
      typeof selectionStart === 'number' &&
      (imeRes.cursorOffsetDelta !== 0 || cleaned !== rawVal)
    ) {
      const nextPos = Math.max(0, Math.min(cleaned.length, selectionStart + imeRes.cursorOffsetDelta));
      requestAnimationFrame(() => {
        const el =
          inputEl ??
          document.querySelector<HTMLInputElement>(`input[data-full-word-idx="${idx}"]`);
        if (!el || document.activeElement !== el) return;
        try {
          el.setSelectionRange(nextPos, nextPos);
        } catch {
          // Ignore on unsupported input types
        }
      });
    }
  };

  const handleBlankInputChange = (
    idx: number,
    rawVal: string,
    selectionStart?: number | null,
    inputEl?: HTMLInputElement | null,
    lastKey?: string | null
  ) => {
    if (!currentSeg || blankIndices.length === 0 || completedNow) return;
    const prevVal = blankInputs[idx] || '';
    const imeRes =
      imeMode !== 'off'
        ? recoverEnglishFromVietnameseIme(prevVal, rawVal, selectionStart, { lastKey, imeMode })
        : { value: rawVal, cursorOffsetDelta: 0 };
    const recovered = imeRes.value;
    const nextVal = recovered.replace(/\s+/g, '');
    const nextMap = { ...blankInputs, [idx]: nextVal };
    setBlankInputs(nextMap);

    let movedFocus = false;
    if (isDictationWordMatch(nextVal, tokens[idx]?.normalized || '')) {
      const pos = blankIndices.indexOf(idx);
      const nextIdx = blankIndices[pos + 1];
      if (nextIdx !== undefined) {
        document.querySelector<HTMLInputElement>(`input[data-blank-idx="${nextIdx}"]`)?.focus();
        movedFocus = true;
      }
    }

    const allCorrect = blankIndices.every((bIdx) =>
      isDictationWordMatch(nextMap[bIdx] || '', tokens[bIdx]?.normalized || '')
    );
    if (allCorrect) {
      handleSentenceSuccess();
    } else if (
      !movedFocus &&
      typeof selectionStart === 'number' &&
      (imeRes.cursorOffsetDelta !== 0 || nextVal !== rawVal)
    ) {
      const adjustedCaret = Math.max(0, selectionStart + imeRes.cursorOffsetDelta);
      const removedSpacesBeforeCaret =
        recovered.slice(0, adjustedCaret).match(/\s/g)?.length ?? 0;
      const nextPos = Math.max(0, Math.min(nextVal.length, adjustedCaret - removedSpacesBeforeCaret));
      requestAnimationFrame(() => {
        const el =
          inputEl ?? document.querySelector<HTMLInputElement>(`input[data-blank-idx="${idx}"]`);
        if (!el || document.activeElement !== el) return;
        try {
          el.setSelectionRange(nextPos, nextPos);
        } catch {
          // Ignore on unsupported input types
        }
      });
    }
  };

  const handleChipTap = (chipId: string, tokenNormalized: string) => {
    if (completedNow || revealed) return;
    const expectedIndex = tappedChipIds.length;
    const expectedToken = tokens[expectedIndex];
    if (!expectedToken) return;

    if (tokenNormalized === expectedToken.normalized) {
      vibrateLight(10);
      const next = [...tappedChipIds, chipId];
      setTappedChipIds(next);
      setWrongChipId(null);
      if (next.length === tokens.length) {
        handleSentenceSuccess();
      }
    } else {
      wrongTapsRef.current += 1;
      playChime('error');
      vibrateLight([25, 30, 25]);
      setWrongChipId(chipId);
      if (wrongChipTimeoutRef.current) clearTimeout(wrongChipTimeoutRef.current);
      wrongChipTimeoutRef.current = setTimeout(() => setWrongChipId(null), 450);
    }
  };

  const handleHint = () => {
    if (!currentSeg || completedNow) return;

    if (mode === 'tap') {
      const expectedIndex = tappedChipIds.length;
      const expectedNorm = tokens[expectedIndex]?.normalized;
      const matchingChip = scrambledChips.find(
        (c) => !tappedChipIds.includes(c.id) && c.token.normalized === expectedNorm
      );
      if (matchingChip) handleChipTap(matchingChip.id, matchingChip.token.normalized);
      return;
    }

    if (mode === 'blanks') {
      const firstUnsolved = blankIndices.find(
        (idx) => !isDictationWordMatch(blankInputs[idx] || '', tokens[idx]?.normalized || '')
      );
      if (firstUnsolved !== undefined) {
        const targetWord = tokens[firstUnsolved].clean;
        const cur = blankInputs[firstUnsolved] || '';
        const nextVal = getProgressiveWordHint(targetWord, cur);
        setStruggledWords((prev) => (prev.includes(targetWord) ? prev : [...prev, targetWord]));
        handleBlankInputChange(firstUnsolved, nextVal);
      }
      return;
    }

    const preferredIdx =
      activeFullIdx !== null &&
      fullEval.slots[activeFullIdx] &&
      fullEval.slots[activeFullIdx].status !== 'correct'
        ? activeFullIdx
        : fullEval.slots.findIndex((s) => s.status !== 'correct');

    if (preferredIdx !== -1) {
      const targetWord = tokens[preferredIdx].clean;
      const curVal = fullWords[preferredIdx] || '';
      const hinted = getProgressiveWordHint(targetWord, curVal);
      setStruggledWords((prev) => (prev.includes(targetWord) ? prev : [...prev, targetWord]));
      const nextWords = Array.from({ length: tokens.length }, (_, i) => fullWords[i] || '');
      nextWords[preferredIdx] = hinted;
      setFullWords(nextWords);

      const evaluated = evaluatePerWordDictation(tokens, nextWords, preferredIdx);
      if (evaluated.isComplete) {
        handleSentenceSuccess();
      } else if (evaluated.slots[preferredIdx]?.status === 'correct') {
        const nextEditable =
          findNextEditableFullSlot(preferredIdx, nextWords) ??
          findNextEditableFullSlot(-1, nextWords);
        if (nextEditable !== null) focusFullSlot(nextEditable, 'start');
      } else {
        focusFullSlot(preferredIdx, 'end');
      }
    }
  };

  const handleShareLesson = async () => {
    if (!lesson.youtubeId) return;
    const shareUrl = `${window.location.origin}/?yt=${lesson.youtubeId}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Luyện nghe: ${lesson.title}`,
          text: 'Cùng luyện nghe chép chính tả bài này trên WordNest nhé!',
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported — fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Đã chép link bài nghe — dán gửi qua Zalo là mở thẳng bài này!', 'success');
    } catch {
      showToast(shareUrl, 'default');
    }
  };

  // Keyboard shortcuts for Desktop power users
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showManualModal || lookupWord) return;
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      const isTextControl =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable);
      const isDictationSlot = Boolean(
        target instanceof HTMLInputElement &&
          (target.hasAttribute('data-full-word-idx') || target.hasAttribute('data-blank-idx'))
      );

      if (isTextControl && !isDictationSlot) return;

      if (e.key === 'Tab' && !e.shiftKey && isDictationSlot) {
        e.preventDefault();
        player.playSegment();
      } else if (
        e.key === 'Enter' &&
        (completedNow || revealed) &&
        (e.target as HTMLElement | null)?.tagName !== 'BUTTON' &&
        (e.target as HTMLElement | null)?.tagName !== 'A'
      ) {
        e.preventDefault();
        handleNextSegment();
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextSegment();
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevSegment();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    player,
    completedNow,
    revealed,
    handleNextSegment,
    handlePrevSegment,
    showManualModal,
    lookupWord,
  ]);

  // Escape closes manual transcript modal or mobile transcript drawer
  useEffect(() => {
    if (!showManualModal && !showTranscriptDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (showManualModal) setShowManualModal(false);
        else setShowTranscriptDrawer(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showManualModal, showTranscriptDrawer]);

  const handleSaveManualTranscript = useCallback(
    (rawText: string) => {
      const segments = parseSrtOrLrc(rawText, lesson.durationSec || 120);
      if (!segments.length) {
        showToast('Hãy dán ít nhất 1 dòng phụ đề tiếng Anh hoặc nội dung SRT', 'error');
        return;
      }
      if (isAudioLesson) {
        onUpdateSessionAudioSegments(lesson.id, segments);
      } else {
        updateLessonSegments(lesson.id, segments);
      }
      vietsub.resetViCache();
      selectSegment(0);
      setShowManualModal(false);
      showToast(`Đã tạo ${segments.length} câu luyện nghe!`, 'success');
    },
    [
      lesson.durationSec,
      lesson.id,
      isAudioLesson,
      onUpdateSessionAudioSegments,
      updateLessonSegments,
      vietsub,
      selectSegment,
      showToast,
    ]
  );

  const handleCloseTranscriptDrawer = useCallback(() => setShowTranscriptDrawer(false), []);
  const handleCloseManualModal = useCallback(() => setShowManualModal(false), []);

  const handleSelectOutlineSegment = useCallback(
    (originalIndex: number, seg: TranscriptSegment) => {
      selectSegment(originalIndex);
      setShowTranscriptDrawer(false);
      navPlayTimeoutRef.current = setTimeout(() => player.playSegment(seg), 100);
    },
    [selectSegment, player]
  );

  const progressPct = lesson.segments.length
    ? Math.min(100, Math.round((completedIds.size / lesson.segments.length) * 100))
    : 0;

  return (
    <div className="space-y-4 pb-28 lg:pb-0">
      <h1 className="sr-only">{lesson.title}</h1>

      <DictationHeaderBar
        lesson={lesson}
        isAudioLesson={isAudioLesson}
        segIndex={segIndex}
        compactVideo={compactVideo}
        focusMode={focusMode}
        maskVideoSubtitles={maskVideoSubtitles}
        suspectBrokenTranscript={suspectBrokenTranscript}
        studioLoadBusy={studioLoadBusy}
        refreshingFull={refreshingFull}
        aiTranscribing={aiTranscribing}
        studioLoadProgress={studioLoadProgress}
        studioLoadStage={studioLoadStage}
        studioLoadElapsed={studioLoadElapsed}
        totalParts={totalParts}
        activePart={activePart}
        onBack={onBack}
        onToggleMaskVideoSubtitles={() => setMaskVideoSubtitles((v) => !v)}
        onRefreshFullTranscript={handleRefreshFullTranscript}
        onTriggerAiTranscribe={handleTriggerAiTranscribe}
        onShareLesson={handleShareLesson}
        onToggleFocusMode={() => setFocusMode((v) => !v)}
        onToggleCompactVideo={() => setCompactVideo((v) => !v)}
        onToggleTranscriptDrawer={() => setShowTranscriptDrawer((v) => !v)}
        onOpenManualEdit={() => {
          setManualInitialText(serializeSegmentsToSrt(lesson.segments));
          setShowManualModal(true);
        }}
        onCancelStudioLoad={handleCancelStudioLoad}
        onSelectPart={(part) => {
          setActivePart(part);
          if (typeof part === 'number') {
            selectSegment(part * PART_SIZE);
          }
        }}
      />

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div
          className={`${focusMode ? 'lg:col-span-10 lg:col-start-2' : 'lg:col-span-8'} space-y-3.5`}
        >
          <DictationMediaPlayerCard
            lesson={lesson}
            isAudioLesson={isAudioLesson}
            loadingAudio={loadingAudio}
            segIndex={segIndex}
            currentSeg={currentSeg}
            compactVideo={compactVideo}
            maskVideoSubtitles={maskVideoSubtitles}
            suspectBrokenTranscript={suspectBrokenTranscript}
            studioLoadBusy={studioLoadBusy}
            isPlaying={player.isPlaying}
            autoLoop={player.autoLoop}
            autoAdvance={autoAdvance}
            playbackRate={player.playbackRate}
            playerError={player.playerError}
            playerHostRef={player.playerHostRef}
            audioRef={player.audioRef}
            onAudioPlay={() => {
              player.setPlayerError('');
              player.setIsPlaying(true);
            }}
            onAudioPause={() => {
              clearAutoAdvanceTimer();
              player.handleAudioPause();
            }}
            onAudioEnded={() => {
              player.setIsPlaying(false);
              clearAutoAdvanceTimer();
              if (player.autoLoop && !completedNow && !revealed) {
                autoAdvanceTimerRef.current = setTimeout(() => {
                  autoAdvanceTimerRef.current = null;
                  if (studioMountedRef.current) player.playSegment();
                }, 850);
              }
            }}
            onAudioError={() => {
              player.setIsPlaying(false);
              player.setPlayerError('Không thể tải file âm thanh lúc này. Kiểm tra kết nối mạng hoặc thử phát lại nhé.');
            }}
            onPrevSegment={handlePrevSegment}
            onTogglePlayPause={() => {
              clearAutoAdvanceTimer();
              player.togglePlayPause();
            }}
            onRewindTwoSeconds={player.rewindTwoSeconds}
            onNextSegment={handleNextSegment}
            onToggleAutoLoop={() => {
              clearAutoAdvanceTimer();
              player.setAutoLoop((v) => !v);
            }}
            onToggleAutoAdvance={() => setAutoAdvance((v) => !v)}
            onCyclePlaybackRate={() => {
              const idx = SPEED_OPTIONS.indexOf(
                player.playbackRate as (typeof SPEED_OPTIONS)[number]
              );
              const nextIdx = (idx + 1) % SPEED_OPTIONS.length;
              player.setPlaybackRate(SPEED_OPTIONS[nextIdx]);
            }}
            onTriggerAiTranscribe={handleTriggerAiTranscribe}
            onRetryLoadPlayer={player.retryLoadPlayer}
            onSpeakCurrentSegmentTts={() => {
              if (currentSeg) {
                speakEnglish(currentSeg.text, player.playbackRate);
              }
            }}
          />

          <DictationTypingArea
            lesson={lesson}
            isAudioLesson={isAudioLesson}
            segIndex={segIndex}
            currentSeg={currentSeg}
            mode={mode}
            tokens={tokens}
            blankIndices={blankIndices}
            scrambledChips={scrambledChips}
            savedWordNorms={savedWordNorms}
            completedIds={completedIds}
            fullWords={fullWords}
            fullEval={fullEval}
            activeFullIdx={activeFullIdx}
            imeGuardEnabled={imeGuardEnabled}
            imeMode={imeMode}
            autoJumpWord={autoJumpWord}
            struggledWords={struggledWords}
            blankInputs={blankInputs}
            tappedChipIds={tappedChipIds}
            wrongChipId={wrongChipId}
            revealed={revealed}
            completedNow={completedNow}
            showVi={showVi}
            showShadowing={showShadowing}
            playbackRate={player.playbackRate}
            isPlaying={player.isPlaying}
            aiTranscribing={aiTranscribing}
            viCacheReady={vietsub.viCacheReady}
            loadingVi={vietsub.loadingVi}
            retranslatingAi={vietsub.retranslatingAi}
            editingVi={vietsub.editingVi}
            editViDraft={vietsub.editViDraft}
            currentViEntry={vietsub.currentViEntry}
            currentVi={vietsub.currentVi}
            onChangeMode={setMode}
            onToggleImeGuard={() => {
              const next = imeMode === 'off' ? 'telex' : 'off';
              setImeMode(next);
              try {
                window.localStorage.setItem('wn_dictation_ime_mode_v1', next);
              } catch {
                // ignore
              }
            }}
            onChangeImeMode={(next) => {
              setImeMode(next);
              try {
                window.localStorage.setItem('wn_dictation_ime_mode_v1', next);
              } catch {
                // ignore
              }
            }}
            onToggleAutoJumpWord={() => setAutoJumpWord((v) => !v)}
            onReplayAudioSlow={() => {
              clearAutoAdvanceTimer();
              player.setPlaybackRate(0.75);
              player.playSegment();
            }}
            onSetActiveFullIdx={setActiveFullIdx}
            onFullWordChange={handleFullWordChange}
            onBlankInputChange={handleBlankInputChange}
            onChipTap={handleChipTap}
            onFocusFullSlot={focusFullSlot}
            onFindNextEditableFullSlot={findNextEditableFullSlot}
            onFindPrevEditableFullSlot={findPrevEditableFullSlot}
            onPlaySegment={() => {
              clearAutoAdvanceTimer();
              player.playSegment();
            }}
            onTogglePlayPause={() => {
              clearAutoAdvanceTimer();
              player.togglePlayPause();
            }}
            onRewindTwoSeconds={player.rewindTwoSeconds}
            onNextSegment={handleNextSegment}
            onHint={handleHint}
            onToggleReveal={() => setRevealed((v) => !v)}
            onToggleVi={() => setShowVi((v) => !v)}
            onToggleShadowing={() => setShowShadowing((v) => !v)}
            onLookupWord={setLookupWord}
            onTriggerAiTranscribe={handleTriggerAiTranscribe}
            onOpenManualModal={() => setShowManualModal(true)}
            onChangeEditViDraft={vietsub.setEditViDraft}
            onStartEditVi={() => {
              if (!currentSeg) return;
              vietsub.setEditViDraft(vietsub.currentVi);
              vietsub.setEditingViSegId(currentSeg.id);
            }}
            onCancelEditVi={() => vietsub.setEditingViSegId(null)}
            onSaveManualVi={vietsub.handleSaveManualVi}
            onRetryVietsub={() => void vietsub.requestVietsubBatch(segIndex, { forceCurrent: true })}
            onRetranslateVietsubAi={() =>
              void vietsub.requestVietsubBatch(segIndex, { preferAi: true })
            }
          />
        </div>

        {/* Right Column (Desktop) / Modal Drawer (Mobile) */}
        {!focusMode && (
          <DictationTranscriptDrawer
            segments={lesson.segments}
            activePart={activePart}
            partSize={PART_SIZE}
            segIndex={segIndex}
            completedIds={completedIds}
            progressPct={progressPct}
            open={showTranscriptDrawer}
            onClose={handleCloseTranscriptDrawer}
            onSelectSegment={handleSelectOutlineSegment}
          />
        )}
      </div>

      {/* 1-Click Word Lookup & Save Popover */}
      {lookupWord && (
        <WordLookupPopover
          word={lookupWord}
          contextSentence={currentSeg?.text}
          sourceVideoId={lesson.youtubeId || lesson.id}
          onClose={() => setLookupWord(null)}
        />
      )}

      {/* Manual Transcript / SRT Editor Modal */}
      {showManualModal && (
        <ManualTranscriptModal
          initialText={manualInitialText}
          hasExistingSegments={lesson.segments.length > 0}
          isAudioLesson={isAudioLesson}
          youtubeId={lesson.youtubeId}
          geminiApiKey={geminiApiKey}
          aiTranscribing={aiTranscribing}
          onClose={handleCloseManualModal}
          onSaveText={handleSaveManualTranscript}
          onAiTranscribe={handleAiTranscribeVideo}
        />
      )}
    </div>
  );
}
