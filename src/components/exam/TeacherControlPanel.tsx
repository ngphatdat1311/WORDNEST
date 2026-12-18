'use client';

import React, { useEffect, useRef } from 'react';
import { BellOff, GraduationCap, Hand, Lightbulb, Volume2, X } from 'lucide-react';
import { TEACHER_PERSONAS } from '@/lib/exam-catalog';
import { useDialogA11y } from '@/lib/use-focus-trap';
import type {
  AvatarPlacement,
  CompanionLevel,
  PedagogyStyle,
  ProactiveFrequency,
  TeacherPersonaId,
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
  useDialogA11y(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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
            onClick={onClose}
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

          {/* 2. Teacher Persona */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
              2. Chọn Giáo viên &amp; Giọng đọc song ngữ Việt – Anh
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['mai', 'minh', 'alex'] as TeacherPersonaId[]).map((pid) => {
                const p = TEACHER_PERSONAS[pid];
                const active = settings.persona === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => onChange({ persona: pid })}
                    className="p-3 rounded-2xl border flex flex-col items-center text-center gap-2 cursor-pointer transition-all"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <EducatorPortraitSvg
                      persona={pid}
                      emotion={active ? 'encouraging' : 'idle'}
                      mouthLevel={0}
                      size={56}
                    />
                    <div>
                      <div className="text-xs font-semibold">{p.name}</div>
                      <div className="text-[10px] mt-0.5 leading-snug" style={{ color: 'var(--text3)' }}>
                        {p.roleVi}
                      </div>
                    </div>
                  </button>
                );
              })}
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
                      { id: 'follow', label: 'Bay theo câu' },
                      { id: 'pinned', label: 'Ghim góc' },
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
