/**
 * Offline Paid Exam Pending Grading Attempt Queue (F12 / W2A-S3).
 *
 * Paid exam answer keys are NEVER stored in client JS, base installers, or offline OTA manifests.
 * Submitting a paid exam while offline freezes elapsed time + answers into a `PendingGradingAttempt`
 * under `wn_pending_exam_grades_v1` (purged on logout/account switch by W2A-S2) instead of
 * recording a fake `0/100` score. On reconnect, `exam-grading-client.ts` submits each pending
 * attempt idempotently by `attemptId` to `POST /api/exams/[id]/grade`.
 */
import type { ExamAttemptSummary } from '../types/exam.ts';

export const PENDING_EXAM_GRADES_STORAGE_KEY = 'wn_pending_exam_grades_v1';
const MAX_PENDING_ATTEMPTS = 50;

export type PendingGradingStatus =
  | 'pending_online_grade'
  | 'plan_expired_renew_required';

export interface PendingCustomQuestionOption {
  id: string;
  number: number;
  options?: Array<{ id: string; text: string }>;
}

export interface PendingGradingAttempt {
  attemptId: string;
  examId: string;
  examTitle: string;
  answers: Record<string, string>;
  mode: 'tutor' | 'mock';
  submittedAtMs: number;
  elapsedSec: number;
  status: PendingGradingStatus;
  /** Optional custom exam shuffled option texts required for authoritative server replay grading */
  customQuestionOptions?: PendingCustomQuestionOption[];
  /** Optional single-Part scope question numbers for library exams (ARCH-004) */
  questionNumbers?: number[];
  lastErrorCode?: string;
  lastAttemptedAtMs?: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createPendingAttemptId(examId: string): string {
  const clean = String(examId || 'exam').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 10);
  return `att_${clean}_${Date.now().toString(36)}_${rand}`;
}

function isValidCustomQuestionOptions(raw: unknown): raw is PendingCustomQuestionOption[] {
  if (!Array.isArray(raw)) return false;
  return raw.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const rec = item as Record<string, unknown>;
    if (typeof rec.id !== 'string' || !rec.id) return false;
    if (typeof rec.number !== 'number' || !Number.isFinite(rec.number)) return false;
    if (rec.options !== undefined) {
      if (!Array.isArray(rec.options)) return false;
      const validOpts = rec.options.every((opt) => {
        if (!opt || typeof opt !== 'object') return false;
        const o = opt as Record<string, unknown>;
        return typeof o.id === 'string' && typeof o.text === 'string';
      });
      if (!validOpts) return false;
    }
    return true;
  });
}

function isValidPendingAttempt(raw: unknown): raw is PendingGradingAttempt {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.attemptId === 'string' &&
    obj.attemptId.length > 0 &&
    typeof obj.examId === 'string' &&
    obj.examId.length > 0 &&
    typeof obj.examTitle === 'string' &&
    obj.answers !== null &&
    typeof obj.answers === 'object' &&
    (obj.mode === 'tutor' || obj.mode === 'mock') &&
    typeof obj.submittedAtMs === 'number' &&
    Number.isFinite(obj.submittedAtMs) &&
    typeof obj.elapsedSec === 'number' &&
    Number.isFinite(obj.elapsedSec) &&
    (obj.status === 'pending_online_grade' || obj.status === 'plan_expired_renew_required') &&
    (obj.customQuestionOptions === undefined ||
      isValidCustomQuestionOptions(obj.customQuestionOptions)) &&
    (obj.questionNumbers === undefined ||
      (Array.isArray(obj.questionNumbers) &&
        obj.questionNumbers.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= 200)))
  );
}

export function loadPendingGradingAttempts(storage?: StorageLike | null): PendingGradingAttempt[] {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return [];
  try {
    const raw = store.getItem(PENDING_EXAM_GRADES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidPendingAttempt);
  } catch {
    return [];
  }
}

export function savePendingGradingAttempts(
  attempts: readonly PendingGradingAttempt[],
  storage?: StorageLike | null
): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;
  try {
    const trimmed = attempts.slice(0, MAX_PENDING_ATTEMPTS);
    if (trimmed.length === 0) {
      store.removeItem(PENDING_EXAM_GRADES_STORAGE_KEY);
    } else {
      store.setItem(PENDING_EXAM_GRADES_STORAGE_KEY, JSON.stringify(trimmed));
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function enqueuePendingGradingAttempt(
  input: Omit<PendingGradingAttempt, 'status'> & { status?: PendingGradingStatus },
  storage?: StorageLike | null
): PendingGradingAttempt {
  const entry: PendingGradingAttempt = {
    ...input,
    answers: { ...input.answers },
    ...(input.customQuestionOptions
      ? {
          customQuestionOptions: input.customQuestionOptions.map((q) => ({
            id: q.id,
            number: q.number,
            ...(q.options ? { options: q.options.map((o) => ({ id: o.id, text: o.text })) } : {}),
          })),
        }
      : {}),
    status: input.status ?? 'pending_online_grade',
  };
  const current = loadPendingGradingAttempts(storage);
  const filtered = current.filter((item) => item.attemptId !== entry.attemptId);
  const next = [entry, ...filtered].slice(0, MAX_PENDING_ATTEMPTS);
  savePendingGradingAttempts(next, storage);
  return entry;
}

export function removePendingGradingAttempt(
  attemptId: string,
  storage?: StorageLike | null
): PendingGradingAttempt[] {
  const current = loadPendingGradingAttempts(storage);
  const next = current.filter((item) => item.attemptId !== attemptId);
  savePendingGradingAttempts(next, storage);
  return next;
}

export function markPendingAttemptPlanExpired(
  attemptId: string,
  errorCode = 'PLAN_EXPIRED_RENEW_REQUIRED',
  storage?: StorageLike | null
): PendingGradingAttempt[] {
  const current = loadPendingGradingAttempts(storage);
  const now = Date.now();
  const next = current.map((item) =>
    item.attemptId === attemptId
      ? {
          ...item,
          status: 'plan_expired_renew_required' as const,
          lastErrorCode: errorCode,
          lastAttemptedAtMs: now,
        }
      : item
  );
  savePendingGradingAttempts(next, storage);
  return next;
}

export function clearAllPendingGradingAttempts(storage?: StorageLike | null): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;
  try {
    store.removeItem(PENDING_EXAM_GRADES_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Deduplicates `examHistory` by `attemptId` (`summary.id`) so reconnect retries
 * or multi-device sync never create duplicate graded history rows (`F12`).
 */
export function dedupeExamHistoryByAttemptId(
  existing: readonly ExamAttemptSummary[],
  incoming: ExamAttemptSummary
): ExamAttemptSummary[] {
  if (!incoming?.id) return [...existing];
  const filtered = existing.filter((item) => item.id !== incoming.id);
  return [incoming, ...filtered];
}
