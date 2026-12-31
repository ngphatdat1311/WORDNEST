'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  GraduationCap,
  Heart,
  Loader2,
  RotateCcw,
  Shield,
  Sparkles,
  Square,
  Star,
  Swords,
  Trophy,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import type { GameJourneyStage } from '@/lib/game-journey';
import { speakEnglish } from '@/lib/speech';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type { ExamMistakeRecord, ExamPaper, ExamQuestion, ExamVocabItem } from '@/types/exam';

interface JourneyBossModalProps {
  stage: GameJourneyStage;
  onClose: () => void;
  onReviewStageLesson: () => void;
  onOpenStandardExam: (examId: string) => void;
}

export function JourneyBossModal({
  stage,
  onClose,
  onReviewStageLesson,
  onOpenStandardExam,
}: JourneyBossModalProps) {
  const words = useWordNestStore((s) => s.words);
  const addWord = useWordNestStore((s) => s.addWord);
  const createFolder = useWordNestStore((s) => s.createFolder);
  const showToast = useWordNestStore((s) => s.showToast);
  const recordJourneyBossResult = useWordNestStore((s) => s.recordJourneyBossResult);
  const recordPracticeMistakes = useWordNestStore((s) => s.recordPracticeMistakes);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paper, setPaper] = useState<ExamPaper | null>(null);
  const [attemptSeed, setAttemptSeed] = useState(() => stage.boss.seedBase + (Date.now() % 97));
  const [qIndex, setQIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [missedQuestions, setMissedQuestions] = useState<
    Array<{ q: ExamQuestion; chosen: string }>
  >([]);
  const [savedVocabKeys, setSavedVocabKeys] = useState<Record<string, boolean>>({});
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogA11y(true, dialogRef);
  const [result, setResult] = useState<{
    cleared: boolean;
    pct: number;
    stars: 0 | 1 | 2 | 3;
    xpEarned: number;
  } | null>(null);

  const stopQuestionAudio = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore audio stop errors
      }
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsPlayingAudio(false);
  }, []);

  useEffect(() => {
    return () => {
      stopQuestionAudio();
    };
  }, [stopQuestionAudio]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopQuestionAudio();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, stopQuestionAudio]);

  const existingWordSet = useMemo(
    () => new Set(words.map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch('/api/custom-exam/assemble', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          signal: controller.signal,
          body: JSON.stringify({
            action: 'assemble',
            examMode: 'tutor',
            config: {
              mode: 'market',
              topics: stage.boss.topics,
              grammars: stage.boss.grammars,
              levelFilter: stage.boss.levelFilter,
              formatFilter: stage.boss.formatFilter,
              questionCount: stage.boss.questionCount,
              seed: attemptSeed,
            },
          }),
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data?.ok || !data.paper || !Array.isArray(data.paper.questions)) {
          setErrorMsg(data?.error || 'Không tải được bộ câu hỏi Ải Boss lúc này.');
          return;
        }
        setPaper(data.paper as ExamPaper);
      } catch {
        if (!cancelled) {
          setErrorMsg('Không thể kết nối máy chủ để tạo Ải Boss. Bạn thử lại nhé!');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [attemptSeed, stage.boss]);

  const questions = paper?.questions || [];
  const currentQ: ExamQuestion | undefined = questions[qIndex];
  const currentPassage = useMemo(() => {
    if (!paper || !currentQ?.passageId) return null;
    return paper.passages.find((p) => p.id === currentQ.passageId) || null;
  }, [paper, currentQ]);

  const totalQuestions = Math.max(1, questions.length || stage.boss.questionCount);
  const bossHpPct = Math.max(0, Math.round(((totalQuestions - correctCount) / totalQuestions) * 100));
  const maxAllowedWrong = Math.floor((totalQuestions * (100 - stage.boss.passPercent)) / 100);
  const heartsLeft = Math.max(0, maxAllowedWrong + 1 - wrongCount);

  const handleSelectOption = (optionId: string) => {
    if (!currentQ || selectedChoice !== null) return;
    setSelectedChoice(optionId);
    const isRight = optionId.trim().toUpperCase() === (currentQ.correctAnswer || '').trim().toUpperCase();
    if (isRight) {
      setCorrectCount((c) => c + 1);
    } else {
      setWrongCount((w) => w + 1);
      setMissedQuestions((prev) => [...prev, { q: currentQ, chosen: optionId }]);
    }
  };

  const handlePlayQuestionAudio = useCallback(() => {
    if (!currentQ) return;
    if (isPlayingAudio) {
      stopQuestionAudio();
      return;
    }
    stopQuestionAudio();

    const fallbackSpeak = () => {
      if (currentQ.audioScript) {
        setIsPlayingAudio(true);
        speakEnglish(currentQ.audioScript);
        fallbackTimerRef.current = window.setTimeout(() => {
          fallbackTimerRef.current = null;
          setIsPlayingAudio(false);
        }, 3800);
      } else {
        setIsPlayingAudio(false);
      }
    };

    if (currentQ.audioUrl) {
      try {
        const audio = new Audio(currentQ.audioUrl);
        audioRef.current = audio;
        setIsPlayingAudio(true);
        audio.onended = () => {
          if (audioRef.current === audio) audioRef.current = null;
          setIsPlayingAudio(false);
        };
        audio.onerror = () => {
          if (audioRef.current === audio) audioRef.current = null;
          fallbackSpeak();
        };
        audio.play().catch(() => {
          if (audioRef.current === audio) audioRef.current = null;
          fallbackSpeak();
        });
        return;
      } catch {
        fallbackSpeak();
        return;
      }
    }
    fallbackSpeak();
  }, [currentQ, isPlayingAudio, stopQuestionAudio]);

  const handleNextOrFinish = () => {
    if (!currentQ) return;
    stopQuestionAudio();
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1);
      setSelectedChoice(null);
      return;
    }

    // Finish Boss attempt (records in journeyProgress ONLY, never pollutes Standard Exam history!)
    const outcome = recordJourneyBossResult(stage.id, correctCount, questions.length);
    if (missedQuestions.length > 0) {
      const nowIso = new Date().toISOString();
      const mistakeRecords: ExamMistakeRecord[] = missedQuestions.map(({ q, chosen }) => ({
        id: `boss-${stage.id}-${q.id}-${Date.now()}`,
        examId: `custom-boss-${stage.id}`,
        examTitle: `${stage.shortName} · ${stage.boss.bossNameVi}`,
        track: 'toeic_lr',
        questionId: q.id,
        questionNumber: q.number,
        prompt: q.prompt,
        userAnswer: chosen,
        correctAnswer: q.correctAnswer,
        skillTags: q.skillTags || [],
        explanationVi: q.explanationVi || '',
        createdAt: nowIso,
      }));
      recordPracticeMistakes(mistakeRecords);
    }
    setResult(outcome);
  };

  const handleSaveVocabItem = (item: ExamVocabItem) => {
    const key = item.word.trim().toLowerCase();
    if (!key || existingWordSet.has(key) || savedVocabKeys[key]) return;
    const folder = createFolder(`Hành trình · ${stage.shortName}`);
    const res = addWord({
      word: item.word,
      phonetic: item.phonetic || '',
      meaning: item.meaning,
      example: item.example || '',
      type: item.type || 'noun',
      level: item.level || 'medium',
      folderIds: folder ? [folder.id] : undefined,
    });
    if (!res.ok) return;
    setSavedVocabKeys((prev) => ({ ...prev, [key]: true }));
    showToast(`Đã lưu "${item.word}" vào Sổ từ ôn tập!`, 'success');
  };

  const handleRetryBoss = () => {
    stopQuestionAudio();
    setLoading(true);
    setErrorMsg(null);
    setPaper(null);
    setQIndex(0);
    setSelectedChoice(null);
    setCorrectCount(0);
    setWrongCount(0);
    setMissedQuestions([]);
    setResult(null);
    setAttemptSeed((s) => s + 131);
  };

  if (typeof document === 'undefined') return null;

  const modalContent = (
    <div
      data-testid="journey-boss-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={stage.boss.bossNameVi}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-2xl max-h-[92vh] rounded-2xl border overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--border2)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Top Boss Arena Header — Dramatic Obsidian/Indigo Arena */}
        <div
          className="px-4 py-3.5 sm:px-5 sm:py-4 border-b flex items-start justify-between gap-3"
          style={{
            background: 'linear-gradient(135deg, var(--inverse-bg) 0%, #1D1B38 100%)',
            borderColor: 'var(--inverse-border)',
            color: 'var(--inverse-text)',
          }}
        >
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.14)',
                  color: 'var(--inverse-accent)',
                }}
              >
                <Swords className="w-3 h-3" />
                Ải luyện game · {stage.boss.questionCount} câu
              </span>
              <span
                data-testid="boss-not-standard-exam-badge"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  borderColor: 'var(--inverse-border)',
                  color: 'var(--inverse-muted)',
                }}
              >
                <Shield className="w-3 h-3" />
                Không phải Đề TOEIC chuẩn
              </span>
            </div>
            <h2
              className="font-serif-display text-base sm:text-lg font-bold leading-snug"
              style={{ color: 'var(--inverse-text)' }}
            >
              {stage.boss.bossNameVi}
            </h2>
          </div>

          <button
            type="button"
            data-testid="btn-close-boss-modal"
            onClick={onClose}
            aria-label="Đóng Ải Boss"
            className="w-10 h-10 rounded-xl border inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderColor: 'var(--inverse-border)',
              color: 'var(--inverse-text)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-safe space-y-4">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--accent)' }} />
              <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                Đang triệu hồi {stage.boss.bossNameVi}...
              </p>
              <p className="text-xs" style={{ color: 'var(--text3)' }}>
                Lấy {stage.boss.questionCount} câu thật mức {stage.boss.levelFilter} từ kho bài luyện
              </p>
            </div>
          ) : errorMsg ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm font-semibold" style={{ color: 'var(--red-text)' }}>{errorMsg}</p>
              <button
                type="button"
                onClick={handleRetryBoss}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Thử tải lại
              </button>
            </div>
          ) : result ? (
            /* ═══ RESULT SCREEN ═══ */
            <div data-testid="boss-result-screen" className="space-y-4">
              <div
                className="rounded-2xl border p-4 sm:p-5 text-center space-y-2.5"
                style={{
                  backgroundColor: result.cleared ? 'var(--green-soft)' : 'var(--bg)',
                  borderColor: result.cleared ? 'var(--green)' : 'var(--border2)',
                }}
              >
                <div className="flex justify-center">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center"
                    style={{
                      backgroundColor: result.cleared ? 'var(--green)' : 'var(--accent-soft)',
                      color: result.cleared ? '#fff' : 'var(--accent-text)',
                    }}
                  >
                    {result.cleared ? <Trophy className="w-6 h-6" /> : <RotateCcw className="w-6 h-6" />}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-1">
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className="w-5 h-5"
                      style={{
                        color: n <= result.stars ? 'var(--amber)' : 'var(--border2)',
                        fill: n <= result.stars ? 'var(--gold)' : 'transparent',
                      }}
                    />
                  ))}
                </div>

                <h3 className="font-serif-display text-lg sm:text-xl font-bold">
                  {result.cleared
                    ? `Vượt ${stage.shortName} thành công!`
                    : `Chưa hạ được Boss (Cần đạt ≥ ${stage.boss.passPercent}%)`}
                </h3>

                <p className="text-sm font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                  Đúng {correctCount}/{questions.length} câu ({result.pct}%)
                  {result.xpEarned > 0
                    ? ` · +${result.xpEarned} XP`
                    : result.cleared
                      ? ' · Giữ vững thành tích cao nhất'
                      : ' · Chưa mở khóa chặng kế tiếp'}
                </p>

                <p className="text-xs leading-relaxed max-w-md mx-auto" style={{ color: 'var(--text2)' }}>
                  {result.cleared
                    ? `Bạn đã nắm chắc phần ${stage.title}. Lưu ý: đây là ải luyện game 10 câu — hãy thử Đề TOEIC chuẩn (${stage.targetExamLevel}) để kiểm tra sức thật ở độ khó thi thật.`
                    : missedQuestions.length > 0
                      ? `Mình đã tự lưu ${missedQuestions.length} câu bạn làm nhầm vào Sổ lỗi. Hãy ôn lại thẻ kiến thức & từ vựng chặng này rồi thử đấu lại nhé!`
                      : 'Hãy xem lại công thức ngắn của chặng rồi thử lại với bộ câu mới nhé!'}
                </p>
              </div>

              {/* Relevant Vocabulary from this Boss run to save in 1 click */}
              {paper && paper.vocabHighlights.length > 0 && (
                <div
                  className="rounded-xl border p-3.5 space-y-2"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                    Lưu nhanh từ vựng vừa gặp vào Sổ ôn tập:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {paper.vocabHighlights.slice(0, 6).map((v) => {
                      const key = v.word.trim().toLowerCase();
                      const isSaved = existingWordSet.has(key) || Boolean(savedVocabKeys[key]);
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={isSaved}
                          onClick={() => handleSaveVocabItem(v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:cursor-default"
                          style={{
                            backgroundColor: isSaved ? 'var(--green-soft)' : 'var(--card)',
                            borderColor: isSaved ? 'var(--green)' : 'var(--border)',
                            color: isSaved ? 'var(--green-text)' : 'var(--text)',
                          }}
                        >
                          {isSaved ? (
                            <BookmarkCheck className="w-3 h-3" />
                          ) : (
                            <BookmarkPlus className="w-3 h-3" />
                          )}
                          <span>
                            {v.word} ({v.meaning.split(',')[0]})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Clear Next Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                {result.cleared ? (
                  <>
                    <button
                      type="button"
                      data-testid="boss-result-open-standard-exam"
                      onClick={() => {
                        onClose();
                        onOpenStandardExam(stage.standardExamId);
                      }}
                      className="flex-1 min-h-[42px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <GraduationCap className="w-4 h-4" />
                      <span>Thử Đề TOEIC chuẩn ({stage.targetExamLevel})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid="boss-result-back-map"
                      onClick={onClose}
                      className="min-h-[42px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    >
                      <span>Về bản đồ Hành trình</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid="boss-result-retry"
                      onClick={handleRetryBoss}
                      className="flex-1 min-h-[42px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-92"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Đấu lại Boss (bộ câu mới)</span>
                    </button>
                    <button
                      type="button"
                      data-testid="boss-result-review-lesson"
                      onClick={() => {
                        onClose();
                        onReviewStageLesson();
                      }}
                      className="min-h-[42px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    >
                      <span>Ôn lại kiến thức chặng</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : currentQ ? (
            /* ═══ ACTIVE BOSS QUESTION ═══ */
            <div className="space-y-3.5">
              {/* Boss HP + Progress HUD */}
              <div
                className="rounded-xl border p-3 space-y-2"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold" style={{ color: 'var(--text)' }}>
                    Câu {qIndex + 1}/{questions.length} · Đúng {correctCount} (Cần ≥{' '}
                    {Math.ceil((questions.length * stage.boss.passPercent) / 100)})
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--red)' }}>
                    {Array.from({ length: maxAllowedWrong + 1 }).map((_, idx) => (
                      <Heart
                        key={idx}
                        className="w-3.5 h-3.5 transition-transform duration-200"
                        style={{
                          fill: idx < heartsLeft ? 'var(--red)' : 'transparent',
                          color: idx < heartsLeft ? 'var(--red)' : 'var(--border2)',
                        }}
                      />
                    ))}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text3)' }}>
                    <span className="font-medium">Máu Boss còn lại</span>
                    <span
                      className="font-bold tabular-nums"
                      style={{ color: bossHpPct <= 30 ? 'var(--green-text)' : 'var(--amber-text)' }}
                    >
                      {bossHpPct}%
                    </span>
                  </div>
                  <div
                    className="h-3 w-full rounded-full overflow-hidden border"
                    style={{ backgroundColor: 'var(--bg3)', borderColor: 'var(--border)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${bossHpPct}%`,
                        background:
                          bossHpPct <= 30
                            ? 'var(--green)'
                            : 'linear-gradient(90deg, var(--red) 0%, var(--amber) 100%)',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Optional Passage Context (Part 6 / Part 7) */}
              {currentPassage && (
                <div
                  className="rounded-xl border p-3 max-h-40 sm:max-h-60 lg:max-h-72 overflow-y-auto text-xs leading-relaxed space-y-1.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text2)' }}
                >
                  <div className="font-semibold text-[11px]" style={{ color: 'var(--text)' }}>
                    {currentPassage.title}
                  </div>
                  {currentPassage.paragraphs.map((para) => (
                    <p key={para.id}>
                      {para.sentences.map((s) => s.text).join(' ')}
                    </p>
                  ))}
                </div>
              )}

              {/* Question Prompt */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text3)' }}>
                  {currentQ.partLabel}
                </span>
                <p className="text-sm sm:text-[15px] font-semibold leading-relaxed" style={{ color: 'var(--text)' }}>
                  {currentQ.prompt}
                </p>
                {(currentQ.audioUrl || currentQ.audioScript) && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      data-testid="boss-play-audio-btn"
                      onClick={handlePlayQuestionAudio}
                      className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-90"
                      style={{
                        backgroundColor: isPlayingAudio ? 'var(--accent)' : 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        color: isPlayingAudio ? '#fff' : 'var(--accent-text)',
                      }}
                    >
                      {isPlayingAudio ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span>Dừng phát Audio</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" />
                          <span>Nghe câu hỏi</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* 4 Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(currentQ.options || []).map((opt) => {
                  const isPicked = selectedChoice === opt.id;
                  const isCorrectOpt =
                    opt.id.trim().toUpperCase() === (currentQ.correctAnswer || '').trim().toUpperCase();
                  let borderColor = 'var(--border)';
                  let bgColor = 'var(--bg)';
                  if (selectedChoice !== null) {
                    if (isCorrectOpt) {
                      borderColor = 'var(--green)';
                      bgColor = 'var(--green-soft)';
                    } else if (isPicked) {
                      borderColor = 'var(--red)';
                      bgColor = 'var(--red-soft)';
                    }
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`boss-option-${opt.id}`}
                      disabled={selectedChoice !== null}
                      onClick={() => handleSelectOption(opt.id)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:cursor-default hover:opacity-92"
                      style={{ backgroundColor: bgColor, borderColor, color: 'var(--text)' }}
                    >
                      <span>
                        <strong className="mr-1.5">({opt.label})</strong>
                        {opt.text}
                      </span>
                      {selectedChoice !== null && isCorrectOpt && (
                        <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--green-text)' }} />
                      )}
                      {selectedChoice !== null && isPicked && !isCorrectOpt && (
                        <XCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--red-text)' }} />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Instant Explanation + Trap Feedback */}
              {selectedChoice !== null && (
                <div
                  data-testid="boss-question-feedback"
                  className="rounded-xl border p-3.5 space-y-2 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
                >
                  <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--text)' }}>
                    <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                    <span>
                      Đáp án đúng: ({currentQ.correctAnswer})
                    </span>
                  </div>
                  {currentQ.audioScript && (
                    <div
                      data-testid="boss-audio-script-reveal"
                      className="rounded-lg border px-2.5 py-1.5 text-[11.5px] leading-relaxed"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      <strong>Lời thoại:</strong> &ldquo;{currentQ.audioScript}&rdquo;
                    </div>
                  )}
                  <p className="leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {currentQ.explanationVi}
                  </p>
                  {currentQ.trapNoteVi && (
                    <div
                      className="rounded-lg px-2.5 py-1.5 flex items-start gap-1.5"
                      style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--text)' }}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--amber-text)' }} />
                      <span>
                        <strong>Bẫy hay gặp:</strong> {currentQ.trapNoteVi}
                      </span>
                    </div>
                  )}
                  {currentQ.theoryFormula && (
                    <div
                      className="rounded-lg px-2.5 py-1.5 font-mono text-[11px]"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      {currentQ.theoryTitle ? `${currentQ.theoryTitle}: ` : ''}
                      {currentQ.theoryFormula}
                    </div>
                  )}

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      data-testid="boss-next-question-btn"
                      onClick={handleNextOrFinish}
                      className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <span>
                        {qIndex + 1 < questions.length ? 'Câu tiếp theo' : 'Xem kết quả Ải Boss'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
