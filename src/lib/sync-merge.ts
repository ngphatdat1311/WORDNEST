import type {
  ExamAttemptSummary,
  ExamMistakeRecord,
  TeacherSettings,
} from '../types/exam.ts';
import type { SeenBankHistory } from './custom-bank-history.ts';
import { extractCanonicalBankQuestionId } from './exam-catalog.ts';
import { mergeJourneyProgress } from './game-journey.ts';
import {
  SW_DRAFT_SYNC_MAX_CHARS,
  SW_DRAFT_SYNC_MAX_ENTRIES,
  type SwPromptDraftRecord,
} from './sw-draft-storage.ts';
import { migrateTeacherSettingsVoice } from './tutor-voices.ts';
import type {
  AirCombatStats,
  DailyMissionKey,
  DailyStudyMinutes,
  DeletedTombstone,
  DictationLesson,
  DictationLessonProgress,
  FolderItem,
  PlacementProfile,
  QuizStats,
  RoadmapProgressState,
  StreakData,
  StudyGoalTrack,
  SwGradingHistoryItem,
  TrashEntry,
  WordItem,
  WordNestBackupV1,
} from '../types/wordnest.ts';

export interface WordNestBackupWithSidecars extends WordNestBackupV1 {
  /** Deletion tombstones for cleared/submitted exam drafts (examId -> ISO timestamp) (MR-12) */
  examDraftDeletedAt?: Record<string, string>;
  /** Capped IELTS Speaking & Writing prompt drafts (MR-13) */
  swPromptDrafts?: Record<string, SwPromptDraftRecord>;
  /** Capped Custom Question Bank seen history (MR-13) */
  customBankHistory?: SeenBankHistory;
}

const ISO_DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_STUDY_TRACKS = new Set<StudyGoalTrack>([
  'foundation',
  'toeic_550',
  'toeic_750',
  'toeic_900',
  'ielts_65',
]);
const VALID_DAILY_MISSIONS = new Set<DailyMissionKey>(['vocab', 'exam', 'listening']);

