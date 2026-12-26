'use client';

export type ArcadeSfxType =
  | 'pop'
  | 'coin'
  | 'slash'
  | 'hit'
  | 'crit'
  | 'boom'
  | 'tick'
  | 'victory'
  | 'bonk'
  | 'splash'
  | 'snip'
  | 'freeze'
  | 'heal'
  | 'flip';

export type ArcadeBgmTheme = 'cozy' | 'upbeat' | 'heroic';

const SFX_MUTE_KEY = 'wordnest-arcade-sfx-muted-v1';
const BGM_ENABLED_KEY = 'wordnest-arcade-bgm-enabled-v1';

let audioCtx: AudioContext | null = null;
let sfxMuted = false;
let bgmEnabled = true;
let prefsLoaded = false;

function loadAudioPrefs(): void {
  if (prefsLoaded || typeof window === 'undefined') return;
  prefsLoaded = true;
  try {
    sfxMuted = window.localStorage.getItem(SFX_MUTE_KEY) === '1';
    const rawBgm = window.localStorage.getItem(BGM_ENABLED_KEY);
    bgmEnabled = rawBgm === null ? true : rawBgm !== '0';
  } catch {
    // ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  loadAudioPrefs();
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function setArcadeSfxMuted(muted: boolean): void {
  loadAudioPrefs();
  sfxMuted = muted;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SFX_MUTE_KEY, muted ? '1' : '0');
    } catch {
      // ignore
    }
  }
}

export function isArcadeSfxMuted(): boolean {
  loadAudioPrefs();
  return sfxMuted;
}

export function isArcadeBgmEnabled(): boolean {
  loadAudioPrefs();
  return bgmEnabled;
}

// ═══ COZY PROCEDURAL LO-FI / KALIMBA GAME BGM ENGINE ════════════════════════
// Soft, warm, non-intrusive pentatonic acoustic/marimba background loops
// synthesized 100% offline via Web Audio API (zero MP3 bloat, gentle volume).

let bgmTimer: ReturnType<typeof setInterval> | null = null;
let bgmMasterGain: GainNode | null = null;
let bgmStep = 0;
let activeBgmTheme: ArcadeBgmTheme | null = null;
let pendingBgmTheme: ArcadeBgmTheme | null = null;
let unlockListenerBound = false;
let activeUnlockHandler: (() => void) | null = null;

interface BgmPattern {
  stepMs: number;
  bass: number[];
  chords: number[][];
  melody: number[];
}

const BGM_PATTERNS: Record<ArcadeBgmTheme, BgmPattern> = {
  // Warm cozy Animal Crossing / Wordscapes chill marimba + Rhodes
  cozy: {
    stepMs: 360,
    bass: [130.81, 0, 0, 0, 110.0, 0, 0, 0, 87.31, 0, 0, 0, 98.0, 0, 0, 0],
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
    ],
    melody: [523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 0, 440.0, 0, 523.25, 659.25, 587.33, 0, 392.0, 0],
  },
  // Bouncy joyful tropical kalimba arcade groove (Match Rush / Word Bomb)
  upbeat: {
    stepMs: 265,
    bass: [146.83, 0, 146.83, 0, 110.0, 0, 110.0, 0, 130.81, 0, 130.81, 0, 146.83, 0, 164.81, 0],
    chords: [
      [293.66, 369.99, 440.0], // D
      [220.0, 277.18, 329.63], // A
      [261.63, 329.63, 392.0], // C
      [196.0, 246.94, 293.66], // G
    ],
    melody: [587.33, 0, 659.25, 739.99, 880.0, 0, 739.99, 659.25, 587.33, 659.25, 523.25, 0, 587.33, 0, 440.0, 0],
  },
  // Adventurous warm fantasy/space synth-bell groove (Boss RPG / Air Combat)
  heroic: {
    stepMs: 255,
    bass: [110.0, 0, 164.81, 0, 130.81, 0, 196.0, 0, 146.83, 0, 220.0, 0, 164.81, 0, 146.83, 0],
    chords: [
      [220.0, 261.63, 329.63], // Am
      [261.63, 329.63, 392.0], // C
      [293.66, 349.23, 440.0], // Dm
      [246.94, 329.63, 392.0], // Em
    ],
    melody: [440.0, 523.25, 659.25, 0, 587.33, 523.25, 493.88, 0, 523.25, 659.25, 783.99, 659.25, 587.33, 0, 493.88, 0],
  },
};

