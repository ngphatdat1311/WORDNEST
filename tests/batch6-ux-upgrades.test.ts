import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { B2B_GROUP_PRICING_TIERS } from '../src/lib/billing-catalog.ts';
import {
  isTeacherOrClubLeaderRole,
  isValidUserRole,
} from '../src/lib/shared-auth-core.ts';
import {
  convertBandToToeicSwScore,
  getToeicSwProficiencyLevel,
  TOEIC_SPEAKING_PROMPTS,
  TOEIC_SW_SCALE_MAX,
  TOEIC_WRITING_PROMPTS,
} from '../src/lib/speaking-writing-prompts.ts';
import {
  createClassAssignment,
  createTeacherClassroom,
  generateClassJoinCode,
  importMembersFromCsv,
  joinClassByCode,
  listTeacherClasses,
  parseRosterCsv,
  reallocateClassSeat,
} from '../src/lib/teacher-portal-db.server.ts';

const ROOT = process.cwd();

test('UX-601: teacher & club_leader roles + Teacher/Club Portal engine (6-char join code, CSV bulk import, assignments, seat reallocation)', async () => {
  assert.equal(isValidUserRole('teacher'), true);
  assert.equal(isValidUserRole('club_leader'), true);
  assert.equal(isTeacherOrClubLeaderRole('teacher'), true);
  assert.equal(isTeacherOrClubLeaderRole('club_leader'), true);
  assert.equal(isTeacherOrClubLeaderRole('learner'), false);

  const code = generateClassJoinCode('BK');
  assert.equal(code.length, 6);
  assert.match(code, /^[A-Z0-9]{6}$/);

  const parsed = parseRosterCsv(
    'Email,MSSV,Họ tên\nan@sv.edu.vn,2024001,Nguyễn Văn An\n2024002;binh@sv.edu.vn;Trần Thị Bình\nan@sv.edu.vn,2024001,Dup'
  );
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].email, 'an@sv.edu.vn');
  assert.equal(parsed[1].studentCode, '2024002');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-teacher-b6-'));
  const prevTeacherPath = process.env.WORDNEST_TEACHER_DB_PATH;
  const prevAuthPath = process.env.WORDNEST_AUTH_DB_PATH;
  const prevAuthMode = process.env.WORDNEST_AUTH_MODE;
  process.env.WORDNEST_TEACHER_DB_PATH = path.join(tmpDir, 'teacher-db.json');
  process.env.WORDNEST_AUTH_DB_PATH = path.join(tmpDir, 'auth-db.json');
  process.env.WORDNEST_AUTH_MODE = 'local_file';

  try {
    const cls = await createTeacherClassroom({
      ownerUserId: 'teacher_1',
      ownerName: 'Thầy Minh',
      name: 'TOEIC K69 · Lớp Tối',
      clubName: 'BEC Bách Khoa',
      seatLimit: 25,
    });
    assert.equal(cls.joinCode.length, 6);

    const imp = await importMembersFromCsv({
      classId: cls.id,
      actorUserId: 'teacher_1',
      isAdmin: false,
      actorUsername: 'thayminh',
      csvText: 'Email,MSSV,Họ tên\nhv1@edu.vn,SV01,Lê Minh\nhv2@edu.vn,SV02,Phạm Hoa',
    });
    assert.equal(imp.importedCount, 2);
    assert.equal(imp.classroom.members.length, 2);

    const withAsg = await createClassAssignment({
      classId: cls.id,
      actorUserId: 'teacher_1',
      isAdmin: false,
      title: 'Tuần 1 · Đề 450 RC',
      examId: 'toeic-ai-450-t1-rc',
      targetLabel: '100 câu',
      dueAt: '2027-02-15',
      antiTabSwitch: true,
    });
    assert.equal(withAsg.assignments.length, 1);
    assert.equal(withAsg.assignments[0].antiTabSwitch, true);

    const firstMemberId = imp.classroom.members[0].id;
    const afterRealloc = await reallocateClassSeat({
      classId: cls.id,
      actorUserId: 'teacher_1',
      isAdmin: false,
      fromMemberId: firstMemberId,
      newDisplayName: 'Hoàng Nam',
      newEmail: 'hv3@edu.vn',
      newStudentCode: 'SV03',
    });
    const activeAfter = afterRealloc.members.filter((m) => m.status === 'active');
    assert.equal(activeAfter.length, 2);
    assert.ok(activeAfter.some((m) => m.studentCode === 'SV03' && Boolean(m.reallocatedFrom)));

    const joined = await joinClassByCode({
      joinCode: cls.joinCode,
      userId: 'u_join_1',
      username: 'svjoin1',
      displayName: 'Nguyễn Tự Gia Nhập',
      email: 'join@edu.vn',
      studentCode: 'SV04',
    });
    assert.equal(joined.members.filter((m) => m.status === 'active').length, 3);

    const listed = await listTeacherClasses('teacher_1', false);
    assert.equal(listed.length, 1);
  } finally {
    if (prevTeacherPath === undefined) delete process.env.WORDNEST_TEACHER_DB_PATH;
    else process.env.WORDNEST_TEACHER_DB_PATH = prevTeacherPath;
    if (prevAuthPath === undefined) delete process.env.WORDNEST_AUTH_DB_PATH;
    else process.env.WORDNEST_AUTH_DB_PATH = prevAuthPath;
    if (prevAuthMode === undefined) delete process.env.WORDNEST_AUTH_MODE;
    else process.env.WORDNEST_AUTH_MODE = prevAuthMode;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  assert.ok(fs.existsSync(path.join(ROOT, 'src/app/giao-vien/page.tsx')));
});

