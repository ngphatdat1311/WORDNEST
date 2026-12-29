'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Mic, Play, Repeat, Sparkles, Square, Volume2 } from 'lucide-react';
import { BilingualVoicePlayer, stripSpeechMarkup } from '@/lib/bilingual-speech';
import { combineAbortSignals, createTimeoutAbortSignal } from '@/lib/abort-signal';
import { evaluateShadowing } from '@/lib/dictation-engine';
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import { DEFAULT_TUTOR_VOICE_ID } from '@/lib/tutor-voices';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  WordNestSpeechRecognitionCtor,
  WordNestSpeechRecognitionInstance,
} from '@/types/window';

type SpeechRecognitionLike = WordNestSpeechRecognitionInstance;
type SpeechRecognitionCtor = WordNestSpeechRecognitionCtor;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  // Electron Chromium lacks Google Speech API keys and throws 'network' errors,
  // so skip Web Speech API in Desktop mode and rely cleanly on Record & Compare.
  if (window.wordnestDesktop?.isDesktop) return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

interface ShadowingPanelProps {
  targetText: string;
  segmentDurationMs?: number;
  onReplayAudio: () => void;
  /** Play real segment audio slowed to 0.8x instead of robotic Web Speech TTS (UX-404) */
  onReplayAudioSlow?: () => void;
}

interface ShadowingAiCoachFeedback {
  score: number;
  heardTranscript?: string;
  mentorReplyVi: string;
  fixPoints?: string[];
}

