'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  GraduationCap,
  Headphones,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { trackProductEvent } from '@/lib/observability.client';
import {
  dailyMinutesToWordGoal,
  evaluatePlacementResult,
  PLACEMENT_TEST_QUESTIONS,
  STUDY_GOAL_TRACK_MAP,
  STUDY_GOAL_TRACKS,
  type PlacementSkill,
} from '@/lib/placement-test';
import { VOCAB_STARTER_PACKS } from '@/lib/starter-packs';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { speakEnglish } from '@/lib/speech';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  DailyStudyMinutes,
  PlacementProfile,
  StudyGoalTrack,
} from '@/types/wordnest';

interface OnboardingWizardProps {
  open: boolean;
  initialMode?: 'welcome' | 'test';
  onClose: () => void;
}

const DAILY_TIME_OPTIONS: Array<{
  minutes: DailyStudyMinutes;
  label: string;
  sub: string;
}> = [
  { minutes: 15, label: '15 phút / ngày', sub: 'Nhẹ nhàng, dễ duy trì' },
  { minutes: 30, label: '30 phút / ngày', sub: 'Nhịp chuẩn sinh viên' },
  { minutes: 45, label: '45 phút / ngày', sub: 'Tăng tốc trước kỳ thi' },
];

const SKILL_META: Record<PlacementSkill, { label: string; badge: string }> = {
  listening: { label: 'Nghe phản xạ', badge: 'Listening' },
  vocabulary: { label: 'Từ vựng ngữ cảnh', badge: 'Vocabulary' },
  grammar: { label: 'Ngữ pháp & Bẫy đề', badge: 'Grammar' },
};

