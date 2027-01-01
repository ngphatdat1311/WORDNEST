'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  Flame,
  GraduationCap,
  Headphones,
  Layers,
  MessageCircle,
  Play,
  Shield,
  Target,
  Volume2,
  X,
} from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui';
import { PENDING_CHAT_CLASS_ID_STORAGE_KEY } from '@/lib/chat-types';
import { CURATED_LESSONS_META } from '@/lib/curated-lessons-meta';
import { TOEIC_AUDIO_DICTATION_LESSONS } from '@/lib/toeic-audio-dictation-lessons';
import { listExamDrafts } from '@/lib/exam-draft-storage';
import { SHOW_IELTS_TRACK } from '@/lib/feature-flags';
import { computeJourneySummary } from '@/lib/game-journey';
import {
  evaluateTrackMilestoneStatus,
  getRoadmapWeekKnowledgeLink,
  inferPracticePresetFromQuestion,
  savePendingBuilderPreset,
} from '@/lib/knowledge-links';
import { STUDY_GOAL_TRACK_MAP } from '@/lib/placement-test';
import { addDaysToDateKey, getEffectiveStreakCount, isSrsDue, localDateKey } from '@/lib/srs';
import { subscribeCrossTabAuthSync } from '@/lib/storage-adapter';
import { buildDailyMissions, type DailyMissionItem } from '@/lib/study-roadmaps';
import { speakEnglish } from '@/lib/speech';
import { getPreferredStudyModeShortLabel as getPreferredModeLabel } from '@/lib/ui-labels-vi';
import { useWordNestStore } from '@/store/useWordNestStore';
import { setPendingExamAntiTabSwitch } from './exam/studio/useAntiTabSwitchGuard';
import { StarterChecklistCard } from './StarterChecklistCard';

const JourneyMapCard = dynamic(
  () => import('./journey/JourneyMapCard').then((m) => ({ default: m.JourneyMapCard })),
  { ssr: false }
);

const BillingCheckoutModal = dynamic(
  () => import('./BillingCheckoutModal').then((m) => ({ default: m.BillingCheckoutModal })),
  { ssr: false }
);

let planExpiryCache: {
  scopeKey: string;
  fetchedAt: number;
  planExpiresAt: string | null;
} | null = null;

function readFreshPlanExpiryCache(scopeKey: string): string | null | undefined {
  if (
    planExpiryCache &&
    planExpiryCache.scopeKey === scopeKey &&
    Date.now() - planExpiryCache.fetchedAt < ASSIGNMENTS_CACHE_TTL_MS
  ) {
    return planExpiryCache.planExpiresAt;
  }
  return undefined;
}

function formatVietnameseDate(d: Date): string {
  const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return `${days[d.getDay()]}, ngày ${d.getDate()} tháng ${d.getMonth() + 1}`;
}

function getLast7Days(
  history: Record<string, number>
): Array<{ key: string; label: string; count: number; isToday: boolean }> {
  const shortDays = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const out: Array<{ key: string; label: string; count: number; isToday: boolean }> = [];
  const todayKey = localDateKey();
  for (let offset = 6; offset >= 0; offset--) {
    const key = addDaysToDateKey(todayKey, -offset);
    const [y, m, d] = key.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    out.push({
      key,
      label: shortDays[dow],
      count: history[key] || 0,
      isToday: offset === 0,
    });
  }
  return out;
}

interface ClassAssignmentItem {
  classId: string;
  className: string;
  clubName: string;
  ownerName: string;
  joinCode: string;
  membershipConfirmed: boolean;
  assignmentId: string;
  title: string;
  examId: string;
  targetLabel: string;
  dueAt: string;
  antiTabSwitch: boolean;
  createdAt: string;
}

const ASSIGNMENTS_CACHE_TTL_MS = 60_000;
let classAssignmentsCache: {
  scopeKey: string;
  fetchedAt: number;
  items: ClassAssignmentItem[];
} | null = null;

function getAssignmentsScopeKey(): string {
  if (typeof window === 'undefined') return 'default';
  try {
    return window.localStorage.getItem('wn_last_auth_uid') || 'default';
  } catch {
    return 'default';
  }
}

function readFreshAssignmentsCache(scopeKey: string): ClassAssignmentItem[] | null {
  if (
    classAssignmentsCache &&
    classAssignmentsCache.scopeKey === scopeKey &&
    Date.now() - classAssignmentsCache.fetchedAt < ASSIGNMENTS_CACHE_TTL_MS
  ) {
    return classAssignmentsCache.items;
  }
  return null;
}

