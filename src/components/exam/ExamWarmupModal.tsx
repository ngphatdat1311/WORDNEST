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
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import { resolveExamWarmupBundle } from '@/lib/exam-warmup-data';
import { getWarmupVocabReadiness } from '@/lib/vocab-deck-catalog';
import { speakEnglish } from '@/lib/speech';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { ExamPaper, ExamVocabItem } from '@/types/exam';

interface ExamWarmupModalProps {
  exam: ExamPaper;
  onClose: () => void;
  /** Optional: when opened from Exam Library / Custom Builder before starting the exam */
  onStartExam?: (exam: ExamPaper, mode: 'tutor' | 'mock') => void;
}

export function ExamWarmupModal({ exam, onClose, onStartExam }: ExamWarmupModalProps) {
  const [tab, setTab] = useState<'vocab' | 'structures'>('vocab');
  const [savedWordsMap, setSavedWordsMap] = useState<Record<string, boolean>>({});
  const [savedAll, setSavedAll] = useState(false);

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
    addWord({
      word: item.word,
      phonetic: item.phonetic,
      meaning: item.meaning,
      example: item.example,
      type: item.type,
      level: item.level,
      folderIds: folder ? [folder.id] : undefined,
    });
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
        folderId: folder?.id,
        notes: `Ôn nhanh từ đề: ${exam.title}`,
      }))
    );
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
        className="w-full max-w-2xl max-h-[88vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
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
            className="inline-flex items-center p-1 rounded-xl border gap-1"
            style={{ backgroundColor: 'var(--bg2)', borderColor: 'var(--border)' }}
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'vocab'}
              data-testid="warmup-tab-vocab"
              onClick={() => setTab('vocab')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all"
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
              className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all"
              style={{
                backgroundColor: tab === 'structures' ? 'var(--card)' : 'transparent',
                color: tab === 'structures' ? 'var(--accent-text)' : 'var(--text3)',
              }}
            >
              <Layers className="w-3.5 h-3.5" />
              Dạng câu &amp; Bẫy ({bundle.preExamStructures.length})
            </button>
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
                  savedAll || allAlreadyInBook ? 'rgba(22,163,74,0.12)' : 'var(--accent-soft)',
                borderColor:
                  savedAll || allAlreadyInBook ? 'rgba(22,163,74,0.35)' : 'var(--accent)',
                color: savedAll || allAlreadyInBook ? '#15803D' : 'var(--accent-text)',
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
                        style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#15803D' }}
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
                      className="h-full rounded-full transition-all"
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
                    className="rounded-2xl border p-3 flex flex-col justify-between gap-2 transition-colors"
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
                            backgroundColor: 'rgba(22,163,74,0.12)',
                            borderColor: 'rgba(22,163,74,0.35)',
                            color: '#15803D',
                          }}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Đã thuộc
                        </span>
                      ) : isInBook ? (
                        <span
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            borderColor: 'var(--border2)',
                            color: 'var(--accent-text)',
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
                    className="px-3 py-2 rounded-xl text-xs leading-relaxed flex items-start gap-2"
                    style={{
                      backgroundColor: 'rgba(245, 158, 11, 0.1)',
                      color: 'var(--text)',
                    }}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      <strong className="text-amber-700">Bẫy hay gặp:</strong> {st.trapVi}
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
