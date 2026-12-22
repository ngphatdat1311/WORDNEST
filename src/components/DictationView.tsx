'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Clock,
  FileAudio,
  Flame,
  Headphones,
  Link2,
  Loader2,
  Play,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Video,
  X,
} from 'lucide-react';
import { CURATED_LESSONS_META } from '@/lib/curated-lessons-meta';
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

const CATEGORY_LABELS: Record<string, string> = {
  all: 'Tất cả',
  ted: 'TED Talks (Tư duy)',
  ielts: 'Thuyết trình (Steve Jobs)',
  daily: 'Giao tiếp đời thực (MrBeast)',
  music: 'Âm nhạc tiếng Anh',
  shorts: 'Đoạn ngắn 1 phút',
  custom: 'Bài của bạn & IELTS Audio',
};

type ViewFilter = 'all' | 'billion' | 'viral' | 'popular';
type LevelFilter = 'all' | 'easy' | 'medium' | 'hard';
type DurationFilter = 'all' | 'short' | 'medium' | 'long';
type SortOption = 'featured' | 'views_desc' | 'sentences_desc' | 'duration_asc' | 'duration_desc';

const LEVEL_STYLES: Record<string, { label: string; bg: string; color: string }> = {
  easy: { label: 'Dễ (A2–B1)', bg: 'var(--green-soft)', color: 'var(--green-text)' },
  medium: { label: 'Trung bình (B1–B2)', bg: 'var(--gold-soft)', color: 'var(--gold)' },
  hard: { label: 'Nâng cao (C1)', bg: 'var(--red-soft)', color: 'var(--red-text)' },
};

