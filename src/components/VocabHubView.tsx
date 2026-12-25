'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  BookMarked,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Layers,
  Loader2,
  PenLine,
  Plus,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { VOCAB_STARTER_PACKS, type StarterPack } from '@/lib/starter-packs';
import { isSrsDue } from '@/lib/srs';
import { speakEnglish } from '@/lib/speech';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { NavTab } from '@/types/wordnest';

function SubViewLoading() {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-2.5" style={{ color: 'var(--text3)' }}>
      <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-text)' }} />
      <span className="text-xs font-medium">Đang mở...</span>
    </div>
  );
}

const FlashcardView = dynamic(
  () => import('./FlashcardView').then((m) => ({ default: m.FlashcardView })),
  { ssr: false, loading: () => <SubViewLoading /> }
);
const WordlistView = dynamic(
  () => import('./WordlistView').then((m) => ({ default: m.WordlistView })),
  { ssr: false, loading: () => <SubViewLoading /> }
);
const QuizView = dynamic(
  () => import('./QuizView').then((m) => ({ default: m.QuizView })),
  { ssr: false, loading: () => <SubViewLoading /> }
);
const SpellingView = dynamic(
  () => import('./SpellingView').then((m) => ({ default: m.SpellingView })),
  { ssr: false, loading: () => <SubViewLoading /> }
);
const VocabArcadeView = dynamic(
  () => import('./VocabArcadeView').then((m) => ({ default: m.VocabArcadeView })),
  { ssr: false, loading: () => <SubViewLoading /> }
);
const AddWordView = dynamic(
  () => import('./AddWordView').then((m) => ({ default: m.AddWordView })),
  { ssr: false, loading: () => <SubViewLoading /> }
);

export const VOCAB_HUB_TABS: readonly NavTab[] = [
  'flashcard',
  'wordlist',
  'quiz',
  'spelling',
  'game',
  'add',
] as const;

export function isVocabHubTab(tab: NavTab): boolean {
  return VOCAB_HUB_TABS.includes(tab);
}

type VocabSection = 'review' | 'decks' | 'wordlist' | 'practice' | 'add';
type PracticeSubMode = 'quiz' | 'spelling' | 'game';

