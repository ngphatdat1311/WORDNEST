'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  MessageCircle,
  Settings2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TEACHER_PERSONAS } from '@/lib/exam-catalog';
import type {
  AvatarEmotion,
  AvatarPlacement,
  TeacherPersonaId,
} from '@/types/exam';

interface TeacherAvatarProps {
  persona: TeacherPersonaId;
  emotion: AvatarEmotion;
  mouthLevel: number; // 0..1 live audio amplitude for lip-sync
  speaking: boolean;
  voiceEnabled: boolean;
  placement: AvatarPlacement;
  activeAnchorId: string | null;
  captionText: string;
  thinking: boolean;
  onToggleVoice: () => void;
  onStopSpeaking: () => void;
  onOpenSettings: () => void;
  onFocusChat: () => void;
  onCyclePlacement: () => void;
}

/**
 * Studio-grade illustrated 2D rigged educator avatar with:
 * - 3 distinct personas (Cô Mai, Thầy Minh, Giám khảo Alex)
 * - Real-time eye tracking toward the active exam anchor / pointer
 * - Natural randomized blinking & gentle breathing
 * - Live Web Audio RMS lip-sync
 * - 6 emotional expressions + glowing speaking halo
 */
export function EducatorPortraitSvg({
  persona,
  emotion,
  mouthLevel,
  gazeX = 0,
  gazeY = 0,
  blinking = false,
  size = 86,
}: {
  persona: TeacherPersonaId;
  emotion: AvatarEmotion;
  mouthLevel: number;
  gazeX?: number;
  gazeY?: number;
  blinking?: boolean;
  size?: number;
}) {
  // Unified Thầy Huy (Huy Forum style) modern male mentor visual regardless of legacy stored persona key
  void persona;
  const isMai = false;
  const isMinh = true;

  // Color palette tailored per educator persona (Warm Academia theme)
  const palette = isMai
    ? {
        bgFrom: '#FDF1E5',
        bgTo: '#EED3BA',
        hair: '#3A2319',
        hairHighlight: '#6B402D',
        skin: '#FCE1CE',
        skinShade: '#EEBFA2',
        blazer: '#9A5434',
        blazerDark: '#743B21',
        shirt: '#FFFBF5',
        glasses: '#C7924A',
        lip: '#C9665B',
      }
    : isMinh
      ? {
          bgFrom: '#E7F3EE',
          bgTo: '#C7E2D6',
          hair: '#222026',
          hairHighlight: '#474350',
          skin: '#F6D7BF',
          skinShade: '#E2B493',
          blazer: '#26594B',
          blazerDark: '#1A3F35',
          shirt: '#F9FBF9',
          glasses: '#33413D',
          lip: '#B86A5B',
        }
      : {
          bgFrom: '#EBF0FA',
          bgTo: '#CEDBF2',
          hair: '#5B3E2A',
          hairHighlight: '#8A6347',
          skin: '#FDE4D2',
          skinShade: '#EDC3A8',
          blazer: '#2F4875',
          blazerDark: '#1F3254',
          shirt: '#FFFFFF',
          glasses: '#94A3B8',
          lip: '#C56B62',
        };

  const clampedMouth = Math.max(0, Math.min(1, mouthLevel));
  const mouthOpenH = 1.6 + clampedMouth * 7.8;
  const mouthOpenW = 5.5 + (1 - clampedMouth * 0.25) * 4.5;

  const browOffsetY =
    emotion === 'thinking'
      ? -2.2
      : emotion === 'encouraging' || emotion === 'celebrating'
        ? -1.6
        : emotion === 'listening'
          ? -1.0
          : 0;

  const pupilDx = Math.max(-2.4, Math.min(2.4, gazeX * 2.4));
  const pupilDy = Math.max(-1.8, Math.min(1.8, gazeY * 1.8));

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="select-none shrink-0"
    >
      <defs>
        <linearGradient id={`bg-${persona}`} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.bgFrom} />
          <stop offset="100%" stopColor={palette.bgTo} />
        </linearGradient>
        <clipPath id={`clip-${persona}`}>
          <circle cx="60" cy="60" r="56" />
        </clipPath>
      </defs>

      <circle cx="60" cy="60" r="56" fill={`url(#bg-${persona})`} />

      <g clipPath={`url(#clip-${persona})`}>
        {/* Subtle decorative halo rings */}
        <circle cx="60" cy="60" r="46" stroke="white" strokeOpacity="0.45" strokeWidth="1" />

        {/* Back hair (Cô Mai long/bun silhouette) */}
        {isMai && (
          <g>
            <circle cx="60" cy="24" r="15" fill={palette.hair} />
            <ellipse cx="60" cy="58" rx="31" ry="34" fill={palette.hair} />
          </g>
        )}

        {/* Shoulders & Academic Blazer */}
        <g>
          <path
            d="M16 122 C18 94, 34 86, 60 86 C86 86, 102 94, 104 122 Z"
            fill={palette.blazer}
          />
          {/* Lapels */}
          <path d="M44 87 L60 112 L76 87 Z" fill={palette.shirt} />
          <path d="M41 88 L56 112 L48 116 L36 93 Z" fill={palette.blazerDark} />
          <path d="M79 88 L64 112 L72 116 L84 93 Z" fill={palette.blazerDark} />
          {/* Tie / Ribbon accent */}
          {!isMai && (
            <path d="M57 93 L63 93 L62 115 L60 119 L58 115 Z" fill={palette.glasses} opacity="0.85" />
          )}
          {isMai && (
            <circle cx="60" cy="96" r="3.2" fill={palette.glasses} />
          )}
        </g>

        {/* Neck */}
        <rect x="52" y="74" width="16" height="16" rx="6" fill={palette.skinShade} />

        {/* Head with subtle expressive tilt */}
        <g
          transform={
            emotion === 'thinking'
              ? 'rotate(-4 60 56)'
              : emotion === 'listening'
                ? 'rotate(3.5 60 56)'
                : emotion === 'celebrating'
                  ? 'translate(0 -1.5)'
                  : undefined
          }
        >
          {/* Ears */}
          <circle cx="33" cy="57" r="5.5" fill={palette.skinShade} />
          <circle cx="87" cy="57" r="5.5" fill={palette.skinShade} />

          {/* Face oval */}
          <rect x="35" y="28" width="50" height="54" rx="24" fill={palette.skin} />

          {/* Soft rosy cheeks */}
          <ellipse cx="44" cy="61" rx="5.5" ry="3" fill="#F29C8E" opacity={emotion === 'celebrating' ? 0.5 : 0.28} />
          <ellipse cx="76" cy="61" rx="5.5" ry="3" fill="#F29C8E" opacity={emotion === 'celebrating' ? 0.5 : 0.28} />

          {/* Front Hair */}
          {isMai ? (
            <path
              d="M32 48 C33 27, 46 20, 60 20 C75 20, 88 28, 88 49 C82 39, 73 35, 62 35 C50 35, 42 40, 32 48 Z"
              fill={palette.hair}
            />
          ) : isMinh ? (
            <path
              d="M34 49 C33 28, 45 20, 61 20 C77 20, 88 29, 86 49 C83 37, 74 33, 60 34 C48 34, 40 38, 34 49 Z"
              fill={palette.hair}
            />
          ) : (
            <path
              d="M34 48 C34 26, 48 19, 63 20 C78 21, 88 30, 86 48 C80 35, 70 31, 56 33 C45 35, 39 40, 34 48 Z"
              fill={palette.hair}
            />
          )}
          {/* Hair shine arc */}
          <path
            d="M46 28 Q60 23 73 29"
            stroke={palette.hairHighlight}
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Eyebrows */}
          <path
            d={`M43 ${45 + browOffsetY} Q49 ${42.5 + browOffsetY} 55 ${44.5 + browOffsetY}`}
            stroke={palette.hair}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d={`M65 ${44.5 + browOffsetY} Q71 ${42.5 + browOffsetY} 77 ${45 + browOffsetY}`}
            stroke={palette.hair}
            strokeWidth="2.3"
            strokeLinecap="round"
          />

          {/* Eyes (blink or live eye-tracking) */}
          {blinking || emotion === 'celebrating' ? (
            <g stroke={palette.hair} strokeWidth="2.4" strokeLinecap="round">
              <path d={emotion === 'celebrating' ? 'M44 54 Q49 49 54 54' : 'M44 53 Q49 56 54 53'} />
              <path d={emotion === 'celebrating' ? 'M66 54 Q71 49 76 54' : 'M66 53 Q71 56 76 53'} />
            </g>
          ) : (
            <g>
              <ellipse cx="49" cy="53" rx="5" ry="5.4" fill="#FFFFFF" />
              <ellipse cx="71" cy="53" rx="5" ry="5.4" fill="#FFFFFF" />
              <circle cx={49 + pupilDx} cy={53 + pupilDy} r="3.1" fill="#231D1A" />
              <circle cx={71 + pupilDx} cy={53 + pupilDy} r="3.1" fill="#231D1A" />
              {/* Eye catchlights */}
              <circle cx={50.2 + pupilDx * 0.6} cy={51.6 + pupilDy * 0.6} r="1.15" fill="#FFFFFF" />
              <circle cx={72.2 + pupilDx * 0.6} cy={51.6 + pupilDy * 0.6} r="1.15" fill="#FFFFFF" />
            </g>
          )}

          {/* Stylish thin academic glasses for Cô Mai & Giám khảo Alex */}
          {(isMai || persona === 'alex') && (
            <g stroke={palette.glasses} strokeWidth="1.65" fill="rgba(255,255,255,0.12)">
              <rect x="41" y="47" width="16" height="12" rx="5.5" />
              <rect x="63" y="47" width="16" height="12" rx="5.5" />
              <line x1="57" y1="53" x2="63" y2="53" />
            </g>
          )}

          {/* Subtle nose */}
          <path d="M60 56 Q61.5 60 59.5 62" stroke={palette.skinShade} strokeWidth="1.6" strokeLinecap="round" />

          {/* Lip-Sync Mouth */}
          {clampedMouth > 0.08 ? (
            <g>
              <ellipse
                cx="60"
                cy="69.5"
                rx={mouthOpenW}
                ry={mouthOpenH}
                fill="#8C3330"
                stroke={palette.lip}
                strokeWidth="1.4"
              />
              {mouthOpenH > 3.5 && (
                <ellipse cx="60" cy={69.5 + mouthOpenH * 0.45} rx={mouthOpenW * 0.55} ry={mouthOpenH * 0.35} fill="#E4847A" />
              )}
              <path
                d={`M${60 - mouthOpenW * 0.72} ${69.5 - mouthOpenH * 0.48} Q60 ${69.5 - mouthOpenH * 0.1} ${60 + mouthOpenW * 0.72} ${69.5 - mouthOpenH * 0.48}`}
                stroke="#FFFDF9"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>
          ) : emotion === 'thinking' ? (
            <path d="M55 70 Q60 68.5 65 70.5" stroke={palette.lip} strokeWidth="2.2" strokeLinecap="round" />
          ) : (
            <path
              d={emotion === 'celebrating' || emotion === 'encouraging' ? 'M52 68 Q60 75 68 68' : 'M54 69 Q60 73 66 69'}
              stroke={palette.lip}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Pointer hand & glowing pen tip when explaining */}
        {emotion === 'explaining' && (
          <g>
            <line x1="88" y1="95" x2="105" y2="75" stroke="#D9A34A" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="106" cy="74" r="3.8" fill="#F59E0B" />
            <circle cx="106" cy="74" r="6.5" fill="#F59E0B" opacity="0.28" />
          </g>
        )}
      </g>

      {/* Outer crisp ring */}
      <circle cx="60" cy="60" r="56" stroke="rgba(139,111,71,0.28)" strokeWidth="2" />
    </svg>
  );
}

