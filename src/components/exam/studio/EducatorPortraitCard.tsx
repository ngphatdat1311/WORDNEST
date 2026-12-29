'use client';

import React, { useEffect, useState } from 'react';
import type { AvatarEmotion, TeacherPersonaId } from '@/types/exam';
import { EducatorPortraitSvg } from '../TeacherAvatar';

interface EducatorPortraitCardProps {
  persona: TeacherPersonaId;
  name: string;
  accentColor: string;
  emotion: AvatarEmotion;
  mouthLevel?: number;
  speaking?: boolean;
  thinking?: boolean;
  subtitle?: string;
  size?: number;
}

/**
 * Isolated portrait wrapper (T9-04): keeps the 3-5.8s natural blinking timer & speaking lip-sync
 * oscillation strictly inside this leaf component so animation NEVER re-renders ExamStudio,
 * WordPaperEditor, or PdfExamViewer.
 */
export const EducatorPortraitCard = React.memo(function EducatorPortraitCard({
  persona,
  name,
  emotion,
  mouthLevel = 0,
  speaking = false,
  thinking = false,
  subtitle,
  size = 38,
}: EducatorPortraitCardProps) {
  const [blinking, setBlinking] = useState(false);
  const [animatedMouth, setAnimatedMouth] = useState(0);

  useEffect(() => {
    let t1: ReturnType<typeof setTimeout>;
    let t2: ReturnType<typeof setTimeout>;
    const loop = () => {
      t1 = setTimeout(() => {
        setBlinking(true);
        t2 = setTimeout(() => {
          setBlinking(false);
          loop();
        }, 130);
      }, 3000 + Math.random() * 2800);
    };
    loop();
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    if (!speaking) {
      return;
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      return;
    }
    // Natural syllable cadence oscillation while Cô My TTS is playing
    const cadence = [0.28, 0.72, 0.45, 0.85, 0.35, 0.62, 0.22, 0.78];
    let step = 0;
    const id = setInterval(() => {
      step = (step + 1) % cadence.length;
      setAnimatedMouth(cadence[step]);
    }, 130);
    return () => {
      clearInterval(id);
    };
  }, [speaking]);

  const effectiveMouthLevel = speaking
    ? mouthLevel > 0
      ? mouthLevel
      : animatedMouth || 0.42
    : mouthLevel;

  const statusLabel = speaking
    ? 'Đang giảng trực tiếp...'
    : thinking
      ? 'Đang xem câu hỏi...'
      : subtitle || 'Gia sư 1-1 · Sẵn sàng';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className="relative shrink-0 rounded-full transition-shadow duration-200"
        style={
          speaking
            ? {
                boxShadow: '0 0 0 2px var(--card), 0 0 0 4px var(--tutor-accent, var(--accent))',
              }
            : undefined
        }
      >
        <EducatorPortraitSvg
          persona={persona}
          emotion={speaking ? 'encouraging' : emotion}
          mouthLevel={effectiveMouthLevel}
          blinking={blinking}
          size={size}
        />
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 ${
            speaking ? 'animate-pulse' : ''
          }`}
          style={{
            backgroundColor: speaking ? 'var(--tutor-accent, var(--accent))' : 'var(--green)',
            borderColor: 'var(--zone-tint, var(--bg))',
          }}
        />
      </div>
      <div className="min-w-0">
        <span
          className="text-xs font-bold block leading-tight truncate"
          style={{ color: 'var(--tutor-accent, var(--accent-text))' }}
        >
          {name}
        </span>
        <span
          className="text-[10.5px] block leading-tight mt-0.5 truncate"
          style={{ color: speaking ? 'var(--tutor-accent, var(--accent-text))' : 'var(--text3)' }}
        >
          {statusLabel}
        </span>
      </div>
    </div>
  );
});
