'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BellOff,
  CheckCircle2,
  GraduationCap,
  Hand,
  Lightbulb,
  Loader2,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { BilingualVoicePlayer, warmupTutorVoice } from '@/lib/bilingual-speech';
import { TEACHER_PERSONAS } from '@/lib/exam-catalog';
import { useDialogA11y } from '@/lib/use-focus-trap';
import type {
  AvatarPlacement,
  CompanionLevel,
  PedagogyStyle,
  ProactiveFrequency,
  TeacherSettings,
  TeacherVoiceId,
} from '@/types/exam';
import { EducatorPortraitSvg } from './TeacherAvatar';

const CLOUD_NEURAL_VOICES: Array<{
  id: TeacherVoiceId;
  label: string;
  desc: string;
  badge?: string;
}> = [
  {
    id: 'namminh_vi',
    label: 'Thầy Nam Minh (Tiếng Việt chuẩn · Nam)',
    desc: 'Giọng Việt trầm ấm, rõ thanh điệu (~250ms), tự chuyển giọng Anh-Mỹ khi đọc câu ví dụ dài.',
    badge: 'Khuyên dùng',
  },
  {
    id: 'hoaimy_vi',
    label: 'Cô Hoài My (Tiếng Việt tự nhiên · Nữ)',
    desc: 'Giọng nữ Việt mềm mại, nhấn nhá dễ nghe, tự chuyển giọng Anh-Mỹ chuẩn cho câu tiếng Anh.',
  },
  {
    id: 'andrew_multi',
    label: 'Andrew (Anh–Mỹ Đa ngữ · Nam)',
    desc: 'Ưu tiên giọng Mỹ bản xứ khi bạn muốn nghe nhiều tiếng Anh hơn.',
  },
  {
    id: 'brian_multi',
    label: 'Brian (Anh–Mỹ Trầm ấm · Nam)',
    desc: 'Giọng nam Mỹ chậm rãi, rõ ràng cho phần luyện nghe tiếng Anh.',
  },
];

interface VieNeuStatusInfo {
  vieneuReachable: boolean;
  mode?: string;
  precision?: string;
  sampleRate?: number;
  customVoiceLoaded?: boolean;
  customVoiceName?: string | null;
  voices?: Array<{ id: string; label: string }>;
}

const DEFAULT_VIENEU_VOICES: Array<{ id: string; label: string }> = [
  { id: 'Adam', label: 'Adam — Nam · Miền Nam · Tự nhiên' },
  { id: 'Hải Đăng', label: '⭐ Hải Đăng — Nam · Miền Bắc · Tự nhiên' },
  { id: 'Adam bựa', label: '⭐ Adam bựa — Nam · Bắc · Gần gũi, vui tính' },
  { id: 'Thiện Minh', label: '⭐ Thiện Minh — Nam · Bắc · Truyền cảm' },
  { id: 'Quốc Tuấn', label: 'Quốc Tuấn — Nam · Bắc · Tự nhiên' },
  { id: 'Thái Sơn', label: 'Thái Sơn — Nam · Nam · Ấm áp' },
  { id: 'Trúc Ly', label: '⭐ Trúc Ly — Nữ · Bắc · Tự nhiên' },
  { id: 'Ngọc Huyền', label: '⭐ Ngọc Huyền — Nữ · Bắc · Tự nhiên' },
];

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
    desc: 'Ẩn giáo viên gọn vào góc, không nói, không hiện gợi ý — tập trung 100% như phòng thi.',
    icon: BellOff,
  },
  {
    id: 'on_demand',
    title: 'Chỉ nói khi em hỏi',
    desc: 'Giáo viên ngồi yên quan sát, chỉ gạch đề & giảng khi em chủ động nhắn hoặc bấm gợi ý.',
    icon: Hand,
  },
  {
    id: 'gentle',
    title: 'Nhắc nhẹ tinh tế (Khuyên dùng)',
    desc: 'Chỉ nhắc ngắn chiến thuật khi đổi dạng bài hoặc đứng hình > 60s, không làm phiền mạch đọc.',
    icon: Lightbulb,
  },
  {
    id: 'active',
    title: 'Kèm sát 1-1 xuyên suốt',
    desc: 'Đồng hành liên tục từng câu: cảnh báo bẫy, khen/chữa ngay sau khi chọn đáp án & bật giọng đọc.',
    icon: GraduationCap,
  },
];

