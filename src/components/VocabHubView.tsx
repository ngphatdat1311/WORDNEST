'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  BookMarked,
  BookOpen,
  Brain,
  Gamepad2,
  Layers,
  PenLine,
  Plus,
} from 'lucide-react';
import { parseSpaUrlState, syncBrowserUrl } from '@/lib/spa-url-state';
import { isSrsDue } from '@/lib/srs';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { NavTab } from '@/types/wordnest';
import { ErrorBoundary } from './ErrorBoundary';
import { VocabHubSkeleton } from './LoadingSkeleton';
import { VocabDeckLibrary } from './VocabDeckLibrary';

const FlashcardView = dynamic(
  () => import('./FlashcardView').then((m) => ({ default: m.FlashcardView })),
  { ssr: false, loading: () => <VocabHubSkeleton compact label="Đang tải thẻ ôn tập..." /> }
);
const WordlistView = dynamic(
  () => import('./WordlistView').then((m) => ({ default: m.WordlistView })),
  { ssr: false, loading: () => <VocabHubSkeleton compact label="Đang tải sổ từ vựng..." /> }
);
const QuizView = dynamic(
  () => import('./QuizView').then((m) => ({ default: m.QuizView })),
  { ssr: false, loading: () => <VocabHubSkeleton compact label="Đang tải trắc nghiệm từ vựng..." /> }
);
const SpellingView = dynamic(
  () => import('./SpellingView').then((m) => ({ default: m.SpellingView })),
  { ssr: false, loading: () => <VocabHubSkeleton compact label="Đang tải luyện chính tả..." /> }
);
const VocabArcadeView = dynamic(
  () => import('./VocabArcadeView').then((m) => ({ default: m.VocabArcadeView })),
  { ssr: false, loading: () => <VocabHubSkeleton compact label="Đang tải trò chơi từ vựng..." /> }
);
const AddWordView = dynamic(
  () => import('./AddWordView').then((m) => ({ default: m.AddWordView })),
  { ssr: false, loading: () => <VocabHubSkeleton compact label="Đang tải khung thêm từ..." /> }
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
      const parsed = parseSpaUrlState(window.location.search);
      if (parsed.vocabSection === 'decks') {
        return true;
      }
    }
    return false;
  });
  const [lastPracticeMode, setLastPracticeMode] = useState<PracticeSubMode>('quiz');

  React.useEffect(() => {
    try {
      const pending = window.sessionStorage.getItem('wn_vocab_initial_section');
      if (pending) {
        window.sessionStorage.removeItem('wn_vocab_initial_section');
        if (pending === 'decks') {
          const curTab = useWordNestStore.getState().activeTab;
          const targetTab = isVocabHubTab(curTab) ? curTab : 'flashcard';
          syncBrowserUrl({ tab: targetTab, vocabSection: 'decks' }, { replace: true });
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Sync decksOpen on Browser Back/Forward (`popstate`, T3-04)
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const parsed = parseSpaUrlState(window.location.search);
      setDecksOpen(parsed.vocabSection === 'decks');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Allow external triggers (e.g. EmptyVocabState / Daily Missions) to jump directly into the Deck Library
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOpenDecks = () => {
      setDecksOpen(true);
      const curTab = useWordNestStore.getState().activeTab;
      const targetTab: NavTab = isVocabHubTab(curTab) ? curTab : 'flashcard';
      if (curTab !== targetTab) {
        setActiveTab(targetTab);
      }
      syncBrowserUrl({ tab: targetTab, vocabSection: 'decks' });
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
      syncBrowserUrl({ tab: activeTab, vocabSection: 'decks' });
      return;
    }
    setDecksOpen(false);
    const targetTab: NavTab =
      sec === 'review'
        ? 'flashcard'
        : sec === 'wordlist'
          ? 'wordlist'
          : sec === 'add'
            ? 'add'
            : effectivePracticeMode;
    syncBrowserUrl({ tab: targetTab, vocabSection: null }, { replace: targetTab !== activeTab });
    if (targetTab !== activeTab) {
      setActiveTab(targetTab);
    }
  };

  const selectPracticeMode = (mode: PracticeSubMode) => {
    setDecksOpen(false);
    setLastPracticeMode(mode);
    syncBrowserUrl({ tab: mode, vocabSection: null }, { replace: mode !== activeTab });
    if (mode !== activeTab) {
      setActiveTab(mode);
    }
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
    <div className="space-y-4 sm:space-y-5" data-testid="vocab-hub-view">
      {/* ═══ UNIFIED VOCABULARY HUB HEADER (Matches HomeView & ExamView rhythm) ═══ */}
      <header className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
          <div className="space-y-0.5">
            <h1 className="font-serif-display text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight">
              Từ vựng
            </h1>
            <p className="text-xs sm:text-[13px]" style={{ color: 'var(--text2)' }}>
              {words.length === 0
                ? 'Chọn bộ từ theo chủ đề hoặc thêm từ mới — hệ thống tự nhắc ôn đúng lúc sắp quên.'
                : `${words.length} từ trong sổ · ${dueCount} thẻ đến lịch ôn thông minh hôm nay`}
            </p>
          </div>

          <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2">
            {words.length > 0 && (
              <button
                type="button"
                data-testid="btn-vocab-quick-8"
                onClick={() => {
                  try {
                    window.sessionStorage.setItem('wn_flashcard_quick_8', '1');
                  } catch {
                    // ignore
                  }
                  selectSection('review');
                  window.dispatchEvent(new CustomEvent('wordnest:flashcard-quick-8'));
                }}
                className="min-h-[38px] sm:min-h-0 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11.5px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-all border shrink-0 hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border2)',
                  color: 'var(--accent-text)',
                }}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Ôn 8 thẻ</span>
                <span className="hidden sm:inline">Ôn nhanh 2p (8 thẻ)</span>
              </button>
            )}
            <button
              type="button"
              data-testid="btn-vocab-arcade-shortcut"
              onClick={() => selectPracticeMode('game')}
              className="min-h-[38px] sm:min-h-0 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11.5px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-all border shrink-0 hover:opacity-90 whitespace-nowrap"
              style={{
                backgroundColor: activeTab === 'game' ? 'var(--accent)' : 'var(--card)',
                borderColor: activeTab === 'game' ? 'var(--accent)' : 'var(--border)',
                color: activeTab === 'game' ? '#fff' : 'var(--text2)',
              }}
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">6 Game</span>
              <span className="hidden sm:inline">6 Trò chơi</span>
            </button>
            <button
              type="button"
              data-testid="vocab-hub-add-btn"
              onClick={() => selectSection('add')}
              className={`min-h-[38px] sm:min-h-0 px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11.5px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-all border shrink-0 whitespace-nowrap ${
                words.length === 0 ? 'col-span-2 sm:col-span-1' : ''
              }`}
              style={{
                backgroundColor: currentSection === 'add' ? 'var(--accent)' : 'var(--card)',
                borderColor: currentSection === 'add' ? 'var(--accent)' : 'var(--border2)',
                color: currentSection === 'add' ? '#fff' : 'var(--text)',
              }}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Thêm từ</span>
              <span className="hidden sm:inline">Thêm từ mới</span>
            </button>
          </div>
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

      {/* ═══ ACTIVE SUB-VIEW CONTENT (Per-sub-tab ErrorBoundary auto-resets on tab switch) ═══ */}
      <div>
        <ErrorBoundary
          key={currentSection === 'decks' ? 'vocab-decks' : `vocab-${activeTab}`}
          onGoHome={() => {
            setDecksOpen(false);
            setActiveTab('home');
          }}
        >
          {currentSection === 'review' && <FlashcardView />}
          {currentSection === 'decks' && (
            <VocabDeckLibrary onStartReview={() => selectSection('review')} />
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
        </ErrorBoundary>
      </div>
    </div>
  );
}
