'use client';

import React, { useId } from 'react';

export interface WordNestSticker {
  id: string;
  label: string;
  pillBg: string;
  pillText: string;
}

export const WORDNEST_STICKERS: readonly WordNestSticker[] = [
  {
    id: 'co-len',
    label: 'Cố lên 900+!',
    pillBg: '#FEF3D6',
    pillText: '#8A4B08',
  },
  {
    id: 'da-hieu',
    label: 'Đã hiểu rồi ạ!',
    pillBg: '#E6F7EE',
    pillText: '#1A6340',
  },
  {
    id: 'hoi-bai',
    label: 'Giúp mình câu này!',
    pillBg: '#FFF1E3',
    pillText: '#924312',
  },
  {
    id: 'dinh-qua',
    label: 'Đỉnh quá trời!',
    pillBg: '#FDECEC',
    pillText: '#A6231C',
  },
  {
    id: 'cam-on',
    label: 'Cảm ơn nha!',
    pillBg: '#FBF0E6',
    pillText: '#784421',
  },
  {
    id: 'ok-chot',
    label: 'Ok chốt luôn!',
    pillBg: '#E7F6EF',
    pillText: '#185A3F',
  },
  {
    id: 'on-tu',
    label: 'Đang cày từ vựng!',
    pillBg: '#EBF3FF',
    pillText: '#1E4C7A',
  },
  {
    id: 'cham-bai',
    label: 'Xem giúp bài này!',
    pillBg: '#EEF1FF',
    pillText: '#374685',
  },
  {
    id: 'bay-qua',
    label: 'Câu này bẫy quá!',
    pillBg: '#F4ECFF',
    pillText: '#62348A',
  },
  {
    id: 'vuot-moc',
    label: 'Vượt mục tiêu!',
    pillBg: '#FFF7D6',
    pillText: '#855606',
  },
  {
    id: 'xin-chao',
    label: 'Chào bạn nhé!',
    pillBg: '#FFF0E6',
    pillText: '#963F1E',
  },
  {
    id: 'nghi-ngoi',
    label: 'Nghỉ xíu nha!',
    pillBg: '#EDF1F6',
    pillText: '#334155',
  },
] as const;

export const CHAT_EMOJI_GROUPS: readonly {
  id: string;
  label: string;
  icon: string;
  emojis: readonly string[];
}[] = [
  {
    id: 'frequent',
    label: 'Thường dùng',
    icon: '🕒',
    emojis: [
      '😊', '😂', '❤️', '👍', '🔥', '🎉', '🙏', '✨', '🥰', '😭',
      '😮', '🤔', '👌', '💪', '📚', '💡', '✅', '🚀', '☕', '👏',
    ],
  },
  {
    id: 'emotions',
    label: 'Cảm xúc',
    icon: '😊',
    emojis: [
      '😀', '😄', '😁', '😆', '😅', '😂', '🤣', '🥹', '😊', '😇',
      '🙂', '😉', '😍', '🥰', '🤩', '😘', '😋', '😎', '🤔', '😮',
      '😳', '🥺', '😢', '😵‍💫',
    ],
  },
  {
    id: 'study',
    label: 'Học tập',
    icon: '📚',
    emojis: [
      '📚', '📖', '📝', '✍️', '🎧', '🎯', '💡', '🧠', '🎓', '🏆',
      '📌', '📎', '🗂️', '📅', '⏰', '✅', '💯', '📈', '🔍', '🦉',
    ],
  },
  {
    id: 'cheer',
    label: 'Cổ vũ',
    icon: '👏',
    emojis: [
      '👍', '👏', '🙌', '💪', '🤝', '👌', '✌️', '🤞', '👋', '🫶',
      '❤️', '🧡', '💛', '💚', '🎉', '🎊', '🥳', '🚀', '🔥', '🥇',
    ],
  },
  {
    id: 'symbols',
    label: 'Biểu tượng',
    icon: '✨',
    emojis: [
      '✨', '⭐', '🌟', '💫', '⚡', '🌈', '☀️', '🌙', '🍀', '☕',
      '🍵', '🍪', '💬', '💭', '❓', '❗', '🔔', '🎵', '💎', '🤍',
    ],
  },
] as const;

export const CHAT_QUICK_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🔥'] as const;

const STICKER_MAP = new Map<string, WordNestSticker>(
  WORDNEST_STICKERS.map((item) => [item.id, item])
);

const STICKER_TOKEN_REGEX = /^\[wn-sticker:([a-z0-9-]+)\]$/;

export function encodeWordNestSticker(stickerId: string): string {
  return `[wn-sticker:${stickerId}]`;
}

export function parseWordNestSticker(body: string | null | undefined): WordNestSticker | null {
  if (!body) return null;
  const match = body.trim().match(STICKER_TOKEN_REGEX);
  if (!match) return null;
  return STICKER_MAP.get(match[1]) || null;
}

export function formatChatPreviewBody(body: string | null | undefined): string {
  if (!body) return '';
  if (body.trim() === '[Hình ảnh]') {
    return '🖼️ Hình ảnh';
  }
  const sticker = parseWordNestSticker(body);
  if (sticker) {
    return `🦉 [Sticker] ${sticker.label}`;
  }
  return body;
}

const INK = '#52311C';

function Sparkle({
  x,
  y,
  r = 4,
  fill = '#FBBF24',
  stroke,
}: {
  x: number;
  y: number;
  r?: number;
  fill?: string;
  stroke?: string;
}) {
  const inner = r * 0.34;
  return (
    <path
      d={`M ${x} ${y - r} Q ${x + inner} ${y - inner} ${x + r} ${y} Q ${x + inner} ${y + inner} ${x} ${y + r} Q ${x - inner} ${y + inner} ${x - r} ${y} Q ${x - inner} ${y - inner} ${x} ${y - r} Z`}
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke ? 0.9 : 0}
      strokeLinejoin="round"
    />
  );
}

