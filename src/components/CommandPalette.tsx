'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Brain,
  GraduationCap,
  Headphones,
  Home,
  Layers,
  Moon,
  PenLine,
  PlusCircle,
  Rocket,
  Search,
  Sparkles,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { CURATED_LESSONS_META } from '@/lib/curated-lessons-meta';
import { getLessonSegmentCount } from '@/lib/lesson-loader';
import { speakEnglish } from '@/lib/speech';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import { NavTab } from '@/types/wordnest';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onLookupWord: (word: string) => void;
}

interface PaletteEntry {
  id: string;
  group: 'action' | 'lesson' | 'word' | 'lookup';
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  pronounceText?: string;
  onSelect: () => void;
}

export function CommandPalette({ open, onClose, onLookupWord }: CommandPaletteProps) {
  const words = useWordNestStore((s) => s.words);
  const customLessons = useWordNestStore((s) => s.customLessons);
  const theme = useWordNestStore((s) => s.theme);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const openDictationLesson = useWordNestStore((s) => s.openDictationLesson);
  const toggleTheme = useWordNestStore((s) => s.toggleTheme);

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const handleClose = React.useCallback(() => {
    setQuery('');
    setSelectedIdx(0);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteEntry[] = [];

    const navActions: Array<{ id: NavTab; title: string; subtitle: string; icon: React.ReactNode }> = [
      { id: 'home', title: 'Trang chủ', subtitle: 'Tổng quan mục tiêu & bài nghe hôm nay', icon: <Home className="w-4 h-4" /> },
      { id: 'dictation', title: 'Nghe YouTube (DOL Studio)', subtitle: 'Thư viện video & dán link bất kỳ', icon: <Headphones className="w-4 h-4" /> },
      { id: 'exam', title: 'Luyện Đề IELTS & TOEIC (Giáo viên AI)', subtitle: 'Phòng thi chuẩn kèm gia sư Gemini AI 1-1', icon: <GraduationCap className="w-4 h-4" /> },
      { id: 'flashcard', title: 'Flashcard SRS', subtitle: 'Ôn thẻ đến hạn theo thuật toán FSRS v5', icon: <Layers className="w-4 h-4" /> },
      { id: 'quiz', title: 'Quiz Trắc Nghiệm', subtitle: 'Kiểm tra nhanh 4 đáp án', icon: <Brain className="w-4 h-4" /> },
      { id: 'spelling', title: 'Luyện Chính Tả', subtitle: 'Nghe phát âm & gõ từ điền khuyết', icon: <PenLine className="w-4 h-4" /> },
      { id: 'game', title: 'Đấu Trường Game Từ Vựng (6 Game)', subtitle: 'Wordle, Match Rush 60s, Xếp Chữ, Đấu Trùm RPG, Gỡ Bom & Không Chiến', icon: <Rocket className="w-4 h-4" /> },
      { id: 'wordlist', title: 'Từ Điển Cá Nhân', subtitle: `Quản lý ${words.length} từ & thư mục`, icon: <BookOpen className="w-4 h-4" /> },
      { id: 'add', title: 'Thêm Từ Mới', subtitle: 'Tra tự động IPA + nghĩa hoặc nhập hàng loạt', icon: <PlusCircle className="w-4 h-4" /> },
      { id: 'progress', title: 'Tiến Độ & Đồng Bộ', subtitle: 'Heatmap 20 tuần, sao lưu & Supabase Sync', icon: <BarChart3 className="w-4 h-4" /> },
    ];

    // 1. Direct lookup suggestion if user typed an English-looking query
    if (q && /^[a-zA-Z][a-zA-Z\s'-]{1,40}$/.test(query.trim())) {
      const clean = query.trim();
      list.push({
        id: `lookup:${clean}`,
        group: 'lookup',
        title: `Tra từ điển & lưu "${clean}"`,
        subtitle: 'Mở khung tra IPA, phát âm bản ngữ và nghĩa tiếng Việt ngay',
        icon: <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />,
        onSelect: () => {
          handleClose();
          onLookupWord(clean);
        },
      });
    }

    // 2. Matching vocabulary words
    if (q) {
      const matchedWords = words
        .filter(
          (w) =>
            w.word.toLowerCase().includes(q) ||
            w.meaning.toLowerCase().includes(q) ||
            (w.example && w.example.toLowerCase().includes(q))
        )
        .slice(0, 8);

      for (const w of matchedWords) {
        list.push({
          id: `word:${w.id}`,
          group: 'word',
          title: w.phonetic ? `${w.word}  ${w.phonetic}` : w.word,
          subtitle: w.meaning,
          icon: <BookOpen className="w-4 h-4" style={{ color: 'var(--green-text)' }} />,
          pronounceText: w.word,
          onSelect: () => {
            handleClose();
            onLookupWord(w.word);
          },
        });
      }
    }

    // 3. Matching YouTube lessons
    const allLessons = [...customLessons, ...CURATED_LESSONS_META];
    const matchedLessons = (
      q
        ? allLessons.filter(
            (l) =>
              l.title.toLowerCase().includes(q) ||
              l.channel.toLowerCase().includes(q) ||
              (l.description && l.description.toLowerCase().includes(q))
          )
        : allLessons.slice(0, 4)
    ).slice(0, 6);

    for (const lesson of matchedLessons) {
      list.push({
        id: `lesson:${lesson.id}`,
        group: 'lesson',
        title: lesson.title,
        subtitle: `${lesson.channel} · ${getLessonSegmentCount(lesson)} câu`,
        icon: <Headphones className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />,
        onSelect: () => {
          openDictationLesson(lesson.id);
          handleClose();
        },
      });
    }

    // 4. Matching navigation / quick actions
    for (const act of navActions) {
      if (
        !q ||
        act.title.toLowerCase().includes(q) ||
        act.subtitle.toLowerCase().includes(q)
      ) {
        list.push({
          id: `nav:${act.id}`,
          group: 'action',
          title: act.title,
          subtitle: act.subtitle,
          icon: act.icon,
          onSelect: () => {
            setActiveTab(act.id);
            handleClose();
          },
        });
      }
    }

    if (!q || 'dark light tối sáng giao diện theme'.includes(q)) {
      list.push({
        id: 'action:theme',
        group: 'action',
        title: theme === 'light' ? 'Chuyển sang giao diện Tối (Dark Mode)' : 'Chuyển sang giao diện Sáng (Light Mode)',
        subtitle: 'Đổi tông màu Warm Academia',
        icon: theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />,
        onSelect: () => {
          toggleTheme();
          handleClose();
        },
      });
    }

    return list;
  }, [query, words, customLessons, theme, handleClose, onLookupWord, openDictationLesson, setActiveTab, toggleTheme]);

  const safeIdx = entries.length > 0 ? Math.min(selectedIdx, entries.length - 1) : 0;

  // Scroll highlighted option into view when navigating with keyboard
  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(`[data-palette-idx="${safeIdx}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [open, safeIdx]);

  // Capture Escape / navigation keys even if focus leaves the input (e.g. speaker button)
  useEffect(() => {
    if (!open) return;
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIdx(Math.min(Math.max(0, entries.length - 1), safeIdx + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIdx(Math.max(0, safeIdx - 1));
      } else if (e.key === 'Enter' && entries[safeIdx]) {
        const target = e.target as HTMLElement | null;
        if (target instanceof HTMLButtonElement) return;
        e.preventDefault();
        e.stopPropagation();
        entries[safeIdx].onSelect();
      }
    };
    window.addEventListener('keydown', onWindowKeyDown, true);
    return () => window.removeEventListener('keydown', onWindowKeyDown, true);
  }, [open, handleClose, entries, safeIdx]);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(open, dialogRef);

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 px-4 py-3.5 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={entries.length > 0}
            aria-controls="wordnest-palette-list"
            aria-activedescendant={entries[safeIdx] ? `wordnest-palette-opt-${safeIdx}` : undefined}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            placeholder="Tìm từ vựng, mở nhanh video YouTube, tra từ mới hoặc chuyển mục..."
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--text)' }}
          />
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-lg cursor-pointer"
            style={{ color: 'var(--text3)' }}
            aria-label="Đóng tìm kiếm nhanh"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          id="wordnest-palette-list"
          ref={listRef}
          role="listbox"
          className="max-h-[60vh] overflow-y-auto p-2 space-y-0.5"
        >
          {entries.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--text3)' }}>
              Không tìm thấy kết quả phù hợp cho &ldquo;{query}&rdquo;.
            </div>
          ) : (
            entries.map((item, idx) => {
              const active = idx === safeIdx;
              return (
                <div
                  key={item.id}
                  id={`wordnest-palette-opt-${idx}`}
                  role="option"
                  aria-selected={active}
                  data-palette-idx={idx}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={item.onSelect}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <div className="shrink-0" style={{ color: 'var(--text2)' }}>
                    {item.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div className="text-xs truncate" style={{ color: 'var(--text3)' }}>
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  {item.pronounceText && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakEnglish(item.pronounceText!);
                      }}
                      className="p-1.5 rounded-lg border shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        color: 'var(--accent-text)',
                      }}
                      aria-label="Phát âm"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div
          className="px-4 py-2 border-t flex items-center justify-between text-[11px]"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg2)',
            color: 'var(--text3)',
          }}
        >
          <span>↑↓ di chuyển · Enter mở · Esc đóng</span>
          <span className="font-mono">Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
}
