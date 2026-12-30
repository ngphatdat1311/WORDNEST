/**
 * Client-side Server Grading & Reconnect Sync Helper (MR-02 / F12 / W2A-S3).
 *
 * Submits exam attempts to `POST /api/exams/[id]/grade` with idempotent `attemptId`.
 * Handles offline queuing (`PendingGradingAttempt`) and post-expiry `403 PLAN_EXPIRED_RENEW_REQUIRED`
 * without ever discarding ungraded learner work or faking a `0/100` score.
 */
import type {
  ExamAttemptSummary,
  ExamMistakeRecord,
  ExamQuestion,
} from '../types/exam.ts';
import {
  loadPendingGradingAttempts,
  markPendingAttemptPlanExpired,
  removePendingGradingAttempt,
  createPendingAttemptId,
  enqueuePendingGradingAttempt,
  type PendingGradingAttempt,
  type StorageLike,
} from './offline-pending-grades.ts';

export interface ServerGradeSuccessResponse {
  ok: true;
  attemptId: string;
  summary: ExamAttemptSummary;
  mistakes: ExamMistakeRecord[];
  perQuestionCorrect: Record<string, boolean>;
  answerKeys: Record<string, string>;
}

export type ServerGradeResult =
  | ServerGradeSuccessResponse
  | {
      ok: false;
      offline: true;
      error: string;
    }
  | {
      ok: false;
      offline: false;
      status: number;
      code?: string;
      error: string;
      upgradeUrl?: string;
    };