function parseIsoMs(iso?: string): number {
  if (!iso || typeof iso !== 'string') return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function safeNum(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function asArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function pickNewerWord(a: Partial<WordItem>, b: Partial<WordItem>): Partial<WordItem> {
  const tsA = parseIsoMs(a.updatedAt);
  const tsB = parseIsoMs(b.updatedAt);

  let primary: Partial<WordItem>;
  let secondary: Partial<WordItem>;

  if ((tsA > 0 || tsB > 0) && tsA !== tsB) {
    primary = tsA > tsB ? a : b;
    secondary = tsA > tsB ? b : a;
  } else {
    // Fallback heuristic when timestamps are absent/equal: keep the more practiced record
    const scoreA = safeNum(a.srsReps) * 10 + safeNum(a.mastery) * 5 + safeNum(a.seen);
    const scoreB = safeNum(b.srsReps) * 10 + safeNum(b.mastery) * 5 + safeNum(b.seen);
    primary = scoreA >= scoreB ? a : b;
    secondary = scoreA >= scoreB ? b : a;
  }

  const pFolders = Array.isArray(primary.folderIds) ? primary.folderIds : [];
  const sFolders = Array.isArray(secondary.folderIds) ? secondary.folderIds : [];
  const hasDistinctTimestamps = (tsA > 0 || tsB > 0) && tsA !== tsB;
  const isStrictFolderRemoval =
    hasDistinctTimestamps &&
    pFolders.length < sFolders.length &&
    pFolders.every((id) => sFolders.includes(id));

  // Respect explicit folder removal on a newer device while still unioning concurrent disjoint additions
  const mergedFolderIds = isStrictFolderRemoval
    ? [...pFolders]
    : Array.from(new Set([...pFolders, ...sFolders]));

  // LEARN-002: Merge FSRS scheduling state independently from metadata/folder edits
  // so a stale device organizing folders or fixing a typo NEVER overwrites newer FSRS reviews.
  const srsTsA = parseIsoMs(a.srsUpdatedAt);
  const srsTsB = parseIsoMs(b.srsUpdatedAt);
  let srsWinner: Partial<WordItem>;
  if ((srsTsA > 0 || srsTsB > 0) && srsTsA !== srsTsB) {
    srsWinner = srsTsA > srsTsB ? a : b;
  } else {
    const revA = typeof a.srsLastReview === 'string' ? a.srsLastReview : '';
    const revB = typeof b.srsLastReview === 'string' ? b.srsLastReview : '';
    if ((revA || revB) && revA !== revB) {
      srsWinner = revA > revB ? a : b;
    } else {
      const srsCountA = safeNum(a.srsReps) + safeNum(a.srsLapses);
      const srsCountB = safeNum(b.srsReps) + safeNum(b.srsLapses);
      if (srsCountA !== srsCountB) {
        srsWinner = srsCountA > srsCountB ? a : b;
      } else {
        srsWinner = primary;
      }
    }
  }

  return {
    ...secondary,
    ...primary,
    phonetic: primary.phonetic || secondary.phonetic || '',
    example: primary.example || secondary.example || '',
    meaning: primary.meaning || secondary.meaning || '',
    folderIds: mergedFolderIds,
    mastery: srsWinner.mastery ?? primary.mastery ?? secondary.mastery ?? 0,
    srsDue: srsWinner.srsDue,
    srsInterval: srsWinner.srsInterval,
    srsEase: srsWinner.srsEase,
    srsReps: srsWinner.srsReps,
    srsLapses: srsWinner.srsLapses,
    srsStability: srsWinner.srsStability,
    srsDifficulty: srsWinner.srsDifficulty,
    srsLastReview: srsWinner.srsLastReview,
    ...(srsWinner.srsUpdatedAt ? { srsUpdatedAt: srsWinner.srsUpdatedAt } : {}),
    seen: Math.max(safeNum(primary.seen), safeNum(secondary.seen)),
    known: Math.max(safeNum(primary.known), safeNum(secondary.known)),
  };
}

function mergeTombstones(
  local: DeletedTombstone[] = [],
  remote: DeletedTombstone[] = [],
  localTrash: TrashEntry[] = [],
  remoteTrash: TrashEntry[] = []
): DeletedTombstone[] {
  const map = new Map<string, DeletedTombstone>();
  const add = (t: DeletedTombstone) => {
    if (!t?.kind || !t?.id || !t?.deletedAt) return;
    const mapKey = `${t.kind}:${t.key || t.id}`;
    const prev = map.get(mapKey);
    if (!prev || parseIsoMs(t.deletedAt) > parseIsoMs(prev.deletedAt)) {
      map.set(mapKey, t);
    }
  };

  for (const t of [...asArray<DeletedTombstone>(local), ...asArray<DeletedTombstone>(remote)]) add(t);

  // Also derive tombstones from trash entries so soft-deletes sync across devices cleanly
  for (const entry of [...asArray<TrashEntry>(localTrash), ...asArray<TrashEntry>(remoteTrash)]) {
    if (!entry?.data || !entry.deletedAt) continue;
    if (entry.kind === 'word') {
      const w = entry.data as WordItem;
      if (w.id) {
        add({
          kind: 'word',
          id: w.id,
          key: (w.word || '').trim().toLowerCase() || undefined,
          deletedAt: entry.deletedAt,
        });
      }
    } else if (entry.kind === 'folder') {
      const f = entry.data as FolderItem;
      if (f.id) {
        add({ kind: 'folder', id: f.id, deletedAt: entry.deletedAt });
      }
    }
  }

  // Retain tombstones for 90 days to bound backup size
  const cutoffMs = Date.now() - 90 * 24 * 60 * 60 * 1000;
  return Array.from(map.values()).filter((t) => {
    const ms = parseIsoMs(t.deletedAt);
    return ms === 0 || ms >= cutoffMs;
  });
}

function mergeFoldersWithRemap(
  local: FolderItem[] = [],
  remote: FolderItem[] = [],
  deletedFolders: Map<string, number>
): { folders: FolderItem[]; idRemap: Map<string, string> } {
  const byId = new Map<string, FolderItem>();
  const idByNormName = new Map<string, string>();
  const idRemap = new Map<string, string>();

  for (const f of [...asArray<FolderItem>(local), ...asArray<FolderItem>(remote)]) {
    if (!f?.id || !f?.name) continue;
    const deletedMs = deletedFolders.get(f.id) || 0;
    const folderMs = Math.max(parseIsoMs(f.updatedAt), parseIsoMs(f.createdAt));
    if (deletedMs > 0 && deletedMs >= folderMs) continue;

    const normName = f.name.trim().toLowerCase();
    const existingById = byId.get(f.id);
    if (existingById) {
      // Keep the newer rename when same folder ID exists on both devices, and keep idByNormName in sync!
      const existingMs = Math.max(
        parseIsoMs(existingById.updatedAt),
        parseIsoMs(existingById.createdAt)
      );
      if (folderMs > existingMs) {
        const oldNorm = existingById.name.trim().toLowerCase();
        if (idByNormName.get(oldNorm) === f.id) {
          idByNormName.delete(oldNorm);
        }
        byId.set(f.id, f);
        if (!idByNormName.has(normName)) {
          idByNormName.set(normName, f.id);
        }
      }
      continue;
    }

    const existingIdForName = idByNormName.get(normName);
    if (existingIdForName) {
      // Remap duplicate-name folder IDs so words on remote don't become orphaned!
      idRemap.set(f.id, existingIdForName);
      continue;
    }

    byId.set(f.id, f);
    idByNormName.set(normName, f.id);
  }

  return { folders: Array.from(byId.values()), idRemap };
}

function mergeTrash(local: TrashEntry[] = [], remote: TrashEntry[] = []): TrashEntry[] {
  const byKey = new Map<string, TrashEntry>();
  for (const t of [...asArray<TrashEntry>(local), ...asArray<TrashEntry>(remote)]) {
    if (!t?.data) continue;
    const itemId = (t.data as { id?: string }).id;
    if (!itemId) continue;
    const key = `${t.kind}:${itemId}`;
    const prev = byKey.get(key);
    if (!prev || parseIsoMs(t.deletedAt) > parseIsoMs(prev.deletedAt)) {
      byKey.set(key, t);
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => parseIsoMs(b.deletedAt) - parseIsoMs(a.deletedAt))
    .slice(0, 100);
}

function mergeStreak(local?: StreakData, remote?: StreakData): StreakData | undefined {
  if (!local && !remote) return undefined;
  const a = local || { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] };
  const b = remote || { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] };

  const history: Record<string, number> = {};
  const absorbHistory = (src?: Record<string, number>) => {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return;
    for (const [dateKey, count] of Object.entries(src)) {
      if (!ISO_DATE_KEY_RE.test(dateKey)) continue;
      if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) continue;
      const safeCount = Math.round(count);
      history[dateKey] = Math.max(history[dateKey] || 0, safeCount);
    }
  };
  absorbHistory(a.history);
  absorbHistory(b.history);

  // Cap streak history to the most recent 365 calendar days to bound cloud sync JSON size
  const historyKeys = Object.keys(history);
  if (historyKeys.length > 365) {
    historyKeys.sort();
    for (const oldKey of historyKeys.slice(0, historyKeys.length - 365)) {
      delete history[oldKey];
    }
  }

  const frozenDates = Array.from(
    new Set([...(a.frozenDates || []), ...(b.frozenDates || [])])
  ).sort();

  let lastDate: string | null;
  let count: number;
  if (!a.lastDate) {
    lastDate = b.lastDate;
    count = safeNum(b.count);
  } else if (!b.lastDate) {
    lastDate = a.lastDate;
    count = safeNum(a.count);
  } else if (a.lastDate === b.lastDate) {
    lastDate = a.lastDate;
    count = Math.max(safeNum(a.count), safeNum(b.count));
  } else if (a.lastDate > b.lastDate) {
    lastDate = a.lastDate;
    // Only take max if dates are within 1 day of each other; avoid pairing stale broken streak with today
    const gapDays = Math.round(
      (Date.parse(`${a.lastDate}T00:00:00`) - Date.parse(`${b.lastDate}T00:00:00`)) / 86400000
    );
    count = gapDays <= 1 ? Math.max(safeNum(a.count), safeNum(b.count)) : safeNum(a.count);
  } else {
    lastDate = b.lastDate;
    const gapDays = Math.round(
      (Date.parse(`${b.lastDate}T00:00:00`) - Date.parse(`${a.lastDate}T00:00:00`)) / 86400000
    );
    count = gapDays <= 1 ? Math.max(safeNum(a.count), safeNum(b.count)) : safeNum(b.count);
  }

  // Prefer freezes count from whichever side has the more recent activity.
  // When both sides have the same lastDate, prefer the side with MORE frozenDates (consumed a freeze)
  // or otherwise the higher count (so a newly earned 7-day Streak Freeze shield isn't erased).
  const aFrozenCount = asArray<string>(a.frozenDates).length;
  const bFrozenCount = asArray<string>(b.frozenDates).length;
  const freezes =
    !a.lastDate || (b.lastDate && b.lastDate > a.lastDate)
      ? safeNum(b.freezes, 1)
      : a.lastDate && (!b.lastDate || a.lastDate > b.lastDate)
        ? safeNum(a.freezes, 1)
        : aFrozenCount !== bFrozenCount
          ? Math.min(safeNum(a.freezes, 1), safeNum(b.freezes, 1))
          : Math.min(3, Math.max(safeNum(a.freezes, 1), safeNum(b.freezes, 1)));

  return {
    count,
    lastDate,
    history,
    freezes,
    frozenDates: frozenDates.slice(-30),
  };
}

