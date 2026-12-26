import { canAddCustomLesson } from '@/lib/plan-entitlements';
import { deleteLocalAudioBlob } from '@/lib/storage-adapter';
import type { DeletedTombstone, DictationLesson } from '@/types/wordnest';
import {
  pruneExpiredTombstones,
  type DictationSlice,
  type WordNestSliceCreator,
} from './types';

export const createDictationSlice: WordNestSliceCreator<DictationSlice> = (set, get) => ({
  customLessons: [],
  dictationProgress: {},

  addCustomLesson: (lesson) => {
    const nowIso = new Date().toISOString();
    const stampedLesson: DictationLesson = {
      ...lesson,
      addedAt:
        typeof lesson.addedAt === 'string' && lesson.addedAt.includes('T')
          ? lesson.addedAt
          : nowIso,
      updatedAt: nowIso,
    };
    const state = get();
    const isUpdatingExisting = state.customLessons.some(
      (l) =>
        l.id === stampedLesson.id ||
        (Boolean(stampedLesson.youtubeId) && l.youtubeId === stampedLesson.youtubeId)
    );
    if (!isUpdatingExisting) {
      const lessonGate = canAddCustomLesson(state.activePlanTier, state.customLessons.length);
      if (!lessonGate.allowed) {
        state.showToast(
          lessonGate.reasonVi ||
            'Gói Trải Nghiệm tạo tối đa 5 bài Nghe video YouTube. Nâng cấp gói Tự Học (149k/năm) để luyện nghe không giới hạn!',
          'error'
        );
        return false;
      }
    }
    set((s) => ({
      customLessons: [
        stampedLesson,
        ...s.customLessons.filter(
          (l) =>
            l.id !== stampedLesson.id &&
            (!stampedLesson.youtubeId || l.youtubeId !== stampedLesson.youtubeId)
        ),
      ],
      deletedItems: s.deletedItems.filter(
        (t) =>
          !(
            t.kind === 'lesson' &&
            (t.id === stampedLesson.id ||
              (stampedLesson.youtubeId && t.key === `yt:${stampedLesson.youtubeId}`))
          )
      ),
    }));
    return true;
  },

  deleteCustomLesson: (lessonId) => {
    const target = get().customLessons.find((l) => l.id === lessonId);
    if (target?.sourceType === 'audio') {
      if (target.audioUrl?.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(target.audioUrl);
        } catch {
          // Ignore
        }
      }
      void deleteLocalAudioBlob(lessonId);
    }
    const deletedAt = new Date().toISOString();
    const tombstone: DeletedTombstone = {
      kind: 'lesson',
      id: lessonId,
      key: target?.youtubeId ? `yt:${target.youtubeId}` : undefined,
      deletedAt,
    };
    set((s) => {
      const nextProgress = { ...s.dictationProgress };
      delete nextProgress[lessonId];
      return {
        customLessons: s.customLessons.filter((l) => l.id !== lessonId),
        dictationProgress: nextProgress,
        activeDictationLessonId:
          s.activeDictationLessonId === lessonId ? null : s.activeDictationLessonId,
        deletedItems: pruneExpiredTombstones([
          tombstone,
          ...s.deletedItems.filter((t) => !(t.kind === 'lesson' && t.id === lessonId)),
        ]),
      };
    });
  },

  updateLessonSegments: (lessonId, segments) => {
    const nowIso = new Date().toISOString();
    const validSegIds = new Set(segments.map((seg) => seg.id));
    set((s) => {
      const prevProg = s.dictationProgress[lessonId];
      const nextDictationProgress = prevProg
        ? {
            ...s.dictationProgress,
            [lessonId]: {
              ...prevProg,
              completedSegmentIds: prevProg.completedSegmentIds.filter((id) =>
                validSegIds.has(id)
              ),
              lastSegmentIndex:
                segments.length > 0
                  ? Math.min(prevProg.lastSegmentIndex, segments.length - 1)
                  : 0,
            },
          }
        : s.dictationProgress;
      return {
        customLessons: s.customLessons.map((l) =>
          l.id === lessonId
            ? { ...l, segments, segmentCount: segments.length, updatedAt: nowIso }
            : l
        ),
        dictationProgress: nextDictationProgress,
      };
    });
  },

  markDictationSegmentComplete: (lessonId, segmentId, segmentIndex, accuracy) => {
    const safeAcc = Number.isFinite(accuracy)
      ? Math.max(0, Math.min(100, Math.round(accuracy)))
      : 100;
    const safeIdx = Number.isFinite(segmentIndex) ? Math.max(0, Math.round(segmentIndex)) : 0;
    set((s) => {
      const prev = s.dictationProgress[lessonId] || {
        lessonId,
        completedSegmentIds: [],
        lastSegmentIndex: 0,
        lastPracticedAt: new Date().toISOString(),
        accuracySum: 0,
        attempts: 0,
      };
      const completed = prev.completedSegmentIds.includes(segmentId)
        ? prev.completedSegmentIds
        : [...prev.completedSegmentIds, segmentId];

      return {
        dictationProgress: {
          ...s.dictationProgress,
          [lessonId]: {
            ...prev,
            completedSegmentIds: completed,
            lastSegmentIndex: safeIdx,
            lastPracticedAt: new Date().toISOString(),
            accuracySum: (Number.isFinite(prev.accuracySum) ? prev.accuracySum : 0) + safeAcc,
            attempts: (Number.isFinite(prev.attempts) ? prev.attempts : 0) + 1,
          },
        },
      };
    });
    get().recordActivity();
    get().markDailyMissionDone('listening');
  },

  setLessonLastIndex: (lessonId, segmentIndex) => {
    const safeIdx = Number.isFinite(segmentIndex) ? Math.max(0, Math.round(segmentIndex)) : 0;
    set((s) => {
      const prev = s.dictationProgress[lessonId] || {
        lessonId,
        completedSegmentIds: [],
        lastSegmentIndex: 0,
        lastPracticedAt: new Date().toISOString(),
        accuracySum: 0,
        attempts: 0,
      };
      return {
        dictationProgress: {
          ...s.dictationProgress,
          [lessonId]: {
            ...prev,
            lastSegmentIndex: safeIdx,
            lastPracticedAt: new Date().toISOString(),
          },
        },
      };
    });
  },
});
