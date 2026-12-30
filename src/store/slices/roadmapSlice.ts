import {
  applyJourneyBossResult,
  applyJourneyNodeCompletion,
  applySetActiveJourneyStage,
  EMPTY_JOURNEY_PROGRESS,
  getRecommendedStartStageId,
  getRecommendedStartStageOrder,
} from '@/lib/game-journey';
import { getPlanEntitlements } from '@/lib/plan-entitlements';
import { computeUpdatedStreak, localDateKey } from '@/lib/srs';
import { VOCAB_STARTER_PACKS } from '@/lib/starter-packs';
import { EMPTY_ROADMAP_PROGRESS, getRoadmapForTrack } from '@/lib/study-roadmaps';
import type { WordItem } from '@/types/wordnest';
import { genId, type RoadmapSlice, type WordNestSliceCreator } from './types';

export const createRoadmapSlice: WordNestSliceCreator<RoadmapSlice> = (set, get) => ({
  streak: { count: 0, lastDate: null, history: {}, freezes: 1, frozenDates: [] },
  quizStats: { totalGames: 0, totalQuestions: 0, totalCorrect: 0, bestScore: 0 },
  airCombatStats: { gamesPlayed: 0, bestScore: 0, bestWave: 0, bestWpm: 0, totalDestroyed: 0 },
  dailyGoal: 15,
  dailyMinutes: 30,
  studyGoalTrack: 'toeic_550',
  learningPreferences: null,
  placementProfile: null,
  roadmapProgress: EMPTY_ROADMAP_PROGRESS,
  onboardingCompleted: false,
  seenTours: {},
  starterChecklistDismissed: false,
  learnerLevel: 'intermediate',

  recordActivity: () => {
    const today = localDateKey();
    const result = computeUpdatedStreak(get().streak, today);
    set({ streak: result.next });
    if (result.usedFreeze) {
      get().showToast(
        `Khiên đóng băng đã bảo vệ chuỗi ${result.next.count} ngày học của bạn!`,
        'success'
      );
    } else if (result.earnedFreeze) {
      get().showToast(
        `Mốc ${result.next.count} ngày liên tiếp! Bạn nhận thêm 1 Khiên Đóng Băng Streak!`,
        'success'
      );
    }
  },

  recordQuizSession: (correct, total) => {
    const safeTotal = Number.isFinite(total) ? Math.max(0, Math.round(total)) : 0;
    const safeCorrect = Number.isFinite(correct)
      ? Math.max(0, Math.min(safeTotal, Math.round(correct)))
      : 0;
    const score = safeTotal > 0 ? Math.round((safeCorrect / safeTotal) * 100) : 0;
    set((s) => ({
      quizStats: {
        totalGames: s.quizStats.totalGames + 1,
        totalQuestions: s.quizStats.totalQuestions + safeTotal,
        totalCorrect: s.quizStats.totalCorrect + safeCorrect,
        bestScore: Math.max(s.quizStats.bestScore, score),
      },
    }));
    get().recordActivity();
  },

  recordAirCombatGame: (score, wave, wpm, destroyed) => {
    const sScore = Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0;
    const sWave = Number.isFinite(wave) ? Math.max(0, Math.round(wave)) : 0;
    const sWpm = Number.isFinite(wpm) ? Math.max(0, Math.round(wpm)) : 0;
    const sDestroyed = Number.isFinite(destroyed) ? Math.max(0, Math.round(destroyed)) : 0;
    set((s) => ({
      airCombatStats: {
        gamesPlayed: s.airCombatStats.gamesPlayed + 1,
        bestScore: Math.max(s.airCombatStats.bestScore, sScore),
        bestWave: Math.max(s.airCombatStats.bestWave, sWave),
        bestWpm: Math.max(s.airCombatStats.bestWpm, sWpm),
        totalDestroyed: s.airCombatStats.totalDestroyed + sDestroyed,
      },
    }));
    if (sDestroyed > 0) get().recordActivity();
  },

  setDailyGoal: (goal) => {
    if (!Number.isFinite(goal)) return;
    set({
      dailyGoal: Math.max(5, Math.min(100, Math.round(goal))),
      settingsUpdatedAt: new Date().toISOString(),
    });
  },

  setStudyGoalTrack: (track) =>
    set((s) => {
      const prevJourney = s.roadmapProgress.journey || EMPTY_JOURNEY_PROGRESS;
      const nextEntryOrder = getRecommendedStartStageOrder(track);
      const nextStartId = getRecommendedStartStageId(track);
      // Update entryStageOrder & focus stage cleanly without marking earlier stages done/cleared
      return {
        studyGoalTrack: track,
        settingsUpdatedAt: new Date().toISOString(),
        roadmapProgress: {
          ...s.roadmapProgress,
          journey: {
            ...prevJourney,
            entryStageOrder: nextEntryOrder,
            activeStageId: nextStartId,
          },
        },
      };
    }),

  setDailyMinutes: (minutes) =>
    set({ dailyMinutes: minutes, settingsUpdatedAt: new Date().toISOString() }),

  setLearningPreferences: (prefs) =>
    set({
      learningPreferences: prefs ? { ...prefs, updatedAt: new Date().toISOString() } : null,
      settingsUpdatedAt: new Date().toISOString(),
    }),

  savePlacementProfile: (profile) =>
    set((s) => {
      const nextTrack = profile ? profile.recommendedTrack : s.studyGoalTrack;
      if (!profile) {
        return { placementProfile: null };
      }
      const prevJourney = s.roadmapProgress.journey || EMPTY_JOURNEY_PROGRESS;
      const nextEntryOrder = getRecommendedStartStageOrder(nextTrack);
      const nextStartId = getRecommendedStartStageId(nextTrack);
      // Grant higher starting stage based on diagnostic placement; NEVER mark skipped earlier stages as learned/cleared
      return {
        placementProfile: profile,
        studyGoalTrack: nextTrack,
        settingsUpdatedAt: new Date().toISOString(),
        roadmapProgress: {
          ...s.roadmapProgress,
          journey: {
            ...prevJourney,
            entryStageOrder: Math.max(prevJourney.entryStageOrder || 1, nextEntryOrder),
            activeStageId: nextStartId,
          },
        },
      };
    }),

  markDailyMissionDone: (mission, dateKey) => {
    const key = dateKey || localDateKey();
    set((s) => {
      const prevList = s.roadmapProgress.dailyCompletedByDate[key] || [];
      if (prevList.includes(mission)) return s;
      return {
        roadmapProgress: {
          ...s.roadmapProgress,
          dailyCompletedByDate: {
            ...s.roadmapProgress.dailyCompletedByDate,
            [key]: [...prevList, mission],
          },
        },
      };
    });
  },

  toggleDailyMission: (mission, dateKey) => {
    const key = dateKey || localDateKey();
    set((s) => {
      const prevList = s.roadmapProgress.dailyCompletedByDate[key] || [];
      const exists = prevList.includes(mission);
      const nextList = exists
        ? prevList.filter((m) => m !== mission)
        : [...prevList, mission];
      return {
        roadmapProgress: {
          ...s.roadmapProgress,
          dailyCompletedByDate: {
            ...s.roadmapProgress.dailyCompletedByDate,
            [key]: nextList,
          },
        },
      };
    });
    get().recordActivity();
  },

  setCurrentRoadmapWeek: (track, week) => {
    const spec = getRoadmapForTrack(track);
    const clamped = Math.max(1, Math.min(spec.totalWeeks, Math.round(week)));
    set((s) => ({
      roadmapProgress: {
        ...s.roadmapProgress,
        currentWeekByTrack: {
          ...s.roadmapProgress.currentWeekByTrack,
          [track]: clamped,
        },
      },
    }));
  },

  completeRoadmapWeek: (track, week) => {
    const spec = getRoadmapForTrack(track);
    const clamped = Math.max(1, Math.min(spec.totalWeeks, Math.round(week)));
    set((s) => {
      const prevDone = s.roadmapProgress.completedWeeksByTrack[track] || [];
      const nextDone = prevDone.includes(clamped)
        ? prevDone
        : [...prevDone, clamped].sort((a, b) => a - b);
      const nextWeek = Math.min(spec.totalWeeks, clamped + 1);
      return {
        roadmapProgress: {
          ...s.roadmapProgress,
          completedWeeksByTrack: {
            ...s.roadmapProgress.completedWeeksByTrack,
            [track]: nextDone,
          },
          currentWeekByTrack: {
            ...s.roadmapProgress.currentWeekByTrack,
            [track]: nextWeek,
          },
        },
      };
    });
    get().recordActivity();
  },

  setActiveJourneyStage: (stageId) => {
    set((s) => {
      const nextJourney = applySetActiveJourneyStage(
        s.roadmapProgress.journey,
        stageId,
        s.studyGoalTrack,
        s.placementProfile
      );
      if (!nextJourney) return s;
      return {
        roadmapProgress: {
          ...s.roadmapProgress,
          journey: nextJourney,
        },
      };
    });
  },

  completeJourneyNode: (stageId, node) => {
    let updated = false;
    set((s) => {
      const res = applyJourneyNodeCompletion(
        s.roadmapProgress.journey,
        stageId,
        node,
        s.studyGoalTrack,
        s.placementProfile
      );
      if (!res.updated) return s;
      updated = true;
      return {
        roadmapProgress: {
          ...s.roadmapProgress,
          journey: res.next,
        },
      };
    });
    if (updated) get().recordActivity();
  },

  recordJourneyBossResult: (stageId, correct, total) => {
    let outcome: { cleared: boolean; pct: number; stars: 0 | 1 | 2 | 3; xpEarned: number } = {
      cleared: false,
      pct: 0,
      stars: 0,
      xpEarned: 0,
    };
    let accepted = false;
    set((s) => {
      const res = applyJourneyBossResult(
        s.roadmapProgress.journey,
        stageId,
        correct,
        total,
        s.studyGoalTrack,
        s.placementProfile
      );
      outcome = res.outcome;
      accepted = res.accepted;
      if (!res.accepted) return s;
      return {
        roadmapProgress: {
          ...s.roadmapProgress,
          journey: res.next,
        },
      };
    });
    if (accepted) get().recordActivity();
    return outcome;
  },

  completeOnboarding: (level, dailyGoal, packIds, options) => {
    const nowIso = new Date().toISOString();
    const today = localDateKey();
    const state = get();
    const nextFolders = [...state.folders];
    const existingSet = new Set(state.words.map((w) => w.word.toLowerCase()));
    const maxFsrsWords = getPlanEntitlements(state.activePlanTier).maxFsrsWords;
    const remainingSlots = Number.isFinite(maxFsrsWords)
      ? Math.max(0, maxFsrsWords - state.words.length)
      : Number.POSITIVE_INFINITY;
    const toAdd: WordItem[] = [];

    for (const packId of packIds) {
      if (toAdd.length >= remainingSlots) break;
      const pack = VOCAB_STARTER_PACKS.find((p) => p.id === packId);
      if (!pack) continue;
      let folder = nextFolders.find(
        (f) => f.name.trim().toLowerCase() === pack.folderName.trim().toLowerCase()
      );
      if (!folder) {
        folder = {
          id: genId('f'),
          name: pack.folderName.trim(),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        nextFolders.push(folder);
      }
      for (const item of pack.words) {
        if (toAdd.length >= remainingSlots) break;
        const key = item.word.trim().toLowerCase();
        if (!key || existingSet.has(key)) continue;
        existingSet.add(key);
        toAdd.push({
          id: genId('w'),
          word: item.word.trim(),
          phonetic: item.phonetic.trim(),
          meaning: item.meaning.trim(),
          example: item.example.trim(),
          type: item.type,
          category: pack.category,
          level: item.level,
          mastery: 0,
          known: 0,
          seen: 0,
          folderIds: [folder.id],
          addedAt: today,
          updatedAt: nowIso,
        });
      }
    }

    const safeGoal = Number.isFinite(dailyGoal)
      ? Math.max(5, Math.min(100, Math.round(dailyGoal)))
      : 15;
    // Single atomic store commit avoids up to 9 consecutive full-JSON disk/IDB writes
    set((s) => {
      const nextTrack = options?.studyGoalTrack ?? s.studyGoalTrack;
      const nextPlacement =
        options && 'placementProfile' in options
          ? options.placementProfile ?? null
          : s.placementProfile;
      const nextLearningPrefs =
        options && 'learningPreferences' in options
          ? options.learningPreferences
            ? { ...options.learningPreferences, updatedAt: nowIso }
            : null
          : s.learningPreferences;
      const entryOrder = getRecommendedStartStageOrder(
        nextPlacement?.recommendedTrack || nextTrack
      );
      const prevJourney = s.roadmapProgress.journey || EMPTY_JOURNEY_PROGRESS;
      return {
        folders: nextFolders,
        words: toAdd.length ? [...toAdd, ...s.words] : s.words,
        learnerLevel: level,
        dailyGoal: safeGoal,
        dailyMinutes: options?.dailyMinutes ?? s.dailyMinutes,
        studyGoalTrack: nextTrack,
        learningPreferences: nextLearningPrefs,
        placementProfile: nextPlacement,
        roadmapProgress: {
          ...s.roadmapProgress,
          journey: {
            ...prevJourney,
            entryStageOrder: entryOrder,
            activeStageId: getRecommendedStartStageId(
              nextPlacement?.recommendedTrack || nextTrack
            ),
          },
        },
        settingsUpdatedAt: nowIso,
        onboardingCompleted: true,
      };
    });
    return { totalAdded: toAdd.length };
  },

  setOnboardingCompleted: (completed) => set({ onboardingCompleted: completed }),

  markTourSeen: (tourId) =>
    set((s) => ({
      seenTours: { ...s.seenTours, [tourId]: true },
    })),

  resetAllTours: () => set({ seenTours: {}, starterChecklistDismissed: false }),

  setStarterChecklistDismissed: (dismissed) => set({ starterChecklistDismissed: dismissed }),
});
