import type {
  ExamAttemptSummary,
  ExamMistakeRecord,
  TeacherSettings,
} from '../types/exam.ts';
import { migrateTeacherSettingsVoice } from './tutor-voices.ts';
import type {
  AirCombatStats,
  DeletedTombstone,
  DictationLesson,
  DictationLessonProgress,
  FolderItem,
  QuizStats,
  StreakData,
  TrashEntry,
  WordItem,
  WordNestBackupV1,
} from '../types/wordnest.ts';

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

  // Detect explicit resetLearningProgress() on the newer record so old SRS/seen stats don't create "Frankenstein" words
  const isExplicitProgressReset =
    hasDistinctTimestamps &&
    safeNum(primary.mastery) === 0 &&
    safeNum(primary.seen) === 0 &&
    safeNum(primary.known) === 0 &&
    safeNum(primary.srsReps) === 0 &&
    !primary.srsLastReview;

  if (isExplicitProgressReset) {
    return {
      ...secondary,
      ...primary,
      phonetic: primary.phonetic || secondary.phonetic || '',
      example: primary.example || secondary.example || '',
      meaning: primary.meaning || secondary.meaning || '',
      folderIds: mergedFolderIds,
      mastery: 0,
      seen: 0,
      known: 0,
      srsReps: 0,
      srsInterval: undefined,
      srsDue: undefined,
      srsStability: undefined,
      srsDifficulty: undefined,
      srsLastReview: undefined,
    };
  }

  return {
    ...secondary,
    ...primary,
    phonetic: primary.phonetic || secondary.phonetic || '',
    example: primary.example || secondary.example || '',
    meaning: primary.meaning || secondary.meaning || '',
    folderIds: mergedFolderIds,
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
  return Array.from(byKey.values()).sort(
    (a, b) => parseIsoMs(b.deletedAt) - parseIsoMs(a.deletedAt)
  );
}

function mergeStreak(local?: StreakData, remote?: StreakData): StreakData | undefined {
  if (!local && !remote) return undefined;
  const a = local || { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] };
  const b = remote || { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] };

  const history: Record<string, number> = { ...(a.history || {}) };
  for (const [dateKey, count] of Object.entries(b.history || {})) {
    history[dateKey] = Math.max(safeNum(history[dateKey]), safeNum(count));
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

function mergeDictationProgress(
  local: Record<string, DictationLessonProgress> = {},
  remote: Record<string, DictationLessonProgress> = {}
): Record<string, DictationLessonProgress> {
  const merged: Record<string, DictationLessonProgress> = { ...local };
  for (const [lessonId, rProg] of Object.entries(remote)) {
    const lProg = merged[lessonId];
    if (!lProg) {
      merged[lessonId] = rProg;
      continue;
    }
    const completedSegmentIds = Array.from(
      new Set([...(lProg.completedSegmentIds || []), ...(rProg.completedSegmentIds || [])])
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
  local?: ExamMistakeRecord[],
  remote?: ExamMistakeRecord[]
): ExamMistakeRecord[] | undefined {
  const all = [...asArray<ExamMistakeRecord>(local), ...asArray<ExamMistakeRecord>(remote)];
  if (all.length === 0) return local || remote ? [] : undefined;
  const byKey = new Map<string, ExamMistakeRecord>();
  for (const m of all) {
    if (!m || typeof m !== 'object' || typeof m.examId !== 'string' || typeof m.questionId !== 'string') {
      continue;
    }
    const key = `${m.examId}:${m.questionId}`;
    const prev = byKey.get(key);
    if (!prev || parseIsoMs(m.createdAt) >= parseIsoMs(prev.createdAt)) {
      byKey.set(key, m);
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => parseIsoMs(b.createdAt) - parseIsoMs(a.createdAt))
    .slice(0, 120);
}

function mergeTeacherSettings(
  local?: Partial<TeacherSettings>,
  remote?: Partial<TeacherSettings>
): Partial<TeacherSettings> | undefined {
  if (!local && !remote) return undefined;
  const normRemote = remote ? migrateTeacherSettingsVoice(remote) : {};
  const normLocal = local ? migrateTeacherSettingsVoice(local) : {};
  return migrateTeacherSettingsVoice({ ...normRemote, ...normLocal });
}

/**
 * Conflict-free two-way merge between local and remote WordNest backups.
 * Supports deletion tombstones & folder ID remapping so deleting items stays deleted
 * and studying offline on multiple devices never wipes progress.
 */
export function mergeWordNestBackups(
  local: WordNestBackupV1,
  remote: WordNestBackupV1
): WordNestBackupV1 {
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
    }
  }

  const { folders, idRemap } = mergeFoldersWithRemap(
    local.folders,
    remote.folders,
    deletedFolders
  );
  const validFolderIds = new Set(folders.map((f) => f.id));

  const wordByKey = new Map<string, Partial<WordItem>>();
  for (const w of [...asArray<Partial<WordItem>>(local.words), ...asArray<Partial<WordItem>>(remote.words)]) {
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
    return true;
  });

  return {
    version: '2.8.2',
    exportedAt: new Date().toISOString(),
    words: mergedWords,
    folders,
    trash: prunedTrash,
    deletedItems: prunedDeletedItems,
    streak: mergeStreak(local.streak, remote.streak),
    quizStats: mergeQuizStats(local.quizStats, remote.quizStats),
    airCombatStats: mergeAirCombatStats(local.airCombatStats, remote.airCombatStats),
    dailyGoal: local.dailyGoal ?? remote.dailyGoal ?? 15,
    customLessons: mergedCustomLessons,
    dictationProgress: mergeDictationProgress(local.dictationProgress, remote.dictationProgress),
    examHistory: mergeExamHistory(local.examHistory, remote.examHistory),
    examMistakes: mergeExamMistakes(local.examMistakes, remote.examMistakes),
    savedExamIds: Array.from(
      new Set([
        ...asArray<string>(local.savedExamIds).filter((x) => typeof x === 'string'),
        ...asArray<string>(remote.savedExamIds).filter((x) => typeof x === 'string'),
      ])
    ),
    teacherSettings: mergeTeacherSettings(local.teacherSettings, remote.teacherSettings),
  };
}
