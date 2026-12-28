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
  dbUpdateUser,
  invalidateLocalAuthDbCache,
  toPublicUser,
} from '../src/lib/auth-db.server.ts';
import {
  ChatHttpError,
  chatActOnFriendRequest,
  chatCreateReport,
  chatListConversations,
  chatListEligibleContacts,
  chatListFriends,
  chatListMessages,
  chatListReportsAdmin,
  chatLookupFriendByHandle,
  chatMarkConversationRead,
  chatOpenOrCreateConversation,
  chatRemoveFriend,
  chatSendFriendRequest,
  chatSendMessage,
  chatSetUserBlock,
  chatUpdateReportStatusAdmin,
} from '../src/lib/chat-db.server.ts';
import {
  buildDirectConversationKey,
  CHAT_LIMITS,
  normalizeFriendHandleQuery,
  sanitizeChatContentRef,
  sanitizeChatMessageBody,
  sanitizeClientMessageId,
} from '../src/lib/chat-types.ts';
import {
  createTeacherClassroom,
  joinClassByCode,
  reallocateClassSeat,
} from '../src/lib/teacher-portal-db.server.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const SCHEMA_SQL_PATH = path.join(REPO_ROOT, 'cloudflare', 'd1-worker', 'schema.sql');
const MIGRATION_0007_PATH = path.join(
  REPO_ROOT,
  'cloudflare',
  'd1-worker',
  'migrations',
  '0007_in_app_chat.sql'
);
const MIGRATION_0008_PATH = path.join(
  REPO_ROOT,
  'cloudflare',
  'd1-worker',
  'migrations',
  '0008_chat_friends.sql'
);

/**
 * Minimal in-memory Cloudflare D1 shim backed by Node's built-in `node:sqlite` (`DatabaseSync`)
 * to verify real SQL queries, foreign keys, UNIQUE indexes, and Worker HTTP endpoints end-to-end.
 */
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
          for (const s of statements) {
            results.push((await s.run()) as T);
          }
          sqlite.exec('COMMIT');
          return results;
        } catch (err) {
          try {
            sqlite.exec('ROLLBACK');
          } catch {
            // ignore rollback error
          }
          throw err;
        }
      });
      batchQueue = next.catch(() => {});
      return next;
    },
  };
}

const dummyCtx: ExecutionContext = {
  waitUntil() {
    // no-op
  },
};

test('Chat validation: sanitizes text, rejects empty/oversized messages, validates clientMessageId & contentRef', () => {
  assert.equal(sanitizeChatMessageBody('').ok, false);
  assert.equal(sanitizeChatMessageBody('   \n\t  ').ok, false);
  assert.equal(sanitizeChatMessageBody('a'.repeat(CHAT_LIMITS.MAX_MESSAGE_LENGTH + 1)).ok, false);

  const okMsg = sanitizeChatMessageBody('  Chào cô!\u0000 Cho em hỏi câu 105.\r\nCảm ơn cô. ');
  assert.equal(okMsg.ok, true);
  if (okMsg.ok) {
    assert.equal(okMsg.text, 'Chào cô! Cho em hỏi câu 105.\nCảm ơn cô.');
  }

  assert.equal(sanitizeClientMessageId('cmsg_valid_123456'), 'cmsg_valid_123456');
  assert.equal(sanitizeClientMessageId('bad'), null);
  assert.equal(sanitizeClientMessageId('bad id with spaces'), null);

  assert.equal(
    buildDirectConversationKey('direct', 'u_b', 'u_a'),
    buildDirectConversationKey('direct', 'u_a', 'u_b')
  );

  const wordRef = sanitizeChatContentRef({
    type: 'word',
    id: 'itinerary',
    title: 'Từ vựng: itinerary',
    word: 'itinerary',
  });
  assert.deepEqual(wordRef, {
    type: 'word',
    id: 'itinerary',
    title: 'Từ vựng: itinerary',
    word: 'itinerary',
  });

  const qRef = sanitizeChatContentRef({
    type: 'exam_question',
    examId: 'toeic-ai-450-t1-rc',
    questionNumber: 105,
    title: 'TOEIC 450 · Câu 105',
  });
  assert.equal(qRef?.id, 'toeic-ai-450-t1-rc#q105');

  // Invalid question number / unsafe examId rejected
  assert.equal(
    sanitizeChatContentRef({
      type: 'exam_question',
      examId: '../etc/passwd',
      questionNumber: 10,
      title: 'Bad',
    }),
    null
  );
  assert.equal(
    sanitizeChatContentRef({
      type: 'exam_question',
      examId: 'toeic-ai-450-t1-rc',
      questionNumber: 999,
      title: 'Bad Q',
    }),
    null
  );
});

