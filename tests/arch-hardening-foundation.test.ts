import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  ALLOWED_GEMINI_MODELS,
  ALLOWED_UTIL_GEMINI_MODELS,
  GEMINI_TTS_MODEL,
} from '../src/lib/ai-models.ts';
import { OBSERVABILITY_RELEASE } from '../src/lib/observability-core.ts';
import { mergeWordNestBackups } from '../src/lib/sync-merge.ts';
import { dedupeExamHistoryByAttemptId } from '../src/lib/offline-pending-grades.ts';
import {
  createTeacherClassroom,
  importMembersFromCsv,
  reallocateClassSeat,
} from '../src/lib/teacher-portal-db.server.ts';
import { dbCreateUser, dbFindUserById } from '../src/lib/auth-db.server.ts';
import { mapUserRow } from '../cloudflare/d1-worker/src/helpers.ts';
import { buildPublicOtaMetadataPack } from '../scripts/publish-exam-pack.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Phiên A — Worker D1 4-role RBAC preserves teacher & club_leader across schema, migration 0005 & mapUserRow', () => {
  const schemaSql = fs.readFileSync(path.join(ROOT, 'cloudflare/d1-worker/schema.sql'), 'utf8');
  const mig0005 = fs.readFileSync(
    path.join(ROOT, 'cloudflare/d1-worker/migrations/0005_expand_user_roles.sql'),
    'utf8'
  );
  assert.match(schemaSql, /CHECK\s*\(\s*role\s+IN\s*\('admin',\s*'teacher',\s*'club_leader',\s*'learner'\)\s*\)/);
  assert.match(mig0005, /CHECK\s*\(\s*role\s+IN\s*\('admin',\s*'teacher',\s*'club_leader',\s*'learner'\)\s*\)/);

  const baseRow = {
    id: 'u_t1',
    username: 'gv_minh',
    display_name: 'Thầy Minh',
    password_hash: 'pbkdf2$100000$aa$bb',
    disabled: 0,
    must_change_password: 0,
    totp_enabled: 0,
    plan_tier: 'pro',
    created_at: '2026-12-28T00:00:00.000Z',
    updated_at: '2026-12-28T00:00:00.000Z',
  };
  assert.equal(mapUserRow({ ...baseRow, role: 'teacher' }).role, 'teacher');
  assert.equal(mapUserRow({ ...baseRow, role: 'club_leader' }).role, 'club_leader');
  assert.equal(mapUserRow({ ...baseRow, role: 'admin' }).role, 'admin');
  assert.equal(mapUserRow({ ...baseRow, role: 'unknown_role' }).role, 'learner');
});

test('Phiên A — AI model SSOT strictly restricts quotaScope=util to lite models (blocking deep model bypass)', () => {
  assert.equal(ALLOWED_GEMINI_MODELS.has(GEMINI_TTS_MODEL), true);
  assert.equal(ALLOWED_UTIL_GEMINI_MODELS.has('gemini-3.5-flash-lite'), true);
  assert.equal(ALLOWED_UTIL_GEMINI_MODELS.has('gemini-flash-lite-latest'), true);
  assert.equal(ALLOWED_UTIL_GEMINI_MODELS.has('gemini-3.5-flash'), false);
  assert.equal(ALLOWED_UTIL_GEMINI_MODELS.has('gemini-3.6-flash'), false);
  assert.equal(ALLOWED_UTIL_GEMINI_MODELS.has(GEMINI_TTS_MODEL), false);
});

