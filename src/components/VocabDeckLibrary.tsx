'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import type { StarterPackWord } from '@/lib/starter-packs';
import {
  ALL_VOCAB_DECKS,
  loadVocabDeckWords,
  VOCAB_DECK_SHELVES,
  type VocabDeckCatalogItem,
  type VocabDeckShelf,
} from '@/lib/vocab-deck-catalog';
import { getCurrentWeekNumber, getRoadmapForTrack } from '@/lib/study-roadmaps';
import { speakEnglish } from '@/lib/speech';
import { useWordNestStore } from '@/store/useWordNestStore';

const BillingCheckoutModal = dynamic(
  () => import('./BillingCheckoutModal').then((m) => ({ default: m.BillingCheckoutModal })),
  { ssr: false }
);

interface VocabDeckLibraryProps {
  onStartReview: () => void;
}

export function VocabDeckLibrary({ onStartReview }: VocabDeckLibraryProps) {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const roadmapProgress = useWordNestStore((s) => s.roadmapProgress);
  const importCuratedDeck = useWordNestStore((s) => s.importCuratedDeck);
  const setActivePlanTier = useWordNestStore((s) => s.setActivePlanTier);
  const showToast = useWordNestStore((s) => s.showToast);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const visibleDecks = useMemo(
    () => (SHOW_IELTS_TRACK ? ALL_VOCAB_DECKS : ALL_VOCAB_DECKS.filter((d) => d.shelf !== 'ielts')),
    []
  );
  const visibleShelves = useMemo(
    () =>
      SHOW_IELTS_TRACK
        ? VOCAB_DECK_SHELVES
        : VOCAB_DECK_SHELVES.filter((s) => s.id !== 'ielts'),
    []
  );
  const totalVisibleCuratedWords = useMemo(
    () => visibleDecks.reduce((sum, d) => sum + d.wordCount, 0),
    [visibleDecks]
  );

  const activeRoadmap = useMemo(() => getRoadmapForTrack(studyGoalTrack), [studyGoalTrack]);
  const currentWeekNum = useMemo(
    () => getCurrentWeekNumber(studyGoalTrack, roadmapProgress),
    [studyGoalTrack, roadmapProgress]
  );
  const roadmapWeekByDeckId = useMemo(() => {
    const map = new Map<string, { week: number; isCurrent: boolean }>();
    for (const w of activeRoadmap.weeks) {
      const prev = map.get(w.vocabPackId);
      const isCurrent = w.week === currentWeekNum;
      if (!prev || isCurrent) {
        map.set(w.vocabPackId, { week: w.week, isCurrent });
      }
    }
    return map;
  }, [activeRoadmap, currentWeekNum]);

  const [shelfFilter, setShelfFilter] = useState<'all' | VocabDeckShelf>('all');
  const [query, setQuery] = useState('');
  const [expandedDeckId, setExpandedDeckId] = useState<string | null>(null);
  const [loadedMap, setLoadedMap] = useState<Record<string, StarterPackWord[]>>({});
  const [loadingDeckId, setLoadingDeckId] = useState<string | null>(null);
  const [importingDeckId, setImportingDeckId] = useState<string | null>(null);

  const existingWordSet = useMemo(
    () => new Set(words.map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  const folderWordCountByName = useMemo(() => {
    const idByName = new Map<string, string>();
    for (const f of folders) {
      idByName.set(f.name.trim().toLowerCase(), f.id);
    }
    const counts = new Map<string, number>();
    for (const [nameKey, fid] of idByName.entries()) {
      let c = 0;
      for (const w of words) {
        if (w.folderIds.includes(fid)) c++;
      }
      counts.set(nameKey, c);
    }
    return counts;
  }, [folders, words]);

  const shelfCounts = useMemo(() => {
    const map: Record<'all' | VocabDeckShelf, number> = {
      all: totalVisibleCuratedWords,
      daily: 0,
      toeic: 0,
      phrasal: 0,
      ielts: 0,
    };
    for (const d of visibleDecks) {
      map[d.shelf] += d.wordCount;
    }
    return map;
  }, [totalVisibleCuratedWords, visibleDecks]);

  const filteredDecks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = visibleDecks.filter((deck) => {
      if (shelfFilter !== 'all' && deck.shelf !== shelfFilter) return false;
      if (!q) return true;
      return (
        deck.title.toLowerCase().includes(q) ||
        deck.subtitle.toLowerCase().includes(q) ||
        deck.badge.toLowerCase().includes(q) ||
        deck.category.toLowerCase().includes(q) ||
        deck.previewWords.some((pw) => pw.toLowerCase().includes(q))
      );
    });
    if (q) return list;
    return [...list].sort((a, b) => {
      const ra = roadmapWeekByDeckId.get(a.id);
      const rb = roadmapWeekByDeckId.get(b.id);
      const scoreA = ra?.isCurrent ? 2 : ra ? 1 : 0;
      const scoreB = rb?.isCurrent ? 2 : rb ? 1 : 0;
      return scoreB - scoreA;
    });
  }, [shelfFilter, query, roadmapWeekByDeckId, visibleDecks]);

  const ensureDeckLoaded = async (deck: VocabDeckCatalogItem): Promise<StarterPackWord[]> => {
    if (loadedMap[deck.id]) return loadedMap[deck.id];
    setLoadingDeckId(deck.id);
    try {
      const items = await loadVocabDeckWords(deck.id);
      setLoadedMap((prev) => ({ ...prev, [deck.id]: items }));
      return items;
    } finally {
      setLoadingDeckId((cur) => (cur === deck.id ? null : cur));
    }
  };

  const handleToggleExpand = async (deck: VocabDeckCatalogItem) => {
    if (expandedDeckId === deck.id) {
      setExpandedDeckId(null);
      return;
    }
    setExpandedDeckId(deck.id);
    if (!loadedMap[deck.id]) {
      try {
        await ensureDeckLoaded(deck);
      } catch {
        showToast(`Không tải được danh sách từ của bộ "${deck.title}".`, 'error');
      }
    }
  };

  const handleImportDeck = async (deck: VocabDeckCatalogItem, limit?: number) => {
    setImportingDeckId(deck.id);
    try {
      const items = await ensureDeckLoaded(deck);
      const res = importCuratedDeck(
        { folderName: deck.folderName, category: deck.category },
        items,
        limit
      );
      if (res.added > 0 && !res.blockedByPlanLimit) {
        const suffix =
          res.remaining > 0
            ? ` (còn ${res.remaining} từ trong bộ để nạp tiếp lần sau)`
            : ' — đã nạp trọn bộ!';
        showToast(
          `Đã nạp ${res.added} từ vào "${res.folderName}"${suffix}`,
          'success'
        );
      } else if (res.blockedByPlanLimit) {
        setShowUpgradeModal(true);
      } else {
        showToast(`Toàn bộ từ trong "${deck.title}" đã có sẵn trong sổ của bạn.`, 'default');
      }
    } catch {
      showToast(`Có lỗi khi nạp bộ "${deck.title}", vui lòng thử lại.`, 'error');
    } finally {
      setImportingDeckId(null);
    }
  };

  return (
    <div className="space-y-4" data-testid="vocab-starter-decks-shelf">
      {/* Summary Header Banner */}
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="space-y-1">
          <div
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
            style={{ color: 'var(--accent-text)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              Kho Bộ Từ Vựng Sẵn WordNest · {totalVisibleCuratedWords.toLocaleString('vi-VN')} từ chuẩn hóa
            </span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
            Đủ phiên âm IPA, nghĩa sát ngữ cảnh, ví dụ thực tế &amp; phát âm chuẩn. Bạn có thể chọn{' '}
            <strong style={{ color: 'var(--text)' }}>+15 từ</strong> mỗi lần để học nhẹ nhàng không bị ngợp, hoặc nạp trọn bộ.
          </p>
        </div>

        {words.length > 0 && (
          <button
            type="button"
            onClick={onStartReview}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border2)',
              color: 'var(--accent-text)',
            }}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Ôn thẻ ngay</span>
          </button>
        )}
      </div>

      {/* Shelf Filter Chips + Instant Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div
          className="flex items-center gap-1.5 overflow-x-auto md:flex-wrap no-scrollbar pb-0.5 min-w-0"
          role="tablist"
          aria-label="Lọc kệ từ vựng"
        >
          {visibleShelves.map((s) => {
            const active = shelfFilter === s.id;
            return (
              <button
                key={s.id}
                type="button"
                data-testid={`vocab-shelf-filter-${s.id}`}
                onClick={() => setShelfFilter(s.id)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--card)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? '#fff' : 'var(--text2)',
                }}
              >
                <span>{s.label}</span>
                <span className="ml-1 opacity-80 tabular-nums">({shelfCounts[s.id]})</span>
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-64 shrink-0">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text3)' }}
          />
          <input
            type="text"
            data-testid="vocab-deck-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm chủ đề hoặc từ khóa..."
            className="w-full rounded-xl pl-8.5 pr-3 py-2 text-xs border outline-none"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
        </div>
      </div>

      {/* Deck Grid */}
      {filteredDecks.length === 0 ? (
        <div
          className="rounded-2xl border p-10 text-center space-y-2"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <p className="text-sm font-semibold">Không tìm thấy bộ từ nào khớp &ldquo;{query}&rdquo;</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setShelfFilter('all');
            }}
            className="text-xs font-semibold hover:underline cursor-pointer"
            style={{ color: 'var(--accent-text)' }}
          >
            Xem tất cả {ALL_VOCAB_DECKS.length} bộ từ có sẵn
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          {filteredDecks.map((deck) => {
            const loadedWords = loadedMap[deck.id];
            const haveCount = loadedWords
              ? loadedWords.filter((pw) => existingWordSet.has(pw.word.trim().toLowerCase())).length
              : Math.min(
                  deck.wordCount,
                  folderWordCountByName.get(deck.folderName.trim().toLowerCase()) || 0
                );
            const remainingCount = Math.max(0, deck.wordCount - haveCount);
            const isFullyAdded = remainingCount === 0 && deck.wordCount > 0;
            const expanded = expandedDeckId === deck.id;
            const isLoading = loadingDeckId === deck.id;
            const isImporting = importingDeckId === deck.id;
            const progressPct = Math.round((haveCount / Math.max(1, deck.wordCount)) * 100);
            const roadmapLink = roadmapWeekByDeckId.get(deck.id);

            return (
              <article
                key={deck.id}
                data-testid={`vocab-deck-card-${deck.id}`}
                className="rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-shadow hover:shadow-xs"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: roadmapLink?.isCurrent ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {roadmapLink && (
                        <span
                          data-testid={`vocab-deck-roadmap-badge-${deck.id}`}
                          className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor: roadmapLink.isCurrent
                              ? 'var(--accent)'
                              : 'rgba(22, 163, 74, 0.12)',
                            color: roadmapLink.isCurrent ? '#fff' : '#15803D',
                          }}
                        >
                          {roadmapLink.isCurrent
                            ? `Gợi ý Tuần ${roadmapLink.week}`
                            : `Lộ trình Tuần ${roadmapLink.week}`}
                        </span>
                      )}
                      <span
                        className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        {deck.badge}
                      </span>
                      {deck.category.trim().toLowerCase() !== deck.badge.trim().toLowerCase() && (
                        <span
                          className="text-[11px] font-medium px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: 'var(--bg)',
                            borderColor: 'var(--border)',
                            color: 'var(--text3)',
                          }}
                        >
                          {deck.category}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text3)' }}>
                      {haveCount > 0 ? `${haveCount}/${deck.wordCount} từ` : `${deck.wordCount} từ`}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif-display text-lg font-semibold leading-snug">
                      {deck.title}
                    </h3>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text2)' }}>
                      {deck.subtitle}
                    </p>
                  </div>

                  {haveCount > 0 && (
                    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${progressPct}%`,
                          backgroundColor: isFullyAdded ? 'var(--green)' : 'var(--accent)',
                        }}
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {deck.previewWords.map((pw) => (
                      <span
                        key={pw}
                        className="text-[11px] px-2 py-0.5 rounded-md border"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--text2)',
                        }}
                      >
                        {pw}
                      </span>
                    ))}
                    {deck.wordCount > deck.previewWords.length && (
                      <span className="text-[11px] px-1.5 py-0.5" style={{ color: 'var(--text3)' }}>
                        +{deck.wordCount - deck.previewWords.length} từ
                      </span>
                    )}
                  </div>
                </div>

                {/* Expandable Full Word Preview */}
                {expanded && (
                  <div
                    data-testid={`vocab-deck-preview-${deck.id}`}
                    className="rounded-xl border max-h-60 overflow-y-auto"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    {isLoading || !loadedWords ? (
                      <div className="p-6 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text3)' }}>
                        <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent-text)' }} />
                        <span>Đang mở danh sách {deck.wordCount} từ...</span>
                      </div>
                    ) : (
                      <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                        {loadedWords.map((pw) => {
                          const owned = existingWordSet.has(pw.word.trim().toLowerCase());
                          return (
                            <div
                              key={pw.word}
                              className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                              style={{ borderColor: 'var(--border)' }}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold" style={{ color: 'var(--text)' }}>
                                    {pw.word}
                                  </span>
                                  <span className="text-[11px] font-mono" style={{ color: 'var(--text3)' }}>
                                    {pw.phonetic}
                                  </span>
                                  {owned && (
                                    <span
                                      className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full"
                                      style={{
                                        backgroundColor: 'var(--green-soft)',
                                        color: 'var(--green-text)',
                                      }}
                                    >
                                      Đã có
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] truncate" style={{ color: 'var(--text2)' }}>
                                  {pw.meaning}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => speakEnglish(pw.word)}
                                className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer"
                                style={{
                                  backgroundColor: 'var(--card)',
                                  borderColor: 'var(--border)',
                                  color: 'var(--accent-text)',
                                }}
                                aria-label={`Nghe phát âm ${pw.word}`}
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Card Footer Actions */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    data-testid={`vocab-deck-expand-${deck.id}`}
                    onClick={() => void handleToggleExpand(deck)}
                    className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:underline"
                    style={{ color: 'var(--text2)' }}
                  >
                    {expanded ? (
                      <>
                        Thu gọn <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        Xem {deck.wordCount} từ <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5">
                    {!isFullyAdded && remainingCount > 15 && (
                      <button
                        type="button"
                        data-testid={`vocab-deck-import-15-${deck.id}`}
                        disabled={isImporting}
                        onClick={() => void handleImportDeck(deck, 15)}
                        className="px-2.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border2)',
                          color: 'var(--text)',
                        }}
                        title="Nạp 15 từ mới trước để học nhẹ nhàng, không bị ngợp"
                      >
                        +15 từ
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid={`vocab-deck-import-${deck.id}`}
                      onClick={() => void handleImportDeck(deck)}
                      disabled={isFullyAdded || isImporting}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity disabled:opacity-65 disabled:cursor-default"
                      style={{
                        backgroundColor: isFullyAdded ? 'var(--green-soft)' : 'var(--accent)',
                        color: isFullyAdded ? 'var(--green-text)' : '#fff',
                      }}
                    >
                      {isImporting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Đang nạp...
                        </>
                      ) : isFullyAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Đã đủ trong sổ
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          Nạp {remainingCount} từ
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showUpgradeModal && (
        <BillingCheckoutModal
          open={showUpgradeModal}
          initialSku="self_study_year"
          onClose={() => setShowUpgradeModal(false)}
          onActivated={() => {
            void fetch('/api/auth/me', { cache: 'no-store' })
              .then(async (res) =>
                res.ok
                  ? ((await res.json()) as {
                      effectivePlanTier?: 'free' | 'self_study' | 'pro';
                    })
                  : null
              )
              .then((data) => {
                setActivePlanTier(data?.effectivePlanTier || 'self_study');
                showToast('Đã nâng cấp! Bạn có thể nạp không giới hạn bộ từ vựng ngay bây giờ.', 'success');
              })
              .catch(() => {});
          }}
        />
      )}
    </div>
  );
}
