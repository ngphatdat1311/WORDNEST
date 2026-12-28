'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { trackProductEvent } from '@/lib/observability.client';
import { PLACEMENT_TEST_QUESTIONS, type PlacementQuestion } from '@/lib/placement-test';
import { speakEnglish } from '@/lib/speech';
import { useDialogA11y } from '@/lib/use-focus-trap';

const TRIAL_QUESTION_IDS = ['pt-l1', 'pt-v1', 'pt-v2', 'pt-g1', 'pt-g2'] as const;
const TRIAL_QUESTIONS: readonly PlacementQuestion[] = TRIAL_QUESTION_IDS.map(
  (id) => PLACEMENT_TEST_QUESTIONS.find((q) => q.id === id)!
).filter(Boolean);

interface QuickTrialModalProps {
  open: boolean;
  onClose: () => void;
  onProceedToSignup: () => void;
}

export function QuickTrialModal({
  open,
  onClose,
  onProceedToSignup,
}: QuickTrialModalProps) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<Record<string, 'A' | 'B' | 'C' | 'D' | 'SKIP'>>({});
  const [finished, setFinished] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    trackProductEvent('quick_trial_started', { question_count: TRIAL_QUESTIONS.length });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      try {
        audioRef.current?.pause();
      } catch {
        // ignore
      }
    };
  }, []);

  if (!open) return null;

  const q = TRIAL_QUESTIONS[idx] || TRIAL_QUESTIONS[0];
  const currentChoice = picked[q.id];
  const score = TRIAL_QUESTIONS.filter((item) => picked[item.id] === item.correctAnswer).length;

  const playQuestionAudio = (rate: number) => {
    if (q.audioUrl) {
      try {
        if (!audioRef.current) audioRef.current = new Audio();
        audioRef.current.pause();
        audioRef.current.src = q.audioUrl;
        audioRef.current.playbackRate = rate;
        audioRef.current.currentTime = 0;
        void audioRef.current.play().catch(() => {
          if (q.audioScript) speakEnglish(q.audioScript, rate);
        });
        return;
      } catch {
        // fallback below
      }
    }
    if (q.audioScript) speakEnglish(q.audioScript, rate);
  };

  const stopAudio = () => {
    try {
      audioRef.current?.pause();
      if (audioRef.current) audioRef.current.currentTime = 0;
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  };

  const handleRestart = () => {
    stopAudio();
    setIdx(0);
    setPicked({});
    setFinished(false);
  };

  return (
    <div
      ref={dialogRef}
      data-testid="quick-trial-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Thử nhanh 5 câu TOEIC miễn phí"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'rgba(20, 17, 13, 0.58)' }}
    >
      <div
        className="w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg2)' }}
        >
          <div>
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Sparkles className="w-3 h-3" />
              Trải nghiệm ngay · Không cần đăng ký
            </span>
            <h2 className="font-serif-display text-lg font-bold mt-1">
              {finished
                ? `Kết quả thử nhanh: ${score}/${TRIAL_QUESTIONS.length} câu đúng`
                : `Câu ${idx + 1}/${TRIAL_QUESTIONS.length} · ${
                    q.skill === 'listening'
                      ? 'Nghe phản xạ'
                      : q.skill === 'vocabulary'
                        ? 'Từ vựng thực tế'
                        : 'Ngữ pháp bẫy TOEIC'
                  }`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bài thử nhanh"
            className="min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text3)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {!finished ? (
            <>
              <div
                className="rounded-2xl border p-4 space-y-2.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <p className="text-xs font-medium" style={{ color: 'var(--text2)' }}>
                  {q.promptVi}
                </p>
                {q.audioScript && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => playQuestionAudio(1.0)}
                      className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Nghe câu hỏi (MP3 chuẩn)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playQuestionAudio(0.8)}
                      className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)', color: 'var(--text)' }}
                    >
                      <Headphones className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                      <span>Nghe chậm 0.8x</span>
                    </button>
                  </div>
                )}
                {q.promptEn && (
                  <p className="font-serif-display text-base font-semibold leading-relaxed" style={{ color: 'var(--text)' }}>
                    {q.promptEn}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2">
                {q.options.map((opt) => {
                  const chosen = currentChoice === opt.id;
                  const answered = Boolean(currentChoice);
                  const isCorrect = opt.id === q.correctAnswer;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={answered}
                      data-testid={`quick-trial-opt-${opt.id}`}
                      onClick={() => setPicked((prev) => ({ ...prev, [q.id]: opt.id }))}
                      className="w-full min-h-[46px] text-left px-3.5 py-2.5 rounded-xl border flex items-center gap-3 cursor-pointer disabled:cursor-default transition-all"
                      style={{
                        backgroundColor: answered
                          ? isCorrect
                            ? 'var(--green-soft)'
                            : chosen
                              ? 'rgba(220,38,38,0.08)'
                              : 'var(--card)'
                          : 'var(--card)',
                        borderColor: answered
                          ? isCorrect
                            ? 'var(--green)'
                            : chosen
                              ? 'var(--red)'
                              : 'var(--border)'
                          : 'var(--border)',
                      }}
                    >
                      <span
                        className="w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: answered && isCorrect ? 'var(--green)' : 'var(--bg)',
                          borderColor: answered && isCorrect ? 'var(--green)' : 'var(--border2)',
                          color: answered && isCorrect ? '#fff' : 'var(--text2)',
                        }}
                      >
                        {opt.id}
                      </span>
                      <span className="text-xs sm:text-sm font-medium flex-1" style={{ color: 'var(--text)' }}>
                        {opt.text}
                      </span>
                      {answered && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--green-text)' }} />
                      )}
                      {answered && chosen && !isCorrect && (
                        <XCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--red)' }} />
                      )}
                    </button>
                  );
                })}
              </div>

              {!currentChoice ? (
                <button
                  type="button"
                  onClick={() => setPicked((prev) => ({ ...prev, [q.id]: 'SKIP' }))}
                  className="text-xs font-medium hover:underline cursor-pointer"
                  style={{ color: 'var(--text3)' }}
                >
                  Em chưa biết câu này — xem giải thích ngay →
                </button>
              ) : (
                <div
                  data-testid="quick-trial-explanation"
                  className="rounded-2xl border p-3.5 space-y-2 text-xs"
                  style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border2)' }}
                >
                  <div className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                    {currentChoice === q.correctAnswer
                      ? '✓ Chính xác! Cách giải nhanh:'
                      : `Đáp án đúng là (${q.correctAnswer}) · Giải thích dễ hiểu:`}
                  </div>
                  <p className="leading-relaxed" style={{ color: 'var(--text)' }}>
                    {q.explanationVi}
                  </p>
                  <button
                    type="button"
                    data-testid="quick-trial-next-btn"
                    onClick={() => {
                      stopAudio();
                      if (idx < TRIAL_QUESTIONS.length - 1) setIdx((n) => n + 1);
                      else {
                        trackProductEvent('quick_trial_completed', {
                          score,
                          total: TRIAL_QUESTIONS.length,
                        });
                        setFinished(true);
                      }
                    }}
                    className="min-h-[44px] w-full px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <span>{idx < TRIAL_QUESTIONS.length - 1 ? 'Sang câu tiếp theo' : 'Xem kết quả'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4 text-center py-2">
              <div
                className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--green-soft)', color: 'var(--green-text)' }}
              >
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                  {score >= 4
                    ? 'Nền tảng của bạn khá chắc! Phù hợp luyện tăng tốc TOEIC 600–850.'
                    : score >= 2
                      ? 'Bạn đã nắm ý cơ bản! Lộ trình TOEIC 450–550 sẽ kéo điểm lên rất nhanh.'
                      : 'Đừng lo nếu mới mất gốc — WordNest có sẵn bộ từ nền tảng & Cô My giải thích từng chữ tiếng Việt.'}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                  Tạo tài khoản miễn phí trong 30 giây để mở bộ đề Thực chiến TOEIC 450–550 trọn 200 câu và lưu sổ từ FSRS v5.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="quick-trial-signup-btn"
                  onClick={() => {
                    trackProductEvent('quick_trial_signup_clicked', {
                      score,
                      total: TRIAL_QUESTIONS.length,
                    });
                    onProceedToSignup();
                  }}
                  className="min-h-[44px] flex-1 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span>Tạo tài khoản miễn phí ngay</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)', color: 'var(--text2)' }}
                >
                  Thử lại
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