test('Phiên A — Teacher Portal closes email IDOR, prevents non-admin club minting & revokes club tier on reallocation', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-arch-teacher-'));
  const prevTeacherPath = process.env.WORDNEST_TEACHER_DB_PATH;
  const prevAuthPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_TEACHER_DB_PATH = path.join(tmpDir, 'teacher-db.json');
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth-db.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';

  try {
    const existingVictim = await dbCreateUser({
      username: 'victim_private',
      displayName: 'Học Viên Riêng Tư',
      password: 'Password#1234',
      role: 'learner',
      actor: 'test',
      email: 'victim@private.edu.vn',
      planTier: 'pro',
    });

    const cls = await createTeacherClassroom({
      ownerUserId: 'teacher_sec',
      ownerName: 'Thầy An',
      name: 'Lớp Kiểm Thử',
      seatLimit: 300,
      isAdmin: false,
    });
    assert.ok(cls.seatLimit <= 100, 'Non-admin teacher seatLimit must be bounded <= 100');

    const impTeacher = await importMembersFromCsv({
      classId: cls.id,
      actorUserId: 'teacher_sec',
      isAdmin: false,
      actorUsername: 'thayan',
      csvText:
        'Email,MSSV,Họ tên\nvictim@private.edu.vn,SV001,Victim Probe\nbrandnew@sv.edu.vn,SV002,New Student',
    });
    const victimRow = impTeacher.classroom.members.find((m) => m.email === 'victim@private.edu.vn');
    assert.ok(victimRow);
    assert.equal(victimRow.userId, undefined, 'Existing user must NOT be silently attached by email (anti-IDOR)');
    assert.equal(victimRow.username, undefined, 'Existing username must NOT be leaked via CSV import');
    assert.notEqual(victimRow.userId, existingVictim.id);

    const newRow = impTeacher.classroom.members.find((m) => m.email === 'brandnew@sv.edu.vn');
    assert.ok(newRow?.userId);
    const createdLearner = await dbFindUserById(newRow.userId);
    assert.equal(
      createdLearner?.planTier,
      'free',
      'Non-admin teacher CSV import must NOT self-mint unpaid club subscriptions'
    );

    // Admin-provisioned club seat gets bounded expiry and is revoked to free on seat reallocation
    const impAdmin = await importMembersFromCsv({
      classId: cls.id,
      actorUserId: 'admin_1',
      isAdmin: true,
      actorUsername: 'admin',
      csvText: 'Email,MSSV,Họ tên\nclubseat@sv.edu.vn,SV003,Club Seat Student',
    });
    const clubMember = impAdmin.classroom.members.find((m) => m.email === 'clubseat@sv.edu.vn');
    assert.ok(clubMember?.userId);
    const clubUserBefore = await dbFindUserById(clubMember.userId);
    assert.equal(clubUserBefore?.planTier, 'club');
    assert.ok(clubUserBefore?.planExpiresAt, 'Admin club seat must have bounded planExpiresAt (never perpetual null)');

    await reallocateClassSeat({
      classId: cls.id,
      actorUserId: 'teacher_sec',
      isAdmin: false,
      fromMemberId: clubMember.id,
      newDisplayName: 'Học Viên Thay Thế',
      newEmail: 'replacement@sv.edu.vn',
      newStudentCode: 'SV004',
    });
    const clubUserAfter = await dbFindUserById(clubMember.userId);
    assert.equal(clubUserAfter?.planTier, 'free', 'Revoked seat must downgrade old learner from club to free');
  } finally {
    if (prevTeacherPath === undefined) delete process.env.WORDNEST_TEACHER_DB_PATH;
    else process.env.WORDNEST_TEACHER_DB_PATH = prevTeacherPath;
    if (prevAuthPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevAuthPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phiên B — Dedupe examHistory by attemptId and bound trash (<=100) + streak history (<=365)', () => {
  const attempt = {
    id: 'att_dedupe_1',
    examId: 'toeic-ai-450-t1-rc',
    examTitle: 'WordNest TOEIC 450–550 · Bộ 1 (RC)',
    track: 'toeic_lr' as const,
    skill: 'reading' as const,
    mode: 'mock' as const,
    totalCount: 100,
    answeredCount: 100,
    correctCount: 80,
    numericScore: 400,
    scoreLabel: '80/100',
    skillBreakdown: {},
    durationSec: 3600,
    completedAt: '2026-12-28T05:00:00.000Z',
  };
  const deduped = dedupeExamHistoryByAttemptId([attempt], attempt);
  assert.equal(deduped.length, 1);

  const bigTrash = Array.from({ length: 140 }, (_, i) => ({
    kind: 'word' as const,
    deletedAt: new Date(Date.now() - i * 60_000).toISOString(),
    data: { id: `w_${i}`, word: `term${i}` } as never,
  }));
  const bigHistory: Record<string, number> = {};
  for (let i = 0; i < 420; i++) {
    const d = new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
    bigHistory[d] = 5;
  }
  const merged = mergeWordNestBackups(
    {
      version: 1,
      exportedAt: '2026-12-28T05:00:00.000Z',
      words: [],
      folders: [],
      trash: bigTrash,
      streak: { count: 10, lastDate: '2026-12-28', history: bigHistory, freezes: 1, frozenDates: [] },
    },
    { version: 1, exportedAt: '2026-12-28T05:00:00.000Z', words: [], folders: [] }
  );
  assert.ok((merged.trash?.length || 0) <= 100, `Expected trash <= 100, got ${merged.trash?.length}`);
  assert.ok(
    Object.keys(merged.streak?.history || {}).length <= 365,
    `Expected streak.history <= 365 days, got ${Object.keys(merged.streak?.history || {}).length}`
  );
});

test('Phiên D — Observability release matches package.json & OTA pack emits SHA-256 assetChecksums with 0 answerKeys', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
    version: string;
  };
  assert.equal(OBSERVABILITY_RELEASE, `wordnest@${pkg.version}`);

  const pack = buildPublicOtaMetadataPack(ROOT);
  assert.ok(pack.otaCatalog.assetChecksums && typeof pack.otaCatalog.assetChecksums === 'object');
  assert.equal(
    Object.keys(pack.otaCatalog.assetChecksums).length,
    pack.assets.length,
    'Every public OTA asset must carry a SHA-256 digest'
  );
  for (const digest of Object.values(pack.otaCatalog.assetChecksums)) {
    assert.match(String(digest), /^[0-9a-f]{64}$/);
  }
  assert.equal('answerKeys' in pack.otaCatalog, false);
});

