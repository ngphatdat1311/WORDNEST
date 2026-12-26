'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  loadLessonVietsubCache,
  saveLessonVietsubCache,
  segmentTextSignature,
  type VietsubEntry,
} from '@/lib/vietsub-cache';
import type { DictationLesson, TranscriptSegment, VietsubSource } from '@/types/wordnest';

export function useVietsubPipeline(params: {
  lesson: DictationLesson;
  segIndex: number;
  currentSeg: TranscriptSegment | undefined;
  showVi: boolean;
  geminiApiKey?: string;
  studioMountedRef: RefObject<boolean>;
  showToast: (message: string, type?: 'default' | 'success' | 'error') => void;
}) {
  const { lesson, segIndex, currentSeg, showVi, geminiApiKey, studioMountedRef, showToast } =
    params;

  const [viCache, setViCache] = useState<Record<string, VietsubEntry>>({});
  const [loadedLessonId, setLoadedLessonId] = useState<string | null>(null);
  const [loadingVi, setLoadingVi] = useState(false);
  const [retranslatingAi, setRetranslatingAi] = useState(false);
  const [editingViSegId, setEditingViSegId] = useState<string | null>(null);
  const [editViDraft, setEditViDraft] = useState('');

  const viCacheReady = loadedLessonId === lesson.id;

  const viCacheRef = useRef<Record<string, VietsubEntry>>({});
  const inFlightViIdsRef = useRef<Map<string, AbortController>>(new Map());
  const activeViAbortsRef = useRef<Set<AbortController>>(new Set());
  const viBatchAbortRef = useRef<AbortController | null>(null);
  const transcriptVersionRef = useRef(0);

  // Content signature of the active transcript so re-transcribe / AI rewrite / manual edit
  // immediately aborts stale translations even when lesson.id stays unchanged.
  const transcriptSignature = useMemo(
    () => lesson.segments.map((s) => `${s.id}:${segmentTextSignature(s.text)}`).join('|'),
    [lesson.segments]
  );

  const abortActiveViRequests = useCallback(() => {
    transcriptVersionRef.current += 1;
    viBatchAbortRef.current?.abort();
    viBatchAbortRef.current = null;
    for (const ctrl of activeViAbortsRef.current) {
      ctrl.abort();
    }
    activeViAbortsRef.current.clear();
    inFlightViIdsRef.current.clear();
  }, []);

  // Abort all in-flight Vietsub requests & bump transcriptVersion whenever transcript changes or unmounts
  useEffect(() => {
    return () => {
      abortActiveViRequests();
    };
  }, [lesson.id, transcriptSignature, abortActiveViRequests]);

  // Hydrate persistent per-lesson Vietsub cache from IndexedDB once per lesson
  useEffect(() => {
    let active = true;
    const myVersion = transcriptVersionRef.current;
    loadLessonVietsubCache(lesson.id)
      .then((cached) => {
        if (!active || transcriptVersionRef.current !== myVersion) return;
        viCacheRef.current = cached;
        setViCache(cached);
        setLoadedLessonId(lesson.id);
      })
      .catch(() => {
        if (!active || transcriptVersionRef.current !== myVersion) return;
        setLoadedLessonId(lesson.id);
      });
    return () => {
      active = false;
    };
  }, [lesson.id]);

  const editingVi = Boolean(currentSeg && editingViSegId === currentSeg.id);

  const resolveSegmentVi = useCallback(
    (
      seg: TranscriptSegment | undefined,
      cacheMap: Record<string, VietsubEntry>
    ): VietsubEntry | null => {
      if (!seg) return null;
      const sig = segmentTextSignature(seg.text);
      const cached = cacheMap[seg.id];
      const validCached = cached && cached.textSig === sig && cached.vi ? cached : null;
      // User manual edits always take priority; otherwise prefer YouTube native sub over machine translation
      if (validCached?.source === 'manual') return validCached;
      if (seg.vi) {
        return {
          vi: seg.vi,
          source: seg.viSource || 'youtube',
          textSig: sig,
        };
      }
      return validCached;
    },
    []
  );

  const currentViEntry = useMemo(
    () => resolveSegmentVi(currentSeg, viCache),
    [currentSeg, viCache, resolveSegmentVi]
  );
  const currentVi = currentViEntry?.vi || '';

  const resetViCache = useCallback(() => {
    abortActiveViRequests();
    viCacheRef.current = {};
    setViCache({});
    setLoadingVi(false);
    setRetranslatingAi(false);
  }, [abortActiveViRequests]);

  // Tier 2/3/4: Context-aware batch Vietsub translator with 12-sentence prefetch & persistent cache
  const requestVietsubBatch = useCallback(
    async (startIdx: number, opts?: { preferAi?: boolean; forceCurrent?: boolean }) => {
      const requestVersion = transcriptVersionRef.current;
      const requestLessonId = lesson.id;
      const preferAi = Boolean(opts?.preferAi);
      const forceCurrent = Boolean(opts?.forceCurrent);
      const batchSize = preferAi ? 6 : 12;
      const windowSegs = lesson.segments.slice(startIdx, startIdx + batchSize);
      if (!windowSegs.length) return;

      const toTranslate = windowSegs.filter((seg, idx) => {
        if (inFlightViIdsRef.current.has(seg.id)) return false;
        const resolved = resolveSegmentVi(seg, viCacheRef.current);
        if (!resolved) return true;
        if (forceCurrent && idx === 0 && resolved.source !== 'manual') return true;
        if (
          preferAi &&
          resolved.source !== 'ai' &&
          resolved.source !== 'youtube' &&
          resolved.source !== 'manual'
        ) {
          return true;
        }
        return false;
      });

      if (!toTranslate.length) return;

      const currentId = lesson.segments[startIdx]?.id;
      const includesCurrent = Boolean(currentId && toTranslate.some((s) => s.id === currentId));
      const currentAlreadyHasVi = Boolean(
        lesson.segments[startIdx] && resolveSegmentVi(lesson.segments[startIdx], viCacheRef.current)
      );

      if (preferAi) {
        setRetranslatingAi(true);
      } else if (includesCurrent && !currentAlreadyHasVi) {
        setLoadingVi(true);
      }

      const controller = new AbortController();
      activeViAbortsRef.current.add(controller);
      if (includesCurrent) {
        viBatchAbortRef.current?.abort();
        viBatchAbortRef.current = controller;
      }
      for (const s of toTranslate) inFlightViIdsRef.current.set(s.id, controller);

      try {
        const prevContext = lesson.segments
          .slice(Math.max(0, startIdx - 2), startIdx)
          .map((s) => s.text);

        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const cleanGeminiKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
        if (cleanGeminiKey) {
          headers['x-gemini-key'] = cleanGeminiKey;
        }

        const res = await fetch('/api/translate', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            title: lesson.title,
            channel: lesson.channel,
            prevContext,
            segments: toTranslate.map((s) => ({ id: s.id, text: s.text })),
            preferAi,
          }),
          signal: controller.signal,
        });

        if (
          !studioMountedRef.current ||
          controller.signal.aborted ||
          transcriptVersionRef.current !== requestVersion
        ) {
          return;
        }

        if (!res.ok) {
          if (preferAi) {
            showToast('Không thể dịch lại lúc này. Vui lòng thử lại sau vài giây.', 'error');
          }
          return;
        }

        const data = (await res.json()) as {
          translations?: Record<string, string>;
          sources?: Record<string, VietsubSource>;
          aiAvailable?: boolean;
        };

        if (
          !studioMountedRef.current ||
          controller.signal.aborted ||
          transcriptVersionRef.current !== requestVersion
        ) {
          return;
        }

        const trMap = data.translations || {};
        const srcMap = data.sources || {};
        const updates: Record<string, VietsubEntry> = {};

        for (const seg of toTranslate) {
          const vi = trMap[seg.id];
          if (typeof vi === 'string' && vi.trim()) {
            updates[seg.id] = {
              vi: vi.trim(),
              source: srcMap[seg.id] || 'google',
              textSig: segmentTextSignature(seg.text),
            };
          }
        }

        if (Object.keys(updates).length > 0) {
          const merged = { ...viCacheRef.current, ...updates };
          viCacheRef.current = merged;
          setViCache(merged);
          void saveLessonVietsubCache(requestLessonId, merged);
        }

        if (preferAi) {
          if (data.aiAvailable === false) {
            showToast(
              'Chưa cấu hình Gemini API key. Vào mục Tiến độ & Đồng bộ để gắn key miễn phí mở khóa AI dịch ngữ cảnh!',
              'default'
            );
          } else if (currentId && updates[currentId]?.source === 'ai') {
            showToast(`Đã dịch lại ${Object.keys(updates).length} câu bằng AI ngữ cảnh!`, 'success');
          }
        }
      } catch (err) {
        if (
          (err instanceof Error && err.name === 'AbortError') ||
          transcriptVersionRef.current !== requestVersion
        ) {
          return;
        }
        if (preferAi && studioMountedRef.current) {
          showToast('Lỗi kết nối khi gọi AI dịch phụ đề.', 'error');
        }
      } finally {
        activeViAbortsRef.current.delete(controller);
        for (const s of toTranslate) {
          if (inFlightViIdsRef.current.get(s.id) === controller) {
            inFlightViIdsRef.current.delete(s.id);
          }
        }
        const isLatestCurrent = !includesCurrent || viBatchAbortRef.current === controller;
        const canResetSpinner =
          studioMountedRef.current &&
          ((transcriptVersionRef.current === requestVersion && isLatestCurrent) ||
            activeViAbortsRef.current.size === 0);
        if (canResetSpinner) {
          if (preferAi) {
            setRetranslatingAi(false);
          }
          if (includesCurrent) {
            setLoadingVi(false);
          }
        }
      }
    },
    [
      lesson.id,
      lesson.segments,
      lesson.title,
      lesson.channel,
      geminiApiKey,
      resolveSegmentVi,
      showToast,
      studioMountedRef,
    ]
  );

  // Single unified effect: translates current sentence + silently prefetches next 11 sentences (0ms advance!)
  useEffect(() => {
    if (!showVi || !viCacheReady || !currentSeg) return;
    const lookahead = lesson.segments.slice(segIndex, segIndex + 4);
    const needsFetch = lookahead.some(
      (s) => !resolveSegmentVi(s, viCacheRef.current) && !inFlightViIdsRef.current.has(s.id)
    );
    if (needsFetch) {
      void requestVietsubBatch(segIndex);
    }
  }, [
    showVi,
    viCacheReady,
    segIndex,
    currentSeg,
    lesson.segments,
    resolveSegmentVi,
    requestVietsubBatch,
  ]);

  const handleSaveManualVi = useCallback(() => {
    if (!currentSeg) return;
    const trimmed = editViDraft.trim();
    if (!trimmed) {
      setEditingViSegId(null);
      return;
    }
    const nextEntry: VietsubEntry = {
      vi: trimmed,
      source: 'manual',
      textSig: segmentTextSignature(currentSeg.text),
    };
    const merged = { ...viCacheRef.current, [currentSeg.id]: nextEntry };
    viCacheRef.current = merged;
    setViCache(merged);
    void saveLessonVietsubCache(lesson.id, merged);
    setEditingViSegId(null);
    showToast('Đã lưu bản dịch tiếng Việt của bạn!', 'success');
  }, [currentSeg, editViDraft, lesson.id, showToast]);

  return {
    viCache,
    viCacheReady,
    loadingVi,
    retranslatingAi,
    editingViSegId,
    setEditingViSegId,
    editViDraft,
    setEditViDraft,
    editingVi,
    currentViEntry,
    currentVi,
    requestVietsubBatch,
    handleSaveManualVi,
    resetViCache,
  };
}