function sanitizeProgressEntry(
  lessonId: string,
  raw: unknown
): DictationLessonProgress | null {
  if (!lessonId || !raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = raw as Partial<DictationLessonProgress>;
  const completedSegmentIds = Array.isArray(p.completedSegmentIds)
    ? Array.from(new Set(p.completedSegmentIds.filter((x): x is string => typeof x === 'string')))
    : [];
  return {
    lessonId: typeof p.lessonId === 'string' && p.lessonId.trim() ? p.lessonId : lessonId,
    completedSegmentIds,
    lastSegmentIndex:
      typeof p.lastSegmentIndex === 'number' && Number.isFinite(p.lastSegmentIndex) && p.lastSegmentIndex >= 0
        ? Math.round(p.lastSegmentIndex)
        : 0,
    lastPracticedAt: typeof p.lastPracticedAt === 'string' ? p.lastPracticedAt : '',
    accuracySum:
      typeof p.accuracySum === 'number' && Number.isFinite(p.accuracySum) && p.accuracySum >= 0
        ? p.accuracySum
        : 0,
    attempts:
      typeof p.attempts === 'number' && Number.isFinite(p.attempts) && p.attempts >= 0
        ? Math.round(p.attempts)
        : 0,
  };
}

function mergeDictationProgress(
  local: Record<string, DictationLessonProgress> = {},
  remote: Record<string, DictationLessonProgress> = {}
): Record<string, DictationLessonProgress> {
  const merged: Record<string, DictationLessonProgress> = {};
  if (local && typeof local === 'object' && !Array.isArray(local)) {
    for (const [lessonId, rawProg] of Object.entries(local)) {
      const clean = sanitizeProgressEntry(lessonId, rawProg);
      if (clean) merged[lessonId] = clean;
    }
  }
  if (!remote || typeof remote !== 'object' || Array.isArray(remote)) {
    return merged;
  }
  for (const [lessonId, rawRemote] of Object.entries(remote)) {
    const rProg = sanitizeProgressEntry(lessonId, rawRemote);
    if (!rProg) continue;
    const lProg = merged[lessonId];
    if (!lProg) {
      merged[lessonId] = rProg;
      continue;
    }
    const completedSegmentIds = Array.from(
      new Set([...lProg.completedSegmentIds, ...rProg.completedSegmentIds])
    );
    const remoteIsNewer = (rProg.lastPracticedAt || '') > (lProg.lastPracticedAt || '');
    // Keep numerator & denominator paired from the higher-attempts record so avg accuracy stays <= 100%
    const rAttempts = safeNum(rProg.attempts);
    const lAttempts = safeNum(lProg.attempts);
    const pickRemoteStats =
      rAttempts > lAttempts || (rAttempts === lAttempts && remoteIsNewer);

    merged[lessonId] = {
      lessonId,
      completedSegmentIds,
      lastSegmentIndex: remoteIsNewer ? rProg.lastSegmentIndex : lProg.lastSegmentIndex,
      lastPracticedAt: remoteIsNewer ? rProg.lastPracticedAt : lProg.lastPracticedAt,
      accuracySum: pickRemoteStats ? safeNum(rProg.accuracySum) : safeNum(lProg.accuracySum),
      attempts: pickRemoteStats ? rAttempts : lAttempts,
    };
  }
  return merged;
}

function mergeCustomLessons(
  local: DictationLesson[] = [],
  remote: DictationLesson[] = [],
  deletedLessons: Map<string, number>
): DictationLesson[] {
  const byKey = new Map<string, DictationLesson>();
  for (const lesson of [...asArray<DictationLesson>(local), ...asArray<DictationLesson>(remote)]) {
    if (!lesson?.id) continue;
    // Never propagate ephemeral browser blob: URLs across devices
    const sanitized: DictationLesson =
      lesson.audioUrl?.startsWith('blob:') ? { ...lesson, audioUrl: undefined } : lesson;

    const deletedMs = Math.max(
      deletedLessons.get(sanitized.id) || 0,
      sanitized.youtubeId ? deletedLessons.get(`yt:${sanitized.youtubeId}`) || 0 : 0
    );
    const lessonMs = Math.max(parseIsoMs(sanitized.updatedAt), parseIsoMs(sanitized.addedAt));
    if (deletedMs > 0 && deletedMs >= lessonMs) continue;

    const key = sanitized.youtubeId ? `yt:${sanitized.youtubeId}` : `id:${sanitized.id}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, sanitized);
      continue;
    }

    const existingMs = Math.max(parseIsoMs(existing.updatedAt), parseIsoMs(existing.addedAt));
    const hasExplicitUpdate = Boolean(sanitized.updatedAt || existing.updatedAt);
    if (hasExplicitUpdate && lessonMs !== existingMs) {
      if (lessonMs > existingMs) {
        byKey.set(key, sanitized);
      }
      continue;
    }

    if ((sanitized.segments?.length || 0) > (existing.segments?.length || 0)) {
      byKey.set(key, sanitized);
    }
  }
  return Array.from(byKey.values());
}

function mergeQuizStats(local?: QuizStats, remote?: QuizStats): QuizStats | undefined {
  if (!local && !remote) return undefined;
  const a = local || { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 };
  const b = remote || { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 };
  const useRemoteTotals = safeNum(b.totalQuestions) > safeNum(a.totalQuestions);
  return {
    totalGames: Math.max(safeNum(a.totalGames), safeNum(b.totalGames)),
    totalQuestions: useRemoteTotals ? safeNum(b.totalQuestions) : safeNum(a.totalQuestions),
    totalCorrect: useRemoteTotals ? safeNum(b.totalCorrect) : safeNum(a.totalCorrect),
    bestScore: Math.max(safeNum(a.bestScore), safeNum(b.bestScore)),
  };
}

function mergeAirCombatStats(
  local?: AirCombatStats,
  remote?: AirCombatStats
): AirCombatStats | undefined {
  if (!local && !remote) return undefined;
  const a = local || { gamesPlayed: 0, bestScore: 0, bestWave: 0, bestWpm: 0, totalDestroyed: 0 };
  const b = remote || { gamesPlayed: 0, bestScore: 0, bestWave: 0, bestWpm: 0, totalDestroyed: 0 };
  return {
    gamesPlayed: Math.max(safeNum(a.gamesPlayed), safeNum(b.gamesPlayed)),
    bestScore: Math.max(safeNum(a.bestScore), safeNum(b.bestScore)),
    bestWave: Math.max(safeNum(a.bestWave), safeNum(b.bestWave)),
    bestWpm: Math.max(safeNum(a.bestWpm), safeNum(b.bestWpm)),
    totalDestroyed: Math.max(safeNum(a.totalDestroyed), safeNum(b.totalDestroyed)),
  };
}

function mergeExamHistory(
  local?: ExamAttemptSummary[],
  remote?: ExamAttemptSummary[]
): ExamAttemptSummary[] | undefined {
  const all = [...asArray<ExamAttemptSummary>(local), ...asArray<ExamAttemptSummary>(remote)];
  if (all.length === 0) return local || remote ? [] : undefined;
  const byId = new Map<string, ExamAttemptSummary>();
  for (const item of all) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) continue;
    const prev = byId.get(item.id);
    if (!prev || parseIsoMs(item.completedAt) >= parseIsoMs(prev.completedAt)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => parseIsoMs(b.completedAt) - parseIsoMs(a.completedAt))
    .slice(0, 60);
}

function mergeExamMistakes(
  local: ExamMistakeRecord[] | undefined,
  remote: ExamMistakeRecord[] | undefined,
  deletedExamMistakes: Map<string, number>
): ExamMistakeRecord[] | undefined {
  const all = [...asArray<ExamMistakeRecord>(local), ...asArray<ExamMistakeRecord>(remote)];
  if (all.length === 0) return local || remote ? [] : undefined;
  const byKey = new Map<string, ExamMistakeRecord>();
  for (const m of all) {
    if (!m || typeof m !== 'object' || typeof m.examId !== 'string' || typeof m.questionId !== 'string') {
      continue;
    }
    const canonicalBankId = extractCanonicalBankQuestionId(m.questionId);
    const rawKey = `${m.examId}:${m.questionId}`;
    const key = canonicalBankId ? `bank:${canonicalBankId}` : rawKey;
    const deletedMs = Math.max(
      typeof m.id === 'string' && m.id ? deletedExamMistakes.get(m.id) || 0 : 0,
      deletedExamMistakes.get(rawKey) || 0,
      canonicalBankId ? deletedExamMistakes.get(`bank:${canonicalBankId}`) || 0 : 0
    );
    const createdMs = parseIsoMs(m.createdAt);
    if (deletedMs > 0 && deletedMs >= createdMs) {
      continue;
    }
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, m);
      continue;
    }
    const prevCreatedMs = parseIsoMs(prev.createdAt);
    const prevResolvedMs = parseIsoMs(prev.resolvedAt);
    const mResolvedMs = parseIsoMs(m.resolvedAt);
    if (createdMs === prevCreatedMs) {
      const mergedCount = Math.max(
        safeNum(prev.resolvedCorrectCount),
        safeNum(m.resolvedCorrectCount)
      );
      const mergedResolvedAt =
        mResolvedMs >= prevResolvedMs ? m.resolvedAt || prev.resolvedAt : prev.resolvedAt;
      byKey.set(key, {
        ...prev,
        ...m,
        ...(mergedCount > 0 ? { resolvedCorrectCount: mergedCount } : {}),
        ...(mergedResolvedAt ? { resolvedAt: mergedResolvedAt } : {}),
      });
    } else if (createdMs > prevCreatedMs) {
      // Newer miss re-opens the mistake unless an even newer resolution exists on the other copy
      if (prevResolvedMs > createdMs) {
        byKey.set(key, {
          ...m,
          resolvedCorrectCount: Math.max(
            safeNum(prev.resolvedCorrectCount),
            safeNum(m.resolvedCorrectCount)
          ),
          resolvedAt: prev.resolvedAt,
        });
      } else {
        byKey.set(key, m);
      }
    } else if (mResolvedMs > prevCreatedMs) {
      byKey.set(key, {
        ...prev,
        resolvedCorrectCount: Math.max(
          safeNum(prev.resolvedCorrectCount),
          safeNum(m.resolvedCorrectCount)
        ),
        resolvedAt: m.resolvedAt,
      });
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => parseIsoMs(b.createdAt) - parseIsoMs(a.createdAt))
    .slice(0, 120);
}

function mergeSwGradingHistory(
  local?: SwGradingHistoryItem[],
  remote?: SwGradingHistoryItem[],
  deletedIds?: Map<string, number>,
  effectiveResetMs = 0
): SwGradingHistoryItem[] | undefined {
  const all = [...asArray<SwGradingHistoryItem>(local), ...asArray<SwGradingHistoryItem>(remote)];
  if (all.length === 0) return local || remote ? [] : undefined;
  const byId = new Map<string, SwGradingHistoryItem>();
  for (const item of all) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) continue;
    const itemMs = parseIsoMs(item.createdAt);
    if (effectiveResetMs > 0 && (itemMs === 0 || itemMs <= effectiveResetMs)) continue;
    const deletedAtMs = deletedIds?.get(item.id) || 0;
    if (deletedAtMs > 0 && (itemMs === 0 || deletedAtMs >= itemMs)) continue;
    const prev = byId.get(item.id);
    if (!prev || itemMs >= parseIsoMs(prev.createdAt)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => parseIsoMs(b.createdAt) - parseIsoMs(a.createdAt))
    .slice(0, 60);
}

function getPlacementTimestampMs(profile: PlacementProfile | null | undefined): number {
  if (!profile || typeof profile !== 'object') return 0;
  const withAlt = profile as PlacementProfile & { completedAt?: string };
  return Math.max(parseIsoMs(profile.takenAt), parseIsoMs(withAlt.completedAt));
}

function mergePlacementProfile(
  local: PlacementProfile | null | undefined,
  remote: PlacementProfile | null | undefined
): PlacementProfile | null | undefined {
  if (local === undefined && remote === undefined) return undefined;
  if (!local && !remote) return null;
  if (!local) return remote ?? null;
  if (!remote) return local;
  return getPlacementTimestampMs(remote) > getPlacementTimestampMs(local) ? remote : local;
}

function mergeRoadmapProgress(
  local?: RoadmapProgressState,
  remote?: RoadmapProgressState
): RoadmapProgressState | undefined {
  if (!local && !remote) return undefined;
  const currentWeekByTrack: Partial<Record<StudyGoalTrack, number>> = {};
  const completedWeeksByTrack: Partial<Record<StudyGoalTrack, number[]>> = {};
  const dailyCompletedByDate: Record<string, DailyMissionKey[]> = {};

  for (const src of [local, remote]) {
    if (!src || typeof src !== 'object') continue;
    if (src.currentWeekByTrack && typeof src.currentWeekByTrack === 'object') {
      for (const [trackKey, weekVal] of Object.entries(src.currentWeekByTrack)) {
        if (!VALID_STUDY_TRACKS.has(trackKey as StudyGoalTrack)) continue;
        if (typeof weekVal !== 'number' || !Number.isFinite(weekVal) || weekVal < 1) continue;
        const track = trackKey as StudyGoalTrack;
        const rounded = Math.round(weekVal);
        currentWeekByTrack[track] = Math.max(currentWeekByTrack[track] || 1, rounded);
      }
    }
    if (src.completedWeeksByTrack && typeof src.completedWeeksByTrack === 'object') {
      for (const [trackKey, weeks] of Object.entries(src.completedWeeksByTrack)) {
        if (!VALID_STUDY_TRACKS.has(trackKey as StudyGoalTrack)) continue;
        if (!Array.isArray(weeks)) continue;
        const track = trackKey as StudyGoalTrack;
        const set = new Set<number>(completedWeeksByTrack[track] || []);
        for (const w of weeks) {
          if (typeof w === 'number' && Number.isFinite(w) && w >= 1) {
            set.add(Math.round(w));
          }
        }
        completedWeeksByTrack[track] = Array.from(set).sort((a, b) => a - b);
      }
    }
    if (src.dailyCompletedByDate && typeof src.dailyCompletedByDate === 'object') {
      for (const [dateKey, missions] of Object.entries(src.dailyCompletedByDate)) {
        if (!ISO_DATE_KEY_RE.test(dateKey) || !Array.isArray(missions)) continue;
        const set = new Set<DailyMissionKey>(dailyCompletedByDate[dateKey] || []);
        for (const m of missions) {
          if (typeof m === 'string' && VALID_DAILY_MISSIONS.has(m as DailyMissionKey)) {
            set.add(m as DailyMissionKey);
          }
        }
        dailyCompletedByDate[dateKey] = Array.from(set);
      }
    }
  }

  const mergedJourney = mergeJourneyProgress(local?.journey, remote?.journey);

  return {
    currentWeekByTrack,
    completedWeeksByTrack,
    dailyCompletedByDate,
    ...(mergedJourney ? { journey: mergedJourney } : {}),
  };
}

function mergeSeenTours(
  local?: Record<string, boolean>,
  remote?: Record<string, boolean>
): Record<string, boolean> | undefined {
  if (!local && !remote) return undefined;
  const merged: Record<string, boolean> = {};
  for (const src of [local, remote]) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    for (const [key, val] of Object.entries(src)) {
      if (!key) continue;
      merged[key] = Boolean(merged[key]) || Boolean(val);
    }
  }
  return merged;
}

function mergeTeacherSettings(
  local?: Partial<TeacherSettings>,
  remote?: Partial<TeacherSettings>,
  preferRemote = false
): Partial<TeacherSettings> | undefined {
  if (!local && !remote) return undefined;
  const normRemote = remote ? migrateTeacherSettingsVoice(remote) : {};
  const normLocal = local ? migrateTeacherSettingsVoice(local) : {};
  return preferRemote
    ? migrateTeacherSettingsVoice({ ...normLocal, ...normRemote })
    : migrateTeacherSettingsVoice({ ...normRemote, ...normLocal });
}

interface ArcadeDailyShape {
  date: string;
  gamesPlayed: number;
  maxCombo: number;
  correctWords: number;
  claimedIds: string[];
}

function sanitizeArcadeDaily(raw: unknown): ArcadeDailyShape | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const date = typeof obj.date === 'string' && ISO_DATE_KEY_RE.test(obj.date) ? obj.date : '';
  if (!date) return undefined;
  const claimedIds = Array.isArray(obj.claimedIds)
    ? Array.from(
        new Set(obj.claimedIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0))
      )
    : [];
  return {
    date,
    gamesPlayed: Math.max(0, Math.round(safeNum(obj.gamesPlayed))),
    maxCombo: Math.max(0, Math.round(safeNum(obj.maxCombo))),
    correctWords: Math.max(0, Math.round(safeNum(obj.correctWords))),
    claimedIds,
  };
}

/**
 * Merges 6-game Vocab Arcade profile & scoreboard using real schema fields:
 * - profile: `xp`, `coins`, `daily` (newer date wins; same date merges max stats + union claimedIds)
 * - scoreBoard[gid]: `bestScore`, `bestStreak`, `gamesPlayed`, newer `lastPlayedAt`
 * Removes phantom legacy fields (`plays`, `totalGamesPlayed`, `bestComboEver`) (MR-11).
 */
export function mergeArcadeSync(
  localArcade?: WordNestBackupV1['arcadeSync'],
  remoteArcade?: WordNestBackupV1['arcadeSync']
): WordNestBackupV1['arcadeSync'] | undefined {
  const lp = localArcade?.profile;
  const rp = remoteArcade?.profile;
  const ls = localArcade?.scoreBoard;
  const rs = remoteArcade?.scoreBoard;
  if (!lp && !rp && !ls && !rs) return undefined;

  let mergedProfile: Record<string, unknown> | undefined;
  if (lp || rp) {
    const ld = sanitizeArcadeDaily(lp?.daily);
    const rd = sanitizeArcadeDaily(rp?.daily);
    let mergedDaily: ArcadeDailyShape | undefined;
    if (ld && rd) {
      if (ld.date > rd.date) {
        mergedDaily = ld;
      } else if (rd.date > ld.date) {
        mergedDaily = rd;
      } else {
        mergedDaily = {
          date: ld.date,
          gamesPlayed: Math.max(ld.gamesPlayed, rd.gamesPlayed),
          maxCombo: Math.max(ld.maxCombo, rd.maxCombo),
          correctWords: Math.max(ld.correctWords, rd.correctWords),
          claimedIds: Array.from(new Set([...ld.claimedIds, ...rd.claimedIds])),
        };
      }
    } else {
      mergedDaily = ld || rd;
    }

    mergedProfile = {
      xp: Math.max(0, Math.round(Math.max(safeNum(lp?.xp), safeNum(rp?.xp)))),
      coins: Math.max(0, Math.round(Math.max(safeNum(lp?.coins), safeNum(rp?.coins)))),
      ...(mergedDaily ? { daily: mergedDaily } : {}),
    };
  }

  const mergedScoreBoard: Record<string, Record<string, unknown>> = {};
  const gameIds = new Set([...Object.keys(ls || {}), ...Object.keys(rs || {})]);
  for (const gid of gameIds) {
    const a = ls?.[gid];
    const b = rs?.[gid];
    if (!a && !b) continue;
    const aPlayedMs = typeof a?.lastPlayedAt === 'string' ? parseIsoMs(a.lastPlayedAt) : 0;
    const bPlayedMs = typeof b?.lastPlayedAt === 'string' ? parseIsoMs(b.lastPlayedAt) : 0;
    let lastPlayedAt: string | undefined;
    if (aPlayedMs > 0 || bPlayedMs > 0) {
      lastPlayedAt = bPlayedMs > aPlayedMs
        ? (b?.lastPlayedAt as string)
        : (a?.lastPlayedAt as string) || (b?.lastPlayedAt as string);
    } else if (typeof b?.lastPlayedAt === 'string' && b.lastPlayedAt) {
      lastPlayedAt = b.lastPlayedAt;
    } else if (typeof a?.lastPlayedAt === 'string' && a.lastPlayedAt) {
      lastPlayedAt = a.lastPlayedAt;
    }

    mergedScoreBoard[gid] = {
      bestScore: Math.max(0, Math.round(Math.max(safeNum(a?.bestScore), safeNum(b?.bestScore)))),
      bestStreak: Math.max(0, Math.round(Math.max(safeNum(a?.bestStreak), safeNum(b?.bestStreak)))),
      gamesPlayed: Math.max(
        0,
        Math.round(Math.max(safeNum(a?.gamesPlayed), safeNum(b?.gamesPlayed)))
      ),
      ...(lastPlayedAt ? { lastPlayedAt } : {}),
    };
  }

  return {
    ...(mergedProfile ? { profile: mergedProfile } : {}),
    ...(Object.keys(mergedScoreBoard).length > 0 ? { scoreBoard: mergedScoreBoard } : {}),
  };
}

function mergeSwPromptDrafts(
  local?: Record<string, SwPromptDraftRecord>,
  remote?: Record<string, SwPromptDraftRecord>
): Record<string, SwPromptDraftRecord> | undefined {
  if (!local && !remote) return undefined;
  const byKey = new Map<string, SwPromptDraftRecord>();
  for (const src of [local, remote]) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    for (const [key, rec] of Object.entries(src)) {
      if (!rec || typeof rec !== 'object') continue;
      if (rec.skill !== 'writing' && rec.skill !== 'speaking') continue;
      const promptId = String(rec.promptId || '').trim();
      const text = typeof rec.text === 'string' ? rec.text.slice(0, SW_DRAFT_SYNC_MAX_CHARS) : '';
      if (!promptId || !text.trim()) continue;
      const normKey = key || `${rec.skill}:${promptId}`;
      const normalized: SwPromptDraftRecord = {
        skill: rec.skill,
        promptId,
        text,
        updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : '',
      };
      const prev = byKey.get(normKey);
      if (!prev || parseIsoMs(normalized.updatedAt) >= parseIsoMs(prev.updatedAt)) {
        byKey.set(normKey, normalized);
      }
    }
  }
  const sorted = Array.from(byKey.entries())
    .sort((a, b) => parseIsoMs(b[1].updatedAt) - parseIsoMs(a[1].updatedAt))
    .slice(0, SW_DRAFT_SYNC_MAX_ENTRIES);
  if (sorted.length === 0) return undefined;
  return Object.fromEntries(sorted);
}

function mergeCustomBankHistory(
  local?: SeenBankHistory,
  remote?: SeenBankHistory
): SeenBankHistory | undefined {
  if (!local && !remote) return undefined;
  const cleanIds = (arr: unknown): string[] =>
    Array.isArray(arr)
      ? arr.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : [];
  const localIds = cleanIds(local?.recentIds);
  const remoteIds = cleanIds(remote?.recentIds);
  const localMs = parseIsoMs(local?.updatedAt);
  const remoteMs = parseIsoMs(remote?.updatedAt);
  const ordered = remoteMs > localMs ? [...remoteIds, ...localIds] : [...localIds, ...remoteIds];
  const recentIds = Array.from(new Set(ordered)).slice(0, 300);
  const sessionsCompleted = Math.max(
    0,
    Math.round(Math.max(safeNum(local?.sessionsCompleted), safeNum(remote?.sessionsCompleted)))
  );
  const updatedAt =
    remoteMs > localMs
      ? (remote?.updatedAt || local?.updatedAt || '')
      : (local?.updatedAt || remote?.updatedAt || '');
  if (recentIds.length === 0 && sessionsCompleted === 0 && !updatedAt) return undefined;
  return { recentIds, sessionsCompleted, updatedAt };
}

function stripPreResetWordProgress(w: Partial<WordItem>, resetIso: string): Partial<WordItem> {
  return {
    ...w,
    mastery: 0,
    known: 0,
    seen: 0,
    srsDue: undefined,
    srsInterval: undefined,
    srsEase: undefined,
    srsReps: undefined,
    srsLapses: undefined,
    srsStability: undefined,
    srsDifficulty: undefined,
    srsLastReview: undefined,
    updatedAt: resetIso,
  };
}

function filterPreResetWords(
  words: Partial<WordItem>[] | undefined,
  isPreResetSide: boolean,
  resetMs: number,
  resetIso: string | undefined
): Partial<WordItem>[] {
  const list = asArray<Partial<WordItem>>(words);
  if (!isPreResetSide || resetMs <= 0 || !resetIso) return list;
  return list.map((w) => {
    const wordProgressMs = Math.max(parseIsoMs(w.srsLastReview), parseIsoMs(w.updatedAt));
    // Preserve genuinely newer post-reset study on an offline device; strip stale pre-reset SRS stats
    if (wordProgressMs > resetMs) return w;
    return stripPreResetWordProgress(w, resetIso);
  });
}

function filterPreResetExamHistory(
  history: ExamAttemptSummary[] | undefined,
  isPreResetSide: boolean,
  resetMs: number
): ExamAttemptSummary[] | undefined {
  if (!isPreResetSide || resetMs <= 0) return history;
  return asArray<ExamAttemptSummary>(history).filter((att) => parseIsoMs(att?.completedAt) > resetMs);
}

function filterPreResetExamMistakes(
  mistakes: ExamMistakeRecord[] | undefined,
  isPreResetSide: boolean,
  resetMs: number
): ExamMistakeRecord[] | undefined {
  if (!isPreResetSide || resetMs <= 0) return mistakes;
  return asArray<ExamMistakeRecord>(mistakes).filter(
    (m) => Math.max(parseIsoMs(m?.createdAt), parseIsoMs(m?.resolvedAt)) > resetMs
  );
}

function filterPreResetDictationProgress(
  prog: Record<string, DictationLessonProgress> | undefined,
  isPreResetSide: boolean,
  resetMs: number
): Record<string, DictationLessonProgress> | undefined {
  if (!isPreResetSide || resetMs <= 0) return prog;
  if (!prog || typeof prog !== 'object') return {};
  const kept: Record<string, DictationLessonProgress> = {};
  for (const [id, entry] of Object.entries(prog)) {
    if (parseIsoMs(entry?.lastPracticedAt) > resetMs) {
      kept[id] = entry;
    }
  }
  return kept;
}

/**
 * Conflict-free two-way merge between local and remote WordNest backups.
 * Supports deletion tombstones, monotonic `progressResetAt` markers & folder ID remapping
 * so deleting/resetting items stays consistent across devices while preserving newer post-reset work.
 */
export function mergeWordNestBackups(
  local: WordNestBackupWithSidecars,
  remote: WordNestBackupWithSidecars
): WordNestBackupWithSidecars {
  const localResetMs = parseIsoMs(local.progressResetAt);
  const remoteResetMs = parseIsoMs(remote.progressResetAt);
  const effectiveResetMs = Math.max(localResetMs, remoteResetMs);
  const effectiveResetAt =
    effectiveResetMs === 0
      ? undefined
      : remoteResetMs > localResetMs
        ? remote.progressResetAt
        : local.progressResetAt;
  const localIsPreReset = effectiveResetMs > 0 && localResetMs < effectiveResetMs;
  const remoteIsPreReset = effectiveResetMs > 0 && remoteResetMs < effectiveResetMs;

  const mergedTrash = mergeTrash(local.trash, remote.trash);
  const deletedItems = mergeTombstones(
    local.deletedItems,
    remote.deletedItems,
    local.trash,
    remote.trash
  );

  const deletedWordById = new Map<string, number>();
  const deletedWordByKey = new Map<string, number>();
  const deletedFolders = new Map<string, number>();
  const deletedLessons = new Map<string, number>();
  const deletedSavedExams = new Map<string, number>();
  const deletedExamMistakes = new Map<string, number>();

  for (const t of deletedItems) {
    const ms = parseIsoMs(t.deletedAt);
    if (t.kind === 'word') {
      deletedWordById.set(t.id, Math.max(deletedWordById.get(t.id) || 0, ms));
      if (t.key) deletedWordByKey.set(t.key, Math.max(deletedWordByKey.get(t.key) || 0, ms));
    } else if (t.kind === 'folder') {
      deletedFolders.set(t.id, Math.max(deletedFolders.get(t.id) || 0, ms));
    } else if (t.kind === 'lesson') {
      deletedLessons.set(t.id, Math.max(deletedLessons.get(t.id) || 0, ms));
      if (t.key) deletedLessons.set(t.key, Math.max(deletedLessons.get(t.key) || 0, ms));
    } else if (t.kind === 'saved_exam') {
      deletedSavedExams.set(t.id, Math.max(deletedSavedExams.get(t.id) || 0, ms));
      if (t.key) deletedSavedExams.set(t.key, Math.max(deletedSavedExams.get(t.key) || 0, ms));
    } else if (t.kind === 'exam_mistake') {
      deletedExamMistakes.set(t.id, Math.max(deletedExamMistakes.get(t.id) || 0, ms));
      if (t.key) deletedExamMistakes.set(t.key, Math.max(deletedExamMistakes.get(t.key) || 0, ms));
    }
  }

  const { folders, idRemap } = mergeFoldersWithRemap(
    local.folders,
    remote.folders,
    deletedFolders
  );
  const validFolderIds = new Set(folders.map((f) => f.id));

  const effectiveLocalWords = filterPreResetWords(
    local.words,
    localIsPreReset,
    effectiveResetMs,
    effectiveResetAt
  );
  const effectiveRemoteWords = filterPreResetWords(
    remote.words,
    remoteIsPreReset,
    effectiveResetMs,
    effectiveResetAt
  );

  const wordByKey = new Map<string, Partial<WordItem>>();
  for (const w of [...effectiveLocalWords, ...effectiveRemoteWords]) {
    const key = (w.word || '').trim().toLowerCase();
    if (!key) continue;

    // Suppress zombie resurrection if word was deleted more recently than its last update
    const deletedMs = Math.max(
      w.id ? deletedWordById.get(w.id) || 0 : 0,
      deletedWordByKey.get(key) || 0
    );
    const wordMs = Math.max(parseIsoMs(w.updatedAt), parseIsoMs(w.addedAt));
    if (deletedMs > 0 && deletedMs >= wordMs) {
      continue;
    }

    const prev = wordByKey.get(key);
    wordByKey.set(key, prev ? pickNewerWord(prev, w) : w);
  }

  // Remap duplicate folder IDs & keep memberships for all surviving/restored folders
  const mergedWords = Array.from(wordByKey.values()).map((w) => {
    if (!Array.isArray(w.folderIds) || w.folderIds.length === 0) return w;
    const remapped = Array.from(
      new Set(
        w.folderIds
          .map((fid) => idRemap.get(fid) || fid)
          .filter((fid) => validFolderIds.has(fid) || (validFolderIds.size === 0 && !deletedFolders.has(fid)))
      )
    );
    return { ...w, folderIds: remapped };
  });

  const mergedCustomLessons = mergeCustomLessons(
    local.customLessons,
    remote.customLessons,
    deletedLessons
  );

  // Prune stale trash & tombstone entries whose live item was restored more recently
  const liveWordMsById = new Map<string, number>();
  const liveWordMsByKey = new Map<string, number>();
  for (const w of mergedWords) {
    const ms = Math.max(parseIsoMs(w.updatedAt), parseIsoMs(w.addedAt));
    if (w.id) liveWordMsById.set(w.id, ms);
    const k = (w.word || '').trim().toLowerCase();
    if (k) liveWordMsByKey.set(k, ms);
  }
  const liveFolderMsById = new Map<string, number>();
  for (const f of folders) {
    liveFolderMsById.set(f.id, Math.max(parseIsoMs(f.updatedAt), parseIsoMs(f.createdAt)));
  }
  const liveLessonMsById = new Map<string, number>();
  for (const l of mergedCustomLessons) {
    const ms = Math.max(parseIsoMs(l.updatedAt), parseIsoMs(l.addedAt));
    liveLessonMsById.set(l.id, ms);
    if (l.youtubeId) liveLessonMsById.set(`yt:${l.youtubeId}`, ms);
  }

  const prunedTrash = mergedTrash.filter((entry) => {
    const delMs = parseIsoMs(entry.deletedAt);
    if (entry.kind === 'word') {
      const w = entry.data as WordItem;
      const liveMs = Math.max(
        w.id ? liveWordMsById.get(w.id) || 0 : 0,
        liveWordMsByKey.get((w.word || '').trim().toLowerCase()) || 0
      );
      return !(liveMs > delMs);
    }
    if (entry.kind === 'folder') {
      const f = entry.data as FolderItem;
      const liveMs = f.id ? liveFolderMsById.get(f.id) || 0 : 0;
      return !(liveMs > delMs);
    }
    return true;
  });

  const mergedExamMistakes = mergeExamMistakes(
    filterPreResetExamMistakes(local.examMistakes, localIsPreReset, effectiveResetMs),
    filterPreResetExamMistakes(remote.examMistakes, remoteIsPreReset, effectiveResetMs),
    deletedExamMistakes
  );
  const liveMistakeMsById = new Map<string, number>();
  const liveMistakeMsByKey = new Map<string, number>();
  for (const m of asArray<ExamMistakeRecord>(mergedExamMistakes)) {
    const ms = parseIsoMs(m.createdAt);
    if (m.id) liveMistakeMsById.set(m.id, Math.max(liveMistakeMsById.get(m.id) || 0, ms));
    const key = `${m.examId}:${m.questionId}`;
    liveMistakeMsByKey.set(key, Math.max(liveMistakeMsByKey.get(key) || 0, ms));
  }

  const localSavedSet = new Set(
    asArray<string>(local.savedExamIds).filter((x) => typeof x === 'string' && x.trim().length > 0)
  );
  const remoteSavedSet = new Set(
    asArray<string>(remote.savedExamIds).filter((x) => typeof x === 'string' && x.trim().length > 0)
  );
  const activeSavedExamIds = new Set<string>([...localSavedSet, ...remoteSavedSet]);

  const localSettingsMs = parseIsoMs(local.settingsUpdatedAt);
  const remoteSettingsMs = parseIsoMs(remote.settingsUpdatedAt);
  const latestSavedActivityMs = Math.max(
    localSettingsMs,
    remoteSettingsMs,
    parseIsoMs(local.exportedAt),
    parseIsoMs(remote.exportedAt)
  );

  // BE-08: Allow re-saving an exam after an older tombstone (and prune superseded saved_exam tombstones)
  const effectiveDeletedSavedExams = new Set<string>();
  const prunedDeletedItems = deletedItems.filter((t) => {
    const delMs = parseIsoMs(t.deletedAt);
    if (t.kind === 'word') {
      const liveMs = Math.max(
        liveWordMsById.get(t.id) || 0,
        t.key ? liveWordMsByKey.get(t.key) || 0 : 0
      );
      return !(liveMs > delMs);
    }
    if (t.kind === 'folder') {
      return !((liveFolderMsById.get(t.id) || 0) > delMs);
    }
    if (t.kind === 'lesson') {
      const liveMs = Math.max(
        liveLessonMsById.get(t.id) || 0,
        t.key ? liveLessonMsById.get(t.key) || 0 : 0
      );
      return !(liveMs > delMs);
    }
    if (t.kind === 'exam_mistake') {
      const liveMs = Math.max(
        liveMistakeMsById.get(t.id) || 0,
        t.key ? liveMistakeMsByKey.get(t.key) || 0 : 0
      );
      return !(liveMs > delMs);
    }
    if (t.kind === 'saved_exam') {
      // If the exam was explicitly re-saved on a side that does NOT carry this tombstone and has newer settings/activity,
      // prune the old tombstone instead of blocking re-bookmarking for 90 days!
      const localHasTombstone = asArray<DeletedTombstone>(local.deletedItems).some(
        (d) => d.kind === 'saved_exam' && d.id === t.id
      );
      const remoteHasTombstone = asArray<DeletedTombstone>(remote.deletedItems).some(
        (d) => d.kind === 'saved_exam' && d.id === t.id
      );
      const reSavedLocally = localSavedSet.has(t.id) && !localHasTombstone && localSettingsMs > delMs;
      const reSavedRemotely =
        remoteSavedSet.has(t.id) && !remoteHasTombstone && remoteSettingsMs > delMs;
      if (reSavedLocally || reSavedRemotely) {
        return false;
      }
      if (activeSavedExamIds.has(t.id) && latestSavedActivityMs > delMs && !localHasTombstone && !remoteHasTombstone) {
        return false;
      }
      effectiveDeletedSavedExams.add(t.id);
      return true;
    }
    return true;
  });

  const preferRemoteSettings = remoteSettingsMs > localSettingsMs;
  const mergedSettingsUpdatedAt =
    localSettingsMs === 0 && remoteSettingsMs === 0
      ? undefined
      : preferRemoteSettings
        ? remote.settingsUpdatedAt
        : local.settingsUpdatedAt;

  const mergedDailyGoal = preferRemoteSettings
    ? (remote.dailyGoal ?? local.dailyGoal ?? 15)
    : (local.dailyGoal ?? remote.dailyGoal ?? 15);
  const mergedStudyGoalTrack: StudyGoalTrack | undefined = preferRemoteSettings
    ? (remote.studyGoalTrack ?? local.studyGoalTrack)
    : (local.studyGoalTrack ?? remote.studyGoalTrack);
  const mergedDailyMinutes: DailyStudyMinutes | undefined = preferRemoteSettings
    ? (remote.dailyMinutes ?? local.dailyMinutes)
    : (local.dailyMinutes ?? remote.dailyMinutes);
  const mergedLearningPreferences = preferRemoteSettings
    ? (remote.learningPreferences !== undefined
        ? remote.learningPreferences
        : local.learningPreferences)
    : (local.learningPreferences !== undefined
        ? local.learningPreferences
        : remote.learningPreferences);

  const mergedSavedExamIds = Array.from(activeSavedExamIds).filter(
    (examId) => !effectiveDeletedSavedExams.has(examId)
  );

  const mergedStarterChecklistDismissed =
    typeof local.starterChecklistDismissed === 'boolean' ||
    typeof remote.starterChecklistDismissed === 'boolean'
      ? Boolean(local.starterChecklistDismissed) || Boolean(remote.starterChecklistDismissed)
      : undefined;

  const mergedOnboardingCompleted =
    typeof local.onboardingCompleted === 'boolean' ||
    typeof remote.onboardingCompleted === 'boolean'
      ? Boolean(local.onboardingCompleted) || Boolean(remote.onboardingCompleted)
      : undefined;

  const mergedLearnerLevel = preferRemoteSettings
    ? (remote.learnerLevel ?? local.learnerLevel)
    : (local.learnerLevel ?? remote.learnerLevel);

  const mergedExamHistory = mergeExamHistory(
    filterPreResetExamHistory(local.examHistory, localIsPreReset, effectiveResetMs),
    filterPreResetExamHistory(remote.examHistory, remoteIsPreReset, effectiveResetMs)
  );

  // Build latest submission timestamp per examId so submitted drafts never resurrect (MR-12)
  const latestCompletedAtByExamId = new Map<string, number>();
  for (const att of asArray<ExamAttemptSummary>(mergedExamHistory)) {
    if (!att?.examId) continue;
    const ms = parseIsoMs(att.completedAt);
    if (ms > 0) {
      latestCompletedAtByExamId.set(
        att.examId,
        Math.max(latestCompletedAtByExamId.get(att.examId) || 0, ms)
      );
    }
  }

  // Merge examDraftDeletedAt tombstones keeping newest timestamp within 90d TTL (MR-12)
  const draftTombstoneCutoffMs = Date.now() - 90 * 24 * 60 * 60 * 1000;
  const mergedExamDraftDeletedAt: Record<string, string> = {};
  for (const src of [local.examDraftDeletedAt, remote.examDraftDeletedAt]) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    for (const [examId, deletedAt] of Object.entries(src)) {
      if (!examId || typeof deletedAt !== 'string') continue;
      const ms = parseIsoMs(deletedAt);
      if (ms <= 0 || ms < draftTombstoneCutoffMs) continue;
      const prevMs = parseIsoMs(mergedExamDraftDeletedAt[examId]);
      if (ms >= prevMs) {
        mergedExamDraftDeletedAt[examId] = deletedAt;
      }
    }
  }

  // Merge unfinished exam drafts by newest updatedAt, respecting tombstones & examHistory completion (MR-12)
  const candidateExamDrafts: Record<string, unknown> = {};
  for (const src of [local.examDrafts, remote.examDrafts]) {
    if (!src || typeof src !== 'object') continue;
    for (const [examId, rec] of Object.entries(src)) {
      if (!rec || typeof rec !== 'object') continue;
      const prev = candidateExamDrafts[examId] as { updatedAt?: string } | undefined;
      const cur = rec as { updatedAt?: string };
      if (!prev || parseIsoMs(cur.updatedAt) >= parseIsoMs(prev.updatedAt)) {
        candidateExamDrafts[examId] = rec;
      }
    }
  }

  const mergedExamDrafts: Record<string, unknown> = {};
  for (const [examId, rec] of Object.entries(candidateExamDrafts)) {
    const cur = rec as { updatedAt?: string };
    const draftMs = parseIsoMs(cur.updatedAt);
    const tombstoneMs = parseIsoMs(mergedExamDraftDeletedAt[examId]);
    const completedMs = latestCompletedAtByExamId.get(examId) || 0;

    if (effectiveResetMs > 0 && draftMs <= effectiveResetMs) {
      continue;
    }
    if (tombstoneMs > 0 && draftMs <= tombstoneMs) {
      continue;
    }
    if (completedMs > 0 && draftMs <= completedMs) {
      continue;
    }
    // Surviving newer draft supersedes an older tombstone
    if (tombstoneMs > 0 && draftMs > tombstoneMs) {
      delete mergedExamDraftDeletedAt[examId];
    }
    mergedExamDrafts[examId] = rec;
  }

  // Merge 6-game Vocab Arcade profile & scoreboard using real schema fields (MR-11)
  const mergedArcadeSync = mergeArcadeSync(local.arcadeSync, remote.arcadeSync);
  const mergedSwPromptDrafts = mergeSwPromptDrafts(local.swPromptDrafts, remote.swPromptDrafts);
  const mergedCustomBankHistory = mergeCustomBankHistory(
    local.customBankHistory,
    remote.customBankHistory
  );

  const effectiveLocalStreak = localIsPreReset ? undefined : local.streak;
  const effectiveRemoteStreak = remoteIsPreReset ? undefined : remote.streak;
  const effectiveLocalQuiz = localIsPreReset ? undefined : local.quizStats;
  const effectiveRemoteQuiz = remoteIsPreReset ? undefined : remote.quizStats;
  const effectiveLocalAir = localIsPreReset ? undefined : local.airCombatStats;
  const effectiveRemoteAir = remoteIsPreReset ? undefined : remote.airCombatStats;
  const effectiveLocalRoadmap = localIsPreReset ? undefined : local.roadmapProgress;
  const effectiveRemoteRoadmap = remoteIsPreReset ? undefined : remote.roadmapProgress;
  const effectiveLocalDictation = filterPreResetDictationProgress(
    local.dictationProgress,
    localIsPreReset,
    effectiveResetMs
  );
  const effectiveRemoteDictation = filterPreResetDictationProgress(
    remote.dictationProgress,
    remoteIsPreReset,
    effectiveResetMs
  );

  return {
    version: '2.8.2',
    exportedAt: new Date().toISOString(),
    words: mergedWords,
    folders,
    trash: prunedTrash,
    deletedItems: prunedDeletedItems,
    streak: mergeStreak(effectiveLocalStreak, effectiveRemoteStreak),
    quizStats: mergeQuizStats(effectiveLocalQuiz, effectiveRemoteQuiz),
    airCombatStats: mergeAirCombatStats(effectiveLocalAir, effectiveRemoteAir),
    dailyGoal: mergedDailyGoal,
    ...(mergedStudyGoalTrack !== undefined ? { studyGoalTrack: mergedStudyGoalTrack } : {}),
    ...(mergedDailyMinutes !== undefined ? { dailyMinutes: mergedDailyMinutes } : {}),
    ...(mergedLearningPreferences !== undefined
      ? { learningPreferences: mergedLearningPreferences }
      : {}),
    ...(local.placementProfile !== undefined || remote.placementProfile !== undefined
      ? { placementProfile: mergePlacementProfile(local.placementProfile, remote.placementProfile) }
      : {}),
    ...(effectiveLocalRoadmap !== undefined ||
    effectiveRemoteRoadmap !== undefined ||
    effectiveResetMs > 0
      ? { roadmapProgress: mergeRoadmapProgress(effectiveLocalRoadmap, effectiveRemoteRoadmap) }
      : {}),
    customLessons: mergedCustomLessons,
    dictationProgress: mergeDictationProgress(effectiveLocalDictation, effectiveRemoteDictation),
    examHistory: mergedExamHistory,
    ...(local.swGradingHistory !== undefined || remote.swGradingHistory !== undefined || effectiveResetMs > 0
      ? {
          swGradingHistory: mergeSwGradingHistory(
            local.swGradingHistory,
            remote.swGradingHistory,
            (() => {
              const map = new Map<string, number>();
              for (const t of prunedDeletedItems) {
                if (t.kind === 'sw_grading' && t.id) {
                  map.set(t.id, Math.max(map.get(t.id) || 0, parseIsoMs(t.deletedAt)));
                }
              }
              return map;
            })(),
            effectiveResetMs
          ),
        }
      : {}),
    examMistakes: mergedExamMistakes,
    savedExamIds: mergedSavedExamIds,
    teacherSettings: mergeTeacherSettings(
      local.teacherSettings,
      remote.teacherSettings,
      preferRemoteSettings
    ),
    ...(local.seenTours !== undefined || remote.seenTours !== undefined
      ? { seenTours: mergeSeenTours(local.seenTours, remote.seenTours) }
      : {}),
    ...(mergedStarterChecklistDismissed !== undefined
      ? { starterChecklistDismissed: mergedStarterChecklistDismissed }
      : {}),
    ...(mergedOnboardingCompleted !== undefined
      ? { onboardingCompleted: mergedOnboardingCompleted }
      : {}),
    ...(mergedLearnerLevel !== undefined ? { learnerLevel: mergedLearnerLevel } : {}),
    ...(mergedSettingsUpdatedAt !== undefined
      ? { settingsUpdatedAt: mergedSettingsUpdatedAt }
      : {}),
    ...(effectiveResetAt !== undefined ? { progressResetAt: effectiveResetAt } : {}),
    ...(Object.keys(mergedExamDrafts).length > 0 ? { examDrafts: mergedExamDrafts } : {}),
    ...(Object.keys(mergedExamDraftDeletedAt).length > 0
      ? { examDraftDeletedAt: mergedExamDraftDeletedAt }
      : {}),
    ...(mergedArcadeSync ? { arcadeSync: mergedArcadeSync } : {}),
    ...(mergedSwPromptDrafts ? { swPromptDrafts: mergedSwPromptDrafts } : {}),
    ...(mergedCustomBankHistory ? { customBankHistory: mergedCustomBankHistory } : {}),
  };
}
