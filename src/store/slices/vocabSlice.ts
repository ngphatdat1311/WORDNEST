import { canAddFsrsWord, getPlanEntitlements } from '@/lib/plan-entitlements';
import { computeSrsNext, localDateKey } from '@/lib/srs';
import { VOCAB_STARTER_PACKS } from '@/lib/starter-packs';
import type {
  DeletedTombstone,
  FolderItem,
  TrashEntry,
  WordItem,
} from '@/types/wordnest';
import {
  genId,
  normalizeImportedWord,
  pruneExpiredTombstones,
  type VocabSlice,
  type WordNestSliceCreator,
} from './types';

// Fresh accounts start completely clean (zero fake/demo vocabulary or fabricated review history).
const INITIAL_EMPTY_WORDS: WordItem[] = [];

export const createVocabSlice: WordNestSliceCreator<VocabSlice> = (set, get) => ({
  words: INITIAL_EMPTY_WORDS,
  folders: [],
  trash: [],
  deletedItems: [],

  addWord: (input) => {
    const cleanWord = input.word.trim();
    const cleanMeaning = input.meaning.trim();
    if (!cleanWord || !cleanMeaning) {
      return { ok: false, error: 'Vui lòng nhập từ tiếng Anh và nghĩa tiếng Việt.' };
    }
    const state = get();
    const exists = state.words.some(
      (w) => w.word.toLowerCase() === cleanWord.toLowerCase()
    );
    if (exists) {
      return { ok: false, error: `Từ "${cleanWord}" đã có trong kho của bạn.` };
    }
    const wordGate = canAddFsrsWord(state.activePlanTier, state.words.length);
    if (!wordGate.allowed) {
      const msg =
        wordGate.reasonVi ||
        'Gói Trải Nghiệm lưu tối đa 100 từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!';
      state.showToast(msg, 'error');
      return { ok: false, error: msg };
    }
    const newWord: WordItem = {
      id: genId('w'),
      word: cleanWord,
      phonetic: input.phonetic?.trim() || '',
      meaning: cleanMeaning,
      example: input.example?.trim() || '',
      type: input.type || (cleanWord.includes(' ') ? 'phrase' : 'other'),
      category: input.category?.trim() || (input.sourceVideoId ? 'YouTube' : 'Khác'),
      level: input.level || 'medium',
      mastery: 0,
      known: 0,
      seen: 0,
      folderIds: input.folderIds || [],
      addedAt: localDateKey(),
      updatedAt: new Date().toISOString(),
      sourceVideoId: input.sourceVideoId,
    };
    set((s) => ({ words: [newWord, ...s.words] }));
    return { ok: true, word: newWord };
  },

  bulkAddWords: (items, folderId) => {
    const state = get();
    const spec = getPlanEntitlements(state.activePlanTier);
    const remainingSlots = Number.isFinite(spec.maxFsrsWords)
      ? Math.max(0, spec.maxFsrsWords - state.words.length)
      : Number.POSITIVE_INFINITY;
    if (remainingSlots <= 0) {
      const gate = canAddFsrsWord(state.activePlanTier, state.words.length);
      state.showToast(
        gate.reasonVi ||
          'Gói Trải Nghiệm lưu tối đa 100 từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!',
        'error'
      );
      return { added: 0, skipped: items.length, blockedByPlanLimit: true };
    }

    const existingSet = new Set(state.words.map((w) => w.word.toLowerCase()));
    const toAdd: WordItem[] = [];
    const nowIso = new Date().toISOString();
    let skipped = 0;
    let hitPlanLimit = false;

    for (const item of items) {
      const cleanWord = (item.word || '').trim();
      const cleanMeaning = (item.meaning || '').trim();
      const key = cleanWord.toLowerCase();
      if (!key || !cleanMeaning || existingSet.has(key)) {
        skipped++;
        continue;
      }
      if (toAdd.length >= remainingSlots) {
        hitPlanLimit = true;
        skipped++;
        continue;
      }
      existingSet.add(key);
      const targetFolderId = folderId || item.folderId;
      toAdd.push({
        id: genId('w'),
        word: cleanWord,
        phonetic: (item.phonetic || '').trim(),
        meaning: cleanMeaning,
        example: (item.example || '').trim(),
        type: item.type,
        category: 'Nhập nhanh',
        level: item.level || 'medium',
        mastery: 0,
        known: 0,
        seen: 0,
        folderIds: targetFolderId ? [targetFolderId] : [],
        addedAt: localDateKey(),
        updatedAt: nowIso,
      });
    }

    if (toAdd.length) {
      set((s) => ({ words: [...toAdd, ...s.words] }));
    }
    if (hitPlanLimit) {
      get().showToast(
        `Đã đạt giới hạn ${spec.maxFsrsWords} từ FSRS của gói Trải Nghiệm (chỉ thêm ${toAdd.length} từ). Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!`,
        'error'
      );
    }
    return { added: toAdd.length, skipped, ...(hitPlanLimit ? { blockedByPlanLimit: true } : {}) };
  },

  importStarterPack: (packId) => {
    const pack = VOCAB_STARTER_PACKS.find((p) => p.id === packId);
    if (!pack) return { added: 0, skipped: 0, folderName: '' };

    const state = get();
    const spec = getPlanEntitlements(state.activePlanTier);
    const remainingSlots = Number.isFinite(spec.maxFsrsWords)
      ? Math.max(0, spec.maxFsrsWords - state.words.length)
      : Number.POSITIVE_INFINITY;
    if (remainingSlots <= 0) {
      const gate = canAddFsrsWord(state.activePlanTier, state.words.length);
      state.showToast(
        gate.reasonVi ||
          'Gói Trải Nghiệm lưu tối đa 100 từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!',
        'error'
      );
      return { added: 0, skipped: pack.words.length, folderName: pack.folderName };
    }

    let folder = get().folders.find(
      (f) => f.name.toLowerCase() === pack.folderName.toLowerCase()
    );
    if (!folder) {
      folder = get().createFolder(pack.folderName) || undefined;
    }
    const folderId = folder?.id;

    const existingSet = new Set(get().words.map((w) => w.word.toLowerCase()));
    const toAdd: WordItem[] = [];
    const nowIso = new Date().toISOString();
    let skipped = 0;
    let hitPlanLimit = false;

    for (const item of pack.words) {
      const key = item.word.trim().toLowerCase();
      if (!key || existingSet.has(key)) {
        skipped++;
        continue;
      }
      if (toAdd.length >= remainingSlots) {
        hitPlanLimit = true;
        skipped++;
        continue;
      }
      existingSet.add(key);
      toAdd.push({
        id: genId('w'),
        word: item.word.trim(),
        phonetic: item.phonetic.trim(),
        meaning: item.meaning.trim(),
        example: item.example.trim(),
        type: item.type,
        category: pack.category,
        level: item.level,
        mastery: 0,
        known: 0,
        seen: 0,
        folderIds: folderId ? [folderId] : [],
        addedAt: localDateKey(),
        updatedAt: nowIso,
      });
    }

    if (toAdd.length) {
      set((s) => ({ words: [...toAdd, ...s.words] }));
    }
    if (hitPlanLimit) {
      get().showToast(
        `Đã đạt mốc ${spec.maxFsrsWords} từ của gói Trải Nghiệm (nạp ${toAdd.length} từ). Nâng cấp gói Tự Học (149k/năm) để mở trọn 2.000+ từ!`,
        'error'
      );
    }
    return { added: toAdd.length, skipped, folderName: pack.folderName };
  },

  importCuratedDeck: (meta, items, limit) => {
    const cleanFolderName = meta.folderName.trim() || 'Bộ từ tuyển chọn';
    const state = get();
    const existingSet = new Set(state.words.map((w) => w.word.trim().toLowerCase()));
    const candidates = items.filter((item) => {
      const key = item.word.trim().toLowerCase();
      return Boolean(key) && !existingSet.has(key);
    });

    const spec = getPlanEntitlements(state.activePlanTier);
    const remainingSlots = Number.isFinite(spec.maxFsrsWords)
      ? Math.max(0, spec.maxFsrsWords - state.words.length)
      : Number.POSITIVE_INFINITY;
    if (remainingSlots <= 0) {
      const gate = canAddFsrsWord(state.activePlanTier, state.words.length);
      state.showToast(
        gate.reasonVi ||
          'Gói Trải Nghiệm lưu tối đa 100 từ trong sổ FSRS. Nâng cấp gói Tự Học (149k/năm) để lưu không giới hạn!',
        'error'
      );
      return {
        added: 0,
        skipped: items.length - candidates.length,
        remaining: candidates.length,
        folderName: cleanFolderName,
        blockedByPlanLimit: true,
      };
    }

    let folder = get().folders.find(
      (f) => f.name.trim().toLowerCase() === cleanFolderName.toLowerCase()
    );
    if (!folder) {
      folder = get().createFolder(cleanFolderName) || undefined;
    }
    const folderId = folder?.id;

    const requestedTake =
      typeof limit === 'number' && Number.isFinite(limit) && limit > 0
        ? Math.min(candidates.length, Math.round(limit))
        : candidates.length;
    const maxToTake = Math.min(requestedTake, remainingSlots);
    const hitPlanLimit = Number.isFinite(remainingSlots) && requestedTake > remainingSlots;

    const toAdd: WordItem[] = [];
    const nowIso = new Date().toISOString();
    const today = localDateKey();

    for (let i = 0; i < maxToTake; i++) {
      const item = candidates[i];
      const key = item.word.trim().toLowerCase();
      if (existingSet.has(key)) continue;
      existingSet.add(key);
      toAdd.push({
        id: genId('w'),
        word: item.word.trim(),
        phonetic: item.phonetic.trim(),
        meaning: item.meaning.trim(),
        example: item.example.trim(),
        type: item.type,
        category: meta.category || 'Khác',
        level: item.level || 'easy',
        mastery: 0,
        known: 0,
        seen: 0,
        folderIds: folderId ? [folderId] : [],
        addedAt: today,
        updatedAt: nowIso,
      });
    }

    if (toAdd.length > 0) {
      set((s) => ({ words: [...toAdd, ...s.words] }));
    }
    if (hitPlanLimit) {
      get().showToast(
        `Đã chạm giới hạn ${spec.maxFsrsWords} từ FSRS của gói Trải Nghiệm (nạp ${toAdd.length} từ). Nâng cấp gói Tự Học (149k/năm) để mở trọn 2.000+ từ!`,
        'error'
      );
    }

    const skipped = items.length - candidates.length;
    const remaining = Math.max(0, candidates.length - toAdd.length);
    return {
      added: toAdd.length,
      skipped,
      remaining,
      folderName: cleanFolderName,
      ...(hitPlanLimit ? { blockedByPlanLimit: true } : {}),
    };
  },

  updateWord: (id, patch) => {
    const nowIso = new Date().toISOString();
    set((s) => ({
      words: s.words.map((w) => (w.id === id ? { ...w, ...patch, updatedAt: nowIso } : w)),
    }));
  },

  bulkUpdateWords: (patches) => {
    if (!patches.length) return;
    const patchMap = new Map<string, Partial<WordItem>>();
    for (const item of patches) {
      patchMap.set(item.id, item.patch);
    }
    const nowIso = new Date().toISOString();
    set((s) => ({
      words: s.words.map((w) => {
        const p = patchMap.get(w.id);
        return p ? { ...w, ...p, updatedAt: nowIso } : w;
      }),
    }));
  },

  deleteWordSoft: (id) => {
    const prevWords = get().words;
    const target = prevWords.find((w) => w.id === id);
    if (!target) return;

    const deletedAt = new Date().toISOString();
    const entry: TrashEntry = {
      kind: 'word',
      deletedAt,
      data: target,
    };
    const tombstone: DeletedTombstone = {
      kind: 'word',
      id: target.id,
      key: target.word.trim().toLowerCase(),
      deletedAt,
    };

    set((s) => ({
      words: s.words.filter((w) => w.id !== id),
      trash: [entry, ...s.trash],
      deletedItems: pruneExpiredTombstones([
        tombstone,
        ...s.deletedItems.filter((t) => !(t.kind === 'word' && t.id === target.id)),
      ]),
    }));

    get().showToast(`Đã chuyển "${target.word}" vào thùng rác`, 'default', () => {
      const curState = get();
      const capCheck = canAddFsrsWord(curState.activePlanTier, curState.words.length);
      if (!capCheck.allowed) {
        get().showToast(
          capCheck.reasonVi || 'Đã đạt giới hạn 100 từ FSRS của gói Trải Nghiệm.',
          'error'
        );
        return;
      }
      set((s) => {
        // Only undo if the item is still in trash (not permanently emptied) and not duplicated
        const stillInTrash = s.trash.some(
          (t) => t.kind === 'word' && (t.data as WordItem).id === target.id
        );
        if (!stillInTrash) return s;
        const normWord = target.word.trim().toLowerCase();
        if (s.words.some((w) => w.id !== target.id && w.word.trim().toLowerCase() === normWord)) {
          return s;
        }
        const restored: WordItem = { ...target, updatedAt: new Date().toISOString() };
        return {
          words: [restored, ...s.words.filter((w) => w.id !== target.id)],
          trash: s.trash.filter(
            (t) => !(t.kind === 'word' && (t.data as WordItem).id === target.id)
          ),
          deletedItems: s.deletedItems.filter(
            (t) => !(t.kind === 'word' && (t.id === target.id || t.key === normWord))
          ),
        };
      });
    });
  },

  toggleSuspendWord: (id) => {
    const nowIso = new Date().toISOString();
    set((s) => ({
      words: s.words.map((w) =>
        w.id === id ? { ...w, suspended: !w.suspended, updatedAt: nowIso } : w
      ),
    }));
  },

  markWordSeen: (id) => {
    const nowIso = new Date().toISOString();
    set((s) => ({
      words: s.words.map((w) =>
        w.id === id ? { ...w, seen: (w.seen || 0) + 1, updatedAt: nowIso } : w
      ),
    }));
  },

  reviewWordSrs: (id, rating) => {
    const nowIso = new Date().toISOString();
    set((s) => ({
      words: s.words.map((w) => {
        if (w.id !== id) return w;
        const next = computeSrsNext(w, rating);
        return {
          ...w,
          srsDue: next.srsDue,
          srsInterval: next.srsInterval,
          srsEase: next.srsEase,
          srsReps: next.srsReps,
          srsStability: next.srsStability,
          srsDifficulty: next.srsDifficulty,
          srsLastReview: next.srsLastReview,
          srsLapses: rating === 'again' ? (w.srsLapses || 0) + 1 : w.srsLapses || 0,
          srsUpdatedAt: nowIso,
          updatedAt: nowIso,
          mastery: Math.max(0, Math.min(3, (w.mastery || 0) + next.masteryDelta)),
          known: rating !== 'again' ? (w.known || 0) + 1 : w.known || 0,
        };
      }),
    }));
    get().recordActivity();
    get().markDailyMissionDone('vocab');
  },

  recordSpellingResult: (id, correct) => {
    const nowIso = new Date().toISOString();
    const today = localDateKey();
    set((s) => ({
      words: s.words.map((w) => {
        if (w.id !== id) return w;
        const isDueOrNew = !w.srsDue || w.srsDue <= today;
        const srsPatch = isDueOrNew ? computeSrsNext(w, correct ? 'good' : 'again', today) : null;
        return {
          ...w,
          mastery: Math.max(0, Math.min(3, (w.mastery || 0) + (correct ? 1 : -1))),
          known: correct ? (w.known || 0) + 1 : w.known || 0,
          seen: (w.seen || 0) + 1,
          ...(srsPatch
            ? {
                srsInterval: srsPatch.srsInterval,
                srsEase: srsPatch.srsEase,
                srsReps: srsPatch.srsReps,
                srsDue: srsPatch.srsDue,
                srsStability: srsPatch.srsStability,
                srsDifficulty: srsPatch.srsDifficulty,
                srsLastReview: srsPatch.srsLastReview,
                srsLapses: !correct ? (w.srsLapses || 0) + 1 : w.srsLapses || 0,
                srsUpdatedAt: nowIso,
              }
            : {}),
          updatedAt: nowIso,
        };
      }),
    }));
    get().recordActivity();
    if (correct) {
      get().markDailyMissionDone('vocab');
    }
  },

  createFolder: (name) => {
    const clean = name.trim();
    if (!clean) return null;
    const dup = get().folders.find((f) => f.name.trim().toLowerCase() === clean.toLowerCase());
    if (dup) return dup;
    const nowIso = new Date().toISOString();
    const folder: FolderItem = {
      id: genId('f'),
      name: clean,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    set((s) => ({ folders: [...s.folders, folder] }));
    return folder;
  },

  renameFolder: (id, name) => {
    const clean = name.trim();
    if (!clean) return;
    const dup = get().folders.some(
      (f) => f.id !== id && f.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (dup) return;
    const nowIso = new Date().toISOString();
    set((s) => ({
      folders: s.folders.map((f) =>
        f.id === id ? { ...f, name: clean, updatedAt: nowIso } : f
      ),
    }));
  },

  deleteFolderSoft: (id) => {
    const folder = get().folders.find((f) => f.id === id);
    if (!folder) return;
    const affectedWordIds = get()
      .words.filter((w) => w.folderIds.includes(id))
      .map((w) => w.id);

    const deletedAt = new Date().toISOString();
    const entry: TrashEntry = {
      kind: 'folder',
      deletedAt,
      data: folder,
      wordIds: affectedWordIds,
    };
    const tombstone: DeletedTombstone = {
      kind: 'folder',
      id: folder.id,
      deletedAt,
    };

    set((s) => ({
      folders: s.folders.filter((f) => f.id !== id),
      words: s.words.map((w) =>
        w.folderIds.includes(id)
          ? { ...w, folderIds: w.folderIds.filter((fid) => fid !== id), updatedAt: deletedAt }
          : w
      ),
      trash: [entry, ...s.trash],
      deletedItems: pruneExpiredTombstones([
        tombstone,
        ...s.deletedItems.filter((t) => !(t.kind === 'folder' && t.id === folder.id)),
      ]),
    }));

    get().showToast(`Đã xóa thư mục "${folder.name}"`, 'default', () => {
      const nowIso = new Date().toISOString();
      set((s) => {
        const stillInTrash = s.trash.some(
          (t) => t.kind === 'folder' && (t.data as FolderItem).id === id
        );
        if (!stillInTrash) return s;
        const restoredFolder: FolderItem = { ...folder, updatedAt: nowIso };
        return {
          folders: [...s.folders.filter((f) => f.id !== id), restoredFolder],
          words: s.words.map((w) =>
            affectedWordIds.includes(w.id) && !w.folderIds.includes(id)
              ? { ...w, folderIds: [...w.folderIds, id], updatedAt: nowIso }
              : w
          ),
          trash: s.trash.filter((t) => !(t.kind === 'folder' && (t.data as FolderItem).id === id)),
          deletedItems: s.deletedItems.filter((t) => !(t.kind === 'folder' && t.id === id)),
        };
      });
    });
  },

  setWordFolders: (wordId, folderIds) => {
    const nowIso = new Date().toISOString();
    const uniqueIds = Array.from(new Set(folderIds));
    set((s) => ({
      words: s.words.map((w) =>
        w.id === wordId ? { ...w, folderIds: uniqueIds, updatedAt: nowIso } : w
      ),
    }));
  },

  bulkAddWordsToFolder: (folderId, wordIds) => {
    const targetSet = new Set(wordIds);
    const nowIso = new Date().toISOString();
    let added = 0;
    set((s) => ({
      words: s.words.map((w) => {
        if (!targetSet.has(w.id) || w.folderIds.includes(folderId)) return w;
        added++;
        return { ...w, folderIds: [...w.folderIds, folderId], updatedAt: nowIso };
      }),
    }));
    return added;
  },

  restoreTrashEntry: (index) => {
    const entry = get().trash[index];
    if (!entry) return;
    const nowIso = new Date().toISOString();
    if (entry.kind === 'word') {
      const capCheck = canAddFsrsWord(get().activePlanTier, get().words.length);
      if (!capCheck.allowed) {
        get().showToast(
          capCheck.reasonVi || 'Đã đạt giới hạn 100 từ FSRS của gói Trải Nghiệm.',
          'error'
        );
        return;
      }
      const w = normalizeImportedWord(entry.data as WordItem);
      if (w) {
        const normWord = w.word.trim().toLowerCase();
        const dup = get().words.some(
          (x) => x.id !== w.id && x.word.trim().toLowerCase() === normWord
        );
        if (dup) {
          get().showToast(`Từ "${w.word}" đã tồn tại trong kho từ.`, 'error');
          return;
        }
        const validFolderIds = new Set(get().folders.map((f) => f.id));
        const cleanedWord: WordItem = {
          ...w,
          folderIds: w.folderIds.filter((fid) => validFolderIds.has(fid)),
          updatedAt: nowIso,
        };
        set((s) => ({
          words: [cleanedWord, ...s.words.filter((x) => x.id !== cleanedWord.id)],
          trash: s.trash.filter((_, i) => i !== index),
          deletedItems: s.deletedItems.filter(
            (t) => !(t.kind === 'word' && (t.id === cleanedWord.id || t.key === normWord))
          ),
        }));
        get().showToast(`Đã khôi phục từ "${cleanedWord.word}"`, 'success');
      }
    } else {
      const f = entry.data as FolderItem;
      const ids = entry.wordIds || [];
      const restoredFolder: FolderItem = { ...f, updatedAt: nowIso };
      set((s) => ({
        folders: [...s.folders.filter((x) => x.id !== f.id), restoredFolder],
        words: s.words.map((w) =>
          ids.includes(w.id) && !w.folderIds.includes(f.id)
            ? { ...w, folderIds: [...w.folderIds, f.id], updatedAt: nowIso }
            : w
        ),
        trash: s.trash.filter((_, i) => i !== index),
        deletedItems: s.deletedItems.filter((t) => !(t.kind === 'folder' && t.id === f.id)),
      }));
      get().showToast(`Đã khôi phục thư mục "${f.name}"`, 'success');
    }
  },

  emptyTrash: () => set({ trash: [] }),
});
