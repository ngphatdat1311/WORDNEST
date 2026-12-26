'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  GraduationCap,
  Lock,
  Timer,
} from 'lucide-react';
import { XMindCanvas } from '@/components/mindmap/XMindCanvas';
import { isCustomExamPaper } from '@/lib/exam-catalog';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { canAccessExam, type EffectivePlanTier } from '@/lib/plan-entitlements';
import type { PositionedXMindNode, XMindNodeInput } from '@/lib/xmind-layout';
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
  activePlanTier: EffectivePlanTier;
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

  if (sample?.targetLevel === '450-550' || id.includes('450') || id.includes('550') || id.includes('2019') || id.includes('2020')) return 'toeic-1';
  if (
    sample?.targetLevel === '600-700' ||
    id.includes('600') ||
    id.includes('650') ||
    id.includes('2021') ||
    id.includes('2022') ||
    id.includes('vol1') ||
    id.includes('vol2')
  ) {
    return 'toeic-2';
  }
  if (sample?.targetLevel === '750-850' || id.includes('750') || id.includes('2024') || id.includes('850') || id.includes('1000-2')) return 'toeic-3';
  if (
    sample?.targetLevel === '850-990' ||
    id.includes('900') ||
    id.includes('2026') ||
    id.includes('950') ||
    id.includes('vol3') ||
    title.includes('950')
  ) {
    return 'toeic-4';
  }
  return 'toeic-1';
}

