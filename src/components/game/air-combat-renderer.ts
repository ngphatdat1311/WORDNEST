import type { WordItem } from '@/types/wordnest';

export interface EnemyShip {
  id: number;
  word: WordItem;
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  speed: number;
  isBoss: boolean;
  hp: number;
  maxHp: number;
}

export interface LaserBeam {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  color: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  color: string;
  size: number;
}

export interface StarFieldPoint {
  x: number;
  y: number;
  speed: number;
  size: number;
}

export type ControlMode = 'tap' | 'type';
export type SpeedPreset = 'slow' | 'normal' | 'fast';
export type GamePhase = 'ready' | 'playing' | 'paused' | 'gameover';

export const SPEED_MULTIPLIER: Record<SpeedPreset, number> = {
  slow: 0.62,
  normal: 1.0,
  fast: 1.38,
};

export const CANVAS_W = 1100;
export const CANVAS_H = 620;

const MAX_TEXT_WIDTH_CACHE = 500;
const textWidthCache = new Map<string, number>();
const backdropGradientCache = new WeakMap<
  CanvasRenderingContext2D,
  { height: number; gradient: CanvasGradient }
>();

function getBackdropGradient(ctx: CanvasRenderingContext2D, H: number): CanvasGradient {
  const cached = backdropGradientCache.get(ctx);
  if (cached && cached.height === H) {
    return cached.gradient;
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#110E16');
  gradient.addColorStop(1, '#211A14');
  backdropGradientCache.set(ctx, { height: H, gradient });
  return gradient;
}

function measureTextCached(ctx: CanvasRenderingContext2D, font: string, text: string): number {
  if (!text) return 0;
  const key = `${font}\u0000${text}`;
  const cached = textWidthCache.get(key);
  if (cached !== undefined) return cached;
  ctx.font = font;
  const width = ctx.measureText(text).width;
  if (textWidthCache.size >= MAX_TEXT_WIDTH_CACHE) {
    const oldestKey = textWidthCache.keys().next().value;
    if (oldestKey !== undefined) {
      textWidthCache.delete(oldestKey);
    }
  }
  textWidthCache.set(key, width);
  return width;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawAirCombatFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  state: {
    stars: StarFieldPoint[];
    lasers: LaserBeam[];
    particles: Particle[];
    enemies: EnemyShip[];
    lockedId: number | null;
  },
  controlMode: ControlMode
): void {
  // Deep warm space backdrop (gradient cached per canvas context + height)
  ctx.fillStyle = getBackdropGradient(ctx, H);
  ctx.fillRect(0, 0, W, H);

  // Stars (single batched path + fill)
  if (state.stars.length > 0) {
    ctx.fillStyle = 'rgba(245, 238, 226, 0.5)';
    ctx.beginPath();
    for (const s of state.stars) {
      const sx = s.x * W;
      const sy = s.y * H;
      ctx.moveTo(sx + s.size, sy);
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // Defense shield line
  ctx.strokeStyle = 'rgba(222, 176, 84, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(0, H * 0.87);
  ctx.lineTo(W, H * 0.87);
  ctx.stroke();
  ctx.setLineDash([]);

  // Lasers (avoid per-item save/restore)
  if (state.lasers.length > 0) {
    ctx.lineWidth = 5;
    for (const l of state.lasers) {
      ctx.globalAlpha = Math.max(0, Math.min(1, l.alpha));
      ctx.strokeStyle = l.color;
      ctx.beginPath();
      ctx.moveTo(l.x1 * W, l.y1 * H);
      ctx.lineTo(l.x2 * W, l.y2 * H);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Particles (avoid per-particle save/restore)
  if (state.particles.length > 0) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * W, p.y * H, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Enemy ships (draw locked target LAST so its pill is never occluded!)
  const orderedEnemies = [...state.enemies].sort((a, b) => {
    const aLocked = a.id === state.lockedId ? 1 : 0;
    const bLocked = b.id === state.lockedId ? 1 : 0;
    if (aLocked !== bLocked) return aLocked - bLocked;
    return a.y - b.y;
  });

  const compactScale = W < 540 ? 0.84 : 1;
  const maxPillW = Math.max(120, W - 20);

  for (const e of orderedEnemies) {
    const ex = e.x * W;
    const ey = e.y * H;
    const isLocked = e.id === state.lockedId;
    const safeWord = (e.word.word || '').trim();
    const safeMeaning = (e.word.meaning || '').trim();

    if (isLocked) {
      ctx.strokeStyle = '#F2C56D';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ex, ey, (e.isBoss ? 28 : 22) * compactScale, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = e.isBoss ? '#E0923E' : isLocked ? '#DEB054' : '#8E7962';
    ctx.beginPath();
    ctx.moveTo(ex, ey + (e.isBoss ? 18 : 14) * compactScale);
    ctx.lineTo(ex - (e.isBoss ? 22 : 16) * compactScale, ey - (e.isBoss ? 13 : 10) * compactScale);
    ctx.lineTo(ex + (e.isBoss ? 22 : 16) * compactScale, ey - (e.isBoss ? 13 : 10) * compactScale);
    ctx.closePath();
    ctx.fill();

    const mainText =
      controlMode === 'type'
        ? safeWord.length > 28
          ? `${safeWord.slice(0, 27)}…`
          : safeWord
        : safeMeaning.length > 32
          ? `${safeMeaning.slice(0, 31)}…`
          : safeMeaning;
    const subText =
      controlMode === 'type' && safeMeaning
        ? safeMeaning.length > 28
          ? `${safeMeaning.slice(0, 27)}…`
          : safeMeaning
        : '';

    const mainFontSize = Math.round((e.isBoss ? 22 : 19) * compactScale);
    const subFontSize = Math.round(13 * compactScale);
    const mainFont = `700 ${mainFontSize}px Inter, system-ui, sans-serif`;
    const subFont = `500 ${subFontSize}px Inter, system-ui, sans-serif`;

    const mainW = measureTextCached(ctx, mainFont, mainText);
    const subW = subText ? measureTextCached(ctx, subFont, subText) : 0;

    const padX = Math.round(16 * compactScale);
    const pillW = Math.min(maxPillW, Math.max(mainW, subW) + padX * 2);
    const pillH = Math.round((subText ? 52 : 36) * compactScale);
    const px = Math.max(10, Math.min(W - pillW - 10, ex - pillW / 2));
    const py = Math.max(8, ey - (pillH + 18 * compactScale));
    const textMaxW = Math.max(40, pillW - padX * 1.4);

    ctx.fillStyle = isLocked ? 'rgba(235, 188, 98, 0.97)' : 'rgba(26, 22, 18, 0.92)';
    ctx.strokeStyle = isLocked ? '#FFF6E0' : 'rgba(222, 176, 84, 0.45)';
    ctx.lineWidth = isLocked ? 2.5 : 1.5;
    ctx.beginPath();
    traceRoundedRect(ctx, px, py, pillW, pillH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = mainFont;
    ctx.fillStyle = isLocked ? '#1A140D' : '#FFFDF8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      mainText,
      px + pillW / 2,
      py + (subText ? Math.round(19 * compactScale) : pillH / 2 + 1),
      textMaxW
    );

    if (subText) {
      ctx.font = subFont;
      ctx.fillStyle = isLocked ? 'rgba(26, 20, 13, 0.78)' : 'rgba(240, 234, 224, 0.75)';
      ctx.fillText(subText, px + pillW / 2, py + Math.round(39 * compactScale), textMaxW);
    }
  }

  // Bottom Player Turret
  ctx.fillStyle = '#DEB054';
  ctx.beginPath();
  ctx.moveTo(W * 0.5, H * 0.89);
  ctx.lineTo(W * 0.5 - 22, H * 0.97);
  ctx.lineTo(W * 0.5 + 22, H * 0.97);
  ctx.closePath();
  ctx.fill();
}
