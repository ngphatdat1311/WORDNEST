export interface CombinedAbortSignal {
  signal: AbortSignal;
  cleanup: () => void;
}

/**
 * Safari / iOS < 17.4 safe alternative to `AbortSignal.any(signals)`.
 * Uses native `AbortSignal.any` when available, otherwise bridges via an
 * internal `AbortController` and cleans up all `abort` listeners on disposal.
 */
export function combineAbortSignals(signals: AbortSignal[]): CombinedAbortSignal {
  const validSignals = signals.filter(Boolean);
  if (validSignals.length === 0) {
    return { signal: new AbortController().signal, cleanup: () => {} };
  }

  const alreadyAborted = validSignals.find((s) => s.aborted);
  if (alreadyAborted) {
    const controller = new AbortController();
    controller.abort(alreadyAborted.reason);
    return { signal: controller.signal, cleanup: () => {} };
  }

  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.any === 'function') {
    return {
      signal: AbortSignal.any(validSignals),
      cleanup: () => {},
    };
  }

  const controller = new AbortController();
  const listeners: Array<{ target: AbortSignal; handler: () => void }> = [];

  const cleanup = () => {
    for (const { target, handler } of listeners) {
      target.removeEventListener('abort', handler);
    }
    listeners.length = 0;
  };

  for (const s of validSignals) {
    const handler = () => {
      cleanup();
      if (!controller.signal.aborted) {
        controller.abort(s.reason);
      }
    };
    listeners.push({ target: s, handler });
    s.addEventListener('abort', handler, { once: true });
  }

  return { signal: controller.signal, cleanup };
}

/**
 * Safari / iOS < 16 safe alternative to `AbortSignal.timeout(ms)` with explicit timer cleanup.
 */
export function createTimeoutAbortSignal(timeoutMs: number): CombinedAbortSignal {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    if (!controller.signal.aborted) {
      const err =
        typeof DOMException !== 'undefined'
          ? new DOMException('The operation timed out.', 'TimeoutError')
          : Object.assign(new Error('The operation timed out.'), { name: 'TimeoutError' });
      controller.abort(err);
    }
  }, timeoutMs);

  return {
    signal: controller.signal,
    cleanup: () => clearTimeout(timer),
  };
}
