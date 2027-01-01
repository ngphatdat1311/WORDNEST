'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Compass,
  FileText,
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
import {
  PREFERRED_STUDY_MODE_LABELS as MODE_LABELS,
  PRIORITY_SKILL_FOCUS_LABELS as SKILL_FOCUS_LABELS,
} from '@/lib/ui-labels-vi';
import { useDialogA11y } from '@/lib/use-focus-trap';
import { useWordNestStore } from '@/store/useWordNestStore';
import type {
  DailyStudyMinutes,
  LearningPreferences,
  NavTab,
  PlacementProfile,
  PreferredStudyMode,
  PrioritySkillFocus,
  SelfAssessedLevel,
  StudyGoalTrack,
} from '@/types/wordnest';

interface OnboardingWizardProps {
  open: boolean;
  initialMode?: 'welcome' | 'test';
  onClose: () => void;
}

type WizardStep = 'goal' | 'level' | 'style' | 'test' | 'result';

const DAILY_TIME_OPTIONS: Array<{
  minutes: DailyStudyMinutes;
  label: string;
  sub: string;
}> = [
  { minutes: 15, label: '15 phút', sub: 'Nhẹ nhàng, dễ duy trì' },
  { minutes: 30, label: '30 phút', sub: 'Nhịp chuẩn sinh viên' },
  { minutes: 45, label: '45 phút', sub: 'Tăng tốc trước kỳ thi' },
];

const SELF_LEVEL_OPTIONS: Array<{
  id: Exclude<SelfAssessedLevel, 'unsure'>;
  title: string;
  badge: string;
  desc: string;
}> = [
  {
    id: 'beginner',
    title: 'Mới bắt đầu / mất gốc',
    badge: 'Nền tảng',
    desc: 'Cần ôn lại từ vựng cốt lõi và làm quen câu ngắn cơ bản.',
  },
  {
    id: 'elementary',
    title: 'Cơ bản (~350–500)',
    badge: 'A2 – B1',
    desc: 'Hiểu được ý chính đơn giản, muốn chắc nền để luyện đề TOEIC.',
  },
  {
    id: 'intermediate',
    title: 'Trung cấp (~550–700)',
    badge: 'B1 – B2',
    desc: 'Đã quen dạng bài, cần tăng tốc độ đọc và nhận diện bẫy đề.',
  },
  {
    id: 'advanced',
    title: 'Khá vững (~750+)',
    badge: 'B2 – C1',
    desc: 'Tập trung đề khó, paraphrase và bứt phá điểm cao.',
  },
];

const STUDY_MODE_OPTIONS: Array<{
  id: PreferredStudyMode;
  title: string;
  desc: string;
  icon: 'journey' | 'exam' | 'balanced';
}> = [
  {
    id: 'guided_journey',
    title: 'Học theo Hành trình từng bước',
    desc: 'Mỗi ngày làm theo chặng 6 bước, dễ giữ nhịp.',
    icon: 'journey',
  },
  {
    id: 'direct_exam',
    title: 'Vào luyện đề TOEIC trực tiếp',
    desc: 'Mở thẳng phòng thi chuẩn & luyện từng Part, không qua game.',
    icon: 'exam',
  },
  {
    id: 'balanced',
    title: 'Kết hợp linh hoạt',
    desc: 'Vừa ôn từ/nghe mỗi ngày vừa xen kẽ luyện đề.',
    icon: 'balanced',
  },
];

const PRIORITY_SKILL_OPTIONS: Array<{
  id: PrioritySkillFocus;
  label: string;
  sub: string;
}> = [
  { id: 'all_round', label: 'Tổng hợp đều', sub: 'Cân bằng cả Nghe, Đọc & Từ' },
  { id: 'listening', label: 'Nghe hiểu', sub: 'Phản xạ âm thanh & chép chính tả' },
  { id: 'vocab', label: 'Từ vựng', sub: 'Ghi nhớ từ cốt lõi bằng thẻ ôn tập' },
  { id: 'grammar_reading', label: 'Ngữ pháp & Đọc', sub: 'Chắc bẫy Part 5–6 & tốc độ Part 7' },
];

