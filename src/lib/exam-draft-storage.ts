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
}

const STORAGE_KEY = 'wordnest_exam_drafts_v1';
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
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
      const ts = Date.parse(rec.updatedAt || '');
      if (Number.isFinite(ts) && now - ts > DRAFT_TTL_MS) continue;
      cleaned[id] = rec;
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
    s.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveExamDraft(
  draft: Omit<ExamDraftRecord, 'updatedAt' | 'answeredCount'>,
  storage?: StorageLike
): ExamDraftRecord {
  const answeredCount = Object.values(draft.answers).filter((v) => String(v || '').trim().length > 0).length;
  const record: ExamDraftRecord = {
    ...draft,
    answeredCount,
    updatedAt: new Date().toISOString(),
  };
  const all = readAllDrafts(storage);
  all[draft.examId] = record;
  writeAllDrafts(all, storage);
  return record;
}

export function loadExamDraft(examId: string, storage?: StorageLike): ExamDraftRecord | null {
  const all = readAllDrafts(storage);
  const rec = all[examId];
  if (!rec || rec.answeredCount <= 0) return null;
  return rec;
}

export function clearExamDraft(examId: string, storage?: StorageLike): void {
  const all = readAllDrafts(storage);
  if (!(examId in all)) return;
  delete all[examId];
  writeAllDrafts(all, storage);
}

export function listExamDrafts(storage?: StorageLike): ExamDraftRecord[] {
  return Object.values(readAllDrafts(storage))
    .filter((d) => d.answeredCount > 0)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
