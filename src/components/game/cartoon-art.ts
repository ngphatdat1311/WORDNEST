/**
 * WordNest 2D Cartoon Vector Canvas Art Engine
 * Hand-crafted 60fps cartoon sprites, scenic backgrounds, particles, and comic popups
 * inspired by Duolingo / Blooket / Prodigy / Wordscapes 2D illustration craft.
 */

export const INK = '#2B1D14';

export interface CartoonParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'star' | 'spark' | 'ring' | 'heart' | 'smoke';
  rotation: number;
  vRot: number;
}

export interface CartoonPopupText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export type OwlMood = 'idle' | 'thinking' | 'happy' | 'cheering' | 'nervous' | 'shocked' | 'soot';

export function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

export function drawCartoonCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  alpha = 0.9
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-22, 4, 15, 0, Math.PI * 2);
  ctx.arc(-4, -5, 21, 0, Math.PI * 2);
  ctx.arc(18, -1, 17, 0, Math.PI * 2);
  ctx.arc(32, 7, 12, 0, Math.PI * 2);
  ctx.rect(-24, 5, 56, 14);
  ctx.fill();
  ctx.restore();
}

export function drawComicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  fill: string,
  stroke = INK
): void {
  ctx.save();
  ctx.font = `900 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, fontSize * 0.2);
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function spawnBurstParticles(
  list: CartoonParticle[],
  x: number,
  y: number,
  count: number,
  colors: string[],
  shape: CartoonParticle['shape'] = 'star',
  speed = 190
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const mag = speed * (0.45 + Math.random() * 0.75);
    list.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag - 45,
      gravity: shape === 'smoke' ? -40 : 280,
      life: 0.65 + Math.random() * 0.45,
      maxLife: 1.0,
      size: shape === 'smoke' ? 12 + Math.random() * 14 : 5 + Math.random() * 6,
      color: colors[i % colors.length],
      shape,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 8,
    });
  }
}

export function stepAndDrawParticles(
  ctx: CanvasRenderingContext2D,
  particles: CartoonParticle[],
  popups: CartoonPopupText[],
  dt: number
): void {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rotation += p.vRot * dt;

    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;

    if (p.shape === 'star') {
      drawStar(ctx, 0, 0, 5, p.size, p.size * 0.48);
      ctx.fill();
      ctx.stroke();
    } else if (p.shape === 'spark') {
      ctx.fillRect(-p.size * 0.8, -p.size * 0.25, p.size * 1.6, p.size * 0.5);
    } else if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (2.2 - alpha), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'smoke') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1.5 - alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
    const progress = 1 - pop.life / pop.maxLife;
    const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
    const bounceScale = progress < 0.18 ? 0.6 + (progress / 0.18) * 0.55 : 1.0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pop.x, pop.y);
    ctx.scale(pop.scale * bounceScale, pop.scale * bounceScale);
    drawComicText(ctx, pop.text, 0, 0, 22, pop.color, INK);
    ctx.restore();
  }
}

/**
 * WordNest's expressive 2D Cartoon Scholar Owl Mascot.
 * Supports accessories: 'grad' (graduation cap), 'detective' (glasses + hat), 'pirate' (explorer band).
 */
export function drawOwlMascot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  mood: OwlMood,
  timeSec: number,
  accessory: 'grad' | 'detective' | 'pirate' = 'grad'
): void {
  ctx.save();
  const bounce =
    mood === 'cheering'
      ? Math.abs(Math.sin(timeSec * 10)) * -14
      : mood === 'nervous'
        ? Math.sin(timeSec * 28) * 2
        : Math.sin(timeSec * 3.2) * 3.5;
  const jitterX = mood === 'nervous' ? Math.sin(timeSec * 36) * 2.5 : 0;

  ctx.translate(x + jitterX, y + bounce);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 44 - bounce * 0.35, 32, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyMain = mood === 'soot' ? '#4A4340' : '#8C5A34';
  const bodyBelly = mood === 'soot' ? '#756C68' : '#F8E7CE';
  const wingFlap =
    mood === 'cheering'
      ? -0.75 + Math.sin(timeSec * 14) * 0.35
      : mood === 'happy'
        ? -0.35 + Math.sin(timeSec * 8) * 0.15
        : mood === 'nervous'
          ? 0.2 + Math.sin(timeSec * 20) * 0.1
          : Math.sin(timeSec * 3) * 0.06;

  // Left & Right Wings
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 28, 4);
    ctx.rotate(side * wingFlap);
    ctx.fillStyle = mood === 'soot' ? '#36302E' : '#6F4424';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(side * 8, 8, 12, 22, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Little orange feet
  ctx.fillStyle = '#F59E0B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  for (const fx of [-13, 13]) {
    ctx.beginPath();
    ctx.ellipse(fx, 39, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Round plump body
  ctx.fillStyle = bodyMain;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 4, 33, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ear tufts
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 16, -26);
    ctx.lineTo(side * 31, -39);
    ctx.lineTo(side * 28, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Cream belly with subtle feather scallops
  ctx.fillStyle = bodyBelly;
  ctx.beginPath();
  ctx.ellipse(0, 16, 22, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 90, 52, 0.35)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 2; row++) {
    for (let col = -1; col <= 1; col++) {
      ctx.beginPath();
      ctx.arc(col * 10, 12 + row * 9, 4, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }

  // Big cartoon eyes
  const isBlinking = mood === 'idle' && Math.sin(timeSec * 1.4) > 0.965;
  for (const side of [-1, 1]) {
    const ex = side * 13;
    const ey = -7;
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(ex, ey, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (mood === 'happy' || mood === 'cheering') {
      // Happy curved ^ ^ eyes
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey + 2, 6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (isBlinking) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - 6, ey);
      ctx.lineTo(ex + 6, ey);
      ctx.stroke();
    } else {
      const pupilR = mood === 'shocked' || mood === 'nervous' ? 3.8 : 5.6;
      const lookX = mood === 'thinking' ? 2.5 : 0;
      const lookY = mood === 'thinking' ? -2 : 0;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + lookX, ey + lookY, pupilR, 0, Math.PI * 2);
      ctx.fill();
      // Eye sparkle
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + lookX - 2, ey + lookY - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rosy cheeks
  if (mood !== 'soot') {
    ctx.fillStyle = 'rgba(244, 114, 114, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-22, 3, 5.5, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(22, 3, 5.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute golden beak
  ctx.fillStyle = '#F59E0B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-6, 1);
  ctx.lineTo(6, 1);
  ctx.lineTo(0, mood === 'cheering' || mood === 'shocked' ? 12 : 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sweat drop when nervous
  if (mood === 'nervous') {
    const dropY = -20 + ((timeSec * 30) % 14);
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(26, dropY - 7);
    ctx.quadraticCurveTo(31, dropY + 2, 26, dropY + 5);
    ctx.quadraticCurveTo(21, dropY + 2, 26, dropY - 7);
    ctx.fill();
    ctx.stroke();
  }

  // Accessory
  if (accessory === 'detective') {
    // Round detective glasses + cap
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-13, -7, 13.5, 0, Math.PI * 2);
    ctx.moveTo(-0.5, -7);
    ctx.lineTo(0.5, -7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(13, -7, 13.5, 0, Math.PI * 2);
    ctx.stroke();

    // Detective deerstalker cap
    ctx.fillStyle = '#2E7D5B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -31, 24, 9, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, -40, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'pirate') {
    // Red adventurer bandana
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    roundedRectPath(ctx, -27, -33, 54, 11, 5);
    ctx.fill();
    ctx.stroke();
    // Bandana tail fluttering
    ctx.beginPath();
    ctx.moveTo(25, -28);
    ctx.lineTo(39, -32 + Math.sin(timeSec * 9) * 3);
    ctx.lineTo(35, -21 + Math.sin(timeSec * 9) * 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Graduation cap with golden tassel
    ctx.fillStyle = '#1F2937';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -45);
    ctx.lineTo(28, -35);
    ctx.lineTo(0, -25);
    ctx.lineTo(-28, -35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(24, -34);
    ctx.lineTo(26 + Math.sin(timeSec * 5) * 2, -20);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Chibi 2D Cartoon Hero Knight for RPG Boss Battle
 */
export function drawCartoonHeroKnight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  state: 'idle' | 'attack' | 'ultimate' | 'hurt' | 'victory',
  stateTime: number,
  timeSec: number
): void {
  ctx.save();
  const breathe = Math.sin(timeSec * 4) * 3;
  let dx = 0;
  let dy = breathe;
  let tilt = 0;

  if (state === 'attack') {
    dx = Math.sin(Math.min(1, stateTime * 3.5) * Math.PI) * 75;
    tilt = 0.16;
  } else if (state === 'ultimate') {
    dx = Math.sin(Math.min(1, stateTime * 2.5) * Math.PI) * 95;
    dy = -16 + Math.sin(timeSec * 25) * 4;
    tilt = 0.2;
  } else if (state === 'hurt') {
    dx = -Math.sin(Math.min(1, stateTime * 4) * Math.PI) * 22;
    tilt = -0.22;
  } else if (state === 'victory') {
    dy = -Math.abs(Math.sin(timeSec * 9)) * 18;
  }

  ctx.translate(x + dx, y + dy);
  ctx.scale(scale, scale);
  ctx.rotate(tilt);

  // Ultimate golden aura
  if (state === 'ultimate') {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 56 + Math.sin(timeSec * 24) * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 48 - dy * 0.4, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fluttering crimson/gold cape
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.quadraticCurveTo(-48, 8 + Math.sin(timeSec * 8) * 6, -42, 36);
  ctx.lineTo(-10, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Boots
  ctx.fillStyle = '#4B5563';
  roundedRectPath(ctx, -17, 28, 13, 18, 5);
  ctx.fill();
  ctx.stroke();
  roundedRectPath(ctx, 4, 28, 13, 18, 5);
  ctx.fill();
  ctx.stroke();

  // Armored Torso
  ctx.fillStyle = state === 'hurt' ? '#FCA5A5' : '#3B82F6';
  roundedRectPath(ctx, -20, -4, 40, 36, 12);
  ctx.fill();
  ctx.stroke();

  // Gold chest crest
  ctx.fillStyle = '#FBBF24';
  drawStar(ctx, 0, 12, 4, 9, 4);
  ctx.fill();
  ctx.stroke();

  // Sword arm + enchanted golden sword
  ctx.save();
  ctx.translate(18, 6);
  const swing =
    state === 'attack' || state === 'ultimate'
      ? -1.2 + Math.min(1, stateTime * 4.5) * 2.4
      : -0.4 + Math.sin(timeSec * 4) * 0.08;
  ctx.rotate(swing);
  // Blade
  ctx.fillStyle = state === 'ultimate' ? '#FDE047' : '#E0F2FE';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(44, -9);
  ctx.lineTo(54, 0);
  ctx.lineTo(44, 9);
  ctx.lineTo(4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Crossguard
  ctx.fillStyle = '#F59E0B';
  roundedRectPath(ctx, 0, -12, 7, 24, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Shield on left arm
  ctx.fillStyle = '#10B981';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, -2);
  ctx.lineTo(-10, -2);
  ctx.lineTo(-10, 18);
  ctx.quadraticCurveTo(-18, 28, -26, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chibi Helmet Head
  ctx.fillStyle = '#E5E7EB';
  ctx.beginPath();
  ctx.arc(0, -22, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet plume
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.ellipse(-4, -46, 15, 7, -0.3 + Math.sin(timeSec * 7) * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Visor opening + determined eyes
  ctx.fillStyle = '#FDE68A';
  roundedRectPath(ctx, -14, -29, 30, 14, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-2, -22, 3.3, 0, Math.PI * 2);
  ctx.arc(10, -22, 3.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * 5 Distinct Illustrated 2D Cartoon Boss Monsters (Tiers 1..5)
 */
export function drawCartoonBoss(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  tier: number,
  state: 'idle' | 'hurt' | 'attack' | 'defeated',
  stateTime: number,
  timeSec: number
): void {
  ctx.save();
  const hover = Math.sin(timeSec * 3.5) * 5;
  let dx = 0;
  let dy = hover;
  let rot = 0;

  if (state === 'hurt') {
    dx = Math.sin(stateTime * 48) * 10 + 14;
    rot = 0.12;
  } else if (state === 'attack') {
    dx = -Math.sin(Math.min(1, stateTime * 3.2) * Math.PI) * 65;
    rot = -0.14;
  } else if (state === 'defeated') {
    dy = 20;
    rot = 0.4;
    ctx.globalAlpha = Math.max(0.15, 1 - stateTime * 1.4);
  }

  ctx.translate(x + dx, y + dy);
  ctx.scale(scale, scale);
  ctx.rotate(rot);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 52 - dy * 0.35, 44, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  const flashRed = state === 'hurt' && Math.floor(stateTime * 22) % 2 === 0;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;

  if (tier === 1) {
    // TIER 1: Bouncy Emerald Slime King
    const squashX = 1 + Math.sin(timeSec * 5) * 0.06;
    const squashY = 1 - Math.sin(timeSec * 5) * 0.06;
    ctx.scale(squashX, squashY);
    ctx.fillStyle = flashRed ? '#F87171' : '#34D399';
    ctx.beginPath();
    ctx.moveTo(-42, 42);
    ctx.quadraticCurveTo(-48, -26, 0, -32);
    ctx.quadraticCurveTo(48, -26, 42, 42);
    ctx.quadraticCurveTo(0, 48, -42, 42);
    ctx.fill();
    ctx.stroke();

    // Glossy shine
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-18, -12, 10, 6, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Mini Golden Crown
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.moveTo(-16, -28);
    ctx.lineTo(-19, -46);
    ctx.lineTo(-7, -37);
    ctx.lineTo(0, -50);
    ctx.lineTo(7, -37);
    ctx.lineTo(19, -46);
    ctx.lineTo(16, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Googly angry/cute eyes
    for (const ex of [-14, 10]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, 4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex - 2, 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mouth
    ctx.beginPath();
    ctx.arc(-2, 20, 9, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (tier === 2) {
    // TIER 2: Flapping Crimson Dragon
    const flap = Math.sin(timeSec * 10) * 0.35;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 24, -4);
      ctx.rotate(side * flap);
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(side * 42, -26);
      ctx.lineTo(side * 34, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = flashRed ? '#FCA5A5' : '#EF4444';
    ctx.beginPath();
    ctx.ellipse(0, 8, 34, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Belly scales
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.ellipse(-4, 18, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Horns
    ctx.fillStyle = '#FEF08A';
    for (const sx of [-16, 12]) {
      ctx.beginPath();
      ctx.moveTo(sx, -24);
      ctx.lineTo(sx + (sx < 0 ? -8 : 8), -46);
      ctx.lineTo(sx + 8, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Fierce cartoon eyes
    for (const ex of [-14, 8]) {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(ex, -6, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex - 2, -6, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tier === 3) {
    // TIER 3: Starry Night Wizard
    ctx.fillStyle = flashRed ? '#F87171' : '#4338CA';
    ctx.beginPath();
    ctx.moveTo(-34, 44);
    ctx.quadraticCurveTo(-24, -18, 0, -24);
    ctx.quadraticCurveTo(24, -18, 34, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing shadow face
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.arc(0, -10, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing yellow wizard eyes
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.ellipse(-9, -10, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.ellipse(7, -10, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tall starry wizard hat
    ctx.fillStyle = '#6D28D9';
    ctx.beginPath();
    ctx.ellipse(0, -26, 36, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-24, -28);
    ctx.lineTo(6, -68);
    ctx.lineTo(24, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    drawStar(ctx, 2, -45, 5, 7, 3);
    ctx.fill();
  } else if (tier === 4) {
    // TIER 4: Ancient Rune Stone Golem
    ctx.fillStyle = flashRed ? '#FCA5A5' : '#64748B';
    roundedRectPath(ctx, -38, -28, 76, 68, 14);
    ctx.fill();
    ctx.stroke();

    // Floating fists
    const fistBob = Math.sin(timeSec * 6) * 5;
    roundedRectPath(ctx, -56, 0 + fistBob, 20, 26, 8);
    ctx.fill();
    ctx.stroke();
    roundedRectPath(ctx, 36, 0 - fistBob, 20, 26, 8);
    ctx.fill();
    ctx.stroke();

    // Glowing cyan rune eyes & chest core
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(-14, -8, 7, 0, Math.PI * 2);
    ctx.arc(12, -8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawStar(ctx, 0, 18, 4, 13, 6);
    ctx.fill();
    ctx.stroke();
  } else {
    // TIER 5: Royal Octopus Boss (IELTS 9.0 Final Boss!)
    // Waving tentacles
    ctx.fillStyle = flashRed ? '#FCA5A5' : '#7C3AED';
    for (let t = 0; t < 5; t++) {
      const tx = -36 + t * 18;
      const sway = Math.sin(timeSec * 6 + t * 1.1) * 7;
      ctx.beginPath();
      ctx.moveTo(tx - 6, 18);
      ctx.quadraticCurveTo(tx + sway, 46, tx - 4 + sway * 1.3, 46);
      ctx.quadraticCurveTo(tx + 9, 34, tx + 7, 18);
      ctx.fill();
      ctx.stroke();
    }

    // Giant octopus head
    ctx.beginPath();
    ctx.ellipse(0, -4, 42, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Royal Crown
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.moveTo(-22, -34);
    ctx.lineTo(-26, -58);
    ctx.lineTo(-10, -44);
    ctx.lineTo(0, -62);
    ctx.lineTo(10, -44);
    ctx.lineTo(26, -58);
    ctx.lineTo(22, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Expressive eyes + monocle
    for (const ex of [-15, 13]) {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(ex, -4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex - 2, -4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Angry eyebrows
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-25, -18);
    ctx.lineTo(-6, -12);
    ctx.moveTo(23, -18);
    ctx.lineTo(4, -12);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Glossy 2D Cartoon Bomb with Dynamic Burning Fuse & Comic BOOM! Cloud
 */
export function drawCartoonBomb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fuseRatio: number,
  state: 'ticking' | 'defused' | 'exploded',
  timeSec: number
): { sparkX: number; sparkY: number } {
  ctx.save();
  ctx.translate(x, y);

  if (state === 'exploded') {
    // Comic starburst BOOM!
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    drawStar(ctx, 0, 0, 12, radius * 2.1, radius * 1.15);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FACC15';
    drawStar(ctx, 0, 0, 10, radius * 1.45, radius * 0.78);
    ctx.fill();
    drawComicText(ctx, 'BOOM!', 0, 2, 34, '#FFFFFF', INK);
    ctx.restore();
    return { sparkX: x, sparkY: y };
  }

  const danger = fuseRatio < 0.35;
  const pulseFreq = danger ? 18 : 7;
  const pulseAmp = danger ? 0.09 : 0.035;
  const sx = state === 'ticking' ? 1 + Math.sin(timeSec * pulseFreq) * pulseAmp : 1;
  const sy = state === 'ticking' ? 1 - Math.sin(timeSec * pulseFreq) * pulseAmp : 1;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, radius + 12, radius * 0.85, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing danger glow
  if (danger && state === 'ticking') {
    ctx.fillStyle = `rgba(239, 68, 68, ${0.22 + Math.sin(timeSec * 18) * 0.14})`;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.38, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.scale(sx, sy);

  // Fuse cap
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  roundedRectPath(ctx, -14, -radius - 10, 28, 16, 5);
  ctx.fill();
  ctx.stroke();

  // Dynamic curved burning rope fuse!
  const f = Math.max(0.05, Math.min(1, fuseRatio));
  const p0 = { x: 0, y: -radius - 10 };
  const p1 = { x: 26, y: -radius - 46 };
  const p2 = { x: 64, y: -radius - 20 };

  const bezierPt = (t: number) => {
    const mt = 1 - t;
    return {
      x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
      y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
    };
  };

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    const pt = bezierPt((i / steps) * f);
    ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  const tip = bezierPt(f);
  const sparkX = x + tip.x * sx;
  const sparkY = y + tip.y * sy;

  // Glowing cartoon spark star at fuse tip
  if (state === 'ticking') {
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(timeSec * 14);
    ctx.fillStyle = '#F97316';
    drawStar(ctx, 0, 0, 6, 15 + Math.sin(timeSec * 30) * 3, 6);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    drawStar(ctx, 0, 0, 5, 8, 3);
    ctx.fill();
    ctx.restore();
  }

  // Glossy bomb sphere
  const grad = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 6, 0, 0, radius);
  grad.addColorStop(0, state === 'defused' ? '#34D399' : danger ? '#7F1D1D' : '#475569');
  grad.addColorStop(1, state === 'defused' ? '#065F46' : danger ? '#3B0A0A' : '#1E293B');
  ctx.fillStyle = grad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Specular comic highlight
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.38, -radius * 0.34, radius * 0.24, radius * 0.13, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Cartoon face on bomb!
  for (const ex of [-16, 16]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(ex, -4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex + (danger ? Math.sin(timeSec * 30) * 2 : 0), -4, danger ? 3.5 : 5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (state === 'defused') {
    // Happy relieved smile
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 12, 11, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else {
    // Wavy nervous mouth
    ctx.strokeStyle = danger ? '#FCA5A5' : '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, 16);
    ctx.quadraticCurveTo(-7, 10, 0, 16);
    ctx.quadraticCurveTo(7, 22, 14, 16);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
  return { sparkX, sparkY };
}

/**
 * Sunny 2D Cartoon Ocean, Tropical Treasure Island & Sailing Owl Boat (for Word Scramble)
 */
export function drawTreasureIslandScene(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  roundIdx: number,
  totalRounds: number,
  owlMood: OwlMood,
  chestOpen: boolean,
  timeSec: number
): { boatX: number; boatY: number; chestX: number; chestY: number } {
  // Tropical sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#38BDF8');
  sky.addColorStop(0.62, '#BAE6FD');
  sky.addColorStop(1, '#FEF3C7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Smiling sun in upper left
  const sunX = 78;
  const sunY = 48;
  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.rotate(timeSec * 0.3);
  ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
  drawStar(ctx, 0, 0, 12, 34, 24);
  ctx.fill();
  ctx.fillStyle = '#FBBF24';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Drifting clouds
  drawCartoonCloud(ctx, ((timeSec * 16 + 140) % (W + 140)) - 70, 44, 0.8, 0.9);
  drawCartoonCloud(ctx, ((timeSec * 11 + 440) % (W + 160)) - 80, 68, 0.65, 0.82);

  // Back ocean waves
  const seaY = H * 0.68;
  ctx.fillStyle = '#0284C7';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 24) {
    ctx.lineTo(x, seaY - 6 + Math.sin(x * 0.03 + timeSec * 2.4) * 5);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Treasure Island on the right
  const islX = W - 110;
  const islY = seaY + 4;
  ctx.fillStyle = '#FCD34D';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(islX, islY + 8, 92, 30, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Palm tree on island
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(islX + 36, islY - 12);
  ctx.quadraticCurveTo(islX + 46, islY - 56, islX + 26, islY - 86);
  ctx.stroke();
  ctx.fillStyle = '#16A34A';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  for (const ang of [-2.4, -1.6, -0.7, 0.2, 1.0]) {
    ctx.save();
    ctx.translate(islX + 26, islY - 86);
    ctx.rotate(ang + Math.sin(timeSec * 2.5 + ang) * 0.07);
    ctx.beginPath();
    ctx.ellipse(18, 0, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Treasure Chest on island
  const chestX = islX - 24;
  const chestY = islY - 26;
  ctx.fillStyle = '#92400E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundedRectPath(ctx, chestX - 22, chestY, 44, 24, 5);
  ctx.fill();
  ctx.stroke();
  // Lid (opens when solved!)
  ctx.fillStyle = '#B45309';
  roundedRectPath(ctx, chestX - 24, chestOpen ? chestY - 14 : chestY - 7, 48, 11, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(chestX - 5, chestY + 2, 10, 9);
  if (chestOpen) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.7)';
    drawStar(ctx, chestX, chestY - 18, 5, 14, 6);
    ctx.fill();
  }

  // Checkpoint buoys along the sea route
  const startX = 70;
  const endX = W - 215;
  for (let i = 0; i < totalRounds; i++) {
    const bx = startX + ((endX - startX) * i) / Math.max(1, totalRounds - 1);
    const by = seaY + 12 + Math.sin(timeSec * 3 + i) * 2.5;
    const passed = i < roundIdx;
    ctx.fillStyle = passed ? '#FACC15' : i === roundIdx ? '#34D399' : 'rgba(255,255,255,0.65)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, i === roundIdx ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Sailing Cartoon Boat with Explorer Owl!
  const progress01 = Math.max(0, Math.min(1, roundIdx / Math.max(1, totalRounds - 1)));
  const boatX = startX + (endX - startX) * progress01;
  const boatY = seaY - 4 + Math.sin(timeSec * 3.8) * 4;
  const boatTilt = Math.sin(timeSec * 3.8) * 0.06;

  ctx.save();
  ctx.translate(boatX, boatY);
  ctx.rotate(boatTilt);

  // Mast + White Sail
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.lineTo(4, -56);
  ctx.stroke();

  ctx.fillStyle = '#FFFBEB';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(6, -54);
  ctx.quadraticCurveTo(38, -36, 32, -12);
  ctx.lineTo(6, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Owl sailor standing in boat
  drawOwlMascot(ctx, -14, -22, 0.48, owlMood, timeSec, 'pirate');

  // Wooden Hull
  ctx.fillStyle = '#B45309';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-40, -6);
  ctx.lineTo(42, -6);
  ctx.lineTo(30, 14);
  ctx.lineTo(-28, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front turquoise waves
  ctx.fillStyle = '#0EA5E9';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 20) {
    ctx.lineTo(x, seaY + 12 + Math.sin(x * 0.04 - timeSec * 3.2) * 5);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  return { boatX, boatY, chestX, chestY };
}
