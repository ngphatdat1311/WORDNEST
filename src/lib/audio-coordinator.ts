export type AudioChannelId = 'exam_audio' | 'tutor_voice' | 'tts';

const activeStoppers = new Map<AudioChannelId, () => void>();
let mobileAudioUnlocked = false;

/**
 * Ensures only one audio channel plays at a time across the exam room
 * (prevents Listening exam audio and Cô My voice from ever overlapping).
 */
export function claimAudioChannel(channel: AudioChannelId, stopSelf: () => void): void {
  for (const [otherChannel, stopFn] of activeStoppers.entries()) {
    if (otherChannel !== channel) {
      try {
        stopFn();
      } catch {
        // Ignore cleanup errors
      }
      activeStoppers.delete(otherChannel);
    }
  }
  activeStoppers.set(channel, stopSelf);
}

export function releaseAudioChannel(channel: AudioChannelId): void {
  activeStoppers.delete(channel);
}

export function hasActiveAudioChannel(channel: AudioChannelId): boolean {
  return activeStoppers.has(channel);
}

export function isAutoplayBlockedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = 'name' in err ? String((err as { name?: unknown }).name) : '';
  return name === 'NotAllowedError';
}

export function isAbortPlaybackError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = 'name' in err ? String((err as { name?: unknown }).name) : '';
  return name === 'AbortError';
}

export function stopAllAudioChannels(): void {
  for (const stopFn of activeStoppers.values()) {
    try {
      stopFn();
    } catch {
      // Ignore
    }
  }
  activeStoppers.clear();
}

/**
 * Unlocks Web Audio / HTMLAudioElement autoplay policies on iOS Safari & Android Chrome
 * on the learner's very first pointer/touch interaction.
 */
export function installMobileAudioUnlock(): () => void {
  if (typeof window === 'undefined' || mobileAudioUnlocked) return () => {};

  const handleFirstGesture = () => {
    if (mobileAudioUnlocked) return;
    mobileAudioUnlocked = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        window.setTimeout(() => {
          void ctx.close().catch(() => {});
        }, 250);
      }
    } catch {
      // Ignore if AudioContext is restricted
    }
    window.removeEventListener('touchstart', handleFirstGesture);
    window.removeEventListener('pointerdown', handleFirstGesture);
  };

  window.addEventListener('touchstart', handleFirstGesture, { passive: true, once: true });
  window.addEventListener('pointerdown', handleFirstGesture, { passive: true, once: true });

  return () => {
    window.removeEventListener('touchstart', handleFirstGesture);
    window.removeEventListener('pointerdown', handleFirstGesture);
  };
}