function ensureBgmGain(ctx: AudioContext): GainNode {
  if (!bgmMasterGain || bgmMasterGain.context !== ctx) {
    bgmMasterGain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1450, ctx.currentTime);
    bgmMasterGain.gain.setValueAtTime(0.038, ctx.currentTime);
    bgmMasterGain.connect(lp);
    lp.connect(ctx.destination);
  }
  return bgmMasterGain;
}

function playSoftBgmNote(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  durSec: number,
  wave: OscillatorType,
  peakGain: number
): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(peakGain, now + 0.022);
  g.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
  osc.connect(g);
  g.connect(dest);
  osc.start(now);
  osc.stop(now + durSec + 0.03);
}

function stepBgmTick(): void {
  if (!bgmEnabled || !activeBgmTheme || typeof document !== 'undefined' && document.hidden) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;
  const pat = BGM_PATTERNS[activeBgmTheme];
  const dest = ensureBgmGain(ctx);
  const idx = bgmStep % 16;

  // Soft warm pad chord every 4 steps
  if (idx % 4 === 0) {
    const chord = pat.chords[Math.floor(idx / 4) % pat.chords.length];
    for (const f of chord) {
      playSoftBgmNote(ctx, dest, f, (pat.stepMs * 4.2) / 1000, 'sine', 0.22);
    }
  }

  // Gentle bass pulse
  const bassFreq = pat.bass[idx];
  if (bassFreq > 0) {
    playSoftBgmNote(ctx, dest, bassFreq, (pat.stepMs * 2.2) / 1000, 'triangle', 0.36);
  }

  // Delicate kalimba/marimba melody pluck
  const melFreq = pat.melody[idx];
  if (melFreq > 0) {
    playSoftBgmNote(ctx, dest, melFreq, (pat.stepMs * 1.45) / 1000, 'sine', 0.32);
    playSoftBgmNote(ctx, dest, melFreq * 2, (pat.stepMs * 0.5) / 1000, 'sine', 0.06);
  }

  bgmStep = (bgmStep + 1) % 64;
}

export function cleanupArcadeSfxListeners(): void {
  if (typeof window !== 'undefined' && activeUnlockHandler) {
    window.removeEventListener('pointerdown', activeUnlockHandler);
    window.removeEventListener('keydown', activeUnlockHandler);
  }
  activeUnlockHandler = null;
  unlockListenerBound = false;
}

function bindGestureUnlock(): void {
  if (typeof window === 'undefined') return;
  if (audioCtx && audioCtx.state === 'running') {
    cleanupArcadeSfxListeners();
    return;
  }
  if (unlockListenerBound) return;
  unlockListenerBound = true;
  const onFirstGesture = () => {
    cleanupArcadeSfxListeners();
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        if (pendingBgmTheme && bgmEnabled) {
          startArcadeBgm(pendingBgmTheme);
        }
      }).catch(() => {});
    } else if (pendingBgmTheme && bgmEnabled && !bgmTimer) {
      startArcadeBgm(pendingBgmTheme);
    }
  };
  activeUnlockHandler = onFirstGesture;
  window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
  window.addEventListener('keydown', onFirstGesture, { once: true, passive: true });
}

export function startArcadeBgm(theme: ArcadeBgmTheme = 'cozy'): void {
  loadAudioPrefs();
  pendingBgmTheme = theme;
  bindGestureUnlock();
  if (!bgmEnabled) {
    stopArcadeBgm(false);
    return;
  }
  if (activeBgmTheme === theme && bgmTimer) return;
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  activeBgmTheme = theme;
  bgmStep = 0;
  const pat = BGM_PATTERNS[theme];
  stepBgmTick();
  bgmTimer = setInterval(stepBgmTick, pat.stepMs);
}

export function stopArcadeBgm(clearPending = true): void {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  activeBgmTheme = null;
  if (clearPending) {
    pendingBgmTheme = null;
    cleanupArcadeSfxListeners();
  }
}

export function setArcadeBgmEnabled(enabled: boolean): void {
  loadAudioPrefs();
  bgmEnabled = enabled;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BGM_ENABLED_KEY, enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }
  if (!enabled) {
    stopArcadeBgm(false);
  } else {
    startArcadeBgm(pendingBgmTheme || 'cozy');
  }
}

/** Gently duck BGM volume for ~1.1s so English word pronunciation stays crystal clear */
export function duckArcadeBgmTemporarily(ms = 1100): void {
  if (!audioCtx || !bgmMasterGain || !bgmEnabled) return;
  try {
    const now = audioCtx.currentTime;
    bgmMasterGain.gain.cancelScheduledValues(now);
    bgmMasterGain.gain.setTargetAtTime(0.012, now, 0.05);
    bgmMasterGain.gain.setTargetAtTime(0.038, now + ms / 1000, 0.16);
  } catch {
    // ignore
  }
}