function OwlDefs({ uid }: { uid: string }) {
  return (
    <defs>
      <linearGradient id={`${uid}-body`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#C28D60" />
        <stop offset="55%" stopColor="#9E6A42" />
        <stop offset="100%" stopColor="#7C4E2B" />
      </linearGradient>
      <linearGradient id={`${uid}-wing`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#A67046" />
        <stop offset="100%" stopColor="#6D4324" />
      </linearGradient>
      <linearGradient id={`${uid}-belly`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFF8EB" />
        <stop offset="100%" stopColor="#FCE7C8" />
      </linearGradient>
      <linearGradient id={`${uid}-beak`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFC043" />
        <stop offset="100%" stopColor="#E37C16" />
      </linearGradient>
      <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFE98A" />
        <stop offset="50%" stopColor="#F5BA2A" />
        <stop offset="100%" stopColor="#CC840A" />
      </linearGradient>
      <radialGradient id={`${uid}-bulb-glow`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FFE97D" stopOpacity="0.9" />
        <stop offset="55%" stopColor="#FCD34D" stopOpacity="0.32" />
        <stop offset="100%" stopColor="#FCD34D" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

function OwlFeet() {
  return (
    <g stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M 41 99 C 40 104, 44 106, 46 102 C 47 106, 51 106, 52 102 C 54 106, 57 104, 55 99 Z"
        fill="#EE9B32"
      />
      <path
        d="M 65 99 C 63 104, 66 106, 68 102 C 69 106, 73 106, 74 102 C 76 106, 80 104, 79 99 Z"
        fill="#EE9B32"
      />
    </g>
  );
}

function OwlTorso({
  uid,
  showDefaultMask = true,
  blushStrong = false,
}: {
  uid: string;
  showDefaultMask?: boolean;
  blushStrong?: boolean;
}) {
  return (
    <g>
      {/* Plump chubby body + ear tufts */}
      <path
        d="M 33 42 C 28 31, 35 27, 45 34 Q 60 29, 75 34 C 85 27, 92 31, 87 42 C 94 52, 95 66, 92 80 C 89 94, 77 100, 60 100 C 43 100, 31 94, 28 80 C 25 66, 26 52, 33 42 Z"
        fill={`url(#${uid}-body)`}
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Cute inner ear tuft highlights */}
      <path d="M 35 39 C 34 34, 38 33, 42 36" fill="none" stroke="#D9A87E" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path d="M 85 39 C 86 34, 82 33, 78 36" fill="none" stroke="#D9A87E" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      {/* Cream heart-shaped facial disc */}
      {showDefaultMask && (
        <path
          d="M 60 44 C 51 35, 34 38, 33 54 C 32 67, 45 72, 60 67 C 75 72, 88 67, 87 54 C 86 38, 69 35, 60 44 Z"
          fill="#FFF6E8"
          stroke="#E5C59E"
          strokeWidth="1.6"
        />
      )}
      {/* Little forehead feather V */}
      <path d="M 56 36 L 60 40 L 64 36" fill="none" stroke="#7A4B2A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
      {/* Cream belly */}
      <path
        d="M 37.5 85 C 37.5 72.5, 82.5 72.5, 82.5 85 C 82.5 94.5, 73 98.8, 60 98.8 C 47 98.8, 37.5 94.5, 37.5 85 Z"
        fill={`url(#${uid}-belly)`}
      />
      {/* Subtle belly feather scallops */}
      <g fill="none" stroke="#D4AA7D" strokeWidth="1.7" strokeLinecap="round" opacity="0.85">
        <path d="M 46.5 80.5 Q 50.5 84.5 54.5 80.5" />
        <path d="M 56 82 Q 60 86 64 82" />
        <path d="M 65.5 80.5 Q 69.5 84.5 73.5 80.5" />
        <path d="M 50.5 89 Q 55 93 59.5 89" />
        <path d="M 60.5 89 Q 65 93 69.5 89" />
      </g>
      {/* Rosy cheeks */}
      <ellipse cx="38.5" cy="62.5" rx={blushStrong ? 6 : 5} ry={blushStrong ? 3.5 : 2.9} fill="#F48F94" opacity={blushStrong ? 0.78 : 0.58} />
      <ellipse cx="81.5" cy="62.5" rx={blushStrong ? 6 : 5} ry={blushStrong ? 3.5 : 2.9} fill="#F48F94" opacity={blushStrong ? 0.78 : 0.58} />
      {blushStrong && (
        <g stroke="#E0606A" strokeWidth="1.2" strokeLinecap="round" opacity="0.7">
          <path d="M 35 61.5 L 36.8 63.5" />
          <path d="M 39 61.5 L 40.8 63.5" />
          <path d="M 79.2 61.5 L 81 63.5" />
          <path d="M 83.2 61.5 L 85 63.5" />
        </g>
      )}
    </g>
  );
}

function OwlBeak({ open = false, wavy = false }: { open?: boolean; wavy?: boolean }) {
  if (wavy) {
    return (
      <path
        d="M 55.5 60.5 Q 60 57.5 64.5 60.5 Q 63 66 60 66.8 Q 57 66 55.5 60.5 Z"
        fill="#F29F24"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    );
  }
  if (open) {
    return (
      <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
        <path d="M 54.5 59.5 Q 60 56.5 65.5 59.5 L 60 68.2 Z" fill="#F5A623" />
        <path d="M 56.8 61.2 Q 60 65.8 63.2 61.2 Q 60 60 56.8 61.2 Z" fill="#C94B38" />
        <path d="M 58.6 63.6 Q 60 62.5 61.4 63.6 L 60 65.5 Z" fill="#F08080" stroke="none" />
      </g>
    );
  }
  return (
    <path
      d="M 55 59.5 Q 60 57 65 59.5 Q 62.8 65.5 60 67.2 Q 57.2 65.5 55 59.5 Z"
      fill="#F5A623"
      stroke={INK}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  );
}

function OwlRoundEyes({
  pupilDx = 0,
  pupilDy = 0,
  radius = 6.2,
  sparkle = false,
  bigCatchlight = false,
}: {
  pupilDx?: number;
  pupilDy?: number;
  radius?: number;
  sparkle?: boolean;
  bigCatchlight?: boolean;
}) {
  const centers = [47, 73];
  return (
    <g>
      {centers.map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={53} r={8.6} fill="#FFFFFF" stroke={INK} strokeWidth="1.9" />
          <circle cx={cx + pupilDx} cy={53.2 + pupilDy} r={radius} fill="#2B190E" />
          {sparkle ? (
            <>
              <Sparkle x={cx + pupilDx - 1.6} y={51 + pupilDy} r={3.6} fill="#FFFFFF" />
              <circle cx={cx + pupilDx + 2.4} cy={56.2 + pupilDy} r={1.3} fill="#FFFFFF" />
            </>
          ) : (
            <>
              <circle
                cx={cx + pupilDx - 2}
                cy={50.6 + pupilDy}
                r={bigCatchlight ? 2.8 : 2.2}
                fill="#FFFFFF"
              />
              <circle cx={cx + pupilDx + 2.2} cy={55.8 + pupilDy} r={bigCatchlight ? 1.4 : 1.05} fill="#FFFFFF" />
            </>
          )}
        </g>
      ))}
    </g>
  );
}

function WingRestLeft({ uid }: { uid: string }) {
  return (
    <path
      d="M 31 66 C 22 68, 20 82, 28 88 C 33 91, 36 82, 34 70 Z"
      fill={`url(#${uid}-wing)`}
      stroke={INK}
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  );
}

function WingRestRight({ uid }: { uid: string }) {
  return (
    <path
      d="M 89 66 C 98 68, 100 82, 92 88 C 87 91, 84 82, 86 70 Z"
      fill={`url(#${uid}-wing)`}
      stroke={INK}
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  );
}

function owlTransform({
  dx = 0,
  dy = 0,
  rotate = 0,
  scale = 1,
}: {
  dx?: number;
  dy?: number;
  rotate?: number;
  scale?: number;
}): string {
  const parts: string[] = [];
  if (dx !== 0 || dy !== 0) parts.push(`translate(${dx} ${dy})`);
  if (rotate !== 0) parts.push(`rotate(${rotate} 60 66)`);
  if (scale !== 1) parts.push(`translate(60 104) scale(${scale}) translate(-60 -104)`);
  return parts.join(' ');
}

function renderOwlStickerArtwork(stickerId: string, uid: string): React.ReactNode {
  switch (stickerId) {
    case 'co-len':
      return (
        <>
          <OwlDefs uid={uid} />
          {/* Energetic sparkles */}
          <Sparkle x={18} y={32} r={5.5} fill="#FBBF24" stroke="#C27D0E" />
          <Sparkle x={26} y={17} r={3.6} fill="#F97316" />
          <Sparkle x={106} y={64} r={4.5} fill="#FBBF24" stroke="#C27D0E" />
          <path d="M 14 58 L 21 56" stroke="#E07A1F" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
          <path d="M 15 66 L 20 65" stroke="#E07A1F" strokeWidth="2" strokeLinecap="round" opacity="0.6" />

          <g transform={owlTransform({ dx: -3, dy: 4, rotate: -3, scale: 0.94 })}>
            {/* Fluttering headband tails behind right side */}
            <path
              d="M 86 41 C 95 36, 102 31, 109 33 C 106 39, 98 43, 88 45 Z"
              fill="#D95338"
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M 87 44 C 96 44, 103 42, 108 47 C 103 50, 96 49, 88 47 Z"
              fill="#C44128"
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <OwlFeet />
            <OwlTorso uid={uid} />
            {/* Headband across forehead */}
            <path
              d="M 31 44 Q 60 35, 89 44 L 88 37.5 Q 60 28.5, 32 37.5 Z"
              fill="#D95338"
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M 34 40.5 Q 60 32.5, 86 40.5" fill="none" stroke="#FFF3DF" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="87.5" cy="42.5" r="3.2" fill="#D95338" stroke={INK} strokeWidth="1.8" />
            {/* Determined happy eyes + brows */}
            <OwlRoundEyes pupilDy={-0.6} radius={5.9} bigCatchlight />
            <path d="M 39 45.5 Q 46 43 52 46" fill="none" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
            <path d="M 68 46 Q 74 43 81 45.5" fill="none" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
            <OwlBeak open />
            {/* Left wing cheering fist raised */}
            <path
              d="M 30 68 C 19 63, 14 50, 21 44 C 26 41, 32 48, 34 57 C 35 61, 34 65, 30 68 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Right wing holding up mini rocket */}
            <path
              d="M 88 68 C 98 64, 102 53, 97 46 C 93 42, 87 48, 86 58 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
          {/* Cute Mini Rocket launched up-right */}
          <g transform="translate(97 29) rotate(22)">
            {/* Rocket exhaust flame */}
            <path d="M -5 16 Q 0 28 5 16 Z" fill="#F97316" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M -2.5 16 Q 0 23 2.5 16 Z" fill="#FFE066" />
            {/* Fins */}
            <path d="M -6.5 8 L -12 15 L -5.5 14 Z" fill="#D95338" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M 6.5 8 L 12 15 L 5.5 14 Z" fill="#D95338" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            {/* Body */}
            <path
              d="M -7 14 C -7 2, -5 -10, 0 -17 C 5 -10, 7 2, 7 14 Z"
              fill="#FFF8EE"
              stroke={INK}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* Nose cone */}
            <path d="M -4.9 -7 C -3.4 -12, -1.6 -15, 0 -17 C 1.6 -15, 3.4 -12, 4.9 -7 Z" fill="#E14D36" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            {/* Porthole */}
            <circle cx="0" cy="3" r="3.4" fill="#60A5FA" stroke={INK} strokeWidth="1.5" />
            <circle cx="-1" cy="2" r="1" fill="#FFFFFF" opacity="0.85" />
          </g>
        </>
      );

    case 'da-hieu':
      return (
        <>
          <OwlDefs uid={uid} />
          {/* Lightbulb aura glow */}
          <circle cx="60" cy="19" r="21" fill={`url(#${uid}-bulb-glow)`} />
          {/* Radiating golden rays */}
          <g stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round">
            <path d="M 60 3 L 60 6.5" />
            <path d="M 43 9 L 46 11.5" />
            <path d="M 77 9 L 74 11.5" />
            <path d="M 38 21 L 42 21" />
            <path d="M 82 21 L 78 21" />
          </g>
          {/* Glowing lightbulb */}
          <g transform="translate(60 19)">
            <path
              d="M -8 -2 A 8.5 8.5 0 1 1 8 -2 C 8 2.5 5 4.8 4.4 8.2 L -4.4 8.2 C -5 4.8 -8 2.5 -8 -2 Z"
              fill="#FFE45E"
              stroke={INK}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path d="M -3.5 -3.5 A 4.8 4.8 0 0 1 0.5 -7.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.9" />
            <path d="M -2.5 4.5 L -1.2 1 L 0 3 L 1.2 1 L 2.5 4.5" fill="none" stroke="#C27D0E" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="-4" y="8" width="8" height="4.8" rx="1.8" fill="#CBD5E1" stroke={INK} strokeWidth="1.7" />
            <path d="M -3.2 10.4 L 3.2 10.4" stroke="#64748B" strokeWidth="1.2" />
          </g>

          <Sparkle x={24} y={37} r={4.5} fill="#FBBF24" stroke="#C27D0E" />
          <Sparkle x={97} y={35} r={5} fill="#FBBF24" stroke="#C27D0E" />

          <g transform={owlTransform({ dy: 8, scale: 0.9 })}>
            <OwlFeet />
            <OwlTorso uid={uid} />
            <OwlRoundEyes sparkle radius={6.4} />
            <OwlBeak open />
            <WingRestLeft uid={uid} />
            {/* Right wing raised in cheerful Aha gesture */}
            <path
              d="M 88 67 C 98 63, 105 51, 99 45 C 94 42, 89 49, 87 58 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        </>
      );

    case 'hoi-bai':
      return (
        <>
          <OwlDefs uid={uid} />
          <g transform={owlTransform({ dx: -5, dy: 5, rotate: -4, scale: 0.93 })}>
            <OwlFeet />
            <OwlTorso uid={uid} />
            <OwlRoundEyes pupilDx={1.6} pupilDy={-1.5} radius={6.2} />
            {/* Curious uneven eyebrows */}
            <path d="M 39 43 Q 46 39 52 44" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <path d="M 68 45.5 Q 74 44 80 46" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <OwlBeak />
            {/* Open mini book held in front of belly */}
            <g transform="translate(56 84) rotate(3)">
              {/* Book cover */}
              <path
                d="M -23 -8 L 0 -5 L 23 -8 L 22 10 L 0 13 L -22 10 Z"
                fill="#3E7C6B"
                stroke={INK}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Left & right cream pages */}
              <path
                d="M -20 -10 Q -9 -11.5 0 -7 L 0 9.5 Q -9 6 -20 7.5 Z"
                fill="#FFFDF6"
                stroke={INK}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M 20 -10 Q 9 -11.5 0 -7 L 0 9.5 Q 9 6 20 7.5 Z"
                fill="#FFF8EB"
                stroke={INK}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Subtle text lines */}
              <g stroke="#B89B7A" strokeWidth="1.3" strokeLinecap="round">
                <path d="M -15 -4.5 L -4 -3" />
                <path d="M -15 -0.5 L -5 1" />
                <path d="M -14 3.5 L -6 4.8" />
                <path d="M 4 -3 L 15 -4.5" />
                <path d="M 5 1 L 15 -0.5" />
                <path d="M 6 4.8 L 14 3.5" />
              </g>
            </g>
            {/* Both wings cuddling the open book */}
            <path
              d="M 30 69 C 24 76, 26 88, 36 90 C 40 90, 41 82, 36 73 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M 88 70 C 93 78, 88 90, 77 90 C 73 90, 73 82, 79 73 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </g>
          {/* Cute floating ? speech bubble */}
          <g transform="translate(94 27)">
            <path
              d="M -15 -9 C -15 -16, 15 -16, 15 -9 L 15 4 C 15 11, 4 12, -2 12 L -9 18 L -8 11 C -13 10, -15 8, -15 4 Z"
              fill="#FFF4E6"
              stroke="#C9592B"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Vector question mark */}
            <path
              d="M -4.5 -5.5 C -4.5 -9.5, 4.5 -9.5, 4.5 -5 C 4.5 -1.8, 0 -1.3, 0 2.5"
              fill="none"
              stroke="#C94B22"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <circle cx="0" cy="7" r="1.8" fill="#C94B22" />
          </g>
        </>
      );

    case 'dinh-qua':
      return (
        <>
          <OwlDefs uid={uid} />
          {/* Stylish flame backdrop */}
          <path
            d="M 22 92 C 12 73, 18 52, 29 44 C 28 32, 35 20, 44 26 C 48 12, 60 6, 67 22 C 74 10, 86 16, 86 30 C 97 24, 104 38, 97 50 C 107 62, 106 82, 96 93 Z"
            fill="#F95D31"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M 29 90 C 21 73, 25 56, 35 48 C 36 37, 42 29, 49 34 C 52 21, 61 17, 66 29 C 72 20, 80 26, 80 38 C 89 35, 94 46, 89 56 C 97 66, 97 80, 90 90 Z"
            fill="#FBB03B"
          />
          <path
            d="M 36 88 C 32 76, 36 62, 44 54 C 48 44, 57 38, 63 45 C 70 40, 77 48, 80 58 C 86 68, 86 80, 82 88 Z"
            fill="#FFE680"
          />

          <Sparkle x={16} y={40} r={4.5} fill="#FFE066" stroke="#C27D0E" />
          <Sparkle x={105} y={39} r={4.5} fill="#FFE066" stroke="#C27D0E" />

          <g transform={owlTransform({ dy: 6, scale: 0.93 })}>
            <OwlFeet />
            <OwlTorso uid={uid} />
            {/* Confident smiling open beak */}
            <OwlBeak open />
            {/* Sleek dark sunglasses */}
            <g>
              <path
                d="M 33 49 Q 46 46 57.5 49.5 L 55.5 58.5 Q 46 63.5 35.5 58 Z"
                fill="#1F242D"
                stroke="#0F172A"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M 62.5 49.5 Q 74 46 87 49 L 84.5 58 Q 74 63.5 64.5 58.5 Z"
                fill="#1F242D"
                stroke="#0F172A"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path d="M 56.5 50.5 Q 60 48.5 63.5 50.5" fill="none" stroke="#F5B82E" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 31 48.5 L 34 49.5" stroke="#F5B82E" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 86 49.5 L 89 48.5" stroke="#F5B82E" strokeWidth="2.4" strokeLinecap="round" />
              {/* Diagonal crisp lens reflections */}
              <path d="M 39 50 L 36.5 56" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
              <path d="M 44 49.5 L 40.5 57.5" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.45" />
              <path d="M 68 50 L 65.5 56" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
              <Sparkle x={50} y={53} r={2.8} fill="#FFE066" />
              <Sparkle x={79} y={53} r={2.8} fill="#FFE066" />
            </g>
            {/* Both wings thrown up triumphantly */}
            <path
              d="M 29 66 C 17 60, 13 46, 21 41 C 27 38, 32 46, 33 56 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M 91 66 C 103 60, 107 46, 99 41 C 93 38, 88 46, 87 56 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        </>
      );

    case 'cam-on':
      return (
        <>
          <OwlDefs uid={uid} />
          {/* Floating mini hearts */}
          <path
            d="M 20 35 C 20 31, 25 31, 26 34 C 27 31, 32 31, 32 35 C 32 39, 26 43, 26 43 C 26 43, 20 39, 20 35 Z"
            fill="#F47272"
            stroke="#B43B3B"
            strokeWidth="1.2"
          />
          <path
            d="M 33 21 C 33 18.5, 36.2 18.5, 36.8 20.5 C 37.4 18.5, 40.6 18.5, 40.6 21 C 40.6 23.5, 36.8 26, 36.8 26 C 36.8 26, 33 23.5, 33 21 Z"
            fill="#F89B9B"
          />

          <g transform={owlTransform({ dx: -7, dy: 5, scale: 0.94 })}>
            <OwlFeet />
            <OwlTorso uid={uid} blushStrong />
            {/* Happy closed crescent eyes */}
            <path d="M 40 54.5 Q 47 47.5 54 54.5" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
            <path d="M 66 54.5 Q 73 47.5 80 54.5" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
            <OwlBeak />
            {/* Plump warm heart hugged against belly */}
            <g transform="translate(60 82)">
              <path
                d="M 0 13.5 C -2 12, -16 3, -16 -5.5 C -16 -12.5, -6.5 -14.5, 0 -7 C 6.5 -14.5, 16 -12.5, 16 -5.5 C 16 3, 2 12, 0 13.5 Z"
                fill="#EF5B5B"
                stroke="#8F2D2D"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M -10 -5.5 C -10 -9, -6.5 -10.2, -4.5 -8.5"
                fill="none"
                stroke="#FFD4D4"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.85"
              />
            </g>
            {/* Wings hugging heart snugly */}
            <path
              d="M 30 69 C 28 80, 34 90, 47 88 C 51 87, 49 78, 41 72 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M 90 69 C 92 80, 86 90, 73 88 C 69 87, 71 78, 79 72 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </g>

          {/* Steaming warm coffee cup on the right */}
          <g transform="translate(95 82)">
            {/* Steam wisps */}
            <path d="M -3 -12 C -5 -16, 0 -19, -2 -24" fill="none" stroke="#B68B6B" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
            <path d="M 4 -12 C 6 -16, 1 -19, 3 -23" fill="none" stroke="#B68B6B" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            {/* Handle */}
            <path d="M 8.5 -4 C 14.5 -4, 14.5 6, 8 6" fill="none" stroke="#FFF4E6" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M 8.5 -4 C 14.5 -4, 14.5 6, 8 6" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
            {/* Cup body */}
            <path
              d="M -10 -7 L 10 -7 L 8.5 7.5 C 8 11, -8 11, -8.5 7.5 Z"
              fill="#FFF8EE"
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Cozy caramel sleeve */}
            <path d="M -9.2 -1.5 L 9.2 -1.5 L 8.6 4.5 L -8.6 4.5 Z" fill="#C2814C" stroke={INK} strokeWidth="1.2" />
            {/* Coffee rim */}
            <ellipse cx="0" cy="-7" rx="10" ry="2.8" fill="#6F4427" stroke={INK} strokeWidth="1.7" />
          </g>
        </>
      );

    case 'ok-chot':
      return (
        <>
          <OwlDefs uid={uid} />
          <Sparkle x={24} y={35} r={4.2} fill="#34D399" stroke="#157347" />
          <Sparkle x={109} y={48} r={3.5} fill="#FBBF24" />

          <g transform={owlTransform({ dx: -5, dy: 5, scale: 0.95 })}>
            <OwlFeet />
            <OwlTorso uid={uid} />
            {/* Left round happy eye */}
            <circle cx={47} cy={53} r={8.6} fill="#FFFFFF" stroke={INK} strokeWidth="1.9" />
            <circle cx={47} cy={53.2} r={6.1} fill="#2B190E" />
            <circle cx={45} cy={50.6} r={2.3} fill="#FFFFFF" />
            <circle cx={49.2} cy={55.8} r={1.1} fill="#FFFFFF" />
            {/* Right adorable winking eye */}
            <path d="M 65.5 53.5 Q 73 46.5 80.5 53.5" fill="none" stroke={INK} strokeWidth="2.9" strokeLinecap="round" />
            <path d="M 79.5 51.5 L 82.5 50" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
            <OwlBeak open />
            <WingRestLeft uid={uid} />
            {/* Cute wing thumbs-up gesture */}
            <g transform="translate(88 73)">
              <path
                d="M -4 -3 C 0 -8, 1 -16, 5 -16 C 9.5 -16, 10 -8, 8 -3 C 14 -3, 16 1, 15 6 C 14.5 11, 9 13, 1 12 C -5 11, -7 4, -4 -3 Z"
                fill={`url(#${uid}-wing)`}
                stroke={INK}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {/* Little feather fold lines */}
              <path d="M 5 1 L 12 1" stroke="#52311C" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
              <path d="M 5 5.5 L 12 5.5" stroke="#52311C" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
            </g>
          </g>

          {/* Crisp green check badge */}
          <g transform="translate(94 29)">
            <circle cx="0" cy="0" r="15" fill="#22A06B" stroke="#FFFFFF" strokeWidth="3" />
            <circle cx="0" cy="0" r="15" fill="none" stroke="#156C47" strokeWidth="2" />
            <path
              d="M -6.8 0.5 L -2 5.5 L 7.2 -4.8"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </>
      );

    case 'on-tu':
      return (
        <>
          <OwlDefs uid={uid} />
          <Sparkle x={20} y={29} r={4.2} fill="#60A5FA" stroke="#2563EB" />
          <Sparkle x={88} y={24} r={3.8} fill="#FBBF24" />

          <g transform={owlTransform({ dx: -8, dy: 5, scale: 0.93 })}>
            {/* Cute pencil tucked behind left ear */}
            <g transform="translate(27 32) rotate(-32)">
              <rect x="-3" y="-12" width="6" height="16" rx="1" fill="#F5BE2E" stroke={INK} strokeWidth="1.6" />
              <rect x="-3" y="-16" width="6" height="4.5" rx="1" fill="#F29AA6" stroke={INK} strokeWidth="1.5" />
            </g>
            <OwlFeet />
            <OwlTorso uid={uid} />
            <OwlRoundEyes radius={5.6} bigCatchlight />
            {/* Round gold-rimmed study glasses */}
            <g fill="rgba(224,242,254,0.22)" stroke="#B5741E" strokeWidth="2.5">
              <circle cx="47" cy="53" r="11.2" />
              <circle cx="73" cy="53" r="11.2" />
              <path d="M 58.2 52.5 Q 60 50.5 61.8 52.5" fill="none" strokeLinecap="round" />
              <path d="M 35.8 51.5 L 31 49.5" strokeLinecap="round" />
              <path d="M 84.2 51.5 L 89 49.5" strokeLinecap="round" />
            </g>
            {/* Subtle lens glare */}
            <path d="M 41 46.5 L 38.5 50" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
            <path d="M 67 46.5 L 64.5 50" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
            <OwlBeak />
            <WingRestLeft uid={uid} />
            {/* Mini flashcard held in front */}
            <g transform="translate(72 82) rotate(-10)">
              <rect x="-13" y="-9" width="26" height="18" rx="3" fill="#FFFDF6" stroke={INK} strokeWidth="1.9" />
              <rect x="-13" y="-9" width="26" height="5" rx="2" fill="#60A5FA" stroke={INK} strokeWidth="1.5" />
              <path d="M -8 0 L 8 0" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M -8 4.2 L 4 4.2" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" />
            </g>
            <path
              d="M 88 68 C 96 74, 92 88, 82 88 C 78 88, 77 80, 82 72 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </g>

          {/* Colorful stack of vocabulary flashcards on right */}
          <g transform="translate(96 81)">
            <g transform="rotate(8)">
              <rect x="-13" y="-12" width="26" height="28" rx="3" fill="#86EFAC" stroke={INK} strokeWidth="1.8" />
            </g>
            <g transform="translate(-1 -2) rotate(-5)">
              <rect x="-13" y="-12" width="26" height="28" rx="3" fill="#FDE68A" stroke={INK} strokeWidth="1.8" />
            </g>
            <g transform="translate(1 -5) rotate(2)">
              <rect x="-13" y="-13" width="26" height="28" rx="3" fill="#FFFDF8" stroke={INK} strokeWidth="1.9" />
              <rect x="-13" y="-13" width="26" height="6" rx="2.5" fill="#F28B66" stroke={INK} strokeWidth="1.5" />
              <path d="M -8 -1 L 8 -1" stroke="#52311C" strokeWidth="1.7" strokeLinecap="round" />
              <path d="M -8 4 L 5 4" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M -8 8.5 L 7 8.5" stroke="#CBD5E1" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </g>
        </>
      );

    case 'cham-bai':
      return (
        <>
          <OwlDefs uid={uid} />
          <Sparkle x={20} y={32} r={3.6} fill="#93A5F6" />
          <Sparkle x={99} y={30} r={4.2} fill="#FBBF24" />

          <g transform={owlTransform({ dx: 2, dy: 5, rotate: -2, scale: 0.94 })}>
            <OwlFeet />
            <OwlTorso uid={uid} />
            {/* Earnest pleading big eyes */}
            <OwlRoundEyes radius={6.8} bigCatchlight />
            <path d="M 41 44 Q 46 42.5 52 40.5" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" opacity="0.85" />
            <path d="M 68 40.5 Q 74 42.5 79 44" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" opacity="0.85" />
            <OwlBeak />
            {/* Left wing steadying notepad */}
            <path
              d="M 32 70 C 22 76, 20 88, 30 90 C 35 90, 36 82, 34 74 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Right wing holding yellow pencil */}
            <path
              d="M 88 68 C 97 73, 97 86, 86 88 C 82 88, 82 80, 86 73 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </g>

          {/* Lined cream notepad/clipboard on bottom-left */}
          <g transform="translate(28 79) rotate(-9)">
            <rect x="-15" y="-17" width="30" height="36" rx="4" fill="#B57A4A" stroke={INK} strokeWidth="2" />
            <rect x="-12" y="-13" width="24" height="29" rx="2" fill="#FFFDF6" stroke={INK} strokeWidth="1.4" />
            <rect x="-6.5" y="-20" width="13" height="6.5" rx="2" fill="#CBD5E1" stroke={INK} strokeWidth="1.6" />
            {/* Checklist rows */}
            <g strokeLinecap="round" strokeLinejoin="round">
              <path d="M -8.5 -6 L -6.5 -4 L -3.5 -8" fill="none" stroke="#22A06B" strokeWidth="1.8" />
              <path d="M -0.5 -5.5 L 8.5 -5.5" stroke="#64748B" strokeWidth="1.5" />
              <path d="M -8.5 1.5 L -6.5 3.5 L -3.5 -0.5" fill="none" stroke="#22A06B" strokeWidth="1.8" />
              <path d="M -0.5 2 L 8.5 2" stroke="#64748B" strokeWidth="1.5" />
              <circle cx="-6" cy="9.5" r="1.6" fill="#F59E0B" />
              <path d="M -0.5 9.5 L 7 9.5" stroke="#94A3B8" strokeWidth="1.5" />
            </g>
          </g>

          {/* Chunky yellow wooden pencil on right */}
          <g transform="translate(94 69) rotate(32)">
            {/* Pink eraser */}
            <rect x="-4.5" y="-22" width="9" height="7" rx="2.5" fill="#F29AA6" stroke={INK} strokeWidth="1.8" />
            {/* Metal ferrule */}
            <rect x="-4.5" y="-16" width="9" height="4.5" fill="#CBD5E1" stroke={INK} strokeWidth="1.7" />
            {/* Yellow body */}
            <rect x="-4.5" y="-11.5" width="9" height="24" fill="#F8C63D" stroke={INK} strokeWidth="1.8" />
            <path d="M -1.5 -11.5 L -1.5 12.5" stroke="#FFE694" strokeWidth="1.8" />
            {/* Sharpened wood tip */}
            <path d="M -4.5 12.5 L 0 21.5 L 4.5 12.5 Z" fill="#F5D3A8" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M -1.6 18.2 L 0 21.5 L 1.6 18.2 Z" fill="#2B190E" />
          </g>
        </>
      );

    case 'bay-qua':
      return (
        <>
          <OwlDefs uid={uid} />
          {/* Dizzy spinning halo + stars above head */}
          <ellipse
            cx="60"
            cy="21"
            rx="22"
            ry="6.5"
            fill="none"
            stroke="#A78BFA"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          <Sparkle x={38} y={20} r={5} fill="#FBBF24" stroke="#B45309" />
          <Sparkle x={83} y={22} r={4.2} fill="#C084FC" stroke="#6D28D9" />
          {/* Little comic shock ticks on upper right */}
          <g stroke="#9333EA" strokeWidth="2.1" strokeLinecap="round" opacity="0.7">
            <path d="M 96 42 L 103 38" />
            <path d="M 99 50 L 106 49" />
          </g>

          <g transform={owlTransform({ dy: 8, rotate: 4, scale: 0.91 })}>
            <OwlFeet />
            <OwlTorso uid={uid} />
            {/* Cute swirly spiral dizzy eyes */}
            {[47, 73].map((cx) => (
              <g key={cx}>
                <circle cx={cx} cy={53} r={8.6} fill="#FFFFFF" stroke={INK} strokeWidth="1.9" />
                <path
                  d={`M ${cx} 53 C ${cx + 2} 51.5, ${cx + 2.5} 55, ${cx} 55.5 C ${cx - 3.5} 56, ${cx - 4.2} 50, ${cx} 49.5 C ${cx + 5} 49, ${cx + 6} 56.5, ${cx} 57.5 C ${cx - 5.5} 58, ${cx - 6.5} 49.5, ${cx - 1.5} 47.5`}
                  fill="none"
                  stroke="#3B234A"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </g>
            ))}
            <OwlBeak wavy />
            {/* Both wings raised out in panic */}
            <path
              d="M 29 68 C 17 65, 13 55, 19 49 C 24 46, 30 53, 32 61 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M 91 68 C 103 65, 107 55, 101 49 C 96 46, 90 53, 88 61 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>

          {/* Glossy sky-blue cartoon sweat drop */}
          <g transform="translate(26 42) rotate(-14)">
            <path
              d="M 0 -9 C 4.5 -2, 7 2.5, 7 6.5 A 7 7 0 0 1 -7 6.5 C -7 2.5, -4.5 -2, 0 -9 Z"
              fill="#60C5FA"
              stroke="#1D4ED8"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <ellipse cx="-2.2" cy="5.2" rx="1.7" ry="3.2" fill="#FFFFFF" opacity="0.82" />
          </g>
        </>
      );

    case 'vuot-moc':
      return (
        <>
          <OwlDefs uid={uid} />
          {/* Festive confetti & ribbon dots */}
          <g>
            <circle cx={17} cy={30} r={3} fill="#EF5B5B" />
            <circle cx={24} cy={18} r={2.2} fill="#22A06B" />
            <rect x={13} y={48} width={6} height={3.2} rx={1} transform="rotate(-28 16 49.5)" fill="#FBBF24" />
            <circle cx={104} cy={24} r={2.8} fill="#3B82F6" />
            <rect x={97} y={13} width={6.5} height={3.2} rx={1} transform="rotate(32 100 14.5)" fill="#EF5B5B" />
            <rect x={103} y={43} width={6} height={3.2} rx={1} transform="rotate(20 106 44.5)" fill="#22A06B" />
            <Sparkle x={20} y={66} r={4} fill="#FBBF24" />
            <Sparkle x={108} y={59} r={3.6} fill="#F59E0B" />
          </g>

          <g transform={owlTransform({ dx: -6, dy: 9, scale: 0.91 })}>
            <OwlFeet />
            <OwlTorso uid={uid} />
            {/* Joyful proud smiling curved eyes */}
            <path d="M 39.5 54 Q 47 46 54.5 54" fill="none" stroke={INK} strokeWidth="2.9" strokeLinecap="round" />
            <path d="M 65.5 54 Q 73 46 80.5 54" fill="none" stroke={INK} strokeWidth="2.9" strokeLinecap="round" />
            <OwlBeak open />
            {/* Left wing cheering up */}
            <path
              d="M 29 66 C 17 59, 15 47, 22 43 C 28 40, 32 48, 33 58 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <WingRestRight uid={uid} />

            {/* Graduation cap on crown */}
            <g transform="translate(60 29) rotate(-4)">
              {/* Skullcap base */}
              <path
                d="M -17 4 L 17 4 L 15 13 C 6 17, -6 17, -15 13 Z"
                fill="#293548"
                stroke={INK}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Diamond mortarboard */}
              <polygon
                points="0,-13 30,-2 0,9 -30,-2"
                fill="#334155"
                stroke={INK}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {/* Subtle highlight edge */}
              <path d="M 0 -10 L 23 -2" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
              {/* Center gold button & dangling tassel */}
              <circle cx="0" cy="-2" r="2.7" fill="#F5B82E" stroke={INK} strokeWidth="1.2" />
              <path d="M 0 -2 Q 16 1, 21 15" fill="none" stroke="#F5B82E" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M 18.5 14 L 23.5 14 L 24.5 23 L 17.5 23 Z" fill="#E6A10E" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
            </g>
          </g>

          {/* Shiny gold trophy held proudly on bottom-right */}
          <g transform="translate(92 78) rotate(6)">
            {/* Handles */}
            <path d="M -11 -13 C -19 -13, -19 -1, -9 -1" fill="none" stroke="#D9940B" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M 11 -13 C 19 -13, 19 -1, 9 -1" fill="none" stroke="#D9940B" strokeWidth="3.2" strokeLinecap="round" />
            {/* Cup */}
            <path
              d="M -12 -17 L 12 -17 L 10 -3 C 9 4, 4 6, 0 6 C -4 6, -9 4, -10 -3 Z"
              fill={`url(#${uid}-gold)`}
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Cup shine */}
            <path d="M -6.5 -14 L -5 -4" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            <Sparkle x={0} y={-6} r={3.6} fill="#FFFBEB" />
            {/* Stem & base */}
            <rect x="-3" y="6" width="6" height="6" fill="#E6A10E" stroke={INK} strokeWidth="1.6" />
            <rect x="-9" y="12" width="18" height="5.5" rx="2" fill="#8C5828" stroke={INK} strokeWidth="1.8" />
          </g>
        </>
      );

    case 'xin-chao':
      return (
        <>
          <OwlDefs uid={uid} />
          {/* Friendly greeting wave arcs */}
          <g fill="none" stroke="#D9772B" strokeWidth="2.4" strokeLinecap="round">
            <path d="M 101 38 C 107 43, 108 50, 105 56" />
            <path d="M 107 34 C 114 41, 115 51, 111 59" opacity="0.65" />
          </g>
          <Sparkle x={22} y={35} r={4.2} fill="#FBBF24" />
          <path
            d="M 18 52 C 18 49, 22 49, 22.8 51.2 C 23.6 49, 27.6 49, 27.6 52 C 27.6 55, 22.8 58, 22.8 58 C 22.8 58, 18 55, 18 52 Z"
            fill="#F47E7E"
          />

          <g transform={owlTransform({ dx: -5, dy: 5, rotate: -3, scale: 0.95 })}>
            <OwlFeet />
            <OwlTorso uid={uid} blushStrong />
            <OwlRoundEyes radius={6.3} bigCatchlight />
            <OwlBeak open />
            <WingRestLeft uid={uid} />
            {/* Happy waving right wing */}
            <path
              d="M 88 64 C 100 57, 107 43, 101 37 C 96 33, 88 41, 86 54 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        </>
      );

    case 'nghi-ngoi':
    default:
      return (
        <>
          <OwlDefs uid={uid} />
          {/* Gentle twilight crescent moon */}
          <g transform="translate(23 26) rotate(-14)">
            <path
              d="M 2 -13 A 13 13 0 1 0 12 9 A 10 10 0 1 1 2 -13 Z"
              fill="#FCD34D"
              stroke="#B4760E"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          </g>
          <Sparkle x={42} y={14} r={3.5} fill="#FDE68A" />
          <Sparkle x={14} y={50} r={3} fill="#CBD5E1" />

          {/* Floating crisp Zzz */}
          <g fill="none" stroke="#536599" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 85 41 L 92 41 L 85 48 L 92 48" strokeWidth="2.2" />
            <path d="M 94 28 L 103 28 L 94 37 L 103 37" strokeWidth="2.6" />
            <path d="M 101 12 L 112 12 L 101 23 L 112 23" strokeWidth="3" />
          </g>

          <g transform={owlTransform({ dx: 2, dy: 8, rotate: 4, scale: 0.92 })}>
            <OwlFeet />
            <OwlTorso uid={uid} />
            {/* Cozy sleeping curved eyes */}
            <path d="M 40 53.5 Q 47 59.5 54 53.5" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 66 53.5 Q 73 59.5 80 53.5" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
            <OwlBeak />
            {/* Wings tucked snugly */}
            <path
              d="M 30 68 C 25 79, 29 90, 39 89 C 43 88, 41 79, 36 71 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M 90 68 C 95 79, 91 90, 81 89 C 77 88, 79 79, 84 71 Z"
              fill={`url(#${uid}-wing)`}
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />

            {/* Cozy floppy sleeping nightcap */}
            <g>
              <path
                d="M 32 42 C 37 18, 66 13, 86 30 C 92 35, 95 43, 94 47 L 85 45 C 83 37, 74 33, 60 35 C 46 37, 38 40, 32 42 Z"
                fill="#6C7BAE"
                stroke={INK}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {/* Soft cap brim */}
              <path
                d="M 30 43 Q 60 30, 87 42 L 85 35 Q 60 24, 32 36 Z"
                fill="#FFF8EB"
                stroke={INK}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              {/* Fluffy pom-pom */}
              <circle cx="94" cy="49" r="5.5" fill="#FFF8EB" stroke={INK} strokeWidth="1.9" />
            </g>
          </g>
        </>
      );
  }
}

