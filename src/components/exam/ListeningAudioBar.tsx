'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Eye,
  EyeOff,
  Headphones,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { resolveMediaUrl } from '@/lib/media-url';
import {
  claimAudioChannel,
  isAbortPlaybackError,
  isAutoplayBlockedError,
  releaseAudioChannel,
} from '@/lib/audio-coordinator';
import {
  computeUnifiedTimeline,
  formatAudioClock,
  groupTracksIntoUnifiedTests,
  resolveGlobalSeek,
} from '@/lib/unified-exam-audio';
import {
  stopMiniListeningQuestionAudio,
  type InteractiveExamControls,
} from './InlineAnswerDock';

/**
 * Continuous Listening Audio Bar — streams full authentic MP3 tracks back-to-back without interrupting,
 * supports playback speed, track switching, and reports live timestamp to Cô My!
 */
export function ListeningAudioBar({
  controls,
  showTranscript,
  onToggleTranscript,
}: {
  controls: InteractiveExamControls;
  showTranscript?: boolean;
  onToggleTranscript?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoPlayNextRef = useRef(false);
  const pendingSeekSecRef = useRef<number | null>(null);
  const [rate, setRate] = useState(1.0);
  const [muted, setMuted] = useState(false);
  const [testIdx, setTestIdx] = useState(0);
  const [segIdx, setSegIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [localCurrentSec, setLocalCurrentSec] = useState(0);
  const [knownDurations, setKnownDurations] = useState<Record<number, number>>({});
  const [audioError, setAudioError] = useState<string | null>(null);
  const [playbackNotice, setPlaybackNotice] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const unifiedTests = useMemo(() => {
    const rawTracks =
      controls.audioTracks && controls.audioTracks.length > 0
        ? controls.audioTracks.map((t) => ({
            ...t,
            url: resolveMediaUrl(t.url) || t.url,
          }))
        : controls.audioUrl
          ? [{ id: 'main', title: 'Full Audio', url: resolveMediaUrl(controls.audioUrl) || controls.audioUrl }]
          : [];
    return groupTracksIntoUnifiedTests(rawTracks, 'Full Audio');
  }, [controls.audioTracks, controls.audioUrl]);

  const safeTestIdx = Math.min(testIdx, Math.max(0, unifiedTests.length - 1));
  const activeTest = unifiedTests[safeTestIdx];
  const segments = useMemo(() => activeTest?.segments || [], [activeTest]);
  const safeSegIdx = Math.min(segIdx, Math.max(0, segments.length - 1));
  const activeSegment = segments[safeSegIdx];
  const nextSegment = safeSegIdx + 1 < segments.length ? segments[safeSegIdx + 1] : null;
  const isMergedStream = segments.length > 1;
  const effectiveSegmentSrc = activeSegment
    ? retryNonce > 0
      ? (() => {
          const [baseUrl, hashPart] = activeSegment.url.split('#');
          const sep = baseUrl.includes('?') ? '&' : '?';
          return `${baseUrl}${sep}retry=${retryNonce}${hashPart !== undefined ? `#${hashPart}` : ''}`;
        })()
      : activeSegment.url
    : '';

  const timeline = useMemo(
    () =>
      computeUnifiedTimeline(
        knownDurations,
        segments.length,
        segments.length >= 40 ? 48 : segments.length >= 4 ? 660 : 2700
      ),
    [knownDurations, segments.length]
  );

  const globalCurrentSec = (timeline.offsets[safeSegIdx] || 0) + localCurrentSec;
  const globalDurationSec = Math.max(timeline.totalSec, globalCurrentSec, 1);

  const applyPendingSeekIfReady = useCallback((el: HTMLAudioElement) => {
    if (pendingSeekSecRef.current === null || el.readyState < 1) return;
    const desired = Math.max(0, pendingSeekSecRef.current);
    const hasDuration = Number.isFinite(el.duration) && el.duration > 0;
    const target = hasDuration ? Math.min(Math.max(0, el.duration - 0.1), desired) : desired;
    pendingSeekSecRef.current = null;
    try {
      el.currentTime = target;
      setLocalCurrentSec(target);
    } catch {
      pendingSeekSecRef.current = desired;
    }
  }, []);

  const seekElementSafely = useCallback((el: HTMLAudioElement, targetSec: number) => {
    const safeSec = Math.max(0, targetSec);
    // On iOS Safari, setting currentTime before loadedmetadata (readyState < 1) fails or resets to 00:00
    if (el.readyState < 1) {
      pendingSeekSecRef.current = safeSec;
      queueMicrotask(() => setLocalCurrentSec(safeSec));
      if (el.networkState === 0) {
        try {
          el.load();
        } catch {
          // Ignore load error
        }
      }
      return;
    }
    const hasDuration = Number.isFinite(el.duration) && el.duration > 0;
    const clampedTarget = hasDuration ? Math.min(Math.max(0, el.duration - 0.1), safeSec) : safeSec;
    pendingSeekSecRef.current = null;
    try {
      el.currentTime = clampedTarget;
    } catch {
      pendingSeekSecRef.current = safeSec;
    }
    queueMicrotask(() => setLocalCurrentSec(clampedTarget));
  }, []);

  const safePlayAudio = useCallback(
    (el: HTMLAudioElement) => {
      el.playbackRate = rate;
      el.muted = muted;
      claimAudioChannel('exam_audio', () => {
        audioRef.current?.pause();
      });
      let playPromise: Promise<void> | undefined;
      try {
        playPromise = el.play();
      } catch (err: unknown) {
        if (!isAbortPlaybackError(err)) {
          setIsPlaying(false);
          releaseAudioChannel('exam_audio');
          if (isAutoplayBlockedError(err)) {
            setPlaybackNotice(
              'Trình duyệt trên thiết bị cần bạn bấm trực tiếp nút Phát để mở âm thanh.'
            );
          }
        }
        return;
      }
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setAudioError(null);
            setPlaybackNotice(null);
          })
          .catch((err: unknown) => {
            if (isAbortPlaybackError(err)) return;
            setIsPlaying(false);
            releaseAudioChannel('exam_audio');
            if (isAutoplayBlockedError(err)) {
              setPlaybackNotice(
                'Trình duyệt trên thiết bị cần bạn bấm trực tiếp nút Phát để mở âm thanh.'
              );
            }
          });
      }
    },
    [muted, rate]
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      audioRef.current.muted = muted;
    }
  }, [rate, muted, effectiveSegmentSrc]);

  // Seamlessly auto-play next merged segment or retry reload
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !effectiveSegmentSrc) return;
    el.playbackRate = rate;
    el.muted = muted;
    if (autoPlayNextRef.current) {
      autoPlayNextRef.current = false;
      safePlayAudio(el);
    }
  }, [effectiveSegmentSrc, rate, muted, safePlayAudio]);

  // Handle per-question speaker button seek & play requests (auto-stops or A-B loops at endSec — UX-105)
  const lastSeekSeqRef = useRef<number>(0);
  const activeClipRangeRef = useRef<{ startSec: number; endSec: number } | null>(null);
  const [loopActiveClip, setLoopActiveClip] = useState(false);
  const loopActiveClipRef = useRef(false);
  useEffect(() => {
    loopActiveClipRef.current = loopActiveClip;
  }, [loopActiveClip]);
  useEffect(() => {
    const req = controls.audioSeekRequest;
    if (!req || req.seq === lastSeekSeqRef.current) return;
    lastSeekSeqRef.current = req.seq;
    const el = audioRef.current;
    if (!el) return;
    if (!req.autoPlay) {
      activeClipRangeRef.current = null;
      if (req.seekOnly && req.startSec > 0) {
        const clampedRestore = Math.max(0, Math.min(globalDurationSec, req.startSec));
        if (!isMergedStream) {
          seekElementSafely(el, clampedRestore);
        } else {
          const { segIdx: nextSeg, localSec } = resolveGlobalSeek(
            clampedRestore,
            timeline.offsets,
            timeline.durations
          );
          if (nextSeg === safeSegIdx) {
            seekElementSafely(el, localSec);
          } else {
            pendingSeekSecRef.current = localSec;
            autoPlayNextRef.current = false;
            queueMicrotask(() => {
              setLocalCurrentSec(localSec);
              setSegIdx(nextSeg);
            });
          }
        }
        return;
      }
      el.pause();
      return;
    }
    activeClipRangeRef.current =
      typeof req.endSec === 'number' && Number.isFinite(req.endSec) && req.endSec > req.startSec
        ? { startSec: Math.max(0, req.startSec), endSec: req.endSec }
        : null;
    const hasKnownDuration = isMergedStream || (el.readyState >= 1 && Number.isFinite(el.duration) && el.duration > 0);
    const clamped = hasKnownDuration
      ? Math.max(0, Math.min(globalDurationSec, req.startSec))
      : Math.max(0, req.startSec);
    if (!isMergedStream) {
      if (el.readyState < 1) {
        pendingSeekSecRef.current = clamped;
        autoPlayNextRef.current = true;
        return;
      }
      seekElementSafely(el, clamped);
      safePlayAudio(el);
      return;
    }
    const { segIdx: nextSeg, localSec } = resolveGlobalSeek(
      clamped,
      timeline.offsets,
      timeline.durations
    );
    if (nextSeg === safeSegIdx) {
      seekElementSafely(el, localSec);
      safePlayAudio(el);
    } else {
      pendingSeekSecRef.current = localSec;
      autoPlayNextRef.current = true;
      queueMicrotask(() => {
        setLocalCurrentSec(localSec);
        setSegIdx(nextSeg);
      });
    }
  }, [
    controls.audioSeekRequest,
    globalDurationSec,
    isMergedStream,
    safePlayAudio,
    safeSegIdx,
    seekElementSafely,
    timeline.durations,
    timeline.offsets,
  ]);

  const onAudioPlayStateChangeRef = useRef(controls.onAudioPlayStateChange);
  useEffect(() => {
    onAudioPlayStateChangeRef.current = controls.onAudioPlayStateChange;
  }, [controls.onAudioPlayStateChange]);

  useEffect(() => {
    onAudioPlayStateChangeRef.current?.(isPlaying);
  }, [isPlaying]);

  // Web Media Session API (UX-205): lock-screen controls & metadata on mobile commuters
  const seekGlobalRef = useRef<(targetSec: number) => void>(() => {});
  const globalCurrentSecRef = useRef<number>(0);
  useEffect(() => {
    globalCurrentSecRef.current = globalCurrentSec;
  }, [globalCurrentSec]);
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !activeTest) return;
    try {
      const ms = navigator.mediaSession;
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: controls.examTitle || activeTest.label || 'WordNest TOEIC Listening',
          artist: 'WordNest · Phòng Luyện Đề',
          album: activeTest.label || 'TOEIC Listening',
        });
      }
      ms.playbackState = isPlaying ? 'playing' : 'paused';
      ms.setActionHandler('play', () => {
        const el = audioRef.current;
        if (el && el.paused) safePlayAudio(el);
      });
      ms.setActionHandler('pause', () => {
        audioRef.current?.pause();
      });
      ms.setActionHandler('seekbackward', (details) => {
        const offset = details?.seekOffset ?? 5;
        seekGlobalRef.current(globalCurrentSecRef.current - offset);
      });
      ms.setActionHandler('seekforward', (details) => {
        const offset = details?.seekOffset ?? 5;
        seekGlobalRef.current(globalCurrentSecRef.current + offset);
      });
      ms.setActionHandler('seekto', (details) => {
        if (typeof details?.seekTime === 'number' && Number.isFinite(details.seekTime)) {
          seekGlobalRef.current(details.seekTime);
        }
      });
    } catch {
      // Ignore unsupported MediaSession handlers
    }
    return () => {
      try {
        const ms = navigator.mediaSession;
        ms.setActionHandler('play', null);
        ms.setActionHandler('pause', null);
        ms.setActionHandler('seekbackward', null);
        ms.setActionHandler('seekforward', null);
        ms.setActionHandler('seekto', null);
        ms.metadata = null;
        ms.playbackState = 'none';
      } catch {
        // Ignore cleanup error
      }
    };
  }, [activeTest, controls.examTitle, isPlaying, safePlayAudio]);

  // Release decoded audio buffer & audio channel cleanly on segment change / retry / unmount
  useEffect(() => {
    const el = audioRef.current;
    if (el && effectiveSegmentSrc && el.getAttribute('src') !== effectiveSegmentSrc) {
      el.setAttribute('src', effectiveSegmentSrc);
      el.load();
    }
    return () => {
      releaseAudioChannel('exam_audio');
      stopMiniListeningQuestionAudio();
      if (el) {
        try {
          el.pause();
          el.removeAttribute('src');
          el.load();
        } catch {
          // Ignore cleanup error
        }
      }
    };
  }, [effectiveSegmentSrc]);

  const handleSeekGlobal = useCallback(
    (targetGlobalSec: number) => {
      activeClipRangeRef.current = null;
      const clamped = Math.max(0, Math.min(globalDurationSec, targetGlobalSec));
      if (!isMergedStream) {
        if (audioRef.current) {
          seekElementSafely(audioRef.current, clamped);
        }
        return;
      }
      const { segIdx: nextSeg, localSec } = resolveGlobalSeek(
        clamped,
        timeline.offsets,
        timeline.durations
      );
      if (nextSeg === safeSegIdx && audioRef.current) {
        seekElementSafely(audioRef.current, localSec);
      } else {
        pendingSeekSecRef.current = localSec;
        autoPlayNextRef.current = isPlaying;
        setLocalCurrentSec(localSec);
        setSegIdx(nextSeg);
      }
    },
    [
      globalDurationSec,
      isMergedStream,
      isPlaying,
      safeSegIdx,
      seekElementSafely,
      timeline.durations,
      timeline.offsets,
    ]
  );

  useEffect(() => {
    seekGlobalRef.current = handleSeekGlobal;
  }, [handleSeekGlobal]);

  if (!activeTest || !activeSegment) return null;

  const handleSwitchTest = (nextIdx: number) => {
    if (audioRef.current) audioRef.current.pause();
    releaseAudioChannel('exam_audio');
    autoPlayNextRef.current = false;
    pendingSeekSecRef.current = null;
    setAudioError(null);
    setPlaybackNotice(null);
    setRetryNonce(0);
    setTestIdx(nextIdx);
    setSegIdx(0);
    setIsPlaying(false);
    setIsBuffering(false);
    setLocalCurrentSec(0);
    setKnownDurations({});
  };

  const handleRetryAudio = () => {
    setAudioError(null);
    setPlaybackNotice(null);
    setIsBuffering(true);
    if (localCurrentSec > 0) {
      pendingSeekSecRef.current = localCurrentSec;
    }
    autoPlayNextRef.current = true;
    setRetryNonce((n) => n + 1);
  };

  const handleTogglePlay = () => {
    activeClipRangeRef.current = null;
    if (audioError) {
      handleRetryAudio();
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      setPlaybackNotice(null);
      if (pendingSeekSecRef.current !== null && el.readyState >= 1) {
        applyPendingSeekIfReady(el);
      }
      safePlayAudio(el);
    } else {
      el.pause();
    }
  };

  const pct = Math.min(100, Math.max(0, (globalCurrentSec / globalDurationSec) * 100));

  return (
    <div
      data-listening-bar="true"
      data-unified-audio="true"
      className="border-b px-2 sm:px-3 py-1.5 sm:py-2 flex flex-col gap-1.5 shrink-0"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--blue-soft)',
      }}
    >
      {/* Hidden primary & gapless next-segment preloader audio elements */}
      <audio
        ref={audioRef}
        key={`${activeSegment.url}#${retryNonce}`}
        playsInline
        preload="metadata"
        src={effectiveSegmentSrc}
        onLoadStart={() => setIsBuffering(true)}
        onCanPlay={(e) => {
          setIsBuffering(false);
          setAudioError(null);
          applyPendingSeekIfReady(e.currentTarget);
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => {
          setIsBuffering(false);
          setAudioError(null);
          setPlaybackNotice(null);
          setIsPlaying(true);
          claimAudioChannel('exam_audio', () => {
            audioRef.current?.pause();
          });
        }}
        onPause={() => {
          setIsPlaying(false);
          releaseAudioChannel('exam_audio');
        }}
        onError={() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setAudioError('Không tải được file nghe. Kiểm tra kết nối mạng rồi bấm Thử lại nhé.');
          releaseAudioChannel('exam_audio');
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          el.playbackRate = rate;
          el.muted = muted;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setKnownDurations((prev) =>
              prev[safeSegIdx] === el.duration ? prev : { ...prev, [safeSegIdx]: el.duration }
            );
          }
          applyPendingSeekIfReady(el);
        }}
        onTimeUpdate={(e) => {
          const cur = e.currentTarget.currentTime || 0;
          const globalSec = (timeline.offsets[safeSegIdx] || 0) + cur;
          setLocalCurrentSec(cur);
          const activeRange = activeClipRangeRef.current;
          if (activeRange && globalSec >= activeRange.endSec - 0.15) {
            if (loopActiveClipRef.current) {
              const targetStart = Math.max(0, activeRange.startSec);
              if (!isMergedStream) {
                seekElementSafely(e.currentTarget, targetStart);
              } else {
                const { segIdx: loopSeg, localSec: loopLocal } = resolveGlobalSeek(
                  targetStart,
                  timeline.offsets,
                  timeline.durations
                );
                if (loopSeg === safeSegIdx) {
                  seekElementSafely(e.currentTarget, loopLocal);
                } else {
                  pendingSeekSecRef.current = loopLocal;
                  autoPlayNextRef.current = true;
                  setLocalCurrentSec(loopLocal);
                  setSegIdx(loopSeg);
                }
              }
            } else {
              activeClipRangeRef.current = null;
              e.currentTarget.pause();
            }
          }
          controls.onAudioTimeUpdate?.({
            trackTitle: activeTest.label,
            currentSec: Math.floor(globalSec),
            durationSec: Math.floor(globalDurationSec),
            segmentUrl: activeSegment.url,
            testIndex: safeTestIdx,
          });
        }}
        onEnded={() => {
          if (safeSegIdx + 1 < segments.length) {
            autoPlayNextRef.current = true;
            pendingSeekSecRef.current = 0;
            setLocalCurrentSec(0);
            setSegIdx((i) => i + 1);
          } else {
            setIsPlaying(false);
            releaseAudioChannel('exam_audio');
          }
        }}
        className="hidden"
      />
      {nextSegment && (
        <audio
          key={`preload-${nextSegment.url}`}
          preload="auto"
          src={nextSegment.url}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              const nextIdx = safeSegIdx + 1;
              setKnownDurations((prev) => (prev[nextIdx] === d ? prev : { ...prev, [nextIdx]: d }));
            }
          }}
          className="hidden"
          aria-hidden="true"
        />
      )}

      <div className="flex items-center justify-between gap-1.5 sm:gap-2 w-full min-w-0 flex-nowrap overflow-x-auto">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 flex-nowrap">
          <span
            className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold shrink-0"
            style={{ color: 'var(--blue-text)' }}
            title={
              isMergedStream
                ? `Audio tổng gộp liền mạch (${activeTest.label})`
                : `Audio đề nghe (${activeTest.label})`
            }
          >
            <Headphones className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Audio</span>
          </span>

          {/* Only show Test selector when a book bundles multiple distinct full Tests (never per-question tracks!) */}
          {unifiedTests.length > 1 && (
            <select
              value={safeTestIdx}
              onChange={(e) => handleSwitchTest(Number(e.target.value))}
              aria-label="Chọn bài nghe theo Test"
              className="h-10 sm:h-8 max-w-[96px] sm:max-w-[118px] px-1.5 sm:px-2 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              {unifiedTests.map((t, i) => (
                <option key={t.id} value={i}>
                  {t.label}
                </option>
              ))}
            </select>
          )}

          {/* Primary Play/Pause tap target (>= 40x40 on Mobile, crisp 32x32 on Desktop) */}
          <button
            type="button"
            onClick={handleTogglePlay}
            data-testid="unified-audio-play"
            aria-label={isPlaying ? 'Tạm dừng Audio' : 'Phát Audio'}
            className="w-10 h-10 min-w-[40px] min-h-[40px] sm:w-8 sm:h-8 sm:min-w-0 sm:min-h-0 rounded-full flex items-center justify-center text-white shrink-0 cursor-pointer hover:opacity-90 shadow-xs"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {isBuffering && isPlaying ? (
              <Loader2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-current" />
            ) : (
              <Play className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-current ml-0.5" />
            )}
          </button>

          {/* Unified Single-Timeline Scrubber (Mobile shows -5s/+5s + tall touch scrubber — UX-201) */}
          <div
            className="flex items-center gap-1 sm:gap-1.5 flex-1 min-w-0 max-w-[680px] h-10 sm:h-8 px-1.5 sm:px-2 rounded-full border"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              data-testid="exam-audio-back-mobile"
              onClick={() => handleSeekGlobal(globalCurrentSec - 5)}
              aria-label="Lùi 5 giây"
              title="Lùi 5 giây"
              className="inline-flex sm:hidden min-w-[32px] min-h-[36px] items-center justify-center rounded-full hover:bg-black/5 cursor-pointer shrink-0 text-[10px] font-bold tabular-nums"
              style={{ color: 'var(--text2)' }}
            >
              -5s
            </button>
            <button
              type="button"
              onClick={() => handleSeekGlobal(globalCurrentSec - 10)}
              aria-label="Lùi 10 giây"
              title="Lùi 10 giây"
              className="hidden sm:inline-flex p-1 rounded-full hover:bg-black/5 cursor-pointer shrink-0"
              style={{ color: 'var(--text2)' }}
            >
              <RotateCcw className="w-3 h-3" />
            </button>

            <span
              className="text-[10.5px] sm:text-[11px] font-mono tabular-nums shrink-0 select-none"
              style={{ color: 'var(--text2)' }}
            >
              {formatAudioClock(globalCurrentSec)}
            </span>

            <div className="relative flex-1 min-w-[36px] flex items-center py-2">
              <input
                type="range"
                min={0}
                max={Math.max(1, Math.round(globalDurationSec))}
                value={Math.min(Math.round(globalDurationSec), Math.round(globalCurrentSec))}
                onChange={(e) => handleSeekGlobal(Number(e.target.value))}
                aria-label="Thanh thời gian Audio đề thi"
                className="w-full h-2.5 sm:h-1.5 rounded-full appearance-none cursor-pointer accent-[var(--accent)]"
                style={{
                  background: `linear-gradient(to right, var(--accent) ${pct}%, var(--bg3) ${pct}%)`,
                }}
              />
            </div>

            <span
              className="hidden xs:inline sm:inline text-[10.5px] sm:text-[11px] font-mono tabular-nums shrink-0 select-none"
              style={{ color: 'var(--text3)' }}
              title={isMergedStream ? 'Tổng thời lượng toàn bài nghe' : 'Thời lượng bài nghe'}
            >
              {formatAudioClock(globalDurationSec)}
            </span>

            <button
              type="button"
              data-testid="exam-audio-fwd-mobile"
              onClick={() => handleSeekGlobal(globalCurrentSec + 5)}
              aria-label="Tua tới 5 giây"
              title="Tua tới 5 giây"
              className="inline-flex sm:hidden min-w-[32px] min-h-[36px] items-center justify-center rounded-full hover:bg-black/5 cursor-pointer shrink-0 text-[10px] font-bold tabular-nums"
              style={{ color: 'var(--text2)' }}
            >
              +5s
            </button>
            <button
              type="button"
              onClick={() => handleSeekGlobal(globalCurrentSec + 10)}
              aria-label="Tua tới 10 giây"
              title="Tua tới 10 giây"
              className="hidden sm:inline-flex p-1 rounded-full hover:bg-black/5 cursor-pointer shrink-0"
              style={{ color: 'var(--text2)' }}
            >
              <RotateCw className="w-3 h-3" />
            </button>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
              className="hidden sm:inline-flex p-1 rounded-full hover:bg-black/5 cursor-pointer shrink-0"
              style={{ color: 'var(--text2)' }}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          <select
            value={rate}
            data-testid="exam-audio-speed-select"
            onChange={(e) => setRate(Number(e.target.value))}
            aria-label="Tốc độ phát Audio"
            title="Tốc độ phát Audio"
            className="min-w-[44px] min-h-[40px] h-10 sm:min-h-0 sm:h-8 px-1.5 rounded-lg border text-[11px] font-mono font-bold outline-none cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--blue-text)',
            }}
          >
            {[0.8, 1.0, 1.2].map((r) => (
              <option key={r} value={r}>
                {r.toFixed(1)}x
              </option>
            ))}
          </select>
        </div>

        {controls.mode !== 'mock' && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setLoopActiveClip((v) => !v)}
              data-testid="exam-audio-ab-loop"
              aria-pressed={loopActiveClip}
              aria-label={loopActiveClip ? 'Tắt lặp đoạn câu đang nghe' : 'Bật lặp đoạn câu đang nghe (A–B Loop)'}
              title={loopActiveClip ? 'Đang bật lặp đoạn câu (A–B Loop)' : 'Lặp lại đoạn câu khi bấm loa từng câu (A–B Loop)'}
              className="hidden sm:inline-flex items-center justify-center gap-1 px-2 h-8 rounded-lg border text-[11px] font-semibold hover:bg-[var(--card-hover)] transition-colors cursor-pointer shrink-0"
              style={{
                backgroundColor: loopActiveClip ? 'var(--blue)' : 'var(--card)',
                borderColor: loopActiveClip ? 'var(--blue)' : 'var(--border)',
                color: loopActiveClip ? '#fff' : 'var(--text2)',
              }}
            >
              <Repeat className="w-3 h-3 shrink-0" />
              <span className="hidden xl:inline">Lặp đoạn</span>
            </button>
            {!onToggleTranscript && controls.transcriptPdfUrl && (
              <a
                href={controls.transcriptPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 min-w-[40px] min-h-[40px] h-10 sm:min-w-0 sm:min-h-0 sm:h-8 rounded-lg border text-[11px] font-semibold hover:opacity-85 shrink-0"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--blue-text)',
                }}
                title="Mở file Transcript PDF"
              >
                <ExternalLink className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                <span>Script</span>
              </a>
            )}
            {controls.answerKeyPdfUrl && (
              <a
                href={controls.answerKeyPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1 px-2 h-8 rounded-lg border text-[11px] font-semibold hover:opacity-85 shrink-0"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--green-text)',
                }}
                title="Mở file Đáp án PDF"
              >
                <ExternalLink className="w-3 h-3" />
                Đáp án
              </a>
            )}
            {onToggleTranscript && (
              <button
                type="button"
                onClick={onToggleTranscript}
                className="inline-flex items-center justify-center gap-1 px-2 min-w-[40px] min-h-[40px] h-10 sm:min-w-0 sm:min-h-0 sm:h-8 rounded-lg border text-[11px] font-semibold hover:bg-[var(--card-hover)] transition-colors cursor-pointer shrink-0"
                style={{
                  backgroundColor: showTranscript ? 'var(--blue-soft)' : 'var(--card)',
                  borderColor: showTranscript ? 'var(--blue-border)' : 'var(--border)',
                  color: showTranscript ? 'var(--blue-text)' : 'var(--text2)',
                }}
                aria-label={showTranscript ? 'Ẩn Script đối chiếu' : 'Hiện Script đối chiếu'}
                title={showTranscript ? 'Ẩn Script đối chiếu' : 'Hiện Script đối chiếu'}
              >
                {showTranscript ? (
                  <EyeOff className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                ) : (
                  <Eye className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                )}
                <span>{showTranscript ? 'Ẩn' : 'Script'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {audioError && (
        <div
          role="alert"
          data-testid="listening-audio-error"
          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium"
          style={{
            borderColor: 'var(--red-border)',
            backgroundColor: 'var(--red-soft)',
            color: 'var(--red-text)',
          }}
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--red-text)' }} />
            <span>{audioError}</span>
          </span>
          <button
            type="button"
            data-testid="listening-audio-retry"
            onClick={handleRetryAudio}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold text-white shrink-0 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--red)' }}
          >
            <RotateCw className="w-3 h-3" />
            Thử lại
          </button>
        </div>
      )}

      {!audioError && playbackNotice && (
        <div
          role="status"
          data-testid="listening-audio-notice"
          className="w-full flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border text-[11px] font-medium"
          style={{
            borderColor: 'var(--blue-border)',
            backgroundColor: 'var(--blue-soft)',
            color: 'var(--blue-text)',
          }}
        >
          <span>{playbackNotice}</span>
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold text-white shrink-0 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Play className="w-3 h-3 fill-current" />
            Phát
          </button>
        </div>
      )}
    </div>
  );
}
