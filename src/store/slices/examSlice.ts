import { applyMistakeResolution, extractCanonicalBankQuestionId } from '@/lib/exam-catalog';
import { dedupeExamHistoryByAttemptId } from '@/lib/offline-pending-grades';
import { DEFAULT_TEACHER_SETTINGS } from '@/lib/teacher-defaults';
import type { DeletedTombstone } from '@/types/wordnest';
import {
  pruneExpiredTombstones,
  type ExamSlice,
  type WordNestSliceCreator,
} from './types';

export const createExamSlice: WordNestSliceCreator<ExamSlice> = (set, get) => ({
  examHistory: [],
  swGradingHistory: [],
  examMistakes: [],
  savedExamIds: [],
  teacherSettings: DEFAULT_TEACHER_SETTINGS,

  recordExamAttempt: (summary, mistakes) => {
    set((s) => {
      const nextHistory = dedupeExamHistoryByAttemptId(s.examHistory, summary).slice(0, 60);
      // Deduplicate mistakes by (examId, questionId) AND canonical bank question ID (AI-10)
      const incomingKeys = new Set(mistakes.map((m) => `${m.examId}:${m.questionId}`));
      const incomingBankIds = new Set(
        mistakes
          .map((m) => extractCanonicalBankQuestionId(m.questionId))
          .filter((id): id is string => Boolean(id))
      );
      const incomingIds = new Set(mistakes.map((m) => m.id));
      const keptOld = s.examMistakes.filter((m) => {
        if (incomingKeys.has(`${m.examId}:${m.questionId}`)) return false;
        const bankId = extractCanonicalBankQuestionId(m.questionId);
        if (bankId && incomingBankIds.has(bankId)) return false;
        return true;
      });
      const freshIncoming = mistakes.map((m) => ({
        ...m,
        resolvedCorrectCount: 0,
        resolvedAt: undefined,
      }));
      const nextMistakes = [...freshIncoming, ...keptOld].slice(0, 120);
      return {
        examHistory: nextHistory,
        examMistakes: nextMistakes,
        deletedItems: s.deletedItems.filter(
          (t) =>
            !(
              t.kind === 'exam_mistake' &&
              (incomingIds.has(t.id) || (t.key && incomingKeys.has(t.key)))
            )
        ),
      };
    });
    get().recordActivity();
    get().markDailyMissionDone('exam');
  },

  recordPracticeMistakes: (mistakes) => {
    if (!mistakes || mistakes.length === 0) return;
    set((s) => {
      const incomingKeys = new Set(mistakes.map((m) => `${m.examId}:${m.questionId}`));
      const incomingBankIds = new Set(
        mistakes
          .map((m) => extractCanonicalBankQuestionId(m.questionId))
          .filter((id): id is string => Boolean(id))
      );
      const incomingIds = new Set(mistakes.map((m) => m.id));
      const keptOld = s.examMistakes.filter((m) => {
        if (incomingKeys.has(`${m.examId}:${m.questionId}`)) return false;
        const bankId = extractCanonicalBankQuestionId(m.questionId);
        if (bankId && incomingBankIds.has(bankId)) return false;
        return true;
      });
      const freshIncoming = mistakes.map((m) => ({
        ...m,
        resolvedCorrectCount: 0,
        resolvedAt: undefined,
      }));
      const nextMistakes = [...freshIncoming, ...keptOld].slice(0, 120);
      return {
        examMistakes: nextMistakes,
        deletedItems: s.deletedItems.filter(
          (t) =>
            !(
              t.kind === 'exam_mistake' &&
              (incomingIds.has(t.id) || (t.key && incomingKeys.has(t.key)))
            )
        ),
      };
    });
  },

  resolveMistakesFromPractice: (correctQuestionIds, opts) => {
    const current = get().examMistakes;
    const res = applyMistakeResolution(current, correctQuestionIds, opts);
    if (res.progressedCount > 0) {
      set({ examMistakes: res.nextMistakes });
    }
    return {
      newlyResolvedCount: res.newlyResolvedCount,
      progressedCount: res.progressedCount,
    };
  },

  recordSwGradingAttempt: (item) => {
    set((s) => ({
      swGradingHistory: [item, ...s.swGradingHistory.filter((x) => x.id !== item.id)].slice(0, 60),
    }));
    get().recordActivity();
    get().markDailyMissionDone('exam');
  },

  deleteSwGradingAttempt: (id) => {
    const deletedAt = new Date().toISOString();
    set((s) => ({
      swGradingHistory: s.swGradingHistory.filter((x) => x.id !== id),
      deletedItems: pruneExpiredTombstones([
        ...s.deletedItems.filter((t) => !(t.kind === 'sw_grading' && t.id === id)),
        {
          kind: 'sw_grading' as const,
          id,
          deletedAt,
        },
      ]),
    }));
  },

  updateTeacherSettings: (patch) => {
    set((s) => ({
      teacherSettings: {
        ...s.teacherSettings,
        ...patch,
        voicePresetV2113: true,
        voicePresetV2135: true,
        voicePresetV2136: true,
      },
      settingsUpdatedAt: new Date().toISOString(),
    }));
  },

  clearExamMistake: (mistakeId) => {
    const target = get().examMistakes.find((m) => m.id === mistakeId);
    const deletedAt = new Date().toISOString();
    set((s) => {
      const nextMistakes = s.examMistakes.filter((m) => m.id !== mistakeId);
      if (!target) {
        return { examMistakes: nextMistakes };
      }
      const canonicalBankId = extractCanonicalBankQuestionId(target.questionId);
      const key = canonicalBankId ? `bank:${canonicalBankId}` : `${target.examId}:${target.questionId}`;
      const tombstone: DeletedTombstone = {
        kind: 'exam_mistake',
        id: target.id,
        key,
        deletedAt,
      };
      return {
        examMistakes: nextMistakes,
        deletedItems: pruneExpiredTombstones([
          tombstone,
          ...s.deletedItems.filter(
            (t) => !(t.kind === 'exam_mistake' && (t.id === target.id || t.key === key))
          ),
        ]),
      };
    });
  },

  toggleSavedExam: (examKey) => {
    const clean = String(examKey || '').trim();
    if (!clean) return false;
    const exists = get().savedExamIds.includes(clean);
    const nowIso = new Date().toISOString();
    set((s) => {
      if (exists) {
        const tombstone: DeletedTombstone = {
          kind: 'saved_exam',
          id: clean,
          key: clean,
          deletedAt: nowIso,
        };
        return {
          savedExamIds: s.savedExamIds.filter((k) => k !== clean),
          deletedItems: pruneExpiredTombstones([
            tombstone,
            ...s.deletedItems.filter(
              (t) => !(t.kind === 'saved_exam' && (t.id === clean || t.key === clean))
            ),
          ]),
        };
      }
      return {
        savedExamIds: [clean, ...s.savedExamIds],
        deletedItems: s.deletedItems.filter(
          (t) => !(t.kind === 'saved_exam' && (t.id === clean || t.key === clean))
        ),
      };
    });
    return !exists;
  },
});
