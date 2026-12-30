import type { StudentPdfHighlight, WordPaperAnnotation } from '../types/exam.ts';

export interface ExamDraftRecord {
  examId: string;
  examTitle: string;
  mode: 'tutor' | 'mock';
  answers: Record<string, string>;
  flagged: Record<string, boolean>;
  qIndex: number;
  remainingSec: number;
  answeredCount: number;
  totalQuestions: number;
  updatedAt: string;
  /** Optional persisted study marks (backward-compatible with older drafts) */
  wordAnnotations?: WordPaperAnnotation[];
  studentHighlights?: StudentPdfHighlight[];
  userStruckOpts?: Record<string, boolean>;
  /** Persisted Listening playback position in seconds (UX-205) */
  audioCurrentSec?: number;
}

export const EXAM_DRAFTS_STORAGE_KEY = 'wordnest_exam_drafts_v1';
export const EXAM_DRAFT_TOMBSTONES_STORAGE_KEY = 'wordnest_exam_draft_tombstones_v1';
export const SIDECAR_DATA_CHANGED_EVENT = 'wordnest:sidecar-data-changed';
const STORAGE_KEY = EXAM_DRAFTS_STORAGE_KEY;
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

function notifySidecarChanged(source: string): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(SIDECAR_DATA_CHANGED_EVENT, { detail: { source } }));
    } catch {
      // Ignore in restricted/non-DOM environments
    }
  }
}

/**
 * Ephemeral dynamically assembled papers (`wn-custom-*` / `wn-mistake-drill-*`)
 * do not exist in the persistent exam catalog after refresh, so we never save dead drafts for them.
 */
export function isEphemeralDraftExamId(examId: string): boolean {
  const id = String(examId || '').trim();
  return (
    id.startsWith('wn-custom-') ||
    id.startsWith('wn-mistake-') ||
    id.startsWith('custom-') ||
    id.startsWith('mistake-')
  );
}

function hasMeaningfulDraftContent(rec: {
  answeredCount: number;
  flagged?: Record<string, boolean>;
  wordAnnotations?: WordPaperAnnotation[];
  studentHighlights?: StudentPdfHighlight[];
  userStruckOpts?: Record<string, boolean>;
  audioCurrentSec?: number;
}): boolean {
  if (rec.answeredCount > 0) return true;
  if (typeof rec.audioCurrentSec === 'number' && rec.audioCurrentSec >= 3) return true;
  if (Array.isArray(rec.wordAnnotations) && rec.wordAnnotations.length > 0) return true;
  if (Array.isArray(rec.studentHighlights) && rec.studentHighlights.length > 0) return true;
  if (rec.userStruckOpts && Object.values(rec.userStruckOpts).some(Boolean)) return true;
  if (rec.flagged && Object.values(rec.flagged).some(Boolean)) return true;
  return false;
}

function normalizeLoadedDraft(rec: ExamDraftRecord): ExamDraftRecord {
  return {
    ...rec,
    answers: rec.answers && typeof rec.answers === 'object' ? rec.answers : {},
    flagged: rec.flagged && typeof rec.flagged === 'object' ? rec.flagged : {},
    wordAnnotations: Array.isArray(rec.wordAnnotations) ? rec.wordAnnotations : [],
    studentHighlights: Array.isArray(rec.studentHighlights) ? rec.studentHighlights : [],
    userStruckOpts:
      rec.userStruckOpts && typeof rec.userStruckOpts === 'object' ? rec.userStruckOpts : {},
  };
}

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

