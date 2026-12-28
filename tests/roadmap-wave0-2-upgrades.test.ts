import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../cloudflare/d1-worker/src/index.ts';
import type { D1Database, D1PreparedStatement, Env, ExecutionContext } from '../cloudflare/d1-worker/src/types.ts';
import {
  dbCreateUser,
  invalidateLocalAuthDbCache,
  toPublicUser,
} from '../src/lib/auth-db.server.ts';
import {
  ChatHttpError,
  chatListConversations,
  chatListEligibleContacts,
  chatListMessages,
  chatOpenOrCreateConversation,
  chatSendMessage,
} from '../src/lib/chat-db.server.ts';
import {
  formatAdminPlanLabel,
  formatAdminRoleLabel,
  maskEmailForAdmin,
} from '../src/components/admin/tabs/admin-types.ts';
import {
  applyMistakeResolution,
  MISTAKE_RESOLVE_TARGET_COUNT,
} from '../src/lib/exam-catalog.ts';
import {
  GAME_JOURNEY_STAGES,
  JOURNEY_MINI_CHECK_PASS_COUNT,
} from '../src/lib/game-journey.ts';
import { mergeWordNestBackups } from '../src/lib/sync-merge.ts';
import {
  createTeacherClassroom,
  importMembersFromCsv,
  joinClassByCode,
  listLearnerClassAssignments,
  reallocateClassSeat,
} from '../src/lib/teacher-portal-db.server.ts';
import type { ExamMistakeRecord } from '../src/types/exam.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SCHEMA_SQL_PATH = path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql');
const WORKER_SECRET = 'test-wave0-2-secret-key-0123456789abcdef';

function createSqliteD1Shim(sqlite: DatabaseSync): D1Database {
  function wrapStatement(query: string, bound: unknown[] = []): D1PreparedStatement {
    return {
      bind(...values: unknown[]) {
        return wrapStatement(query, values);
      },
      async all<T = Record<string, unknown>>() {
        const stmt = sqlite.prepare(query);
        const rows = stmt.all(...(bound as never[])) as T[];
        return { results: rows };
      },
      async first<T = Record<string, unknown>>() {
        const stmt = sqlite.prepare(query);
        const row = stmt.get(...(bound as never[])) as T | undefined;
        return row ?? null;
      },
      async run() {
        const stmt = sqlite.prepare(query);
        const info = stmt.run(...(bound as never[])) as { changes?: number | bigint };
        return { success: true, meta: { changes: Number(info.changes ?? 0) } };
      },
    };
  }

  let batchQueue: Promise<unknown> = Promise.resolve();
  return {
    prepare(query: string) {
      return wrapStatement(query);
    },
    batch<T = unknown>(statements: D1PreparedStatement[]) {
      const next = batchQueue.then(async () => {
        const results: T[] = [];
        sqlite.exec('BEGIN');
        try {
          for (const st of statements) {
            const res = await st.run();
            results.push(res as unknown as T);
          }
          sqlite.exec('COMMIT');
        } catch (err) {
          try {
            sqlite.exec('ROLLBACK');
          } catch {
            // ignore rollback error
          }
          throw err;
        }
        return results;
      });
      batchQueue = next.catch(() => undefined);
      return next;
    },
  };
}

function createWorkerTestEnv(): { sqlite: DatabaseSync; env: Env } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(fs.readFileSync(SCHEMA_SQL_PATH, 'utf8'));
  const db = createSqliteD1Shim(sqlite);
  const env: Env = {
    DB: db,
    WORKER_SECRET,
    SESSION_SECRET: 'test-session-secret-0123456789abcdef',
  };
  return { sqlite, env };
}