function QuickStarterDecksShelf({ onAfterImport }: { onAfterImport: () => void }) {
  const words = useWordNestStore((s) => s.words);
  const importStarterPack = useWordNestStore((s) => s.importStarterPack);
  const showToast = useWordNestStore((s) => s.showToast);
  const [expandedPackId, setExpandedPackId] = useState<string | null>(null);

  const existingWordSet = useMemo(
    () => new Set(words.map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  const handleImport = (pack: StarterPack) => {
    const res = importStarterPack(pack.id);
    if (res.added > 0) {
      showToast(
        `Đã nạp ${res.added} từ mới vào thư mục "${res.folderName}"!`,
        'success'
      );
      onAfterImport();
    } else {
      showToast(`Tất cả từ trong bộ "${pack.title}" đã có sẵn trong sổ của bạn.`, 'default');
    }
  };

  return (
    <div className="space-y-4" data-testid="vocab-starter-decks-shelf">
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
            <Sparkles className="w-3.5 h-3.5" />
            <span>Bộ từ tuyển chọn sẵn theo mục tiêu</span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
            Bấm 1 chạm để nạp trọn bộ vào Sổ từ &amp; lịch ôn FSRS v5 (tự động lọc từ trùng và chia thư mục gọn gàng).
          </p>
        </div>
        <span
          className="text-xs font-semibold px-3 py-1.5 rounded-full border shrink-0 self-start sm:self-center"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--border)',
            color: 'var(--text2)',
          }}
        >
          {VOCAB_STARTER_PACKS.length} bộ khởi đầu
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {VOCAB_STARTER_PACKS.map((pack) => {
          const alreadyHaveCount = pack.words.filter((pw) =>
            existingWordSet.has(pw.word.trim().toLowerCase())
          ).length;
          const remainingCount = pack.words.length - alreadyHaveCount;
          const isFullyAdded = remainingCount === 0;
          const expanded = expandedPackId === pack.id;

          return (
            <article
              key={pack.id}
              data-testid={`vocab-deck-card-${pack.id}`}
              className="rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-shadow hover:shadow-xs"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {pack.badge}
                  </span>
                  <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text3)' }}>
                    {pack.words.length} từ
                  </span>
                </div>

                <div>
                  <h3 className="font-serif-display text-lg font-semibold leading-snug">
                    {pack.title}
                  </h3>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {pack.subtitle}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {pack.words.slice(0, 5).map((pw) => (
                    <span
                      key={pw.word}
                      className="text-[11px] px-2 py-0.5 rounded-md border"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text2)',
                      }}
                    >
                      {pw.word}
                    </span>
                  ))}
                  {pack.words.length > 5 && (
                    <span className="text-[11px] px-1.5 py-0.5" style={{ color: 'var(--text3)' }}>
                      +{pack.words.length - 5} từ
                    </span>
                  )}
                </div>
              </div>

              {expanded && (
                <div
                  className="rounded-xl border divide-y max-h-56 overflow-y-auto"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  {pack.words.map((pw) => (
                    <div
                      key={pw.word}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0">
                        <span className="font-semibold" style={{ color: 'var(--text)' }}>
                          {pw.word}
                        </span>
                        <span className="ml-1.5 text-[11px] font-mono" style={{ color: 'var(--text3)' }}>
                          {pw.phonetic}
                        </span>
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
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => setExpandedPackId(expanded ? null : pack.id)}
                  className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:underline"
                  style={{ color: 'var(--text2)' }}
                >
                  {expanded ? (
                    <>
                      Thu gọn <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      Xem danh sách từ <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid={`vocab-deck-import-${pack.id}`}
                  onClick={() => handleImport(pack)}
                  disabled={isFullyAdded}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity disabled:opacity-60 disabled:cursor-default"
                  style={{
                    backgroundColor: isFullyAdded ? 'var(--green-soft)' : 'var(--accent)',
                    color: isFullyAdded ? 'var(--green-text)' : '#fff',
                  }}
                >
                  {isFullyAdded ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Đã có đủ trong sổ
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      Nạp {remainingCount} từ
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function VocabHubView() {
  const activeTab = useWordNestStore((s) => s.activeTab);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const words = useWordNestStore((s) => s.words);

  const [decksOpen, setDecksOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (window.sessionStorage.getItem('wn_vocab_initial_section') === 'decks') {
          return true;
        }
      } catch {
        // ignore storage restrictions
      }
    }
    return false;
  });
  const [lastPracticeMode, setLastPracticeMode] = useState<PracticeSubMode>('quiz');

  React.useEffect(() => {
    try {
      window.sessionStorage.removeItem('wn_vocab_initial_section');
    } catch {
      // ignore
    }
  }, []);

  // Allow external triggers (e.g. EmptyVocabState) to jump directly into the Starter Decks tab
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOpenDecks = () => {
      setDecksOpen(true);
      if (!isVocabHubTab(useWordNestStore.getState().activeTab)) {
        setActiveTab('flashcard');
      }
    };
    window.addEventListener('wordnest:open-vocab-decks', onOpenDecks);
    return () => window.removeEventListener('wordnest:open-vocab-decks', onOpenDecks);
  }, [setActiveTab]);

  const dueCount = useMemo(() => {
    let count = 0;
    for (const w of words) {
      if (!w.suspended && isSrsDue(w)) count++;
    }
    return count;
  }, [words]);

  const effectivePracticeMode: PracticeSubMode =
    activeTab === 'quiz' || activeTab === 'spelling' || activeTab === 'game'
      ? activeTab
      : lastPracticeMode;

  const currentSection: VocabSection = useMemo(() => {
    if (decksOpen) return 'decks';
    if (activeTab === 'wordlist') return 'wordlist';
    if (activeTab === 'add') return 'add';
    if (activeTab === 'quiz' || activeTab === 'spelling' || activeTab === 'game') return 'practice';
    return 'review';
  }, [activeTab, decksOpen]);

  const selectSection = (sec: VocabSection) => {
    if (sec === 'decks') {
      setDecksOpen(true);
      return;
    }
    setDecksOpen(false);
    if (sec === 'review') setActiveTab('flashcard');
    else if (sec === 'wordlist') setActiveTab('wordlist');
    else if (sec === 'add') setActiveTab('add');
    else if (sec === 'practice') setActiveTab(effectivePracticeMode);
  };

  const selectPracticeMode = (mode: PracticeSubMode) => {
    setDecksOpen(false);
    setLastPracticeMode(mode);
    setActiveTab(mode);
  };

  const hubTabs: Array<{
    id: Exclude<VocabSection, 'add'>;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }> = [
    {
      id: 'review',
      label: 'Ôn hôm nay',
      shortLabel: 'Ôn thẻ',
      icon: Layers,
      badge: dueCount > 0 ? String(dueCount) : undefined,
    },
    {
      id: 'decks',
      label: 'Bộ từ có sẵn',
      shortLabel: 'Bộ sẵn',
      icon: BookMarked,
    },
    {
      id: 'wordlist',
      label: 'Sổ từ của tôi',
      shortLabel: 'Sổ từ',
      icon: BookOpen,
      badge: words.length > 0 ? String(words.length) : undefined,
    },
    {
      id: 'practice',
      label: 'Luyện nhanh',
      shortLabel: 'Luyện',
      icon: Brain,
    },
  ];

  return (
    <div className="space-y-5" data-testid="vocab-hub-view">
      {/* ═══ UNIFIED VOCABULARY HUB HEADER ═══ */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-serif-display text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight">
              Trung tâm Từ vựng
            </h1>
            <p className="text-xs sm:text-[13px]" style={{ color: 'var(--text2)' }}>
              {words.length === 0
                ? 'Chọn một bộ từ có sẵn hoặc thêm từ mới để bắt đầu lịch ôn nhớ lâu FSRS.'
                : `${words.length} từ trong sổ · ${dueCount} thẻ đến hạn ôn hôm nay`}
            </p>
          </div>

          <button
            type="button"
            data-testid="vocab-hub-add-btn"
            onClick={() => selectSection('add')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all border shrink-0"
            style={{
              backgroundColor: currentSection === 'add' ? 'var(--accent)' : 'var(--card)',
              borderColor: currentSection === 'add' ? 'var(--accent)' : 'var(--border2)',
              color: currentSection === 'add' ? '#fff' : 'var(--text)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm từ mới</span>
          </button>
        </div>

        {/* Clean 4-Tab Underline Strip (Matches ExamView visual rhythm, fits 100% on 390px mobile) */}
        <div
          className="border-b grid grid-cols-4 sm:flex sm:items-center sm:gap-2"
          style={{ borderColor: 'var(--border)' }}
          role="tablist"
          aria-label="Phân khu từ vựng"
        >
          {hubTabs.map((tab) => {
            const Icon = tab.icon;
            const active = currentSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`vocab-hub-tab-${tab.id}`}
                onClick={() => selectSection(tab.id)}
                className="relative px-1.5 sm:px-3 py-2.5 text-[11.5px] sm:text-[13.5px] font-medium inline-flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                style={{
                  color: active ? 'var(--accent-text)' : 'var(--text2)',
                  fontWeight: active ? 600 : 500,
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
                {tab.badge && (
                  <span
                    className="hidden sm:inline text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg2)',
                      color: active ? 'var(--accent-text)' : 'var(--text3)',
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
                {active && (
                  <span
                    className="absolute inset-x-1.5 sm:inset-x-2 bottom-0 h-[2px] rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* ═══ QUICK PRACTICE SUB-MODE STRIP (Quiz / Spelling / Arcade) ═══ */}
      {currentSection === 'practice' && (
        <div
          className="p-1 rounded-2xl border grid grid-cols-3 gap-1 max-w-md"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          data-testid="vocab-practice-switcher"
        >
          {(
            [
              { id: 'quiz', label: 'Trắc nghiệm', icon: Brain },
              { id: 'spelling', label: 'Chính tả', icon: PenLine },
              { id: 'game', label: 'Trò chơi', icon: Gamepad2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = effectivePracticeMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`vocab-practice-${item.id}`}
                onClick={() => selectPracticeMode(item.id)}
                className="py-2 px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? '#fff' : 'var(--text2)',
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ═══ ACTIVE SUB-VIEW CONTENT ═══ */}
      <div>
        {currentSection === 'review' && <FlashcardView />}
        {currentSection === 'decks' && (
          <QuickStarterDecksShelf onAfterImport={() => selectSection('review')} />
        )}
        {currentSection === 'wordlist' && <WordlistView />}
        {currentSection === 'practice' && (
          <>
            {effectivePracticeMode === 'quiz' && <QuizView />}
            {effectivePracticeMode === 'spelling' && <SpellingView />}
            {effectivePracticeMode === 'game' && <VocabArcadeView />}
          </>
        )}
        {currentSection === 'add' && <AddWordView />}
      </div>
    </div>
  );
}
