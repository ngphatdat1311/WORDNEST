'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Clock,
  Compass,
  FileAudio,
  Link2,
  Loader2,
  Music,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Video,
  X,
} from 'lucide-react';
import { CURATED_LESSONS_META } from '@/lib/curated-lessons-meta';
import { TOEIC_AUDIO_DICTATION_LESSONS } from '@/lib/toeic-audio-dictation-lessons';
import {
  DICTATION_CATEGORY_LABELS,
  DICTATION_DURATION_OPTIONS,
  DICTATION_LEVEL_BADGES,
  DICTATION_LEVEL_OPTIONS,
  filterAndSortDictationLessons,
  getRecommendedDictationLessons,
  type DictationDurationFilter,
  type DictationLevelFilter,
  type DictationSortOption,
} from '@/lib/dictation-recommendations';
import {
  getCachedLessonSegments,
  getLessonSegmentCount,
  loadCuratedLessonSegments,
} from '@/lib/lesson-loader';
import {
  extractYoutubeId,
  formatTime,
} from '@/lib/dictation-engine';
import { getLocalAudioBlob } from '@/lib/storage-adapter';
import { fetchYoutubeTranscriptWithProgress } from '@/lib/transcript-stream';
import { isGibberishOrSparseTranscript } from '@/lib/vietsub-align';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { canAddCustomLesson } from '@/lib/plan-entitlements';
import { useWordNestStore } from '@/store/useWordNestStore';
import { DictationLesson, TranscriptSegment } from '@/types/wordnest';
import { AudioUploadModal } from './dictation/AudioUploadModal';

const DictationPlayerStudio = dynamic(
  () => import('./dictation/DictationPlayerStudio').then((m) => ({ default: m.DictationPlayerStudio })),
  {
    ssr: false,
    loading: () => (
      <div className="py-16 flex flex-col items-center justify-center gap-2.5" style={{ color: 'var(--text3)' }}>
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-text)' }} />
        <span className="text-xs font-medium">Đang mở phòng luyện nghe...</span>
      </div>
    ),
  }
);

