import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mergeWordNestBackups } from '../src/lib/sync-merge.ts';
import type { WordNestBackupV1 } from '../src/types/wordnest.ts';

describe('Conflict-Free Two-Way Sync Merge', () => {
  it('merges words added offline on both devices and picks newer updatedAt without losing folders', () => {
    const local: WordNestBackupV1 = {
      words: [
        {
          id: 'w1',
          word: 'mitigate',
          phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
          meaning: 'giảm nhẹ',
          mastery: 1,
          seen: 3,
          known: 2,
          folderIds: ['f-ielts'],
          updatedAt: '2026-11-26T10:00:00.000Z',
        },
        {
          id: 'w-laptop-only',
          word: 'ubiquitous',
          meaning: 'phổ biến khắp nơi',
          folderIds: [],
          updatedAt: '2026-11-26T11:00:00.000Z',
        },
      ],
      folders: [{ id: 'f-ielts', name: 'IELTS', createdAt: '2026-11-01' }],
    };

    const remote: WordNestBackupV1 = {
      words: [
        {
          id: 'w1',
          word: 'mitigate',
          phonetic: '',
          meaning: 'giảm nhẹ, làm dịu bớt',
          mastery: 2,
          seen: 5,
          known: 4,
          folderIds: ['f-review'],
          updatedAt: '2026-11-26T12:00:00.000Z',
        },
        {
          id: 'w-phone-only',
          word: 'resilient',
          meaning: 'kiên cường',
          folderIds: [],
          updatedAt: '2026-11-26T11:30:00.000Z',
        },
      ],
      folders: [{ id: 'f-review', name: 'Ôn thi', createdAt: '2026-11-02' }],
    };

    const merged = mergeWordNestBackups(local, remote);
    assert.equal(merged.words.length, 3);

    const mitigate = merged.words.find((w) => w.word === 'mitigate');
    assert.ok(mitigate);
    // Remote was newer -> keeps updated meaning & mastery=2, while preserving local IPA & unioning folders!
    assert.equal(mitigate.meaning, 'giảm nhẹ, làm dịu bớt');
    assert.equal(mitigate.mastery, 2);
    assert.equal(mitigate.phonetic, '/ˈmɪt.ɪ.ɡeɪt/');
    assert.deepEqual(mitigate.folderIds?.sort(), ['f-ielts', 'f-review']);
    assert.equal(merged.folders?.length, 2);
  });

  it('unions completed dictation segments and preserves max streak/stats across devices', () => {
    const local: WordNestBackupV1 = {
      words: [],
      streak: {
        count: 4,
        lastDate: '2026-11-25',
        history: { '2026-11-24': 10, '2026-11-25': 5 },
        freezes: 1,
        frozenDates: ['2026-11-20'],
      },
      dictationProgress: {
        'ted-1': {
          lessonId: 'ted-1',
          completedSegmentIds: ['s1', 's2'],
          lastSegmentIndex: 2,
          lastPracticedAt: '2026-11-26T09:00:00.000Z',
          accuracySum: 180,
          attempts: 2,
        },
      },
      airCombatStats: { gamesPlayed: 3, bestScore: 1200, bestWave: 4, bestWpm: 45, totalDestroyed: 30 },
    };

    const remote: WordNestBackupV1 = {
      words: [],
      streak: {
        count: 5,
        lastDate: '2026-11-26',
        history: { '2026-11-25': 12, '2026-11-26': 8 },
        freezes: 2,
        frozenDates: ['2026-11-22'],
      },
      dictationProgress: {
        'ted-1': {
          lessonId: 'ted-1',
          completedSegmentIds: ['s2', 's3', 's4'],
          lastSegmentIndex: 4,
          lastPracticedAt: '2026-11-26T11:00:00.000Z',
          accuracySum: 270,
          attempts: 3,
        },
      },
      airCombatStats: { gamesPlayed: 5, bestScore: 950, bestWave: 6, bestWpm: 52, totalDestroyed: 48 },
    };

    const merged = mergeWordNestBackups(local, remote);
    assert.deepEqual(
      merged.dictationProgress?.['ted-1']?.completedSegmentIds.sort(),
      ['s1', 's2', 's3', 's4']
    );
    assert.equal(merged.streak?.count, 5);
    assert.equal(merged.streak?.history['2026-11-24'], 10);
    assert.equal(merged.streak?.history['2026-11-25'], 12);
    assert.equal(merged.streak?.history['2026-11-26'], 8);
    assert.deepEqual(merged.streak?.frozenDates, ['2026-11-20', '2026-11-22']);
    assert.equal(merged.airCombatStats?.bestScore, 1200);
    assert.equal(merged.airCombatStats?.bestWave, 6);
  });

  it('respects deletion tombstones and remaps duplicate folder IDs without dangling references', () => {
    const local: WordNestBackupV1 = {
      words: [
        { id: 'w-keep', word: 'keep', meaning: 'giữ', folderIds: ['f-local-ielts'], updatedAt: '2026-11-26T10:00:00.000Z' },
      ],
      folders: [{ id: 'f-local-ielts', name: 'IELTS', createdAt: '2026-11-01' }],
      deletedItems: [
        { kind: 'word', id: 'w-old', key: 'obsolete', deletedAt: '2026-11-26T12:00:00.000Z' },
      ],
    };

    const remote: WordNestBackupV1 = {
      words: [
        { id: 'w-old', word: 'obsolete', meaning: 'lỗi thời', folderIds: [], updatedAt: '2026-11-26T09:00:00.000Z' },
        { id: 'w-remote', word: 'fresh', meaning: 'mới', folderIds: ['f-remote-ielts'], updatedAt: '2026-11-26T11:00:00.000Z' },
      ],
      folders: [{ id: 'f-remote-ielts', name: 'IELTS', createdAt: '2026-11-02' }],
      customLessons: [
        {
          id: 'audio-1',
          youtubeId: '',
          sourceType: 'audio',
          audioUrl: 'blob:http://127.0.0.1:3000/dead-uuid',
          title: 'IELTS Audio',
          channel: 'Local',
          category: 'ielts',
          level: 'medium',
          durationSec: 60,
          thumbnail: '',
          segments: [],
          isCustom: true,
          addedAt: '2026-11-26',
        },
      ],
    };

    const merged = mergeWordNestBackups(local, remote);
    // Deleted word must NOT resurrect from remote!
    assert.equal(merged.words.some((w) => w.word === 'obsolete'), false);
    // Duplicate-name folders merged to 1, and remote word's folderId remapped to surviving folder ID!
    assert.equal(merged.folders?.length, 1);
    const survivingFolderId = merged.folders![0].id;
    const freshWord = merged.words.find((w) => w.word === 'fresh');
    assert.deepEqual(freshWord?.folderIds, [survivingFolderId]);
    // Ephemeral blob: URL stripped on sync
    assert.equal(merged.customLessons?.[0]?.audioUrl, undefined);
  });

  it('preserves restored folder membership and prunes stale trash/tombstones when an item is restored newer than deletion', () => {
    const local: WordNestBackupV1 = {
      words: [
        {
          id: 'w1',
          word: 'phoenix',
          meaning: 'phượng hoàng',
          folderIds: ['f1'],
          updatedAt: '2026-11-27T12:00:00.000Z',
        },
      ],
      folders: [
        { id: 'f1', name: 'Mythology', createdAt: '2026-11-01', updatedAt: '2026-11-27T12:00:00.000Z' },
      ],
      trash: [],
      deletedItems: [],
    };

    const remote: WordNestBackupV1 = {
      words: [],
      folders: [],
      trash: [
        {
          kind: 'word',
          deletedAt: '2026-11-27T10:00:00.000Z',
          data: {
            id: 'w1',
            word: 'phoenix',
            phonetic: '',
            meaning: 'phượng hoàng',
            example: '',
            type: 'noun',
            category: '',
            level: 'medium',
            mastery: 0,
            known: 0,
            seen: 0,
            folderIds: ['f1'],
            addedAt: '2026-11-01',
          },
        },
      ],
      deletedItems: [
        { kind: 'word', id: 'w1', key: 'phoenix', deletedAt: '2026-11-27T10:00:00.000Z' },
        { kind: 'folder', id: 'f1', deletedAt: '2026-11-27T10:00:00.000Z' },
      ],
    };

    const merged = mergeWordNestBackups(local, remote);
    assert.equal(merged.folders?.length, 1);
    assert.equal(merged.words.length, 1);
    assert.deepEqual(merged.words[0].folderIds, ['f1']);
    assert.equal(merged.trash?.length, 0);
    assert.equal(merged.deletedItems?.length, 0);
  });

  it('prefers newer DictationLesson.updatedAt even when edited transcript has fewer segments', () => {
    const local: WordNestBackupV1 = {
      words: [],
      customLessons: [
        {
          id: 'lesson-1',
          youtubeId: 'dQw4w9WgXcQ',
          title: 'Demo Video',
          channel: 'Test',
          category: 'custom',
          level: 'medium',
          durationSec: 60,
          thumbnail: '',
          segments: [
            { id: 's1', start: 0, end: 5, text: 'Fragment one' },
            { id: 's2', start: 5, end: 10, text: 'Fragment two' },
            { id: 's3', start: 10, end: 15, text: 'Fragment three' },
          ],
          isCustom: true,
          addedAt: '2026-11-26T10:00:00.000Z',
          updatedAt: '2026-11-26T10:00:00.000Z',
        },
      ],
    };

    const remote: WordNestBackupV1 = {
      words: [],
      customLessons: [
        {
          id: 'lesson-1',
          youtubeId: 'dQw4w9WgXcQ',
          title: 'Demo Video',
          channel: 'Test',
          category: 'custom',
          level: 'medium',
          durationSec: 60,
          thumbnail: '',
          segments: [{ id: 's-clean', start: 0, end: 15, text: 'Clean merged sentence.' }],
          isCustom: true,
          addedAt: '2026-11-26T10:00:00.000Z',
          updatedAt: '2026-11-26T12:00:00.000Z',
        },
      ],
    };

    const merged = mergeWordNestBackups(local, remote);
    assert.equal(merged.customLessons?.length, 1);
    assert.equal(merged.customLessons?.[0]?.segments.length, 1);
    assert.equal(merged.customLessons?.[0]?.segments[0]?.text, 'Clean merged sentence.');
  });

  it('preserves and deduplicates examHistory, examMistakes, and teacherSettings during two-way sync', () => {
    const local: WordNestBackupV1 = {
      words: [],
      examHistory: [
        {
          id: 'att-1',
          examId: 'ielts-1',
          examTitle: 'IELTS Sample',
          track: 'ielts_academic',
          mode: 'mock',
          correctCount: 8,
          totalCount: 10,
          scoreLabel: 'Band 7.5',
          numericScore: 7.5,
          durationSec: 600,
          skillBreakdown: {},
          completedAt: '2026-12-20T10:00:00.000Z',
        },
      ],
      examMistakes: [
        {
          id: 'm1',
          examId: 'ielts-1',
          examTitle: 'IELTS Sample',
          track: 'ielts_academic',
          questionId: 'q2',
          questionNumber: 2,
          prompt: 'Q2',
          userAnswer: 'TRUE',
          correctAnswer: 'FALSE',
          skillTags: ['ielts_tfng'],
          explanationVi: 'Old explanation',
          createdAt: '2026-12-20T10:00:00.000Z',
        },
      ],
      teacherSettings: { pedagogy: 'socratic', voiceRate: 1.05 },
    };

    const remote: WordNestBackupV1 = {
      words: [],
      examHistory: [
        {
          id: 'att-2',
          examId: 'toeic-1',
          examTitle: 'TOEIC Sample',
          track: 'toeic_lr',
          mode: 'tutor',
          correctCount: 11,
          totalCount: 12,
          scoreLabel: 'TOEIC Reading ~455/495',
          numericScore: 455,
          durationSec: 420,
          skillBreakdown: {},
          completedAt: '2026-12-21T10:00:00.000Z',
        },
      ],
      examMistakes: [
        {
          id: 'm1-newer',
          examId: 'ielts-1',
          examTitle: 'IELTS Sample',
          track: 'ielts_academic',
          questionId: 'q2',
          questionNumber: 2,
          prompt: 'Q2',
          userAnswer: 'NOT GIVEN',
          correctAnswer: 'FALSE',
          skillTags: ['ielts_tfng'],
          explanationVi: 'Newer explanation',
          createdAt: '2026-12-21T12:00:00.000Z',
        },
      ],
      teacherSettings: { companionLevel: 'active', pedagogy: 'direct' },
    };

    const merged = mergeWordNestBackups(local, remote);
    assert.equal(merged.examHistory?.length, 2);
    assert.equal(merged.examHistory?.[0]?.id, 'att-2');
    assert.equal(merged.examMistakes?.length, 1);
    assert.equal(merged.examMistakes?.[0]?.explanationVi, 'Newer explanation');
    assert.equal(merged.teacherSettings?.pedagogy, 'socratic');
    assert.equal(merged.teacherSettings?.companionLevel, 'active');
  });

  it('unions and deduplicates savedExamIds across devices without losing local bookmarks', () => {
    const local: WordNestBackupV1 = {
      words: [],
      savedExamIds: ['book:ETS 2024 RC', 'single:ets-2026-lc'],
    };
    const remote: WordNestBackupV1 = {
      words: [],
      savedExamIds: ['single:ets-2026-lc', 'single:cambridge-mindset-1'],
    };
    const merged = mergeWordNestBackups(local, remote);
    assert.deepEqual(merged.savedExamIds, [
      'book:ETS 2024 RC',
      'single:ets-2026-lc',
      'single:cambridge-mindset-1',
    ]);
  });
});
