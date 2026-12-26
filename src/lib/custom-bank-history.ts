const STORAGE_KEY = 'wn_custom_bank_seen_v1';
const MAX_STORED_IDS = 300;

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
  }
  return next;
}

export function clearSeenBankHistory(): SeenBankHistory {
  const empty = defaultHistory();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return empty;
}