export function HomeView() {
  const assignmentsScopeKey = getAssignmentsScopeKey();
  const words = useWordNestStore((s) => s.words);
  const streak = useWordNestStore((s) => s.streak);
  const dailyGoal = useWordNestStore((s) => s.dailyGoal);
  const dailyMinutes = useWordNestStore((s) => s.dailyMinutes);
  const studyGoalTrack = useWordNestStore((s) => s.studyGoalTrack);
  const learningPreferences = useWordNestStore((s) => s.learningPreferences);
  const placementProfile = useWordNestStore((s) => s.placementProfile);
  const starterChecklistDismissed = useWordNestStore((s) => s.starterChecklistDismissed);
  const roadmapProgress = useWordNestStore((s) => s.roadmapProgress);
  const toggleDailyMission = useWordNestStore((s) => s.toggleDailyMission);
  const customLessons = useWordNestStore((s) => s.customLessons);
  const dictationProgress = useWordNestStore((s) => s.dictationProgress);
  const examHistory = useWordNestStore((s) => s.examHistory);
  const examMistakes = useWordNestStore((s) => s.examMistakes);
  const setActiveTab = useWordNestStore((s) => s.setActiveTab);
  const openDictationLesson = useWordNestStore((s) => s.openDictationLesson);
  const showToast = useWordNestStore((s) => s.showToast);
  const activePlanTier = useWordNestStore((s) => s.activePlanTier);
  const setActivePlanTier = useWordNestStore((s) => s.setActivePlanTier);

  const [showStreakPopover, setShowStreakPopover] = useState(false);
  const streakPopoverWrapRef = useRef<HTMLDivElement | null>(null);
  const [showRoadmapOnHome, setShowRoadmapOnHome] = useState(false);
  const [checklistOverride, setChecklistOverride] = useState<boolean | null>(null);
  const [showMobileSummary, setShowMobileSummary] = useState(false);
  const [showRecentWords, setShowRecentWords] = useState(false);
  const [confirmingClassId, setConfirmingClassId] = useState<string | null>(null);
  const [classAssignments, setClassAssignments] = useState<ClassAssignmentItem[]>(
    () => readFreshAssignmentsCache(assignmentsScopeKey) ?? []
  );
  const [planExpiresAt, setPlanExpiresAt] = useState<string | null>(
    () => readFreshPlanExpiryCache(assignmentsScopeKey) ?? null
  );
  const [mountNowMs] = useState<number>(() => Date.now());
  const [renewalDismissed, setRenewalDismissed] = useState(false);
  const [showRenewalModal, setShowRenewalModal] = useState(false);

  const isPaidPlan =
    activePlanTier === 'self_study' || activePlanTier === 'pro' || activePlanTier === 'club';

  useEffect(() => {
    return subscribeCrossTabAuthSync(() => {
      classAssignmentsCache = null;
      planExpiryCache = null;
    });
  }, []);

  useEffect(() => {
    if (!isPaidPlan) return;
    const cached = readFreshPlanExpiryCache(assignmentsScopeKey);
    if (cached !== undefined) return;
    let cancelled = false;
    void fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: { planExpiresAt?: string | null } } | null) => {
        if (cancelled) return;
        const exp = typeof data?.user?.planExpiresAt === 'string' ? data.user.planExpiresAt : null;
        planExpiryCache = {
          scopeKey: assignmentsScopeKey,
          fetchedAt: Date.now(),
          planExpiresAt: exp,
        };
        setPlanExpiresAt(exp);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isPaidPlan, assignmentsScopeKey]);

  const renewalReminder = useMemo(() => {
    if (!isPaidPlan || !planExpiresAt || renewalDismissed) return null;
    const expMs = Date.parse(planExpiresAt);
    if (!Number.isFinite(expMs)) return null;
    const msLeft = expMs - mountNowMs;
    if (msLeft <= 0) return null;
    const daysLeft = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
    if (daysLeft < 1 || daysLeft > 5) return null;
    const planLabel =
      activePlanTier === 'pro'
        ? 'Pro'
        : activePlanTier === 'club'
          ? 'CLB / Lớp học'
          : 'Tự Học';
    const expiryDateLabel = new Date(expMs).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    return { daysLeft, planLabel, expiryDateLabel };
  }, [isPaidPlan, planExpiresAt, renewalDismissed, activePlanTier, mountNowMs]);

  useEffect(() => {
    if (!showStreakPopover) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowStreakPopover(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        streakPopoverWrapRef.current &&
        e.target instanceof Node &&
        !streakPopoverWrapRef.current.contains(e.target)
      ) {
        setShowStreakPopover(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [showStreakPopover]);

  const fetchClassAssignmentsList = React.useCallback(
    async (opts?: { force?: boolean }) => {
      if (!opts?.force) {
        const cached = readFreshAssignmentsCache(assignmentsScopeKey);
        if (cached) return cached;
      }
      try {
        const res = await fetch('/api/learner/assignments', { cache: 'no-store' });
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        if (!data || !Array.isArray(data.memberships)) return null;
        const flat: ClassAssignmentItem[] = [];
        for (const m of data.memberships) {
          for (const a of Array.isArray(m.assignments) ? m.assignments : []) {
            flat.push({
              classId: String(m.classId || ''),
              className: String(m.className || ''),
              clubName: String(m.clubName || ''),
              ownerName: String(m.ownerName || ''),
              joinCode: String(m.joinCode || ''),
              membershipConfirmed: m.membershipConfirmed !== false,
              assignmentId: String(a.id || ''),
              title: String(a.title || ''),
              examId: String(a.examId || ''),
              targetLabel: String(a.targetLabel || ''),
              dueAt: String(a.dueAt || ''),
              antiTabSwitch: Boolean(a.antiTabSwitch),
              createdAt: String(a.createdAt || ''),
            });
          }
        }
        const trimmed = flat.slice(0, 6);
        classAssignmentsCache = {
          scopeKey: assignmentsScopeKey,
          fetchedAt: Date.now(),
          items: trimmed,
        };
        return trimmed;
      } catch {
        return null;
      }
    },
    [assignmentsScopeKey]
  );

  useEffect(() => {
    let cancelled = false;
    void fetchClassAssignmentsList().then((items) => {
      if (!cancelled && items) setClassAssignments(items);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchClassAssignmentsList]);

  const handleConfirmClassMembership = async (classId: string, joinCode: string) => {
    if (!joinCode || confirmingClassId) return;
    setConfirmingClassId(classId);
    try {
      const res = await fetch('/api/teacher/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'join', joinCode }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        showToast(data?.error || 'Không thể xác nhận vào lớp lúc này.', 'error');
        return;
      }
      const nextItems = await fetchClassAssignmentsList({ force: true });
      if (nextItems) setClassAssignments(nextItems);
      showToast('Đã xác nhận vào lớp! Phòng Chat lớp học đã mở khóa.', 'success');
    } catch {
      showToast('Mất kết nối mạng khi xác nhận vào lớp. Vui lòng thử lại.', 'error');
    } finally {
      setConfirmingClassId(null);
    }
  };

  const handleOpenClassChat = (classId: string) => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(PENDING_CHAT_CLASS_ID_STORAGE_KEY, classId);
      } catch {
        // ignore
      }
    }
    setActiveTab('messages');
  };

  const latestDraft = useMemo(() => {
    void examHistory.length;
    return typeof window === 'undefined' ? null : listExamDrafts()[0] || null;
  }, [examHistory.length]);

  const activeWords = useMemo(() => words.filter((w) => !w.suspended), [words]);
  const dueCount = useMemo(() => activeWords.filter(isSrsDue).length, [activeWords]);

  const totalDictationDone = useMemo(
    () =>
      Object.values(dictationProgress).reduce(
        (acc, p) => acc + p.completedSegmentIds.length,
        0
      ),
    [dictationProgress]
  );

  const featuredLesson = useMemo(() => {
    const all = [...customLessons, ...TOEIC_AUDIO_DICTATION_LESSONS, ...CURATED_LESSONS_META];
    const sorted = Object.values(dictationProgress).sort((a, b) =>
      (b.lastPracticedAt || '').localeCompare(a.lastPracticedAt || '')
    );
    for (const prog of sorted) {
      const found = all.find((l) => l.id === prog.lessonId);
      if (found) return found;
    }
    return CURATED_LESSONS_META[0] ?? TOEIC_AUDIO_DICTATION_LESSONS[0];
  }, [customLessons, dictationProgress]);

  const recentWords = useMemo(
    () =>
      words
        .slice()
        .sort((a, b) => {
          const recA = a.updatedAt || a.addedAt || '';
          const recB = b.updatedAt || b.addedAt || '';
          if (recB !== recA) return recB.localeCompare(recA);
          return (b.seen || 0) - (a.seen || 0);
        })
        .slice(0, 3),
    [words]
  );

  const { greeting, dateLabel, last7Days } = useMemo(() => {
    const now = new Date();
    const h = now.getHours();
    const greet = h < 12 ? 'Chào buổi sáng' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    return {
      greeting: greet,
      dateLabel: formatVietnameseDate(now),
      last7Days: getLast7Days(streak.history),
    };
  }, [streak.history]);

  const todayKey = localDateKey();
  const todayDone = streak.history[todayKey] || 0;
  const effectiveStreak = getEffectiveStreakCount(streak);
  const streakFreezes = streak.freezes ?? 1;
  const goalPct = Math.min(100, Math.round((todayDone / Math.max(1, dailyGoal)) * 100));
  const lastExam = examHistory[0] || null;

  const dailyPlan = useMemo(
    () =>
      buildDailyMissions({
        track: studyGoalTrack,
        dailyMinutes,
        progress: roadmapProgress,
        todayKey,
        wordsCount: words.length,
        dueCount,
      }),
    [studyGoalTrack, dailyMinutes, roadmapProgress, todayKey, words.length, dueCount]
  );

  const weekKnowledgeLink = useMemo(
    () => getRoadmapWeekKnowledgeLink(studyGoalTrack, dailyPlan.currentWeek.week),
    [studyGoalTrack, dailyPlan.currentWeek.week]
  );

  const trackMilestone = useMemo(
    () => evaluateTrackMilestoneStatus(studyGoalTrack, examHistory, dailyPlan.currentWeek.week),
    [studyGoalTrack, examHistory, dailyPlan.currentWeek.week]
  );

  const journeySummary = useMemo(
    () => computeJourneySummary(roadmapProgress.journey, studyGoalTrack, placementProfile),
    [roadmapProgress.journey, studyGoalTrack, placementProfile]
  );

  const openOnboarding = (startAtTest = false) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('wordnest:open-onboarding', { detail: { startAtTest } })
      );
    }
  };

  const openVocabWorkspace = () => {
    if (words.length === 0 && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('wn_vocab_initial_section', 'decks');
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent('wordnest:open-vocab-decks'));
    }
    setActiveTab('flashcard');
  };

  const openMarketBuilder = (withWeekPreset = false) => {
    try {
      if (withWeekPreset) {
        savePendingBuilderPreset(weekKnowledgeLink.builderPreset);
      }
      window.sessionStorage.setItem('wn_exam_initial_shelf', 'builder');
    } catch {
      // ignore storage restrictions
    }
    setActiveTab('exam');
  };

  const openStandardExamById = (examId?: string) => {
    try {
      window.sessionStorage.setItem('wn_exam_initial_shelf', 'library');
      if (examId) {
        window.sessionStorage.setItem('wn_exam_jump_id', examId);
      }
    } catch {
      // ignore storage restrictions
    }
    setActiveTab('exam');
  };

  const openExamMistakes = () => {
    try {
      window.sessionStorage.setItem('wn_exam_initial_shelf', 'history');
    } catch {
      // ignore storage restrictions
    }
    setActiveTab('exam');
  };

  const runDailyMission = (mission: DailyMissionItem) => {
    if (mission.openVocabDecks && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('wn_vocab_initial_section', 'decks');
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent('wordnest:open-vocab-decks'));
    }
    if (mission.openExamBuilder) {
      openMarketBuilder(true);
    } else if (mission.targetTab === 'dictation' && featuredLesson) {
      openDictationLesson(featuredLesson.id);
    } else {
      setActiveTab(mission.targetTab);
    }
  };

  const effectiveGoalTrack =
    !SHOW_IELTS_TRACK && studyGoalTrack === 'ielts_65' ? 'toeic_550' : studyGoalTrack;
  const goalTrackLabel = STUDY_GOAL_TRACK_MAP[effectiveGoalTrack]?.shortTitle || 'TOEIC 550+';
  const preferredMode = learningPreferences?.preferredMode ?? 'balanced';
  const prioritySkill = learningPreferences?.prioritySkill ?? 'all_round';
  const modeLabel = getPreferredModeLabel(preferredMode);

  // Determine the SINGLE #1 personalized Hero focus based on learningPreferences + goal state
  const heroKind: 'direct_exam' | 'guided_journey' | 'balanced' =
    preferredMode === 'direct_exam'
      ? 'direct_exam'
      : preferredMode === 'guided_journey'
        ? 'guided_journey'
        : 'balanced';

  const balancedHeroMission = useMemo<DailyMissionItem | null>(() => {
    const byKey = (key: DailyMissionItem['key']) =>
      dailyPlan.missions.find((m) => m.key === key) || null;
    const firstPending = dailyPlan.missions.find((m) => !m.done) || null;

    if (prioritySkill === 'listening') {
      const m = byKey('listening');
      if (m && !m.done) return m;
    } else if (prioritySkill === 'vocab') {
      const m = byKey('vocab');
      if (m && !m.done) return m;
    } else if (prioritySkill === 'grammar_reading') {
      const m = byKey('exam');
      if (m && !m.done) return m;
    }
    return firstPending;
  }, [dailyPlan.missions, prioritySkill]);

  const heroLeadsWithListening =
    heroKind === 'balanced' && balancedHeroMission?.key === 'listening';

  const isChecklistExpanded =
    checklistOverride ??
    (heroKind === 'balanced' ||
      dailyMinutes <= 15 ||
      (dailyPlan.completedCount === 0 && examHistory.length === 0));
  const shouldShowStarterChecklist =
    !placementProfile || words.length === 0 || examHistory.length === 0;
  const isStarterChecklistVisible = shouldShowStarterChecklist && !starterChecklistDismissed;

  // Build Hero copy & primary/secondary actions for Cases B, C, D
  const heroModel = (() => {
    if (heroKind === 'direct_exam') {
      if (dailyMinutes <= 15) {
        return {
          badge: `Luyện nhanh ${dailyMinutes} phút · ${goalTrackLabel}`,
          badgeGreen: false,
          meta: `Phù hợp quỹ ${dailyMinutes}p/ngày`,
          title: 'Luyện nhanh 10–15 câu theo Part / Chủ đề',
          subtitle: `Bạn đang đặt quỹ ${dailyMinutes} phút/ngày — làm 1 bài ngắn sát cấu trúc TOEIC ngay bây giờ, hoặc mở ${trackMilestone.milestoneExamLabel} (100 câu) khi có thời gian dài hơn.`,
          primaryLabel: 'Luyện nhanh 15 phút ngay',
          onPrimary: () => openMarketBuilder(true),
          secondaryLabel: 'Mở Đề chuẩn 100 câu',
          onSecondary: () => openStandardExamById(trackMilestone.milestoneExamId),
        };
      }
      return {
        badge: trackMilestone.achieved
          ? `Đạt mốc ${trackMilestone.targetScore}+`
          : `Mốc Đề chuẩn · ${trackMilestone.targetScore}+`,
        badgeGreen: trackMilestone.achieved,
        meta: `Mục tiêu ${goalTrackLabel}`,
        title: trackMilestone.milestoneExamLabel,
        subtitle: trackMilestone.adviceVi,
        primaryLabel: 'Vào làm Đề chuẩn ngay',
        onPrimary: () => openStandardExamById(trackMilestone.milestoneExamId),
        secondaryLabel: 'Luyện nhanh theo từng Part / Chủ đề',
        onSecondary: () => openMarketBuilder(true),
      };
    }

    if (heroKind === 'guided_journey') {
      return {
        badge: `Hành trình 6 Chặng · ${journeySummary.clearedCount}/${journeySummary.totalStages} chặng`,
        badgeGreen: journeySummary.clearedCount === journeySummary.totalStages,
        meta: `${journeySummary.xp} XP · ${journeySummary.rankTitleVi}`,
        title: `${journeySummary.activeStage.shortName}: ${journeySummary.activeStage.title}`,
        subtitle: journeySummary.activeStage.goalSummaryVi,
        primaryLabel: 'Tiếp tục Hành trình',
        onPrimary: () => setActiveTab('journey'),
        secondaryLabel: 'Thử Đề TOEIC chuẩn',
        onSecondary: () => openStandardExamById(trackMilestone.milestoneExamId),
      };
    }

    // Case D: Default / balanced (or no preferences set yet)
    if (!balancedHeroMission) {
      return {
        badge: `Hoàn thành ${dailyPlan.completedCount}/${dailyPlan.missions.length} bước hôm nay`,
        badgeGreen: true,
        meta: `Tuần ${dailyPlan.currentWeek.week}/${dailyPlan.roadmap.totalWeeks}`,
        title: 'Bạn đã hoàn thành kế hoạch hôm nay',
        subtitle: `Nếu còn thời gian, hãy thử sức với ${trackMilestone.milestoneExamLabel} để kiểm tra mốc ${trackMilestone.targetScore}+.`,
        primaryLabel: 'Thử Đề chuẩn ngay',
        onPrimary: () => openStandardExamById(trackMilestone.milestoneExamId),
        secondaryLabel: 'Xem kết quả học',
        onSecondary: () => setActiveTab('progress'),
      };
    }

    if (balancedHeroMission.key === 'listening' && featuredLesson) {
      return {
        badge: `Bước tiếp theo hôm nay · ${dailyPlan.completedCount}/${dailyPlan.missions.length}`,
        badgeGreen: false,
        meta: `~${balancedHeroMission.minutesLabel}`,
        title: `Nghe chép: ${featuredLesson.title}`,
        subtitle: balancedHeroMission.subtitle,
        primaryLabel: 'Nghe chép ngay',
        onPrimary: () => openDictationLesson(featuredLesson.id),
        secondaryLabel: 'Mở kho đề chuẩn',
        onSecondary: () => openStandardExamById(trackMilestone.milestoneExamId),
      };
    }

    if (balancedHeroMission.key === 'vocab') {
      const emptyVocabHint = SHOW_IELTS_TRACK
        ? 'Nạp bộ Giao tiếp, TOEIC hoặc IELTS trong 1 chạm để bắt đầu ôn thẻ mỗi ngày.'
        : 'Nạp bộ Giao tiếp hoặc TOEIC trong 1 chạm để bắt đầu ôn thẻ mỗi ngày.';
      return {
        badge: `Bước tiếp theo hôm nay · ${dailyPlan.completedCount}/${dailyPlan.missions.length}`,
        badgeGreen: false,
        meta: `~${balancedHeroMission.minutesLabel}`,
        title:
          words.length === 0
            ? 'Chọn bộ từ vựng khởi đầu'
            : dueCount > 0
              ? `Ôn ${dueCount} thẻ từ vựng đến hạn`
              : balancedHeroMission.title,
        subtitle: words.length === 0 ? emptyVocabHint : balancedHeroMission.subtitle,
        primaryLabel: words.length === 0 ? 'Chọn bộ từ ngay' : 'Ôn thẻ ngay',
        onPrimary: openVocabWorkspace,
        secondaryLabel: 'Thử Đề TOEIC chuẩn',
        onSecondary: () => openStandardExamById(trackMilestone.milestoneExamId),
      };
    }

    return {
      badge: `Bước tiếp theo hôm nay · ${dailyPlan.completedCount}/${dailyPlan.missions.length}`,
      badgeGreen: false,
      meta: `~${balancedHeroMission.minutesLabel}`,
      title: balancedHeroMission.title,
      subtitle: balancedHeroMission.subtitle,
      primaryLabel: balancedHeroMission.openExamBuilder
        ? 'Luyện theo chủ đề ngay'
        : balancedHeroMission.actionLabel,
      onPrimary: () => runDailyMission(balancedHeroMission),
      secondaryLabel: 'Mở Hành trình 6 Chặng',
      onSecondary: () => setActiveTab('journey'),
    };
  })();

  return (
    <div className="space-y-5" data-testid="home-editorial-desk">
      {/* ═══ 1. CALM EDITORIAL HEADER ═══ */}
      <header
        className="pb-3.5 border-b flex items-end justify-between gap-3"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
            {dateLabel}
          </p>
          <h1 className="font-serif-display text-2xl sm:text-[28px] font-semibold tracking-tight leading-tight">
            {greeting}
          </h1>
          <div
            className="flex items-center flex-wrap gap-x-1.5 gap-y-1 text-xs pt-0.5"
            style={{ color: 'var(--text2)' }}
          >
            <span>
              Mục tiêu:{' '}
              <strong className="font-semibold" style={{ color: 'var(--text)' }}>
                {goalTrackLabel}
              </strong>{' '}
              · {modeLabel} · {dailyMinutes}p/ngày
            </span>
            {placementProfile && (
              <span
                className="px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold"
                style={{ backgroundColor: 'var(--bg2)', color: 'var(--text2)' }}
              >
                {placementProfile.estimatedCefr}
              </span>
            )}
            <button
              type="button"
              data-testid="home-edit-preferences-btn"
              onClick={() => openOnboarding(false)}
              className="inline-flex items-center min-h-[36px] sm:min-h-0 px-2 py-1 sm:py-0.5 rounded-lg font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--accent-text)' }}
            >
              Đổi
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative" ref={streakPopoverWrapRef}>
            <button
              type="button"
              data-testid="streak-freeze-btn"
              onClick={() => setShowStreakPopover((v) => !v)}
              aria-expanded={showStreakPopover}
              className="h-10 rounded-xl border px-3 inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: showStreakPopover ? 'var(--accent)' : 'var(--border)',
                color: 'var(--text)',
              }}
              title={`Chuỗi ${effectiveStreak} ngày học liên tiếp · Có ${streakFreezes} khiên bảo vệ chuỗi`}
            >
              <Flame className="w-4 h-4" style={{ color: 'var(--gold)' }} />
              <span>{effectiveStreak} ngày</span>
              {streakFreezes > 0 && (
                <span
                  className="ml-1 pl-1.5 border-l inline-flex items-center gap-0.5 text-[11px] font-medium"
                  style={{ borderColor: 'var(--border)', color: 'var(--text3)' }}
                >
                  <Shield className="w-3 h-3" style={{ color: 'var(--accent-text)' }} />
                  {streakFreezes}
                </span>
              )}
            </button>

            {showStreakPopover && (
              <div
                data-testid="streak-freeze-popover"
                role="dialog"
                aria-label="Thông tin chuỗi ngày học & Khiên bảo vệ"
                className="absolute right-0 top-full mt-2 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border p-3.5 shadow-lg space-y-2 text-xs"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border2)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-semibold inline-flex items-center gap-1.5"
                    style={{ color: 'var(--text)' }}
                  >
                    <Shield className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                    Khiên bảo vệ chuỗi ({streakFreezes})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowStreakPopover(false)}
                    aria-label="Đóng giải thích khiên chuỗi"
                    className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                    style={{ color: 'var(--text3)' }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="leading-relaxed" style={{ color: 'var(--text2)' }}>
                  Nếu hôm nào bạn bận thi hoặc đi làm không kịp học,{' '}
                  <strong>1 Khiên bảo vệ</strong> sẽ tự động giữ nguyên chuỗi{' '}
                  <strong>{effectiveStreak} ngày</strong> mà không bị về 0.
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text3)' }}>
                  Học đều 7 ngày liên tiếp bạn sẽ nhận thêm khiên mới.
                </p>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ═══ GENTLE RENEWAL REMINDER (<= 5 DAYS LEFT FOR PAID PLANS) ═══ */}
      {renewalReminder && (
        <section
          data-testid="home-renewal-reminder"
          className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--amber-soft)',
            borderColor: 'var(--amber-border, var(--border2))',
          }}
        >
          <div className="min-w-0 flex items-start gap-2.5">
            <Clock className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--amber-text)' }} />
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text)' }}>
                Gói {renewalReminder.planLabel} của bạn còn{' '}
                <strong>{renewalReminder.daysLeft} ngày</strong> (đến {renewalReminder.expiryDateLabel})
              </div>
              <p className="text-[11px] sm:text-xs" style={{ color: 'var(--text2)' }}>
                WordNest không tự động trừ tiền — bạn có thể chủ động gia hạn bất cứ lúc nào để giữ liền mạch 14 bộ đề và Sổ từ.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="home-renewal-cta-btn"
              onClick={() => setShowRenewalModal(true)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Gia hạn gói
            </button>
            <button
              type="button"
              onClick={() => setRenewalDismissed(true)}
              aria-label="Ẩn nhắc gia hạn"
              className="p-1.5 rounded-xl hover:bg-black/5 cursor-pointer"
              style={{ color: 'var(--text3)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* ═══ MAIN 2-COLUMN CALM DESK ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT MAIN COLUMN (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Compact 1-row unfinished draft reminder (non-competing outline CTA so Personalized Hero always stays visible) */}
          {latestDraft && (
            <section
              data-testid="home-resume-draft-banner"
              className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border2)',
              }}
            >
              <div className="min-w-0 flex items-center gap-2.5">
                <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                    Bài làm dở ({latestDraft.answeredCount}/{latestDraft.totalQuestions} câu)
                  </div>
                  <div className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
                    {latestDraft.examTitle}
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="home-resume-draft-btn"
                onClick={() => {
                  try {
                    window.sessionStorage.setItem('wn_exam_resume_id', latestDraft.examId);
                  } catch {
                    // ignore storage restrictions
                  }
                  setActiveTab('exam');
                }}
                className="min-h-[40px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 hover:opacity-90"
                style={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border2)',
                  color: 'var(--accent-text)',
                }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Làm tiếp ngay</span>
              </button>
            </section>
          )}

          {/* ═══ TIER 1: WARM MORNING-DESK EDITORIAL HERO (1 Primary Goal + Visual Daily Ring + 1 Primary CTA) ═══ */}
          <Card
            data-testid="home-personalized-hero"
            data-hero-kind={heroKind}
            padding="lg"
            accentTop={heroModel.badgeGreen ? 'success' : 'accent'}
            style={{
              background:
                'linear-gradient(135deg, var(--zone-tint) 0%, var(--card) 68%, var(--card) 100%)',
              borderColor: 'var(--zone-border)',
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-3.5 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge tone={heroModel.badgeGreen ? 'success' : 'accent'} size="md">
                    {heroModel.badge}
                  </Badge>
                  <span className="text-xs font-medium" style={{ color: 'var(--text3)' }}>
                    {heroModel.meta}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h2
                    className="font-serif-display text-xl sm:text-[26px] font-semibold leading-snug tracking-tight"
                    style={{ color: 'var(--text)' }}
                  >
                    {heroModel.title}
                  </h2>
                  <p className="text-xs sm:text-sm leading-relaxed max-w-xl" style={{ color: 'var(--text2)' }}>
                    {heroModel.subtitle}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                  <Button
                    variant="primary"
                    size="lg"
                    data-testid="home-hero-primary-cta"
                    onClick={heroModel.onPrimary}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    {heroModel.primaryLabel}
                  </Button>

                  <Button
                    variant="secondary"
                    size="md"
                    onClick={heroModel.onSecondary}
                    className="min-h-[44px] sm:min-h-[40px]"
                    style={{ backgroundColor: 'var(--card)' }}
                  >
                    {heroModel.secondaryLabel}
                  </Button>
                </div>
              </div>

              {/* Compact Visual Daily-Goal Ring (Morning Desk Focal Anchor) */}
              <div
                className="flex sm:flex-col items-center justify-between sm:justify-center gap-2.5 sm:gap-1.5 rounded-2xl border px-3.5 py-2.5 sm:p-3.5 shrink-0"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--card) 86%, var(--zone-tint))',
                  borderColor: 'var(--zone-border)',
                }}
              >
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90" aria-hidden="true">
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="var(--bg3)"
                      strokeWidth="5.5"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke={goalPct >= 100 ? 'var(--green)' : 'var(--accent)'}
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 26}
                      strokeDashoffset={2 * Math.PI * 26 * (1 - goalPct / 100)}
                      style={{ transition: 'stroke-dashoffset 450ms ease' }}
                    />
                  </svg>
                  <span
                    className="absolute text-xs sm:text-sm font-bold tabular-nums"
                    style={{ color: goalPct >= 100 ? 'var(--green-text)' : 'var(--accent-text)' }}
                  >
                    {goalPct}%
                  </span>
                </div>
                <div className="sm:text-center min-w-0">
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--text)' }}>
                    Mục tiêu hôm nay
                  </div>
                  <div className="text-[11px] tabular-nums" style={{ color: 'var(--text3)' }}>
                    {todayDone}/{dailyGoal} lượt học
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* ═══ COMPACT 3-STEP DAILY CHECKLIST (Inline in Balanced, Collapsed in Focused Modes) ═══ */}
          <section
            data-testid="daily-missions-card"
            className="rounded-2xl border overflow-hidden"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setChecklistOverride(!isChecklistExpanded)}
              aria-expanded={isChecklistExpanded}
              className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-black/[0.015] transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                  Kế hoạch hôm nay
                </span>
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums"
                  style={{
                    backgroundColor:
                      dailyPlan.completedCount === dailyPlan.missions.length
                        ? 'var(--green-soft)'
                        : 'var(--bg2)',
                    color:
                      dailyPlan.completedCount === dailyPlan.missions.length
                        ? 'var(--green-text)'
                        : 'var(--text2)',
                  }}
                >
                  {dailyPlan.completedCount}/{dailyPlan.missions.length} bước
                </span>
                <span className="text-[11px] truncate hidden sm:inline" style={{ color: 'var(--text3)' }}>
                  · Tuần {dailyPlan.currentWeek.week}/{dailyPlan.roadmap.totalWeeks}: {dailyPlan.currentWeek.title}
                </span>
              </div>
              <span
                className="text-xs font-medium inline-flex items-center gap-1 shrink-0"
                style={{ color: 'var(--text3)' }}
              >
                <span>{isChecklistExpanded ? 'Thu gọn' : 'Mở'}</span>
                {isChecklistExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {isChecklistExpanded && (
              <div className="px-3 pb-3 pt-1 space-y-1.5 border-t" style={{ borderColor: 'var(--border)' }}>
                {dailyPlan.missions.map((mission) => {
                  const isHeroStep =
                    heroKind === 'balanced' && balancedHeroMission?.key === mission.key;
                  return (
                    <div
                      key={mission.key}
                      data-testid={`daily-mission-${mission.key}`}
                      className="rounded-xl px-2.5 py-1.5 min-h-[48px] flex items-center justify-between gap-2 transition-colors"
                      style={{
                        backgroundColor: mission.done
                          ? 'transparent'
                          : isHeroStep
                            ? 'var(--bg)'
                            : 'transparent',
                      }}
                    >
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                        <button
                          type="button"
                          data-testid={`daily-mission-toggle-${mission.key}`}
                          onClick={() => toggleDailyMission(mission.key, todayKey)}
                          aria-label={`Đánh dấu hoàn thành ${mission.title}`}
                          className="min-w-[44px] min-h-[44px] -ml-1.5 inline-flex items-center justify-center shrink-0 cursor-pointer rounded-xl hover:bg-black/[0.03] transition-colors"
                        >
                          <span
                            className="w-5 h-5 rounded-full border flex items-center justify-center transition-colors"
                            style={{
                              backgroundColor: mission.done ? 'var(--green)' : 'var(--bg)',
                              borderColor: mission.done ? 'var(--green)' : 'var(--border2)',
                              color: mission.done ? '#fff' : 'var(--text3)',
                            }}
                          >
                            {mission.done ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <span className="text-[10.5px] font-bold">{mission.order}</span>
                            )}
                          </span>
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-xs font-semibold ${mission.done ? 'line-through opacity-65' : ''}`}
                              style={{ color: mission.done ? 'var(--text3)' : 'var(--text)' }}
                            >
                              {mission.title}
                            </span>
                            <span className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                              · {mission.minutesLabel}
                            </span>
                          </div>
                          <p className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                            {mission.subtitle}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`daily-mission-go-${mission.key}`}
                        onClick={() => runDailyMission(mission)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 inline-flex items-center gap-1 cursor-pointer hover:underline transition-opacity"
                        style={{
                          color: mission.done ? 'var(--text3)' : 'var(--accent-text)',
                        }}
                      >
                        <span>{mission.done ? 'Làm thêm' : mission.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* ═══ CLASSROOM HOMEWORK (ONLY if active teacher assignments exist) ═══ */}
          {classAssignments.length > 0 && (
            <section
              data-testid="home-class-assignments"
              className="rounded-2xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div className="h-1 w-full" style={{ backgroundColor: 'var(--wood)' }} />
              <div className="p-4 sm:p-5 space-y-3">
                <div className="space-y-0.5">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--wood-soft)', color: 'var(--wood)' }}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    Bài tập từ lớp học · {classAssignments.length}
                  </span>
                  <h2 className="font-serif-display text-lg font-semibold leading-snug">
                    Đề thi giáo viên giao cho lớp của bạn
                  </h2>
                </div>

                <div className="space-y-2">
                  {classAssignments.map((asg) => {
                    const matchedAttempt = examHistory.find((h) => h.examId === asg.examId);
                    const dueLabel = asg.dueAt
                      ? new Date(asg.dueAt).toLocaleDateString('vi-VN')
                      : 'Không giới hạn';
                    return (
                      <div
                        key={`${asg.classId}-${asg.assignmentId}`}
                        className="rounded-xl border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="text-xs sm:text-sm font-semibold truncate"
                              style={{ color: 'var(--text)' }}
                            >
                              {asg.title}
                            </span>
                            {matchedAttempt ? (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                                style={{
                                  backgroundColor: 'var(--green-soft)',
                                  color: 'var(--green-text)',
                                }}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Đã nộp · {matchedAttempt.scoreLabel}
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-text)',
                                }}
                              >
                                Cần làm
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] truncate" style={{ color: 'var(--text2)' }}>
                            {asg.className} ({asg.clubName}) · {asg.targetLabel} · Hạn {dueLabel}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          {!asg.membershipConfirmed && asg.joinCode ? (
                            <button
                              type="button"
                              data-testid="btn-confirm-class-membership"
                              disabled={confirmingClassId === asg.classId}
                              onClick={() =>
                                void handleConfirmClassMembership(asg.classId, asg.joinCode)
                              }
                              className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90 disabled:opacity-60"
                              style={{
                                backgroundColor: 'var(--green-soft)',
                                borderColor: 'var(--green)',
                                color: 'var(--green-text)',
                              }}
                              title="Xác nhận tham gia lớp để mở khóa phòng Chat lớp học"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {confirmingClassId === asg.classId
                                  ? 'Đang xác nhận...'
                                  : 'Xác nhận vào lớp'}
                              </span>
                            </button>
                          ) : asg.classId ? (
                            <button
                              type="button"
                              data-testid="btn-open-class-chat-home"
                              onClick={() => handleOpenClassChat(asg.classId)}
                              className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--card)',
                                borderColor: 'var(--border2)',
                                color: 'var(--text)',
                              }}
                            >
                              <MessageCircle
                                className="w-3.5 h-3.5"
                                style={{ color: 'var(--accent-text)' }}
                              />
                              <span>Chat lớp</span>
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                window.sessionStorage.setItem('wn_exam_resume_id', asg.examId);
                              } catch {
                                // ignore
                              }
                              setPendingExamAntiTabSwitch(asg.examId, Boolean(asg.antiTabSwitch));
                              setActiveTab('exam');
                            }}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-opacity hover:opacity-90"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            <span>{matchedAttempt ? 'Làm lại' : 'Làm bài ngay'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* ═══ TIER 2: MOBILE-ONLY COMPACT SHORTCUTS (Desktop already has persistent Sidebar) ═══ */}
          <section className="lg:hidden space-y-2" data-testid="home-quick-start-strip">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="home-mobile-quick-vocab"
                onClick={openVocabWorkspace}
                className="min-h-[48px] rounded-2xl border px-2.5 py-2 text-left flex items-center gap-2 cursor-pointer transition-colors hover:bg-black/[0.015]"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <Layers className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                    Từ vựng
                  </div>
                  <div className="text-[10.5px] truncate" style={{ color: 'var(--text3)' }}>
                    {dueCount > 0 ? `${dueCount} thẻ` : 'Kho từ'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => openStandardExamById()}
                className="min-h-[48px] rounded-2xl border px-2.5 py-2 text-left flex items-center gap-2 cursor-pointer transition-colors hover:bg-black/[0.015]"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <GraduationCap
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--accent-text)' }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                    Luyện đề
                  </div>
                  <div className="text-[10.5px] truncate" style={{ color: 'var(--text3)' }}>
                    {lastExam ? lastExam.scoreLabel : 'Đề chuẩn'}
                  </div>
                </div>
              </button>

              {!heroLeadsWithListening && featuredLesson ? (
                <button
                  type="button"
                  onClick={() => openDictationLesson(featuredLesson.id)}
                  className="min-h-[48px] rounded-2xl border px-2.5 py-2 text-left flex items-center gap-2 cursor-pointer transition-colors hover:bg-black/[0.015]"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <Headphones className="w-4 h-4 shrink-0" style={{ color: 'var(--teal-text)' }} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                      Nghe chép
                    </div>
                    <div className="text-[10.5px] truncate" style={{ color: 'var(--text3)' }}>
                      Mở bài
                    </div>
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('journey')}
                  className="min-h-[48px] rounded-2xl border px-2.5 py-2 text-left flex items-center gap-2 cursor-pointer transition-colors hover:bg-black/[0.015]"
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <Flag className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                      Hành trình
                    </div>
                    <div className="text-[10.5px] truncate" style={{ color: 'var(--text3)' }}>
                      {journeySummary.clearedCount}/{journeySummary.totalStages} chặng
                    </div>
                  </div>
                </button>
              )}
            </div>
          </section>

          {/* ═══ TIER 3: QUIET COLLAPSIBLE EXTRAS ═══ */}
          <div className="space-y-2.5">
            {!placementProfile && !isStarterChecklistVisible && (
              <section
                data-testid="home-placement-banner"
                className="rounded-2xl border px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Target className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                  <span className="text-xs" style={{ color: 'var(--text2)' }}>
                    Chưa rõ trình độ? Làm bài test đầu vào 3 phút để gợi ý đúng lộ trình.
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="home-start-placement-btn"
                  onClick={() => openOnboarding(true)}
                  className="min-h-[40px] sm:min-h-0 px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:underline self-start sm:self-auto"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <span>Test đầu vào 3 phút</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </section>
            )}

            {shouldShowStarterChecklist && <StarterChecklistCard />}

            {/* Collapsible Journey Map Preview (Collapsed by default, required for quick map peek & E2E) */}
            <div
              className="rounded-2xl border overflow-hidden"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                data-testid="home-toggle-roadmap-btn"
                aria-expanded={showRoadmapOnHome}
                onClick={() => setShowRoadmapOnHome((v) => !v)}
                className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-black/[0.015] transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Flag className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                  <span className="text-xs font-medium truncate" style={{ color: 'var(--text2)' }}>
                    Xem nhanh bản đồ Hành trình 6 Chặng
                  </span>
                  <span
                    className="text-[11px] font-semibold tabular-nums shrink-0"
                    style={{ color: 'var(--text3)' }}
                  >
                    (đã qua {journeySummary.clearedCount}/{journeySummary.totalStages})
                  </span>
                </div>
                <span
                  className="text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <span className="hidden sm:inline">{showRoadmapOnHome ? 'Thu gọn' : 'Mở'}</span>
                  {showRoadmapOnHome ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>
              {showRoadmapOnHome && (
                <div
                  className="p-3 sm:p-4 pt-3 border-t space-y-2.5"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <JourneyMapCard compact />
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setActiveTab('journey')}
                      className="text-xs font-semibold hover:underline cursor-pointer inline-flex items-center gap-1"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      <span>Mở trang Hành trình đầy đủ</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('progress')}
                      className="text-xs font-medium hover:underline cursor-pointer"
                      style={{ color: 'var(--text3)' }}
                    >
                      Lịch học {dailyPlan.roadmap.totalWeeks} tuần →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ═══ RIGHT RAIL (Desktop 4 cols; visible 7-day strip + collapsible summary on Mobile < lg) ═══ */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Mobile Compact 1-Row 7-Day Activity Dot Strip (always visible on < lg) */}
          <div
            data-testid="home-mobile-7day-strip"
            className="lg:hidden rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="min-w-0 shrink-0">
              <div className="text-[11px] font-semibold" style={{ color: 'var(--text)' }}>
                7 ngày qua
              </div>
              <div className="text-[10px] tabular-nums" style={{ color: 'var(--text3)' }}>
                {last7Days.filter((d) => d.count > 0).length}/7 ngày học
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {last7Days.map((day) => {
                const active = day.count > 0;
                return (
                  <div
                    key={day.key}
                    className="flex flex-col items-center gap-1"
                    title={`${day.key}: ${day.count} lượt học`}
                  >
                    <span
                      className="w-6 h-6 rounded-full border flex items-center justify-center text-[10px] font-bold tabular-nums"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                        borderColor: day.isToday
                          ? 'var(--accent)'
                          : active
                            ? 'var(--accent)'
                            : 'var(--border)',
                        color: active ? '#fff' : 'var(--text3)',
                      }}
                    >
                      {active ? day.count : '·'}
                    </span>
                    <span
                      className="text-[9.5px] font-medium leading-none"
                      style={{ color: day.isToday ? 'var(--accent-text)' : 'var(--text3)' }}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Collapsible Toggle Header */}
          <button
            type="button"
            onClick={() => setShowMobileSummary((v) => !v)}
            aria-expanded={showMobileSummary}
            className="lg:hidden w-full min-h-[48px] rounded-2xl border px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                Tiến độ tuần này &amp; Sổ lỗi
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                {words.length} từ · {examHistory.length} đề · {examMistakes.filter((m) => !m.resolvedAt).length} câu cần ôn
              </div>
            </div>
            {showMobileSummary ? (
              <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--text3)' }} />
            )}
          </button>

          <div className={showMobileSummary ? 'space-y-4' : 'hidden lg:block space-y-4'}>
            {/* Weekly Progress Card */}
            <div
              className="rounded-2xl border p-4 sm:p-5 space-y-4"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Tiến độ tuần này</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('progress')}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Xem chi tiết →
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {last7Days.map((day) => {
                  const active = day.count > 0;
                  return (
                    <div key={day.key} className="flex flex-col items-center gap-1.5">
                      <div
                        className="w-full aspect-square rounded-lg border flex items-center justify-center text-[11px] font-semibold tabular-nums"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                          borderColor: day.isToday
                            ? 'var(--accent)'
                            : active
                              ? 'var(--border2)'
                              : 'var(--border)',
                          color: active ? 'var(--accent-text)' : 'var(--text3)',
                        }}
                        title={`${day.key}: ${day.count} lượt học`}
                      >
                        {day.count > 0 ? day.count : '·'}
                      </div>
                      <span
                        className="text-[10px] font-medium"
                        style={{ color: day.isToday ? 'var(--text)' : 'var(--text3)' }}
                      >
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div
                className="pt-3 border-t grid grid-cols-3 gap-2 text-center"
                style={{ borderColor: 'var(--border)' }}
              >
                {[
                  { label: 'Từ đã lưu', value: words.length },
                  { label: 'Đề đã làm', value: examHistory.length },
                  { label: 'Câu nghe chép', value: totalDictationDone },
                ].map((stat) => (
                  <div key={stat.label} className="space-y-0.5">
                    <div
                      className="text-base font-semibold tabular-nums"
                      style={{ color: 'var(--text)' }}
                    >
                      {stat.value}
                    </div>
                    <div className="text-[10.5px]" style={{ color: 'var(--text3)' }}>
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mistakes Notebook Card (Top 2) */}
            <div
              className="rounded-2xl border p-4 sm:p-5 space-y-3"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold flex items-center gap-1.5">
                  <BookMarked className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
                  Sổ lỗi cần ôn ({examMistakes.filter((m) => !m.resolvedAt).length})
                </h2>
                {examMistakes.length > 0 && (
                  <button
                    type="button"
                    data-testid="home-open-mistakes-btn"
                    onClick={openExamMistakes}
                    className="text-xs font-semibold hover:underline cursor-pointer shrink-0"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Ôn Sổ lỗi →
                  </button>
                )}
              </div>

              {examMistakes.filter((m) => !m.resolvedAt).length === 0 ? (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text3)' }}>
                  {examMistakes.length > 0
                    ? `Tuyệt vời! Bạn đã khắc phục toàn bộ ${examMistakes.length} câu trong Sổ lỗi.`
                    : 'Chưa có câu sai nào. Các câu hay nhầm khi luyện đề sẽ tự gom về đây để bạn ôn nhanh trước ngày thi.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {examMistakes
                    .filter((m) => !m.resolvedAt)
                    .slice(0, 2)
                    .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        savePendingBuilderPreset(
                          inferPracticePresetFromQuestion({
                            questionNumber: m.questionNumber,
                            partLabel: m.examTitle,
                            explanationVi: m.explanationVi,
                            skillTags: m.skillTags,
                            sourceLabel: `Luyện lại dạng câu hay nhầm (Câu ${m.questionNumber})`,
                          })
                        );
                        openMarketBuilder(false);
                      }}
                      className="w-full rounded-xl border p-3 text-left space-y-1 cursor-pointer hover:opacity-90"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                        Câu {m.questionNumber} · {m.examTitle}
                      </div>
                      <p
                        className="text-[11px] line-clamp-2 leading-relaxed"
                        style={{ color: 'var(--text2)' }}
                      >
                        {m.explanationVi}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Optional Ultra-Compact Collapsible Recent Words (Max 3, hidden when empty) */}
            {recentWords.length > 0 && (
              <div
                className="rounded-2xl border overflow-hidden"
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setShowRecentWords((v) => !v)}
                  aria-expanded={showRecentWords}
                  className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-black/[0.015] transition-colors"
                >
                  <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
                    Sổ từ gần đây ({words.length})
                  </span>
                  {showRecentWords ? (
                    <ChevronUp className="w-4 h-4" style={{ color: 'var(--text3)' }} />
                  ) : (
                    <ChevronDown className="w-4 h-4" style={{ color: 'var(--text3)' }} />
                  )}
                </button>
                {showRecentWords && (
                  <div className="border-t divide-y" style={{ borderColor: 'var(--border)' }}>
                    {recentWords.map((w) => (
                      <div
                        key={w.id}
                        className="px-4 py-2 flex items-center justify-between gap-2"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>
                            {w.word}
                          </div>
                          <div className="text-[11px] truncate" style={{ color: 'var(--text3)' }}>
                            {w.meaning}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakEnglish(w.word)}
                          aria-label={`Nghe phát âm ${w.word}`}
                          className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80"
                          style={{
                            backgroundColor: 'var(--bg)',
                            borderColor: 'var(--border)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <div className="px-4 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setActiveTab('wordlist')}
                        className="text-xs font-semibold hover:underline cursor-pointer"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        Xem toàn bộ sổ từ →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {showRenewalModal && (
        <BillingCheckoutModal
          open={showRenewalModal}
          onClose={() => setShowRenewalModal(false)}
          initialSku={activePlanTier === 'pro' ? 'pro_month' : 'self_study_year'}
          initialTab="vietqr"
          onActivated={() => {
            setShowRenewalModal(false);
            setRenewalDismissed(true);
            planExpiryCache = null;
            showToast('Đã gia hạn gói học thành công! Chúc bạn tiếp tục giữ vững nhịp học.', 'success');
            void fetch('/api/auth/me', { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .then((d: { user?: { planTier?: 'free' | 'self_study' | 'pro' | 'club'; planExpiresAt?: string | null } } | null) => {
                if (d?.user?.planTier) setActivePlanTier(d.user.planTier);
                if (typeof d?.user?.planExpiresAt === 'string') setPlanExpiresAt(d.user.planExpiresAt);
              })
              .catch(() => {});
          }}
        />
      )}
    </div>
  );
}
