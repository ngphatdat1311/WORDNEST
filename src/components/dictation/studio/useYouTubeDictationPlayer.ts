'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { TranscriptSegment } from '@/types/wordnest';
import type { YTPlayer } from './dictation-studio-types';

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve, reject) => {
    let settled = false;
    let poll: ReturnType<typeof setInterval> | null = null;
    let injectedTag: HTMLScriptElement | null = null;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (poll) clearInterval(poll);
      injectedTag?.remove();
      ytApiPromise = null;
      reject(new Error('YouTube IFrame API load timeout'));
    }, 15000);

    const finishOk = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (poll) clearInterval(poll);
      resolve();
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="youtube.com/iframe_api"]'
    );
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevReady) prevReady();
      finishOk();
    };

    if (!existing) {
      const tag = document.createElement('script');
      injectedTag = tag;
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (poll) clearInterval(poll);
        tag.remove();
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube IFrame API'));
      };
      document.head.appendChild(tag);
    } else {
      poll = setInterval(() => {
        if (window.YT?.Player) {
          finishOk();
        }
      }, 150);
    }
  });
  return ytApiPromise;
}

export function useYouTubeDictationPlayer(params: {
  youtubeId?: string;
  audioUrl?: string;
  isAudioLesson: boolean;
  currentSeg: TranscriptSegment | undefined;
  completedNow: boolean;
  showToast: (message: string, type?: 'default' | 'success' | 'error') => void;
}) {
  const { youtubeId, audioUrl, isAudioLesson, currentSeg, completedNow, showToast } = params;

  const [autoLoop, setAutoLoop] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playerReady, setPlayerReady] = useState(isAudioLesson);

  const playerRef = useRef<YTPlayer | null>(null);
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const reactId = useId().replace(/:/g, '');
  const playerContainerId = `yt-player-${youtubeId || 'audio'}-${reactId}`;
  const loopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPlayingRef = useRef(false);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const clearLoopTimer = useCallback(() => {
    if (loopTimeoutRef.current) {
      clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
    }
  }, []);

  // Mount YouTube IFrame API Player into an imperatively created child div (safe for React reconciliation)
  useEffect(() => {
    if (isAudioLesson || !youtubeId) return;
    let mounted = true;
    const host = playerHostRef.current;

    loadYouTubeApi()
      .then(() => {
        if (!mounted || !window.YT?.Player || !host) return;
        host.innerHTML = '';
        const mountTarget = document.createElement('div');
        mountTarget.id = playerContainerId;
        mountTarget.className = 'w-full h-full';
        host.appendChild(mountTarget);

        playerRef.current = new window.YT.Player(mountTarget, {
          videoId: youtubeId,
          playerVars: {
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            cc_load_policy: 0,
            iv_load_policy: 3,
            controls: 1,
          },
          events: {
            onReady: (e) => {
              if (!mounted) return;
              setPlayerReady(true);
              e.target.setPlaybackRate(playbackRate);
            },
            onStateChange: (e) => {
              if (!mounted) return;
              const playing = e.data === (window.YT?.PlayerState?.PLAYING ?? 1);
              setIsPlaying(playing);
            },
          },
        });
      })
      .catch(() => {
        if (mounted) {
          showToast('Không tải được trình phát YouTube. Hãy kiểm tra mạng!', 'error');
        }
      });

    return () => {
      mounted = false;
      clearLoopTimer();
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore cleanup errors
      }
      playerRef.current = null;
      if (host) host.innerHTML = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId, isAudioLesson]);

  // Cancel queued loop replay immediately when user disables autoLoop
  useEffect(() => {
    if (!autoLoop) {
      clearLoopTimer();
    }
  }, [autoLoop, clearLoopTimer]);

  // Sync playback rate for both YouTube & HTML5 Audio
  useEffect(() => {
    if (isAudioLesson) {
      if (audioRef.current) audioRef.current.playbackRate = playbackRate;
      return;
    }
    if (playerReady && playerRef.current) {
      try {
        playerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // Ignore
      }
    }
  }, [playbackRate, playerReady, isAudioLesson, audioUrl]);

  const playSegment = useCallback(
    (seg?: TranscriptSegment) => {
      const target = seg || currentSeg;
      if (!target) return;
      clearLoopTimer();

      if (isAudioLesson) {
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = Math.max(0, target.start - 0.1);
        audio.play().catch(() => {});
        return;
      }

      if (!playerRef.current) return;
      try {
        playerRef.current.seekTo(Math.max(0, target.start - 0.15), true);
        playerRef.current.playVideo();
      } catch {
        // Ignore
      }
    },
    [currentSeg, isAudioLesson, clearLoopTimer]
  );

  const togglePlayPause = useCallback(() => {
    if (!currentSeg) return;
    if (isAudioLesson) {
      const audio = audioRef.current;
      if (!audio) return;
      if (!audio.paused) {
        clearLoopTimer();
        audio.pause();
      } else {
        if (
          audio.currentTime < currentSeg.start - 0.3 ||
          audio.currentTime >= currentSeg.end - 0.1
        ) {
          playSegment();
        } else {
          audio.play().catch(() => {});
        }
      }
      return;
    }

    if (!playerRef.current) return;
    if (isPlaying) {
      clearLoopTimer();
      playerRef.current.pauseVideo();
    } else {
      const ct = playerRef.current.getCurrentTime?.() ?? 0;
      if (ct < currentSeg.start - 0.3 || ct >= currentSeg.end - 0.1) {
        playSegment();
      } else {
        playerRef.current.playVideo();
      }
    }
  }, [isPlaying, currentSeg, playSegment, isAudioLesson, clearLoopTimer]);

  const rewindTwoSeconds = useCallback(() => {
    if (!currentSeg) return;
    if (isAudioLesson) {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = Math.max(0, currentSeg.start - 0.1, audio.currentTime - 2);
      audio.play().catch(() => {});
      return;
    }
    if (!playerRef.current) return;
    const ct = playerRef.current.getCurrentTime?.() ?? currentSeg.start;
    playerRef.current.seekTo(Math.max(0, currentSeg.start - 0.15, ct - 2), true);
    playerRef.current.playVideo();
  }, [currentSeg, isAudioLesson]);

  // Clear pending auto-loop timer whenever segment/lesson changes or studio unmounts
  useEffect(() => {
    return () => {
      clearLoopTimer();
    };
  }, [currentSeg, autoLoop, completedNow, clearLoopTimer]);

  // Precision segment boundary monitor: runs 60ms poll ONLY while actively playing
  useEffect(() => {
    if (!playerReady || !currentSeg || !isPlaying) return;
    const interval = setInterval(() => {
      if (!isPlayingRef.current) return;
      const t = isAudioLesson
        ? audioRef.current?.currentTime ?? 0
        : playerRef.current?.getCurrentTime?.() ?? 0;

      if (t >= currentSeg.end + 0.15) {
        isPlayingRef.current = false;
        setIsPlaying(false);
        if (isAudioLesson) audioRef.current?.pause();
        else playerRef.current?.pauseVideo();

        if (autoLoop && !completedNow) {
          clearLoopTimer();
          loopTimeoutRef.current = setTimeout(() => {
            loopTimeoutRef.current = null;
            playSegment(currentSeg);
          }, 950);
        }
      }
    }, 60);
    return () => {
      clearInterval(interval);
    };
  }, [
    playerReady,
    currentSeg,
    isPlaying,
    autoLoop,
    completedNow,
    playSegment,
    isAudioLesson,
    clearLoopTimer,
  ]);

  return {
    playerHostRef,
    audioRef,
    autoLoop,
    setAutoLoop,
    playbackRate,
    setPlaybackRate,
    isPlaying,
    setIsPlaying,
    playerReady,
    playSegment,
    togglePlayPause,
    rewindTwoSeconds,
    clearLoopTimer,
  };
}
