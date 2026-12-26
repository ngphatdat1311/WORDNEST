'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BellOff,
  Check,
  GraduationCap,
  Hand,
  Lightbulb,
  Loader2,
  PenTool,
  Play,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { claimAudioChannel, releaseAudioChannel } from '@/lib/audio-coordinator';
import { TEACHER_PERSONAS } from '@/lib/teacher-defaults';
import {
  DEFAULT_TUTOR_VOICE_ID,
  TUTOR_VOICE_PRESETS,
  TUTOR_VOICE_SAMPLE_SCRIPT,
} from '@/lib/tutor-voices';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  CompanionLevel,
  PedagogyStyle,
  ProactiveFrequency,
  TeacherSettings,
} from '@/types/exam';
import { EducatorPortraitSvg } from './TeacherAvatar';

interface TeacherControlPanelProps {
  open: boolean;
  settings: TeacherSettings;
  onChange: (patch: Partial<TeacherSettings>) => void;
  onClose: () => void;
}

const COMPANION_LEVELS: Array<{
  id: CompanionLevel;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'silent',
    title: 'Im lặng tuyệt đối',
    desc: 'Thu gọn cô My vào nút tròn góc dưới phải, không tự nhắn gợi ý — tập trung 100% như phòng thi.',
    icon: BellOff,
  },
  {
    id: 'on_demand',
    title: 'Chỉ trả lời khi em hỏi',
    desc: 'Cô My ngồi yên quan sát bàn học, chỉ gạch đề & giải thích chi tiết khi bạn bấm mở ô chat hỏi.',
    icon: Hand,
  },
  {
    id: 'gentle',
    title: 'Nhắc nhẹ tinh tế (Khuyên dùng)',
    desc: 'Nhắc ngắn chiến thuật khi chuyển dạng bài hoặc phân vân lâu, không làm gián đoạn mạch đọc.',
    icon: Lightbulb,
  },
  {
    id: 'active',
    title: 'Kèm sát 1-1 xuyên suốt',
    desc: 'Đồng hành từng câu: tự cảnh báo bẫy, đánh dấu trên PDF/Word & chữa ngay sau khi chọn đáp án.',
    icon: GraduationCap,
  },
];