export function TeacherControlPanel({
  open,
  settings,
  onChange,
  onClose,
}: TeacherControlPanelProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previewPlayerRef = useRef<BilingualVoicePlayer | null>(null);
  const statusAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const refAudioInputRef = useRef<HTMLInputElement | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewMouth, setPreviewMouth] = useState(0);
  const [vieneuStatus, setVieneuStatus] = useState<VieNeuStatusInfo | null>(null);
  const [checkingVieneu, setCheckingVieneu] = useState(false);
  const [uploadingRef, setUploadingRef] = useState(false);
  const [refUploadMsg, setRefUploadMsg] = useState<string | null>(null);
  useDialogA11y(open, dialogRef);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      statusAbortRef.current?.abort();
      previewPlayerRef.current?.dispose();
      previewPlayerRef.current = null;
    };
  }, []);

  const checkVieneuStatus = async () => {
    statusAbortRef.current?.abort();
    const controller = new AbortController();
    statusAbortRef.current = controller;
    setCheckingVieneu(true);
    try {
      const res = await fetch('/api/tutor-tts?action=status', {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4000)]),
      });
      if (!mountedRef.current || controller.signal.aborted) return;
      if (res.ok) {
        const data = (await res.json()) as VieNeuStatusInfo;
        if (mountedRef.current) setVieneuStatus(data);
      }
    } catch {
      if (mountedRef.current && !controller.signal.aborted) {
        setVieneuStatus({ vieneuReachable: false });
      }
    } finally {
      if (mountedRef.current && statusAbortRef.current === controller) {
        statusAbortRef.current = null;
        setCheckingVieneu(false);
      }
    }
  };

  const stopPreview = () => {
    previewPlayerRef.current?.stop();
    setPreviewPlaying(false);
    setPreviewMouth(0);
  };

  const handleClose = () => {
    stopPreview();
    onClose();
  };

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) {
      previewPlayerRef.current?.stop();
      return;
    }
    const timer = setTimeout(() => {
      warmupTutorVoice();
      void checkVieneuStatus();
    }, 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        previewPlayerRef.current?.stop();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      previewPlayerRef.current?.stop();
    };
  }, [open]);

  const handleToggleVoicePreview = () => {
    if (previewPlaying) {
      stopPreview();
      return;
    }
    if (!previewPlayerRef.current) {
      previewPlayerRef.current = new BilingualVoicePlayer();
    }
    void previewPlayerRef.current.speak(
      'Rồi chào bạn nha! Nhìn kỹ câu này một chút: <en>Vertical forests significantly reduce urban heat.</en> Bạn thấy cụm nào đang paraphrase cho giảm nhiệt độ đô thị chưa?',
      {
        persona: 'minh',
        voiceId: settings.voiceId || 'namminh_vi',
        vieneuVoice: settings.vieneuVoice || 'Adam',
        rate: settings.voiceRate,
        onMouthLevel: setPreviewMouth,
        onSpeakingChange: setPreviewPlaying,
      }
    );
  };

  const handleUploadCustomVoice = async (file: File) => {
    setUploadingRef(true);
    setRefUploadMsg(null);
    try {
      const form = new FormData();
      form.append('file', file, file.name);
      const res = await fetch('/api/tutor-tts', { method: 'POST', body: form });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        customVoiceName?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setRefUploadMsg(data?.error || 'Không nạp được giọng mẫu.');
        return;
      }
      onChange({ vieneuVoice: '__custom__' });
      setRefUploadMsg(`Đã nạp giọng mẫu "${data.customVoiceName || file.name}"! Bấm Nghe thử ngay.`);
      await checkVieneuStatus();
    } catch {
      setRefUploadMsg('Lỗi kết nối tới VieNeu-TTS Local Server.');
    } finally {
      setUploadingRef(false);
    }
  };

  const handleClearCustomVoice = async () => {
    await fetch('/api/tutor-tts', { method: 'DELETE' }).catch(() => {});
    if (settings.vieneuVoice === '__custom__') {
      onChange({ vieneuVoice: 'Adam' });
    }
    setRefUploadMsg(null);
    await checkVieneuStatus();
  };

  const availableVoices =
    vieneuStatus?.voices && vieneuStatus.voices.length > 0
      ? vieneuStatus.voices
      : DEFAULT_VIENEU_VOICES;

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt Giáo viên AI"
      onClick={handleClose}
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
          <div>
            <h2 className="font-serif-display text-lg font-semibold">
              Cài đặt Giáo viên AI &amp; Mức độ đồng hành
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
              Tùy chỉnh để giáo viên hỗ trợ đúng ý mà không gây khó chịu lúc làm bài
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng cài đặt giáo viên"
            className="p-2 rounded-xl hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* 1. 4-Level Companion Control */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
              1. Mức độ chủ động của Giáo viên trong lúc làm bài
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

          {/* 2. Teacher Voice Selection (Instant Cloud Vietnamese+English Neural + Optional Local VieNeu) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
                2. Giọng đọc Giáo viên (Việt chuẩn + Song ngữ tức thì)
              </label>
              <button
                type="button"
                onClick={() => void checkVieneuStatus()}
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border cursor-pointer hover:opacity-80"
                style={{
                  borderColor: vieneuStatus?.vieneuReachable ? 'rgba(22,163,74,0.4)' : 'var(--border)',
                  backgroundColor: vieneuStatus?.vieneuReachable ? 'rgba(22,163,74,0.1)' : 'var(--bg)',
                  color: vieneuStatus?.vieneuReachable ? '#15803D' : 'var(--text3)',
                }}
              >
                {checkingVieneu ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : vieneuStatus?.vieneuReachable ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                {vieneuStatus?.vieneuReachable
                  ? `VieNeu Local 48kHz · Đang chạy`
                  : 'Cloud Edge Neural · Sẵn sàng'}
              </button>
            </div>

            <div
              className="p-4 rounded-2xl border space-y-3.5"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="flex items-center gap-3.5">
                  <EducatorPortraitSvg
                    persona="minh"
                    emotion={previewPlaying ? 'explaining' : 'encouraging'}
                    mouthLevel={previewMouth}
                    size={62}
                  />
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold">{TEACHER_PERSONAS.minh.name}</div>
                    <div className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                      {TEACHER_PERSONAS.minh.roleVi}
                    </div>
                    <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
                      Phát âm tiếng Việt bản xứ rõ thanh điệu (~250ms), tự động chuyển giọng Anh–Mỹ chuẩn khi đọc câu mẫu tiếng Anh.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleToggleVoicePreview}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white shrink-0 cursor-pointer hover:opacity-95"
                  style={{ backgroundColor: previewPlaying ? '#DC2626' : 'var(--accent)' }}
                >
                  {previewPlaying ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Dừng nghe thử
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Nghe thử giọng
                    </>
                  )}
                </button>
              </div>

              {/* Instant Cloud Edge Neural Voice Picker (Always Ready, No Local Setup Needed) */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold" style={{ color: 'var(--text2)' }}>
                  Chọn giọng đọc trực tiếp (hoạt động ngay trên Web &amp; Desktop)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CLOUD_NEURAL_VOICES.map((v) => {
                    const active = (settings.voiceId || 'namminh_vi') === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          stopPreview();
                          onChange({ voiceId: v.id, voicePresetV28: true });
                        }}
                        className="p-2.5 rounded-xl border text-left transition-all cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--card)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold leading-snug">{v.label}</span>
                          {v.badge && (
                            <span
                              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
                            >
                              {v.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: 'var(--text3)' }}>
                          {v.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Local VieNeu-TTS v3 Turbo (48kHz Offline Voice Cloning) */}
              <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <label className="block text-[11px] font-semibold" style={{ color: 'var(--text2)' }}>
                  Tùy chọn nâng cao: Giọng VieNeu-TTS Local 48kHz ({availableVoices.length} giọng offline{vieneuStatus?.vieneuReachable ? ' · Đang kích hoạt' : ' · Đang tắt'})
                </label>
                <select
                  value={settings.vieneuVoice || 'Adam'}
                  onChange={(e) => onChange({ vieneuVoice: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-xs font-medium outline-none cursor-pointer"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--card)',
                    color: 'var(--text)',
                  }}
                >
                  {vieneuStatus?.customVoiceLoaded && (
                    <option value="__custom__">
                      ★ Giọng mẫu của bạn ({vieneuStatus.customVoiceName || 'Custom Voice'})
                    </option>
                  )}
                  {availableVoices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Voice Reference Upload (3-8s WAV/MP3) */}
              <div
                className="rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-semibold">
                    Nhân bản giọng từ file mẫu (3–8 giây .wav / .mp3)
                  </div>
                  <p className="text-[11px] leading-snug" style={{ color: 'var(--text3)' }}>
                    {vieneuStatus?.customVoiceLoaded
                      ? `Đang nạp: ${vieneuStatus.customVoiceName} (chạy 100% offline trên máy bạn)`
                      : 'Tải lên 1 đoạn thu âm sạch 3–8 giây để VieNeu-TTS đọc đúng âm sắc giọng đó offline.'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={refAudioInputRef}
                    type="file"
                    accept=".wav,.mp3,.flac,.ogg,.m4a,audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadCustomVoice(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingRef || !vieneuStatus?.vieneuReachable}
                    onClick={() => refAudioInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold disabled:opacity-45 cursor-pointer hover:opacity-85"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    {uploadingRef ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {uploadingRef ? 'Đang nạp...' : 'Nạp file mẫu'}
                  </button>
                  {vieneuStatus?.customVoiceLoaded && (
                    <button
                      type="button"
                      onClick={() => void handleClearCustomVoice()}
                      className="p-1.5 rounded-xl border hover:opacity-80 cursor-pointer"
                      style={{ borderColor: 'var(--border)', color: '#DC2626' }}
                      title="Xóa giọng mẫu"
                      aria-label="Xóa giọng mẫu"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {refUploadMsg && (
                <p className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                  {refUploadMsg}
                </p>
              )}

              {vieneuStatus && !vieneuStatus.vieneuReachable && (
                <div
                  className="rounded-xl border p-2.5 text-[11px] space-y-1"
                  style={{
                    borderColor: 'rgba(217,119,6,0.35)',
                    backgroundColor: 'rgba(217,119,6,0.06)',
                    color: 'var(--text2)',
                  }}
                >
                  <p className="font-semibold">
                    Máy chưa chạy server VieNeu-TTS local (hiện đang dự phòng bằng Edge Neural).
                  </p>
                  <p className="font-mono text-[10px] break-all opacity-85">
                    ~/.wordnest-vieneu-venv/bin/python scripts/vieneu-tts-server.py
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 3. Voice, Annotations, Placement & Pedagogy */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-2xl border space-y-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  Giọng nói song ngữ
                </span>
                <input
                  type="checkbox"
                  aria-label="Bật giọng nói song ngữ"
                  checked={settings.voiceEnabled}
                  onChange={(e) => onChange({ voiceEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
                  <span>Tốc độ giảng</span>
                  <span className="font-mono font-semibold">{settings.voiceRate.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  aria-label="Tốc độ giọng giảng"
                  min={0.85}
                  max={1.25}
                  step={0.05}
                  value={settings.voiceRate}
                  onChange={(e) => onChange({ voiceRate: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)] cursor-pointer"
                />
              </div>
              <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
                <span className="text-xs font-medium">Tự động gạch chân / tô sáng đề</span>
                <input
                  type="checkbox"
                  checked={settings.autoAnnotate}
                  onChange={(e) => onChange({ autoAnnotate: e.target.checked })}
                  className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
                />
              </label>
            </div>

            <div className="p-3.5 rounded-2xl border space-y-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="space-y-1.5">
                <span className="text-xs font-semibold block">Vị trí mô hình giáo viên</span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'pinned', label: 'Gắn gọn dưới đề' },
                      { id: 'follow', label: 'Bay nổi trên đề' },
                      { id: 'badge', label: 'Huy hiệu' },
                    ] as Array<{ id: AvatarPlacement; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ avatarPlacement: opt.id })}
                      className="py-1.5 px-2 rounded-xl text-[11px] font-medium border cursor-pointer"
                      style={{
                        backgroundColor: settings.avatarPlacement === opt.id ? 'var(--accent)' : 'var(--card)',
                        borderColor: settings.avatarPlacement === opt.id ? 'var(--accent)' : 'var(--border)',
                        color: settings.avatarPlacement === opt.id ? '#fff' : 'var(--text2)',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold block">Phương pháp giảng</span>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'socratic', label: 'Gợi mở Socratic' },
                      { id: 'direct', label: 'Giải thích thẳng' },
                    ] as Array<{ id: PedagogyStyle; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ pedagogy: opt.id })}
                      className="py-1.5 px-2 rounded-xl text-[11px] font-medium border cursor-pointer"
                      style={{
                        backgroundColor: settings.pedagogy === opt.id ? 'var(--accent)' : 'var(--card)',
                        borderColor: settings.pedagogy === opt.id ? 'var(--accent)' : 'var(--border)',
                        color: settings.pedagogy === opt.id ? '#fff' : 'var(--text2)',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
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
          </div>
        </div>

        <div
          className="px-6 py-3.5 border-t flex justify-end"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg2)' }}
        >
          <button
            type="button"
            onClick={handleClose}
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
