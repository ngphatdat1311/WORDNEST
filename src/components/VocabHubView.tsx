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
import { Button, PageHeader, PageTabs, type PageTabItem } from '@/components/ui';
import { parseSpaUrlState, syncBrowserUrl } from '@/lib/spa-url-state';
import { isSrsDue } from '@/lib/srs';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { NavTab } from '@/types/wordnest';
import { ErrorBoundary } from './ErrorBoundary';
import { VocabHubSkeleton } from './LoadingSkeleton';

const VocabDeckLibrary = dynamic(
  () => import('./VocabDeckLibrary').then((m) => ({ default: m.VocabDeckLibrary })),
  { ssr: false, loading: () => <VocabHubSkeleton compact label="Đang tải kho chủ đề từ vựng..." /> }
);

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

  const hubTabs: PageTabItem<Exclude<VocabSection, 'add'>>[] = (
    [
      {
        id: 'review' as const,
        label: 'Ôn hôm nay',
        shortLabel: 'Ôn thẻ',
        icon: Layers,
        badge: dueCount > 0 ? String(dueCount) : undefined,
      },
      {
        id: 'decks' as const,
        label: 'Bộ từ có sẵn',
        shortLabel: 'Bộ sẵn',
        icon: BookMarked,
      },
      {
        id: 'wordlist' as const,
        label: 'Sổ từ của tôi',
        shortLabel: 'Sổ từ',
        icon: BookOpen,
        badge: words.length > 0 ? String(words.length) : undefined,
      },
      {
        id: 'practice' as const,
        label: 'Luyện nhanh',
        shortLabel: 'Luyện',
        icon: Brain,
      },
    ] as const
  ).map((tab) => ({
    ...tab,
    testId: `vocab-hub-tab-${tab.id}`,
  }));

  return (
    <div className="space-y-4 sm:space-y-5" data-testid="vocab-hub-view">
      {/* ═══ UNIFIED VOCABULARY HUB HEADER (PageHeader + PageTabs) ═══ */}
      <PageHeader
        title="Từ vựng"
        subtitle={
          words.length === 0
            ? 'Chọn bộ từ theo chủ đề hoặc thêm từ mới — hệ thống tự nhắc ôn đúng lúc sắp quên.'
            : `${words.length} từ trong sổ · ${dueCount} thẻ đến lịch ôn thông minh hôm nay`
        }
        actions={
          <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2">
            {words.length > 0 && (
              <Button
                variant="soft"
                size="md"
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
                leftIcon={<Layers className="w-3.5 h-3.5 shrink-0" />}
                className="px-2 sm:px-3 text-[11.5px] sm:text-xs"
              >
                <span className="sm:hidden">Ôn 8 thẻ</span>
                <span className="hidden sm:inline">Ôn nhanh 2p (8 thẻ)</span>
              </Button>
            )}
            <Button
              variant={activeTab === 'game' ? 'primary' : 'secondary'}
              size="md"
              data-testid="btn-vocab-arcade-shortcut"
              onClick={() => selectPracticeMode('game')}
              leftIcon={<Gamepad2 className="w-3.5 h-3.5 shrink-0" />}
              className="px-2 sm:px-3 text-[11.5px] sm:text-xs"
            >
              <span className="sm:hidden">6 Game</span>
              <span className="hidden sm:inline">6 Trò chơi</span>
            </Button>
            <Button
              variant={currentSection === 'add' ? 'primary' : 'secondary'}
              size="md"
              data-testid="vocab-hub-add-btn"
              onClick={() => selectSection('add')}
              leftIcon={<Plus className="w-3.5 h-3.5 shrink-0" />}
              className={`px-2 sm:px-3.5 text-[11.5px] sm:text-xs ${
                words.length === 0 ? 'col-span-2 sm:col-span-1' : ''
              }`}
              style={
                currentSection === 'add'
                  ? undefined
                  : { borderColor: 'var(--border2)', color: 'var(--text)' }
              }
            >
              <span className="sm:hidden">Thêm từ</span>
              <span className="hidden sm:inline">Thêm từ mới</span>
            </Button>
          </div>
        }
      >
        <PageTabs
          tabs={hubTabs}
          activeId={currentSection === 'add' ? null : currentSection}
          onSelect={(id) => selectSection(id)}
          ariaLabel="Phân khu từ vựng"
          mobileLayout="grid-mobile"
        />
      </PageHeader>

      {/* ═══ QUICK PRACTICE SUB-MODE STRIP (Quiz / Spelling / Arcade) ═══ */}
      {currentSection === 'practice' && (
        <div
          className={`p-1 rounded-2xl border grid grid-cols-3 gap-1 max-w-md ${
            effectivePracticeMode !== 'game' ? 'mx-auto' : ''
          }`}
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
