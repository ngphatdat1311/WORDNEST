'use client';

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Folder,
  FolderPlus,
  Layers,
  List,
  ListPlus,
  MoreHorizontal,
  Network,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { isSrsDue } from '@/lib/srs';
import { speakEnglish } from '@/lib/speech';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import { FolderItem, WordItem } from '@/types/wordnest';
import {
  BulkFolderAssignModal,
  EditWordModal,
  WORD_TYPE_VI as TYPE_VI,
} from './wordlist/WordlistModals';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyVocabState } from './EmptyVocabState';
import { VocabHubSkeleton } from './LoadingSkeleton';
import { EmptyState } from './ui/StateDisplay';

const VocabMindMap = dynamic(
  () => import('./wordlist/VocabMindMap').then((m) => ({ default: m.VocabMindMap })),
  {
    ssr: false,
    loading: () => <VocabHubSkeleton compact label="Đang dựng sơ đồ tư duy..." />,
  }
);

const PAGE_SIZE = 30;

export function WordlistView({ embeddedInHub = true }: { embeddedInHub?: boolean } = {}) {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const trash = useWordNestStore((s) => s.trash);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const deleteWordSoft = useWordNestStore((s) => s.deleteWordSoft);
  const toggleSuspendWord = useWordNestStore((s) => s.toggleSuspendWord);
  const updateWord = useWordNestStore((s) => s.updateWord);
  const createFolder = useWordNestStore((s) => s.createFolder);
  const renameFolder = useWordNestStore((s) => s.renameFolder);
  const deleteFolderSoft = useWordNestStore((s) => s.deleteFolderSoft);
  const setWordFolders = useWordNestStore((s) => s.setWordFolders);
  const bulkAddWordsToFolder = useWordNestStore((s) => s.bulkAddWordsToFolder);
  const restoreTrashEntry = useWordNestStore((s) => s.restoreTrashEntry);
  const emptyTrash = useWordNestStore((s) => s.emptyTrash);
  const showToast = useWordNestStore((s) => s.showToast);

  const [subTab, setSubTab] = useState<'all' | 'folders' | 'trash'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'mindmap'>('list');
  const [masteryFilter, setMasteryFilter] = useState<'all' | 'new' | 'learning' | 'mastered'>('all');
  const [recallMode, setRecallMode] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [sortBy, setSortBy] = useState('default');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  // Modals (store folderPickerWordId instead of a stale WordItem snapshot so background Cloud Sync never gets overwritten)
  const [editingWord, setEditingWord] = useState<WordItem | null>(null);
  const [folderPickerWordId, setFolderPickerWordId] = useState<string | null>(null);
  const folderPickerWord = useMemo(
    () => (folderPickerWordId ? words.find((w) => w.id === folderPickerWordId) ?? null : null),
    [words, folderPickerWordId]
  );
  const [renamingFolder, setRenamingFolder] = useState<FolderItem | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<FolderItem | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [bulkFolderTarget, setBulkFolderTarget] = useState<FolderItem | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);
  const [mobileMenuWordId, setMobileMenuWordId] = useState<string | null>(null);

  const renameDialogRef = useRef<HTMLDivElement | null>(null);
  const folderPickerDialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(Boolean(renamingFolder), renameDialogRef);
  useDialogA11y(Boolean(folderPickerWord), folderPickerDialogRef);

  // Escape closes inline modals in WordlistView
  useEffect(() => {
    if (!renamingFolder && !folderPickerWordId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setRenamingFolder(null);
        setFolderPickerWordId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [renamingFolder, folderPickerWordId]);

  // Unique categories for quick filter chips
  const categories = useMemo(() => {
    const map = new Map<string, number>();
    words.forEach((w) => {
      const cat = w.category?.trim() || 'Khác';
      map.set(cat, (map.get(cat) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [words]);

  // Precomputed O(W) folder counts instead of O(F*W) inline filtering on every render
  const folderCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of words) {
      for (const fid of w.folderIds) {
        map.set(fid, (map.get(fid) || 0) + 1);
      }
    }
    return map;
  }, [words]);

  // Scope words for mastery breakdown (respects active folder)
  const scopedWords = useMemo(
    () => (selectedFolderId ? words.filter((w) => w.folderIds.includes(selectedFolderId)) : words),
    [words, selectedFolderId]
  );

  const masteryStats = useMemo(() => {
    let newCount = 0;
    let learningCount = 0;
    let masteredCount = 0;
    let dueCount = 0;
    for (const w of scopedWords) {
      if (w.mastery >= 3) masteredCount++;
      else if (w.mastery >= 1) learningCount++;
      else newCount++;
      if (!w.suspended && isSrsDue(w)) dueCount++;
    }
    return { newCount, learningCount, masteredCount, dueCount, total: scopedWords.length };
  }, [scopedWords]);

  const toggleRevealWord = (word: WordItem) => {
    setRevealedIds((prev) => {
      const next = !prev[word.id];
      if (next) speakEnglish(word.word);
      return { ...prev, [word.id]: next };
    });
  };

  const filteredWords = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    let list = words.filter((w) => {
      if (selectedFolderId && !w.folderIds.includes(selectedFolderId)) return false;
      if (masteryFilter === 'new' && w.mastery !== 0) return false;
      if (masteryFilter === 'learning' && (w.mastery < 1 || w.mastery > 2)) return false;
      if (masteryFilter === 'mastered' && w.mastery < 3) return false;
      if (typeFilter !== 'all' && w.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && (w.category?.trim() || 'Khác') !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        (w.category || '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'az') list = [...list].sort((a, b) => a.word.localeCompare(b.word));
    else if (sortBy === 'za') list = [...list].sort((a, b) => b.word.localeCompare(a.word));
    else if (sortBy === 'mastery_desc') list = [...list].sort((a, b) => b.mastery - a.mastery);
    else if (sortBy === 'mastery_asc') list = [...list].sort((a, b) => a.mastery - b.mastery);
    else if (sortBy === 'added_desc')
      list = [...list].sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''));

    return list;
  }, [words, deferredSearch, sortBy, typeFilter, categoryFilter, selectedFolderId, masteryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredWords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedWords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredWords.slice(start, start + PAGE_SIZE);
  }, [filteredWords, safePage]);

  const activeFolder = useMemo(
    () => (selectedFolderId ? folders.find((f) => f.id === selectedFolderId) || null : null),
    [folders, selectedFolderId]
  );

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim();
    if (!clean) return;
    if (folders.some((f) => f.name.trim().toLowerCase() === clean.toLowerCase())) {
      showToast(`Thư mục "${clean}" đã tồn tại!`, 'error');
      return;
    }
    createFolder(clean);
    setNewFolderName('');
    showToast('Đã tạo thư mục mới!', 'success');
  };

  const handleConfirmRename = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = renameInput.trim();
    if (!renamingFolder || !clean) return;
    if (
      folders.some(
        (f) => f.id !== renamingFolder.id && f.name.trim().toLowerCase() === clean.toLowerCase()
      )
    ) {
      showToast(`Thư mục "${clean}" đã tồn tại!`, 'error');
      return;
    }
    renameFolder(renamingFolder.id, clean);
    setRenamingFolder(null);
    showToast('Đã đổi tên thư mục!', 'success');
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {!embeddedInHub && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
          <div>
            <h2 className="font-serif-display text-lg sm:text-xl font-semibold">Sổ từ của tôi</h2>
            <p className="text-sm mt-1" style={{ color: 'var(--text3)' }}>
              {words.length} từ vựng · {masteryStats.masteredCount} đã thuộc · {masteryStats.dueCount} đến hạn ôn hôm nay
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('flashcard')}
              className="px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--accent-text)' }}
            >
              <Layers className="w-4 h-4" />
              Ôn thẻ từ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-4 h-4" />
              Thêm từ mới
            </button>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center gap-1 border-b" style={{ borderColor: 'var(--border)' }}>
        {(
          [
            { id: 'all', label: `Tất cả (${words.length})`, icon: BookOpen },
            { id: 'folders', label: `Thư mục (${folders.length})`, icon: Folder },
            { id: 'trash', label: `Thùng rác (${trash.length})`, icon: Trash2 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id);
                setPage(1);
                setConfirmEmptyTrash(false);
                if (t.id !== 'folders') setSelectedFolderId(null);
              }}
              className="px-2.5 sm:px-3.5 py-2.5 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition-colors cursor-pointer -mb-px"
              style={{
                borderColor: active ? 'var(--accent)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text3)',
              }}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ── TAB 1: ALL WORDS (OR INSIDE A FOLDER) ── */}
      {(subTab === 'all' || (subTab === 'folders' && activeFolder)) && (
        <div className="space-y-4">
          {activeFolder && (
            <div className="bg-warm-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedFolderId(null)}
                  className="text-xs font-medium px-3 py-1.5 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                >
                  ← Thư mục
                </button>
                <span className="font-serif-display font-semibold text-base">
                  {activeFolder.name}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBulkFolderTarget(activeFolder)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  Thêm nhiều từ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingFolder(activeFolder);
                    setRenameInput(activeFolder.name);
                  }}
                  className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Đổi tên
                </button>
                <button
                  type="button"
                  data-testid="wordlist-delete-active-folder-btn"
                  onClick={() => setDeletingFolder(activeFolder)}
                  className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: 'var(--red)', color: 'var(--red-text)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa
                </button>
              </div>
            </div>
          )}

          {/* Scientific Vocabulary Mastery Bar + View Mode Switcher (Danh sách ↔ Sơ đồ tư duy) */}
          <div className="bg-warm-card rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* View Switcher: List vs Mind Map */}
              <div
                className="inline-flex items-center p-0.5 rounded-xl border"
                style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
                role="tablist"
                aria-label="Chế độ hiển thị từ vựng"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'list'}
                  data-testid="toggle-vocab-list"
                  onClick={() => setViewMode('list')}
                  className="px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer"
                  style={{
                    backgroundColor: viewMode === 'list' ? 'var(--card)' : 'transparent',
                    color: viewMode === 'list' ? 'var(--accent-text)' : 'var(--text3)',
                    boxShadow: viewMode === 'list' ? 'var(--shadow-sm)' : 'none',
                  }}
                >
                  <List className="w-3.5 h-3.5" />
                  Danh sách
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'mindmap'}
                  data-testid="toggle-vocab-mindmap"
                  onClick={() => setViewMode('mindmap')}
                  className="px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer"
                  style={{
                    backgroundColor: viewMode === 'mindmap' ? 'var(--card)' : 'transparent',
                    color: viewMode === 'mindmap' ? 'var(--accent-text)' : 'var(--text3)',
                    boxShadow: viewMode === 'mindmap' ? 'var(--shadow-sm)' : 'none',
                  }}
                >
                  <Network className="w-3.5 h-3.5" />
                  Sơ đồ tư duy
                </button>
              </div>

              {/* Active Recall Toggle (only relevant in List mode) */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {viewMode === 'list' && (
                  <button
                    type="button"
                    data-testid="toggle-active-recall"
                    onClick={() => {
                      setRecallMode((v) => !v);
                      setRevealedIds({});
                    }}
                    className="px-3 py-1.5 min-h-[32px] rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: recallMode ? 'var(--gold-soft)' : 'var(--bg)',
                      borderColor: recallMode ? 'var(--gold)' : 'var(--border)',
                      color: recallMode ? 'var(--gold)' : 'var(--text2)',
                    }}
                    title="Chế độ Gợi nhớ chủ động (Active Recall): che nghĩa tiếng Việt để tự nhớ trước khi chạm lật xem"
                  >
                    {recallMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {recallMode ? 'Đang che nghĩa' : 'Che nghĩa tự ôn'}
                  </button>
                )}
                {masteryStats.dueCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('flashcard')}
                    className="px-2.5 py-1.5 min-h-[32px] rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                    style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    {masteryStats.dueCount} từ cần ôn hôm nay
                  </button>
                )}
              </div>
            </div>

            {/* Scientific 3-Tier Mastery Breakdown Bar & Clickable Filters */}
            {masteryStats.total > 0 && (
              <div className="space-y-2">
                <div className="h-2 w-full rounded-full overflow-hidden flex" style={{ backgroundColor: 'var(--bg3)' }}>
                  {masteryStats.masteredCount > 0 && (
                    <div
                      style={{
                        width: `${(masteryStats.masteredCount / masteryStats.total) * 100}%`,
                        backgroundColor: 'var(--green)',
                      }}
                      title={`Đã thuộc vững: ${masteryStats.masteredCount}`}
                    />
                  )}
                  {masteryStats.learningCount > 0 && (
                    <div
                      style={{
                        width: `${(masteryStats.learningCount / masteryStats.total) * 100}%`,
                        backgroundColor: 'var(--gold)',
                      }}
                      title={`Đang ôn tập: ${masteryStats.learningCount}`}
                    />
                  )}
                  {masteryStats.newCount > 0 && (
                    <div
                      style={{
                        width: `${(masteryStats.newCount / masteryStats.total) * 100}%`,
                        backgroundColor: 'var(--border2)',
                      }}
                      title={`Từ mới: ${masteryStats.newCount}`}
                    />
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'all' as const, label: `Tất cả (${masteryStats.total})`, dot: 'var(--accent)' },
                      { id: 'new' as const, label: `Mới (${masteryStats.newCount})`, dot: 'var(--border2)' },
                      { id: 'learning' as const, label: `Đang ôn (${masteryStats.learningCount})`, dot: 'var(--gold)' },
                      { id: 'mastered' as const, label: `Đã thuộc (${masteryStats.masteredCount})`, dot: 'var(--green)' },
                    ] as const
                  ).map((chip) => {
                    const active = masteryFilter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => {
                          setMasteryFilter(chip.id);
                          setPage(1);
                        }}
                        className="px-3 py-1.5 min-h-[32px] rounded-full text-[11px] font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          color: active ? 'var(--accent-text)' : 'var(--text2)',
                        }}
                      >
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: chip.dot }} />
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Search + Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text3)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm từ tiếng Anh, nghĩa tiếng Việt..."
                className="w-full h-9 rounded-xl pl-10 pr-4 text-sm border outline-none"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="h-9 px-3 rounded-xl text-xs border outline-none cursor-pointer"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              <option value="default">Mặc định</option>
              <option value="az">A → Z</option>
              <option value="za">Z → A</option>
              <option value="mastery_desc">Thuộc nhiều nhất</option>
              <option value="mastery_asc">Chưa thuộc</option>
              <option value="added_desc">Mới thêm nhất</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 px-3 rounded-xl text-xs border outline-none cursor-pointer"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
            >
              <option value="all">Tất cả loại từ</option>
              {Object.entries(TYPE_VI).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {/* Category Quick Filter Chips (WordNest v1 parity!) */}
          {categories.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-x pr-6 pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('all');
                  setPage(1);
                }}
                className="px-3 py-1.5 min-h-[32px] rounded-full text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: categoryFilter === 'all' ? 'var(--accent)' : 'var(--card)',
                  borderColor: categoryFilter === 'all' ? 'var(--accent)' : 'var(--border)',
                  color: categoryFilter === 'all' ? '#fff' : 'var(--text2)',
                }}
              >
                Tất cả chủ đề
              </button>
              {categories.map(([cat, cnt]) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(active ? 'all' : cat);
                      setPage(1);
                    }}
                    className="px-3 py-1.5 min-h-[32px] rounded-full text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? '#fff' : 'var(--text2)',
                    }}
                  >
                    {cat} ({cnt})
                  </button>
                );
              })}
            </div>
          )}

          {/* Mind Map View OR Responsive List View */}
          {viewMode === 'mindmap' ? (
            <VocabMindMap
              words={filteredWords}
              folders={folders}
              activeFolder={activeFolder}
              onPracticeFlashcards={() => setActiveTab('flashcard')}
              onToast={showToast}
            />
          ) : pagedWords.length === 0 ? (
            words.length === 0 ? (
              <EmptyVocabState
                title="Sổ từ của bạn chưa có từ nào"
                description="Chọn ngay một bộ từ có sẵn theo mục tiêu Giao tiếp hoặc TOEIC để bắt đầu ôn nhớ lâu bằng thẻ thông minh, hoặc tự thêm từ bạn muốn học."
              />
            ) : (
              <EmptyState
                icon={<Search className="w-5 h-5" />}
                title="Không tìm thấy từ nào phù hợp với bộ lọc hiện tại"
                description="Thử đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc để xem toàn bộ Sổ từ của bạn."
                actions={
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setMasteryFilter('all');
                      setTypeFilter('all');
                      setCategoryFilter('all');
                      setPage(1);
                    }}
                    className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    Xóa bộ lọc
                  </button>
                }
              />
            )
          ) : (
            <>
              {/* MOBILE CARD LIST (< md) */}
              <div className="space-y-2.5 md:hidden">
                {pagedWords.map((w) => {
                  const isHiddenMeaning = recallMode && !revealedIds[w.id];
                  return (
                  <div
                    key={w.id}
                    className={`wn-card-virtual bg-warm-card rounded-2xl p-4 space-y-2 ${w.suspended ? 'opacity-55' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => speakEnglish(w.word)}
                            className="font-serif-display font-semibold text-base text-left hover:underline cursor-pointer"
                            title="Chạm để nghe phát âm"
                          >
                            {w.word}
                          </button>
                          <span
                            className="text-[11px] px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: 'var(--bg2)',
                              borderColor: 'var(--border)',
                              color: 'var(--accent-text)',
                            }}
                          >
                            {TYPE_VI[w.type]}
                          </span>
                        </div>
                        {w.phonetic && (
                          <p className="text-xs italic mt-0.5" style={{ color: 'var(--text3)' }}>
                            {w.phonetic}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 pt-1">
                        {[0, 1, 2].map((d) => (
                          <span
                            key={d}
                            className="w-2 h-2 rounded-full"
                            style={{
                              backgroundColor: d < w.mastery ? 'var(--gold)' : 'var(--bg3)',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    {isHiddenMeaning ? (
                      <button
                        type="button"
                        onClick={() => toggleRevealWord(w)}
                        className="w-full text-left px-3 py-2 rounded-xl border border-dashed text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg2)',
                          borderColor: 'var(--border2)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Chạm để lật xem nghĩa & nghe phát âm
                      </button>
                    ) : (
                      <div
                        onClick={recallMode ? () => toggleRevealWord(w) : undefined}
                        className={recallMode ? 'cursor-pointer' : undefined}
                      >
                        <p className="text-sm" style={{ color: 'var(--text2)' }}>
                          {w.meaning}
                        </p>
                        {w.example && (
                          <p className="text-xs italic mt-0.5" style={{ color: 'var(--text3)' }}>
                            &ldquo;{w.example}&rdquo;
                          </p>
                        )}
                      </div>
                    )}

                    <div
                      className="pt-2 border-t space-y-2"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                          {w.category || 'Khác'}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => speakEnglish(w.word)}
                            aria-label={`Phát âm ${w.word}`}
                            className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl border inline-flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                              color: 'var(--accent-text)',
                            }}
                          >
                            <Volume2 className="w-4 h-4" />
                            <span>Nghe</span>
                          </button>
                          <button
                            type="button"
                            data-testid="wordlist-mobile-more-btn"
                            onClick={() =>
                              setMobileMenuWordId((cur) => (cur === w.id ? null : w.id))
                            }
                            aria-label={`Thao tác khác cho ${w.word}`}
                            aria-expanded={mobileMenuWordId === w.id}
                            className="min-w-[44px] min-h-[44px] rounded-xl border inline-flex items-center justify-center cursor-pointer"
                            style={{
                              backgroundColor:
                                mobileMenuWordId === w.id ? 'var(--accent-soft)' : 'var(--bg)',
                              borderColor:
                                mobileMenuWordId === w.id ? 'var(--accent)' : 'var(--border)',
                              color:
                                mobileMenuWordId === w.id ? 'var(--accent-text)' : 'var(--text2)',
                            }}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {mobileMenuWordId === w.id && (
                        <div
                          data-testid="wordlist-mobile-action-menu"
                          className="grid grid-cols-2 gap-1.5 pt-1"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuWordId(null);
                              setFolderPickerWordId(w.id);
                            }}
                            className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                              color: w.folderIds.length ? 'var(--gold)' : 'var(--text2)',
                            }}
                          >
                            <Folder className="w-3.5 h-3.5" />
                            <span>Thư mục</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuWordId(null);
                              toggleSuspendWord(w.id);
                            }}
                            className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                              color: w.suspended ? 'var(--gold)' : 'var(--text2)',
                            }}
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>{w.suspended ? 'Bỏ tạm ẩn' : 'Tạm ẩn'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuWordId(null);
                              setEditingWord(w);
                            }}
                            className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                              color: 'var(--blue-text)',
                            }}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Sửa từ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMobileMenuWordId(null);
                              deleteWordSoft(w.id);
                            }}
                            className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            style={{
                              backgroundColor: 'rgba(220,38,38,0.06)',
                              borderColor: 'rgba(220,38,38,0.25)',
                              color: 'var(--red-text)',
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Xóa từ</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>

              {/* DESKTOP TABLE (>= md) */}
              <div className="hidden md:block bg-warm-card rounded-2xl overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr
                      className="border-b text-[11px] uppercase tracking-wider"
                      style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                    >
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">Từ vựng</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">Nghĩa & Ví dụ</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">Chủ đề</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">Thuộc</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedWords.map((w) => {
                      const isHiddenMeaning = recallMode && !revealedIds[w.id];
                      return (
                      <tr
                        key={w.id}
                        className={`border-b last:border-b-0 transition-colors hover:bg-black/[0.02] ${
                          w.suspended ? 'opacity-50' : ''
                        }`}
                        style={{ borderColor: 'var(--bg3)' }}
                      >
                        <td className="py-3.5 px-4 align-top">
                          <button
                            type="button"
                            onClick={() => speakEnglish(w.word)}
                            className="font-serif-display font-semibold text-base text-left hover:underline cursor-pointer"
                            title="Bấm để nghe phát âm"
                          >
                            {w.word}
                          </button>
                          {w.phonetic && (
                            <div className="text-xs italic mt-0.5" style={{ color: 'var(--text3)' }}>
                              {w.phonetic}
                            </div>
                          )}
                          <span
                            className="inline-block mt-1 text-[11px] px-2 py-0.5 rounded-md border"
                            style={{
                              backgroundColor: 'var(--bg2)',
                              borderColor: 'var(--border)',
                              color: 'var(--text2)',
                            }}
                          >
                            {TYPE_VI[w.type]}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top max-w-md lg:max-w-xl">
                          {isHiddenMeaning ? (
                            <button
                              type="button"
                              onClick={() => toggleRevealWord(w)}
                              className="px-3 py-1.5 rounded-xl border border-dashed text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                              style={{
                                backgroundColor: 'var(--bg2)',
                                borderColor: 'var(--border2)',
                                color: 'var(--accent-text)',
                              }}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Bấm để kiểm tra nghĩa
                            </button>
                          ) : (
                            <div
                              onClick={recallMode ? () => toggleRevealWord(w) : undefined}
                              className={recallMode ? 'cursor-pointer' : undefined}
                            >
                              <div className="text-sm" style={{ color: 'var(--text)' }}>
                                {w.meaning}
                              </div>
                              {w.example && (
                                <div className="text-xs italic mt-1" style={{ color: 'var(--text3)' }}>
                                  {w.example}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <span
                            className="inline-block whitespace-nowrap text-xs px-2.5 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: 'var(--bg2)',
                              borderColor: 'var(--border)',
                              color: 'var(--accent-text)',
                            }}
                          >
                            {w.category || 'Khác'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="flex items-center gap-1 pt-1.5">
                            {[0, 1, 2].map((d) => (
                              <span
                                key={d}
                                className="w-2 h-2 rounded-full"
                                style={{
                                  backgroundColor: d < w.mastery ? 'var(--gold)' : 'var(--bg3)',
                                }}
                              />
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => speakEnglish(w.word)}
                              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                              style={{ color: 'var(--text3)' }}
                              title="Phát âm"
                              aria-label={`Phát âm ${w.word}`}
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setFolderPickerWordId(w.id)}
                              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                              style={{ color: w.folderIds.length ? 'var(--gold)' : 'var(--text3)' }}
                              title="Gán thư mục"
                              aria-label={`Gán thư mục cho ${w.word}`}
                            >
                              <Folder className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSuspendWord(w.id)}
                              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                              style={{ color: w.suspended ? 'var(--gold)' : 'var(--text3)' }}
                              title={w.suspended ? 'Bỏ tạm ẩn' : 'Tạm ẩn khỏi ôn tập'}
                              aria-label={w.suspended ? `Bỏ tạm ẩn ${w.word}` : `Tạm ẩn ${w.word}`}
                            >
                              <EyeOff className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingWord(w)}
                              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                              style={{ color: 'var(--text3)' }}
                              title="Chỉnh sửa"
                              aria-label={`Sửa ${w.word}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteWordSoft(w.id)}
                              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                              style={{ color: 'var(--red-text)' }}
                              title="Chuyển vào thùng rác"
                              aria-label={`Xóa ${w.word}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION CONTROLS */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs tabular-nums" style={{ color: 'var(--text3)' }}>
                    Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filteredWords.length)} / {filteredWords.length} từ
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setPage(Math.max(1, safePage - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Trước
                    </button>
                    <span className="text-xs font-semibold px-2 tabular-nums">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setPage(Math.min(totalPages, safePage + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                    >
                      Sau <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ── TAB 2: FOLDERS GRID ── */}
      {subTab === 'folders' && !activeFolder && (
        <div className="space-y-4">
          <form onSubmit={handleCreateFolder} className="flex gap-2">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Tên bộ từ / thư mục mới (vd: IELTS Reading, Video TED)..."
              className="flex-1 rounded-xl px-4 py-2 text-sm border outline-none"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <FolderPlus className="w-4 h-4" />
              Tạo thư mục
            </button>
          </form>

          {folders.length === 0 ? (
            <EmptyState
              icon={<Folder className="w-5 h-5" />}
              title="Chưa có thư mục nào"
              description="Tạo thư mục để gom từ vựng theo bài học hoặc video YouTube yêu thích."
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {folders.map((f) => {
                const count = folderCounts.get(f.id) || 0;
                return (
                  <div
                    key={f.id}
                    className="bg-warm-card rounded-2xl transition-all hover:-translate-y-0.5 hover:shadow-md relative group overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFolderId(f.id);
                        setPage(1);
                      }}
                      className="w-full text-left p-4 sm:p-5 cursor-pointer rounded-t-2xl sm:rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] flex-1"
                    >
                      <Folder className="w-7 h-7 sm:w-8 sm:h-8 mb-2.5 sm:mb-3" style={{ color: 'var(--accent-text)' }} />
                      <div className="font-serif-display font-semibold text-base truncate sm:pr-24">{f.name}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>
                        {count} từ vựng
                      </div>
                    </button>
                    <div
                      className="flex sm:absolute sm:top-3 sm:right-3 z-10 items-center justify-end gap-1 px-3 py-1.5 sm:p-0 border-t sm:border-t-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFolderId(f.id);
                          setViewMode('mindmap');
                          setPage(1);
                        }}
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg hover:bg-black/5 cursor-pointer"
                        style={{ color: 'var(--accent-text)' }}
                        title="Xem Sơ đồ tư duy thư mục này"
                        aria-label={`Xem Sơ đồ tư duy thư mục ${f.name}`}
                      >
                        <Network className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingFolder(f);
                          setRenameInput(f.name);
                        }}
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg hover:bg-black/5 cursor-pointer"
                        style={{ color: 'var(--text3)' }}
                        title="Đổi tên thư mục"
                        aria-label={`Đổi tên thư mục ${f.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={`wordlist-delete-folder-${f.id}`}
                        onClick={() => setDeletingFolder(f)}
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg hover:bg-black/5 cursor-pointer"
                        style={{ color: 'var(--red-text)' }}
                        title="Xóa thư mục"
                        aria-label={`Xóa thư mục ${f.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: TRASH ── */}
      {subTab === 'trash' && (
        <div className="space-y-3">
          {trash.length > 0 && (
            <div className="flex justify-end gap-2">
              {confirmEmptyTrash ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmEmptyTrash(false)}
                    className="px-3 py-1.5 rounded-xl border text-xs cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      emptyTrash();
                      setConfirmEmptyTrash(false);
                      showToast('Đã dọn sạch thùng rác');
                    }}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--red)' }}
                  >
                    Xác nhận xóa vĩnh viễn ({trash.length})
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmEmptyTrash(true)}
                  className="px-3.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                  style={{ borderColor: 'var(--red)', color: 'var(--red-text)' }}
                >
                  Đổ sạch thùng rác
                </button>
              )}
            </div>
          )}

          {trash.length === 0 ? (
            <EmptyState
              compact
              icon={<Trash2 className="w-5 h-5" />}
              title="Thùng rác đang trống"
              description="Các từ vựng hoặc thư mục bạn xóa sẽ tạm nằm ở đây để có thể khôi phục khi cần."
            />
          ) : (
            trash.map((entry, idx) => (
              <div
                key={`${entry.deletedAt}-${idx}`}
                className="bg-warm-card rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-serif-display font-semibold">
                    {entry.kind === 'word'
                      ? (entry.data as WordItem).word
                      : `Thư mục: ${(entry.data as FolderItem).name}`}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text3)' }}>
                    {entry.kind === 'word'
                      ? (entry.data as WordItem).meaning
                      : `${entry.wordIds?.length || 0} từ liên kết`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => restoreTrashEntry(idx)}
                  className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: 'var(--accent)', color: 'var(--accent-text)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Khôi phục
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* EDIT WORD MODAL */}
      {editingWord && (
        <EditWordModal
          word={editingWord}
          existingWords={words}
          onClose={() => setEditingWord(null)}
          onSave={(patch) => {
            updateWord(editingWord.id, patch);
            setEditingWord(null);
            showToast('Đã cập nhật từ vựng!', 'success');
          }}
        />
      )}

      {/* RENAME FOLDER MODAL */}
      {renamingFolder && (
        <div
          ref={renameDialogRef}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Đổi tên thư mục"
          onClick={() => setRenamingFolder(null)}
        >
          <form
            onSubmit={handleConfirmRename}
            className="w-full max-w-sm rounded-2xl p-5 border shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display font-semibold text-base">Đổi tên thư mục</h3>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setRenamingFolder(null)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              autoFocus
              required
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm border outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingFolder(null)}
                className="px-4 py-2 rounded-xl text-xs border cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Lưu tên mới
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BULK ADD WORDS TO FOLDER MODAL */}
      {bulkFolderTarget && (
        <BulkFolderAssignModal
          folder={bulkFolderTarget}
          words={words}
          onClose={() => setBulkFolderTarget(null)}
          onConfirm={(ids) => {
            const added = bulkAddWordsToFolder(bulkFolderTarget.id, ids);
            setBulkFolderTarget(null);
            showToast(`Đã thêm ${added} từ vào thư mục "${bulkFolderTarget.name}"!`, 'success');
          }}
        />
      )}

      {/* FOLDER PICKER MODAL (Single word -> multi folder) */}
      {folderPickerWord && (
        <div
          ref={folderPickerDialogRef}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Gán thư mục"
          onClick={() => setFolderPickerWordId(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl p-5 border shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display font-semibold text-base">
                Gán thư mục cho &ldquo;{folderPickerWord.word}&rdquo;
              </h3>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setFolderPickerWordId(null)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {folders.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                Bạn chưa có thư mục nào. Chuyển sang tab &ldquo;Thư mục&rdquo; để tạo nhé!
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {folders.map((f) => {
                  const checked = folderPickerWord.folderIds.includes(f.id);
                  return (
                    <label
                      key={f.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer"
                      style={{
                        backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg)',
                        borderColor: checked ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...folderPickerWord.folderIds, f.id]
                            : folderPickerWord.folderIds.filter((id) => id !== f.id);
                          setWordFolders(folderPickerWord.id, next);
                        }}
                      />
                      <span className="text-sm font-medium">{f.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {/* T3-08: Confirm Folder Deletion Dialog */}
      <ConfirmDialog
        open={Boolean(deletingFolder)}
        variant="danger"
        title={deletingFolder ? `Xóa thư mục "${deletingFolder.name}"?` : 'Xóa thư mục?'}
        description={
          deletingFolder
            ? (() => {
                const count = folderCounts.get(deletingFolder.id) || 0;
                return count > 0
                  ? `Thư mục "${deletingFolder.name}" đang chứa ${count} từ vựng. Các từ vựng vẫn được giữ nguyên trong Sổ từ của bạn (chỉ gỡ khỏi thư mục này) và bạn có thể khôi phục thư mục từ Thùng rác.`
                  : `Thư mục "${deletingFolder.name}" hiện chưa có từ vựng nào và sẽ được chuyển vào Thùng rác.`;
              })()
            : ''
        }
        confirmLabel="Xóa thư mục"
        cancelLabel="Giữ lại"
        testId="wordlist-delete-folder-confirm-dialog"
        onCancel={() => setDeletingFolder(null)}
        onConfirm={() => {
          if (deletingFolder) {
            deleteFolderSoft(deletingFolder.id);
            if (selectedFolderId === deletingFolder.id) {
              setSelectedFolderId(null);
            }
            setDeletingFolder(null);
          }
        }}
      />
    </div>
  );
}