test('Chat D1 migration 0007 is additive, non-destructive & preserves existing users/classes', () => {
  const schemaSql = fs.readFileSync(SCHEMA_SQL_PATH, 'utf8');
  const mig0007Sql = fs.readFileSync(MIGRATION_0007_PATH, 'utf8');

  // 1. Fresh full schema compiles cleanly
  const freshDb = new DatabaseSync(':memory:');
  try {
    freshDb.exec(schemaSql);
    const tables = (
      freshDb
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all() as Array<{ name: string }>
    ).map((r) => r.name);
    for (const t of [
      'chat_conversations',
      'chat_participants',
      'chat_messages',
      'chat_user_blocks',
      'chat_reports',
    ]) {
      assert.ok(tables.includes(t), `schema.sql must contain ${t}`);
    }
  } finally {
    freshDb.close();
  }

  // 2. Applying 0007 twice on an existing DB with users & classes is idempotent & non-destructive
  const upgradeDb = new DatabaseSync(':memory:');
  try {
    upgradeDb.exec(schemaSql.split('-- 12. In-App Learning Chat Foundation')[0]);
    const now = new Date().toISOString();
    upgradeDb
      .prepare(
        `INSERT INTO users (id, username, display_name, role, password_hash, created_at, updated_at)
         VALUES ('u_keep', 'keep_me', 'Existing User', 'learner', 'pbkdf2$1$a$b', ?, ?)`
      )
      .run(now, now);
    upgradeDb.exec(mig0007Sql);
    upgradeDb.exec(mig0007Sql); // idempotent re-run
    const kept = upgradeDb
      .prepare('SELECT username FROM users WHERE id = ?')
      .get('u_keep') as { username?: string } | undefined;
    assert.equal(kept?.username, 'keep_me');
  } finally {
    upgradeDb.close();
  }
});