export function DictationView() {
  const activeLessonId = useWordNestStore((s) => s.activeDictationLessonId);
  const openDictationLesson = useWordNestStore((s) => s.openDictationLesson);
  const customLessons = useWordNestStore((s) => s.customLessons);
  const addCustomLesson = useWordNestStore((s) => s.addCustomLesson);
  const deleteCustomLesson = useWordNestStore((s) => s.deleteCustomLesson);
  const updateLessonSegments = useWordNestStore((s) => s.updateLessonSegments);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const showToast = useWordNestStore((s) => s.showToast);
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);

  const [urlInput, setUrlInput] = useState('');
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadStage, setLoadStage] = useState('');
  const [loadElapsedSec, setLoadElapsedSec] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [viewFilter, setViewFilter] = useState<ViewFilter>('all');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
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

  const allLessons = useMemo(
    () => [...customLessons, ...CURATED_LESSONS_META],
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

  const activeFiltersCount =
    (catFilter !== 'all' ? 1 : 0) +
    (viewFilter !== 'all' ? 1 : 0) +
    (levelFilter !== 'all' ? 1 : 0) +
    (durationFilter !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (sortBy !== 'featured' ? 1 : 0);

  const resetFilters = () => {
    setCatFilter('all');
    setViewFilter('all');
    setLevelFilter('all');
    setDurationFilter('all');
    setSortBy('featured');
    setSearchQuery('');
  };

  const filteredLessons = useMemo(() => {
    let list = [...allLessons];

    // Category
    if (catFilter === 'custom') {
      list = list.filter((l) => l.isCustom || l.sourceType === 'audio');
    } else if (catFilter !== 'all') {
      list = list.filter((l) => l.category === catFilter);
    }

    // Views
    if (viewFilter === 'billion') {
      list = list.filter((l) => (l.viewsCount || 0) >= 1_000_000_000);
    } else if (viewFilter === 'viral') {
      list = list.filter((l) => (l.viewsCount || 0) >= 50_000_000);
    } else if (viewFilter === 'popular') {
      list = list.filter(
        (l) => (l.viewsCount || 0) >= 20_000_000 && (l.viewsCount || 0) < 50_000_000
      );
    }

    // Level
    if (levelFilter !== 'all') {
      list = list.filter((l) => l.level === levelFilter);
    }

    // Duration
    if (durationFilter === 'short') {
      list = list.filter((l) => l.durationSec <= 180);
    } else if (durationFilter === 'medium') {
      list = list.filter((l) => l.durationSec > 180 && l.durationSec <= 600);
    } else if (durationFilter === 'long') {
      list = list.filter((l) => l.durationSec > 600);
    }

    // Search Query
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.channel.toLowerCase().includes(q) ||
          (l.description && l.description.toLowerCase().includes(q))
      );
    }

    // Sorting
    if (sortBy === 'views_desc') {
      list.sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0));
    } else if (sortBy === 'sentences_desc') {
      list.sort((a, b) => getLessonSegmentCount(b) - getLessonSegmentCount(a));
    } else if (sortBy === 'duration_asc') {
      list.sort((a, b) => a.durationSec - b.durationSec);
    } else if (sortBy === 'duration_desc') {
      list.sort((a, b) => b.durationSec - a.durationSec);
    }

    return list;
  }, [allLessons, catFilter, viewFilter, levelFilter, durationFilter, searchQuery, sortBy]);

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

      addCustomLesson(newLesson);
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
          <div
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full mb-2"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Headphones className="w-3.5 h-3.5" />
            DOL × YouTube Studio · 100% Full Video · Miễn phí không giới hạn
          </div>
          <h1 className="font-serif-display text-2xl sm:text-3xl font-semibold tracking-tight">
            Nghe Chép Chính Tả YouTube
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text3)' }}>
            Học trọn vẹn toàn bộ video kinh điển (TED, Steve Jobs, MrBeast, Queen) với phụ đề song ngữ, hoặc dán link YouTube bất kỳ.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAudioModal(true)}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--accent)',
            color: 'var(--accent-text)',
          }}
        >
          <FileAudio className="w-4 h-4" />
          Nạp MP3 + SRT (IELTS)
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
                <Sparkles className="w-4 h-4" />
                Tạo bài Full Video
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

      {/* Search & Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text3)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm video theo tên, diễn giả, kênh (TED, Stress, Jobs, MrBeast, Bohemian...)"
              className="w-full rounded-xl pl-10 pr-4 py-2 text-sm border outline-none transition-colors"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs p-1 rounded-full text-stone-400 hover:text-stone-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Toggle Filter Panel Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowFiltersPanel((v) => !v)}
              className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              style={{
                backgroundColor: showFiltersPanel || activeFiltersCount > 0 ? 'var(--accent-soft)' : 'var(--card)',
                borderColor: showFiltersPanel || activeFiltersCount > 0 ? 'var(--accent)' : 'var(--border)',
                color: showFiltersPanel || activeFiltersCount > 0 ? 'var(--accent)' : 'var(--text2)',
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Bộ lọc & Sắp xếp
              {activeFiltersCount > 0 && (
                <span
                  className="w-4 h-4 rounded-full text-[10px] text-white flex items-center justify-center font-bold"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors"
                style={{ color: 'var(--text3)' }}
              >
                Đặt lại
              </button>
            )}
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
            const active = catFilter === key;
            const customCount = customLessons.length;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCatFilter(key)}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? '#fff' : 'var(--text2)',
                }}
              >
                {key === 'ted' && <Flame className="w-3 h-3 text-red-500 fill-current" />}
                {key === 'music' && <Sparkles className="w-3 h-3 text-amber-400" />}
                {label}
                {key === 'custom' && customCount > 0 ? ` (${customCount})` : ''}
              </button>
            );
          })}
        </div>

        {/* Expandable Advanced Filters Panel */}
        {showFiltersPanel && (
          <div
            className="p-4 rounded-2xl border space-y-3.5 animate-in fade-in slide-in-from-top-2 duration-150"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            {/* Filter by Views */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs font-semibold w-28 shrink-0 flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                Lượt xem YouTube:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'Tất cả view' },
                  { id: 'billion', label: '👑 Tỷ views (> 1 Tỷ)' },
                  { id: 'viral', label: '🔥 Siêu hot (> 50M views)' },
                  { id: 'popular', label: '⭐ Phổ biến (20M–50M)' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setViewFilter(item.id as ViewFilter)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: viewFilter === item.id ? 'var(--accent)' : 'var(--bg)',
                      borderColor: viewFilter === item.id ? 'var(--accent)' : 'var(--border)',
                      color: viewFilter === item.id ? '#fff' : 'var(--text2)',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter by Level */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs font-semibold w-28 shrink-0 flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                <Trophy className="w-3.5 h-3.5 text-blue-500" />
                Độ khó / Trình độ:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'Mọi trình độ' },
                  { id: 'easy', label: 'Dễ (A2–B1)' },
                  { id: 'medium', label: 'Trung bình (B1–B2)' },
                  { id: 'hard', label: 'Nâng cao (C1)' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLevelFilter(item.id as LevelFilter)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: levelFilter === item.id ? 'var(--accent)' : 'var(--bg)',
                      borderColor: levelFilter === item.id ? 'var(--accent)' : 'var(--border)',
                      color: levelFilter === item.id ? '#fff' : 'var(--text2)',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter by Duration */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs font-semibold w-28 shrink-0 flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                <Clock className="w-3.5 h-3.5 text-emerald-500" />
                Thời lượng video:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'Mọi độ dài' },
                  { id: 'short', label: '< 3 phút (Nhanh)' },
                  { id: 'medium', label: '3–10 phút (Chuẩn)' },
                  { id: 'long', label: '> 10 phút (Chuyên sâu)' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDurationFilter(item.id as DurationFilter)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: durationFilter === item.id ? 'var(--accent)' : 'var(--bg)',
                      borderColor: durationFilter === item.id ? 'var(--accent)' : 'var(--border)',
                      color: durationFilter === item.id ? '#fff' : 'var(--text2)',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sort by */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
              <span className="text-xs font-semibold w-28 shrink-0 flex items-center gap-1.5" style={{ color: 'var(--text2)' }}>
                <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
                Sắp xếp theo:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'featured', label: 'Đề xuất hay nhất ✨' },
                  { id: 'views_desc', label: 'Nhiều view nhất 🔥' },
                  { id: 'sentences_desc', label: 'Nhiều câu nhất 📝' },
                  { id: 'duration_asc', label: 'Ngắn nhất ⏱️' },
                  { id: 'duration_desc', label: 'Dài nhất 🎬' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSortBy(item.id as SortOption)}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: sortBy === item.id ? 'var(--accent)' : 'var(--bg)',
                      borderColor: sortBy === item.id ? 'var(--accent)' : 'var(--border)',
                      color: sortBy === item.id ? '#fff' : 'var(--text2)',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Library Info Pill */}
      <div className="flex items-center justify-between text-xs px-1" style={{ color: 'var(--text3)' }}>
        <span>
          Hiển thị <strong>{filteredLessons.length}</strong> bài nghe (100% Full Video đầy đủ câu)
        </span>
        <span className="hidden sm:inline">
          Hơn 2.500 câu chính tả · Tự động phát hiện âm câm & viết tắt
        </span>
      </div>

      {/* Lessons Grid */}
      {filteredLessons.length === 0 ? (
        <div className="bg-warm-card rounded-2xl p-10 text-center">
          <Video className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium text-sm">Không tìm thấy bài nghe phù hợp với bộ lọc</p>
          <p className="text-xs mt-1" style={{ color: 'var(--text3)' }}>
            Hãy thử đổi từ khóa tìm kiếm hoặc bấm &quot;Đặt lại&quot; bộ lọc để xem toàn bộ {CURATED_LESSONS_META.length} video.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Xem tất cả video
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredLessons.map((lesson) => {
            const prog = dictationProgress[lesson.id];
            const doneCount = prog?.completedSegmentIds.length || 0;
            const totalSegs = getLessonSegmentCount(lesson);
            const pct = totalSegs > 0 ? Math.min(100, Math.round((doneCount / totalSegs) * 100)) : 0;
            const lvl = LEVEL_STYLES[lesson.level] || LEVEL_STYLES.medium;
            const isAudio = lesson.sourceType === 'audio';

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
                  className="w-full text-left cursor-pointer flex flex-col flex-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] rounded-2xl"
                >
                <div className="relative aspect-video w-full overflow-hidden bg-black/10">
                  {isAudio ? (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center gap-2"
                      style={{
                        background:
                          'linear-gradient(135deg, var(--accent) 0%, #5B452B 100%)',
                        color: '#FFFDF8',
                      }}
                    >
                      <FileAudio className="w-12 h-12 opacity-90" />
                      <span className="text-xs font-medium opacity-85">Audio IELTS / MP3</span>
                    </div>
                  ) : (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={lesson.thumbnail}
                        alt={lesson.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />

                  {/* Views Badge (Top-Left) */}
                  {lesson.viewsFormatted && (
                    <div className="absolute top-2.5 left-2.5">
                      <span className="inline-flex items-center gap-1 bg-black/70 backdrop-blur-md text-amber-300 px-2 py-0.5 rounded-md text-[11px] font-bold shadow-sm">
                        <Flame className="w-3 h-3 text-amber-400 fill-amber-400" />
                        {lesson.viewsFormatted}
                      </span>
                    </div>
                  )}

                  {/* Badges (Top-Right, offset left when custom delete button is present) */}
                  {lesson.accent && (
                    <div
                      className={`absolute top-2.5 flex items-center gap-1.5 ${
                        lesson.isCustom ? 'right-10' : 'right-2.5'
                      }`}
                    >
                      <span className="bg-black/70 backdrop-blur-md text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm">
                        {lesson.accent}
                      </span>
                    </div>
                  )}

                  {/* Bottom Stats */}
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white text-xs">
                    <span className="inline-flex items-center gap-1.5 bg-black/65 backdrop-blur-sm px-2 py-0.5 rounded-md font-medium text-[11px]">
                      <Clock className="w-3 h-3" />
                      {formatTime(lesson.durationSec)} · {totalSegs} câu Full
                    </span>
                    <span className="w-8 h-8 rounded-full bg-white/95 text-[#2E2720] flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: lvl.bg, color: lvl.color }}
                    >
                      {lvl.label}
                    </span>
                    <span className="text-xs truncate" style={{ color: 'var(--text3)' }}>
                      {lesson.channel}
                    </span>
                  </div>
                  <h3 className="font-serif-display font-semibold text-base leading-snug line-clamp-2 mb-1.5">
                    {lesson.title}
                  </h3>
                  {lesson.description && (
                    <p className="text-xs line-clamp-2 mb-3" style={{ color: 'var(--text3)' }}>
                      {lesson.description}
                    </p>
                  )}

                  <div className="mt-auto pt-2 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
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
            audioUrlMapRef.current[audioLesson.id] = liveAudioUrl;
            setAudioUrlMap((prev) => ({ ...prev, [audioLesson.id]: liveAudioUrl }));
            addCustomLesson(audioLesson);
            setShowAudioModal(false);
            openDictationLesson(audioLesson.id);
            showToast(`Đã nạp Audio (${audioLesson.segments.length} câu)!`, 'success');
          }}
        />
      )}
    </div>
  );
}