const SKILL_META: Record<PlacementSkill, { label: string; badge: string }> = {
  listening: { label: 'Nghe phản xạ', badge: 'Listening' },
  vocabulary: { label: 'Từ vựng ngữ cảnh', badge: 'Vocabulary' },
  grammar: { label: 'Ngữ pháp & Bẫy đề', badge: 'Grammar' },
};

const LEVEL_LABELS: Record<SelfAssessedLevel, string> = {
  beginner: 'Mới bắt đầu / mất gốc',
  elementary: 'Cơ bản (~350–500)',
  intermediate: 'Trung cấp (~550–700)',
  advanced: 'Khá vững (~750+)',
  unsure: 'Đo qua bài test 3 phút',
};

function defaultLevelForTrack(track: StudyGoalTrack): Exclude<SelfAssessedLevel, 'unsure'> {
  if (track === 'foundation') return 'beginner';
  if (track === 'toeic_550') return 'elementary';
  if (track === 'toeic_750') return 'intermediate';
  return 'advanced';
}

function parseOnboardingUrlPreset(): {
  track?: StudyGoalTrack;
  focus?: PrioritySkillFocus;
} {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTrack = (params.get('track') || '').trim().toLowerCase();
    const rawFocus = (params.get('focus') || '').trim().toLowerCase();

    let track: StudyGoalTrack | undefined;
    if (rawTrack === 'foundation') {
      track = 'foundation';
    } else if (rawTrack === '450-550' || rawTrack === 'toeic_450' || rawTrack === 'toeic_550') {
      track = 'toeic_550';
    } else if (
      rawTrack === '600-700' ||
      rawTrack === '750-850' ||
      rawTrack === 'toeic_600' ||
      rawTrack === 'toeic_750'
    ) {
      track = 'toeic_750';
    } else if (rawTrack === '850-990' || rawTrack === 'toeic_850' || rawTrack === 'toeic_900') {
      track = 'toeic_900';
    }

    let focus: PrioritySkillFocus | undefined;
    if (rawFocus === 'listening') {
      focus = 'listening';
    } else if (rawFocus === 'reading' || rawFocus === 'grammar_reading') {
      focus = 'grammar_reading';
    } else if (rawFocus === 'vocab') {
      focus = 'vocab';
    } else if (rawFocus === 'all_round' || rawFocus === 'balanced') {
      focus = 'all_round';
    }

    return { track, focus };
  } catch {
    return {};
  }
}