export function TeacherAvatar({
  persona,
  emotion,
  mouthLevel,
  speaking,
  voiceEnabled,
  placement,
  activeAnchorId,
  captionText,
  thinking,
  onToggleVoice,
  onStopSpeaking,
  onOpenSettings,
  onFocusChat,
  onCyclePlacement,
}: TeacherAvatarProps) {
  const meta = TEACHER_PERSONAS[persona] || TEACHER_PERSONAS.mai;
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [blinking, setBlinking] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [followTop, setFollowTop] = useState<number | null>(null);
  const [laserLine, setLaserLine] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  // Natural randomized blinking loop
  useEffect(() => {
    let blinkTimer: ReturnType<typeof setTimeout>;
    let openTimer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const waitMs = 2600 + Math.random() * 3200;
      blinkTimer = setTimeout(() => {
        setBlinking(true);
        openTimer = setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 140);
      }, waitMs);
    };
    schedule();
    return () => {
      clearTimeout(blinkTimer);
      clearTimeout(openTimer);
    };
  }, []);

  // Track active anchor coordinates for smart vertical follow + laser pointer + eye gaze
  useEffect(() => {
    if (typeof window === 'undefined' || placement === 'badge') return;

    const updateTracking = () => {
      const cardEl = cardRef.current;
      if (!cardEl) return;
      const cardRect = cardEl.getBoundingClientRect();

      if (activeAnchorId) {
        const target = document.querySelector<HTMLElement>(
          `[data-anchor-id="${CSS.escape(activeAnchorId)}"]`
        );
        if (target) {
          const tRect = target.getBoundingClientRect();
          const targetCx = tRect.left + tRect.width * 0.5;
          const targetCy = tRect.top + tRect.height * 0.5;
          const cardCx = cardRect.left + cardRect.width * 0.5;
          const cardCy = cardRect.top + cardRect.height * 0.5;
          const dx = targetCx - cardCx;
          const dy = targetCy - cardCy;
          const dist = Math.hypot(dx, dy) || 1;
          setGaze({ x: dx / dist, y: dy / dist });

          if (placement === 'follow' && window.innerWidth >= 1024) {
            const desiredTop = Math.max(
              92,
              Math.min(window.innerHeight - 250, tRect.top - 16)
            );
            setFollowTop(desiredTop);
          } else {
            setFollowTop(null);
          }

          // Draw subtle laser pointer beam while explaining / highlighting
          const inView = tRect.bottom > 40 && tRect.top < window.innerHeight - 40;
          if (inView && (speaking || emotion === 'explaining') && window.innerWidth >= 768) {
            setLaserLine({
              x1: cardRect.left + 12,
              y1: cardRect.top + 48,
              x2: Math.min(cardRect.left - 16, tRect.right - 6),
              y2: targetCy,
            });
          } else {
            setLaserLine(null);
          }
          return;
        }
      }
      setLaserLine(null);
      setFollowTop(null);
    };

    const raf = window.requestAnimationFrame(updateTracking);
    window.addEventListener('scroll', updateTracking, true);
    window.addEventListener('resize', updateTracking);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', updateTracking, true);
      window.removeEventListener('resize', updateTracking);
    };
  }, [activeAnchorId, placement, speaking, emotion]);

  // Subtle mouse gaze when idle (desktop only)
  useEffect(() => {
    if (typeof window === 'undefined' || activeAnchorId || placement === 'badge') return;
    let last = 0;
    const onMove = (e: MouseEvent) => {
      const now = performance.now();
      if (now - last < 90) return;
      last = now;
      const cardEl = cardRef.current;
      if (!cardEl) return;
      const rect = cardEl.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy) || 1;
      setGaze({ x: (dx / dist) * 0.7, y: (dy / dist) * 0.7 });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [activeAnchorId, placement]);

  // Compact badge mode (non-intrusive corner pill)
  if (placement === 'badge') {
    return (
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={onCyclePlacement}
          className="group flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full border shadow-xl cursor-pointer transition-transform hover:scale-[1.02]"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: speaking ? meta.accentColor : 'var(--border2)',
          }}
          title="Mở khung Giáo viên AI"
        >
          <div className="relative">
            <EducatorPortraitSvg
              persona={persona}
              emotion={emotion}
              mouthLevel={mouthLevel}
              blinking={blinking}
              size={40}
            />
            {speaking && (
              <span
                className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full animate-ping"
                style={{ backgroundColor: meta.accentColor }}
              />
            )}
          </div>
          <div className="text-left">
            <div className="text-xs font-semibold leading-tight">{meta.name}</div>
            <div className="text-[10px]" style={{ color: 'var(--text3)' }}>
              {speaking ? 'Đang giảng...' : thinking ? 'Đang xem bài...' : 'Bấm để mở rộng'}
            </div>
          </div>
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Animated SVG Laser Pointer connecting Teacher Avatar -> Highlighted Sentence on Exam Paper */}
      {laserLine && (
        <svg
          className="fixed inset-0 pointer-events-none z-20 w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="wn-laser-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={meta.accentColor} stopOpacity="0.15" />
              <stop offset="100%" stopColor={meta.accentColor} stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d={`M ${laserLine.x1} ${laserLine.y1} Q ${(laserLine.x1 + laserLine.x2) / 2} ${Math.min(laserLine.y1, laserLine.y2) - 24} ${laserLine.x2} ${laserLine.y2}`}
            stroke="url(#wn-laser-grad)"
            strokeWidth="2.2"
            strokeDasharray="6 5"
            fill="none"
          />
          <circle cx={laserLine.x2} cy={laserLine.y2} r="5" fill={meta.accentColor} opacity="0.85" />
          <circle cx={laserLine.x2} cy={laserLine.y2} r="11" fill={meta.accentColor} opacity="0.2" />
        </svg>
      )}

      <motion.div
        ref={cardRef}
        drag
        dragMomentum={false}
        dragElastic={0.08}
        animate={
          followTop !== null
            ? { top: followTop, bottom: 'auto' }
            : { top: 'auto', bottom: 84 }
        }
        transition={{ type: 'spring', stiffness: 140, damping: 20 }}
        className="fixed right-4 z-30 w-[268px] sm:w-[292px] rounded-3xl border shadow-2xl backdrop-blur-md overflow-hidden"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--card) 94%, transparent)',
          borderColor: speaking ? meta.accentColor : 'var(--border2)',
        }}
      >
        {/* Top Educator Bar (Drag handle) */}
        <div
          className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg2) 85%, transparent)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${speaking || thinking ? 'animate-pulse' : ''}`}
              style={{ backgroundColor: speaking ? 'var(--green)' : meta.accentColor }}
            />
            <span className="text-xs font-semibold truncate">{meta.name}</span>
            <span
              className="text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {thinking
                ? 'Đang soi bài'
                : speaking
                  ? 'Đang giảng'
                  : emotion === 'listening'
                    ? 'Đang nghe'
                    : 'Sẵn sàng'}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={speaking ? onStopSpeaking : onToggleVoice}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              style={{ color: voiceEnabled ? 'var(--accent)' : 'var(--text3)' }}
              title={speaking ? 'Dừng nói ngay' : voiceEnabled ? 'Tắt giọng nói' : 'Bật giọng nói'}
              aria-label={speaking ? 'Dừng nói' : voiceEnabled ? 'Tắt giọng nói' : 'Bật giọng nói'}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              style={{ color: 'var(--text3)' }}
              title="Cài đặt Giáo viên AI"
              aria-label="Cài đặt Giáo viên AI"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCyclePlacement}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              style={{ color: 'var(--text3)' }}
              title="Thu gọn thành huy hiệu nhỏ"
              aria-label="Thu gọn giáo viên"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Portrait + Live Caption */}
        <div className="p-3.5 flex items-start gap-3">
          <motion.div
            animate={speaking ? { y: [0, -2.5, 0] } : { y: [0, -1, 0] }}
            transition={{
              repeat: Infinity,
              duration: speaking ? 1.1 : 3.4,
              ease: 'easeInOut',
            }}
            className="relative shrink-0"
          >
            {/* Dynamic voice wave halo */}
            {speaking && (
              <div
                className="absolute -inset-1 rounded-full transition-transform duration-75"
                style={{
                  border: `2px solid ${meta.accentColor}`,
                  opacity: 0.25 + mouthLevel * 0.55,
                  transform: `scale(${1 + mouthLevel * 0.1})`,
                }}
              />
            )}
            <EducatorPortraitSvg
              persona={persona}
              emotion={emotion}
              mouthLevel={mouthLevel}
              gazeX={gaze.x}
              gazeY={gaze.y}
              blinking={blinking}
              size={72}
            />
          </motion.div>

          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs leading-relaxed line-clamp-4" style={{ color: 'var(--text)' }}>
              {thinking ? (
                <span className="inline-flex items-center gap-1.5 italic" style={{ color: 'var(--text3)' }}>
                  <Sparkles className="w-3.5 h-3.5 animate-spin" />
                  Đang đọc dẫn chứng &amp; chuẩn bị lời giảng...
                </span>
              ) : (
                captionText || meta.taglineVi
              )}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onFocusChat}
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <MessageCircle className="w-3 h-3" />
                Hỏi {meta.name}
              </button>
              {speaking && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="text-[11px] px-2 py-1 rounded-full border cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                >
                  Dừng đọc
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </>
  );
}