test('Chat local backend: enforces class/admin authorization, membership privacy, idempotency, read receipts, blocking & reporting', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-chat-local-'));
  const prevAuthPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevTeacherPath = process.env.WORDNEST_TEACHER_DB_PATH;
  const prevChatPath = process.env.WORDNEST_CHAT_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;

  process.env.WORDNEST_AUTH_MODE = 'local_file';
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_TEACHER_DB_PATH = path.join(tmpDir, 'teacher.json');
  process.env.WORDNEST_CHAT_DB_PATH = path.join(tmpDir, 'chat.json');
  invalidateLocalAuthDbCache();

  try {
    const adminRec = await dbCreateUser({
      username: 'admin_chat',
      displayName: 'Admin Hỗ Trợ',
      password: 'Password#1234',
      role: 'admin',
      actor: 'test',
    });
    const teacherRec = await dbCreateUser({
      username: 'gv_lan',
      displayName: 'Cô Lan',
      password: 'Password#1234',
      role: 'teacher',
      actor: 'test',
    });
    const aliceRec = await dbCreateUser({
      username: 'alice_sv',
      displayName: 'Alice Nguyễn',
      password: 'Password#1234',
      role: 'learner',
      actor: 'test',
    });
    const bobRec = await dbCreateUser({
      username: 'bob_sv',
      displayName: 'Bob Trần',
      password: 'Password#1234',
      role: 'learner',
      actor: 'test',
    });
    const strangerRec = await dbCreateUser({
      username: 'stranger_sv',
      displayName: 'Người Lạ',
      password: 'Password#1234',
      role: 'learner',
      actor: 'test',
    });

    const admin = toPublicUser(adminRec);
    const teacher = toPublicUser(teacherRec);
    const alice = toPublicUser(aliceRec);
    const bob = toPublicUser(bobRec);
    const stranger = toPublicUser(strangerRec);

    // Put Alice and Bob into Teacher's class; leave Stranger outside
    const cls = await createTeacherClassroom({
      ownerUserId: teacher.id,
      ownerName: teacher.displayName,
      name: 'TOEIC 600 K12',
      clubName: 'CLB Anh Văn',
      seatLimit: 30,
    });
    await joinClassByCode({
      joinCode: cls.joinCode,
      userId: alice.id,
      username: alice.username,
      displayName: alice.displayName,
    });
    await joinClassByCode({
      joinCode: cls.joinCode,
      userId: bob.id,
      username: bob.username,
      displayName: bob.displayName,
    });

    // 1. Eligible contacts exclude strangers
    const aliceContacts = await chatListEligibleContacts(alice);
    const contactIds = new Set(aliceContacts.contacts.map((c) => c.id));
    assert.equal(contactIds.has(teacher.id), true, 'Alice should see her teacher');
    assert.equal(contactIds.has(bob.id), true, 'Alice should see classmate Bob');
    assert.equal(contactIds.has(stranger.id), false, 'Alice must NOT see unrelated Stranger');

    // 2. Stranger cannot start DM with Alice (server-side 403)
    await assert.rejects(
      () => chatOpenOrCreateConversation(stranger, { targetUserId: alice.id }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // 3. Alice can open Support chat with Admin & DM with classmate Bob
    const supportOpened = await chatOpenOrCreateConversation(alice, { support: true });
    assert.equal(supportOpened.conversation.kind, 'support');
    assert.equal(supportOpened.created, true);

    const dmOpened = await chatOpenOrCreateConversation(alice, { targetUserId: bob.id });
    assert.equal(dmOpened.conversation.kind, 'direct');
    assert.equal(dmOpened.created, true);

    // Opening again from Bob's side reuses exact same thread (no duplicate threads)
    const dmReopened = await chatOpenOrCreateConversation(bob, { targetUserId: alice.id });
    assert.equal(dmReopened.conversation.id, dmOpened.conversation.id);
    assert.equal(dmReopened.created, false);

    // 4. Send message with clientMessageId + contentRef, then retry same clientMessageId -> deduplicated
    const firstSend = await chatSendMessage(alice, dmOpened.conversation.id, {
      body: 'Bob ơi xem giúp mình câu 105 với!',
      clientMessageId: 'cmsg_retry_0001',
      contentRef: {
        type: 'exam_question',
        examId: 'toeic-ai-450-t1-rc',
        questionNumber: 105,
        title: 'TOEIC 450 · Câu 105',
      },
    });
    assert.equal(firstSend.deduplicated, false);
    assert.equal(firstSend.message.contentRef?.questionNumber, 105);

    const retrySend = await chatSendMessage(alice, dmOpened.conversation.id, {
      body: 'Bob ơi xem giúp mình câu 105 với!',
      clientMessageId: 'cmsg_retry_0001',
    });
    assert.equal(retrySend.deduplicated, true);
    assert.equal(retrySend.message.id, firstSend.message.id);

    // 5. Non-member (Stranger AND even Admin who is not a participant in Alice-Bob DM) cannot read or post
    await assert.rejects(
      () => chatListMessages(stranger, dmOpened.conversation.id),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    await assert.rejects(
      () =>
        chatSendMessage(stranger, dmOpened.conversation.id, {
          body: 'Injected stranger message',
        }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    await assert.rejects(
      () => chatListMessages(admin, dmOpened.conversation.id),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // 6. Bob sees unread = 1, reads messages, marks read -> unread = 0 & Alice sees peerLastReadAt
    const bobListBefore = await chatListConversations(bob);
    assert.equal(bobListBefore.totalUnread, 1);

    const bobThread = await chatListMessages(bob, dmOpened.conversation.id);
    assert.equal(bobThread.messages.length, 1);
    assert.equal(bobThread.messages[0].body, 'Bob ơi xem giúp mình câu 105 với!');

    await chatMarkConversationRead(bob, dmOpened.conversation.id, bobThread.messages[0].id);
    const bobListAfter = await chatListConversations(bob);
    assert.equal(bobListAfter.totalUnread, 0);

    const aliceThreadCheck = await chatListMessages(alice, dmOpened.conversation.id);
    assert.ok(aliceThreadCheck.conversation.peerLastReadAt);

    // 7. Block enforcement: Bob blocks Alice -> neither can send new messages until unblocked
    await chatSetUserBlock(bob, alice.id, true);
    await assert.rejects(
      () => chatSendMessage(alice, dmOpened.conversation.id, { body: 'Blocked attempt' }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    await assert.rejects(
      () => chatSendMessage(bob, dmOpened.conversation.id, { body: 'Blocker cannot send either' }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // Cannot block official Support Admin
    await assert.rejects(
      () => chatSetUserBlock(alice, admin.id, true),
      (err: unknown) => err instanceof ChatHttpError && err.status === 400
    );

    // 8. Report flow: Bob reports Alice's message; only Admin can list reports
    const rpt = await chatCreateReport(bob, {
      targetUserId: alice.id,
      conversationId: dmOpened.conversation.id,
      messageId: firstSend.message.id,
      reason: 'spam',
      note: 'Gửi lặp nhiều lần',
    });
    assert.equal(rpt.report.status, 'open');

    await assert.rejects(
      () => chatListReportsAdmin(bob),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    const adminReports = await chatListReportsAdmin(admin);
    assert.equal(adminReports.reports.length, 1);
    assert.equal(adminReports.reports[0].id, rpt.report.id);

    // Stranger cannot file a report tied to a conversation they don't belong to
    await assert.rejects(
      () =>
        chatCreateReport(stranger, {
          targetUserId: alice.id,
          conversationId: dmOpened.conversation.id,
          reason: 'spam',
        }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // 9. Unblock restores sending
    await chatSetUserBlock(bob, alice.id, false);
    const afterUnblock = await chatSendMessage(alice, dmOpened.conversation.id, {
      body: 'Cảm ơn Bob đã bỏ chặn!',
    });
    assert.equal(afterUnblock.deduplicated, false);

    // 10. Audit P1-2: Stranger cannot block or report arbitrary non-shared accounts
    await assert.rejects(
      () => chatSetUserBlock(stranger, alice.id, true),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    await assert.rejects(
      () =>
        chatCreateReport(stranger, {
          targetUserId: alice.id,
          reason: 'spam',
        }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 400
    );
    // Target mismatch on messageId rejected
    await assert.rejects(
      () =>
        chatCreateReport(bob, {
          targetUserId: stranger.id,
          conversationId: dmOpened.conversation.id,
          messageId: firstSend.message.id,
          reason: 'spam',
        }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 400
    );

    // 11. Audit P1-3: Admin can review/dismiss safety reports; non-admin gets 403
    await assert.rejects(
      () => chatUpdateReportStatusAdmin(bob, rpt.report.id, 'reviewed'),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    const reviewed = await chatUpdateReportStatusAdmin(admin, rpt.report.id, 'reviewed');
    assert.equal(reviewed.report.status, 'reviewed');
    assert.equal(reviewed.report.reviewedBy, admin.id);
    assert.ok(reviewed.report.reviewedAt);

    // 12. Audit P1-1: Revoking Bob's seat from the class revokes future direct sends while preserving history read
    const loadedCls = await reallocateClassSeat({
      classId: cls.id,
      actorUserId: teacher.id,
      isAdmin: false,
      fromMemberId:
        (
          await import('../src/lib/teacher-portal-db.server.ts').then((m) =>
            m.listTeacherClassesRawLocal()
          )
        )
          .find((c) => c.id === cls.id)!
          .members.find((m) => m.userId === bob.id)!.id,
      newEmail: 'replacement@sv.edu.vn',
      newStudentCode: 'SV_REP',
      newDisplayName: 'Học Viên Thay Thế',
    });
    assert.ok(loadedCls);

    // Alice & Bob can still read old DM history, but canSend is false and POST returns 403
    const historyAfterRevoke = await chatListMessages(bob, dmOpened.conversation.id);
    assert.ok(historyAfterRevoke.messages.length >= 2);
    assert.equal(historyAfterRevoke.conversation.canSend, false);
    assert.ok(historyAfterRevoke.conversation.cannotSendReason);
    await assert.rejects(
      () =>
        chatSendMessage(bob, dmOpened.conversation.id, {
          body: 'Should be rejected after seat revocation',
        }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    await assert.rejects(
      () =>
        chatSendMessage(alice, dmOpened.conversation.id, {
          body: 'Should also be rejected after classmate left',
        }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // 13. Audit P1-1: Role demotion on Support thread revokes send ability when neither peer is admin anymore
    const tempAdminRec = await dbCreateUser({
      username: 'temp_admin_chat',
      displayName: 'Temp Admin',
      password: 'Password#1234',
      role: 'admin',
      actor: 'test',
    });
    const tempAdmin = toPublicUser(tempAdminRec);
    const supportTemp = await chatOpenOrCreateConversation(tempAdmin, {
      targetUserId: stranger.id,
    });
    assert.equal(supportTemp.conversation.kind, 'support');
    await chatSendMessage(tempAdmin, supportTemp.conversation.id, { body: 'Admin hỗ trợ bạn.' });

    // Demote temp_admin to learner -> support thread no longer has an active admin -> sending blocked
    const demotedRec = await dbUpdateUser({
      userId: tempAdmin.id,
      role: 'learner',
      actor: 'test',
      actorId: admin.id,
    });
    const demotedUser = toPublicUser(demotedRec);
    await assert.rejects(
      () =>
        chatSendMessage(demotedUser, supportTemp.conversation.id, {
          body: 'Demoted admin should not send into old support thread',
        }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    await assert.rejects(
      () =>
        chatSendMessage(stranger, supportTemp.conversation.id, {
          body: 'Stranger should not send into demoted support thread',
        }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
  } finally {
    if (prevAuthPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevAuthPath;
    if (prevTeacherPath === undefined) delete process.env.WORDNEST_TEACHER_DB_PATH;
    else process.env.WORDNEST_TEACHER_DB_PATH = prevTeacherPath;
    if (prevChatPath === undefined) delete process.env.WORDNEST_CHAT_DB_PATH;
    else process.env.WORDNEST_CHAT_DB_PATH = prevChatPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    invalidateLocalAuthDbCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Chat Cloudflare D1 Worker routes: enforces membership, idempotency, rate limiting & blocks over HTTP', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec(fs.readFileSync(SCHEMA_SQL_PATH, 'utf8'));
    const now = new Date().toISOString();

    const insertUser = sqlite.prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, disabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'pbkdf2_sha256$100000$aa$bb', 0, ?, ?)`
    );
    insertUser.run('usr_admin', 'admin', 'Admin WordNest', 'admin', now, now);
    insertUser.run('u_alice', 'alice', 'Alice', 'learner', now, now);
    insertUser.run('u_bob', 'bob', 'Bob', 'learner', now, now);
    insertUser.run('u_outsider', 'outsider', 'Outsider', 'learner', now, now);

    // Share one class between Alice & Bob
    sqlite
      .prepare(
        `INSERT INTO teacher_classes (id, owner_user_id, owner_name, name, club_name, join_code, seat_limit, created_at, updated_at)
         VALUES ('cls_1', 'usr_admin', 'Admin', 'Lớp TOEIC A1', 'CLB', 'ABC123', 30, ?, ?)`
      )
      .run(now, now);
    const insertMem = sqlite.prepare(
      `INSERT INTO teacher_class_members (id, class_id, student_code, display_name, email, username, user_id, status, seat_assigned_at)
       VALUES (?, 'cls_1', ?, ?, ?, ?, ?, 'active', ?)`
    );
    insertMem.run('m1', 'SV1', 'Alice', 'alice@test.vn', 'alice', 'u_alice', now);
    insertMem.run('m2', 'SV2', 'Bob', 'bob@test.vn', 'bob', 'u_bob', now);

    const env: Env = {
      DB: createSqliteD1Shim(sqlite),
      WORKER_SECRET: 'test-worker-secret-chat-123456',
    };

    const callWorker = (
      method: string,
      urlPath: string,
      actorUserId: string,
      body?: unknown
    ) => {
      const headers: Record<string, string> = {
        'X-WordNest-Worker-Secret': env.WORKER_SECRET,
        'X-WordNest-Actor-User-Id': actorUserId,
      };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      return worker.fetch(
        new Request(`https://worker.test${urlPath}`, {
          method,
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        }),
        env,
        dummyCtx
      );
    };

    // 1. Unauthenticated request rejected
    const unauth = await worker.fetch(
      new Request('https://worker.test/api/chat/conversations'),
      env,
      dummyCtx
    );
    assert.equal(unauth.status, 401);

    // 2. Outsider cannot create DM with Alice -> 403
    const outsiderCreate = await callWorker('POST', '/api/chat/conversations', 'u_outsider', {
      targetUserId: 'u_alice',
    });
    assert.equal(outsiderCreate.status, 403);

    // 3. Alice opens DM with classmate Bob -> 201
    const createRes = await callWorker('POST', '/api/chat/conversations', 'u_alice', {
      targetUserId: 'u_bob',
    });
    assert.equal(createRes.status, 201);
    const createJson = (await createRes.json()) as { conversation: { id: string } };
    const convId = createJson.conversation.id;
    assert.ok(convId.startsWith('conv_'));

    // 4. Alice sends a message + duplicate clientMessageId returns 200 deduplicated
    const send1 = await callWorker('POST', `/api/chat/conversations/${convId}/messages`, 'u_alice', {
      body: 'Xin chào Bob trên D1!',
      clientMessageId: 'cmsg_d1_dup_check',
    });
    assert.equal(send1.status, 201);
    const msg1 = ((await send1.json()) as { message: { id: string } }).message;

    const sendDup = await callWorker(
      'POST',
      `/api/chat/conversations/${convId}/messages`,
      'u_alice',
      {
        body: 'Xin chào Bob trên D1!',
        clientMessageId: 'cmsg_d1_dup_check',
      }
    );
    assert.equal(sendDup.status, 200);
    const dupBody = (await sendDup.json()) as { deduplicated: boolean; message: { id: string } };
    assert.equal(dupBody.deduplicated, true);
    assert.equal(dupBody.message.id, msg1.id);

    // 5. Outsider cannot read messages -> 403
    const outsiderRead = await callWorker(
      'GET',
      `/api/chat/conversations/${convId}/messages`,
      'u_outsider'
    );
    assert.equal(outsiderRead.status, 403);

    // 6. Bob reads messages & marks read -> unread drops from 1 to 0
    const bobList1 = (await (
      await callWorker('GET', '/api/chat/conversations', 'u_bob')
    ).json()) as { totalUnread: number };
    assert.equal(bobList1.totalUnread, 1);

    const readRes = await callWorker('POST', `/api/chat/conversations/${convId}/read`, 'u_bob', {
      messageId: msg1.id,
    });
    assert.equal(readRes.status, 200);

    const bobList2 = (await (
      await callWorker('GET', '/api/chat/conversations?summaryOnly=1', 'u_bob')
    ).json()) as { totalUnread: number };
    assert.equal(bobList2.totalUnread, 0);

    // 7. Oversized message rejected -> 400
    const tooLong = await callWorker(
      'POST',
      `/api/chat/conversations/${convId}/messages`,
      'u_alice',
      { body: 'x'.repeat(CHAT_LIMITS.MAX_MESSAGE_LENGTH + 5) }
    );
    assert.equal(tooLong.status, 400);

    // 8. Block -> subsequent send returns 403; outsider cannot block Alice (403)
    const outsiderBlock = await callWorker('POST', '/api/chat/blocks', 'u_outsider', {
      targetUserId: 'u_alice',
    });
    assert.equal(outsiderBlock.status, 403);

    const blockRes = await callWorker('POST', '/api/chat/blocks', 'u_bob', {
      targetUserId: 'u_alice',
    });
    assert.equal(blockRes.status, 200);

    const blockedSend = await callWorker(
      'POST',
      `/api/chat/conversations/${convId}/messages`,
      'u_alice',
      { body: 'Should be rejected' }
    );
    assert.equal(blockedSend.status, 403);

    // 9. Unblock, then verify safety report creation + validation + Admin PATCH status
    await callWorker('DELETE', '/api/chat/blocks', 'u_bob', { targetUserId: 'u_alice' });

    const invalidNoContextRpt = await callWorker('POST', '/api/chat/reports', 'u_outsider', {
      targetUserId: 'u_alice',
      reason: 'spam',
    });
    assert.equal(invalidNoContextRpt.status, 400);

    const validRptRes = await callWorker('POST', '/api/chat/reports', 'u_bob', {
      targetUserId: 'u_alice',
      conversationId: convId,
      messageId: msg1.id,
      reason: 'spam',
      note: 'Kiểm tra báo cáo trên D1',
    });
    assert.equal(validRptRes.status, 201);
    const rptId = ((await validRptRes.json()) as { report: { id: string } }).report.id;

    // Non-admin cannot PATCH report status -> 403
    const nonAdminPatch = await callWorker('PATCH', `/api/chat/reports/${rptId}`, 'u_bob', {
      status: 'reviewed',
    });
    assert.equal(nonAdminPatch.status, 403);

    // Admin updates report status -> 200
    const adminPatch = await callWorker('PATCH', `/api/chat/reports/${rptId}`, 'usr_admin', {
      status: 'reviewed',
    });
    assert.equal(adminPatch.status, 200);
    const patchedBody = (await adminPatch.json()) as {
      report: { status: string; reviewedBy: string | null };
    };
    assert.equal(patchedBody.report.status, 'reviewed');
    assert.equal(patchedBody.report.reviewedBy, 'usr_admin');

    // 10. Revoking Bob from class revokes future sends in direct chat on D1 Worker
    sqlite
      .prepare("UPDATE teacher_class_members SET status = 'revoked' WHERE user_id = 'u_bob'")
      .run();
    const sendAfterRevoke = await callWorker(
      'POST',
      `/api/chat/conversations/${convId}/messages`,
      'u_bob',
      { body: 'Should fail after leaving class' }
    );
    assert.equal(sendAfterRevoke.status, 403);

    // 11. Class group revocation blocks BOTH reads and sends on D1 Worker
    sqlite
      .prepare(
        `INSERT INTO chat_conversations (id, kind, direct_key, class_id, title, created_by, created_at, updated_at)
         VALUES ('conv_grp_1', 'class_group', NULL, 'cls_1', 'Nhóm Lớp A1', 'usr_admin', ?, ?)`
      )
      .run(now, now);
    sqlite
      .prepare(
        `INSERT INTO chat_participants (conversation_id, user_id, member_role, joined_at)
         VALUES ('conv_grp_1', 'u_bob', 'member', ?), ('conv_grp_1', 'u_alice', 'member', ?)`
      )
      .run(now, now);
    // Revoked member Bob loses read/send/markRead access immediately
    assert.equal(
      (await callWorker('GET', '/api/chat/conversations/conv_grp_1/messages', 'u_bob')).status,
      403
    );
    assert.equal(
      (
        await callWorker('POST', '/api/chat/conversations/conv_grp_1/messages', 'u_bob', {
          body: 'Revoked class group message',
        })
      ).status,
      403
    );
    assert.equal(
      (await callWorker('POST', '/api/chat/conversations/conv_grp_1/read', 'u_bob', {})).status,
      403
    );
    // Active member Alice retains class group access
    assert.equal(
      (await callWorker('GET', '/api/chat/conversations/conv_grp_1/messages', 'u_alice')).status,
      200
    );

    // 12. Rate-limit parity on D1 Worker (20 messages/min -> 21st returns 429)
    // Open support chat for Alice -> Admin so Alice can send
    const supRes = await callWorker('POST', '/api/chat/conversations', 'u_alice', {
      support: true,
    });
    assert.equal(supRes.status, 201);
    const supId = ((await supRes.json()) as { conversation: { id: string } }).conversation.id;
    let got429 = false;
    for (let i = 0; i < 22; i += 1) {
      const r = await callWorker('POST', `/api/chat/conversations/${supId}/messages`, 'u_alice', {
        body: `Rate limit test #${i}`,
        clientMessageId: `cmsg_rl_test_${String(i).padStart(4, '0')}`,
      });
      if (r.status === 429) {
        got429 = true;
        break;
      }
    }
    assert.equal(got429, true, 'D1 Worker must enforce 20 msg/min rate limit with HTTP 429');
  } finally {
    sqlite.close();
  }
});

test('Chat Friends (Migration 0008 + Local + D1 Worker): exact handle lookup, invite/accept/decline/cancel, unfriend, block, cross-user auth & rate limits', async () => {
  // 1. Handle normalization rejects emails/wildcards and accepts @username or WN-username
  assert.deepEqual(normalizeFriendHandleQuery('@MinhAnh_99'), { ok: true, username: 'minhanh_99' });
  assert.deepEqual(normalizeFriendHandleQuery('WN-HocVien2'), { ok: true, username: 'hocvien2' });
  assert.equal(normalizeFriendHandleQuery('user@gmail.com').ok, false);
  assert.equal(normalizeFriendHandleQuery('a*').ok, false);
  assert.equal(normalizeFriendHandleQuery('ab').ok, false);

  // 2. Migration 0008 compiles cleanly and is additive + idempotent on top of 0007
  const schemaSql = fs.readFileSync(SCHEMA_SQL_PATH, 'utf8');
  const mig0008Sql = fs.readFileSync(MIGRATION_0008_PATH, 'utf8');
  const migDb = new DatabaseSync(':memory:');
  try {
    migDb.exec(schemaSql.split('-- 13. In-App Chat Friend Requests')[0]);
    migDb.exec(mig0008Sql);
    migDb.exec(mig0008Sql); // idempotent re-run
    const tables = (
      migDb
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all() as Array<{ name: string }>
    ).map((r) => r.name);
    assert.ok(tables.includes('chat_friend_requests'));
    assert.ok(tables.includes('chat_friendships'));
  } finally {
    migDb.close();
  }

  // 3. Full local backend flow for self-study learners (NO shared classes)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-chat-friends-'));
  const prevAuthPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevTeacherPath = process.env.WORDNEST_TEACHER_DB_PATH;
  const prevChatPath = process.env.WORDNEST_CHAT_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_AUTH_MODE = 'local_file';
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth.json');
  process.env.WORDNEST_TEACHER_DB_PATH = path.join(tmpDir, 'teacher.json');
  process.env.WORDNEST_CHAT_DB_PATH = path.join(tmpDir, 'chat.json');
  invalidateLocalAuthDbCache();

  try {
    const u1 = toPublicUser(
      await dbCreateUser({
        username: 'self_an',
        displayName: 'An Tự Học',
        password: 'Password#1234',
        role: 'learner',
        actor: 'test',
        email: 'an.private@example.com',
      })
    );
    const u2 = toPublicUser(
      await dbCreateUser({
        username: 'self_binh',
        displayName: 'Bình Tự Học',
        password: 'Password#1234',
        role: 'learner',
        actor: 'test',
        email: 'binh.private@example.com',
      })
    );
    const u3 = toPublicUser(
      await dbCreateUser({
        username: 'self_chi',
        displayName: 'Chi Tự Học',
        password: 'Password#1234',
        role: 'learner',
        actor: 'test',
      })
    );

    // Lookup by exact handle returns public fields only (NO email)
    const found = await chatLookupFriendByHandle(u1, '@self_binh');
    assert.equal(found.found, true);
    assert.equal(found.user?.username, 'self_binh');
    assert.equal(found.user?.relation, 'none');
    assert.equal(found.user?.canChatNow, false);
    assert.equal('email' in (found.user || {}), false);

    // Before acceptance, u1 CANNOT create DM with u2
    await assert.rejects(
      () => chatOpenOrCreateConversation(u1, { targetUserId: u2.id }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // Send friend request + duplicate send deduplicates cleanly
    const sent1 = await chatSendFriendRequest(u1, {
      handle: '@self_binh',
      note: 'Cùng ôn TOEIC 600 nhé!',
    });
    assert.ok(sent1.request?.id);
    const sentDup = await chatSendFriendRequest(u1, { targetUserId: u2.id });
    assert.equal(sentDup.deduplicated, true);
    assert.equal(sentDup.request?.id, sent1.request?.id);

    // Still CANNOT create DM while request is pending
    await assert.rejects(
      () => chatOpenOrCreateConversation(u1, { targetUserId: u2.id }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // Cross-user unauthorized actions on request:
    // - u3 (outsider) cannot accept/decline/cancel
    await assert.rejects(
      () => chatActOnFriendRequest(u3, sent1.request!.id, 'accept'),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    // - u1 (requester) cannot accept own request
    await assert.rejects(
      () => chatActOnFriendRequest(u1, sent1.request!.id, 'accept'),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    // - u2 (addressee) cannot cancel requester's request
    await assert.rejects(
      () => chatActOnFriendRequest(u2, sent1.request!.id, 'cancel'),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // Requester cancels, then re-sends, then addressee declines, then re-sends & addressee accepts
    const cancelled = await chatActOnFriendRequest(u1, sent1.request!.id, 'cancel');
    assert.equal(cancelled.status, 'cancelled');

    const sent2 = await chatSendFriendRequest(u1, { targetUserId: u2.id });
    const declined = await chatActOnFriendRequest(u2, sent2.request!.id, 'decline');
    assert.equal(declined.status, 'declined');

    const sent3 = await chatSendFriendRequest(u1, { targetUserId: u2.id });
    const accepted = await chatActOnFriendRequest(u2, sent3.request!.id, 'accept');
    assert.equal(accepted.status, 'accepted');

    // Now u1 & u2 are friends -> appear in contacts, can open DM & exchange messages
    const u1Friends = await chatListFriends(u1);
    assert.equal(u1Friends.friends.length, 1);
    assert.equal(u1Friends.friends[0].username, 'self_binh');

    const dm = await chatOpenOrCreateConversation(u1, { targetUserId: u2.id });
    assert.equal(dm.conversation.kind, 'direct');
    const msg = await chatSendMessage(u1, dm.conversation.id, { body: 'Chào Bình nhé!' });
    assert.equal(msg.deduplicated, false);

    // Unfriend removes future send ability while preserving existing chat history
    await chatRemoveFriend(u1, u2.id);
    const historyAfterUnfriend = await chatListMessages(u1, dm.conversation.id);
    assert.equal(historyAfterUnfriend.messages.length, 1);
    assert.equal(historyAfterUnfriend.conversation.canSend, false);
    await assert.rejects(
      () => chatSendMessage(u1, dm.conversation.id, { body: 'Gửi sau khi gỡ bạn' }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );

    // Block prevents lookup visibility, friend request, and DM creation
    await chatSetUserBlock(u2, u1.id, true);
    const lookupWhenBlocked = await chatLookupFriendByHandle(u1, '@self_binh');
    assert.equal(lookupWhenBlocked.found, false);
    await assert.rejects(
      () => chatSendFriendRequest(u1, { targetUserId: u2.id }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
    await assert.rejects(
      () => chatOpenOrCreateConversation(u1, { targetUserId: u2.id }),
      (err: unknown) => err instanceof ChatHttpError && err.status === 403
    );
  } finally {
    if (prevAuthPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevAuthPath;
    if (prevTeacherPath === undefined) delete process.env.WORDNEST_TEACHER_DB_PATH;
    else process.env.WORDNEST_TEACHER_DB_PATH = prevTeacherPath;
    if (prevChatPath === undefined) delete process.env.WORDNEST_CHAT_DB_PATH;
    else process.env.WORDNEST_CHAT_DB_PATH = prevChatPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    invalidateLocalAuthDbCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 4. Cloudflare D1 Worker HTTP verification: friend invite lifecycle, mutual auto-accept, block cleanup & rate limits
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec(schemaSql);
    const now = new Date().toISOString();
    const ins = sqlite.prepare(
      `INSERT INTO users (id, username, display_name, role, password_hash, disabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'pbkdf2_sha256$100000$aa$bb', 0, ?, ?)`
    );
    ins.run('u_a', 'self_a', 'An', 'learner', now, now);
    ins.run('u_b', 'self_b', 'Bình', 'learner', now, now);
    ins.run('u_c', 'self_c', 'Chi', 'learner', now, now);

    const env: Env = {
      DB: createSqliteD1Shim(sqlite),
      WORKER_SECRET: 'test-worker-secret-friends-999999',
    };
    const callW = (method: string, urlPath: string, actorUserId: string, body?: unknown) => {
      const headers: Record<string, string> = {
        'X-WordNest-Worker-Secret': env.WORKER_SECRET,
        'X-WordNest-Actor-User-Id': actorUserId,
      };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      return worker.fetch(
        new Request(`https://worker.test${urlPath}`, {
          method,
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        }),
        env,
        dummyCtx
      );
    };

    // DM rejected before friendship
    assert.equal(
      (await callW('POST', '/api/chat/conversations', 'u_a', { targetUserId: 'u_b' })).status,
      403
    );

    // Lookup exact handle
    const lkRes = await callW('GET', '/api/chat/friends/lookup?handle=%40self_b', 'u_a');
    assert.equal(lkRes.status, 200);
    const lkJson = (await lkRes.json()) as { found: boolean; user?: { id: string } };
    assert.equal(lkJson.found, true);
    assert.equal(lkJson.user?.id, 'u_b');

    // A sends request to B -> 201; B sends request back to A -> 200 autoAccepted!
    const reqA = await callW('POST', '/api/chat/friends/requests', 'u_a', {
      targetUserId: 'u_b',
      note: 'Học chung nhé!',
    });
    assert.equal(reqA.status, 201);
    const reqB = await callW('POST', '/api/chat/friends/requests', 'u_b', {
      targetUserId: 'u_a',
    });
    assert.equal(reqB.status, 200);
    const reqBJson = (await reqB.json()) as { autoAccepted?: boolean };
    assert.equal(reqBJson.autoAccepted, true);

    // Now DM creation succeeds -> 201
    const dmRes = await callW('POST', '/api/chat/conversations', 'u_a', { targetUserId: 'u_b' });
    assert.equal(dmRes.status, 201);
    const convId = ((await dmRes.json()) as { conversation: { id: string } }).conversation.id;

    // Blocking automatically terminates friendship & blocks future invites/sends
    assert.equal(
      (await callW('POST', '/api/chat/blocks', 'u_b', { targetUserId: 'u_a' })).status,
      200
    );
    assert.equal(
      (
        await callW('POST', `/api/chat/conversations/${convId}/messages`, 'u_a', {
          body: 'Blocked DM',
        })
      ).status,
      403
    );
    assert.equal(
      (await callW('POST', '/api/chat/friends/requests', 'u_a', { targetUserId: 'u_b' })).status,
      403
    );
    const lkBlocked = (await (
      await callW('GET', '/api/chat/friends/lookup?handle=self_b', 'u_a')
    ).json()) as { found: boolean };
    assert.equal(lkBlocked.found, false);

    // Rate-limit check on lookup (15 per 10m -> 16th returns 429)
    let gotLookup429 = false;
    for (let i = 0; i < 17; i += 1) {
      const r = await callW('GET', '/api/chat/friends/lookup?handle=nobody_here_123', 'u_c');
      if (r.status === 429) {
        gotLookup429 = true;
        break;
      }
    }
    assert.equal(gotLookup429, true, 'D1 Worker must enforce lookup rate limit (429)');

    // Rate-limit check on friend requests (10 per 10m -> 11th returns 429)
    let gotReq429 = false;
    for (let i = 0; i < 12; i += 1) {
      const r = await callW('POST', '/api/chat/friends/requests', 'u_c', {
        handle: `unknown_user_${i}`,
      });
      if (r.status === 429) {
        gotReq429 = true;
        break;
      }
    }
    assert.equal(gotReq429, true, 'D1 Worker must enforce friend request rate limit (429)');
  } finally {
    sqlite.close();
  }
});
