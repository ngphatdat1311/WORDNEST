/**
 * Per-prompt localStorage draft auto-save for IELTS Speaking & Writing Studio (T5-09).
 * Prevents losing essays or speaking notes on reload / prompt switch and keeps each
 * `promptId` strictly isolated so switching prompts never leaks text across topics.
 */

export type SwDraftSkill = 'writing' | 'speaking';

export interface SwPromptDraftRecord {
  skill: SwDraftSkill;
  promptId: string;
  text: string;
  updatedAt: string;
}

export interface SwStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export const SW_DRAFT_STORAGE_KEY = 'wordnest_sw_prompt_drafts_v1';
const SW_DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SW_DRAFT_MAX_ENTRIES = 60;
const SW_DRAFT_MAX_CHARS = 25_000;

export function buildSwDraftKey(skill: SwDraftSkill, promptId: string): string {
  return `${skill}:${String(promptId || '').trim()}`;
}

function getStorage(custom?: SwStorageLike): SwStorageLike | null {
  if (custom) return custom;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readAllSwDrafts(storage?: SwStorageLike): Record<string, SwPromptDraftRecord> {
  const s = getStorage(storage);
  if (!s) return {};
  try {
    const raw = s.getItem(SW_DRAFT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, SwPromptDraftRecord>;
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const cleaned: Record<string, SwPromptDraftRecord> = {};
    for (const [k, rec] of Object.entries(parsed)) {
      if (!rec || typeof rec !== 'object') continue;
      if (rec.skill !== 'writing' && rec.skill !== 'speaking') continue;
      const promptId = String(rec.promptId || '').trim();
      const text = typeof rec.text === 'string' ? rec.text : '';
      if (!promptId || !text.trim()) continue;
      const ts = Date.parse(rec.updatedAt || '');
      if (Number.isFinite(ts) && now - ts > SW_DRAFT_TTL_MS) continue;
      cleaned[k] = {
        skill: rec.skill,
        promptId,
        text: text.slice(0, SW_DRAFT_MAX_CHARS),
        updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
      };
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeAllSwDrafts(
  map: Record<string, SwPromptDraftRecord>,
  storage?: SwStorageLike
): void {
  const s = getStorage(storage);
  if (!s) return;
  try {
    const entries = Object.entries(map);
    if (entries.length > SW_DRAFT_MAX_ENTRIES) {
      entries.sort((a, b) => Date.parse(b[1].updatedAt) - Date.parse(a[1].updatedAt));
      const trimmed: Record<string, SwPromptDraftRecord> = {};
      for (const [k, v] of entries.slice(0, SW_DRAFT_MAX_ENTRIES)) {
        trimmed[k] = v;
      }
      s.setItem(SW_DRAFT_STORAGE_KEY, JSON.stringify(trimmed));
      return;
    }
    s.setItem(SW_DRAFT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore localStorage quota / private browsing errors
  }
}

export function loadSwDraft(
  skill: SwDraftSkill,
  promptId: string,
  storage?: SwStorageLike
): SwPromptDraftRecord | null {
  const cleanId = String(promptId || '').trim();
  if (!cleanId) return null;
  const all = readAllSwDrafts(storage);
  return all[buildSwDraftKey(skill, cleanId)] || null;
}

export function saveSwDraft(
  skill: SwDraftSkill,
  promptId: string,
  text: string,
  storage?: SwStorageLike
): SwPromptDraftRecord | null {
  const cleanId = String(promptId || '').trim();
  if (!cleanId) return null;
  const key = buildSwDraftKey(skill, cleanId);
  const all = readAllSwDrafts(storage);
  const normalized = String(text || '').slice(0, SW_DRAFT_MAX_CHARS);
  if (!normalized.trim()) {
    if (key in all) {
      delete all[key];
      writeAllSwDrafts(all, storage);
    }
    return null;
  }
  const record: SwPromptDraftRecord = {
    skill,
    promptId: cleanId,
    text: normalized,
    updatedAt: new Date().toISOString(),
  };
  all[key] = record;
  writeAllSwDrafts(all, storage);
  return record;
}

export function clearSwDraft(
  skill: SwDraftSkill,
  promptId: string,
  storage?: SwStorageLike
): void {
  const cleanId = String(promptId || '').trim();
  if (!cleanId) return;
  const key = buildSwDraftKey(skill, cleanId);
  const all = readAllSwDrafts(storage);
  if (key in all) {
    delete all[key];
    writeAllSwDrafts(all, storage);
  }
}

export function listSwDraftPromptIds(
  skill: SwDraftSkill,
  storage?: SwStorageLike
): string[] {
  const all = readAllSwDrafts(storage);
  return Object.values(all)
    .filter((rec) => rec.skill === skill && rec.text.trim().length > 0)
    .map((rec) => rec.promptId);
}