export function ChatStickerCard({
  sticker,
  compact = false,
}: {
  sticker: WordNestSticker;
  compact?: boolean;
}) {
  const rawId = useId();
  const uid = `wn-stk-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (compact) {
    return (
      <div className="flex flex-col items-center justify-center text-center gap-0.5 py-1 px-0.5 select-none">
        <svg
          viewBox="0 0 120 120"
          className="w-16 h-16 shrink-0 transition-transform duration-150 group-hover:scale-105"
          style={{ filter: 'drop-shadow(0 2px 4px rgba(82, 49, 28, 0.16))' }}
          role="img"
          aria-label={sticker.label}
        >
          {renderOwlStickerArtwork(sticker.id, uid)}
        </svg>
        <span
          className="text-[10px] font-bold leading-tight px-1.5 py-0.5 rounded-full line-clamp-1 max-w-full"
          style={{
            backgroundColor: sticker.pillBg,
            color: sticker.pillText,
          }}
        >
          {sticker.label}
        </span>
      </div>
    );
  }

  return (
    <div
      data-testid={`chat-sticker-${sticker.id}`}
      className="inline-flex flex-col items-center justify-center gap-1 select-none bg-transparent"
    >
      <svg
        viewBox="0 0 120 120"
        className="w-28 h-28 shrink-0 transition-transform duration-200 hover:scale-105"
        style={{ filter: 'drop-shadow(0 3px 6px rgba(82, 49, 28, 0.18))' }}
        role="img"
        aria-label={sticker.label}
      >
        {renderOwlStickerArtwork(sticker.id, uid)}
      </svg>
      <span
        className="text-[11px] font-bold leading-none px-2.5 py-1 rounded-full shadow-xs whitespace-nowrap"
        style={{
          backgroundColor: sticker.pillBg,
          color: sticker.pillText,
        }}
      >
        {sticker.label}
      </span>
    </div>
  );
}