function getStorage(custom?: StorageLike): StorageLike | null {
  if (custom) return custom;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readAllDrafts(storage?: StorageLike): Record<string, ExamDraftRecord> {
  const s = getStorage(storage);
  if (!s) return {};
  try {
    const raw = s.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ExamDraftRecord>;
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const cleaned: Record<string, ExamDraftRecord> = {};
    for (const [id, rec] of Object.entries(parsed)) {
      if (!rec || typeof rec !== 'object' || !rec.examId) continue;
      if (isEphemeralDraftExamId(rec.examId)) continue;
      const ts = Date.parse(rec.updatedAt || '');
      if (Number.isFinite(ts) && now - ts > DRAFT_TTL_MS) continue;
      cleaned[id] = normalizeLoadedDraft(rec);
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeAllDrafts(map: Record<string, ExamDraftRecord>, storage?: StorageLike): void {
  const s = getStorage(storage);
  if (!s) return;
  try {
    if (Object.keys(map).length === 0 && typeof s.removeItem === 'function') {
      s.removeItem(STORAGE_KEY);
    } else {
      s.setItem(STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function readExamDraftTombstones(storage?: StorageLike): Record<string, string> {
  const s = getStorage(storage);
  if (!s) return {};
  try {
    const raw = s.getItem(EXAM_DRAFT_TOMBSTONES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const now = Date.now();
    const cleaned: Record<string, string> = {};
    for (const [examId, deletedAt] of Object.entries(parsed)) {
      const cleanId = String(examId || '').trim();
      if (!cleanId || isEphemeralDraftExamId(cleanId) || typeof deletedAt !== 'string') continue;
      const ms = Date.parse(deletedAt);
      if (!Number.isFinite(ms)) continue;
      if (now - ms > TOMBSTONE_TTL_MS) continue;
      cleaned[cleanId] = deletedAt;
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeExamDraftTombstones(map: Record<string, string>, storage?: StorageLike): void {
  const s = getStorage(storage);
  if (!s) return;
  try {
    if (Object.keys(map).length === 0 && typeof s.removeItem === 'function') {
      s.removeItem(EXAM_DRAFT_TOMBSTONES_STORAGE_KEY);
    } else {
      s.setItem(EXAM_DRAFT_TOMBSTONES_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function recordExamDraftTombstone(
  examId: string,
  deletedAt: string = new Date().toISOString(),
  storage?: StorageLike
): void {
  const cleanId = String(examId || '').trim();
  if (!cleanId || isEphemeralDraftExamId(cleanId)) return;
  const tombstones = readExamDraftTombstones(storage);
  const prevMs = tombstones[cleanId] ? Date.parse(tombstones[cleanId]) || 0 : 0;
  const nextMs = Date.parse(deletedAt) || Date.now();
  if (nextMs >= prevMs) {
    tombstones[cleanId] = Number.isFinite(Date.parse(deletedAt))
      ? deletedAt
      : new Date(nextMs).toISOString();
    writeExamDraftTombstones(tombstones, storage);
  }
}

export function exportExamDraftTombstones(storage?: StorageLike): Record<string, string> {
  return readExamDraftTombstones(storage);
}

export function importExamDraftTombstones(
  incoming: Record<string, string> | undefined,
  mode: 'merge' | 'replace' = 'merge',
  storage?: StorageLike
): void {
  if (mode === 'replace') {
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
      writeExamDraftTombstones({}, storage);
      return;
    }
    const now = Date.now();
    const cleaned: Record<string, string> = {};
    for (const [examId, deletedAt] of Object.entries(incoming)) {
      const cleanId = String(examId || '').trim();
      if (!cleanId || isEphemeralDraftExamId(cleanId) || typeof deletedAt !== 'string') continue;
      const ms = Date.parse(deletedAt);
      if (!Number.isFinite(ms) || now - ms > TOMBSTONE_TTL_MS) continue;
      cleaned[cleanId] = deletedAt;
    }
    writeExamDraftTombstones(cleaned, storage);
    return;
  }

  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return;
  const base = readExamDraftTombstones(storage);
  const now = Date.now();
  for (const [examId, deletedAt] of Object.entries(incoming)) {
    const cleanId = String(examId || '').trim();
    if (!cleanId || isEphemeralDraftExamId(cleanId) || typeof deletedAt !== 'string') continue;
    const nextMs = Date.parse(deletedAt);
    if (!Number.isFinite(nextMs) || now - nextMs > TOMBSTONE_TTL_MS) continue;
    const prevMs = base[cleanId] ? Date.parse(base[cleanId]) || 0 : 0;
    if (nextMs >= prevMs) {
      base[cleanId] = deletedAt;
    }
  }
  writeExamDraftTombstones(base, storage);
}

export function clearAllExamDraftStorage(storage?: StorageLike): void {
  const s = getStorage(storage);
  if (!s) return;
  try {
    if (typeof s.removeItem === 'function') {
      s.removeItem(STORAGE_KEY);
      s.removeItem(EXAM_DRAFT_TOMBSTONES_STORAGE_KEY);
    } else {
      s.setItem(STORAGE_KEY, '{}');
      s.setItem(EXAM_DRAFT_TOMBSTONES_STORAGE_KEY, '{}');
    }
  } catch {
    // Ignore storage cleanup errors
  }
}

export function saveExamDraft(
  draft: Omit<ExamDraftRecord, 'updatedAt' | 'answeredCount'>,
  storage?: StorageLike,
  options?: { notifySync?: boolean }
): ExamDraftRecord {
  const answeredCount = Object.values(draft.answers).filter((v) => String(v || '').trim().length > 0).length;
  const record: ExamDraftRecord = {
    ...draft,
    wordAnnotations: Array.isArray(draft.wordAnnotations) ? draft.wordAnnotations : [],
    studentHighlights: Array.isArray(draft.studentHighlights) ? draft.studentHighlights : [],
    userStruckOpts: draft.userStruckOpts && typeof draft.userStruckOpts === 'object' ? draft.userStruckOpts : {},
    answeredCount,
    updatedAt: new Date().toISOString(),
  };
  if (isEphemeralDraftExamId(draft.examId)) {
    return record;
  }
  const all = readAllDrafts(storage);
  all[draft.examId] = record;
  // Cap retained active exam drafts at 20 most recent to keep cloud sync payload safely under 900KB
  const entries = Object.entries(all);
  if (entries.length > 20) {
    entries.sort(([, a], [, b]) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));
    const trimmed: Record<string, ExamDraftRecord> = {};
    for (const [k, v] of entries.slice(0, 20)) {
      trimmed[k] = v;
    }
    writeAllDrafts(trimmed, storage);
  } else {
    writeAllDrafts(all, storage);
  }
  // A fresh user save supersedes any older deletion tombstone for this examId
  const tombstones = readExamDraftTombstones(storage);
  if (draft.examId in tombstones) {
    delete tombstones[draft.examId];
    writeExamDraftTombstones(tombstones, storage);
  }
  if (options?.notifySync !== false) {
    notifySidecarChanged('exam-draft');
  }
  return record;
}

export function loadExamDraft(examId: string, storage?: StorageLike): ExamDraftRecord | null {
  if (isEphemeralDraftExamId(examId)) return null;
  const all = readAllDrafts(storage);
  const rec = all[examId];
  if (!rec || !hasMeaningfulDraftContent(rec)) return null;
  return rec;
}

export function clearExamDraft(
  examId: string,
  storage?: StorageLike,
  opts?: { recordTombstone?: boolean; deletedAt?: string }
): void {
  const cleanId = String(examId || '').trim();
  const all = readAllDrafts(storage);
  const existed = cleanId in all;
  if (existed) {
    delete all[cleanId];
    writeAllDrafts(all, storage);
  }
  const shouldTombstone = opts?.recordTombstone !== false && Boolean(cleanId) && !isEphemeralDraftExamId(cleanId);
  if (shouldTombstone) {
    recordExamDraftTombstone(cleanId, opts?.deletedAt || new Date().toISOString(), storage);
  }
  if (existed || shouldTombstone) {
    notifySidecarChanged('exam-draft');
  }
}

export function clearAllExamDrafts(storage?: StorageLike): void {
  writeAllDrafts({}, storage);
  notifySidecarChanged('exam-draft');
}

export function listExamDrafts(storage?: StorageLike): ExamDraftRecord[] {
  return Object.values(readAllDrafts(storage))
    .filter((d) => !isEphemeralDraftExamId(d.examId) && hasMeaningfulDraftContent(d))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function exportExamDraftsMap(storage?: StorageLike): Record<string, ExamDraftRecord> {
  const map: Record<string, ExamDraftRecord> = {};
  for (const d of listExamDrafts(storage)) {
    map[d.examId] = d;
  }
  return map;
}

export function importExamDraftsMap(
  incoming: Record<string, ExamDraftRecord> | undefined,
  mode: 'merge' | 'replace' = 'merge',
  storage?: StorageLike
): void {
  if (mode === 'replace') {
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
      writeAllDrafts({}, storage);
      return;
    }
    const next: Record<string, ExamDraftRecord> = {};
    for (const [id, rec] of Object.entries(incoming)) {
      if (!rec || typeof rec !== 'object' || !rec.examId || isEphemeralDraftExamId(rec.examId)) {
        continue;
      }
      const norm = normalizeLoadedDraft(rec);
      if (!hasMeaningfulDraftContent(norm)) continue;
      next[id] = norm;
    }
    writeAllDrafts(next, storage);
    return;
  }

  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return;
  const base = readAllDrafts(storage);
  const tombstones = readExamDraftTombstones(storage);
  for (const [id, rec] of Object.entries(incoming)) {
    if (!rec || typeof rec !== 'object' || !rec.examId || isEphemeralDraftExamId(rec.examId)) {
      continue;
    }
    const norm = normalizeLoadedDraft(rec);
    if (!hasMeaningfulDraftContent(norm)) continue;
    const nextMs = Date.parse(norm.updatedAt || '') || 0;
    const tombMs = tombstones[id] ? Date.parse(tombstones[id]) || 0 : 0;
    if (tombMs > 0 && nextMs <= tombMs) {
      continue;
    }
    const prev = base[id];
    const prevMs = prev ? Date.parse(prev.updatedAt || '') || 0 : 0;
    if (!prev || nextMs >= prevMs) {
      base[id] = norm;
    }
  }
  writeAllDrafts(base, storage);
}
