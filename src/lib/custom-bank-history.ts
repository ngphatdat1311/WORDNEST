export const CUSTOM_BANK_HISTORY_STORAGE_KEY = 'wn_custom_bank_seen_v1';
const STORAGE_KEY = CUSTOM_BANK_HISTORY_STORAGE_KEY;
const MAX_STORED_IDS = 300;
const SIDECAR_DATA_CHANGED_EVENT = 'wordnest:sidecar-data-changed';

function notifyCustomBankSidecarChanged(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent(SIDECAR_DATA_CHANGED_EVENT, { detail: { source: 'custom-bank-history' } })
      );
    } catch {
      // Ignore in non-DOM environments
    }
  }
}

export interface SeenBankHistory {
  /** Most recently practiced bank question IDs (newest first). */
  recentIds: string[];
  /** Total custom sessions launched from Đi chợ / Mistake Drill. */
  sessionsCompleted: number;
  updatedAt: string;
}

function defaultHistory(): SeenBankHistory {
  return {
    recentIds: [],
    sessionsCompleted: 0,
    updatedAt: '',
  };
}

export function loadSeenBankHistory(): SeenBankHistory {
  if (typeof window === 'undefined') return defaultHistory();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultHistory();
    const parsed = JSON.parse(raw) as Partial<SeenBankHistory>;
    const recentIds = Array.isArray(parsed.recentIds)
      ? parsed.recentIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
      : [];
    return {
      recentIds: Array.from(new Set(recentIds)).slice(0, MAX_STORED_IDS),
      sessionsCompleted: typeof parsed.sessionsCompleted === 'number' ? parsed.sessionsCompleted : 0,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return defaultHistory();
  }
}

export function recordSeenBankQuestionIds(questionIds: string[]): SeenBankHistory {
  const prev = loadSeenBankHistory();
  const cleanIncoming = questionIds.filter((id) => typeof id === 'string' && id.trim().length > 0);
  if (cleanIncoming.length === 0) return prev;

  // Put newly practiced IDs at front, keep unique, cap at MAX_STORED_IDS
  const merged = Array.from(new Set([...cleanIncoming, ...prev.recentIds])).slice(0, MAX_STORED_IDS);
  const next: SeenBankHistory = {
    recentIds: merged,
    sessionsCompleted: prev.sessionsCompleted + 1,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // storage quota ignore
    }
    notifyCustomBankSidecarChanged();
  }
  return next;
}

export function clearSeenBankHistory(opts?: { silent?: boolean }): SeenBankHistory {
  const empty = defaultHistory();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    if (!opts?.silent) {
      notifyCustomBankSidecarChanged();
    }
  }
  return empty;
}

export function exportSeenBankHistory(): SeenBankHistory | undefined {
  const history = loadSeenBankHistory();
  if (history.recentIds.length === 0 && history.sessionsCompleted === 0 && !history.updatedAt) {
    return undefined;
  }
  return {
    recentIds: history.recentIds.slice(0, MAX_STORED_IDS),
    sessionsCompleted: Math.max(0, Math.round(history.sessionsCompleted)),
    updatedAt: history.updatedAt,
  };
}

export function importSeenBankHistory(
  incoming: SeenBankHistory | undefined,
  mode: 'merge' | 'replace' = 'merge'
): void {
  if (typeof window === 'undefined') return;
  if (mode === 'replace') {
    if (!incoming || typeof incoming !== 'object') {
      clearSeenBankHistory({ silent: true });
      return;
    }
    const recentIds = Array.isArray(incoming.recentIds)
      ? Array.from(
          new Set(
            incoming.recentIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          )
        ).slice(0, MAX_STORED_IDS)
      : [];
    const sessionsCompleted =
      typeof incoming.sessionsCompleted === 'number' && Number.isFinite(incoming.sessionsCompleted)
        ? Math.max(0, Math.round(incoming.sessionsCompleted))
        : 0;
    const updatedAt = typeof incoming.updatedAt === 'string' ? incoming.updatedAt : '';
    if (recentIds.length === 0 && sessionsCompleted === 0 && !updatedAt) {
      clearSeenBankHistory({ silent: true });
      return;
    }
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ recentIds, sessionsCompleted, updatedAt })
      );
    } catch {
      // ignore storage errors
    }
    return;
  }

  if (!incoming || typeof incoming !== 'object') return;
  const prev = loadSeenBankHistory();
  const incIds = Array.isArray(incoming.recentIds)
    ? incoming.recentIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const prevMs = Date.parse(prev.updatedAt || '') || 0;
  const incMs = Date.parse(incoming.updatedAt || '') || 0;
  const orderedIds = incMs >= prevMs ? [...incIds, ...prev.recentIds] : [...prev.recentIds, ...incIds];
  const merged: SeenBankHistory = {
    recentIds: Array.from(new Set(orderedIds)).slice(0, MAX_STORED_IDS),
    sessionsCompleted: Math.max(
      prev.sessionsCompleted,
      typeof incoming.sessionsCompleted === 'number' && Number.isFinite(incoming.sessionsCompleted)
        ? Math.max(0, Math.round(incoming.sessionsCompleted))
        : 0
    ),
    updatedAt: incMs >= prevMs ? (incoming.updatedAt || prev.updatedAt) : prev.updatedAt,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
}
