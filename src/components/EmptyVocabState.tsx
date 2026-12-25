'use client';

import React from 'react';
import { BookOpen, PlusCircle, Sparkles } from 'lucide-react';
import { useWordNestStore } from '@/store/useWordNestStore';

interface EmptyVocabStateProps {
  title?: string;
  description?: string;
  compact?: boolean;
}

export function EmptyVocabState({
  title = 'Sổ từ của bạn đang sẵn sàng bắt đầu',
  description = 'Chọn nhanh một bộ từ vựng theo trình độ (Giao tiếp, TOEIC, IELTS) hoặc thêm từ đầu tiên bạn vừa gặp khi làm đề.',
  compact = false,
}: EmptyVocabStateProps) {
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);

  const handleOpenStarterPacks = () => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('wn_vocab_initial_section', 'decks');
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new CustomEvent('wordnest:open-vocab-decks'));
    }
    setActiveTab('flashcard');
  };

  return (
    <div
      data-testid="empty-vocab-state"
      className={`bg-warm-card rounded-3xl text-center flex flex-col items-center justify-center ${
        compact ? 'p-7 space-y-3' : 'p-10 sm:p-12 space-y-4'
      }`}
    >
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center border"
        style={{
          backgroundColor: 'var(--accent-soft)',
          borderColor: 'var(--border)',
          color: 'var(--accent-text)',
        }}
      >
        <BookOpen className="w-5 h-5" />
      </div>

      <div className="space-y-1.5 max-w-md">
        <h2 className="font-serif-display text-lg sm:text-xl font-semibold" style={{ color: 'var(--text)' }}>
          {title}
        </h2>
        <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
          {description}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          type="button"
          data-testid="empty-vocab-starter-btn"
          onClick={handleOpenStarterPacks}
          className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-92 shadow-xs"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Sparkles className="w-4 h-4" />
          <span>Chọn bộ từ khởi đầu</span>
        </button>

        <button
          type="button"
          data-testid="empty-vocab-add-btn"
          onClick={() => setActiveTab('add')}
          className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-2 cursor-pointer transition-colors hover:opacity-85"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--border2)',
            color: 'var(--text)',
          }}
        >
          <PlusCircle className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          <span>Tự thêm từ mới</span>
        </button>
      </div>
    </div>
  );
}
