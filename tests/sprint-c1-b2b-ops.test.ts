import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import worker from '../cloudflare/d1-worker/src/index.ts';
import type { Env, ExecutionContext } from '../cloudflare/d1-worker/src/types.ts';
import { sendFeedbackResolvedEmail } from '../src/lib/email-resend.server.ts';
import {
  createClassAssignment,
  createTeacherClassroom,
  deleteClassAssignment,
  updateClassAssignment,
} from '../src/lib/teacher-portal-db.server.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createMockD1(sqlite: DatabaseSync): Env['DB'] {
  const makeStatement = (sql: string, bound: unknown[] = []) => ({
    bind(...params: unknown[]) {
      return makeStatement(sql, params);
    },
    async first<T = Record<string, unknown>>(): Promise<T | null> {
      const stmt = sqlite.prepare(sql);
      const row = stmt.get(...(bound as Array<string | number | null | Uint8Array>));
      return (row as T) ?? null;
    },
    async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
      const stmt = sqlite.prepare(sql);
      const rows = stmt.all(...(bound as Array<string | number | null | Uint8Array>));
      return { results: rows as T[] };
    },
    runSync(): { success: boolean; meta?: { changes?: number } } {
      const stmt = sqlite.prepare(sql);
      const info = stmt.run(...(bound as Array<string | number | null | Uint8Array>));
      return { success: true, meta: { changes: Number(info.changes || 0) } };
    },
    async run(): Promise<{ success: boolean; meta?: { changes?: number } }> {
      return this.runSync();
    },
  });

  return {
    prepare(sql: string) {
      return makeStatement(sql, []);
    },
    async batch(statements: Array<ReturnType<typeof makeStatement>>) {
      const out = [];
      sqlite.exec('BEGIN');
      try {
        for (const s of statements) {
          out.push(s.runSync());
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  } as unknown as Env['DB'];
}

function setupWorkerFixture() {
  const sqlite = new DatabaseSync(':memory:');
  const schemaPath = path.join(REPO_ROOT, 'cloudflare/d1-worker/schema.sql');
  sqlite.exec(fs.readFileSync(schemaPath, 'utf8'));

  const now = new Date().toISOString();
  sqlite
    .prepare(
      `INSERT INTO users (id, username, email, display_name, password_hash, role, plan_tier, disabled, created_at, updated_at)
       VALUES ('usr_teacher_1', 'teacher1', 'teacher1@wordnest.io.vn', 'Co Lan', 'scrypt$fake', 'teacher', 'club', 0, ?, ?)`
    )
    .run(now, now);

  const env = {
    DB: createMockD1(sqlite),
    WORKER_SECRET: 'test-worker-secret-c1-0123456789abcdef',
    SESSION_SECRET: 'test-session-secret-c1-0123456789abcdef',
    SECRETS_ENC_KEY: 'test-secrets-enc-key-32chars-min-ok',
  } as unknown as Env;

  const ctx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;

  return { sqlite, env, ctx, now };
}

describe('Sprint C1 — B2B Teacher Portal, Chat Moderation & Feedback Email Automation', () => {
  it('local_file: updateClassAssignment & deleteClassAssignment enforce ownership and persist changes', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-c1-teacher-'));
    const dbPath = path.join(tmpDir, 'teacher-portal-db.json');
    const prevTeacherDb = process.env.WORDNEST_TEACHER_DB_PATH;
    const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
    process.env.WORDNEST_TEACHER_DB_PATH = dbPath;
    process.env.WORDNEST_AUTH_MODE = 'local_file';

    try {
      const cls = await createTeacherClassroom({
        ownerUserId: 'usr_teacher_1',
        ownerName: 'Cô Lan',
        name: 'TOEIC K69 · Nhóm Tối',
        clubName: 'CLB Tiếng Anh Bách Khoa',
        seatLimit: 250,
        isAdmin: false,
      });
      assert.equal(cls.seatLimit, 100, 'Non-admin teacher must be capped at 100 seats');

      const withAsg = await createClassAssignment({
        classId: cls.id,
        actorUserId: 'usr_teacher_1',
        isAdmin: false,
        title: 'Tuần 1 · RC Bộ 1',
        examId: 'toeic-ai-450-t1-rc',
        targetLabel: 'WordNest TOEIC 450–550 · Bộ 1 RC',
        dueAt: '2027-01-10',
        antiTabSwitch: false,
      });
      assert.equal(withAsg.assignments.length, 1);
      const asgId = withAsg.assignments[0].id;

      await assert.rejects(
        () =>
          updateClassAssignment({
            classId: cls.id,
            actorUserId: 'usr_other_teacher',
            isAdmin: false,
            assignmentId: asgId,
            dueDate: '2027-01-15',
          }),
        /không có quyền/
      );

      const updated = await updateClassAssignment({
        classId: cls.id,
        actorUserId: 'usr_teacher_1',
        isAdmin: false,
        assignmentId: asgId,
        title: 'Tuần 1 · RC Bộ 1 (Gia hạn)',
        dueDate: '2027-01-18',
        antiTabSwitch: true,
      });
      assert.equal(updated.assignments[0].title, 'Tuần 1 · RC Bộ 1 (Gia hạn)');
      assert.equal(updated.assignments[0].dueAt, '2027-01-18');
      assert.equal(updated.assignments[0].antiTabSwitch, true);

      const afterDelete = await deleteClassAssignment({
        classId: cls.id,
        actorUserId: 'usr_teacher_1',
        isAdmin: false,
        assignmentId: asgId,
      });
      assert.equal(afterDelete.assignments.length, 0);
    } finally {
      if (prevTeacherDb === undefined) delete process.env.WORDNEST_TEACHER_DB_PATH;
      else process.env.WORDNEST_TEACHER_DB_PATH = prevTeacherDb;
      if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
      else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('D1 Worker parity: caps non-admin seatLimit to 100 (Admin 500) & supports update_assignment/delete_assignment', async () => {
    const { env, ctx, now } = setupWorkerFixture();
    const secretHeaders = {
      'Content-Type': 'application/json',
      'X-WordNest-Worker-Secret': env.WORKER_SECRET,
    };

    // Non-admin teacher tries to save seatLimit=300 -> must clamp to 100
    const putTeacherRes = await worker.fetch(
      new Request('https://worker.test/api/teacher/classes/cls_t1', {
        method: 'PUT',
        headers: secretHeaders,
        body: JSON.stringify({
          isAdmin: false,
          expectedUpdatedAt: null,
          classroom: {
            id: 'cls_t1',
            ownerUserId: 'usr_teacher_1',
            ownerName: 'Co Lan',
            name: 'TOEIC 600',
            clubName: 'CLB BK',
            joinCode: 'BK6001',
            seatLimit: 300,
            members: [],
            assignments: [
              {
                id: 'asg_w1',
                title: 'Bai tap Tuan 1',
                examId: 'toeic-ai-450-t1-rc',
                targetLabel: 'RC 100 cau',
                dueAt: '2027-01-12',
                antiTabSwitch: false,
                createdAt: now,
              },
            ],
            createdAt: now,
            updatedAt: now,
          },
        }),
      }),
      env,
      ctx
    );
    assert.equal(putTeacherRes.status, 200);
    const putTeacherData = (await putTeacherRes.json()) as { classroom: { seatLimit: number } };
    assert.equal(putTeacherData.classroom.seatLimit, 100, 'Worker must cap non-admin seatLimit at 100');

    // Admin can save seatLimit=350 (<= 500)
    const putAdminRes = await worker.fetch(
      new Request('https://worker.test/api/teacher/classes/cls_admin1', {
        method: 'PUT',
        headers: secretHeaders,
        body: JSON.stringify({
          isAdmin: true,
          expectedUpdatedAt: null,
          classroom: {
            id: 'cls_admin1',
            ownerUserId: 'usr_admin_1',
            ownerName: 'Admin',
            name: 'TOEIC Campus',
            clubName: 'WordNest Campus',
            joinCode: 'WN5001',
            seatLimit: 350,
            members: [],
            assignments: [],
            createdAt: now,
            updatedAt: now,
          },
        }),
      }),
      env,
      ctx
    );
    assert.equal(putAdminRes.status, 200);
    const putAdminData = (await putAdminRes.json()) as { classroom: { seatLimit: number } };
    assert.equal(putAdminData.classroom.seatLimit, 350, 'Worker must allow Admin seatLimit up to 500');

    // Unauthorized teacher cannot mutate assignment
    const forbiddenRes = await worker.fetch(
      new Request('https://worker.test/api/teacher/classes/cls_t1', {
        method: 'POST',
        headers: secretHeaders,
        body: JSON.stringify({
          action: 'update_assignment',
          actorUserId: 'usr_stranger',
          isAdmin: false,
          assignmentId: 'asg_w1',
          dueDate: '2027-01-20',
        }),
      }),
      env,
      ctx
    );
    assert.equal(forbiddenRes.status, 403);

    // Owner updates assignment
    const updateRes = await worker.fetch(
      new Request('https://worker.test/api/teacher/classes/cls_t1', {
        method: 'POST',
        headers: secretHeaders,
        body: JSON.stringify({
          action: 'update_assignment',
          actorUserId: 'usr_teacher_1',
          isAdmin: false,
          assignmentId: 'asg_w1',
          title: 'Bai tap Tuan 1 (Da gia han)',
          dueDate: '2027-01-22',
          antiTabSwitch: true,
        }),
      }),
      env,
      ctx
    );
    assert.equal(updateRes.status, 200);
    const updateData = (await updateRes.json()) as {
      ok: boolean;
      classroom: { assignments: Array<{ title: string; dueAt: string; antiTabSwitch: boolean }> };
    };
    assert.equal(updateData.ok, true);
    assert.equal(updateData.classroom.assignments[0].title, 'Bai tap Tuan 1 (Da gia han)');
    assert.equal(updateData.classroom.assignments[0].dueAt, '2027-01-22');
    assert.equal(updateData.classroom.assignments[0].antiTabSwitch, true);

    // Owner deletes assignment
    const deleteRes = await worker.fetch(
      new Request('https://worker.test/api/teacher/classes/cls_t1', {
        method: 'POST',
        headers: secretHeaders,
        body: JSON.stringify({
          action: 'delete_assignment',
          actorUserId: 'usr_teacher_1',
          isAdmin: false,
          assignmentId: 'asg_w1',
        }),
      }),
      env,
      ctx
    );
    assert.equal(deleteRes.status, 200);
    const deleteData = (await deleteRes.json()) as {
      ok: boolean;
      classroom: { assignments: unknown[] };
    };
    assert.equal(deleteData.ok, true);
    assert.equal(deleteData.classroom.assignments.length, 0);
  });

  it('UI contracts: TeacherClubPortal leaderboard + certificate export & AdminChatReportsPanel disable-user button', () => {
    const teacherSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/TeacherClubPortal.tsx'),
      'utf8'
    );
    assert.ok(teacherSrc.includes('data-testid="teacher-class-leaderboard"'));
    assert.ok(teacherSrc.includes('data-testid="btn-export-club-certificate"'));
    assert.ok(teacherSrc.includes('canvas.width = 1200'));
    assert.ok(teacherSrc.includes('canvas.height = 630'));
    assert.ok(teacherSrc.includes("action: 'update_assignment'"));
    assert.ok(teacherSrc.includes("action: 'delete_assignment'"));
    assert.ok(teacherSrc.includes('Sửa hạn'));
    assert.ok(teacherSrc.includes('Xuất Thẻ Chứng Nhận CLB (.png)'));

    const chatReportsSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/components/chat/AdminChatReportsPanel.tsx'),
      'utf8'
    );
    assert.ok(chatReportsSrc.includes('data-testid="chat-report-disable-user"'));
    assert.ok(chatReportsSrc.includes('/api/admin/users/'));
    assert.ok(chatReportsSrc.includes('disabled: true'));
    assert.ok(chatReportsSrc.includes('report-mark-reviewed-'));
    assert.ok(chatReportsSrc.includes('report-mark-dismissed-'));
  });

  it('sendFeedbackResolvedEmail is fail-safe without RESEND_API_KEY and wired in feedback PATCH route', async () => {
    const prevKey = process.env.RESEND_API_KEY;
    const prevEnv = process.env.NODE_ENV;
    delete process.env.RESEND_API_KEY;

    try {
      const skippedInvalid = await sendFeedbackResolvedEmail({
        to: '',
        examId: 'toeic-ai-450-t1-rc',
        questionNumber: 105,
      });
      assert.deepEqual(skippedInvalid, { sent: false, provider: 'skipped' });

      (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
      const devRes = await sendFeedbackResolvedEmail({
        to: 'learner@wordnest.io.vn',
        examId: 'toeic-ai-450-t1-rc',
        questionNumber: 105,
      });
      assert.deepEqual(devRes, { sent: true, provider: 'local_dev_preview' });

      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      const prodRes = await sendFeedbackResolvedEmail({
        to: 'learner@wordnest.io.vn',
        examId: 'toeic-ai-450-t1-rc',
        questionNumber: 105,
      });
      assert.deepEqual(prodRes, { sent: false, provider: 'skipped' });
    } finally {
      if (prevKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = prevKey;
      if (prevEnv === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
      else (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    }

    const feedbackRouteSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'src/app/api/admin/commercial/feedback/route.ts'),
      'utf8'
    );
    assert.ok(feedbackRouteSrc.includes('sendFeedbackResolvedEmail'));
    assert.ok(feedbackRouteSrc.includes("status === 'resolved'"));
  });
});