// ═══ JUICY DUOLINGO-GRADE MULTI-LAYERED SFX ═════════════════════════════════

const PENTATONIC_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export function playArcadeSfx(type: ArcadeSfxType, comboStep = 0): void {
  loadAudioPrefs();
  if (sfxMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (
    freqStart: number,
    freqEnd: number,
    dur: number,
    wave: OscillatorType,
    vol: number,
    delay = 0
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, now + delay);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + dur);
    }
    gain.gain.setValueAtTime(0.001, now + delay);
    gain.gain.linearRampToValueAtTime(vol, now + delay + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.025);
  };

  try {
    switch (type) {
      case 'pop':
        // Warm wooden marimba bubble tap
        tone(420, 680, 0.075, 'sine', 0.13);
        tone(840, 1020, 0.045, 'triangle', 0.05, 0.01);
        break;
      case 'flip':
        // Crisp tile reveal swish
        tone(340, 560, 0.065, 'triangle', 0.08);
        break;
      case 'coin': {
        // Ascending pentatonic chime — every combo climbs sweeter!
        const base = PENTATONIC_SCALE[Math.min(PENTATONIC_SCALE.length - 1, Math.max(0, comboStep))];
        tone(base, base * 1.02, 0.09, 'triangle', 0.14, 0);
        tone(base * 1.5, base * 1.52, 0.15, 'sine', 0.14, 0.055);
        break;
      }
      case 'snip':
        // Metallic wire-cutter snip
        tone(1400, 620, 0.055, 'triangle', 0.1, 0);
        tone(980, 1480, 0.05, 'sine', 0.07, 0.02);
        break;
      case 'freeze':
        // Shimmering ice crystal cascade
        tone(1046.5, 1318.5, 0.12, 'sine', 0.11, 0);
        tone(1318.5, 1568.0, 0.14, 'sine', 0.11, 0.06);
        tone(1760.0, 2093.0, 0.22, 'triangle', 0.09, 0.12);
        break;
      case 'heal':
        // Warm restorative harp arpeggio
        tone(440, 440, 0.12, 'sine', 0.12, 0);
        tone(554.37, 554.37, 0.14, 'sine', 0.12, 0.07);
        tone(659.25, 659.25, 0.18, 'sine', 0.13, 0.14);
        tone(880, 880, 0.26, 'triangle', 0.11, 0.21);
        break;
      case 'slash':
        tone(760, 220, 0.12, 'sawtooth', 0.07, 0);
        tone(540, 920, 0.11, 'triangle', 0.11, 0.025);
        break;
      case 'hit':
        tone(190, 68, 0.15, 'triangle', 0.15, 0);
        tone(120, 55, 0.14, 'square', 0.07, 0.01);
        break;
      case 'crit':
        tone(523.25, 783.99, 0.09, 'triangle', 0.14, 0);
        tone(783.99, 1046.5, 0.11, 'triangle', 0.15, 0.065);
        tone(1046.5, 1568.0, 0.22, 'sine', 0.16, 0.13);
        break;
      case 'boom':
        tone(150, 38, 0.38, 'sawtooth', 0.16, 0);
        tone(95, 34, 0.44, 'triangle', 0.16, 0.02);
        break;
      case 'tick':
        tone(860, 700, 0.038, 'triangle', 0.065, 0);
        break;
      case 'splash':
        tone(340, 640, 0.11, 'sine', 0.1, 0);
        tone(520, 960, 0.14, 'triangle', 0.09, 0.05);
        break;
      case 'bonk':
        tone(280, 145, 0.16, 'triangle', 0.13, 0);
        tone(185, 118, 0.17, 'sine', 0.11, 0.065);
        break;
      case 'victory':
        tone(523.25, 523.25, 0.11, 'triangle', 0.13, 0);
        tone(659.25, 659.25, 0.11, 'triangle', 0.13, 0.085);
        tone(783.99, 783.99, 0.13, 'triangle', 0.14, 0.17);
        tone(1046.5, 1046.5, 0.3, 'sine', 0.16, 0.26);
        tone(1318.5, 1318.5, 0.28, 'sine', 0.08, 0.31);
        break;
    }
  } catch {
    // Ignore audio context edge errors
  }
}