async function workerReq(
  env: Env,
  method: string,
  urlPath: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {}
): Promise<{ status: number; data: Record<string, unknown> }> {
  const headers: Record<string, string> = {
    'X-WordNest-Worker-Secret': WORKER_SECRET,
    ...extraHeaders,
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const req = new Request(`https://worker.local${urlPath}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const ctx: ExecutionContext = { waitUntil: () => undefined };
  const res = await worker.fetch(req, env, ctx);
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

test('Wave 0: Worker PUT /api/teacher/classes/:id enforces expectedUpdatedAt CAS without deleting child rows on 409', async () => {
  const { sqlite, env } = createWorkerTestEnv();
  try {
    const now = '2026-12-28T08:00:00.000Z';
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, password_hash, role, disabled, created_at, updated_at)
         VALUES (?, ?, ?, 'hash', ?, 0, ?, ?)`
      )
      .run('usr_t1', 'gv_cas', 'Cô Lan', 'teacher', now, now);

    const baseClassroom = {
      id: 'cls_cas_01',
      ownerUserId: 'usr_t1',
      ownerName: 'Cô Lan',
      name: 'TOEIC K15',
      clubName: 'CLB Bách Khoa',
      joinCode: 'BK15AA',
      seatLimit: 30,
      members: [
        {
          id: 'mem_1',
          studentCode: 'SV01',
          displayName: 'Nguyễn An',
          email: 'an@sv.edu.vn',
          status: 'active',
          seatAssignedAt: now,
          predictedToeicScore: 500,
          weeklyFsrsCards: 10,
          weeklyAssignmentsDone: 1,
          streakDays: 3,
        },
      ],
      assignments: [
        {
          id: 'asg_1',
          title: 'Đề 1',
          examId: 'toeic-ai-450-t1-rc',
          targetLabel: '450-550',
          dueAt: '2027-01-15',
          antiTabSwitch: true,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    // 1. Initial create with expectedUpdatedAt: null succeeds
    const r1 = await workerReq(env, 'PUT', '/api/teacher/classes/cls_cas_01', {
      classroom: baseClassroom,
      expectedUpdatedAt: null,
    });
    assert.equal(r1.status, 200);
    const createdCls = r1.data.classroom as { updatedAt: string };
    assert.ok(createdCls.updatedAt);

    // 2. Concurrent stale writer with wrong expectedUpdatedAt gets 409 Conflict
    const staleRes = await workerReq(env, 'PUT', '/api/teacher/classes/cls_cas_01', {
      classroom: { ...baseClassroom, name: 'Stale Overwrite', members: [], assignments: [] },
      expectedUpdatedAt: '2026-01-01T00:00:00.000Z',
    });
    assert.equal(staleRes.status, 409);

    // 3. Verify existing member & assignment rows were NOT wiped on 409!
    const getAfterStale = await workerReq(env, 'GET', '/api/teacher/classes/cls_cas_01');
    assert.equal(getAfterStale.status, 200);
    const intact = getAfterStale.data.classroom as {
      name: string;
      members: unknown[];
      assignments: unknown[];
      updatedAt: string;
    };
    assert.equal(intact.name, 'TOEIC K15');
    assert.equal(intact.members.length, 1);
    assert.equal(intact.assignments.length, 1);

    // 4. Fresh writer with matching expectedUpdatedAt succeeds & advances updatedAt monotonically
    const freshRes = await workerReq(env, 'PUT', '/api/teacher/classes/cls_cas_01', {
      classroom: { ...baseClassroom, name: 'TOEIC K15 · Cập nhật', updatedAt: intact.updatedAt },
      expectedUpdatedAt: intact.updatedAt,
    });
    assert.equal(freshRes.status, 200);
    const updatedCls = freshRes.data.classroom as { name: string; updatedAt: string };
    assert.equal(updatedCls.name, 'TOEIC K15 · Cập nhật');
    assert.ok(updatedCls.updatedAt > intact.updatedAt, 'CAS update must advance updatedAt monotonically');
  } finally {
    sqlite.close();
  }
});

test('Wave 1: All 6 Game Journey stages have enriched right/wrong examples and 3 valid comprehension miniChecks', () => {
  assert.equal(GAME_JOURNEY_STAGES.length, 6);
  assert.equal(JOURNEY_MINI_CHECK_PASS_COUNT, 2);
  const seenCheckIds = new Set<string>();

  for (const stage of GAME_JOURNEY_STAGES) {
    assert.ok(stage.lessonPoints.length >= 2, `${stage.id} must have >= 2 lessonPoints`);
    for (const pt of stage.lessonPoints) {
      assert.ok(pt.exampleCorrectEn.trim().length > 10, `${stage.id} missing exampleCorrectEn`);
      assert.ok(pt.exampleWrongEn.trim().length > 10, `${stage.id} missing exampleWrongEn`);
      assert.notEqual(pt.exampleCorrectEn.trim(), pt.exampleWrongEn.trim());
      assert.ok(pt.whyVi.trim().length > 10, `${stage.id} missing whyVi`);
    }

    assert.equal(stage.miniChecks.length, 3, `${stage.id} must have exactly 3 miniChecks`);
    for (const q of stage.miniChecks) {
      assert.ok(!seenCheckIds.has(q.id), `Duplicate miniCheck id ${q.id}`);
      seenCheckIds.add(q.id);
      assert.ok(q.prompt.trim().length > 15, `${q.id} prompt must be meaningful`);
      assert.ok(/_{3,}|\?/.test(q.prompt), `${q.id} prompt should contain blank or question mark`);
      assert.equal(q.options.length, 3, `${q.id} must have 3 options`);
      assert.equal(new Set(q.options).size, 3, `${q.id} options must be unique`);
      assert.ok(q.correctIndex === 0 || q.correctIndex === 1 || q.correctIndex === 2);
      assert.ok(q.explanationVi.trim().length > 12, `${q.id} must have Vietnamese explanation`);
    }
  }
});

test('Wave 1: Mistake Notebook closes the loop (2 correct hits -> resolvedAt) and merges cleanly across sync', () => {
  assert.equal(MISTAKE_RESOLVE_TARGET_COUNT, 2);
  const m1: ExamMistakeRecord = {
    id: 'm1',
    examId: 'toeic-ai-450-t1-rc',
    examTitle: 'TOEIC 450-550 · Bộ 1 (RC)',
    track: 'toeic_lr',
    questionId: 'q101',
    questionNumber: 101,
    prompt: 'Please send receipts to ___ office.',
    userAnswer: 'A',
    correctAnswer: 'B',
    skillTags: ['word_form'],
    explanationVi: 'Cần tính từ sở hữu trước danh từ.',
    createdAt: '2026-12-28T07:00:00.000Z',
  };
  const mBank: ExamMistakeRecord = {
    ...m1,
    id: 'm2',
    examId: 'wn-custom-market-abc',
    questionId: 'bank-tenses-01',
    questionNumber: 1,
  };

  // Standard exam retry for a DIFFERENT examId must NOT resolve toeic-ai-450-t1-rc:q101
  const wrongExam = applyMistakeResolution([m1, mBank], ['q101'], {
    examId: 'toeic-ai-600-t1-rc',
    nowIso: '2026-12-28T08:00:00.000Z',
  });
  assert.equal(wrongExam.progressedCount, 0);
  assert.equal(wrongExam.newlyResolvedCount, 0);

  // Hit #1 on matching standard exam -> resolvedCorrectCount = 1, still not resolved
  const hit1 = applyMistakeResolution([m1, mBank], ['q101'], {
    examId: 'toeic-ai-450-t1-rc',
    nowIso: '2026-12-28T08:05:00.000Z',
  });
  assert.equal(hit1.progressedCount, 1);
  assert.equal(hit1.newlyResolvedCount, 0);
  assert.equal(hit1.nextMistakes[0].resolvedCorrectCount, 1);
  assert.equal(hit1.nextMistakes[0].resolvedAt, undefined);

  // Hit #2 on matching standard exam -> resolvedCorrectCount = 2, resolvedAt set!
  const hit2 = applyMistakeResolution(hit1.nextMistakes, ['q101'], {
    examId: 'toeic-ai-450-t1-rc',
    nowIso: '2026-12-28T08:10:00.000Z',
  });
  assert.equal(hit2.newlyResolvedCount, 1);
  assert.equal(hit2.nextMistakes[0].resolvedCorrectCount, 2);
  assert.equal(hit2.nextMistakes[0].resolvedAt, '2026-12-28T08:10:00.000Z');

  // Mistake drill resolves bank question across custom examIds
  const drill1 = applyMistakeResolution(hit2.nextMistakes, ['bank-tenses-01'], {
    examId: 'wn-mistake-drill-xyz',
    isMistakeDrill: true,
    nowIso: '2026-12-28T08:15:00.000Z',
  });
  const drill2 = applyMistakeResolution(drill1.nextMistakes, ['bank-tenses-01'], {
    examId: 'wn-mistake-drill-xyz2',
    isMistakeDrill: true,
    nowIso: '2026-12-28T08:20:00.000Z',
  });
  assert.equal(drill2.newlyResolvedCount, 1);
  assert.equal(drill2.nextMistakes[1].resolvedAt, '2026-12-28T08:20:00.000Z');

  // Cross-device sync preserves resolution when both devices have same miss timestamp
  const syncedResolved = mergeWordNestBackups(
    { words: [], examMistakes: [m1] },
    { words: [], examMistakes: [hit2.nextMistakes[0]] }
  );
  assert.equal(syncedResolved.examMistakes?.[0]?.resolvedCorrectCount, 2);
  assert.equal(syncedResolved.examMistakes?.[0]?.resolvedAt, '2026-12-28T08:10:00.000Z');

  // A strictly newer miss re-opens the mistake cleanly
  const newerMiss: ExamMistakeRecord = {
    ...m1,
    createdAt: '2026-12-28T09:00:00.000Z',
    resolvedCorrectCount: 0,
    resolvedAt: undefined,
  };
  const syncedReopened = mergeWordNestBackups(
    { words: [], examMistakes: [hit2.nextMistakes[0]] },
    { words: [], examMistakes: [newerMiss] }
  );
  assert.equal(syncedReopened.examMistakes?.[0]?.resolvedAt, undefined);
});

test('Wave 2: Class Group Chat & CSV membershipConfirmed enforce membership and revoke access cleanly (Local + D1 Worker)', async () => {
  // Part A: Local File DB end-to-end
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-wave2-chat-'));
  const prevAuthPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevTeacherPath = process.env.WORDNEST_TEACHER_DB_PATH;
  const prevChatPath = process.env.WORDNEST_CHAT_DB_PATH;
  const prevMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_TEACHER_DB_PATH = path.join(tmpDir, 'teacher.json');
  process.env.WORDNEST_CHAT_DB_PATH = path.join(tmpDir, 'chat.json');
  invalidateLocalAuthDbCache();

  try {
    const teacher = toPublicUser(
      await dbCreateUser({
        username: 'gv_wave2',
        displayName: 'Thầy Minh',
        password: 'Password123!',
        role: 'teacher',
        actor: 'test',
        email: 'gv_wave2@wordnest.vn',
      })
    );
    const student = toPublicUser(
      await dbCreateUser({
        username: 'hv_wave2',
        displayName: 'Trần Bình',
        password: 'Password123!',
        role: 'learner',
        actor: 'test',
        email: 'binh@sv.edu.vn',
      })
    );
    const outsider = toPublicUser(
      await dbCreateUser({
        username: 'stranger_w2',
        displayName: 'Người Ngoài',
        password: 'Password123!',
        role: 'learner',
        actor: 'test',
        email: 'outsider@sv.edu.vn',
      })
    );

    const cls = await createTeacherClassroom({
      ownerUserId: teacher.id,
      ownerName: teacher.displayName,
      name: 'TOEIC 600 Tối 2-4-6',
      clubName: 'CLB Ngoại Ngữ',
      seatLimit: 20,
    });

    // Import existing learner email via CSV -> stays unlinked (membershipConfirmed = false) until opt-in
    await importMembersFromCsv({
      classId: cls.id,
      actorUserId: teacher.id,
      isAdmin: false,
      actorUsername: teacher.username,
      csvText: 'Email,MSSV,Ho ten\nbinh@sv.edu.vn,SV2026,Trần Bình',
    });

    const preConfirm = await listLearnerClassAssignments({
      userId: student.id,
      email: student.email,
    });
    assert.equal(preConfirm.length, 1);
    assert.equal(preConfirm[0].membershipConfirmed, false, 'Unlinked CSV email match must report membershipConfirmed=false');

    // Unconfirmed learner cannot open class group chat yet
    await assert.rejects(
      () => chatOpenOrCreateConversation(student, { kind: 'class_group', classId: cls.id }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // 1-tap "Xác nhận vào lớp" (joinClassByCode) links userId
    const joinedCls = await joinClassByCode({
      joinCode: cls.joinCode,
      userId: student.id,
      username: student.username,
      displayName: student.displayName,
      email: student.email,
    });
    const postConfirm = await listLearnerClassAssignments({
      userId: student.id,
      email: student.email,
    });
    assert.equal(postConfirm[0].membershipConfirmed, true);

    // Teacher & confirmed learner both see classRooms in /contacts and can open/message class_group
    const stuContacts = await chatListEligibleContacts(student);
    assert.equal(stuContacts.classRooms.length, 1);
    assert.equal(stuContacts.classRooms[0].classId, cls.id);

    const openedByTeacher = await chatOpenOrCreateConversation(teacher, {
      kind: 'class_group',
      classId: cls.id,
    });
    assert.equal(openedByTeacher.created, true);
    assert.equal(openedByTeacher.conversation.kind, 'class_group');
    assert.equal(openedByTeacher.conversation.peer, null);
    assert.equal(openedByTeacher.conversation.canSend, true);

    const openedByStudent = await chatOpenOrCreateConversation(student, {
      kind: 'class_group',
      classId: cls.id,
    });
    assert.equal(openedByStudent.created, false);
    assert.equal(openedByStudent.conversation.id, openedByTeacher.conversation.id);

    await chatSendMessage(student, openedByStudent.conversation.id, {
      body: 'Thầy ơi giải giúp em câu 101 với ạ!',
      contentRef: {
        type: 'exam_question',
        id: 'toeic-ai-450-t1-rc#q101',
        title: 'WordNest TOEIC 450–550 · Bộ 1 · Câu 101',
        examId: 'toeic-ai-450-t1-rc',
        questionNumber: 101,
      },
    });
    const teacherThread = await chatListMessages(teacher, openedByTeacher.conversation.id);
    assert.equal(teacherThread.messages.length, 1);
    assert.equal(teacherThread.messages[0].contentRef?.questionNumber, 101);

    // Outsider cannot open or read class group chat
    await assert.rejects(
      () => chatOpenOrCreateConversation(outsider, { kind: 'class_group', classId: cls.id }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // Revoking student's seat immediately revokes class_group read & send access!
    const linkedMember = joinedCls.members.find((m) => m.userId === student.id)!;
    await reallocateClassSeat({
      classId: cls.id,
      actorUserId: teacher.id,
      isAdmin: false,
      fromMemberId: linkedMember.id,
      newDisplayName: 'Học Viên Mới',
      newEmail: 'newsv@sv.edu.vn',
      newStudentCode: 'SV9999',
    });

    await assert.rejects(
      () => chatSendMessage(student, openedByStudent.conversation.id, { body: 'Gửi sau khi bị thu hồi' }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    await assert.rejects(
      () => chatListMessages(student, openedByStudent.conversation.id),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    const convListAfterRevoke = await chatListConversations(student);
    assert.equal(
      convListAfterRevoke.conversations.some((c) => c.id === openedByStudent.conversation.id),
      false,
      'Revoked class_group must disappear from learner conversation list'
    );
  } finally {
    if (prevAuthPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevAuthPath;
    if (prevTeacherPath === undefined) delete process.env.WORDNEST_TEACHER_DB_PATH;
    else process.env.WORDNEST_TEACHER_DB_PATH = prevTeacherPath;
    if (prevChatPath === undefined) delete process.env.WORDNEST_CHAT_DB_PATH;
    else process.env.WORDNEST_CHAT_DB_PATH = prevChatPath;
    if (prevMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevMode;
    invalidateLocalAuthDbCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Part B: Cloudflare D1 Worker end-to-end
  const { sqlite, env } = createWorkerTestEnv();
  try {
    const now = '2026-12-28T09:00:00.000Z';
    const insertUser = sqlite.prepare(
      `INSERT INTO users (id, username, display_name, email, password_hash, role, disabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 0, ?, ?)`
    );
    insertUser.run('u_teacher', 'gv_d1', 'Cô Hoa', 'hoa@wordnest.vn', 'teacher', now, now);
    insertUser.run('u_stu', 'hv_d1', 'Lê Nam', 'nam@sv.edu.vn', 'learner', now, now);
    insertUser.run('u_out', 'out_d1', 'Người Lạ', 'la@sv.edu.vn', 'learner', now, now);

    sqlite
      .prepare(
        `INSERT INTO teacher_classes (id, owner_user_id, owner_name, name, club_name, join_code, seat_limit, created_at, updated_at)
         VALUES ('cls_d1_1', 'u_teacher', 'Cô Hoa', 'TOEIC 750 D1', 'CLB D1', 'D1750A', 30, ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO teacher_class_members (id, class_id, student_code, display_name, email, user_id, status, seat_assigned_at)
         VALUES ('m_d1_1', 'cls_d1_1', 'SV01', 'Lê Nam', 'nam@sv.edu.vn', NULL, 'active', ?)`
      )
      .run(now);

    // Unlinked CSV row -> membershipConfirmed = false on D1
    const preMem = await workerReq(
      env,
      'GET',
      '/api/teacher/learner-assignments?userId=u_stu&email=nam@sv.edu.vn'
    );
    assert.equal(preMem.status, 200);
    const memberships = preMem.data.memberships as Array<{ membershipConfirmed: boolean }>;
    assert.equal(memberships.length, 1);
    assert.equal(memberships[0].membershipConfirmed, false);

    // Join atomic links user_id -> membershipConfirmed = true
    const joinRes = await workerReq(env, 'POST', '/api/teacher/classes/join', {
      joinCode: 'D1750A',
      userId: 'u_stu',
      username: 'hv_d1',
      displayName: 'Lê Nam',
      email: 'nam@sv.edu.vn',
    });
    assert.equal(joinRes.status, 200);

    const postMem = await workerReq(
      env,
      'GET',
      '/api/teacher/learner-assignments?userId=u_stu&email=nam@sv.edu.vn'
    );
    const postMemberships = postMem.data.memberships as Array<{ membershipConfirmed: boolean }>;
    assert.equal(postMemberships[0].membershipConfirmed, true);

    // Open class_group room via D1 Worker /api/chat/conversations
    const openRes = await workerReq(
      env,
      'POST',
      '/api/chat/conversations',
      { kind: 'class_group', classId: 'cls_d1_1' },
      { 'X-WordNest-Actor-User-Id': 'u_teacher' }
    );
    assert.equal(openRes.status, 201);
    const conv = openRes.data.conversation as { id: string; kind: string; canSend: boolean; peer: unknown };
    assert.equal(conv.kind, 'class_group');
    assert.equal(conv.canSend, true);
    assert.equal(conv.peer, null);

    // Student sends a message in the D1 class_group room
    const sendRes = await workerReq(
      env,
      'POST',
      `/api/chat/conversations/${conv.id}/messages`,
      { body: 'Chào cả lớp trên D1!' },
      { 'X-WordNest-Actor-User-Id': 'u_stu' }
    );
    assert.equal(sendRes.status, 201);
    const stuMsgId = (sendRes.data.message as { id: string }).id;

    // Active teacher can report student's message in class_group; spoofed targetUserId rejected with 400
    const badReport = await workerReq(
      env,
      'POST',
      '/api/chat/reports',
      { targetUserId: 'u_out', conversationId: conv.id, messageId: stuMsgId, reason: 'spam' },
      { 'X-WordNest-Actor-User-Id': 'u_teacher' }
    );
    assert.equal(badReport.status, 400);

    const okReport = await workerReq(
      env,
      'POST',
      '/api/chat/reports',
      { targetUserId: 'u_stu', conversationId: conv.id, messageId: stuMsgId, reason: 'spam', note: 'Kiểm thử báo cáo nhóm lớp' },
      { 'X-WordNest-Actor-User-Id': 'u_teacher' }
    );
    assert.equal(okReport.status, 201);

    // Outsider gets 403 on D1 class_group open
    const outRes = await workerReq(
      env,
      'POST',
      '/api/chat/conversations',
      { kind: 'class_group', classId: 'cls_d1_1' },
      { 'X-WordNest-Actor-User-Id': 'u_out' }
    );
    assert.equal(outRes.status, 403);

    // Create an Admin support conversation for u_stu with 1 unread message so u_stu still has another active thread
    sqlite
      .prepare(
        `INSERT INTO users (id, username, display_name, email, password_hash, role, disabled, created_at, updated_at)
         VALUES ('u_admin', 'admin_d1', 'Admin WordNest', 'admin@wordnest.vn', 'hash', 'admin', 0, ?, ?)`
      )
      .run(now, now);
    const supportOpen = await workerReq(
      env,
      'POST',
      '/api/chat/conversations',
      { support: true },
      { 'X-WordNest-Actor-User-Id': 'u_stu' }
    );
    assert.equal(supportOpen.status, 201);
    const supportConvId = (supportOpen.data.conversation as { id: string }).id;
    const adminReply = await workerReq(
      env,
      'POST',
      `/api/chat/conversations/${supportConvId}/messages`,
      { body: 'Chào em, Admin hỗ trợ đây!' },
      { 'X-WordNest-Actor-User-Id': 'u_admin' }
    );
    assert.equal(adminReply.status, 201);

    // Revoke student on D1 -> teacher posts a new message in class_group
    sqlite.prepare("UPDATE teacher_class_members SET status = 'revoked' WHERE id = 'm_d1_1'").run();
    const teacherPostAfterRevoke = await workerReq(
      env,
      'POST',
      `/api/chat/conversations/${conv.id}/messages`,
      { body: 'Thông báo nội bộ lớp mới' },
      { 'X-WordNest-Actor-User-Id': 'u_teacher' }
    );
    assert.equal(teacherPostAfterRevoke.status, 201);
    const teacherMsgId = (teacherPostAfterRevoke.data.message as { id: string }).id;

    // summaryOnly=1 MUST count ONLY the 1 unread support message, NEVER the revoked class_group message!
    const summaryRes = await workerReq(
      env,
      'GET',
      '/api/chat/conversations?summaryOnly=1',
      undefined,
      { 'X-WordNest-Actor-User-Id': 'u_stu' }
    );
    assert.equal(summaryRes.status, 200);
    assert.equal(
      summaryRes.data.totalUnread,
      1,
      'summaryOnly=1 must exclude unread messages from revoked class_group rooms even when other conversations exist'
    );

    // Revoked student cannot send OR report inside revoked class_group
    const blockedSend = await workerReq(
      env,
      'POST',
      `/api/chat/conversations/${conv.id}/messages`,
      { body: 'Tin nhắn sau thu hồi' },
      { 'X-WordNest-Actor-User-Id': 'u_stu' }
    );
    assert.equal(blockedSend.status, 403);

    const revokedReport = await workerReq(
      env,
      'POST',
      '/api/chat/reports',
      { targetUserId: 'u_teacher', conversationId: conv.id, messageId: teacherMsgId, reason: 'other' },
      { 'X-WordNest-Actor-User-Id': 'u_stu' }
    );
    assert.equal(revokedReport.status, 403);
  } finally {
    sqlite.close();
  }
});

test('Admin read-only observability helpers format all 4 roles, plans, and mask email PII safely', () => {
  assert.equal(formatAdminRoleLabel('learner'), 'Học viên');
  assert.equal(formatAdminRoleLabel('teacher'), 'Giáo viên');
  assert.equal(formatAdminRoleLabel('club_leader'), 'Chủ nhiệm CLB');
  assert.equal(formatAdminRoleLabel('admin'), 'Quản trị viên');

  assert.equal(formatAdminPlanLabel('free'), 'Trải Nghiệm');
  assert.equal(formatAdminPlanLabel('self_study'), 'Tự Học');
  assert.equal(formatAdminPlanLabel('pro'), 'Gia Sư Pro');
  assert.equal(formatAdminPlanLabel('club'), 'Lớp Học / CLB');

  assert.equal(maskEmailForAdmin('nguyenvana@sv.edu.vn'), 'ng***@sv.edu.vn');
  assert.equal(maskEmailForAdmin('a@b.vn'), 'a***@b.vn');
  assert.equal(maskEmailForAdmin(null), 'Chưa gắn email');
});
