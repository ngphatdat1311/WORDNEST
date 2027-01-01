'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Check,
  CheckCircle2,
  GraduationCap,
  Layers,
  RotateCcw,
  Timer,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { resolveExamWarmupBundle } from '@/lib/exam-warmup-data';
import { getWarmupVocabReadiness } from '@/lib/vocab-deck-catalog';
import { speakEnglish } from '@/lib/speech';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { ExamPaper, ExamVocabItem } from '@/types/exam';

interface WarmupQuizItem {
  vocab: ExamVocabItem;
  options: string[];
  correctIndex: number;
}

function buildWarmupMiniQuiz(items: ExamVocabItem[], roundSeed: number): WarmupQuizItem[] {
  if (items.length < 2) return [];
  const count = Math.min(5, items.length);
  const rotated = items.map((_, i) => items[(i + roundSeed * 3) % items.length]);
  const chosen = rotated.slice(0, count);
  return chosen.map((vocab, idx) => {
    const distractors = items
      .filter((other) => other.word.toLowerCase() !== vocab.word.toLowerCase())
      .sort((a, b) => {
        const ha = ((a.word.charCodeAt(0) + idx * 7 + roundSeed * 13) % 29) - 14;
        const hb = ((b.word.charCodeAt(0) + idx * 7 + roundSeed * 13) % 29) - 14;
        return ha - hb;
      })
      .slice(0, 3)
      .map((d) => d.meaning);
    const allOpts = [vocab.meaning, ...distractors];
    const targetIdx = (idx + roundSeed) % allOpts.length;
    const tmp = allOpts[0];
    allOpts[0] = allOpts[targetIdx];
    allOpts[targetIdx] = tmp;
    return { vocab, options: allOpts, correctIndex: targetIdx };
  });
}

interface ExamWarmupModalProps {
  exam: ExamPaper;
  onClose: () => void;
  /** Optional: when opened from Exam Library / Custom Builder before starting the exam */
  onStartExam?: (exam: ExamPaper, mode: 'tutor' | 'mock') => void;
}

