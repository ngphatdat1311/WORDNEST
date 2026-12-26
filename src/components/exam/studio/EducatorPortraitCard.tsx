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
  size?: number;
}

/**
 * Isolated portrait wrapper (T9-04): keeps the 3-5.8s natural blinking timer strictly inside
 * this leaf component so blinking NEVER re-renders ExamStudio, WordPaperEditor, or PdfExamViewer.
 */
export const EducatorPortraitCard = React.memo(function EducatorPortraitCard({
  persona,
  name,
  accentColor,
  emotion,
  mouthLevel = 0,
  size = 38,
}: EducatorPortraitCardProps) {
  const [blinking, setBlinking] = useState(false);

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

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="relative shrink-0">
        <EducatorPortraitSvg
          persona={persona}
          emotion={emotion}
          mouthLevel={mouthLevel}
          blinking={blinking}
          size={size}
        />
        <span
          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
          style={{ backgroundColor: '#16A34A', borderColor: 'var(--bg)' }}
        />
      </div>
      <div className="min-w-0">
        <span className="text-xs font-bold block leading-tight" style={{ color: accentColor }}>
          {name}
        </span>
      </div>
    </div>
  );
});