export function ExamRoadmapMindMap({
  bookCards,
  savedExamIds,
  examHistory,
  activePlanTier,
  onToggleSave,
  onStartExam,
  onToast,
}: ExamRoadmapMindMapProps) {
  const [trackView, setTrackView] = useState<'toeic_lr' | 'ielts_academic'>('toeic_lr');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedTestIdx, setSelectedTestIdx] = useState(0);

  const savedSet = useMemo(() => new Set(savedExamIds), [savedExamIds]);
  const completedExamIds = useMemo(
    () => new Set(examHistory.map((h) => h.examId)),
    [examHistory]
  );

  const tiers = useMemo<RoadmapTier[]>(() => {
    const definitions: Array<Omit<RoadmapTier, 'books'>> = [
      {
        id: 'toeic-1',
        track: 'toeic_lr',
        step: 'Chặng 1',
        title: 'Nền tảng & Cấu trúc',
        targetBand: '300 → 550+',
        color: '#15803D',
        advice: 'Luyện phản xạ nghe cơ bản và nắm chắc từ vựng văn phòng, ngữ pháp Part 5–6 với Đề Thực Chiến WordNest Level 450–550.',
      },
      {
        id: 'toeic-2',
        track: 'toeic_lr',
        step: 'Chặng 2',
        title: 'Tăng tốc & Từ vựng bẫy',
        targetBand: '550 → 750+',
        color: '#2563EB',
        advice: 'Nâng tốc độ đọc Part 7 và làm quen bẫy đồng âm, paraphrase thực tế với Đề Thực Chiến WordNest Level 600–700.',
      },
      {
        id: 'toeic-3',
        track: 'toeic_lr',
        step: 'Chặng 3',
        title: 'Bứt phá chuẩn thi thật',
        targetBand: '750 → 850+',
        color: '#7C3AED',
        advice: 'Luyện chuyên sâu câu hỏi hàm ý & biểu đồ kết hợp ở Đề Thực Chiến WordNest Level 750–850.',
      },
      {
        id: 'toeic-4',
        track: 'toeic_lr',
        step: 'Chặng 4',
        title: 'Chinh phục đỉnh cao',
        targetBand: '850 → 950+',
        color: '#D97706',
        advice: 'Rèn độ chính xác dưới áp lực thời gian với Đề Thực Chiến WordNest Level 850–990.',
      },
      {
        id: 'ielts-1',
        track: 'ielts_academic',
        step: 'Chặng 1',
        title: 'Nền Academic cơ bản',
        targetBand: 'Band 4.0 → 5.0',
        color: '#15803D',
        advice: 'Làm quen dạng bài Listening & Reading học thuật với bộ Đề Thực Chiến IELTS Nền tảng.',
      },
      {
        id: 'ielts-2',
        track: 'ielts_academic',
        step: 'Chặng 2',
        title: 'Chiến thuật từng dạng',
        targetBand: 'Band 5.0 → 6.5',
        color: '#2563EB',
        advice: 'Luyện chuyên sâu T/F/NG, Matching Headings & Multiple Choice theo chuẩn Đề Thực Chiến WordNest.',
      },
      {
        id: 'ielts-3',
        track: 'ielts_academic',
        step: 'Chặng 3',
        title: 'Tăng tốc Band cao',
        targetBand: 'Band 6.5 → 7.5+',
        color: '#7C3AED',
        advice: 'Xử lý đoạn đọc chuyên sâu & suy luận nâng cao cho mục tiêu IELTS 6.5–7.5+.',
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

  const bookMap = useMemo(() => {
    const m = new Map<string, { book: BookGroupCard; tier: RoadmapTier }>();
    for (const tier of tiers) {
      for (const b of tier.books) {
        m.set(b.key, { book: b, tier });
      }
    }
    return m;
  }, [tiers]);

  const tierMap = useMemo(() => new Map(tiers.map((t) => [t.id, t])), [tiers]);

  const rootNode = useMemo<XMindNodeInput>(() => {
    const totalBooks = tiers.reduce((acc, t) => acc + t.books.length, 0);
    const totalTests = tiers.reduce(
      (acc, t) => acc + t.books.reduce((s, b) => s + b.tests.length, 0),
      0
    );

    return {
      id: `roadmap-root-${trackView}`,
      label: trackView === 'toeic_lr' ? 'Lộ Trình TOEIC' : 'Lộ Trình IELTS',
      sublabel:
        trackView === 'toeic_lr'
          ? `300 → 950+ · ${totalBooks} bộ (${totalTests} đề)`
          : `Band 4.0 → 7.5+ · ${totalBooks} bộ (${totalTests} đề)`,
      color: '#8C6B43',
      children: tiers.map((tier) => ({
        id: `tier:${tier.id}`,
        label: `${tier.step} · ${tier.title}`,
        sublabel: `Mục tiêu ${tier.targetBand}`,
        badge: `${tier.books.length} bộ`,
        color: tier.color,
        meta: { tierId: tier.id },
        children: tier.books.map((book) => {
          const sample = book.tests[0];
          const label = book.groupName || sample.title;
          const isSaved = savedSet.has(book.key);
          const doneCount = book.tests.filter((t) => completedExamIds.has(t.id)).length;
          const hasKeys = book.tests.some((t) =>
            t.questions.some((q) => q.hasAnswerKey !== false && Boolean(q.correctAnswer?.trim()))
          );
          const skillTag = sample.skill === 'listening' ? 'Nghe' : 'Đọc';

          return {
            id: `book:${book.key}`,
            label,
            sublabel: `${skillTag} · ${book.tests.length > 1 ? `${book.tests.length} đề` : `${sample.questions.length} câu`}${
              hasKeys ? ' · Đáp án sách' : ''
            }`,
            badge:
              doneCount > 0
                ? `Đã làm ${doneCount}`
                : isSaved
                  ? 'Của tôi'
                  : undefined,
            badgeTone: doneCount > 0 ? 'green' : isSaved ? 'amber' : 'muted',
            meta: { bookKey: book.key, tierId: tier.id },
          };
        }),
      })),
    };
  }, [tiers, trackView, savedSet, completedExamIds]);

  const handleSelectNode = (node: PositionedXMindNode | null) => {
    setSelectedNodeId(node?.id || null);
    setSelectedTestIdx(0);
  };

  return (
    <XMindCanvas
      testId="exam-roadmap-mindmap"
      root={rootNode}
      defaultLayout="balanced"
      exportFilename={`wordnest-roadmap-${trackView}`}
      selectedNodeId={selectedNodeId}
      onSelectNode={handleSelectNode}
      onToast={onToast}
      toolbarLeft={
        <div
          className="inline-flex rounded-xl p-0.5 border text-xs"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            onClick={() => {
              setTrackView('toeic_lr');
              setSelectedNodeId(null);
            }}
            className="px-3 py-1 rounded-lg font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: trackView === 'toeic_lr' ? 'var(--accent)' : 'transparent',
              color: trackView === 'toeic_lr' ? '#fff' : 'var(--text2)',
            }}
          >
            TOEIC (300 → 950+)
          </button>
          {SHOW_IELTS_TRACK && (
            <button
              type="button"
              onClick={() => {
                setTrackView('ielts_academic');
                setSelectedNodeId(null);
              }}
              className="px-3 py-1 rounded-lg font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: trackView === 'ielts_academic' ? 'var(--accent)' : 'transparent',
                color: trackView === 'ielts_academic' ? '#fff' : 'var(--text2)',
              }}
            >
              IELTS (4.0 → 7.5+)
            </button>
          )}
        </div>
      }
      renderInspector={(node) => {
        const bookKey = typeof node.meta?.bookKey === 'string' ? node.meta.bookKey : null;
        const tierId = typeof node.meta?.tierId === 'string' ? node.meta.tierId : null;

        if (bookKey && bookMap.has(bookKey)) {
          const { book, tier } = bookMap.get(bookKey)!;
          const activeTest = book.tests[selectedTestIdx] || book.tests[0];
          const label = book.groupName || activeTest.title;
          const isSaved = savedSet.has(book.key);
          const isDone = completedExamIds.has(activeTest.id);
          const examAccess = canAccessExam(activePlanTier, activeTest.id, {
            isCustomExam: isCustomExamPaper(activeTest),
          });

          return (
            <div className="pr-6 space-y-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-md text-white"
                  style={{ backgroundColor: tier.color }}
                >
                  {tier.step} · {tier.targetBand}
                </span>
                {isDone && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md"
                    style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Đã hoàn thành
                  </span>
                )}
              </div>

              <div>
                <div className="font-serif-display font-bold text-sm leading-snug">{label}</div>
                <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {tier.advice}
                </p>
              </div>

              {book.tests.length > 1 && (
                <div className="flex items-center gap-1 flex-wrap">
                  {book.tests.slice(0, 10).map((t, idx) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTestIdx(idx)}
                      className="px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer"
                      style={{
                        backgroundColor: selectedTestIdx === idx ? 'var(--accent)' : 'var(--bg)',
                        borderColor: selectedTestIdx === idx ? 'var(--accent)' : 'var(--border)',
                        color: selectedTestIdx === idx ? '#fff' : 'var(--text2)',
                      }}
                    >
                      Test {idx + 1}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                {examAccess.allowed ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartExam(activeTest, 'tutor')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      Học kèm Cô My
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartExam(activeTest, 'mock')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      <Timer className="w-3.5 h-3.5" />
                      Thi thử
                    </button>
                  </>
                ) : (
                  <Link
                    href="/bang-gia"
                    data-testid="roadmap-exam-locked-cta"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-92"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    Mở khóa từ gói Tự Học
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => onToggleSave(book.key, label)}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: isSaved ? 'var(--accent-soft)' : 'var(--bg)',
                    borderColor: isSaved ? 'var(--accent)' : 'var(--border)',
                    color: isSaved ? 'var(--accent-text)' : 'var(--text2)',
                  }}
                  title={isSaved ? 'Bỏ khỏi Của tôi' : 'Lưu vào Của tôi'}
                >
                  {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                </button>
              </div>
              {!examAccess.allowed && (
                <p className="text-[10.5px] leading-snug" style={{ color: 'var(--text3)' }}>
                  Chỉ 149k/năm mở đủ 5 Bộ Đề Thực Chiến &amp; 200/200 lời giải chi tiết.
                </p>
              )}
            </div>
          );
        }

        const tier = tierId ? tierMap.get(tierId) : null;
        if (tier) {
          return (
            <div className="pr-6 space-y-1.5">
              <span
                className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md text-white"
                style={{ backgroundColor: tier.color }}
              >
                {tier.step} · {tier.targetBand}
              </span>
              <div className="font-serif-display font-bold text-sm">{tier.title}</div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                {tier.advice}
              </p>
              <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                Chạm vào từng bộ đề nhánh con trên sơ đồ để lưu hoặc làm bài ngay.
              </div>
            </div>
          );
        }

        return (
          <div className="pr-6 space-y-1">
            <div className="font-serif-display font-bold text-sm">{node.label}</div>
            <p className="text-xs" style={{ color: 'var(--text2)' }}>
              Đi từ Chặng 1 → Chặng 4 theo đúng màu nhánh trên sơ đồ để tăng điểm bền vững nhất.
            </p>
          </div>
        );
      }}
    />
  );
}