export function ShadowingPanel({
  targetText,
  segmentDurationMs,
  onReplayAudio,
  onReplayAudioSlow,
}: ShadowingPanelProps) {
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const teacherSettings = useWordNestStore((s) => s.teacherSettings);

  const [recording, setRecording] = useState(false);
  const [recordedForText, setRecordedForText] = useState('');
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedDurationSec, setRecordedDurationSec] = useState(0);
  const [playingBack, setPlayingBack] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [spoken, setSpoken] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [aiCoaching, setAiCoaching] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<ShadowingAiCoachFeedback | null>(null);
  const [coachSpeaking, setCoachSpeaking] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedBlobRef = useRef<Blob | null>(null);
  const voicePlayerRef = useRef<BilingualVoicePlayer | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const recIdRef = useRef(0);
  const recStartRef = useRef<number>(0);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const meterAudioCtxRef = useRef<AudioContext | null>(null);
  const compareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordedUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const startingRef = useRef(false);
  const sessionTokenRef = useRef(0);
  const chimePlayedRef = useRef(false);
  const playingBackRef = useRef(false);

  const canRecord = useMemo(() => isMediaRecorderSupported(), []);
  const canSpeechScore = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  const activeRecordedUrl = recordedForText === targetText ? recordedUrl : null;
  const activeSpoken = recordedForText === targetText ? spoken : '';

  const evaluation = useMemo(
    () => (activeSpoken.trim() ? evaluateShadowing(targetText, activeSpoken) : null),
    [targetText, activeSpoken]
  );

  const cleanupMeter = useCallback(() => {
    if (analyserRafRef.current !== null) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (meterAudioCtxRef.current) {
      meterAudioCtxRef.current.close().catch(() => {});
      meterAudioCtxRef.current = null;
    }
    if (mountedRef.current) setMicLevel(0);
  }, []);

  const releaseMediaStream = useCallback((stream?: MediaStream | null) => {
    const target = stream ?? mediaStreamRef.current;
    if (!target) return;
    target.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
    if (mediaStreamRef.current === target) {
      mediaStreamRef.current = null;
    }
  }, []);

  const stopRecordingHardware = useCallback(
    (abortSpeech = false) => {
      sessionTokenRef.current += 1;
      startingRef.current = false;

      if (speechRecRef.current) {
        const rec = speechRecRef.current;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try {
          if (abortSpeech && typeof rec.abort === 'function') rec.abort();
          else rec.stop();
        } catch {
          // ignore
        }
        speechRecRef.current = null;
      }

      const activeRecorder = mediaRecorderRef.current;
      mediaRecorderRef.current = null;

      if (activeRecorder && activeRecorder.state !== 'inactive') {
        const streamToRelease = mediaStreamRef.current;
        if (stopFallbackTimerRef.current) {
          clearTimeout(stopFallbackTimerRef.current);
        }
        // Let MediaRecorder flush its final audio chunks before stopping mic tracks inside recorder.onstop
        // (stopping tracks early truncates audio / creates empty blobs on Safari/WebKit/iOS).
        stopFallbackTimerRef.current = setTimeout(() => {
          stopFallbackTimerRef.current = null;
          releaseMediaStream(streamToRelease);
        }, 2000);
        try {
          activeRecorder.stop();
        } catch {
          if (stopFallbackTimerRef.current) {
            clearTimeout(stopFallbackTimerRef.current);
            stopFallbackTimerRef.current = null;
          }
          releaseMediaStream(streamToRelease);
        }
      } else {
        releaseMediaStream();
      }

      cleanupMeter();
      if (mountedRef.current) setRecording(false);
    },
    [cleanupMeter, releaseMediaStream]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopRecordingHardware(true);
      if (compareTimerRef.current) clearTimeout(compareTimerRef.current);
      playbackAudioRef.current?.pause();
      playingBackRef.current = false;
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = null;
      }
    };
  }, [stopRecordingHardware]);

  const startLiveMeter = (stream: MediaStream) => {
    let ctx: AudioContext | null = null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      meterAudioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastUiUpdate = 0;

      const tick = (now: number) => {
        if (!mountedRef.current) return;
        // Throttle React meter updates to ~15fps instead of 60fps full component re-renders
        if (now - lastUiUpdate >= 66) {
          lastUiUpdate = now;
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sum += norm * norm;
          }
          const rms = Math.sqrt(sum / data.length);
          setMicLevel(Math.min(1, rms * 4.5));
        }
        analyserRafRef.current = requestAnimationFrame(tick);
      };
      analyserRafRef.current = requestAnimationFrame(tick);
    } catch {
      if (ctx) {
        ctx.close().catch(() => {});
        if (meterAudioCtxRef.current === ctx) {
          meterAudioCtxRef.current = null;
        }
      }
    }
  };

  const toggleRecording = async () => {
    if (recording || startingRef.current) {
      stopRecordingHardware(false);
      return;
    }

    if (!canRecord && !canSpeechScore) {
      setErrorMsg('Thiết bị hoặc trình duyệt hiện tại chưa hỗ trợ ghi âm Microphone.');
      return;
    }

    if (compareTimerRef.current) {
      clearTimeout(compareTimerRef.current);
      compareTimerRef.current = null;
    }

    startingRef.current = true;
    const myToken = ++sessionTokenRef.current;
    chimePlayedRef.current = false;

    setErrorMsg('');
    setRecordedForText(targetText);
    setSpoken('');
    playbackAudioRef.current?.pause();
    playingBackRef.current = false;
    setPlayingBack(false);

    // 1. Start MediaRecorder (universal Record & Compare on Electron + all browsers)
    if (canRecord) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Guard against unmount or cancellation while getUserMedia permission prompt was pending!
        if (!mountedRef.current || sessionTokenRef.current !== myToken) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        mediaStreamRef.current = stream;
        const localChunks: Blob[] = [];
        const myRecId = ++recIdRef.current;
        const myStartedAt = Date.now();
        recStartRef.current = myStartedAt;

        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            localChunks.push(ev.data);
          }
        };

        recorder.onstop = () => {
          if (stopFallbackTimerRef.current) {
            clearTimeout(stopFallbackTimerRef.current);
            stopFallbackTimerRef.current = null;
          }
          if (mediaRecorderRef.current === recorder) {
            mediaRecorderRef.current = null;
          }
          // Stop microphone tracks only after MediaRecorder finishes flushing audio data
          releaseMediaStream(stream);
          if (!mountedRef.current || recIdRef.current !== myRecId) return;
          const blob = new Blob(localChunks, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size > 0) {
            recordedBlobRef.current = blob;
            setAiFeedback(null);
            if (recordedUrlRef.current) {
              URL.revokeObjectURL(recordedUrlRef.current);
            }
            const nextUrl = URL.createObjectURL(blob);
            recordedUrlRef.current = nextUrl;
            setRecordedUrl(nextUrl);
            setRecordedDurationSec(
              Math.max(0.5, Number(((Date.now() - myStartedAt) / 1000).toFixed(1)))
            );
          }
        };

        recorder.onerror = () => {
          if (stopFallbackTimerRef.current) {
            clearTimeout(stopFallbackTimerRef.current);
            stopFallbackTimerRef.current = null;
          }
          if (mediaRecorderRef.current === recorder) {
            mediaRecorderRef.current = null;
          }
          releaseMediaStream(stream);
          cleanupMeter();
          if (mountedRef.current) {
            setRecording(false);
            setErrorMsg('Không thể hoàn tất ghi âm trên thiết bị. Vui lòng thử lại.');
          }
        };

        recorder.start();
        startLiveMeter(stream);
      } catch {
        startingRef.current = false;
        if (mountedRef.current) {
          setErrorMsg('Không thể mở Microphone. Hãy kiểm tra quyền truy cập micro của hệ thống/trình duyệt.');
        }
        stopRecordingHardware(true);
        return;
      }
    }

    if (!mountedRef.current || sessionTokenRef.current !== myToken) {
      startingRef.current = false;
      return;
    }

    // 2. Optionally run Web Speech API word-match scoring in parallel (Chrome/Safari Web)
    const SpeechCtor = getSpeechRecognitionCtor();
    if (SpeechCtor) {
      try {
        const rec = new SpeechCtor();
        rec.lang = 'en-US';
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (e) => {
          if (!mountedRef.current || sessionTokenRef.current !== myToken) return;
          let full = '';
          let isFinal = false;
          for (let i = 0; i < e.results.length; i++) {
            full += e.results[i][0].transcript + ' ';
            if (e.results[i].isFinal) isFinal = true;
          }
          const trimmed = full.trim();
          setSpoken(trimmed);
          if (isFinal && trimmed && !chimePlayedRef.current) {
            const res = evaluateShadowing(targetText, trimmed);
            if (res.score >= 80) {
              chimePlayedRef.current = true;
              playChime('success');
              vibrateLight(18);
            }
          }
        };
        rec.onerror = () => {
          // Silently degrade to Record & Compare if browser speech cloud is unavailable
          if (!canRecord && mountedRef.current) {
            setRecording(false);
          }
        };
        rec.onend = () => {
          if (!canRecord && mountedRef.current) {
            setRecording(false);
          }
        };
        rec.start();
        speechRecRef.current = rec;
      } catch {
        // Silent fallback to Record & Compare
      }
    }

    startingRef.current = false;
    if (mountedRef.current) {
      setRecording(true);
      vibrateLight(12);
    }
  };

  const startSelfPlayback = useCallback(() => {
    if (!activeRecordedUrl) return;
    playbackAudioRef.current?.pause();
    const audio = new Audio(activeRecordedUrl);
    playbackAudioRef.current = audio;
    audio.onended = () => {
      playingBackRef.current = false;
      if (mountedRef.current) setPlayingBack(false);
    };
    audio.onerror = () => {
      playingBackRef.current = false;
      if (mountedRef.current) setPlayingBack(false);
    };
    playingBackRef.current = true;
    setPlayingBack(true);
    audio.play().catch(() => {
      playingBackRef.current = false;
      if (mountedRef.current) setPlayingBack(false);
    });
  }, [activeRecordedUrl]);

  const cancelCompareAndPlayback = useCallback(() => {
    if (compareTimerRef.current) {
      clearTimeout(compareTimerRef.current);
      compareTimerRef.current = null;
    }
    if (playbackAudioRef.current) {
      playbackAudioRef.current.pause();
    }
    playingBackRef.current = false;
    setPlayingBack(false);
  }, []);

  const playSelfRecording = useCallback(() => {
    if (!activeRecordedUrl) return;
    if (compareTimerRef.current) {
      clearTimeout(compareTimerRef.current);
      compareTimerRef.current = null;
    }
    if (playingBackRef.current && playbackAudioRef.current) {
      playbackAudioRef.current.pause();
      playingBackRef.current = false;
      setPlayingBack(false);
      return;
    }
    startSelfPlayback();
  }, [activeRecordedUrl, startSelfPlayback]);

  useEffect(() => {
    const player = new BilingualVoicePlayer();
    voicePlayerRef.current = player;
    return () => {
      player.dispose();
      aiAbortRef.current?.abort();
    };
  }, []);

  const handleAskAiPronunciationCoach = async () => {
    const blob = recordedBlobRef.current;
    if (!blob || blob.size < 300) return;
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiCoaching(true);
    setErrorMsg('');
    voicePlayerRef.current?.stop();

    const timeoutAbort = createTimeoutAbortSignal(24_000);
    const combinedAbort = combineAbortSignals([controller.signal, timeoutAbort.signal]);

    try {
      const headers: Record<string, string> = {};
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '');
      if (cleanKey) headers['x-gemini-key'] = cleanKey;

      const form = new FormData();
      form.append('mode', 'shadowing_coach');
      form.append('meta', JSON.stringify({ targetSentence: targetText }));
      const ext = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm';
      form.append('audio', blob, `shadowing.${ext}`);

      const res = await fetch('/api/tutor-companion', {
        method: 'POST',
        headers,
        body: form,
        signal: combinedAbort.signal,
      });
      const data = (await res.json().catch(() => null)) as (ShadowingAiCoachFeedback & { error?: string }) | null;
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok || !data?.mentorReplyVi) {
        setErrorMsg(data?.error || 'Chưa thể chấm phát âm AI lúc này.');
        return;
      }
      setAiFeedback(data);
      // Teacher TTS disabled per AGENTS.md (text-only coaching feedback)
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      if (mountedRef.current) setErrorMsg('Lỗi kết nối khi gửi audio cho Cô My.');
    } finally {
      timeoutAbort.cleanup();
      combinedAbort.cleanup();
      if (mountedRef.current && aiAbortRef.current === controller) {
        aiAbortRef.current = null;
        setAiCoaching(false);
      }
    }
  };

  const handleCompareWithNative = () => {
    if (!activeRecordedUrl) return;
    if (compareTimerRef.current) clearTimeout(compareTimerRef.current);
    playbackAudioRef.current?.pause();
    playingBackRef.current = false;
    setPlayingBack(false);
    onReplayAudio();
    // Use real segmentDurationMs (adjusted for playbackRate) + small buffer instead of blind guess
    const waitMs =
      typeof segmentDurationMs === 'number' && Number.isFinite(segmentDurationMs) && segmentDurationMs >= 800
        ? Math.min(18_000, Math.round(segmentDurationMs + 450))
        : Math.min(7500, Math.max(2200, targetText.split(/\s+/).length * 360));
    compareTimerRef.current = setTimeout(() => {
      compareTimerRef.current = null;
      if (mountedRef.current) startSelfPlayback();
    }, waitMs);
  };

  const meterBars = [0.25, 0.45, 0.7, 0.95, 1, 0.85, 0.65, 0.9, 0.75, 0.5, 0.35, 0.2];

  const currentStep: 1 | 2 | 3 = recording ? 2 : activeRecordedUrl || evaluation ? 3 : 1;

  return (
    <div
      data-testid="shadowing-panel"
      className="rounded-2xl p-4 border space-y-3"
      style={{
        backgroundColor: 'var(--bg)',
        borderColor: recording ? 'var(--red)' : 'var(--border)',
      }}
    >
      {/* Header + 3-Step Rhythm Guide */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="text-xs font-semibold inline-flex items-center gap-1.5"
              style={{ color: 'var(--accent-text)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Luyện Nói Nhại (Shadowing)
            </span>
            {evaluation && (
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-full tabular-nums"
                style={{
                  backgroundColor:
                    evaluation.score >= 80
                      ? 'var(--green-soft)'
                      : evaluation.score >= 50
                        ? 'var(--gold-soft)'
                        : 'var(--red-soft)',
                  color:
                    evaluation.score >= 80
                      ? 'var(--green)'
                      : evaluation.score >= 50
                        ? 'var(--gold)'
                        : 'var(--red)',
                }}
              >
                {evaluation.score}% ({evaluation.matchedCount}/{evaluation.totalCount} từ)
              </span>
            )}
          </div>
        </div>

        {/* 3-Step Rhythm Indicator */}
        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          {[
            { step: 1 as const, label: '1. Nghe mẫu', shortLabel: '1. Nghe mẫu' },
            { step: 2 as const, label: '2. Nói theo', shortLabel: '2. Nói theo' },
            { step: 3 as const, label: '3. So sánh & Sửa', shortLabel: '3. So sánh' },
          ].map((item) => {
            const active = currentStep === item.step;
            const done = currentStep > item.step;
            return (
              <div
                key={item.step}
                className="rounded-lg px-2 py-1 text-center font-medium border truncate"
                style={{
                  backgroundColor: active
                    ? 'var(--accent-soft)'
                    : done
                      ? 'var(--green-soft)'
                      : 'var(--card)',
                  borderColor: active
                    ? 'var(--accent)'
                    : done
                      ? 'rgba(22,163,74,0.35)'
                      : 'var(--border)',
                  color: active ? 'var(--accent-text)' : done ? 'var(--green-text)' : 'var(--text3)',
                }}
              >
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sm:hidden">{item.shortLabel}</span>
              </div>
            );
          })}
        </div>

        {/* Mobile-friendly Primary Controls */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              cancelCompareAndPlayback();
              onReplayAudio();
            }}
            className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>Nghe mẫu</span>
          </button>

          <button
            type="button"
            data-testid="shadowing-slow-audio-btn"
            onClick={() => {
              cancelCompareAndPlayback();
              if (onReplayAudioSlow) {
                onReplayAudioSlow();
              } else {
                speakEnglish(targetText, 0.78);
              }
            }}
            className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text2)',
            }}
            title="Phát chậm 0.8x bằng giọng gốc để nghe rõ nối âm"
          >
            Nghe chậm 0.8x
          </button>

          <button
            type="button"
            data-testid="shadowing-record-btn"
            disabled={!canRecord && !canSpeechScore}
            onClick={toggleRecording}
            className={`col-span-2 sm:col-span-1 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 transition-all ${
              recording ? 'animate-pulse' : ''
            }`}
            style={{ backgroundColor: recording ? 'var(--red)' : 'var(--accent)' }}
          >
            {recording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" /> Dừng ghi âm
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" /> Ghi âm nói theo
              </>
            )}
          </button>
        </div>
      </div>

      {/* Clear explanation on Desktop Electron / browsers without Web Speech scoring (UX-404) */}
      {!canSpeechScore && canRecord && !activeRecordedUrl && (
        <div
          data-testid="shadowing-electron-notice"
          className="rounded-xl px-3 py-2 border text-[11px] leading-snug"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            color: 'var(--text3)',
          }}
        >
          Chế độ thu âm chuẩn trên ứng dụng máy tính: bấm <strong>Ghi âm nói theo</strong> → <strong>Dừng</strong> để nghe so sánh trực tiếp hoặc gửi <strong>Cô My chấm phát âm</strong>.
        </div>
      )}

      {/* Live Audio Level Equalizer while Recording */}
      {recording && (
        <div
          className="rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--red-border)' }}
        >
          <span className="text-xs font-medium flex items-center gap-2" style={{ color: 'var(--red-text)' }}>
            <span className="w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: 'var(--red)' }} />
            Đang thu âm giọng nói của bạn... Đọc to theo câu mẫu rồi bấm Dừng!
          </span>
          <div className="flex items-end gap-0.5 h-5 shrink-0" aria-hidden="true">
            {meterBars.map((weight, i) => {
              const heightPct = Math.max(18, Math.round(micLevel * weight * 100));
              return (
                <span
                  key={i}
                  className="w-1 rounded-full transition-all duration-75"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: 'var(--red)',
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Playback & Side-by-Side Comparison Controls (Works 100% on Electron & All Browsers!) */}
      {activeRecordedUrl && !recording && (
        <div
          className="rounded-xl px-3.5 py-3 border space-y-2.5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="text-xs" style={{ color: 'var(--text2)' }}>
            Bản ghi âm của bạn ({recordedDurationSec}s) — nghe lại để kiểm tra ngữ điệu &amp; phát âm đuôi:
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={playSelfRecording}
              className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: playingBack ? 'var(--red)' : 'var(--green)' }}
            >
              {playingBack ? (
                <>
                  <Square className="w-3 h-3 fill-current" /> Dừng nghe
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" /> Nghe giọng mình
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleCompareWithNative}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border2)',
                color: 'var(--accent-text)',
              }}
              title="Phát giọng mẫu trước rồi tự động phát giọng của bạn ngay sau đó"
            >
              <Repeat className="w-3.5 h-3.5" />
              So sánh (Mẫu → Bạn)
            </button>
            <button
              type="button"
              disabled={aiCoaching}
              onClick={() => void handleAskAiPronunciationCoach()}
              className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
              title="Gửi file thu âm thật cho Cô My nghe & chấm phát âm, nối âm, âm cuối"
            >
              {aiCoaching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {aiCoaching ? 'Cô đang nghe...' : 'Cô My chấm phát âm'}
            </button>
          </div>
        </div>
      )}

      {aiFeedback && (
        <div
          className="rounded-xl px-3.5 py-3 border space-y-2 text-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--zone-border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold inline-flex items-center gap-1.5" style={{ color: 'var(--accent-text)' }}>
              <Sparkles className="w-3.5 h-3.5" />
              Cô My chấm phát âm: {aiFeedback.score}/100
            </span>
            <button
              type="button"
              onClick={() => {
                if (coachSpeaking) {
                  voicePlayerRef.current?.stop();
                  setCoachSpeaking(false);
                } else {
                  void voicePlayerRef.current?.speak(aiFeedback.mentorReplyVi, {
                    persona: 'mai',
                    voiceId: teacherSettings.voiceId || 'hoaimy_vi',
                    vieneuVoice: teacherSettings.tutorVoiceId || teacherSettings.vieneuVoice || DEFAULT_TUTOR_VOICE_ID,
                    rate: teacherSettings.voiceRate,
                    onSpeakingChange: (s) => {
                      if (mountedRef.current) setCoachSpeaking(s);
                    },
                  });
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              {coachSpeaking ? (
                <Square className="w-3 h-3 fill-current" style={{ color: '#DC2626' }} />
              ) : (
                <Volume2 className="w-3 h-3" style={{ color: 'var(--teal-text)' }} />
              )}
              {coachSpeaking ? 'Dừng' : 'Nghe nhận xét'}
            </button>
          </div>
          <p className="leading-relaxed" style={{ color: 'var(--text)' }}>
            {stripSpeechMarkup(aiFeedback.mentorReplyVi)}
          </p>
          {aiFeedback.fixPoints && aiFeedback.fixPoints.length > 0 && (
            <ul className="list-disc pl-4 space-y-0.5 text-[11px]" style={{ color: 'var(--text2)' }}>
              {aiFeedback.fixPoints.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {errorMsg && (
        <p className="text-xs" style={{ color: 'var(--red-text)' }}>
          {errorMsg}
        </p>
      )}

      {evaluation && (
        <div
          className="rounded-xl p-3 border space-y-2.5"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--text3)' }}>
            <span>Kết quả so khớp từng từ (bấm vào từ đỏ để nghe đọc chậm):</span>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--green)' }} />
                Khớp chuẩn
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--red)' }} />
                Thiếu / chưa rõ
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {evaluation.words.map((w, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => speakEnglish(w.token.raw, 0.8)}
                title={`Nghe phát âm chậm "${w.token.raw}"`}
                className={`font-serif-display text-sm sm:text-base px-2 py-1 rounded-lg font-medium cursor-pointer transition-opacity hover:opacity-80 ${
                  w.matched ? '' : 'underline decoration-wavy underline-offset-4'
                }`}
                style={{
                  backgroundColor: w.matched ? 'var(--green-soft)' : 'var(--red-soft)',
                  color: w.matched ? 'var(--green)' : 'var(--red)',
                }}
              >
                {w.token.raw}
              </button>
            ))}
          </div>
          <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
            Nhận diện lời nói: &ldquo;{activeSpoken}&rdquo;
          </p>
        </div>
      )}
    </div>
  );
}
