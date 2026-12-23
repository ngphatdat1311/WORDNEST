import type { WordItem } from '@/types/wordnest';
import { drawStar, INK } from './cartoon-art';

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
  gradient.addColorStop(0, '#0E172E');
  gradient.addColorStop(0.55, '#1B2552');
  gradient.addColorStop(1, '#2D1D48');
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

function drawCartoonUfoSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  isBoss: boolean,
  isLocked: boolean,
  timeSec: number
): void {
  ctx.save();
  const hover = Math.sin(timeSec * 6 + x * 0.05) * 3;
  ctx.translate(x, y + hover);
  ctx.scale(scale * (isBoss ? 1.25 : 1), scale * (isBoss ? 1.25 : 1));

  // Target lock glowing cartoon reticle
  if (isLocked) {
    ctx.save();
    ctx.rotate(timeSec * 2.4);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Tractor beam glow underneath
  ctx.fillStyle = isBoss ? 'rgba(249, 115, 22, 0.22)' : 'rgba(56, 189, 248, 0.18)';
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.lineTo(12, 8);
  ctx.lineTo(22, 28);
  ctx.lineTo(-22, 28);
  ctx.closePath();
  ctx.fill();

  // Glass cockpit dome
  ctx.fillStyle = '#67E8F9';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -6, 14, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute cartoon alien inside dome
  ctx.fillStyle = isBoss ? '#FB7185' : '#4ADE80';
  ctx.beginPath();
  ctx.arc(0, -8, 8, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-3.5, -10, 2, 0, Math.PI * 2);
  ctx.arc(3.5, -10, 2, 0, Math.PI * 2);
  ctx.fill();

  // Boss Golden Crown on UFO dome!
  if (isBoss) {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(-9, -19);
    ctx.lineTo(-11, -30);
    ctx.lineTo(-3, -24);
    ctx.lineTo(0, -32);
    ctx.lineTo(3, -24);
    ctx.lineTo(11, -30);
    ctx.lineTo(9, -19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Main glossy UFO saucer rim
  ctx.fillStyle = isBoss ? '#F97316' : isLocked ? '#F59E0B' : '#A855F7';
  ctx.beginPath();
  ctx.ellipse(0, 2, 27, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blinking saucer rim lights
  const blink = Math.floor(timeSec * 6) % 3;
  for (let i = -1; i <= 1; i++) {
    ctx.fillStyle = i + 1 === blink ? '#FEF08A' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(i * 13, 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCartoonSpaceRocket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(timeSec * 5) * 2.5);
  ctx.scale(scale, scale);

  // Animated flickering thruster flame
  const flameH = 18 + Math.sin(timeSec * 36) * 6;
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(-10, 18);
  ctx.lineTo(0, 18 + flameH);
  ctx.lineTo(10, 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.moveTo(-5, 18);
  ctx.lineTo(0, 14 + flameH * 0.68);
  ctx.lineTo(5, 18);
  ctx.closePath();
  ctx.fill();

  // Left & Right Rocket Fins
  ctx.fillStyle = '#EF4444';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(-27, 22);
  ctx.lineTo(-10, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(14, 4);
  ctx.lineTo(27, 22);
  ctx.lineTo(10, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glossy White Cartoon Rocket Hull
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.quadraticCurveTo(19, -12, 14, 18);
  ctx.lineTo(-14, 18);
  ctx.quadraticCurveTo(-19, -12, 0, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Red Nose Cone
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.quadraticCurveTo(10, -22, 11, -13);
  ctx.lineTo(-11, -13);
  ctx.quadraticCurveTo(-10, -22, 0, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glass Porthole Window + Owl Eyes peeking out!
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(0, 1, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(-3, 1, 2.5, 0, Math.PI * 2);
  ctx.arc(3, 1, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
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
  const timeSec = performance.now() / 1000;

  // Vibrant 2D cartoon galaxy backdrop
  ctx.fillStyle = getBackdropGradient(ctx, H);
  ctx.fillRect(0, 0, W, H);

  // Soft radial cartoon nebula clouds in background
  ctx.save();
  const neb1 = ctx.createRadialGradient(W * 0.16, H * 0.25, 10, W * 0.16, H * 0.25, 145);
  neb1.addColorStop(0, 'rgba(139, 92, 246, 0.36)');
  neb1.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = neb1;
  ctx.beginPath();
  ctx.arc(W * 0.16, H * 0.25, 145, 0, Math.PI * 2);
  ctx.fill();

  const neb2 = ctx.createRadialGradient(W * 0.85, H * 0.34, 10, W * 0.85, H * 0.34, 130);
  neb2.addColorStop(0, 'rgba(14, 165, 233, 0.32)');
  neb2.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = neb2;
  ctx.beginPath();
  ctx.arc(W * 0.85, H * 0.34, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Ringed Saturn cartoon planet
  ctx.save();
  ctx.translate(W * 0.14, H * 0.22);
  ctx.fillStyle = '#F59E0B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 10, -0.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Twinkling Stars
  if (state.stars.length > 0) {
    for (let i = 0; i < state.stars.length; i++) {
      const s = state.stars[i];
      ctx.fillStyle = i % 5 === 0 ? '#FEF08A' : 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Defense energy shield bar
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(0, H * 0.86);
  ctx.lineTo(W, H * 0.86);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cartoon Plasma Lasers (outer glow + crisp white core)
  if (state.lasers.length > 0) {
    ctx.lineCap = 'round';
    for (const l of state.lasers) {
      ctx.globalAlpha = Math.max(0, Math.min(1, l.alpha));
      ctx.lineWidth = 9;
      ctx.strokeStyle = l.color;
      ctx.beginPath();
      ctx.moveTo(l.x1 * W, l.y1 * H);
      ctx.lineTo(l.x2 * W, l.y2 * H);
      ctx.stroke();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(l.x1 * W, l.y1 * H);
      ctx.lineTo(l.x2 * W, l.y2 * H);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Comic Star Explosion Particles
  if (state.particles.length > 0) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.fillStyle = p.color;
      drawStar(ctx, p.x * W, p.y * H, 5, p.size * 1.4, p.size * 0.6);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Enemy UFOs (draw locked target LAST so its pill is never occluded!)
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

    drawCartoonUfoSprite(ctx, ex, ey, compactScale, e.isBoss, isLocked, timeSec);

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
    const mainFont = `800 ${mainFontSize}px Inter, system-ui, sans-serif`;
    const subFont = `600 ${subFontSize}px Inter, system-ui, sans-serif`;

    const mainW = measureTextCached(ctx, mainFont, mainText);
    const subW = subText ? measureTextCached(ctx, subFont, subText) : 0;

    const padX = Math.round(16 * compactScale);
    const pillW = Math.min(maxPillW, Math.max(mainW, subW) + padX * 2);
    const pillH = Math.round((subText ? 52 : 36) * compactScale);
    const px = Math.max(10, Math.min(W - pillW - 10, ex - pillW / 2));
    const py = Math.max(8, ey - (pillH + 26 * compactScale));
    const textMaxW = Math.max(40, pillW - padX * 1.4);

    // Chunky comic speech-pill shadow + outline
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    traceRoundedRect(ctx, px, py + 4, pillW, pillH, 14);
    ctx.fill();

    ctx.fillStyle = isLocked ? '#FEF08A' : 'rgba(255, 253, 248, 0.96)';
    ctx.strokeStyle = isLocked ? '#EA580C' : INK;
    ctx.lineWidth = isLocked ? 3 : 2.4;
    ctx.beginPath();
    traceRoundedRect(ctx, px, py, pillW, pillH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.font = mainFont;
    ctx.fillStyle = '#1E1B4B';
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
      ctx.fillStyle = '#475569';
      ctx.fillText(subText, px + pillW / 2, py + Math.round(39 * compactScale), textMaxW);
    }
  }

  // Animated 2D Cartoon Rocket Ship at bottom center
  drawCartoonSpaceRocket(ctx, W * 0.5, H * 0.91, compactScale * 1.05, timeSec);
}
