import type {
  DictationLesson,
  DictationLessonProgress,
  RoadmapProgressState,
  StudyGoalTrack,
} from '../types/wordnest.ts';
import { getCurrentWeekNumber, getRoadmapForTrack, type RoadmapWeekPlan } from './study-roadmaps.ts';
import { SHOW_IELTS_TRACK } from './feature-flags.ts';
import { getLessonSegmentCount } from './lesson-loader.ts';

export type DictationLevelFilter = 'all' | 'easy' | 'medium' | 'hard';
export type DictationDurationFilter = 'all' | 'short' | 'medium' | 'long';
export type DictationSortOption = 'recommended' | 'duration_asc' | 'duration_desc' | 'sentences_desc';

export const DICTATION_CATEGORY_LABELS: Readonly<Record<string, string>> = {
  all: 'Tất cả chủ đề',
  business: 'TOEIC Công sở (Audio)',
  ted: 'TED Talks & Tư duy',
  ielts: 'Diễn thuyết & Học thuật',
  daily: 'Giao tiếp Đời thực',
  shorts: 'Khởi động nhanh',
  music: 'Nghe qua Âm nhạc',
  custom: SHOW_IELTS_TRACK ? 'Bài tự tạo & IELTS Audio' : 'Bài tự tạo & Audio MP3',
};

export const DICTATION_LEVEL_OPTIONS: ReadonlyArray<{
  id: DictationLevelFilter;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'Mọi trình độ', shortLabel: 'Tất cả' },
  { id: 'easy', label: 'A2 Mất gốc', shortLabel: 'A2 Dễ' },
  { id: 'medium', label: 'B1–B2 Trung cấp', shortLabel: 'B1–B2' },
  { id: 'hard', label: 'C1 Học thuật', shortLabel: 'C1 Khó' },
];

export const DICTATION_DURATION_OPTIONS: ReadonlyArray<{
  id: DictationDurationFilter;
  label: string;
  shortLabel: string;
}> = [
  { id: 'all', label: 'Mọi thời lượng', shortLabel: 'Tất cả' },
  { id: 'short', label: 'Ngắn (≤ 5p)', shortLabel: '≤ 5p' },
  { id: 'medium', label: 'Vừa (5–10p)', shortLabel: '5–10p' },
  { id: 'long', label: 'Dài (> 10p)', shortLabel: '> 10p' },
];

export const DICTATION_LEVEL_BADGES: Readonly<
  Record<'easy' | 'medium' | 'hard', { label: string; bg: string; color: string }>
> = {
  easy: { label: 'A2 Mất gốc', bg: 'var(--green-soft)', color: 'var(--green-text)' },
  medium: { label: 'B1–B2 Trung cấp', bg: 'var(--gold-soft)', color: 'var(--gold)' },
  hard: { label: 'C1 Học thuật', bg: 'var(--red-soft)', color: 'var(--red-text)' },
};

export function matchesDurationBucket(
  durationSec: number,
  bucket: DictationDurationFilter
): boolean {
  if (bucket === 'all') return true;
  if (bucket === 'short') return durationSec <= 300;
  if (bucket === 'medium') return durationSec > 300 && durationSec <= 600;
  return durationSec > 600;
}

export interface DictationRecommendationBundle {
  track: StudyGoalTrack;
  roadmapTitle: string;
  currentWeek: RoadmapWeekPlan;
  lessons: DictationLesson[];
}

export function getRecommendedDictationLessons(
  allLessons: ReadonlyArray<DictationLesson>,
  track: StudyGoalTrack,
  roadmapProgress?: RoadmapProgressState,
  dictationProgress?: Record<string, DictationLessonProgress>,
  limit = 3
): DictationRecommendationBundle {
  const roadmap = getRoadmapForTrack(track);
  const weekNum = getCurrentWeekNumber(track, roadmapProgress);
  const currentWeek = roadmap.weeks.find((w) => w.week === weekNum) || roadmap.weeks[0];
  const targetLevel = currentWeek.dictationLevel;

  const preferredCategories: Record<StudyGoalTrack, string[]> = {
    foundation: ['business', 'daily', 'shorts', 'music', 'ted'],
    toeic_550: ['business', 'daily', 'ted', 'shorts'],
    toeic_750: ['business', 'ted', 'daily', 'ielts'],
    toeic_900: ['business', 'ted', 'ielts', 'daily'],
    ielts_65: ['ielts', 'ted'],
  };
  const catPrefs = preferredCategories[track] || ['ted', 'daily'];

  const scored = allLessons
    .filter((l) => !l.isCustom)
    .map((lesson) => {
      let score = 0;

      // 1. Exact level match is top priority
      if (lesson.level === targetLevel) score += 40;
      else if (
        (targetLevel === 'easy' && lesson.level === 'medium') ||
        (targetLevel === 'hard' && lesson.level === 'medium') ||
        (targetLevel === 'medium' && lesson.level === 'easy')
      ) {
        score += 15;
      }

      // 2. Track-appropriate category preference
      const catRank = catPrefs.indexOf(lesson.category);
      if (catRank >= 0) score += (catPrefs.length - catRank) * 6;

      // 3. Prefer focused study-friendly lengths (3–15 min) over super-long entertainment clips
      if (lesson.durationSec >= 180 && lesson.durationSec <= 900) score += 12;
      else if (lesson.durationSec < 180) score += 8;
      else if (lesson.durationSec > 1300) score -= 10;

      // 4. Slightly prefer unfinished lessons so the shelf stays fresh
      const done = dictationProgress?.[lesson.id]?.completedSegmentIds.length || 0;
      const total = getLessonSegmentCount(lesson);
      if (total > 0 && done >= total) score -= 20;
      else if (done > 0) score += 6; // resume in-progress first

      return { lesson, score };
    })
    .sort((a, b) => b.score - a.score);

  return {
    track,
    roadmapTitle: roadmap.shortTitle,
    currentWeek,
    lessons: scored.slice(0, limit).map((item) => item.lesson),
  };
}

export function filterAndSortDictationLessons(params: {
  lessons: ReadonlyArray<DictationLesson>;
  category: string;
  level: DictationLevelFilter;
  duration: DictationDurationFilter;
  query: string;
  sortBy: DictationSortOption;
  recommendedIds?: ReadonlySet<string>;
}): DictationLesson[] {
  let list = [...params.lessons];

  if (params.category === 'custom') {
    list = list.filter((l) => l.isCustom || l.sourceType === 'audio');
  } else if (params.category !== 'all') {
    list = list.filter((l) => l.category === params.category);
  }

  if (params.level !== 'all') {
    list = list.filter((l) => l.level === params.level);
  }

  if (params.duration !== 'all') {
    list = list.filter((l) => matchesDurationBucket(l.durationSec, params.duration));
  }

  const q = params.query.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.channel.toLowerCase().includes(q) ||
        (l.description && l.description.toLowerCase().includes(q))
    );
  }

  if (params.sortBy === 'duration_asc') {
    list.sort((a, b) => a.durationSec - b.durationSec);
  } else if (params.sortBy === 'duration_desc') {
    list.sort((a, b) => b.durationSec - a.durationSec);
  } else if (params.sortBy === 'sentences_desc') {
    list.sort((a, b) => getLessonSegmentCount(b) - getLessonSegmentCount(a));
  } else if (params.recommendedIds && params.recommendedIds.size > 0) {
    list.sort((a, b) => {
      const ra = params.recommendedIds!.has(a.id) ? 1 : 0;
      const rb = params.recommendedIds!.has(b.id) ? 1 : 0;
      return rb - ra;
    });
  }

  return list;
}