export interface SubmitServerGradeParams {
  examId: string;
  examTitle?: string;
  attemptId: string;
  answers: Record<string, string>;
  mode: 'tutor' | 'mock';
  durationSec: number;
  /** Optional custom exam question option texts for server-side shuffled custom exam grading */
  customQuestionOptions?: Array<{
    id: string;
    number: number;
    options?: Array<{ id: string; text: string }>;
  }>;
  /** Optional single-Part scope question numbers for library exams (WN-004) */
  questionNumbers?: number[];
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export async function submitExamForServerGrading(
  params: SubmitServerGradeParams
): Promise<ServerGradeResult> {
  const fetchFn = params.fetchImpl ?? globalThis.fetch;
  if (!fetchFn) {
    return {
      ok: false,
      offline: true,
      error: 'Không thể kết nối máy chủ chấm điểm lúc này.',
    };
  }

  try {
    const res = await fetchFn(`/api/exams/${encodeURIComponent(params.examId)}/grade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      cache: 'no-store',
      signal: params.signal,
      body: JSON.stringify({
        attemptId: params.attemptId,
        examTitle: params.examTitle,
        answers: params.answers,
        mode: params.mode,
        durationSec: params.durationSec,
        customQuestionOptions: params.customQuestionOptions,
        ...(params.questionNumbers && params.questionNumbers.length > 0
          ? { questionNumbers: params.questionNumbers }
          : {}),
      }),
    });

    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return {
        ok: false,
        offline: false,
        status: res.status,
        code: typeof data?.code === 'string' ? data.code : undefined,
        error:
          typeof data?.error === 'string'
            ? data.error
            : `Máy chủ chấm điểm trả về lỗi (${res.status}).`,
        upgradeUrl: typeof data?.upgradeUrl === 'string' ? data.upgradeUrl : undefined,
      };
    }

    if (!data || data.ok !== true || !data.summary) {
      return {
        ok: false,
        offline: false,
        status: 502,
        error: 'Phản hồi chấm điểm từ máy chủ không hợp lệ.',
      };
    }

    return {
      ok: true,
      attemptId: String(data.attemptId || params.attemptId),
      summary: data.summary as ExamAttemptSummary,
      mistakes: Array.isArray(data.mistakes) ? (data.mistakes as ExamMistakeRecord[]) : [],
      perQuestionCorrect:
        data.perQuestionCorrect && typeof data.perQuestionCorrect === 'object'
          ? (data.perQuestionCorrect as Record<string, boolean>)
          : {},
      answerKeys:
        data.answerKeys && typeof data.answerKeys === 'object'
          ? (data.answerKeys as Record<string, string>)
          : {},
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    if (isAbort) {
      return {
        ok: false,
        offline: false,
        status: 499,
        error: 'Yêu cầu chấm điểm đã bị hủy.',
      };
    }
    return {
      ok: false,
      offline: true,
      error: 'Đang mất kết nối mạng — bài làm đã được lưu an toàn để tự động chấm khi có mạng.',
    };
  }
}

export async function fetchExamAnswerKeysFromServer(
  examId: string,
  options?: { fetchImpl?: typeof fetch; signal?: AbortSignal }
): Promise<Record<string, string> | null> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (!fetchFn || !examId) return null;
  try {
    const res = await fetchFn(`/api/exams/${encodeURIComponent(examId)}/keys`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      signal: options?.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      answers?: Record<string, string>;
    } | null;
    if (!data || !data.answers || typeof data.answers !== 'object') return null;
    return data.answers;
  } catch {
    return null;
  }
}

export function extractCustomQuestionOptionsPayload(
  questions: readonly ExamQuestion[]
): Array<{ id: string; number: number; options?: Array<{ id: string; text: string }> }> {
  return questions.map((q) => ({
    id: q.id,
    number: q.number,
    options: q.options?.map((o) => ({ id: o.id, text: o.text })),
  }));
}

export interface FlushPendingGradesResult {
  graded: Array<{ attempt: PendingGradingAttempt; result: ServerGradeSuccessResponse }>;
  expired: PendingGradingAttempt[];
  remainingOffline: PendingGradingAttempt[];
}

/**
 * Replays queued `PendingGradingAttempt` items idempotently on reconnect (`F12`).
 * - Graded items are removed from the pending queue and handed to `onGraded`.
 * - Items receiving `403 PLAN_EXPIRED_RENEW_REQUIRED` are marked expired and PRESERVED.
 * - Offline failures stay untouched in the queue for the next reconnect.
 */
async function runFlushPendingGradingAttempts(options?: {
  storage?: StorageLike | null;
  fetchImpl?: typeof fetch;
  onGraded?: (
    result: ServerGradeSuccessResponse,
    attempt: PendingGradingAttempt
  ) => void | Promise<void>;
  onPlanExpired?: (attempt: PendingGradingAttempt) => void;
}): Promise<FlushPendingGradesResult> {
  const queue = loadPendingGradingAttempts(options?.storage);
  const graded: Array<{ attempt: PendingGradingAttempt; result: ServerGradeSuccessResponse }> = [];
  const expired: PendingGradingAttempt[] = [];
  const remainingOffline: PendingGradingAttempt[] = [];

  for (const attempt of queue) {
    const res = await submitExamForServerGrading({
      examId: attempt.examId,
      examTitle: attempt.examTitle,
      attemptId: attempt.attemptId,
      answers: attempt.answers,
      mode: attempt.mode,
      durationSec: attempt.elapsedSec,
      customQuestionOptions: attempt.customQuestionOptions,
      questionNumbers: attempt.questionNumbers,
      fetchImpl: options?.fetchImpl,
    });

    if (res.ok) {
      removePendingGradingAttempt(attempt.attemptId, options?.storage);
      graded.push({ attempt, result: res });
      if (options?.onGraded) {
        await options.onGraded(res, attempt);
      }
    } else if (res.offline) {
      remainingOffline.push(attempt);
    } else if (res.status === 403 && res.code === 'PLAN_EXPIRED_RENEW_REQUIRED') {
      const updated = markPendingAttemptPlanExpired(
        attempt.attemptId,
        res.code,
        options?.storage
      );
      const marked = updated.find((u) => u.attemptId === attempt.attemptId) || attempt;
      expired.push(marked);
      options?.onPlanExpired?.(marked);
    } else {
      remainingOffline.push(attempt);
    }
  }

  return { graded, expired, remainingOffline };
}

export async function flushPendingGradingAttempts(options?: {
  storage?: StorageLike | null;
  fetchImpl?: typeof fetch;
  onGraded?: (
    result: ServerGradeSuccessResponse,
    attempt: PendingGradingAttempt
  ) => void | Promise<void>;
  onPlanExpired?: (attempt: PendingGradingAttempt) => void;
}): Promise<FlushPendingGradesResult> {
  // Coordinate across concurrent browser tabs using Web Locks API when available (skip when custom test storage injected)
  const locksApi =
    !options?.storage && typeof navigator !== 'undefined'
      ? (navigator as unknown as {
          locks?: {
            request: <T>(
              name: string,
              opts: { ifAvailable?: boolean },
              cb: (lock: unknown) => Promise<T>
            ) => Promise<T>;
          };
        }).locks
      : undefined;

  if (locksApi && typeof locksApi.request === 'function') {
    return locksApi.request('wordnest-pending-grades-flush', { ifAvailable: true }, async (lock) => {
      if (!lock) {
        return { graded: [], expired: [], remainingOffline: loadPendingGradingAttempts(options?.storage) };
      }
      return runFlushPendingGradingAttempts(options);
    });
  }

  return runFlushPendingGradingAttempts(options);
}

export type ExamSubmissionOutcome =
  | {
      kind: 'graded';
      summary: ExamAttemptSummary;
      mistakes: ExamMistakeRecord[];
      perQuestionCorrect: Record<string, boolean>;
      answerKeys?: Record<string, string>;
      hasKeyed: boolean;
    }
  | { kind: 'queued_offline'; attemptId: string }
  | { kind: 'plan_expired'; attemptId: string; error: string }
  | { kind: 'error'; error: string };

/**
 * Orchestrates exam submission for `ExamStudio` while keeping component size compact:
 * submits to `POST /api/exams/[id]/grade`, queues `PendingGradingAttempt` on offline/403 expiry.
 */
export async function submitAndReconcileExamAttempt(params: {
  examId: string;
  examTitle: string;
  answers: Record<string, string>;
  mode: 'tutor' | 'mock';
  elapsedSec: number;
  questions: readonly ExamQuestion[];
  isCustomExam: boolean;
  questionNumbers?: number[];
  fetchImpl?: typeof fetch;
  storage?: StorageLike | null;
}): Promise<ExamSubmissionOutcome> {
  const attemptId = createPendingAttemptId(params.examId);
  const customQuestionOptions = params.isCustomExam
    ? extractCustomQuestionOptionsPayload(params.questions)
    : undefined;
  const scopedQuestionNumbers =
    !params.isCustomExam && params.questionNumbers && params.questionNumbers.length > 0
      ? params.questionNumbers
      : undefined;
  const res = await submitExamForServerGrading({
    examId: params.examId,
    examTitle: params.examTitle,
    attemptId,
    answers: params.answers,
    mode: params.mode,
    durationSec: params.elapsedSec,
    customQuestionOptions,
    questionNumbers: scopedQuestionNumbers,
    fetchImpl: params.fetchImpl,
  });

  if (res.ok) {
    return {
      kind: 'graded',
      summary: res.summary,
      mistakes: res.mistakes,
      perQuestionCorrect: res.perQuestionCorrect,
      answerKeys: res.answerKeys,
      hasKeyed: true,
    };
  }

  if (res.offline) {
    enqueuePendingGradingAttempt(
      {
        attemptId,
        examId: params.examId,
        examTitle: params.examTitle,
        answers: params.answers,
        mode: params.mode,
        submittedAtMs: Date.now(),
        elapsedSec: params.elapsedSec,
        customQuestionOptions,
        ...(scopedQuestionNumbers ? { questionNumbers: scopedQuestionNumbers } : {}),
      },
      params.storage
    );
    return { kind: 'queued_offline', attemptId };
  }

  if (res.status === 403 && res.code === 'PLAN_EXPIRED_RENEW_REQUIRED') {
    enqueuePendingGradingAttempt(
      {
        attemptId,
        examId: params.examId,
        examTitle: params.examTitle,
        answers: params.answers,
        mode: params.mode,
        submittedAtMs: Date.now(),
        elapsedSec: params.elapsedSec,
        customQuestionOptions,
        ...(scopedQuestionNumbers ? { questionNumbers: scopedQuestionNumbers } : {}),
        status: 'plan_expired_renew_required',
        lastErrorCode: res.code,
      },
      params.storage
    );
    return { kind: 'plan_expired', attemptId, error: res.error };
  }

  return { kind: 'error', error: res.error };
}

export interface GlobalPendingGradesFlusherOptions {
  isAuthenticated: () => boolean;
  isOnline?: () => boolean;
  storage?: StorageLike | null;
  fetchImpl?: typeof fetch;
  onGraded?: (
    result: ServerGradeSuccessResponse,
    attempt: PendingGradingAttempt
  ) => void | Promise<void>;
  onPlanExpired?: (attempt: PendingGradingAttempt) => void;
}

export interface GlobalPendingGradesFlusher {
  flushIfReady: () => Promise<FlushPendingGradesResult | null>;
  attachOnlineListener: (
    target?: Pick<Window, 'addEventListener' | 'removeEventListener'> | null
  ) => () => void;
}

/**
 * Single-flight global authenticated lifecycle flusher so leaving `ExamStudio`
 * never strands queued offline exam attempts.
 */
export function createGlobalPendingGradesFlusher(
  options: GlobalPendingGradesFlusherOptions
): GlobalPendingGradesFlusher {
  let inFlight: Promise<FlushPendingGradesResult | null> | null = null;

  const checkOnline = () => {
    if (options.isOnline) return options.isOnline();
    return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  };

  const flushIfReady = (): Promise<FlushPendingGradesResult | null> => {
    if (!options.isAuthenticated() || !checkOnline()) {
      return Promise.resolve(null);
    }
    if (loadPendingGradingAttempts(options.storage).length === 0) {
      return Promise.resolve(null);
    }
    if (inFlight) {
      return inFlight;
    }
    inFlight = flushPendingGradingAttempts({
      storage: options.storage,
      fetchImpl: options.fetchImpl,
      onGraded: options.onGraded,
      onPlanExpired: options.onPlanExpired,
    }).finally(() => {
      inFlight = null;
    });
    return inFlight;
  };

  const attachOnlineListener = (
    target: Pick<Window, 'addEventListener' | 'removeEventListener'> | null =
      typeof window !== 'undefined' ? window : null
  ) => {
    if (!target) return () => {};
    const onOnline = () => {
      void flushIfReady();
    };
    target.addEventListener('online', onOnline);
    return () => {
      target.removeEventListener('online', onOnline);
    };
  };

  return {
    flushIfReady,
    attachOnlineListener,
  };
}
