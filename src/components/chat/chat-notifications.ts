const CHAT_SOUND_STORAGE_KEY = 'wn_chat_sound_v1';

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  const AudioCtx = window.AudioContext || win.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

export function isChatSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(CHAT_SOUND_STORAGE_KEY);
    if (raw === null) return true;
    return raw !== '0' && raw !== 'false';
  } catch {
    return true;
  }
}

export function setChatSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CHAT_SOUND_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function playChatNotificationSound(): void {
  if (typeof window === 'undefined' || !isChatSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore autoplay restriction rejections.
      });
    }

    const now = ctx.currentTime;
    const notes: readonly { frequency: number; start: number; duration: number }[] = [
      { frequency: 880, start: now, duration: 0.095 },
      { frequency: 1174.66, start: now + 0.068, duration: 0.112 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.frequency, note.start);

      gain.gain.setValueAtTime(0.0001, note.start);
      gain.gain.linearRampToValueAtTime(0.09, note.start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, note.start + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(note.start);
      osc.stop(note.start + note.duration + 0.01);
    }
  } catch {
    // Silently ignore audio errors or autoplay blocks.
  }
}

export async function requestChatDesktopNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return 'default';
  }
}

export function showChatDesktopNotification(opts: {
  title: string;
  body: string;
  tag?: string;
  onClick?: () => void;
}): void {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Notification === 'undefined'
  ) {
    return;
  }
  if (Notification.permission !== 'granted' || !document.hidden) {
    return;
  }

  try {
    const notification = new Notification(opts.title, {
      body: opts.body,
      tag: opts.tag,
      silent: !isChatSoundEnabled(),
    });
    notification.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore window focus errors.
      }
      opts.onClick?.();
      notification.close();
    };
  } catch {
    // Ignore notification errors in restricted browser contexts.
  }
}
