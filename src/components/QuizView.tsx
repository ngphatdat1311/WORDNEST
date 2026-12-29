'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowRight, CheckCircle2, RotateCcw, Volume2, XCircle } from 'lucide-react';
import { playChime, speakEnglish, vibrateLight } from '@/lib/speech';
import { useWordNestStore } from '@/store/useWordNestStore';
import { EmptyVocabState } from './EmptyVocabState';
import { WordItem } from '@/types/wordnest';

interface QuizQuestion {
  target: WordItem;
  options: WordItem[];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuizQuestions(
  activePool: WordItem[],
  level: string,
  folderId: string,
  count: number
): QuizQuestion[] {
  if (activePool.length < 2) return [];
  let pool = activePool;
  if (level === 'weak') pool = pool.filter((w) => w.mastery < 2);
  else if (level !== 'all') pool = pool.filter((w) => w.level === level);
  if (folderId !== 'all') pool = pool.filter((w) => w.folderIds.includes(folderId));
  if (pool.length === 0) return [];

  const picked = shuffle(pool).slice(0, Math.min(count, pool.length));
  return picked
    .map((target) => {
      const usedMeanings = new Set<string>([target.meaning.trim().toLowerCase()]);
      const distractors: WordItem[] = [];
      for (const candidate of shuffle(activePool)) {
        if (candidate.id === target.id) continue;
        const normMeaning = candidate.meaning.trim().toLowerCase();
        if (!normMeaning || usedMeanings.has(normMeaning)) continue;
        usedMeanings.add(normMeaning);
        distractors.push(candidate);
        if (distractors.length === 3) break;
      }
      return {
        target,
        options: shuffle([target, ...distractors]),
      };
    })
    .filter((q) => q.options.length >= 2);
}

export function QuizView({ embeddedInHub = false }: { embeddedInHub?: boolean } = {}) {
  const words = useWordNestStore((s) => s.words);
  const folders = useWordNestStore((s) => s.folders);
  const recordQuizSession = useWordNestStore((s) => s.recordQuizSession);
  const recordSpellingResult = useWordNestStore((s) => s.recordSpellingResult);

  const [count, setCount] = useState<number>(10);
  const [level, setLevel] = useState<string>('all');
  const [folderId, setFolderId] = useState<string>('all');

  const activePool = useMemo(() => words.filter((w) => !w.suspended), [words]);
  const wordsById = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const effectiveFolderId =
    folderId === 'all' || folders.some((f) => f.id === folderId) ? folderId : 'all';

  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    buildQuizQuestions(activePool, 'all', 'all', 10)
  );
  const [qIndex, setQIndex] = useState(0);
  const finishedRef = useRef(false);
  const prevActiveCountRef = useRef(activePool.length);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongItems, setWrongItems] = useState<WordItem[]>([]);
  const [finished, setFinished] = useState(false);

  const startQuiz = useCallback(
    (nextLevel: string, nextFolder: string, nextCount: number) => {
      finishedRef.current = false;
      setQuestions(buildQuizQuestions(activePool, nextLevel, nextFolder, nextCount));
      setQIndex(0);
      setSelectedId(null);
      setCorrectCount(0);
      setWrongItems([]);
      setFinished(false);
    },
    [activePool]
  );

  // Auto re-init quiz when vocabulary transitions from empty/insufficient -> playable (e.g. Starter Pack loaded)
  useEffect(() => {
    const prevCount = prevActiveCountRef.current;
    prevActiveCountRef.current = activePool.length;
    if (prevCount < 2 && activePool.length >= 2 && questions.length === 0) {
      startQuiz(level, effectiveFolderId, count);
    }
  }, [activePool.length, questions.length, startQuiz, level, effectiveFolderId, count]);

  const rawCurrent = questions[qIndex];
  const current = useMemo(() => {
    if (!rawCurrent) return undefined;
    return {
      target: wordsById.get(rawCurrent.target.id) ?? rawCurrent.target,
      options: rawCurrent.options.map((opt) => wordsById.get(opt.id) ?? opt),
    };
  }, [rawCurrent, wordsById]);

  const handleSelect = useCallback(
    (opt: WordItem) => {
      if (!current || selectedId) return;
      setSelectedId(opt.id);
      const isRight = opt.id === current.target.id;
      if (wordsById.has(current.target.id)) {
        recordSpellingResult(current.target.id, isRight);
      }

      if (isRight) {
        setCorrectCount((c) => c + 1);
        playChime('success');
        vibrateLight(14);
      } else {
        setWrongItems((prev) => [...prev, current.target]);
        playChime('error');
        vibrateLight([25, 30, 25]);
      }
    },
    [current, selectedId, recordSpellingResult, wordsById]
  );

  const handleNext = useCallback(() => {
    if (qIndex < questions.length - 1) {
      setQIndex((i) => i + 1);
      setSelectedId(null);
    } else {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setFinished(true);
      recordQuizSession(correctCount, questions.length);
      if (questions.length > 0 && correctCount / questions.length >= 0.8) {
        playChime('complete');
        confetti({ particleCount: 65, spread: 60, origin: { y: 0.7 }, disableForReducedMotion: true });
      }
    }
  }, [qIndex, questions.length, recordQuizSession, correctCount]);

  // Keyboard shortcuts 1-4 / Enter (guarded against inputs, modifiers, and open modals like CommandPalette!)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finished || !current) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable)
      ) {
        return;
      }
      if (!selectedId && ['1', '2', '3', '4'].includes(e.key)) {
        const opt = current.options[Number(e.key) - 1];
        if (opt) handleSelect(opt);
      } else if (selectedId && e.key === 'Enter') {
        if (target instanceof HTMLButtonElement) return;
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finished, current, selectedId, handleSelect, handleNext]);

  const letters = ['A', 'B', 'C', 'D'];
  const isFilteredEmpty =
    activePool.length >= 2 &&
    questions.length === 0 &&
    (level !== 'all' || effectiveFolderId !== 'all');
  const canGenerateFresh = activePool.length >= 2 && questions.length === 0;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {!embeddedInHub && (
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-serif-display text-lg sm:text-xl font-semibold">Quiz Trắc Nghiệm</h2>
          <button
            type="button"
            onClick={() => startQuiz(level, effectiveFolderId, count)}
            className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đề mới
          </button>
        </div>
      )}

      {/* Auto-applying filter row */}
      <div className="flex flex-wrap items-center gap-2">
        {[5, 10, 20].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setCount(n);
              startQuiz(level, effectiveFolderId, n);
            }}
            className="px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer"
            style={{
              backgroundColor: count === n ? 'var(--accent)' : 'var(--card)',
              borderColor: count === n ? 'var(--accent)' : 'var(--border)',
              color: count === n ? '#fff' : 'var(--text2)',
            }}
          >
            {n} câu
          </button>
        ))}

        <select
          value={level}
          onChange={(e) => {
            const nextLevel = e.target.value;
            setLevel(nextLevel);
            startQuiz(nextLevel, effectiveFolderId, count);
          }}
          className="px-3 py-1.5 rounded-full text-xs border outline-none cursor-pointer"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
        >
          <option value="all">Tất cả mức độ</option>
          <option value="easy">Dễ (A1–A2)</option>
          <option value="medium">Trung bình (B1–B2)</option>
          <option value="hard">Khó (C1–C2)</option>
          <option value="weak">Từ chưa thuộc</option>
        </select>

        {folders.length > 0 && (
          <select
            value={effectiveFolderId}
            onChange={(e) => {
              const nextFolder = e.target.value;
              setFolderId(nextFolder);
              startQuiz(level, nextFolder, count);
            }}
            className="px-3 py-1.5 rounded-full text-xs border outline-none cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <option value="all">Tất cả thư mục</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        )}

        {embeddedInHub && (
          <button
            type="button"
            onClick={() => startQuiz(level, effectiveFolderId, count)}
            className="ml-auto px-3 py-1.5 min-h-[34px] rounded-full border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text2)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đề mới
          </button>
        )}
      </div>

      {activePool.length < 2 || questions.length === 0 ? (
        activePool.length < 2 ? (
          <EmptyVocabState
            title="Cần ít nhất 2 từ vựng để bắt đầu Trắc nghiệm"
            description="Nạp nhanh một bộ từ khởi đầu (15–20 từ chuẩn CEFR) chỉ trong 1 chạm để luyện phản xạ nghĩa ngay lập tức."
          />
        ) : (
          <div className="bg-warm-card rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm font-medium">
              {isFilteredEmpty
                ? 'Không có từ nào khớp với bộ lọc hiện tại!'
                : 'Chưa tạo bộ câu hỏi cho kho từ hiện tại.'}
            </p>
            {canGenerateFresh && (
              <button
                type="button"
                onClick={() => {
                  setLevel('all');
                  setFolderId('all');
                  startQuiz('all', 'all', count);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {isFilteredEmpty ? 'Xem tất cả từ' : 'Tạo đề ngay'}
              </button>
            )}
          </div>
        )
      ) : finished ? (
        <div className="bg-warm-card rounded-3xl p-6 sm:p-8 text-center space-y-5">
          <div>
            <div
              className="font-serif-display text-5xl font-semibold tabular-nums"
              style={{ color: 'var(--accent-text)' }}
            >
              {Math.round((correctCount / questions.length) * 100)}%
            </div>
            <p className="text-sm mt-1" style={{ color: 'var(--text3)' }}>
              Đúng {correctCount} / {questions.length} câu
            </p>
          </div>

          {wrongItems.length > 0 && (
            <div className="text-left space-y-2 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--red-text)' }}>
                Từ cần xem lại ({wrongItems.length})
              </p>
              <div className="space-y-1.5">
                {wrongItems.map((item) => {
                  const w = wordsById.get(item.id) ?? item;
                  return (
                  <div
                    key={w.id}
                    className="rounded-xl p-3 border flex items-center justify-between gap-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div>
                      <span className="font-serif-display font-semibold">{w.word}</span>
                      <span className="text-xs ml-2" style={{ color: 'var(--text2)' }}>
                        — {w.meaning}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglish(w.word)}
                      aria-label={`Phát âm ${w.word}`}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => startQuiz(level, effectiveFolderId, count)}
            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Chơi lượt mới
          </button>
        </div>
      ) : (
        current && (
          <div className="bg-warm-card rounded-3xl p-5 sm:p-7 space-y-5">
            {/* Progress + live score/accuracy pill */}
            <div className="flex items-center gap-2.5">
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg3)' }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.round(((qIndex + 1) / questions.length) * 100)}%`,
                    backgroundColor: 'var(--accent)',
                  }}
                />
              </div>
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-full border tabular-nums shrink-0"
                style={{
                  backgroundColor: 'var(--green-soft)',
                  borderColor: 'var(--green-border)',
                  color: 'var(--green-text)',
                }}
              >
                Đúng {correctCount}
                {qIndex + (selectedId ? 1 : 0) > 0
                  ? ` · ${Math.round((correctCount / (qIndex + (selectedId ? 1 : 0))) * 100)}%`
                  : ''}
              </span>
              <span className="text-xs tabular-nums shrink-0" style={{ color: 'var(--text3)' }}>
                {qIndex + 1} / {questions.length}
              </span>
            </div>

            {/* Question Word */}
            <div>
              <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                Câu {qIndex + 1}
              </span>
              <div className="flex items-center gap-3 mt-1">
                <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold">
                  {current.target.word}
                </h2>
                <button
                  type="button"
                  onClick={() => speakEnglish(current.target.word)}
                  aria-label={`Phát âm ${current.target.word}`}
                  className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg2)',
                    borderColor: 'var(--border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              {current.target.phonetic && (
                <p className="text-sm italic mt-1" style={{ color: 'var(--text3)' }}>
                  {current.target.phonetic}
                </p>
              )}
            </div>

            {/* Options */}
            <div className="space-y-2.5">
              {current.options.map((opt, idx) => {
                const isSelected = selectedId === opt.id;
                const isRight = opt.id === current.target.id;
                let bg = 'var(--card)';
                let border = 'var(--border)';
                let color = 'var(--text)';

                if (selectedId) {
                  if (isRight) {
                    bg = 'var(--green-soft)';
                    border = 'var(--green)';
                    color = 'var(--green)';
                  } else if (isSelected) {
                    bg = 'var(--red-soft)';
                    border = 'var(--red)';
                    color = 'var(--red)';
                  }
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(selectedId)}
                    onClick={() => handleSelect(opt)}
                    className="w-full text-left p-3.5 sm:p-4 rounded-2xl border-2 flex items-start gap-3 transition-all cursor-pointer disabled:cursor-default"
                    style={{ backgroundColor: bg, borderColor: border, color }}
                  >
                    <span
                      className="w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 border"
                      style={{
                        backgroundColor:
                          selectedId && isRight
                            ? 'var(--green)'
                            : selectedId && isSelected
                              ? 'var(--red)'
                              : 'var(--bg2)',
                        borderColor: 'transparent',
                        color:
                          selectedId && (isRight || isSelected) ? '#fff' : 'var(--text3)',
                      }}
                    >
                      {letters[idx]}
                    </span>
                    <span className="text-sm sm:text-base leading-relaxed flex-1 pt-0.5">
                      {opt.meaning}
                    </span>
                    {selectedId && isRight && <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />}
                    {selectedId && isSelected && !isRight && <XCircle className="w-5 h-5 shrink-0 mt-0.5" />}
                  </button>
                );
              })}
            </div>

            {selectedId && (
              <button
                type="button"
                onClick={handleNext}
                className="w-full py-3 rounded-2xl text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {qIndex < questions.length - 1 ? 'Câu tiếp theo' : 'Xem kết quả'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}