test('UX-602: Flexible B2B/Group/Semester pricing tiers, dual Club CTAs, Affiliate Portal & 3-line legal summaries', () => {
  const tierIds = B2B_GROUP_PRICING_TIERS.map((t) => t.id);
  assert.deepEqual(tierIds, ['group_small', 'class_small', 'semester_campus', 'club_large']);

  const pricingSrc = fs.readFileSync(path.join(ROOT, 'src/components/marketing/PricingInteractive.tsx'), 'utf8');
  assert.ok(pricingSrc.includes('pricing-b2b-quote-btn'), 'Must show B2B quote CTA');
  assert.ok(pricingSrc.includes('pricing-cta-b2b'), 'Must keep Club code CTA');
  assert.ok(pricingSrc.includes('pricing-b2b-tiers-strip'), 'Must render flexible group/semester tiers');

  const couponsSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/admin/commercial/CommercialCouponsTab.tsx'),
    'utf8'
  );
  assert.ok(couponsSrc.includes('admin-affiliate-portal-box'), 'Must include 20-30% Affiliate Partner Portal');

  for (const legalFile of [
    'src/app/chinh-sach-hoan-tien/page.tsx',
    'src/app/dieu-khoan/page.tsx',
    'src/app/chinh-sach-bao-mat/page.tsx',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, legalFile), 'utf8');
    assert.ok(src.includes('legal-quick-summary'), `${legalFile} must render 3-line summary box`);
    assert.ok(src.includes('SUPPORT_ZALO_OA'), `${legalFile} must display Zalo OA support channel`);
  }
});

test('UX-603: Shareable Certificate Club Name/Logo + Referral QR, Arcade Projector + Daily Seed & Live Mock Event', () => {
  const certSrc = fs.readFileSync(path.join(ROOT, 'src/components/ShareableResultCardModal.tsx'), 'utf8');
  assert.ok(certSrc.includes('cert-club-name-input'));
  assert.ok(certSrc.includes('cert-club-logo-input'));
  assert.ok(certSrc.includes('cert-toggle-ref-qr'));
  assert.ok(certSrc.includes('?ref='));

  const arcadeSrc = fs.readFileSync(path.join(ROOT, 'src/components/VocabArcadeView.tsx'), 'utf8');
  assert.ok(arcadeSrc.includes('btn-arcade-daily-seed'));
  assert.ok(arcadeSrc.includes('btn-arcade-projector-mode'));

  const examViewSrc = fs.readFileSync(path.join(ROOT, 'src/components/ExamView.tsx'), 'utf8');
  assert.ok(examViewSrc.includes('btn-live-mock-event'));
  assert.ok(examViewSrc.includes('live-mock-event-modal'));
});

test('UX-604: TOEIC Speaking & Writing Wave 2 — 11 Speaking Qs, 8 Writing Qs & ETS 0-200 Scale', () => {
  assert.equal(TOEIC_SW_SCALE_MAX, 200);
  assert.equal(TOEIC_SPEAKING_PROMPTS.length, 11, 'Official ETS TOEIC Speaking has 11 questions');
  assert.equal(TOEIC_WRITING_PROMPTS.length, 8, 'Official ETS TOEIC Writing has 8 questions');
  assert.equal(convertBandToToeicSwScore(9), 200);
  assert.equal(convertBandToToeicSwScore(6.75), 150);
  assert.equal(getToeicSwProficiencyLevel(160).level, 7);

  const swStudioSrc = fs.readFileSync(path.join(ROOT, 'src/components/exam/SpeakingWritingStudio.tsx'), 'utf8');
  assert.ok(swStudioSrc.includes('TOEIC_SPEAKING_PROMPTS'));
  assert.ok(swStudioSrc.includes('TOEIC_WRITING_PROMPTS'));
  assert.ok(swStudioSrc.includes('Thang 0–200'));
});
