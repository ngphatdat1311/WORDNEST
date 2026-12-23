'use client';

import React, { useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Download,
  GraduationCap,
  Play,
  Timer,
} from 'lucide-react';
import type { ExamAttemptSummary, ExamPaper } from '@/types/exam';

interface BookGroupCard {
  key: string;
  groupName: string | undefined;
  tests: ExamPaper[];
}

interface ExamRoadmapMindMapProps {
  bookCards: BookGroupCard[];
  savedExamIds: string[];
  examHistory: ExamAttemptSummary[];
  onToggleSave: (bookKey: string, label: string) => void;
  onStartExam: (paper: ExamPaper, mode: 'tutor' | 'mock') => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

interface RoadmapTier {
  id: string;
  track: 'toeic_lr' | 'ielts_academic';
  step: string;
  title: string;
  targetBand: string;
  color: string;
  advice: string;
  books: BookGroupCard[];
}

function classifyBookTier(book: BookGroupCard): string {
  const sample = book.tests[0];
  const id = (sample?.id || '').toLowerCase();
  const title = `${book.groupName || ''} ${sample?.title || ''}`.toLowerCase();

  if (sample?.track === 'ielts_academic') {
    if (id.includes('foundation')) return 'ielts-1';
    if (id.includes('65-75') || id.includes('mindset-3')) return 'ielts-3';
    return 'ielts-2';
  }

  // TOEIC progressive difficulty tiers
  if (id.includes('550') || id.includes('2019') || id.includes('2020')) return 'toeic-1';
  if (
    id.includes('650') ||
    id.includes('750') ||
    id.includes('2021') ||
    id.includes('2022') ||
    id.includes('vol1') ||
    id.includes('vol2')
  ) {
    return 'toeic-2';
  }
  if (id.includes('2024') || id.includes('850') || id.includes('1000-2')) return 'toeic-3';
  if (
    id.includes('2026') ||
    id.includes('950') ||
    id.includes('vol3') ||
    id.includes('hackers') ||
    title.includes('950')
  ) {
    return 'toeic-4';
  }
  return 'toeic-2';
}

function escapeXml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function ExamRoadmapMindMap({
  bookCards,
  savedExamIds,
  examHistory,
  onToggleSave,
  onStartExam,
  onToast,
}: ExamRoadmapMindMapProps) {
  const [trackView, setTrackView] = useState<'toeic_lr' | 'ielts_academic'>('toeic_lr');
  const [selectedBookKey, setSelectedBookKey] = useState<string | null>(null);

  const tiers = useMemo<RoadmapTier[]>(() => {
    const definitions: Array<Omit<RoadmapTier, 'books'>> = [
      {
        id: 'toeic-1',
        track: 'toeic_lr',
        step: 'Chặng 1',
        title: 'Nền tảng & Làm quen cấu trúc',
        targetBand: '300 → 550+',
        color: '#15803D',
        advice: 'Luyện phản xạ nghe cơ bản và nắm chắc Part 5–6 bằng bộ ETS 2019–2020 & YBM 550.',
      },
      {
        id: 'toeic-2',
        track: 'toeic_lr',
        step: 'Chặng 2',
        title: 'Tăng tốc tốc độ & Từ vựng bẫy',
        targetBand: '550 → 750+',
        color: '#1D4ED8',
        advice: 'Nâng tốc độ đọc Part 7 và làm quen paraphrase thực tế với ETS 2021–2022 & YBM Vol 1–2.',
      },
      {
        id: 'toeic-3',
        track: 'toeic_lr',
        step: 'Chặng 3',
        title: 'Bứt phá chuẩn đề thi thật',
        targetBand: '750 → 850+',
        color: '#9333EA',
        advice: 'Cày sát đề thật ETS 2024 (đủ 10 đề RC + LC), Sinagong 850 & Hackers Book 2.',
      },
      {
        id: 'toeic-4',
        track: 'toeic_lr',
        step: 'Chặng 4',
        title: 'Chinh phục đỉnh cao & Đề khó',
        targetBand: '850 → 950+',
        color: '#B45309',
        advice: 'Rèn độ chính xác dưới áp lực cao với ETS 2026, Hackers 2023–2025/Book 3, YBM Vol 3 & Sinagong 950.',
      },
      {
        id: 'ielts-1',
        track: 'ielts_academic',
        step: 'Chặng 1',
        title: 'Xây nền Academic cơ bản',
        targetBand: 'Band 4.0 → 5.0',
        color: '#15803D',
        advice: 'Làm quen dạng bài Listening & Reading học thuật với Cambridge Mindset Foundation.',
      },
      {
        id: 'ielts-2',
        track: 'ielts_academic',
        step: 'Chặng 2',
        title: 'Vững chiến thuật từng dạng bài',
        targetBand: 'Band 5.0 → 6.5',
        color: '#1D4ED8',
        advice: 'Luyện chuyên sâu T/F/NG, Matching Headings & Multiple Choice với Mindset 1–2 & Complete IELTS 5.0–6.5.',
      },
      {
        id: 'ielts-3',
        track: 'ielts_academic',
        step: 'Chặng 3',
        title: 'Tăng tốc Band cao học thuật',
        targetBand: 'Band 6.5 → 7.5+',
        color: '#9333EA',
        advice: 'Xử lý đoạn đọc chuyên sâu & suy luận nâng cao với Mindset 3 & Complete IELTS 6.5–7.5.',
      },
    ];

    return definitions
      .filter((d) => d.track === trackView)
      .map((def) => ({
        ...def,
        books: bookCards.filter((b) => classifyBookTier(b) === def.id),
      }))
      .filter((t) => t.books.length > 0);
  }, [bookCards, trackView]);

  const selectedBook = useMemo(() => {
    for (const t of tiers) {
      const found = t.books.find((b) => b.key === selectedBookKey);
      if (found) return found;
    }
    return tiers[0]?.books[0] || null;
  }, [tiers, selectedBookKey]);

  const handleExportRoadmapSvg = () => {
    const width = 980;
    let y = 90;
    const chunks: string[] = [];
    for (const tier of tiers) {
      const startY = y;
      const boxH = Math.max(66, Math.ceil(tier.books.length / 2) * 38 + 26);
      chunks.push(
        `<rect x="44" y="${startY}" width="240" height="${boxH}" rx="14" fill="${tier.color}"/>`,
        `<text x="62" y="${startY + 26}" font-size="12" font-weight="700" fill="rgba(255,255,255,0.85)">${escapeXml(tier.step)} · ${escapeXml(tier.targetBand)}</text>`,
        `<text x="62" y="${startY + 46}" font-size="14" font-weight="700" fill="#FFFFFF">${escapeXml(tier.title)}</text>`
      );
      tier.books.forEach((b, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = 340 + col * 305;
        const by = startY + 8 + row * 38;
        const midX = 312;
        const title = (b.groupName || b.tests[0].title).slice(0, 34);
        chunks.push(
          `<path d="M 284 ${startY + boxH / 2} C ${midX} ${startY + boxH / 2}, ${midX} ${by + 15}, ${bx} ${by + 15}" fill="none" stroke="${tier.color}" stroke-width="1.6" stroke-opacity="0.45"/>`,
          `<rect x="${bx}" y="${by}" width="290" height="30" rx="9" fill="#FFFFFF" stroke="#E5DEC9"/>`,
          `<text x="${bx + 12}" y="${by + 19}" font-size="12" font-weight="600" fill="#29221A">${escapeXml(title)}</text>`
        );
      });
      y += boxH + 24;
    }
    const height = y + 20;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#FAF6EE">
<rect width="100%" height="100%" fill="#FAF6EE"/>
<text x="44" y="42" font-size="22" font-weight="700" fill="#29221A">WordNest — Lộ Trình Luyện Đề ${trackView === 'toeic_lr' ? 'TOEIC (300 → 950+)' : 'IELTS Academic (4.0 → 7.5+)'}</text>
<text x="44" y="64" font-size="12.5" fill="#6E655A">Đi theo thứ tự từng chặng để tối ưu điểm số nhanh nhất</text>
${chunks.join('\n')}
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordnest-roadmap-${trackView}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Đã xuất sơ đồ lộ trình luyện đề (SVG)!', 'success');
  };

  return (
    <div data-testid="exam-roadmap-mindmap" className="space-y-4">
      {/* Header & Track Switcher */}
      <div
        className="rounded-2xl border p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setTrackView('toeic_lr')}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor: trackView === 'toeic_lr' ? 'var(--accent)' : 'var(--bg)',
              borderColor: trackView === 'toeic_lr' ? 'var(--accent)' : 'var(--border)',
              color: trackView === 'toeic_lr' ? '#fff' : 'var(--text2)',
            }}
          >
            Lộ trình TOEIC (300 → 950+)
          </button>
          <button
            type="button"
            onClick={() => setTrackView('ielts_academic')}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor: trackView === 'ielts_academic' ? 'var(--accent)' : 'var(--bg)',
              borderColor: trackView === 'ielts_academic' ? 'var(--accent)' : 'var(--border)',
              color: trackView === 'ielts_academic' ? '#fff' : 'var(--text2)',
            }}
          >
            Lộ trình IELTS (4.0 → 7.5+)
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportRoadmapSvg}
          className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <Download className="w-3.5 h-3.5" />
          Xuất sơ đồ (SVG)
        </button>
      </div>

      {/* Selected Book Quick Action Dock */}
      {selectedBook && (
        <div
          className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--accent)' }}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {selectedBook.tests[0].badge}
              </span>
              <span className="text-[11px]" style={{ color: 'var(--text3)' }}>
                {selectedBook.tests.length > 1
                  ? `${selectedBook.tests.length} đề`
                  : `${selectedBook.tests[0].durationMin} phút · ${selectedBook.tests[0].questions.length} câu`}
              </span>
            </div>
            <h3 className="font-semibold text-sm sm:text-base truncate">
              {selectedBook.groupName || selectedBook.tests[0].title}
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() =>
                onToggleSave(
                  selectedBook.key,
                  selectedBook.groupName || selectedBook.tests[0].title
                )
              }
              className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: savedExamIds.includes(selectedBook.key)
                  ? 'var(--accent-soft)'
                  : 'var(--bg)',
                borderColor: savedExamIds.includes(selectedBook.key)
                  ? 'var(--accent)'
                  : 'var(--border)',
                color: savedExamIds.includes(selectedBook.key)
                  ? 'var(--accent)'
                  : 'var(--text)',
              }}
            >
              {savedExamIds.includes(selectedBook.key) ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" /> Đã lưu Của tôi
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" /> Lưu vào Của tôi
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onStartExam(selectedBook.tests[0], 'tutor')}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Học kèm AI
            </button>
            <button
              type="button"
              onClick={() => onStartExam(selectedBook.tests[0], 'mock')}
              className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <Timer className="w-3.5 h-3.5" />
              Thi thử
            </button>
          </div>
        </div>
      )}

      {/* Progressive Tier-by-Tier Visual Mind Map Tree */}
      <div className="relative space-y-4">
        {tiers.map((tier, idx) => {
          const completedInTier = tier.books.filter((b) =>
            b.tests.some((t) => examHistory.some((h) => h.examId === t.id))
          ).length;
          return (
            <div
              key={tier.id}
              className="rounded-2xl border p-4 sm:p-5 relative overflow-hidden"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              {/* Left accent spine */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-1.5"
                style={{ backgroundColor: tier.color }}
              />

              <div className="pl-2.5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: tier.color }}
                      >
                        {tier.step} · {tier.targetBand}
                      </span>
                      <span className="text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
                        {completedInTier}/{tier.books.length} bộ đã luyện
                      </span>
                    </div>
                    <h3 className="font-serif-display text-base sm:text-lg font-bold mt-1">
                      {tier.title}
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                      {tier.advice}
                    </p>
                  </div>
                  {idx < tiers.length - 1 && (
                    <span
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-full border hidden sm:inline-flex items-center gap-1"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text3)' }}
                    >
                      <Play className="w-3 h-3" /> Tiếp theo → Chặng {idx + 2}
                    </span>
                  )}
                </div>

                {/* Branch Leaves (Clickable Book Nodes) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {tier.books.map((book) => {
                    const sample = book.tests[0];
                    const isSelected = selectedBook?.key === book.key;
                    const isSaved = savedExamIds.includes(book.key);
                    const attempt = examHistory.find((h) =>
                      book.tests.some((t) => t.id === h.examId)
                    );
                    const hasKey = book.tests.some((t) =>
                      t.questions.some((q) => q.hasAnswerKey !== false && Boolean(q.correctAnswer))
                    );

                    return (
                      <button
                        key={book.key}
                        type="button"
                        onClick={() => setSelectedBookKey(book.key)}
                        className="text-left rounded-xl border p-3 transition-all cursor-pointer hover:shadow-xs space-y-1.5"
                        style={{
                          backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: isSelected ? tier.color : 'var(--border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold" style={{ color: 'var(--accent-text)' }}>
                            {sample.skill === 'listening' ? '🎧 Listening' : '📖 Reading'}
                            {book.tests.length > 1 ? ` · ${book.tests.length} đề` : ''}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {isSaved && (
                              <BookmarkCheck className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                            )}
                            {attempt ? (
                              <span
                                className="text-[10px] font-bold px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5"
                                style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                              >
                                <Award className="w-2.5 h-2.5" />
                                {attempt.scoreLabel}
                              </span>
                            ) : hasKey ? (
                              <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--green-text)' }} />
                            ) : null}
                          </div>
                        </div>
                        <div className="text-xs font-semibold leading-snug line-clamp-2">
                          {book.groupName || sample.title}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