test('Wave 2 — Learner homework feed & D1 Teacher Portal schema + Public copy truth sync', async () => {
  const {
    createTeacherClassroom,
    createClassAssignment,
    joinClassByCode,
    listLearnerClassAssignments,
    reallocateClassSeat,
  } = await import('../src/lib/teacher-portal-db.server.ts');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-teacher-hw-'));
  const prevTeacherPath = process.env.WORDNEST_TEACHER_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_TEACHER_DB_PATH = path.join(tmpDir, 'teacher.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';

  try {
    const cls = await createTeacherClassroom({
      ownerUserId: 'teacher_hw_1',
      ownerName: 'Cô Lan',
      name: 'TOEIC 600 K25',
      clubName: 'CLB Bách Khoa',
      seatLimit: 10,
      isAdmin: false,
    });
    await createClassAssignment({
      classId: cls.id,
      actorUserId: 'teacher_hw_1',
      isAdmin: false,
      title: 'Thi thử Tuần 1 — LC Bộ 1',
      examId: 'toeic-ai-450-t1-lc',
      targetLabel: 'Mục tiêu 600+',
      dueAt: '2027-01-15T23:59:00.000Z',
      antiTabSwitch: true,
    });

    // Learner not in class sees 0 assignments
    const beforeJoin = await listLearnerClassAssignments({
      userId: 'student_hw_1',
      email: 'student1@example.com',
    });
    assert.equal(beforeJoin.length, 0);

    // After joining with joinCode, learner immediately sees the teacher's assignment
    const joined = await joinClassByCode({
      joinCode: cls.joinCode,
      userId: 'student_hw_1',
      username: 'sv_hw1',
      displayName: 'Nguyễn Văn A',
      email: 'student1@example.com',
    });
    const afterJoin = await listLearnerClassAssignments({
      userId: 'student_hw_1',
      email: 'student1@example.com',
    });
    assert.equal(afterJoin.length, 1);
    assert.equal(afterJoin[0].assignments.length, 1);
    assert.equal(afterJoin[0].assignments[0].examId, 'toeic-ai-450-t1-lc');

    // Once revoked via seat reallocation, old learner no longer receives class assignments
    const mem = joined.members.find((m) => m.userId === 'student_hw_1')!;
    await reallocateClassSeat({
      classId: cls.id,
      actorUserId: 'teacher_hw_1',
      isAdmin: false,
      fromMemberId: mem.id,
      newDisplayName: 'Trần Thị B',
      newEmail: 'student2@example.com',
      newStudentCode: 'SV002',
    });
    const afterRevoke = await listLearnerClassAssignments({
      userId: 'student_hw_1',
      email: 'student1@example.com',
    });
    assert.equal(afterRevoke.length, 0);

    // Verify D1 migration 0006 & Worker teacher routes exist
    assert.ok(fs.existsSync(path.join(ROOT, 'cloudflare/d1-worker/migrations/0006_teacher_portal.sql')));
    assert.ok(fs.existsSync(path.join(ROOT, 'cloudflare/d1-worker/src/teacher-routes.ts')));

    // Verify public copy consistency (12 sets / 2,400 Qs / 373 custom Qs, no 5-set drift)
    for (const rel of [
      'src/app/gioi-thieu/page.tsx',
      'src/app/bang-gia/page.tsx',
      'src/app/dieu-khoan/page.tsx',
      'src/lib/billing-catalog.ts',
    ]) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(!/5 Bộ Đề/i.test(content), `${rel} still contains stale "5 Bộ Đề" copy`);
      assert.ok(!/1\.000 câu/i.test(content), `${rel} still contains stale "1.000 câu" copy`);
    }
  } finally {
    if (prevTeacherPath === undefined) delete process.env.WORDNEST_TEACHER_DB_PATH;
    else process.env.WORDNEST_TEACHER_DB_PATH = prevTeacherPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