export function DictationView() {
  const activeLessonId = useWordNestStore((s) => s.activeDictationLessonId);
  const openDictationLesson = useWordNestStore((s) => s.openDictationLesson);
  const customLessons = useWordNestStore((s) => s.customLessons);
  const addCustomLesson = useWordNestStore((s) => s.addCustomLesson);
  const deleteCustomLesson = useWordNestStore((s) => s.deleteCustomLesson);
  const updateLessonSegments = useWordNestStore((s) => s.updateLessonSegments);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const roadmapProgress = useWordNestStore((s) => s.roadmapProgress);
  const showToast = useWordNestStore((s) => s.showToast);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const activePlanTier = useWordNestStore((s) => s.activePlanTier);

  const [urlInput, setUrlInput] = useState('');
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadStage, setLoadStage] = useState('');
  const [loadElapsedSec, setLoadElapsedSec] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState<DictationLevelFilter>('all');
  const [durationFilter, setDurationFilter] = useState<DictationDurationFilter>('all');
  const [sortBy, setSortBy] = useState<DictationSortOption>('recommended');
  const [showAudioModal, setShowAudioModal] = useState(false);

  // Live ObjectURLs for persisted local audio lessons (hydrated from IndexedDB on demand)
  const [audioUrlMap, setAudioUrlMap] = useState<Record<string, string>>({});
  const [audioHydratedIds, setAudioHydratedIds] = useState<Record<string, true>>({});
  const audioUrlMapRef = useRef<Record<string, string>>({});
  const ytFetchAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const urlsRef = audioUrlMapRef;
    return () => {
      mountedRef.current = false;
      ytFetchAbortRef.current?.abort();
      Object.values(urlsRef.current).forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore
        }
      });
      urlsRef.current = {};
    };
  }, []);

  // Lazy-loaded curated lesson transcripts keyed by lesson ID
  const [curatedSegmentsMap, setCuratedSegmentsMap] = useState<Record<string, TranscriptSegment[]>>(
    {}
  );
  const [curatedLoadFailedId, setCuratedLoadFailedId] = useState<string | null>(null);
  const [curatedRetryTick, setCuratedRetryTick] = useState(0);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});

  const allLessons = useMemo(
    () => [...customLessons, ...TOEIC_AUDIO_DICTATION_LESSONS, ...CURATED_LESSONS_META],
    [customLessons]
  );

  const activeLessonBase = useMemo(
    () => allLessons.find((l) => l.id === activeLessonId) || null,
    [allLessons, activeLessonId]
  );

  // Hydrate binary audio blob from IndexedDB when opening a persisted local audio lesson
  useEffect(() => {
    if (!activeLessonBase || activeLessonBase.sourceType !== 'audio') return;
    if (audioUrlMapRef.current[activeLessonBase.id] || activeLessonBase.audioUrl) return;
    let cancelled = false;
    const targetId = activeLessonBase.id;
    getLocalAudioBlob(targetId)
      .then((blob) => {
        if (cancelled) return;
        if (blob) {
          const url = URL.createObjectURL(blob);
          audioUrlMapRef.current[targetId] = url;
          setAudioUrlMap((prev) => ({ ...prev, [targetId]: url }));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAudioHydratedIds((prev) => (prev[targetId] ? prev : { ...prev, [targetId]: true }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeLessonBase]);

  const isHydratingAudio = Boolean(
    activeLessonBase &&
      activeLessonBase.sourceType === 'audio' &&
      !audioUrlMap[activeLessonBase.id] &&
      !activeLessonBase.audioUrl &&
      !audioHydratedIds[activeLessonBase.id]
  );

  const needsCuratedSegments = Boolean(
    activeLessonBase &&
      !activeLessonBase.isCustom &&
      activeLessonBase.sourceType !== 'audio' &&
      activeLessonBase.segments.length === 0 &&
      !curatedSegmentsMap[activeLessonBase.id]?.length &&
      !getCachedLessonSegments(activeLessonBase.id)?.length
  );

  useEffect(() => {
    if (!activeLessonBase || !needsCuratedSegments) return;
    let cancelled = false;
    loadCuratedLessonSegments(activeLessonBase.id).then((segs) => {
      if (cancelled) return;
      if (segs.length > 0) {
        setCuratedLoadFailedId(null);
        setCuratedSegmentsMap((prev) => ({ ...prev, [activeLessonBase.id]: segs }));
      } else {
        setCuratedLoadFailedId(activeLessonBase.id);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeLessonBase, needsCuratedSegments, curatedRetryTick]);

  const activeLesson = useMemo(() => {
    if (!activeLessonBase) return null;
    const hydratedAudioUrl =
      activeLessonBase.sourceType === 'audio'
        ? audioUrlMap[activeLessonBase.id] || activeLessonBase.audioUrl
        : activeLessonBase.audioUrl;
    if (activeLessonBase.segments.length > 0) {
      return hydratedAudioUrl !== activeLessonBase.audioUrl
        ? { ...activeLessonBase, audioUrl: hydratedAudioUrl }
        : activeLessonBase;
    }
    const loaded =
      curatedSegmentsMap[activeLessonBase.id] || getCachedLessonSegments(activeLessonBase.id);
    if (loaded && loaded.length > 0) {
      return { ...activeLessonBase, segments: loaded, audioUrl: hydratedAudioUrl };
    }
    return hydratedAudioUrl !== activeLessonBase.audioUrl
      ? { ...activeLessonBase, audioUrl: hydratedAudioUrl }
      : activeLessonBase;
  }, [activeLessonBase, curatedSegmentsMap, audioUrlMap]);

  const recommendationBundle = useMemo(
    () =>
      getRecommendedDictationLessons(
        allLessons,
        studyGoalTrack,
        roadmapProgress,
        dictationProgress,
        3
      ),
    [allLessons, studyGoalTrack, roadmapProgress, dictationProgress]
  );

  const recommendedIdSet = useMemo(
    () => new Set(recommendationBundle.lessons.map((l) => l.id)),
    [recommendationBundle]
  );

  const activeFiltersCount =
    (catFilter !== 'all' ? 1 : 0) +
    (levelFilter !== 'all' ? 1 : 0) +
    (durationFilter !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (sortBy !== 'recommended' ? 1 : 0);

  const resetFilters = () => {
    setCatFilter('all');
    setLevelFilter('all');
    setDurationFilter('all');
    setSortBy('recommended');
    setSearchQuery('');
  };

  const filteredLessons = useMemo(
    () =>
      filterAndSortDictationLessons({
        lessons: allLessons,
        category: catFilter,
        level: levelFilter,
        duration: durationFilter,
        query: searchQuery,
        sortBy,
        recommendedIds: recommendedIdSet,
      }),
    [allLessons, catFilter, levelFilter, durationFilter, searchQuery, sortBy, recommendedIdSet]
  );

  const handleLoadYoutubeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    const vid = extractYoutubeId(trimmed);
    if (!vid) {
      showToast('Link YouTube chưa đúng định dạng (youtube.com / youtu.be / shorts)', 'error');
      return;
    }

    const existing = allLessons.find((l) => l.youtubeId === vid);
    const existingCount = existing ? getLessonSegmentCount(existing) : 0;
    const existingLooksBroken = Boolean(
      existing?.isCustom &&
        existing.segments.length > 0 &&
        isGibberishOrSparseTranscript(existing.segments, existing.durationSec)
    );
    if (existing && (!existing.isCustom || (existingCount > 0 && !existingLooksBroken))) {
      openDictationLesson(existing.id);
      setUrlInput('');
      showToast(`Mở bài học có sẵn: ${existing.title} (${existingCount} câu)`, 'default');
      return;
    }

    const isReplacingExistingCustom = Boolean(existing?.isCustom);
    if (!isReplacingExistingCustom) {
      const lessonGate = canAddCustomLesson(activePlanTier, customLessons.length);
      if (!lessonGate.allowed) {
        showToast(
          lessonGate.reasonVi ||
            'Gói Trải Nghiệm tạo tối đa 5 bài Nghe video YouTube. Nâng cấp gói Tự Học (149k/năm) để luyện nghe không giới hạn!',
          'error'
        );
        return;
      }
    }

    ytFetchAbortRef.current?.abort();
    const controller = new AbortController();
    ytFetchAbortRef.current = controller;

    setLoadingVideo(true);
    setLoadProgress(8);
    setLoadStage('Đang khởi tạo kết nối...');
    setLoadElapsedSec(0);

    const startedAt = Date.now();
    const ticker = setInterval(() => {
      if (!mountedRef.current || controller.signal.aborted) return;
      setLoadElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
      setLoadProgress((prev) => (prev >= 92 ? prev : Math.min(92, prev + 2)));
    }, 650);

    try {
      const headers: Record<string, string> = {};
      const cleanGeminiKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanGeminiKey) {
        headers['x-gemini-key'] = cleanGeminiKey;
      }

      const runOnce = () => {
        const timeoutSignal = AbortSignal.timeout(65000);
        const combinedSignal =
          typeof AbortSignal.any === 'function'
            ? AbortSignal.any([controller.signal, timeoutSignal])
            : controller.signal;
        return fetchYoutubeTranscriptWithProgress(
          `/api/youtube/transcript?url=${encodeURIComponent(vid)}`,
          {
            headers,
            signal: combinedSignal,
            onProgress: (pct, stage) => {
              if (!mountedRef.current || controller.signal.aborted) return;
              setLoadProgress((prev) => Math.max(prev, pct));
              if (stage) setLoadStage(stage);
            },
          }
        );
      };

      let result = await runOnce().catch((err) => {
        if (controller.signal.aborted || (err instanceof Error && err.name === 'TimeoutError')) {
          throw err;
        }
        return null;
      });

      // Only retry quickly on immediate transient 5xx/network hiccups (<5s), NEVER double-wait a slow timeout!
      if ((!result || result.status >= 500) && Date.now() - startedAt < 5000) {
        if (controller.signal.aborted) return;
        setLoadStage('Kết nối chập chờn — đang tự động thử lại...');
        await new Promise((r) => setTimeout(r, 600));
        if (controller.signal.aborted) return;
        result = await runOnce();
      }

      if (!mountedRef.current || controller.signal.aborted) return;

      const parsed = result?.data || null;
      const status = result?.status ?? 500;
      if (!parsed) {
        showToast(
          `Máy chủ phụ đề phản hồi chậm (HTTP ${status}). Vui lòng bấm thử lại sau vài giây!`,
          'error'
        );
        return;
      }

      if (!result?.ok) {
        showToast(
          typeof parsed.error === 'string' ? parsed.error : 'Không thể tải video này',
          'error'
        );
        return;
      }

      const newLesson: DictationLesson = {
        id: `yt_${vid}`,
        youtubeId: vid,
        sourceType: 'youtube',
        title: typeof parsed.title === 'string' ? parsed.title : `YouTube Video (${vid})`,
        channel: typeof parsed.channel === 'string' ? parsed.channel : 'YouTube',
        category: 'custom',
        level: 'medium',
        durationSec: typeof parsed.durationSec === 'number' ? parsed.durationSec : 120,
        thumbnail:
          typeof parsed.thumbnail === 'string'
            ? parsed.thumbnail
            : `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        segments: Array.isArray(parsed.segments) ? (parsed.segments as DictationLesson['segments']) : [],
        isCustom: true,
        addedAt: new Date().toISOString(),
      };

      const added = addCustomLesson(newLesson);
      if (!added) return;
      openDictationLesson(newLesson.id);
      setUrlInput('');

      if (typeof parsed.warning === 'string' && parsed.warning) {
        showToast(parsed.warning, newLesson.segments.length > 0 ? 'success' : 'default');
      } else if (parsed.transcriptSource === 'ai-audio') {
        showToast(
          `AI đã nghe trực tiếp video và tạo ${newLesson.segments.length} câu phụ đề Anh – Việt!`,
          'success'
        );
      } else if (parsed.transcriptSource === 'youtube-translated') {
        showToast(
          `Đã tự động chuyển ngữ phụ đề video sang tiếng Anh (${newLesson.segments.length} câu)!`,
          'success'
        );
      } else if (parsed.hasNativeVietsub === true) {
        showToast(
          `Đã bóc ${newLesson.segments.length} câu + phụ đề tiếng Việt gốc từ YouTube!`,
          'success'
        );
      } else {
        showToast(`Đã bóc trọn bộ ${newLesson.segments.length} câu Full Video!`, 'success');
      }
    } catch (err) {
      if (!mountedRef.current || controller.signal.aborted) return;
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      showToast(
        isTimeout
          ? 'Video phản hồi quá chậm (>65 giây). Vui lòng thử lại hoặc dùng video ngắn hơn!'
          : 'Không kết nối được tới máy chủ nội bộ để lấy phụ đề. Hãy kiểm tra mạng hoặc khởi động lại app.',
        'error'
      );
    } finally {
      clearInterval(ticker);
      if (mountedRef.current && ytFetchAbortRef.current === controller) {
        setLoadingVideo(false);
        setLoadProgress(0);
        setLoadStage('');
        setLoadElapsedSec(0);
      }
    }
  };

  if (activeLesson) {
    if (needsCuratedSegments) {
      if (curatedLoadFailedId === activeLesson.id) {
        return (
          <div className="bg-warm-card rounded-3xl p-10 text-center space-y-3">
            <p className="font-serif-display text-lg font-medium">{activeLesson.title}</p>
            <p className="text-xs" style={{ color: 'var(--text3)' }}>
              Không tải được tệp phụ đề của bài học này. Kiểm tra kết nối rồi thử lại nhé.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openDictationLesson(null)}
                className="px-4 py-2 rounded-xl text-xs border cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={() => {
                  setCuratedLoadFailedId(null);
                  setCuratedRetryTick((t) => t + 1);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Thử tải lại
              </button>
            </div>
          </div>
        );
      }
      return (
        <div className="bg-warm-card rounded-3xl p-12 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin mx-auto" style={{ color: 'var(--accent-text)' }} />
          <p className="font-serif-display text-lg font-medium">{activeLesson.title}</p>
          <p className="text-xs" style={{ color: 'var(--text3)' }}>
            Đang tải {getLessonSegmentCount(activeLesson)} câu phụ đề...
          </p>
        </div>
      );
    }
    return (
      <DictationPlayerStudio
        key={activeLesson.id}
        lesson={activeLesson}
        loadingAudio={isHydratingAudio}
        onBack={() => openDictationLesson(null)}
        onUpdateSessionAudioSegments={(lessonId, segs) => {
          updateLessonSegments(lessonId, segs);
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-display text-2xl sm:text-3xl font-semibold tracking-tight">
            Nghe Chép Chính Tả
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text3)' }}>
            Luyện nghe qua video YouTube phụ đề song ngữ, hoặc dán link bất kỳ để tạo bài mới.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const lessonGate = canAddCustomLesson(activePlanTier, customLessons.length);
            if (!lessonGate.allowed) {
              showToast(
                lessonGate.reasonVi ||
                  'Gói Trải Nghiệm tạo tối đa 5 bài Nghe cá nhân. Nâng cấp gói Tự Học (149k/năm) để luyện nghe không giới hạn!',
                'error'
              );
              return;
            }
            setShowAudioModal(true);
          }}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--accent)',
            color: 'var(--accent-text)',
          }}
        >
          <FileAudio className="w-4 h-4" />
          {SHOW_IELTS_TRACK ? 'Nạp MP3 + SRT (TOEIC / IELTS)' : 'Nạp Audio MP3 + SRT'}
        </button>
      </div>

      {/* Paste YouTube URL Bar + Real-Time Streaming Progress Bar */}
      <div className="bg-warm-card rounded-2xl p-3 sm:p-4 space-y-3">
        <form onSubmit={handleLoadYoutubeUrl} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Link2
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text3)' }}
            />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Dán link YouTube bất kỳ (youtube.com/watch?v=... hoặc shorts/...)"
              className="w-full rounded-xl pl-10 pr-4 py-2.5 text-sm border outline-none transition-colors"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>
          <button
            type="submit"
            disabled={loadingVideo || !urlInput.trim()}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {loadingVideo ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang xử lý ({loadProgress}%)...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Tạo bài nghe
              </>
            )}
          </button>
        </form>

        {loadingVideo && (
          <div
            className="rounded-xl px-3.5 py-2.5 border space-y-2"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span
                className="inline-flex items-center gap-1.5 font-medium min-w-0 truncate"
                style={{ color: 'var(--accent-text)' }}
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span className="truncate">{loadStage || 'Đang phân tích video YouTube...'}</span>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="tabular-nums font-semibold" style={{ color: 'var(--text2)' }}>
                  {loadProgress}% · {loadElapsedSec}s
                </span>
                <button
                  type="button"
                  onClick={() => {
                    ytFetchAbortRef.current?.abort();
                    setLoadingVideo(false);
                    setLoadProgress(0);
                    setLoadStage('');
                    setLoadElapsedSec(0);
                    showToast('Đã hủy tải phụ đề.', 'default');
                  }}
                  className="px-2 py-0.5 rounded-lg border text-[11px] font-medium cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                >
                  Hủy
                </button>
              </div>
            </div>
            <div
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg3)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(5, Math.min(100, loadProgress))}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Recommended for Learner's Active Roadmap */}
      {recommendationBundle.lessons.length > 0 && (
        <section
          data-testid="dictation-roadmap-recommended"
          className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                style={{ color: 'var(--accent-text)' }}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>
                  Gợi ý cho lộ trình của bạn · {recommendationBundle.roadmapTitle} (Tuần{' '}
                  {recommendationBundle.currentWeek.week})
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                Mục tiêu tuần này:{' '}
                <strong style={{ color: 'var(--text)' }}>
                  {recommendationBundle.currentWeek.dictationFocusLabel}
                </strong>
              </p>
            </div>
            <span
              className="self-start sm:self-center text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0"
              style={{
                backgroundColor:
                  DICTATION_LEVEL_BADGES[recommendationBundle.currentWeek.dictationLevel].bg,
                color:
                  DICTATION_LEVEL_BADGES[recommendationBundle.currentWeek.dictationLevel].color,
              }}
            >
              Trình độ gợi ý:{' '}
              {DICTATION_LEVEL_BADGES[recommendationBundle.currentWeek.dictationLevel].label}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recommendationBundle.lessons.map((lesson) => {
              const prog = dictationProgress[lesson.id];
              const doneCount = prog?.completedSegmentIds.length || 0;
              const totalSegs = getLessonSegmentCount(lesson);
              const lvl = DICTATION_LEVEL_BADGES[lesson.level] || DICTATION_LEVEL_BADGES.medium;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  data-testid={`dictation-recommended-card-${lesson.id}`}
                  onClick={() => openDictationLesson(lesson.id)}
                  className="rounded-xl border p-3 text-left flex flex-col gap-2 cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className="font-semibold px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: lvl.bg, color: lvl.color }}
                    >
                      {lvl.label}
                    </span>
                    <span className="tabular-nums font-medium" style={{ color: 'var(--text3)' }}>
                      {formatTime(lesson.durationSec)} · {lesson.accent || 'EN'}
                    </span>
                  </div>
                  <div className="font-serif-display font-semibold text-sm leading-snug line-clamp-2">
                    {lesson.title}
                  </div>
                  <div
                    className="mt-auto pt-1 flex items-center justify-between text-[11px]"
                    style={{ color: 'var(--text3)' }}
                  >
                    <span className="truncate">{lesson.channel}</span>
                    <span
                      className="font-semibold inline-flex items-center gap-1 shrink-0"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      {doneCount > 0 ? `Tiếp (${doneCount}/${totalSegs})` : 'Nghe ngay'}
                      <Play className="w-3 h-3 fill-current" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Study-First Filters: Level, Duration, Category & Search */}
      <div
        className="rounded-2xl border p-3.5 sm:p-4 space-y-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {/* Row 1: Search + Sort + Reset */}
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text3)' }}
            />
            <input
              type="text"
              data-testid="dictation-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bài nghe theo chủ đề, diễn giả, kênh học (TED, Stress, Jobs, Habits...)"
              className="w-full rounded-xl pl-10 pr-8 py-2 text-sm border outline-none transition-colors"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs p-1 rounded-full cursor-pointer"
                style={{ color: 'var(--text3)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Sắp xếp danh sách bài nghe"
              data-testid="dictation-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as DictationSortOption)}
              className="rounded-xl border px-3 py-2 text-xs font-medium outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <option value="recommended">Phù hợp lộ trình</option>
              <option value="duration_asc">Ngắn đến dài</option>
              <option value="duration_desc">Dài đến ngắn</option>
              <option value="sentences_desc">Nhiều câu nhất</option>
            </select>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                data-testid="dictation-reset-filters"
                onClick={resetFilters}
                className="px-2.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent-text)',
                }}
              >
                Đặt lại
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Level & Duration Study Chips */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span
              className="text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 mr-1"
              style={{ color: 'var(--text3)' }}
            >
              <Trophy className="w-3.5 h-3.5" />
              Trình độ:
            </span>
            {DICTATION_LEVEL_OPTIONS.map((item) => {
              const active = levelFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`dictation-level-${item.id}`}
                  onClick={() => setLevelFilter(item.id)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? '#fff' : 'var(--text2)',
                  }}
                >
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span
              className="text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 mr-1"
              style={{ color: 'var(--text3)' }}
            >
              <Clock className="w-3.5 h-3.5" />
              Thời lượng:
            </span>
            {DICTATION_DURATION_OPTIONS.map((item) => {
              const active = durationFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`dictation-duration-${item.id}`}
                  onClick={() => setDurationFilter(item.id)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? '#fff' : 'var(--text2)',
                  }}
                >
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 3: Clean Study Category Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
          {Object.entries(DICTATION_CATEGORY_LABELS).map(([key, label]) => {
            const active = catFilter === key;
            const customCount = customLessons.length;
            return (
              <button
                key={key}
                type="button"
                data-testid={`dictation-cat-${key}`}
                onClick={() => setCatFilter(key)}
                className="px-3 py-1.5 min-h-[34px] rounded-full text-xs font-medium border whitespace-nowrap shrink-0 transition-all cursor-pointer flex items-center gap-1.5"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent-text)' : 'var(--text2)',
                }}
              >
                {key === 'music' && <Music className="w-3 h-3" />}
                {label}
                {key === 'custom' && customCount > 0 ? ` (${customCount})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Library Info Pill */}
      <div className="flex items-center justify-between text-xs px-1" style={{ color: 'var(--text3)' }}>
        <span>
          Hiển thị <strong>{filteredLessons.length}</strong> bài nghe có sẵn phụ đề song ngữ
        </span>
        <span className="hidden sm:inline">
          Lưu từ 1 chạm vào FSRS · Tự đánh dấu hoàn thành nhiệm vụ nghe hôm nay
        </span>
      </div>

      {/* Lessons Grid */}
      {filteredLessons.length === 0 ? (
        <div className="bg-warm-card rounded-2xl p-10 text-center">
          <Video className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium text-sm">Không tìm thấy bài nghe phù hợp với bộ lọc</p>
          <p className="text-xs mt-1" style={{ color: 'var(--text3)' }}>
            Hãy thử đổi từ khóa tìm kiếm hoặc bấm &quot;Đặt lại&quot; để xem toàn bộ {CURATED_LESSONS_META.length} bài nghe mẫu.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Xem tất cả bài nghe
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
          {filteredLessons.map((lesson) => {
            const prog = dictationProgress[lesson.id];
            const doneCount = prog?.completedSegmentIds.length || 0;
            const totalSegs = getLessonSegmentCount(lesson);
            const pct = totalSegs > 0 ? Math.min(100, Math.round((doneCount / totalSegs) * 100)) : 0;
            const lvl = DICTATION_LEVEL_BADGES[lesson.level] || DICTATION_LEVEL_BADGES.medium;
            const isAudio = lesson.sourceType === 'audio';
            const isRecommended = recommendedIdSet.has(lesson.id);
            const thumbBroken = Boolean(failedThumbs[lesson.id]) || !lesson.thumbnail;

            return (
              <article
                key={lesson.id}
                className="relative group bg-warm-card rounded-2xl overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md flex flex-col"
              >
                {lesson.isCustom && (
                  <button
                    type="button"
                    onClick={() => {
                      if (audioUrlMapRef.current[lesson.id]) {
                        URL.revokeObjectURL(audioUrlMapRef.current[lesson.id]);
                        delete audioUrlMapRef.current[lesson.id];
                        setAudioUrlMap((prev) => {
                          const next = { ...prev };
                          delete next[lesson.id];
                          return next;
                        });
                      }
                      deleteCustomLesson(lesson.id);
                      showToast('Đã xóa bài nghe khỏi danh sách', 'default');
                    }}
                    className="absolute top-2.5 right-2.5 z-10 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
                    aria-label={`Xóa bài nghe ${lesson.title}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}

                <button
                  type="button"
                  data-testid="lesson-card"
                  onClick={() => openDictationLesson(lesson.id)}
                  className="w-full text-left cursor-pointer flex flex-row sm:flex-col flex-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] rounded-2xl"
                >
                <div className="relative w-28 min-h-[96px] sm:w-full sm:aspect-video shrink-0 overflow-hidden bg-black/10">
                  {isAudio || thumbBroken ? (
                    <div
                      data-testid="dictation-fallback-thumb"
                      className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-2 text-center"
                      style={{
                        background: isAudio
                          ? 'linear-gradient(135deg, #2B5947 0%, #173A2E 100%)'
                          : 'linear-gradient(135deg, var(--accent) 0%, #5B452B 100%)',
                        color: '#FFFDF8',
                      }}
                    >
                      <FileAudio className="w-7 h-7 sm:w-11 sm:h-11 opacity-90" />
                      <span className="text-[10px] sm:text-xs font-semibold opacity-90 leading-tight">
                        {isAudio ? 'Audio TOEIC Offline' : 'Video Nghe Chép'}
                      </span>
                    </div>
                  ) : (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={lesson.thumbnail}
                        alt={lesson.title}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedThumbs((prev) =>
                            prev[lesson.id] ? prev : { ...prev, [lesson.id]: true }
                          )
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />

                  {/* Study Fit Badge (Top-Left, Desktop) */}
                  {isRecommended && (
                    <div className="hidden sm:block absolute top-2.5 left-2.5">
                      <span className="inline-flex items-center gap-1 bg-black/75 backdrop-blur-md text-amber-200 px-2 py-0.5 rounded-md text-[11px] font-semibold shadow-sm">
                        <Sparkles className="w-3 h-3" />
                        Phù hợp lộ trình
                      </span>
                    </div>
                  )}

                  {/* Accent Badge (Top-Right) */}
                  {lesson.accent && (
                    <div
                      className={`absolute top-1.5 sm:top-2.5 flex items-center gap-1.5 ${
                        lesson.isCustom ? 'right-8 sm:right-10' : 'right-1.5 sm:right-2.5'
                      }`}
                    >
                      <span className="bg-black/70 backdrop-blur-md text-white text-[9.5px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm">
                        {lesson.accent}
                      </span>
                    </div>
                  )}

                  {/* Bottom Stats */}
                  <div className="absolute bottom-1.5 sm:bottom-2.5 left-1.5 sm:left-3 right-1.5 sm:right-3 flex items-center justify-between text-white text-xs">
                    <span className="inline-flex items-center gap-1 bg-black/65 backdrop-blur-sm px-1.5 sm:px-2 py-0.5 rounded-md font-medium text-[10px] sm:text-[11px]">
                      <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      {formatTime(lesson.durationSec)}
                      <span className="hidden sm:inline"> · {totalSegs} câu</span>
                    </span>
                    <span className="hidden sm:flex w-8 h-8 rounded-full bg-white/95 text-[#2E2720] items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </span>
                  </div>
                </div>

                <div className="p-2.5 sm:p-4 flex-1 flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-1 sm:mb-1.5">
                    <span
                      className="text-[10px] sm:text-[11px] font-semibold px-1.5 sm:px-2 py-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: lvl.bg, color: lvl.color }}
                    >
                      {lvl.label}
                    </span>
                    <span className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--text3)' }}>
                      {lesson.channel}
                    </span>
                  </div>
                  <h3 className="font-serif-display font-semibold text-[13.5px] sm:text-base leading-snug line-clamp-2 mb-1 sm:mb-1.5">
                    {lesson.title}
                  </h3>
                  {lesson.description && (
                    <p className="hidden sm:block text-xs line-clamp-2 mb-3" style={{ color: 'var(--text3)' }}>
                      {lesson.description}
                    </p>
                  )}

                  <div className="mt-auto pt-1 sm:pt-2 flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[10.5px] sm:text-[11px]" style={{ color: 'var(--text3)' }}>
                      <span>Tiến độ</span>
                      <span className="font-semibold tabular-nums">
                        {doneCount}/{totalSegs} câu ({pct}%)
                      </span>
                    </div>
                    <div
                      className="w-full h-1.5 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg3)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct === 100 ? 'var(--green)' : 'var(--accent)',
                        }}
                      />
                    </div>
                  </div>
                </div>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload Local Audio MP3 + SRT/LRC Modal */}
      {showAudioModal && (
        <AudioUploadModal
          onClose={() => setShowAudioModal(false)}
          onCreated={(audioLesson, liveAudioUrl) => {
            const added = addCustomLesson(audioLesson);
            if (!added) {
              setShowAudioModal(false);
              return;
            }
            audioUrlMapRef.current[audioLesson.id] = liveAudioUrl;
            setAudioUrlMap((prev) => ({ ...prev, [audioLesson.id]: liveAudioUrl }));
            setShowAudioModal(false);
            openDictationLesson(audioLesson.id);
            showToast(`Đã nạp Audio (${audioLesson.segments.length} câu)!`, 'success');
          }}
        />
      )}
    </div>
  );
}
