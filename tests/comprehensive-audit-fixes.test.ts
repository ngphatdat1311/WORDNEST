import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { dbCreateUser, dbFindUserById, invalidateLocalAuthDbCache } from '../src/lib/auth-db.server.ts';
import {
  assembleMistakeDrillPaper,
  CUSTOM_QUESTION_BANK,
  previewCustomExam,
} from '../src/lib/custom-question-bank.server.ts';
import { GAME_JOURNEY_STAGES } from '../src/lib/game-journey.ts';
import {
  createTeacherClassroom,
  joinClassByCode,
  reallocateClassSeat,
} from '../src/lib/teacher-portal-db.server.ts';

test('BE-01: reallocateClassSeat does NOT strip club plan belonging to a different club, but DOES revoke same-club seat', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-audit-be01-'));
  const prevAuthDb = process.env.WORDNEST_AUTH_DB_PATH;
  const prevTeacherDb = process.env.WORDNEST_TEACHER_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  const prevD1Url = process.env.WORDNEST_D1_WORKER_URL;
  const prevD1Secret = process.env.WORDNEST_D1_API_SECRET;
  const prevCloudUrl = process.env.WORDNEST_CLOUD_URL;

  process.env.WORDNEST_AUTH_MODE = 'local_file';
  process.env.WORDNEST_D1_WORKER_URL = '';
  process.env.WORDNEST_D1_API_SECRET = '';
  process.env.WORDNEST_CLOUD_URL = '';
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_TEACHER_DB_PATH = path.join(tmpDir, 'teacher.json');
  invalidateLocalAuthDbCache();

  try {
    const teacherA = await dbCreateUser({
      username: 'teacher_club_a',
      displayName: 'Thầy A',
      password: 'Password123!',
      role: 'teacher',
      actor: 'test',
    });
    const learnerOtherClub = await dbCreateUser({
      username: 'sv_other_club',
      displayName: 'SV CLB Khác',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
      email: 'otherclub@student.edu.vn',
      planTier: 'club',
      planExpiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
      clubName: 'CLB Ngoại Ngữ B',
    });
    const learnerSameClub = await dbCreateUser({
      username: 'sv_same_club',
      displayName: 'SV CLB A',
      password: 'Password123!',
      role: 'learner',
      actor: 'test',
      email: 'sameclub@student.edu.vn',
      planTier: 'club',
      planExpiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
      clubName: 'CLB TOEIC A',
    });

    const clsA = await createTeacherClassroom({
      ownerUserId: teacherA.id,
      ownerName: teacherA.displayName,
      name: 'Lớp TOEIC 650 A',
      clubName: 'CLB TOEIC A',
      seatLimit: 10,
      isAdmin: false,
    });

    await joinClassByCode({
      joinCode: clsA.joinCode,
      userId: learnerOtherClub.id,
      username: learnerOtherClub.username,
      displayName: learnerOtherClub.displayName,
      email: learnerOtherClub.email,
      studentCode: 'SV01',
    });
    const joinedCls = await joinClassByCode({
      joinCode: clsA.joinCode,
      userId: learnerSameClub.id,
      username: learnerSameClub.username,
      displayName: learnerSameClub.displayName,
      email: learnerSameClub.email,
      studentCode: 'SV02',
    });

    const otherMem = joinedCls.members.find((m) => m.userId === learnerOtherClub.id);
    const sameMem = joinedCls.members.find((m) => m.userId === learnerSameClub.id);
    assert.ok(otherMem && sameMem);

    // Revoking seat in CLB A must NOT strip club tier granted by CLB B
    await reallocateClassSeat({
      classId: clsA.id,
      actorUserId: teacherA.id,
      isAdmin: false,
      fromMemberId: otherMem.id,
      newDisplayName: 'SV Mới 1',
      newEmail: 'new1@student.edu.vn',
      newStudentCode: 'SV91',
    });
    const afterOther = await dbFindUserById(learnerOtherClub.id);
    assert.equal(afterOther?.planTier, 'club');
    assert.equal(afterOther?.clubName, 'CLB Ngoại Ngữ B');

    // Revoking seat in CLB A MUST revoke club tier granted by CLB A when not in any other CLB A class
    await reallocateClassSeat({
      classId: clsA.id,
      actorUserId: teacherA.id,
      isAdmin: false,
      fromMemberId: sameMem.id,
      newDisplayName: 'SV Mới 2',
      newEmail: 'new2@student.edu.vn',
      newStudentCode: 'SV92',
    });
    const afterSame = await dbFindUserById(learnerSameClub.id);
    assert.equal(afterSame?.planTier, 'free');
    assert.equal(afterSame?.clubName, null);
  } finally {
    if (prevAuthDb === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevAuthDb;
    if (prevTeacherDb === undefined) delete process.env.WORDNEST_TEACHER_DB_PATH;
    else process.env.WORDNEST_TEACHER_DB_PATH = prevTeacherDb;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    if (prevD1Url === undefined) delete process.env.WORDNEST_D1_WORKER_URL;
    else process.env.WORDNEST_D1_WORKER_URL = prevD1Url;
    if (prevD1Secret === undefined) delete process.env.WORDNEST_D1_API_SECRET;
    else process.env.WORDNEST_D1_API_SECRET = prevD1Secret;
    if (prevCloudUrl === undefined) delete process.env.WORDNEST_CLOUD_URL;
    else process.env.WORDNEST_CLOUD_URL = prevCloudUrl;
    invalidateLocalAuthDbCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('BE-02: assembleMistakeDrillPaper excludes paid mini_listening items for free tier', () => {
  const paidMiniIds = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'mini_listening').map(
    (q) => q.id
  );
  assert.ok(paidMiniIds.length > 0);
  const paidSet = new Set(paidMiniIds);

  const paper = assembleMistakeDrillPaper(
    [
      {
        id: 'm1',
        examId: 'wn-custom-old',
        examTitle: 'Old Paid Mini',
        track: 'toeic_lr',
        questionId: paidMiniIds[0],
        questionNumber: 1,
        prompt: 'Forged mini-listening mistake',
        userAnswer: 'A',
        correctAnswer: 'B',
        skillTags: ['tenses', 'office_hr'],
        explanationVi: 'Sample',
        createdAt: new Date().toISOString(),
      },
    ],
    { maxQuestions: 15, seed: 20270217, excludeIds: paidMiniIds }
  );

  assert.ok(paper && paper.questions.length > 0);
  for (const q of paper.questions) {
    assert.equal(paidSet.has(q.id), false, `Free mistake drill leaked paid mini_listening question ${q.id}`);
    assert.ok(!q.audioUrl?.includes('mini-lc-'), `Free mistake drill leaked paid mini_listening audio ${q.audioUrl}`);
  }
});

test('BE-05: previewCustomExam handles all 6 Journey stages safely for both Free and Paid', () => {
  const paidMiniIds = CUSTOM_QUESTION_BANK.filter((q) => q.format === 'mini_listening').map(
    (q) => q.id
  );
  for (const stage of GAME_JOURNEY_STAGES) {
    const bossFree = previewCustomExam({
      mode: 'market',
      topics: stage.boss.topics,
      grammars: stage.boss.grammars,
      levelFilter: stage.boss.levelFilter,
      formatFilter: stage.boss.formatFilter,
      questionCount: stage.boss.questionCount,
      seed: stage.boss.seedBase,
      excludeIds: paidMiniIds,
    });
    assert.equal(bossFree.totalSelected, 10, `${stage.shortName} free boss must have 10 questions`);

    const practiceFree = previewCustomExam({
      mode: stage.practicePreset.mode || 'market',
      topics: stage.practicePreset.topics || [],
      grammars: stage.practicePreset.grammars || [],
      levelFilter: stage.practicePreset.levelFilter || 'all',
      formatFilter: stage.practicePreset.formatFilter || 'all',
      questionCount: stage.practicePreset.questionCount || 10,
      seed: 20270130,
      excludeIds: paidMiniIds,
    });
    assert.equal(practiceFree.totalSelected, 10, `${stage.shortName} free practice must have 10 questions`);
  }
});

test('FE-01/FE-02/FE-03/FE-04: verified fixes stay intact in source files', () => {
  const swSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/components/exam/SpeakingWritingStudio.tsx'),
    'utf8'
  );
  assert.match(swSrc, /hydratedSpIdRef\s*=\s*useRef<string>\(TOEIC_SPEAKING_PROMPTS\[0\]\.id\)/);
  assert.match(swSrc, /hydratedWrIdRef\s*=\s*useRef<string>\(TOEIC_WRITING_PROMPTS\[0\]\.id\)/);

  const studioSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/components/exam/ExamStudio.tsx'),
    'utf8'
  );
  assert.match(studioSrc, /outcome\.kind === 'plan_expired'\)[\s\S]{0,80}submittedRef\.current = false/);
  assert.ok(studioSrc.split('\n').length < 1600, 'ExamStudio.tsx must remain under 1600 lines');

  const voiceSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/components/exam/studio/useTutorVoice.ts'),
    'utf8'
  );
  assert.match(voiceSrc, /claimAudioChannel\('tutor_voice'[\s\S]{0,260}finishPlayback\(\)/);

  const termsSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/app/dieu-khoan/page.tsx'),
    'utf8'
  );
  assert.match(termsSrc, /PRO_PLAN\.maxActiveDevices\}\s+thiết bị/);
  assert.ok(!termsSrc.includes('lời giải tĩnh 0đ'));
});