export function TeacherControlPanel({
  open,
  settings,
  onChange,
  onClose,
}: TeacherControlPanelProps) {
  const geminiApiKey = useWordNestStore((s) => s.cloudSync.geminiApiKey);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const sampleAudioRef = useRef<HTMLAudioElement | null>(null);
  const sampleUrlRef = useRef<string | null>(null);
  const auditionAbortRef = useRef<AbortController | null>(null);
  const auditionSessionRef = useRef(0);
  const mountedRef = useRef(true);
  const [samplingVoiceId, setSamplingVoiceId] = useState<string | null>(null);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [auditionError, setAuditionError] = useState<string | null>(null);
  useDialogA11y(open, dialogRef);

  const cleanupSampleAudioOnly = useCallback(() => {
    auditionSessionRef.current += 1;
    auditionAbortRef.current?.abort();
    auditionAbortRef.current = null;
    if (sampleAudioRef.current) {
      try {
        sampleAudioRef.current.onended = null;
        sampleAudioRef.current.onerror = null;
        sampleAudioRef.current.pause();
      } catch {
        // ignore
      }
      sampleAudioRef.current = null;
    }
    if (sampleUrlRef.current) {
      try {
        URL.revokeObjectURL(sampleUrlRef.current);
      } catch {
        // ignore
      }
      sampleUrlRef.current = null;
    }
    releaseAudioChannel('tutor_voice');
  }, []);

  const stopSample = useCallback(() => {
    cleanupSampleAudioOnly();
    if (mountedRef.current) {
      setSamplingVoiceId(null);
      setPlayingVoiceId(null);
    }
  }, [cleanupSampleAudioOnly]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupSampleAudioOnly();
    };
  }, [cleanupSampleAudioOnly]);

  useEffect(() => {
    if (!open) {
      stopSample();
    }
    return () => cleanupSampleAudioOnly();
  }, [open, stopSample, cleanupSampleAudioOnly]);

  const handleAuditionVoice = async (voiceId: string) => {
    if (playingVoiceId === voiceId || samplingVoiceId === voiceId) {
      stopSample();
      return;
    }
    stopSample();
    setAuditionError(null);
    const sessionId = ++auditionSessionRef.current;
    const controller = new AbortController();
    auditionAbortRef.current = controller;
    setSamplingVoiceId(voiceId);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const cleanKey = (geminiApiKey || '').replace(/[^\x21-\x7E]/g, '').trim();
      if (cleanKey) headers['x-gemini-key'] = cleanKey;
      const res = await fetch('/api/tutor-tts', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          text: TUTOR_VOICE_SAMPLE_SCRIPT,
          voiceId,
          rate: settings.voiceRate || 1.0,
          preview: true,
        }),
      });
      if (!mountedRef.current || controller.signal.aborted || auditionSessionRef.current !== sessionId) {
        return;
      }
      if (!res.ok) {
        setSamplingVoiceId(null);
        const errPayload = (await res.json().catch(() => null)) as { error?: string } | null;
        setAuditionError(
          errPayload?.error || 'Chưa phát được giọng mẫu lúc này. Bạn thử bấm lại sau vài giây nhé.'
        );
        return;
      }
      const ttsProvider = res.headers.get('X-WordNest-TTS-Provider') || '';
      const blob = await res.blob();
      if (!mountedRef.current || controller.signal.aborted || auditionSessionRef.current !== sessionId) {
        return;
      }
      const url = URL.createObjectURL(blob);
      if (!mountedRef.current || controller.signal.aborted || auditionSessionRef.current !== sessionId) {
        URL.revokeObjectURL(url);
        return;
      }
      if (sampleUrlRef.current) {
        URL.revokeObjectURL(sampleUrlRef.current);
      }
      sampleUrlRef.current = url;
      const audio = new Audio(url);
      if (ttsProvider === 'gemini-tts') {
        audio.playbackRate = Math.max(0.85, Math.min(1.25, settings.voiceRate || 1.0));
      }
      sampleAudioRef.current = audio;
      claimAudioChannel('tutor_voice', () => {
        if (auditionSessionRef.current === sessionId) {
          stopSample();
        }
      });
      setSamplingVoiceId(null);
      setPlayingVoiceId(voiceId);
      const finishAudition = () => {
        if (sampleUrlRef.current === url) {
          URL.revokeObjectURL(url);
          sampleUrlRef.current = null;
        } else {
          URL.revokeObjectURL(url);
        }
        if (sampleAudioRef.current === audio) {
          sampleAudioRef.current = null;
        }
        if (auditionSessionRef.current === sessionId) {
          releaseAudioChannel('tutor_voice');
          if (mountedRef.current) {
            setSamplingVoiceId(null);
            setPlayingVoiceId(null);
          }
        }
      };
      audio.onended = finishAudition;
      audio.onerror = finishAudition;
      await audio.play();
    } catch (err) {
      if (
        controller.signal.aborted ||
        auditionSessionRef.current !== sessionId ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return;
      }
      stopSample();
    } finally {
      if (auditionAbortRef.current === controller) {
        auditionAbortRef.current = null;
      }
    }
  };

  const activeVoiceId = settings.tutorVoiceId || DEFAULT_TUTOR_VOICE_ID;

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt Giáo viên AI"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-3xl border shadow-2xl"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div
          className="px-6 py-4 border-b flex items-center justify-between sticky top-0 z-10"
          style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-3">
            <EducatorPortraitSvg persona="minh" emotion="encouraging" mouthLevel={0} size={42} />
            <div>
              <h2 className="font-serif-display text-lg font-semibold">
                Cài đặt {TEACHER_PERSONAS.minh.name} · Kèm 1-1
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                Giảng kèm 1-1 ngay trên đề · Giọng nói tự nhiên riêng biệt với bảng ghi chat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt giáo viên"
            className="p-2 rounded-xl hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* 1. 4-Level Companion Control */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
              1. Mức độ chủ động của Cô My trong lúc làm bài
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COMPANION_LEVELS.map((lvl) => {
                const Icon = lvl.icon;
                const active = settings.companionLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => onChange({ companionLevel: lvl.id })}
                    className="p-3.5 rounded-2xl border text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center gap-2 font-semibold text-xs">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{lvl.title}</span>
                    </div>
                    <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--text3)' }}>
                      {lvl.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Pedagogy, On-Paper Annotations & Frequency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className="p-3.5 rounded-2xl border space-y-3"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <label className="flex items-start justify-between gap-2.5 cursor-pointer">
                <span className="space-y-0.5">
                  <span className="text-xs font-semibold flex items-center gap-1.5">
                    <PenTool className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                    Tự động gạch chân &amp; tô sáng đề
                  </span>
                  <span className="block text-[11px]" style={{ color: 'var(--text3)' }}>
                    Cô My tự tô nhẹ dẫn chứng ngay trên nội dung đề thi
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={settings.autoAnnotate}
                  onChange={(e) => onChange({ autoAnnotate: e.target.checked })}
                  className="w-4 h-4 mt-0.5 accent-[var(--accent)] cursor-pointer shrink-0"
                />
              </label>

              <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                <span className="text-xs font-semibold block">Tần suất nhắc chủ động</span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'low', label: 'Ít' },
                      { id: 'medium', label: 'Vừa' },
                      { id: 'high', label: 'Nhiều' },
                    ] as Array<{ id: ProactiveFrequency; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ proactiveFrequency: opt.id })}
                      className="py-1.5 px-2 rounded-xl text-[11px] font-medium border cursor-pointer"
                      style={{
                        backgroundColor: settings.proactiveFrequency === opt.id ? 'var(--accent)' : 'var(--card)',
                        borderColor: settings.proactiveFrequency === opt.id ? 'var(--accent)' : 'var(--border)',
                        color: settings.proactiveFrequency === opt.id ? '#fff' : 'var(--text2)',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              className="p-3.5 rounded-2xl border space-y-3"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-1.5">
                <span className="text-xs font-semibold block">Phương pháp giảng bài</span>
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      {
                        id: 'socratic',
                        label: 'Gợi mở Socratic',
                        hint: 'Chỉ dẫn chứng & bẫy trước để bạn tự tư duy chốt đáp án',
                      },
                      {
                        id: 'direct',
                        label: 'Giải thích chi tiết thẳng',
                        hint: 'Chốt đáp án, phân tích từng phương án & mở rộng công thức ngay',
                      },
                    ] as Array<{ id: PedagogyStyle; label: string; hint: string }>
                  ).map((opt) => {
                    const active = settings.pedagogy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange({ pedagogy: opt.id })}
                        className="p-2.5 rounded-xl text-left border cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--card)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div
                          className="text-xs font-semibold"
                          style={{ color: active ? 'var(--accent)' : 'var(--text)' }}
                        >
                          {opt.label}
                        </div>
                        <div className="text-[10px] mt-0.5" style={{ color: 'var(--text3)' }}>
                          {opt.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 3. Natural Single-Voice Bilingual Teacher Voice Studio */}
          <div
            className="rounded-2xl border p-4 space-y-3.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  Giọng giảng Cô My (Mặc định: Aoede · Tự nhiên như người thật)
                </div>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                  Tự ngắt nhịp nhẹ khi chuyển Việt ↔ Anh. Giảng nói đồng thời khi bảng ghi hiện ra — không đọc lại bảng chat.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.voiceEnabled)}
                    onChange={(e) => onChange({ voiceEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                  />
                  Tự phát khi giảng
                </label>
                <label
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer"
                  style={{ color: 'var(--text2)' }}
                  title="Giúp giữ lượt giọng Aoede: chỉ tự phát tiếng ở đề Nghe (LC), còn đề Đọc (RC) chỉ phát khi bạn bấm nút loa"
                >
                  <input
                    type="checkbox"
                    data-testid="toggle-aoede-save-mode"
                    checked={Boolean(settings.aoedeSaveMode)}
                    onChange={(e) => onChange({ aoedeSaveMode: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[var(--accent)] cursor-pointer"
                  />
                  Tiết kiệm Aoede (chỉ tự đọc đề Nghe)
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
                Tốc độ nói:
              </span>
              {[0.92, 1.0, 1.08].map((r) => {
                const active = Math.abs((settings.voiceRate || 1.0) - r) < 0.03;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onChange({ voiceRate: r })}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? '#fff' : 'var(--text2)',
                    }}
                  >
                    {r === 0.92 ? 'Chậm rãi' : r === 1.0 ? 'Chuẩn (1x)' : 'Nhanh nhẹ'}
                  </button>
                );
              })}
            </div>

            {auditionError && (
              <div
                role="alert"
                className="rounded-xl border px-3 py-2 text-[11px]"
                style={{
                  borderColor: 'color-mix(in srgb, var(--red) 35%, var(--border))',
                  backgroundColor: 'color-mix(in srgb, var(--red) 8%, var(--card))',
                  color: 'var(--red)',
                }}
              >
                {auditionError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TUTOR_VOICE_PRESETS.map((voice) => {
                const selected = activeVoiceId === voice.id;
                const isLoading = samplingVoiceId === voice.id;
                const isPlaying = playingVoiceId === voice.id;
                return (
                  <div
                    key={voice.id}
                    onClick={() => onChange({ tutorVoiceId: voice.id })}
                    className="rounded-xl border p-3 transition-colors cursor-pointer space-y-1.5"
                    style={{
                      backgroundColor: selected ? 'var(--accent-soft)' : 'var(--card)',
                      borderColor: selected ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold flex items-center gap-1.5 truncate">
                          {selected && (
                            <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                          )}
                          <span className="truncate">{voice.shortLabel}</span>
                        </div>
                        <div className="text-[10px] font-medium mt-0.5" style={{ color: 'var(--accent-text)' }}>
                          {voice.styleTag}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleAuditionVoice(voice.id);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold shrink-0 cursor-pointer hover:opacity-85"
                        style={{
                          backgroundColor: isPlaying ? 'var(--accent)' : 'var(--bg)',
                          borderColor: isPlaying ? 'var(--accent)' : 'var(--border)',
                          color: isPlaying ? '#fff' : 'var(--text)',
                        }}
                      >
                        {isLoading ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : isPlaying ? (
                          <Square className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3 fill-current" />
                        )}
                        {isPlaying ? 'Dừng' : 'Nghe thử'}
                      </button>
                    </div>
                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text3)' }}>
                      {voice.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div
          className="px-6 py-3.5 border-t flex justify-end"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg2)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Áp dụng ngay
          </button>
        </div>
      </div>
    </div>
  );
}