export function OnboardingWizard({
  open,
  initialMode = 'welcome',
  onClose,
}: OnboardingWizardProps) {
  const words = useWordNestStore((s) => s.words);
  const storedTrack = useWordNestStore((s) => s.studyGoalTrack);
  const storedMinutes = useWordNestStore((s) => s.dailyMinutes);
  const completeOnboarding = useWordNestStore((s) => s.completeOnboarding);
  const setOnboardingCompleted = useWordNestStore((s) => s.setOnboardingCompleted);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const showToast = useWordNestStore((s) => s.showToast);

  const [step, setStep] = useState<'goal' | 'test' | 'result'>(() =>
    initialMode === 'test' ? 'test' : 'goal'
  );
  const [selectedGoal, setSelectedGoal] = useState<StudyGoalTrack>(storedTrack || 'toeic_550');
  const [dailyMinutes, setDailyMinutes] = useState<DailyStudyMinutes>(storedMinutes || 30);

  // Placement test state (10 questions)
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [testProfile, setTestProfile] = useState<PlacementProfile | null>(null);
  const [finalTrack, setFinalTrack] = useState<StudyGoalTrack>(storedTrack || 'toeic_550');
  const [selectedPacks, setSelectedPacks] = useState<string[]>(() => [
    ...(STUDY_GOAL_TRACK_MAP[storedTrack || 'toeic_550']?.recommendedPacks || ['pack-daily-a2-b1']),
  ]);

  // State initializes cleanly from initialMode on each mount (AppShell mounts only while open)

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOnboardingCompleted(true);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOnboardingCompleted, onClose]);

  const existingNorms = useMemo(
    () => new Set(words.map((w) => w.word.trim().toLowerCase())),
    [words]
  );

  const selectedWordCount = useMemo(() => {
    const selectedNewWords = new Set<string>();
    for (const pack of VOCAB_STARTER_PACKS) {
      if (!selectedPacks.includes(pack.id)) continue;
      for (const pw of pack.words) {
        const norm = pw.word.trim().toLowerCase();
        if (!existingNorms.has(norm)) selectedNewWords.add(norm);
      }
    }
    return selectedNewWords.size;
  }, [existingNorms, selectedPacks]);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const placementAudioRef = useRef<HTMLAudioElement | null>(null);
  const [showReviewAccordion, setShowReviewAccordion] = useState(false);
  useDialogA11y(open, dialogRef);

  useEffect(() => {
    return () => {
      try {
        placementAudioRef.current?.pause();
      } catch {
        // ignore
      }
    };
  }, []);

  if (!open) return null;

  const currentQuestion = PLACEMENT_TEST_QUESTIONS[qIndex] || PLACEMENT_TEST_QUESTIONS[0];
  const answeredCount = Object.keys(answers).length;
  const activeTrackMeta = STUDY_GOAL_TRACK_MAP[finalTrack] || STUDY_GOAL_TRACKS[1];

  const playPlacementAudio = (rate: number) => {
    const q = currentQuestion;
    if (q.audioUrl) {
      try {
        if (!placementAudioRef.current) placementAudioRef.current = new Audio();
        placementAudioRef.current.pause();
        placementAudioRef.current.src = q.audioUrl;
        placementAudioRef.current.playbackRate = rate;
        placementAudioRef.current.currentTime = 0;
        void placementAudioRef.current.play().catch(() => {
          if (q.audioScript) speakEnglish(q.audioScript, rate);
        });
        return;
      } catch {
        // fallback to Web Speech below
      }
    }
    if (q.audioScript) speakEnglish(q.audioScript, rate);
  };

  const handleSelectGoal = (track: StudyGoalTrack) => {
    setSelectedGoal(track);
    setFinalTrack(track);
    const meta = STUDY_GOAL_TRACK_MAP[track];
    if (meta) {
      setSelectedPacks([...meta.recommendedPacks]);
    }
  };

  const handleStartTest = () => {
    setQIndex(0);
    setAnswers({});
    setTestProfile(null);
    setStep('test');
  };

  const handleSkipTestToResult = () => {
    setTestProfile(null);
    setFinalTrack(selectedGoal);
    const meta = STUDY_GOAL_TRACK_MAP[selectedGoal];
    if (meta) {
      setSelectedPacks([...meta.recommendedPacks]);
    }
    setStep('result');
  };

  const handleFinishTest = (finalAnswers: Record<string, 'A' | 'B' | 'C' | 'D'>) => {
    const profile = evaluatePlacementResult(finalAnswers, selectedGoal);
    trackProductEvent('placement_completed', {
      score: profile.score,
      total: profile.total,
      estimated_cefr: profile.estimatedCefr,
      recommended_track: profile.recommendedTrack,
    });
    setTestProfile(profile);
    setFinalTrack(profile.recommendedTrack);
    const recMeta = STUDY_GOAL_TRACK_MAP[profile.recommendedTrack];
    if (recMeta) {
      setSelectedPacks([...recMeta.recommendedPacks]);
    }
    setStep('result');
  };

  const handleAnswerOption = (optId: 'A' | 'B' | 'C' | 'D') => {
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optId }));
  };

  const handleNextQuestion = () => {
    try {
      placementAudioRef.current?.pause();
    } catch {
      // ignore
    }
    if (qIndex < PLACEMENT_TEST_QUESTIONS.length - 1) {
      setQIndex((prev) => prev + 1);
    } else {
      handleFinishTest(answers);
    }
  };

  const handleDontKnowQuestion = () => {
    try {
      placementAudioRef.current?.pause();
    } catch {
      // ignore
    }
    const nextAnswers = { ...answers };
    delete nextAnswers[currentQuestion.id];
    setAnswers(nextAnswers);
    if (qIndex < PLACEMENT_TEST_QUESTIONS.length - 1) {
      setQIndex((prev) => prev + 1);
    } else {
      handleFinishTest(nextAnswers);
    }
  };

  const togglePack = (packId: string) => {
    setSelectedPacks((prev) =>
      prev.includes(packId) ? prev.filter((id) => id !== packId) : [...prev, packId]
    );
  };

  const handleSkipAll = () => {
    setOnboardingCompleted(true);
    onClose();
  };

  const handleComplete = (targetTab: 'home' | 'exam' | 'flashcard') => {
    const meta = STUDY_GOAL_TRACK_MAP[finalTrack] || STUDY_GOAL_TRACKS[1];
    const computedGoal = dailyMinutesToWordGoal(dailyMinutes);
    const { totalAdded } = completeOnboarding(meta.learnerLevel, computedGoal, selectedPacks, {
      studyGoalTrack: finalTrack,
      dailyMinutes,
      placementProfile: testProfile ?? undefined,
    });
    trackProductEvent('onboarding_completed', {
      track: finalTrack,
      daily_minutes: dailyMinutes,
      starter_words_added: totalAdded,
      completed_placement: Boolean(testProfile),
      target_tab: targetTab,
    });
    onClose();
    setActiveTab(targetTab);
    if (totalAdded > 0) {
      showToast(
        `Đã lưu lộ trình ${meta.shortTitle} & nạp ${totalAdded} từ vựng khởi đầu vào sổ của bạn!`,
        'success'
      );
    } else {
      showToast(`Đã lưu lộ trình ${meta.shortTitle} (${dailyMinutes} phút/ngày)!`, 'success');
    }
  };

  const progressPct =
    step === 'goal'
      ? 33
      : step === 'test'
        ? Math.round(33 + ((qIndex + 1) / PLACEMENT_TEST_QUESTIONS.length) * 50)
        : 100;

  return (
    <div
      ref={dialogRef}
      data-testid="onboarding-wizard-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'rgba(20, 17, 13, 0.56)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Kiểm tra đầu vào & Thiết lập lộ trình WordNest"
    >
      <div
        className="w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      >
        {/* Header */}
        <div
          className="px-5 sm:px-6 pt-5 pb-4 border-b flex items-start justify-between gap-3"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg2)' }}
        >
          <div className="space-y-1">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Sparkles className="w-3 h-3" />
              {step === 'goal' && 'Bước 1/3 · Mục tiêu & Quỹ thời gian'}
              {step === 'test' &&
                `Bài test nhanh 3 phút · Câu ${qIndex + 1}/${PLACEMENT_TEST_QUESTIONS.length}`}
              {step === 'result' &&
                (testProfile ? 'Kết quả đo trình độ đầu vào' : 'Chốt lộ trình & Bộ từ khởi đầu')}
            </div>
            <h2 className="font-serif-display text-lg sm:text-2xl font-semibold leading-snug">
              {step === 'goal' && 'Bạn muốn WordNest đồng hành mục tiêu nào?'}
              {step === 'test' && SKILL_META[currentQuestion.skill].label}
              {step === 'result' &&
                (testProfile
                  ? `Trình độ ước tính: ${testProfile.estimatedCefr}`
                  : 'Lộ trình cá nhân của bạn đã sẵn sàng')}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleSkipAll}
            className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text3)',
            }}
            aria-label="Đóng thiết lập"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1 w-full" style={{ backgroundColor: 'var(--bg3)' }}>
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* ═══ STEP 1: GOAL & DAILY TIME ═══ */}
          {step === 'goal' && (
            <>
              <div className="space-y-2.5">
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text3)' }}
                >
                  Chọn mục tiêu bạn hướng tới
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STUDY_GOAL_TRACKS.filter((t) => SHOW_IELTS_TRACK || t.id !== 'ielts_65').map((track) => {
                    const active = selectedGoal === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        data-testid={`onboarding-goal-${track.id}`}
                        onClick={() => handleSelectGoal(track.id)}
                        className="text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-2.5"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-sm">{track.shortTitle}</span>
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                              style={{
                                backgroundColor: active ? 'var(--accent)' : 'var(--bg3)',
                                color: active ? '#fff' : 'var(--text2)',
                              }}
                            >
                              {track.badge}
                            </span>
                          </div>
                          <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                            {track.desc}
                          </p>
                        </div>
                        <div
                          className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5"
                          style={{
                            borderColor: active ? 'var(--accent)' : 'var(--border2)',
                            backgroundColor: active ? 'var(--accent)' : 'transparent',
                            color: '#fff',
                          }}
                        >
                          {active && <Check className="w-3 h-3" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <p
                  className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
                  style={{ color: 'var(--text3)' }}
                >
                  <Clock className="w-3.5 h-3.5" />
                  Thời gian bạn có thể học mỗi ngày
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {DAILY_TIME_OPTIONS.map((opt) => {
                    const active = dailyMinutes === opt.minutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        data-testid={`onboarding-minutes-${opt.minutes}`}
                        onClick={() => setDailyMinutes(opt.minutes)}
                        className="p-3 rounded-xl border text-left cursor-pointer transition-all"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div
                          className="text-xs sm:text-sm font-semibold"
                          style={{ color: active ? 'var(--accent-text)' : 'var(--text)' }}
                        >
                          {opt.label}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                          {opt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Prominent Diagnostic Test Invite Card */}
              <div
                className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border2)',
                }}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                    <Target className="w-3.5 h-3.5" />
                    <span>Khuyên dùng: Kiểm tra đầu vào nhanh 3 phút (10 câu)</span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                    Gồm 3 câu Nghe phản xạ, 4 câu Từ vựng và 3 câu Ngữ pháp bẫy để WordNest xếp đúng trình độ thật của bạn.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="onboarding-start-test-btn"
                  onClick={handleStartTest}
                  className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-xs hover:opacity-92"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Làm test 3 phút</span>
                </button>
              </div>
            </>
          )}

          {/* ═══ STEP 2: 3-MINUTE DIAGNOSTIC PLACEMENT TEST ═══ */}
          {step === 'test' && (
            <div className="space-y-4" data-testid="placement-test-question-panel">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className="px-2.5 py-1 rounded-full font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-text)',
                  }}
                >
                  {SKILL_META[currentQuestion.skill].label} · Mức {currentQuestion.difficulty}
                </span>
                <span className="tabular-nums font-medium" style={{ color: 'var(--text3)' }}>
                  Đã trả lời {answeredCount}/{PLACEMENT_TEST_QUESTIONS.length}
                </span>
              </div>

              <div
                className="rounded-2xl border p-4 sm:p-5 space-y-3"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--text2)' }}>
                  {currentQuestion.promptVi}
                </p>

                {currentQuestion.audioScript && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="placement-play-audio-btn"
                      onClick={() => playPlacementAudio(1.0)}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer hover:opacity-92"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Nghe câu hỏi (MP3 chuẩn)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playPlacementAudio(0.8)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border2)',
                        color: 'var(--text)',
                      }}
                    >
                      <Headphones className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                      <span>Nghe chậm (0.8x)</span>
                    </button>
                  </div>
                )}

                {currentQuestion.promptEn && (
                  <p
                    className="font-serif-display text-base sm:text-lg font-semibold leading-relaxed pt-1"
                    style={{ color: 'var(--text)' }}
                  >
                    {currentQuestion.promptEn}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2">
                {currentQuestion.options.map((opt) => {
                  const selected = answers[currentQuestion.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`placement-opt-${opt.id}`}
                      onClick={() => handleAnswerOption(opt.id)}
                      className="w-full text-left px-4 py-3 rounded-xl border transition-all cursor-pointer flex items-center gap-3 hover:opacity-92"
                      style={{
                        backgroundColor: selected ? 'var(--accent-soft)' : 'var(--card)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <span
                        className="w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: selected ? 'var(--accent)' : 'var(--bg)',
                          borderColor: selected ? 'var(--accent)' : 'var(--border2)',
                          color: selected ? '#fff' : 'var(--text2)',
                        }}
                      >
                        {opt.id}
                      </span>
                      <span className="text-xs sm:text-sm font-medium" style={{ color: 'var(--text)' }}>
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  data-testid="placement-dont-know-btn"
                  onClick={handleDontKnowQuestion}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border)',
                    color: 'var(--text2)',
                  }}
                >
                  Em chưa biết (Bỏ qua câu này)
                </button>
                <button
                  type="button"
                  data-testid="placement-next-question-btn"
                  disabled={!answers[currentQuestion.id]}
                  onClick={handleNextQuestion}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span>
                    {qIndex < PLACEMENT_TEST_QUESTIONS.length - 1
                      ? 'Câu tiếp theo'
                      : 'Chấm điểm & Xem kết quả'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ═══ STEP 3: DIAGNOSTIC RESULT & STARTER PACKS ═══ */}
          {step === 'result' && (
            <div className="space-y-5" data-testid="placement-result-panel">
              {testProfile && (
                <div
                  className="rounded-2xl border p-4 sm:p-5 space-y-4"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                        Điểm kiểm tra đầu vào
                      </div>
                      <div className="font-serif-display text-2xl sm:text-3xl font-bold mt-0.5 tabular-nums">
                        {testProfile.score}/{testProfile.total} câu đúng
                      </div>
                      <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--text2)' }}>
                        {testProfile.estimatedBandLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleStartTest}
                      className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--border)',
                        color: 'var(--text2)',
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Làm lại bài test
                    </button>
                  </div>

                  {/* 3-Skill Breakdown */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      {
                        label: 'Nghe phản xạ',
                        shortLabel: 'Nghe',
                        correct: testProfile.listeningCorrect,
                        total: testProfile.listeningTotal,
                      },
                      {
                        label: 'Từ vựng',
                        shortLabel: 'Từ vựng',
                        correct: testProfile.vocabCorrect,
                        total: testProfile.vocabTotal,
                      },
                      {
                        label: 'Ngữ pháp',
                        shortLabel: 'Ngữ pháp',
                        correct: testProfile.grammarCorrect,
                        total: testProfile.grammarTotal,
                      },
                    ].map((bar) => {
                      const pct = Math.round((bar.correct / Math.max(1, bar.total)) * 100);
                      return (
                        <div
                          key={bar.label}
                          className="rounded-xl border p-2.5 space-y-1.5"
                          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px]">
                            <span className="font-medium sm:hidden" style={{ color: 'var(--text2)' }}>
                              {bar.shortLabel}
                            </span>
                            <span className="font-medium hidden sm:inline truncate" style={{ color: 'var(--text2)' }}>
                              {bar.label}
                            </span>
                            <span className="font-bold tabular-nums shrink-0">
                              {bar.correct}/{bar.total}
                            </span>
                          </div>
                          <div
                            className="h-1.5 w-full rounded-full overflow-hidden"
                            style={{ backgroundColor: 'var(--bg3)' }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: pct >= 70 ? 'var(--green)' : 'var(--accent)',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                    {testProfile.adviceVi}
                  </p>

                  {/* Expandable 10-Question Detailed Answer Key & Explanations (UX-204) */}
                  <div
                    className="rounded-xl border overflow-hidden"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <button
                      type="button"
                      data-testid="placement-review-toggle-btn"
                      onClick={() => setShowReviewAccordion((v) => !v)}
                      aria-expanded={showReviewAccordion}
                      className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      <span>Xem bảng chữa chi tiết 10 câu đầu vào (đáp án &amp; giải thích)</span>
                      {showReviewAccordion ? (
                        <ChevronUp className="w-4 h-4 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 shrink-0" />
                      )}
                    </button>
                    {showReviewAccordion && (
                      <div
                        data-testid="placement-review-list"
                        className="border-t divide-y max-h-64 overflow-y-auto"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        {PLACEMENT_TEST_QUESTIONS.map((q, idx) => {
                          const picked = answers[q.id];
                          const right = picked === q.correctAnswer;
                          const correctOpt = q.options.find((o) => o.id === q.correctAnswer);
                          return (
                            <div key={q.id} className="p-3 space-y-1 text-xs">
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-semibold" style={{ color: 'var(--text)' }}>
                                  Câu {idx + 1}: {q.promptEn || q.audioScript}
                                </span>
                                {right ? (
                                  <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--green-text)' }} />
                                ) : (
                                  <XCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--red)' }} />
                                )}
                              </div>
                              <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                                Bạn chọn:{' '}
                                <strong>{picked ? `(${picked})` : 'Bỏ qua'}</strong> · Đáp án đúng:{' '}
                                <strong style={{ color: 'var(--green-text)' }}>
                                  ({q.correctAnswer}) {correctOpt?.text}
                                </strong>
                              </div>
                              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text3)' }}>
                                {q.explanationVi}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Recommended Track Selector */}
              <div
                className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border2)' }}
              >
                <div className="space-y-0.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-text)' }}>
                    Lộ trình đề xuất cho bạn
                  </div>
                  <div className="font-serif-display text-base sm:text-lg font-semibold flex items-center gap-2 flex-wrap">
                    <GraduationCap className="w-4.5 h-4.5" style={{ color: 'var(--accent-text)' }} />
                    <span>{activeTrackMeta.title}</span>
                    <span className="text-xs font-medium" style={{ color: 'var(--text2)' }}>
                      ({activeTrackMeta.durationLabel} · {dailyMinutes} phút/ngày)
                    </span>
                  </div>
                </div>
                <select
                  aria-label="Đổi lộ trình mục tiêu"
                  value={finalTrack}
                  onChange={(e) => {
                    const next = e.target.value as StudyGoalTrack;
                    setFinalTrack(next);
                    const m = STUDY_GOAL_TRACK_MAP[next];
                    if (m) setSelectedPacks([...m.recommendedPacks]);
                  }}
                  className="px-3 py-2 rounded-xl border text-xs font-semibold outline-none cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border2)',
                    color: 'var(--text)',
                  }}
                >
                  {STUDY_GOAL_TRACKS.filter((t) => SHOW_IELTS_TRACK || t.id !== 'ielts_65').map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.shortTitle} ({t.badge})
                    </option>
                  ))}
                </select>
              </div>

              {/* Starter Packs Pre-checked */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text3)' }}>
                    Bộ từ vựng khởi đầu đi kèm (+{selectedWordCount} từ mới)
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {VOCAB_STARTER_PACKS.filter(
                    (pack) => SHOW_IELTS_TRACK || pack.id !== 'pack-ielts-b2-c1'
                  ).map((pack) => {
                    const checked = selectedPacks.includes(pack.id);
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => togglePack(pack.id)}
                        className="p-3 rounded-xl border text-left cursor-pointer flex items-start justify-between gap-2 transition-all"
                        style={{
                          backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: checked ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{pack.title}</div>
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                            {pack.badge} · {pack.words.length} từ
                          </div>
                        </div>
                        <div
                          className="w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 mt-0.5"
                          style={{
                            borderColor: checked ? 'var(--accent)' : 'var(--border2)',
                            backgroundColor: checked ? 'var(--accent)' : 'transparent',
                            color: '#fff',
                          }}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 sm:px-6 py-4 border-t flex flex-wrap items-center justify-between gap-2.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg2)' }}
        >
          {step === 'goal' && (
            <>
              <button
                type="button"
                onClick={handleSkipAll}
                className="text-xs font-medium cursor-pointer hover:underline"
                style={{ color: 'var(--text3)' }}
              >
                Để sau
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="onboarding-skip-test-btn"
                  onClick={handleSkipTestToResult}
                  className="px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border2)',
                    color: 'var(--text)',
                  }}
                >
                  Tôi đã biết trình độ
                </button>
                <button
                  type="button"
                  onClick={handleStartTest}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span>Làm test 3 phút</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}

          {step === 'test' && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (qIndex > 0) setQIndex((i) => i - 1);
                  else setStep('goal');
                }}
                className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                {qIndex > 0 ? 'Câu trước' : 'Quay lại'}
              </button>
              <button
                type="button"
                onClick={handleSkipTestToResult}
                className="text-xs font-medium cursor-pointer hover:underline"
                style={{ color: 'var(--text3)' }}
              >
                Bỏ qua bài test →
              </button>
            </>
          )}

          {step === 'result' && (
            <>
              <button
                type="button"
                onClick={() => setStep('goal')}
                className="px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Chọn lại mục tiêu
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {selectedWordCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleComplete('flashcard')}
                    className="px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border2)',
                      color: 'var(--text)',
                    }}
                  >
                    <Layers className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                    Ôn thẻ ngay
                  </button>
                )}
                <button
                  type="button"
                  data-testid="onboarding-finish-btn"
                  onClick={() => handleComplete('home')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Lưu lộ trình &amp; Bắt đầu</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