export function ExamWarmupModal({ exam, onClose, onStartExam }: ExamWarmupModalProps) {
  const [tab, setTab] = useState<'vocab' | 'structures' | 'quiz'>('vocab');
  const [savedWordsMap, setSavedWordsMap] = useState<Record<string, boolean>>({});
  const [savedAll, setSavedAll] = useState(false);
  const [quizRound, setQuizRound] = useState(0);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizSecondsLeft, setQuizSecondsLeft] = useState(60);
  const [quizFinished, setQuizFinished] = useState(false);

  const words = useWordNestStore((s) => s.words);
  const addWord = useWordNestStore((s) => s.addWord);
  const bulkAddWords = useWordNestStore((s) => s.bulkAddWords);
  const createFolder = useWordNestStore((s) => s.createFolder);
  const showToast = useWordNestStore((s) => s.showToast);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(true, dialogRef);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const bundle = useMemo(() => resolveExamWarmupBundle(exam), [exam]);

  const quizItems = useMemo(
    () => buildWarmupMiniQuiz(bundle.vocabHighlights, quizRound),
    [bundle.vocabHighlights, quizRound]
  );

  useEffect(() => {
    if (tab !== 'quiz' || quizFinished || quizItems.length === 0) return;
    const timer = window.setInterval(() => {
      setQuizSecondsLeft((prev) => {
        if (prev <= 1) {
          setQuizFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [tab, quizFinished, quizItems.length]);

  const startFreshQuiz = (nextRound?: number) => {
    if (typeof nextRound === 'number') setQuizRound(nextRound);
    setQuizIndex(0);
    setQuizPicked(null);
    setQuizScore(0);
    setQuizSecondsLeft(60);
    setQuizFinished(false);
  };

  const handleAnswerQuiz = (optIdx: number) => {
    if (quizPicked !== null || quizFinished) return;
    const active = quizItems[quizIndex];
    if (!active) return;
    setQuizPicked(optIdx);
    if (optIdx === active.correctIndex) {
      setQuizScore((s) => s + 1);
    }
  };

  const handleNextQuizQuestion = () => {
    if (quizIndex + 1 >= quizItems.length) {
      setQuizFinished(true);
    } else {
      setQuizIndex((i) => i + 1);
      setQuizPicked(null);
    }
  };

  const readiness = useMemo(
    () => getWarmupVocabReadiness(bundle.vocabHighlights, words),
    [bundle.vocabHighlights, words]
  );

  const existingWordSet = useMemo(
    () => new Set(words.map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  const missingVocabCount = Math.max(0, readiness.total - readiness.inBookCount);
  const allAlreadyInBook = readiness.total > 0 && missingVocabCount === 0;

  const handleSaveSingleWord = (item: ExamVocabItem) => {
    const key = item.word.trim().toLowerCase();
    if (savedWordsMap[key] || existingWordSet.has(key)) return;
    const folder = createFolder(
      exam.track === 'ielts_academic' ? 'IELTS · Ôn trước khi thi' : 'TOEIC · Ôn trước khi thi'
    );
    const res = addWord({
      word: item.word,
      phonetic: item.phonetic,
      meaning: item.meaning,
      example: item.example,
      type: item.type,
      level: item.level,
      folderIds: folder ? [folder.id] : undefined,
    });
    if (!res.ok) return;
    setSavedWordsMap((prev) => ({ ...prev, [key]: true }));
    showToast(`Đã lưu "${item.word}" vào Sổ từ của bạn!`, 'success');
  };

  const handleSaveAllVocab = () => {
    if (savedAll || bundle.vocabHighlights.length === 0) return;
    const folder = createFolder(
      exam.track === 'ielts_academic' ? 'IELTS · Ôn trước khi thi' : 'TOEIC · Ôn trước khi thi'
    );
    const res = bulkAddWords(
      bundle.vocabHighlights.map((item) => ({
        word: item.word,
        phonetic: item.phonetic,
        meaning: item.meaning,
        example: item.example,
        type: item.type,
        level: item.level,
      })),
      folder?.id
    );
    if (res.blockedByPlanLimit) {
      if (res.added > 0) {
        setSavedWordsMap((prev) => ({ ...prev }));
      }
      return;
    }
    const nextMap: Record<string, boolean> = {};
    for (const item of bundle.vocabHighlights) {
      nextMap[item.word.trim().toLowerCase()] = true;
    }
    setSavedWordsMap(nextMap);
    setSavedAll(true);
    showToast(
      res.added > 0
        ? `Đã lưu ${res.added} từ mới vào thư mục "${folder?.name || 'Sổ từ'}" để ôn tập!`
        : 'Toàn bộ từ vựng này đã có sẵn trong Sổ từ của bạn!',
      'success'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.48)' }}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Ôn nhanh từ vựng và dạng câu trước khi thi"
        data-testid="exam-warmup-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl lg:max-w-4xl max-h-[88vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-start justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <BookOpen className="w-3 h-3" />
                Ôn nhanh trước khi thi
              </span>
              <span className="text-[11px] font-medium" style={{ color: 'var(--text3)' }}>
                {exam.questions.length} câu · {exam.durationMin} phút
              </span>
            </div>
            <h2 className="font-serif-display text-base sm:text-lg font-bold leading-snug truncate">
              {exam.title}
            </h2>
            {bundle.topicTags.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                {bundle.topicTags.slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-md border"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text2)',
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng ôn nhanh"
            className="p-1.5 rounded-xl border hover:opacity-80 cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--text2)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Switcher Tabs + Save All CTA */}
        <div
          className="px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
        >
          <div
            className="inline-flex items-center p-1 rounded-xl border gap-1 max-w-full overflow-x-auto no-scrollbar"
            style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'vocab'}
              data-testid="warmup-tab-vocab"
              onClick={() => setTab('vocab')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: tab === 'vocab' ? 'var(--card)' : 'transparent',
                color: tab === 'vocab' ? 'var(--accent-text)' : 'var(--text3)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Từ vựng trọng tâm ({bundle.vocabHighlights.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'structures'}
              data-testid="warmup-tab-structures"
              onClick={() => setTab('structures')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: tab === 'structures' ? 'var(--card)' : 'transparent',
                color: tab === 'structures' ? 'var(--accent-text)' : 'var(--text3)',
              }}
            >
              <Layers className="w-3.5 h-3.5" />
              Dạng câu &amp; Bẫy ({bundle.preExamStructures.length})
            </button>
            {quizItems.length >= 2 && (
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'quiz'}
                data-testid="warmup-mini-quiz-tab"
                onClick={() => {
                  setTab('quiz');
                  if (quizFinished) startFreshQuiz(quizRound + 1);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: tab === 'quiz' ? 'var(--card)' : 'transparent',
                  color: tab === 'quiz' ? 'var(--accent-text)' : 'var(--text3)',
                }}
              >
                <Zap className="w-3.5 h-3.5" />
                Mini-Quiz 60s ({quizItems.length})
              </button>
            )}
          </div>

          {tab === 'vocab' && bundle.vocabHighlights.length > 0 && (
            <button
              type="button"
              data-testid="btn-save-all-warmup-fsrs"
              disabled={savedAll || allAlreadyInBook}
              onClick={handleSaveAllVocab}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-75"
              style={{
                backgroundColor:
                  savedAll || allAlreadyInBook ? 'var(--green-soft)' : 'var(--accent-soft)',
                borderColor:
                  savedAll || allAlreadyInBook ? 'var(--green-border)' : 'var(--accent)',
                color: savedAll || allAlreadyInBook ? 'var(--green-text)' : 'var(--accent-text)',
              }}
            >
              {savedAll || allAlreadyInBook ? (
                <BookmarkCheck className="w-3.5 h-3.5" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              {savedAll || allAlreadyInBook
                ? 'Đã có đủ trong Sổ từ'
                : missingVocabCount < bundle.vocabHighlights.length
                  ? `Lưu thêm ${missingVocabCount} từ chưa có`
                  : `Lưu cả ${bundle.vocabHighlights.length} từ vào Sổ từ`}
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {tab === 'vocab' ? (
            <div className="space-y-3">
              {readiness.total > 0 && (
                <div
                  data-testid="warmup-readiness-bar"
                  className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold" style={{ color: 'var(--text)' }}>
                      Độ phủ Sổ từ của bạn:
                    </span>
                    <span className="tabular-nums font-semibold" style={{ color: 'var(--accent-text)' }}>
                      {readiness.inBookCount}/{readiness.total} đã có trong Sổ từ
                    </span>
                    {readiness.masteredCount > 0 && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                        style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {readiness.masteredCount} từ đã thuộc
                      </span>
                    )}
                  </div>
                  <div
                    className="w-24 h-1.5 rounded-full overflow-hidden shrink-0"
                    style={{ backgroundColor: 'var(--bg2)' }}
                  >
                    <div
                      className="h-full rounded-full transition-[width]"
                      style={{
                        width: `${Math.round((readiness.inBookCount / readiness.total) * 100)}%`,
                        backgroundColor: 'var(--accent)',
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {bundle.vocabHighlights.map((item) => {
                const key = item.word.trim().toLowerCase();
                const status = readiness.statusByWord[key] || (savedWordsMap[key] ? 'in_book' : 'new');
                const isMastered = status === 'mastered';
                const isInBook = status === 'in_book' || Boolean(savedWordsMap[key]);
                return (
                  <div
                    key={key}
                    data-testid={`warmup-word-card-${key.replace(/\s+/g, '-')}`}
                    className="wn-card-virtual rounded-2xl border p-3 flex flex-col justify-between gap-2 transition-colors"
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: isMastered ? 'rgba(22,163,74,0.35)' : 'var(--border)',
                    }}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-sm" style={{ color: 'var(--text)' }}>
                              {item.word}
                            </span>
                            <span
                              className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                            >
                              {item.type}
                            </span>
                            {item.appearsInQuestions && item.appearsInQuestions.length > 0 && (
                              <span
                                data-testid={`warmup-word-questions-${key.replace(/\s+/g, '-')}`}
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-text)',
                                }}
                              >
                                Câu {item.appearsInQuestions.slice(0, 2).join(', ')}
                              </span>
                            )}
                          </div>
                          {item.phonetic && (
                            <span className="text-[11px] font-mono block" style={{ color: 'var(--text3)' }}>
                              {item.phonetic}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => speakEnglish(item.word, 0.95)}
                          title={`Nghe phát âm "${item.word}"`}
                          aria-label={`Nghe phát âm ${item.word}`}
                          className="w-7 h-7 rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80"
                          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)', color: 'var(--accent-text)' }}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs font-medium leading-snug" style={{ color: 'var(--text)' }}>
                        {item.meaning}
                      </p>
                      {item.example && (
                        <p className="text-[11px] italic leading-relaxed" style={{ color: 'var(--text3)' }}>
                          “{item.example}”
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end pt-1">
                      {isMastered ? (
                        <span
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1"
                          style={{
                            backgroundColor: 'var(--green-soft)',
                            borderColor: 'var(--green-border)',
                            color: 'var(--green-text)',
                          }}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Đã thuộc
                        </span>
                      ) : isInBook ? (
                        <span
                          data-testid={`warmup-in-book-badge-${key.replace(/\s+/g, '-')}`}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1"
                          style={{
                            backgroundColor: 'var(--green-soft)',
                            borderColor: 'var(--green-border)',
                            color: 'var(--green-text)',
                          }}
                        >
                          <Check className="w-3 h-3" />
                          Đã có trong Sổ từ
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSaveSingleWord(item)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--border)',
                            color: 'var(--text2)',
                          }}
                        >
                          <BookmarkPlus className="w-3 h-3" />
                          Lưu Sổ từ
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          ) : tab === 'quiz' ? (
            <div data-testid="warmup-mini-quiz-panel" className="space-y-4">
              {quizItems.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text3)' }}>
                  Đề thi này chưa đủ từ vựng để tạo Mini-Quiz.
                </p>
              ) : quizFinished ? (
                <div
                  data-testid="warmup-mini-quiz-summary"
                  className="rounded-2xl border p-5 text-center space-y-3"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div
                    className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                    style={{
                      backgroundColor:
                        quizScore >= Math.ceil(quizItems.length * 0.6)
                          ? 'var(--green-soft)'
                          : 'var(--amber-soft)',
                      color:
                        quizScore >= Math.ceil(quizItems.length * 0.6) ? 'var(--green-text)' : 'var(--amber-text)',
                    }}
                  >
                    <Zap className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold" style={{ color: 'var(--text)' }}>
                      Hoàn thành Khởi động Active Recall: {quizScore}/{quizItems.length} câu đúng!
                    </h3>
                    <p className="text-xs" style={{ color: 'var(--text2)' }}>
                      {quizScore === quizItems.length
                        ? 'Xuất sắc! Bạn đã nắm gọn các từ khóa bẫy trước khi vào phòng thi.'
                        : 'Cực tốt! Những từ vừa gặp sẽ xuất hiện trực tiếp trong chính bộ đề này.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="warmup-quiz-retry-btn"
                      onClick={() => startFreshQuiz(quizRound + 1)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Luyện thêm 5 từ khác
                    </button>
                  </div>
                </div>
              ) : (
                (() => {
                  const activeQ = quizItems[quizIndex];
                  const isAnswered = quizPicked !== null;
                  const isRight = quizPicked === activeQ.correctIndex;
                  return (
                    <div
                      className="rounded-2xl border p-4 space-y-3.5"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold" style={{ color: 'var(--accent-text)' }}>
                          Câu {quizIndex + 1}/{quizItems.length} · Khởi động nhớ chủ động
                        </span>
                        <span
                          data-testid="warmup-quiz-timer"
                          className="inline-flex items-center gap-1 font-mono font-bold px-2.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor:
                              quizSecondsLeft <= 15
                                ? 'var(--red-soft)'
                                : 'var(--accent-soft)',
                            color: quizSecondsLeft <= 15 ? 'var(--red-text)' : 'var(--accent-text)',
                          }}
                        >
                          <Timer className="w-3 h-3" />
                          {quizSecondsLeft}s
                        </span>
                      </div>

                      <div
                        className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-lg font-bold" style={{ color: 'var(--text)' }}>
                              {activeQ.vocab.word}
                            </span>
                            <span
                              className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: 'var(--bg2)', color: 'var(--text3)' }}
                            >
                              {activeQ.vocab.type}
                            </span>
                            {activeQ.vocab.appearsInQuestions &&
                              activeQ.vocab.appearsInQuestions.length > 0 && (
                                <span
                                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                                  style={{
                                    backgroundColor: 'var(--accent-soft)',
                                    color: 'var(--accent-text)',
                                  }}
                                >
                                  Xuất hiện ở Câu {activeQ.vocab.appearsInQuestions.slice(0, 2).join(', ')}
                                </span>
                              )}
                          </div>
                          {activeQ.vocab.phonetic && (
                            <p className="text-xs font-mono" style={{ color: 'var(--text3)' }}>
                              {activeQ.vocab.phonetic}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => speakEnglish(activeQ.vocab.word, 0.95)}
                          aria-label={`Nghe phát âm ${activeQ.vocab.word}`}
                          className="w-9 h-9 rounded-xl border inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--bg)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        {activeQ.options.map((opt, idx) => {
                          const isThisCorrect = idx === activeQ.correctIndex;
                          const isThisPicked = idx === quizPicked;
                          let bg = 'var(--card)';
                          let border = 'var(--border)';
                          let textColor = 'var(--text)';
                          if (isAnswered) {
                            if (isThisCorrect) {
                              bg = 'var(--green-soft)';
                              border = 'var(--green-border)';
                              textColor = 'var(--green-text)';
                            } else if (isThisPicked) {
                              bg = 'var(--red-soft)';
                              border = 'var(--red-border)';
                              textColor = 'var(--red-text)';
                            }
                          }
                          return (
                            <button
                              key={`${activeQ.vocab.word}-opt-${idx}`}
                              type="button"
                              data-testid={`warmup-quiz-opt-${idx}`}
                              disabled={isAnswered}
                              onClick={() => handleAnswerQuiz(idx)}
                              className="w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer disabled:cursor-default"
                              style={{ backgroundColor: bg, borderColor: border, color: textColor }}
                            >
                              <span className="font-bold mr-2">
                                {String.fromCharCode(65 + idx)}.
                              </span>
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {isAnswered && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="text-xs space-y-0.5 flex-1 min-w-[200px]">
                            <p
                              className="font-bold"
                              style={{ color: isRight ? 'var(--green-text)' : 'var(--red-text)' }}
                            >
                              {isRight ? '✓ Chính xác!' : '✗ Chưa đúng — xem câu ví dụ:'}
                            </p>
                            {activeQ.vocab.example && (
                              <p className="italic text-[11px]" style={{ color: 'var(--text2)' }}>
                                “{activeQ.vocab.example}”
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            data-testid="warmup-quiz-next-btn"
                            onClick={handleNextQuizQuestion}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            {quizIndex + 1 >= quizItems.length ? 'Xem tổng kết →' : 'Câu tiếp theo →'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {bundle.preExamStructures.map((st) => (
                <div
                  key={st.id}
                  className="rounded-2xl border p-4 space-y-2"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <h3 className="text-sm font-bold leading-snug" style={{ color: 'var(--text)' }}>
                    {st.title}
                  </h3>
                  <div
                    className="px-3 py-2 rounded-xl border text-xs font-mono leading-relaxed"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    {st.pattern}
                  </div>
                  <div
                    className="px-3 py-2 rounded-xl border text-xs leading-relaxed flex items-start gap-2"
                    style={{
                      backgroundColor: 'var(--amber-soft)',
                      borderColor: 'var(--amber-border)',
                      color: 'var(--text)',
                    }}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--amber-text)' }} />
                    <span>
                      <strong style={{ color: 'var(--amber-text)' }}>Bẫy hay gặp:</strong> {st.trapVi}
                    </span>
                  </div>
                  {st.example && (
                    <p className="text-xs italic" style={{ color: 'var(--text2)' }}>
                      Ví dụ: {st.example}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
            Mẹo: Lướt 2 phút trước khi làm bài giúp tăng độ nhạy nhận diện từ khóa &amp; né bẫy!
          </p>
          <div className="flex items-center gap-2 ml-auto">
            {onStartExam ? (
              <>
                <button
                  type="button"
                  data-testid="warmup-start-mock"
                  onClick={() => {
                    onClose();
                    onStartExam(exam, 'mock');
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <Timer className="w-3.5 h-3.5" />
                  Thi thử
                </button>
                <button
                  type="button"
                  data-testid="warmup-start-tutor"
                  onClick={() => {
                    onClose();
                    onStartExam(exam, 'tutor');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  Vào học kèm Cô My
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Quay lại làm bài
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