export function OnboardingWizard({
  open,
  initialMode = 'welcome',
  onClose,
}: OnboardingWizardProps) {
  const words = useWordNestStore((s) => s.words);
  const storedTrack = useWordNestStore((s) => s.studyGoalTrack);
  const storedMinutes = useWordNestStore((s) => s.dailyMinutes);
  const storedLearningPrefs = useWordNestStore((s) => s.learningPreferences);
  const storedPlacementProfile = useWordNestStore((s) => s.placementProfile);
  const completeOnboarding = useWordNestStore((s) => s.completeOnboarding);
  const setOnboardingCompleted = useWordNestStore((s) => s.setOnboardingCompleted);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const showToast = useWordNestStore((s) => s.showToast);

  const urlPreset = useMemo(() => parseOnboardingUrlPreset(), []);
  const initialTrack: StudyGoalTrack = urlPreset.track || storedTrack || 'toeic_550';

  const [step, setStep] = useState<WizardStep>(() =>
    initialMode === 'test' ? 'test' : 'goal'
  );
  const [selectedGoal, setSelectedGoal] = useState<StudyGoalTrack>(initialTrack);
  const [dailyMinutes, setDailyMinutes] = useState<DailyStudyMinutes>(storedMinutes || 30);
  const [selfAssessedLevel, setSelfAssessedLevel] = useState<SelfAssessedLevel>(
    () =>
      urlPreset.track
        ? defaultLevelForTrack(urlPreset.track)
        : storedLearningPrefs?.selfAssessedLevel ?? defaultLevelForTrack(initialTrack)
  );
  const [hasTouchedLevel, setHasTouchedLevel] = useState<boolean>(
    () => Boolean(storedLearningPrefs?.selfAssessedLevel)
  );
  const [preferredMode, setPreferredMode] = useState<PreferredStudyMode>(
    () => storedLearningPrefs?.preferredMode ?? 'balanced'
  );
  const [prioritySkill, setPrioritySkill] = useState<PrioritySkillFocus>(
    () => urlPreset.focus ?? storedLearningPrefs?.prioritySkill ?? 'all_round'
  );

  // Placement test state (10 questions)
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [testProfile, setTestProfile] = useState<PlacementProfile | null>(
    () => storedPlacementProfile ?? null
  );
  const [hasFreshTestAnswers, setHasFreshTestAnswers] = useState(false);
  const [finalTrack, setFinalTrack] = useState<StudyGoalTrack>(initialTrack);
  const [selectedPacks, setSelectedPacks] = useState<string[]>(() => [
    ...(STUDY_GOAL_TRACK_MAP[initialTrack]?.recommendedPacks || ['pack-daily-a2-b1']),
  ]);
  const [showPacksGrid, setShowPacksGrid] = useState(false);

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

  const primaryDestination: {
    targetTab: NavTab;
    ctaLabel: string;
    hintVi: string;
  } =
    preferredMode === 'direct_exam'
      ? {
          targetTab: 'exam',
          ctaLabel: 'Vào Kho đề TOEIC phù hợp',
          hintVi: 'Mở thẳng Kho đề TOEIC theo đúng trình độ của bạn, sẵn sàng luyện đề ngay.',
        }
      : preferredMode === 'guided_journey'
        ? {
            targetTab: 'journey',
            ctaLabel: 'Bắt đầu Hành trình của bạn',
            hintVi: 'Đi thẳng vào bản đồ Hành trình 6 chặng, mỗi ngày học nhẹ theo từng bước.',
          }
        : prioritySkill === 'vocab'
          ? {
              targetTab: 'flashcard',
              ctaLabel: 'Lưu & Bắt đầu ôn từ vựng',
              hintVi: 'Mở ngay bộ thẻ từ vựng khởi đầu để củng cố vốn từ cốt lõi trước khi luyện đề.',
            }
          : {
              targetTab: 'home',
              ctaLabel: 'Lưu lộ trình & Bắt đầu',
              hintVi: 'Về trang Hôm nay với kế hoạch học gọn gàng theo đúng mục tiêu và quỹ thời gian của bạn.',
            };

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
    if (!hasTouchedLevel) {
      setSelfAssessedLevel(defaultLevelForTrack(track));
    }
    const meta = STUDY_GOAL_TRACK_MAP[track];
    if (meta) {
      setSelectedPacks([...meta.recommendedPacks]);
    }
  };

  const handleStartTest = () => {
    setSelfAssessedLevel('unsure');
    setHasTouchedLevel(true);
    setQIndex(0);
    setAnswers({});
    setHasFreshTestAnswers(false);
    setShowReviewAccordion(false);
    setStep('test');
  };

  const handleSkipTestToResult = () => {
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
    setHasFreshTestAnswers(true);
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

  const handleComplete = (targetTab: NavTab) => {
    const meta = STUDY_GOAL_TRACK_MAP[finalTrack] || STUDY_GOAL_TRACKS[1];
    const computedGoal = dailyMinutesToWordGoal(dailyMinutes);
    const learningPreferences: LearningPreferences = {
      preferredMode,
      prioritySkill,
      selfAssessedLevel,
    };
    const { totalAdded } = completeOnboarding(meta.learnerLevel, computedGoal, selectedPacks, {
      studyGoalTrack: finalTrack,
      dailyMinutes,
      placementProfile: testProfile ?? undefined,
      learningPreferences,
    });
    trackProductEvent('onboarding_completed', {
      track: finalTrack,
      daily_minutes: dailyMinutes,
      starter_words_added: totalAdded,
      completed_placement: Boolean(testProfile),
      preferred_mode: preferredMode,
      priority_skill: prioritySkill,
      self_assessed_level: selfAssessedLevel,
      target_tab: targetTab,
    });
    if (targetTab === 'exam') {
      try {
        window.sessionStorage.setItem('wn_exam_initial_shelf', 'library');
      } catch {
        // ignore storage errors
      }
    }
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
      ? 25
      : step === 'level'
        ? 50
        : step === 'style'
          ? 75
          : step === 'test'
            ? Math.round(50 + ((qIndex + 1) / PLACEMENT_TEST_QUESTIONS.length) * 35)
            : 100;

  const headerPillText =
    step === 'goal'
      ? 'Bước 1/4 · Mục tiêu học'
      : step === 'level'
        ? 'Bước 2/4 · Trình độ hiện tại'
        : step === 'style'
          ? 'Bước 3/4 · Cách học & Thời gian'
          : step === 'test'
            ? `Bài test 3 phút · Câu ${qIndex + 1}/${PLACEMENT_TEST_QUESTIONS.length}`
            : 'Bước 4/4 · Điểm bắt đầu gợi ý';

  const headerTitle =
    step === 'goal'
      ? 'Mục tiêu học của bạn'
      : step === 'level'
        ? 'Trình độ hiện tại của bạn'
        : step === 'style'
          ? 'Cách học & Kỹ năng muốn ưu tiên'
          : step === 'test'
            ? SKILL_META[currentQuestion.skill].label
            : testProfile
              ? `Trình độ ước tính: ${testProfile.estimatedCefr}`
              : 'Điểm bắt đầu gợi ý cho bạn';

  const headerSubtitle =
    step === 'goal'
      ? 'Giúp WordNest chọn sẵn bộ đề và từ vựng đúng mục tiêu, không làm bạn rối.'
      : step === 'level'
        ? 'Không chấm điểm giả — chọn mức gần đúng nhất hoặc làm bài kiểm tra 3 phút.'
        : step === 'style'
          ? 'Để WordNest mở đúng nơi bạn muốn bắt đầu, không ép đi qua bước thừa.'
          : step === 'test'
            ? 'Không cần đoán bừa — câu nào chưa chắc bạn cứ bấm bỏ qua để kết quả sát nhất.'
            : 'Bạn luôn có thể đổi lại mục tiêu và cách học bất cứ lúc nào trong Hồ sơ cá nhân.';

  return (
    <div
      ref={dialogRef}
      data-testid="onboarding-wizard-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--backdrop)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Thiết lập mục tiêu & lộ trình học WordNest"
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
          <div className="space-y-1 min-w-0">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <Sparkles className="w-3 h-3" />
              <span>{headerPillText}</span>
            </div>
            <h2 className="font-serif-display text-lg sm:text-2xl font-semibold leading-snug">
              {headerTitle}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
              {headerSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSkipAll}
            className="min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0 hover:opacity-80"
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
            className="h-full transition-[width] duration-300"
            style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* ═══ STEP 1: GOAL ═══ */}
          {step === 'goal' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STUDY_GOAL_TRACKS.filter((t) => SHOW_IELTS_TRACK || t.id !== 'ielts_65').map(
                (track) => {
                  const active = selectedGoal === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      data-testid={`onboarding-goal-${track.id}`}
                      aria-pressed={active}
                      onClick={() => handleSelectGoal(track.id)}
                      className="text-left p-4 rounded-2xl border transition-colors cursor-pointer flex items-start justify-between gap-2.5"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <div className="space-y-1.5 min-w-0">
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
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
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
                }
              )}
            </div>
          )}

          {/* ═══ STEP 2: SELF-ASSESSED LEVEL OR 3-MIN TEST ═══ */}
          {step === 'level' && (
            <div className="space-y-4">
              {testProfile && (
                <div
                  className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
                >
                  <span style={{ color: 'var(--text2)' }}>
                    Kết quả bài test gần nhất:{' '}
                    <strong style={{ color: 'var(--accent-text)' }}>
                      {testProfile.estimatedCefr}
                    </strong>{' '}
                    ({testProfile.score}/{testProfile.total} câu đúng)
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SELF_LEVEL_OPTIONS.map((opt) => {
                  const active = selfAssessedLevel === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`onboarding-level-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => {
                        setSelfAssessedLevel(opt.id);
                        setHasTouchedLevel(true);
                      }}
                      className="text-left p-3.5 rounded-2xl border transition-colors cursor-pointer flex items-start justify-between gap-2.5"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-sm">{opt.title}</span>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: active ? 'var(--accent)' : 'var(--bg3)',
                              color: active ? '#fff' : 'var(--text2)',
                            }}
                          >
                            {opt.badge}
                          </span>
                        </div>
                        <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text2)' }}>
                          {opt.desc}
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

              {/* Single clear 3-min test option */}
              <button
                type="button"
                data-testid="onboarding-start-test-btn"
                onClick={handleStartTest}
                className="w-full text-left rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors hover:opacity-95"
                style={{
                  backgroundColor: 'var(--bg2)',
                  borderColor: 'var(--accent)',
                }}
              >
                <div className="space-y-1 min-w-0">
                  <div
                    className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    <Target className="w-4 h-4 shrink-0" />
                    <span>Chưa chắc trình độ — Làm bài kiểm tra nhanh 3 phút (10 câu)</span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                    3 câu Nghe phản xạ, 4 câu Từ vựng và 3 câu Ngữ pháp — có bảng chữa chi tiết ngay khi xong.
                  </p>
                </div>
                <span
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Bắt đầu test</span>
                </span>
              </button>
            </div>
          )}

          {/* ═══ STEP 3: STUDY STYLE, PRIORITY SKILL & DAILY TIME ═══ */}
          {step === 'style' && (
            <div className="space-y-5">
              {/* Part A: Preferred study mode */}
              <div className="space-y-2.5">
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text3)' }}
                >
                  Cách bạn muốn bắt đầu
                </p>
                <div className="grid grid-cols-1 gap-2.5">
                  {STUDY_MODE_OPTIONS.map((opt) => {
                    const active = preferredMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`onboarding-mode-${opt.id}`}
                        aria-pressed={active}
                        onClick={() => setPreferredMode(opt.id)}
                        className="text-left p-3.5 rounded-2xl border transition-colors cursor-pointer flex items-start justify-between gap-3"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                            style={{
                              backgroundColor: active ? 'var(--accent)' : 'var(--bg2)',
                              color: active ? '#fff' : 'var(--accent-text)',
                            }}
                          >
                            {opt.icon === 'journey' ? (
                              <Compass className="w-4 h-4" />
                            ) : opt.icon === 'exam' ? (
                              <FileText className="w-4 h-4" />
                            ) : (
                              <BookOpen className="w-4 h-4" />
                            )}
                          </div>
                          <div className="space-y-0.5 min-w-0">
                            <div className="text-sm font-semibold">{opt.title}</div>
                            <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                              {opt.desc}
                            </p>
                          </div>
                        </div>
                        <div
                          className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-1"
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

              {/* Part B: Priority skill */}
              <div className="space-y-2.5">
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text3)' }}
                >
                  Kỹ năng muốn ưu tiên trước
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {PRIORITY_SKILL_OPTIONS.map((opt) => {
                    const active = prioritySkill === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`onboarding-skill-${opt.id}`}
                        aria-pressed={active}
                        onClick={() => setPrioritySkill(opt.id)}
                        className="p-3 rounded-xl border text-left cursor-pointer transition-colors flex items-start justify-between gap-2"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div className="min-w-0">
                          <div
                            className="text-xs sm:text-sm font-semibold"
                            style={{ color: active ? 'var(--accent-text)' : 'var(--text)' }}
                          >
                            {opt.label}
                          </div>
                          <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text3)' }}>
                            {opt.sub}
                          </div>
                        </div>
                        <span
                          aria-hidden="true"
                          className="w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 mt-0.5"
                          style={{
                            borderColor: active ? 'var(--accent)' : 'var(--border2)',
                            backgroundColor: active ? 'var(--accent)' : 'transparent',
                            color: '#fff',
                          }}
                        >
                          {active && <Check className="w-2.5 h-2.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Part C: Daily time */}
              <div className="space-y-2.5">
                <p
                  className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
                  style={{ color: 'var(--text3)' }}
                >
                  <Clock className="w-3.5 h-3.5" />
                  Quỹ thời gian mỗi ngày
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {DAILY_TIME_OPTIONS.map((opt) => {
                    const active = dailyMinutes === opt.minutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        data-testid={`onboarding-minutes-${opt.minutes}`}
                        aria-pressed={active}
                        onClick={() => setDailyMinutes(opt.minutes)}
                        className="p-3 rounded-xl border text-left cursor-pointer transition-colors flex items-start justify-between gap-1.5"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div className="min-w-0">
                          <div
                            className="text-xs sm:text-sm font-semibold"
                            style={{ color: active ? 'var(--accent-text)' : 'var(--text)' }}
                          >
                            {opt.label}
                          </div>
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text3)' }}>
                            {opt.sub}
                          </div>
                        </div>
                        <span
                          aria-hidden="true"
                          className="w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5"
                          style={{
                            borderColor: active ? 'var(--accent)' : 'var(--border2)',
                            backgroundColor: active ? 'var(--accent)' : 'transparent',
                            color: '#fff',
                          }}
                        >
                          {active && <Check className="w-2.5 h-2.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ═══ STEP 2B: 3-MINUTE DIAGNOSTIC PLACEMENT TEST ═══ */}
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
                      className="w-full text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer flex items-center gap-3 hover:opacity-92"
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

          {/* ═══ STEP 4: RECOMMENDED STARTING POINT & OPTIONAL STARTER PACKS ═══ */}
          {step === 'result' && (
            <div className="space-y-4" data-testid="placement-result-panel">
              {testProfile && (
                <div
                  className="rounded-2xl border p-4 sm:p-5 space-y-4"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border2)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                        Kết quả kiểm tra đầu vào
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
                            <span
                              className="font-medium hidden sm:inline truncate"
                              style={{ color: 'var(--text2)' }}
                            >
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

                  {/* Expandable 10-Question Detailed Answer Key & Explanations (only when test taken in this session) */}
                  {hasFreshTestAnswers && (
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
                                    <CheckCircle2
                                      className="w-4 h-4 shrink-0"
                                      style={{ color: 'var(--green-text)' }}
                                    />
                                  ) : (
                                    <XCircle
                                      className="w-4 h-4 shrink-0"
                                      style={{ color: 'var(--red)' }}
                                    />
                                  )}
                                </div>
                                <div className="text-[11px]" style={{ color: 'var(--text2)' }}>
                                  Bạn chọn:{' '}
                                  <strong>{picked ? `(${picked})` : 'Bỏ qua'}</strong> · Đáp án đúng:{' '}
                                  <strong style={{ color: 'var(--green-text)' }}>
                                    ({q.correctAnswer}) {correctOpt?.text}
                                  </strong>
                                </div>
                                <p
                                  className="text-[11px] leading-relaxed"
                                  style={{ color: 'var(--text3)' }}
                                >
                                  {q.explanationVi}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Crisp Starting Point Summary Card */}
              <div
                className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
                style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border2)' }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <div
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      Gợi ý điểm bắt đầu cho bạn
                    </div>
                    <div className="font-serif-display text-base sm:text-lg font-semibold flex items-center gap-2 flex-wrap">
                      <GraduationCap
                        className="w-4.5 h-4.5 shrink-0"
                        style={{ color: 'var(--accent-text)' }}
                      />
                      <span>{activeTrackMeta.title}</span>
                    </div>
                  </div>
                  <select
                    aria-label="Đổi lộ trình mục tiêu"
                    value={finalTrack}
                    onChange={(e) => {
                      const next = e.target.value as StudyGoalTrack;
                      setFinalTrack(next);
                      setSelectedGoal(next);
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
                    {STUDY_GOAL_TRACKS.filter((t) => SHOW_IELTS_TRACK || t.id !== 'ielts_65').map(
                      (t) => (
                        <option key={t.id} value={t.id}>
                          {t.shortTitle} ({t.badge})
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                      Cách học ưu tiên
                    </div>
                    <div className="font-semibold mt-0.5" style={{ color: 'var(--text)' }}>
                      {MODE_LABELS[preferredMode]}
                    </div>
                  </div>
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                      Kỹ năng ưu tiên
                    </div>
                    <div className="font-semibold mt-0.5" style={{ color: 'var(--text)' }}>
                      {SKILL_FOCUS_LABELS[prioritySkill]}
                    </div>
                  </div>
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                      Quỹ thời gian
                    </div>
                    <div className="font-semibold mt-0.5" style={{ color: 'var(--text)' }}>
                      {dailyMinutes} phút / ngày
                    </div>
                  </div>
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  >
                    <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                      Mức hiện tại
                    </div>
                    <div className="font-semibold mt-0.5" style={{ color: 'var(--text)' }}>
                      {testProfile ? testProfile.estimatedCefr : LEVEL_LABELS[selfAssessedLevel]}
                    </div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>
                  {primaryDestination.hintVi}
                </p>
              </div>

              {/* Optional Collapsible Starter Vocab Packs */}
              <div
                className="rounded-2xl border overflow-hidden"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setShowPacksGrid((v) => !v)}
                  aria-expanded={showPacksGrid}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers
                      className="w-4 h-4 shrink-0"
                      style={{ color: 'var(--accent-text)' }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        Bộ từ vựng khởi đầu đi kèm (+{selectedWordCount} từ mới)
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text3)' }}>
                        Đã chọn sẵn theo mục tiêu của bạn · Tùy chọn bật/tắt
                      </div>
                    </div>
                  </div>
                  {showPacksGrid ? (
                    <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
                  )}
                </button>

                {showPacksGrid && (
                  <div
                    className="px-4 pb-4 pt-2 border-t grid grid-cols-1 sm:grid-cols-2 gap-2"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {VOCAB_STARTER_PACKS.filter(
                      (pack) => SHOW_IELTS_TRACK || pack.id !== 'pack-ielts-b2-c1'
                    ).map((pack) => {
                      const checked = selectedPacks.includes(pack.id);
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          aria-pressed={checked}
                          onClick={() => togglePack(pack.id)}
                          className="p-3 rounded-xl border text-left cursor-pointer flex items-start justify-between gap-2 transition-colors"
                          style={{
                            backgroundColor: checked ? 'var(--accent-soft)' : 'var(--card)',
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
                )}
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
                data-testid="onboarding-skip-test-btn"
                onClick={handleSkipTestToResult}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                Bỏ qua, vào học ngay
              </button>
              <button
                type="button"
                data-testid="onboarding-next-step-btn"
                onClick={() => setStep('level')}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <span>Tiếp tục</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {step === 'level' && (
            <>
              <button
                type="button"
                onClick={() => setStep('goal')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Quay lại
              </button>
              <button
                type="button"
                data-testid="onboarding-level-next-btn"
                onClick={() => setStep('style')}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <span>Tiếp tục</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {step === 'style' && (
            <>
              <button
                type="button"
                onClick={() => setStep('level')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Quay lại
              </button>
              <button
                type="button"
                data-testid="onboarding-style-next-btn"
                onClick={() => setStep('result')}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <span>Xem điểm bắt đầu</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {step === 'test' && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (qIndex > 0) setQIndex((i) => i - 1);
                  else if (initialMode === 'test') handleSkipAll();
                  else setStep('level');
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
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
                onClick={() => {
                  if (initialMode === 'test') handleSkipTestToResult();
                  else setStep('style');
                }}
                className="min-h-[40px] px-3 py-2 text-xs font-medium cursor-pointer hover:underline inline-flex items-center"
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
                onClick={() => setStep('style')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  color: 'var(--text2)',
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Chỉnh lại cách học
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {primaryDestination.targetTab !== 'home' && (
                  <button
                    type="button"
                    onClick={() => handleComplete('home')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text2)',
                    }}
                  >
                    Về trang Hôm nay
                  </button>
                )}
                <button
                  type="button"
                  data-testid="onboarding-finish-btn"
                  onClick={() => handleComplete(primaryDestination.targetTab)}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{primaryDestination.ctaLabel}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
