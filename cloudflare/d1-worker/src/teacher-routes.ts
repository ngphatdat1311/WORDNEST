/**
 * WordNest Cloudflare D1 Worker — Teacher & Club Portal Routes (`/api/teacher/*` & `/public/teacher/*`)
 * - Server-to-server (`/api/teacher/*`): protected by `authorizeAdminRequest` (Worker secret or Admin Bearer).
 * - Learner Cloud Gateway (`/public/teacher/learner-assignments`): protected by `authenticateBearerUser`,
 *   strictly scoped to the authenticated learner's active class memberships.
 */

import { randomHexWeb } from '../../../src/lib/shared-auth-core.ts';
import {
  authenticateBearerUser,
  authErrorResponse,
  checkRateLimitPersistent,
  jsonResponse,
  recordRateFailurePersistent,
  requireWorkerAdminScope,
} from './helpers.ts';
import { ensureSchema } from './schema.ts';
import type { AdminAuthResult, D1Database, Env } from './types.ts';

const MAX_PUBLIC_TEACHER_JOIN_PER_10M = 15;
const PUBLIC_TEACHER_JOIN_WINDOW_MS = 10 * 60_000;

interface TeacherClassRow {
  id: string;
  owner_user_id: string;
  owner_name: string;
  name: string;
  club_name: string;
  join_code: string;
  seat_limit: number;
  created_at: string;
  updated_at: string;
}

interface TeacherMemberRow {
  id: string;
  class_id: string;
  student_code: string;
  display_name: string;
  email: string;
  username: string | null;
  user_id: string | null;
  status: 'active' | 'revoked';
  seat_assigned_at: string;
  reallocated_from: string | null;
  predicted_toeic_score: number;
  weekly_fsrs_cards: number;
  weekly_assignments_done: number;
  streak_days: number;
  granted_club_entitlement?: number | null;
  granted_by_class_id?: string | null;
}

interface TeacherAssignmentRow {
  id: string;
  class_id: string;
  title: string;
  exam_id: string;
  target_label: string;
  due_at: string;
  anti_tab_switch: number;
  created_at: string;
}

export interface D1TeacherClassMember {
  id: string;
  studentCode: string;
  displayName: string;
  email: string;
  username?: string;
  userId?: string;
  status: 'active' | 'revoked';
  seatAssignedAt: string;
  reallocatedFrom?: string;
  predictedToeicScore: number;
  weeklyFsrsCards: number;
  weeklyAssignmentsDone: number;
  streakDays: number;
  grantedClubEntitlement?: boolean;
  grantedByClassId?: string;
}

export interface D1TeacherAssignment {
  id: string;
  title: string;
  examId: string;
  targetLabel: string;
  dueAt: string;
  antiTabSwitch: boolean;
  createdAt: string;
}

export interface D1TeacherClassroom {
  id: string;
  ownerUserId: string;
  ownerName: string;
  name: string;
  clubName: string;
  joinCode: string;
  seatLimit: number;
  members: D1TeacherClassMember[];
  assignments: D1TeacherAssignment[];
  createdAt: string;
  updatedAt: string;
}

function mapMemberRow(r: TeacherMemberRow): D1TeacherClassMember {
  return {
    id: String(r.id),
    studentCode: String(r.student_code),
    displayName: String(r.display_name),
    email: String(r.email),
    ...(r.username ? { username: String(r.username) } : {}),
    ...(r.user_id ? { userId: String(r.user_id) } : {}),
    status: r.status === 'revoked' ? 'revoked' : 'active',
    seatAssignedAt: String(r.seat_assigned_at),
    ...(r.reallocated_from ? { reallocatedFrom: String(r.reallocated_from) } : {}),
    predictedToeicScore: Number(r.predicted_toeic_score || 450),
    weeklyFsrsCards: Number(r.weekly_fsrs_cards || 0),
    weeklyAssignmentsDone: Number(r.weekly_assignments_done || 0),
    streakDays: Number(r.streak_days || 0),
    grantedClubEntitlement: Number(r.granted_club_entitlement || 0) === 1,
    ...(r.granted_by_class_id ? { grantedByClassId: String(r.granted_by_class_id) } : {}),
  };
}

function mapAssignmentRow(r: TeacherAssignmentRow): D1TeacherAssignment {
  return {
    id: String(r.id),
    title: String(r.title),
    examId: String(r.exam_id),
    targetLabel: String(r.target_label),
    dueAt: String(r.due_at),
    antiTabSwitch: Number(r.anti_tab_switch || 0) === 1,
    createdAt: String(r.created_at),
  };
}

async function hydrateClassrooms(
  db: D1Database,
  classRows: TeacherClassRow[]
): Promise<D1TeacherClassroom[]> {
  if (classRows.length === 0) return [];
  const membersByClass = new Map<string, D1TeacherClassMember[]>();
  const assignmentsByClass = new Map<string, D1TeacherAssignment[]>();

  // Batched hydration (chunks of 80 IDs) eliminates 1 + 2N sequential D1 queries
  const CHUNK_SIZE = 80;
  for (let i = 0; i < classRows.length; i += CHUNK_SIZE) {
    const chunkIds = classRows.slice(i, i + CHUNK_SIZE).map((r) => String(r.id));
    const placeholders = chunkIds.map(() => '?').join(', ');
    const [membersRes, assignmentsRes] = await Promise.all([
      db
        .prepare(
          `SELECT * FROM teacher_class_members
           WHERE class_id IN (${placeholders})
           ORDER BY seat_assigned_at ASC`
        )
        .bind(...chunkIds)
        .all<TeacherMemberRow>(),
      db
        .prepare(
          `SELECT * FROM teacher_assignments
           WHERE class_id IN (${placeholders})
           ORDER BY created_at DESC`
        )
        .bind(...chunkIds)
        .all<TeacherAssignmentRow>(),
    ]);
    for (const m of membersRes.results || []) {
      const cid = String(m.class_id);
      const list = membersByClass.get(cid) || [];
      list.push(mapMemberRow(m));
      membersByClass.set(cid, list);
    }
    for (const a of assignmentsRes.results || []) {
      const cid = String(a.class_id);
      const list = assignmentsByClass.get(cid) || [];
      list.push(mapAssignmentRow(a));
      assignmentsByClass.set(cid, list);
    }
  }

  return classRows.map((row) => {
    const cid = String(row.id);
    return {
      id: cid,
      ownerUserId: String(row.owner_user_id),
      ownerName: String(row.owner_name),
      name: String(row.name),
      clubName: String(row.club_name),
      joinCode: String(row.join_code),
      seatLimit: Number(row.seat_limit || 30),
      members: membersByClass.get(cid) || [],
      assignments: assignmentsByClass.get(cid) || [],
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  });
}

async function listLearnerMembershipsD1(
  db: D1Database,
  userId: string,
  email: string | null
) {
  const cleanEmail = email ? email.trim().toLowerCase() : null;
  const classRes = cleanEmail
    ? await db
        .prepare(
          `SELECT c.*, MAX(CASE WHEN m.user_id = ? THEN 1 ELSE 0 END) AS is_confirmed
           FROM teacher_classes c
           INNER JOIN teacher_class_members m ON m.class_id = c.id
           WHERE m.status = 'active' AND (m.user_id = ? OR LOWER(m.email) = ?)
           GROUP BY c.id
           ORDER BY c.updated_at DESC`
        )
        .bind(userId, userId, cleanEmail)
        .all<TeacherClassRow & { is_confirmed?: number }>()
    : await db
        .prepare(
          `SELECT c.*, 1 AS is_confirmed
           FROM teacher_classes c
           INNER JOIN teacher_class_members m ON m.class_id = c.id
           WHERE m.status = 'active' AND m.user_id = ?
           GROUP BY c.id
           ORDER BY c.updated_at DESC`
        )
        .bind(userId)
        .all<TeacherClassRow & { is_confirmed?: number }>();

  const rows = classRes.results || [];
  if (rows.length === 0) return [];

  const assignmentsByClass = new Map<string, D1TeacherAssignment[]>();
  const CHUNK_SIZE = 80;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunkIds = rows.slice(i, i + CHUNK_SIZE).map((r) => String(r.id));
    const placeholders = chunkIds.map(() => '?').join(', ');
    const asgRes = await db
      .prepare(
        `SELECT * FROM teacher_assignments
         WHERE class_id IN (${placeholders})
         ORDER BY created_at DESC`
      )
      .bind(...chunkIds)
      .all<TeacherAssignmentRow>();
    for (const a of asgRes.results || []) {
      const cid = String(a.class_id);
      const list = assignmentsByClass.get(cid) || [];
      list.push(mapAssignmentRow(a));
      assignmentsByClass.set(cid, list);
    }
  }

  return rows.map((row) => ({
    classId: String(row.id),
    className: String(row.name),
    clubName: String(row.club_name),
    ownerName: String(row.owner_name),
    joinCode: String(row.join_code),
    membershipConfirmed: Number(row.is_confirmed || 0) === 1,
    assignments: assignmentsByClass.get(String(row.id)) || [],
  }));
}

export async function joinClassroomAtomicD1(
  db: D1Database,
  params: {
    joinCode: string;
    userId: string;
    username: string;
    displayName: string;
    email: string | null;
    studentCode?: string;
  }
): Promise<{ ok: true; classroom: D1TeacherClassroom } | { ok: false; status: number; error: string }> {
  const cleanCode = String(params.joinCode || '').trim().toUpperCase();
  if (cleanCode.length !== 6) {
    return {
      ok: false,
      status: 400,
      error: 'Mã lớp học phải gồm đúng 6 ký tự (VD: BK69A1).',
    };
  }

  const classRow = await db
    .prepare('SELECT * FROM teacher_classes WHERE join_code = ? LIMIT 1')
    .bind(cleanCode)
    .first<TeacherClassRow>();
  if (!classRow) {
    return {
      ok: false,
      status: 404,
      error: `Không tìm thấy lớp học nào có mã "${cleanCode}".`,
    };
  }

  const normalizedEmail = params.email ? params.email.trim().toLowerCase() : null;
  const existingMember = normalizedEmail
    ? await db
        .prepare(
          `SELECT * FROM teacher_class_members
           WHERE class_id = ? AND status = 'active'
             AND (user_id = ? OR LOWER(email) = ?)
           LIMIT 1`
        )
        .bind(classRow.id, params.userId, normalizedEmail)
        .first<TeacherMemberRow>()
    : await db
        .prepare(
          `SELECT * FROM teacher_class_members
           WHERE class_id = ? AND status = 'active' AND user_id = ?
           LIMIT 1`
        )
        .bind(classRow.id, params.userId)
        .first<TeacherMemberRow>();

  const revokedMember = normalizedEmail
    ? await db
        .prepare(
          `SELECT id FROM teacher_class_members
           WHERE class_id = ? AND status = 'revoked'
             AND (user_id = ? OR LOWER(email) = ?)
           LIMIT 1`
        )
        .bind(classRow.id, params.userId, normalizedEmail)
        .first<{ id: string }>()
    : await db
        .prepare(
          `SELECT id FROM teacher_class_members
           WHERE class_id = ? AND status = 'revoked' AND user_id = ?
           LIMIT 1`
        )
        .bind(classRow.id, params.userId)
        .first<{ id: string }>();

  if (revokedMember) {
    return {
      ok: false,
      status: 403,
      error: 'Suất học của bạn trong lớp này đã bị thu hồi. Vui lòng liên hệ giáo viên để được cấp lại.',
    };
  }

  const now = new Date().toISOString();

  if (existingMember) {
    if (!existingMember.user_id) {
      await db.batch([
        db
          .prepare('UPDATE teacher_class_members SET user_id = ?, username = ? WHERE id = ? AND class_id = ?')
          .bind(params.userId, params.username, existingMember.id, classRow.id),
        db
          .prepare('UPDATE teacher_classes SET updated_at = ? WHERE id = ?')
          .bind(now, classRow.id),
      ]);
    }
    const [classroom] = await hydrateClassrooms(db, [classRow]);
    return { ok: true, classroom };
  }

  const activeCountRow = await db
    .prepare("SELECT COUNT(*) AS cnt FROM teacher_class_members WHERE class_id = ? AND status = 'active'")
    .bind(classRow.id)
    .first<{ cnt?: number }>();
  const activeCount = Number(activeCountRow?.cnt || 0);
  if (activeCount >= Number(classRow.seat_limit || 30)) {
    return {
      ok: false,
      status: 409,
      error: 'Lớp học này đã đủ sĩ số. Vui lòng liên hệ giáo viên hoặc BCN CLB.',
    };
  }

  const memberId = `mem_${randomHexWeb(5)}`;
  const studentCode = (params.studentCode || params.username).trim().toUpperCase().slice(0, 24);
  const safeDisplayName = String(params.displayName || params.username).trim().slice(0, 60);
  const safeEmail = (normalizedEmail || `${params.username}@student.wordnest.io.vn`).toLowerCase();

  // Atomic seat-limit + anti-duplicate-member guarded INSERT to eliminate concurrent join TOCTOU races
  const insertBatch = await db.batch<{ meta?: { changes?: number } }>([
    db
      .prepare(
        `INSERT INTO teacher_class_members (
           id, class_id, student_code, display_name, email, username, user_id,
           status, seat_assigned_at, reallocated_from,
           predicted_toeic_score, weekly_fsrs_cards, weekly_assignments_done, streak_days
         )
         SELECT ?, ?, ?, ?, ?, ?, ?, 'active', ?, NULL, 480, 0, 0, 1
         WHERE (SELECT COUNT(*) FROM teacher_class_members WHERE class_id = ? AND status = 'active')
                 < (SELECT seat_limit FROM teacher_classes WHERE id = ?)
           AND NOT EXISTS (
                 SELECT 1 FROM teacher_class_members
                 WHERE class_id = ? AND status = 'active' AND user_id = ?
               )`
      )
      .bind(
        memberId,
        classRow.id,
        studentCode,
        safeDisplayName,
        safeEmail,
        params.username,
        params.userId,
        now,
        classRow.id,
        classRow.id,
        classRow.id,
        params.userId
      ),
    db
      .prepare(
        `UPDATE teacher_classes SET updated_at = ?
         WHERE id = ? AND EXISTS (SELECT 1 FROM teacher_class_members WHERE id = ? AND class_id = ?)`
      )
      .bind(now, classRow.id, memberId, classRow.id),
  ]);

  const inserted = Number(insertBatch[0]?.meta?.changes ?? 0) === 1;
  if (!inserted) {
    // Either already inserted concurrently by same user or seat_limit was hit concurrently
    const raceExisting = await db
      .prepare(
        "SELECT id FROM teacher_class_members WHERE class_id = ? AND status = 'active' AND user_id = ? LIMIT 1"
      )
      .bind(classRow.id, params.userId)
      .first();
    if (raceExisting) {
      const [classroom] = await hydrateClassrooms(db, [classRow]);
      return { ok: true, classroom };
    }
    return {
      ok: false,
      status: 409,
      error: 'Lớp học này đã đủ sĩ số. Vui lòng liên hệ giáo viên hoặc BCN CLB.',
    };
  }

  const [classroom] = await hydrateClassrooms(db, [{ ...classRow, updated_at: now }]);
  return { ok: true, classroom };
}

export async function handlePublicTeacherRoutes(
  request: Request,
  url: URL,
  env: Env
): Promise<Response | null> {
  if (request.method === 'GET' && url.pathname === '/public/teacher/learner-assignments') {
    await ensureSchema(env.DB);
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);
    const memberships = await listLearnerMembershipsD1(
      env.DB,
      auth.user.id,
      auth.user.emailVerified ? auth.user.email || null : null
    );
    return jsonResponse({ ok: true, memberships });
  }

  if (request.method === 'POST' && url.pathname === '/public/teacher/join') {
    await ensureSchema(env.DB);
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);

    const rateKey = `teacher_join::${auth.user.id}`;
    const rl = await checkRateLimitPersistent(env.DB, rateKey, MAX_PUBLIC_TEACHER_JOIN_PER_10M);
    if (!rl.allowed) {
      return jsonResponse(
        { error: `Bạn thử mã lớp quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec || 60} giây.` },
        429,
        { 'Retry-After': String(rl.retryAfterSec || 60) }
      );
    }
    await recordRateFailurePersistent(env.DB, rateKey, PUBLIC_TEACHER_JOIN_WINDOW_MS);

    const body = (await request.json().catch(() => null)) as {
      joinCode?: string;
      studentCode?: string;
    } | null;
    const joined = await joinClassroomAtomicD1(env.DB, {
      joinCode: String(body?.joinCode || ''),
      userId: auth.user.id,
      username: auth.user.username,
      displayName: auth.user.displayName,
      email: auth.user.emailVerified ? auth.user.email || null : null,
      studentCode: typeof body?.studentCode === 'string' ? body.studentCode : undefined,
    });
    if (!joined.ok) {
      return jsonResponse({ error: joined.error }, joined.status);
    }
    return jsonResponse({
      ok: true,
      classroom: {
        id: joined.classroom.id,
        name: joined.classroom.name,
        clubName: joined.classroom.clubName,
        ownerName: joined.classroom.ownerName,
        joinCode: joined.classroom.joinCode,
      },
    });
  }
  return null;
}

export async function handleTeacherAdminRoutes(
  request: Request,
  url: URL,
  env: Env,
  adminAuth?: Extract<AdminAuthResult, { ok: true }>
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/teacher/')) return null;
  if (adminAuth) {
    const scopeErr = requireWorkerAdminScope(adminAuth, 'class_ops');
    if (scopeErr) return scopeErr;
  }
  await ensureSchema(env.DB);

  // GET /api/teacher/classes?ownerUserId=...&includeAll=1
  if (request.method === 'GET' && url.pathname === '/api/teacher/classes') {
    const includeAll = url.searchParams.get('includeAll') === '1';
    const ownerUserId = url.searchParams.get('ownerUserId') || '';
    const res = includeAll
      ? await env.DB
          .prepare('SELECT * FROM teacher_classes ORDER BY created_at DESC')
          .all<TeacherClassRow>()
      : await env.DB
          .prepare('SELECT * FROM teacher_classes WHERE owner_user_id = ? ORDER BY created_at DESC')
          .bind(ownerUserId)
          .all<TeacherClassRow>();
    const classes = await hydrateClassrooms(env.DB, res.results || []);
    return jsonResponse({ classes });
  }

  // GET /api/teacher/learner-assignments?userId=...&email=...
  if (request.method === 'GET' && url.pathname === '/api/teacher/learner-assignments') {
    const userId = (url.searchParams.get('userId') || '').trim();
    const email = (url.searchParams.get('email') || '').trim() || null;
    if (!userId && !email) {
      return jsonResponse({ error: 'userId or email is required.' }, 400);
    }
    const memberships = await listLearnerMembershipsD1(env.DB, userId, email);
    return jsonResponse({ ok: true, memberships });
  }

  // POST /api/teacher/classes/join — atomic 1-row learner join (avoids full-class read-modify-write races)
  if (request.method === 'POST' && url.pathname === '/api/teacher/classes/join') {
    const body = (await request.json().catch(() => null)) as {
      joinCode?: string;
      userId?: string;
      username?: string;
      displayName?: string;
      email?: string | null;
      studentCode?: string;
    } | null;
    if (!body?.userId || !body?.username) {
      return jsonResponse({ error: 'Thiếu thông tin tài khoản học viên.' }, 400);
    }
    const joined = await joinClassroomAtomicD1(env.DB, {
      joinCode: String(body.joinCode || ''),
      userId: String(body.userId),
      username: String(body.username),
      displayName: String(body.displayName || body.username),
      email: typeof body.email === 'string' ? body.email : null,
      studentCode: typeof body.studentCode === 'string' ? body.studentCode : undefined,
    });
    if (!joined.ok) {
      return jsonResponse({ error: joined.error }, joined.status);
    }
    return jsonResponse({ ok: true, classroom: joined.classroom });
  }

  // GET /api/teacher/classes/by-code/:code
  const byCodeMatch = url.pathname.match(/^\/api\/teacher\/classes\/by-code\/([^/]+)$/);
  if (request.method === 'GET' && byCodeMatch) {
    const joinCode = decodeURIComponent(byCodeMatch[1]).trim().toUpperCase();
    const row = await env.DB
      .prepare('SELECT * FROM teacher_classes WHERE join_code = ? LIMIT 1')
      .bind(joinCode)
      .first<TeacherClassRow>();
    if (!row) return jsonResponse({ error: 'Classroom not found' }, 404);
    const [classroom] = await hydrateClassrooms(env.DB, [row]);
    return jsonResponse({ classroom });
  }

  // GET /api/teacher/classes/:id
  const byIdMatch = url.pathname.match(/^\/api\/teacher\/classes\/([^/]+)$/);
  if (request.method === 'GET' && byIdMatch) {
    const classId = decodeURIComponent(byIdMatch[1]);
    const row = await env.DB
      .prepare('SELECT * FROM teacher_classes WHERE id = ? LIMIT 1')
      .bind(classId)
      .first<TeacherClassRow>();
    if (!row) return jsonResponse({ error: 'Classroom not found' }, 404);
    const [classroom] = await hydrateClassrooms(env.DB, [row]);
    return jsonResponse({ classroom });
  }

  // POST /api/teacher/classes/:id — atomic assignment mutations (`update_assignment`, `delete_assignment`)
  if (request.method === 'POST' && byIdMatch) {
    const classId = decodeURIComponent(byIdMatch[1]);
    const body = (await request.json().catch(() => null)) as {
      action?: 'update_assignment' | 'delete_assignment';
      actorUserId?: string;
      isAdmin?: boolean;
      assignmentId?: string;
      title?: string;
      dueDate?: string;
      dueAt?: string;
      antiTabSwitch?: boolean;
    } | null;

    const action = body?.action;
    if (action !== 'update_assignment' && action !== 'delete_assignment') {
      return jsonResponse({ error: 'Hành động không hợp lệ.' }, 400);
    }

    const classRow = await env.DB
      .prepare('SELECT * FROM teacher_classes WHERE id = ? LIMIT 1')
      .bind(classId)
      .first<TeacherClassRow>();
    if (!classRow) {
      return jsonResponse({ error: 'Không tìm thấy lớp học.' }, 404);
    }

    const isAdminActor =
      (adminAuth?.mode === 'admin_bearer' && adminAuth.user.role === 'admin') ||
      (adminAuth?.mode === 'secret' && Boolean(body?.isAdmin));
    const actorUserId =
      adminAuth?.mode === 'admin_bearer'
        ? adminAuth.user.id
        : String(body?.actorUserId || '').trim();

    if (!isAdminActor && (!actorUserId || classRow.owner_user_id !== actorUserId)) {
      return jsonResponse({ error: 'Bạn không có quyền quản trị bài tập của lớp học này.' }, 403);
    }

    const assignmentId = String(body?.assignmentId || '').trim();
    if (!assignmentId) {
      return jsonResponse({ error: 'Thiếu mã bài tập (assignmentId).' }, 400);
    }

    const existingAsg = await env.DB
      .prepare('SELECT * FROM teacher_assignments WHERE id = ? AND class_id = ? LIMIT 1')
      .bind(assignmentId, classId)
      .first<TeacherAssignmentRow>();
    if (!existingAsg) {
      return jsonResponse({ error: 'Không tìm thấy bài tập cần thao tác.' }, 404);
    }

    const now = new Date().toISOString();

    if (action === 'update_assignment') {
      const nextTitle =
        body?.title !== undefined ? String(body.title).trim().slice(0, 120) : String(existingAsg.title);
      if (!nextTitle) {
        return jsonResponse({ error: 'Tiêu đề bài tập không được để trống.' }, 400);
      }
      const rawDue = body?.dueDate !== undefined ? body.dueDate : body?.dueAt;
      const nextDueAt =
        rawDue !== undefined ? String(rawDue).trim().slice(0, 32) : String(existingAsg.due_at);
      if (!nextDueAt) {
        return jsonResponse({ error: 'Hạn nộp bài tập không hợp lệ.' }, 400);
      }
      const nextAntiTab =
        typeof body?.antiTabSwitch === 'boolean'
          ? body.antiTabSwitch
            ? 1
            : 0
          : Number(existingAsg.anti_tab_switch || 0);

      await env.DB.batch([
        env.DB
          .prepare(
            `UPDATE teacher_assignments
             SET title = ?, due_at = ?, anti_tab_switch = ?
             WHERE id = ? AND class_id = ?`
          )
          .bind(nextTitle, nextDueAt, nextAntiTab, assignmentId, classId),
        env.DB
          .prepare('UPDATE teacher_classes SET updated_at = ? WHERE id = ?')
          .bind(now, classId),
      ]);
      const [classroom] = await hydrateClassrooms(env.DB, [{ ...classRow, updated_at: now }]);
      return jsonResponse({ ok: true, classroom });
    }

    await env.DB.batch([
      env.DB
        .prepare('DELETE FROM teacher_assignments WHERE id = ? AND class_id = ?')
        .bind(assignmentId, classId),
      env.DB
        .prepare('UPDATE teacher_classes SET updated_at = ? WHERE id = ?')
        .bind(now, classId),
    ]);
    const [classroom] = await hydrateClassrooms(env.DB, [{ ...classRow, updated_at: now }]);
    return jsonResponse({ ok: true, classroom });
  }

  // PUT /api/teacher/classes/:id — atomic upsert of classroom + members + assignments with optional CAS (`expectedUpdatedAt`)
  if (request.method === 'PUT' && byIdMatch) {
    const classId = decodeURIComponent(byIdMatch[1]);
    const body = (await request.json().catch(() => null)) as {
      classroom?: D1TeacherClassroom;
      expectedUpdatedAt?: string | null;
      isAdmin?: boolean;
    } | null;
    const cls = body?.classroom;
    if (!cls || cls.id !== classId || !cls.name || !cls.joinCode) {
      return jsonResponse({ error: 'Invalid classroom payload.' }, 400);
    }

    const hasExpected =
      body !== null &&
      Object.prototype.hasOwnProperty.call(body, 'expectedUpdatedAt') &&
      body.expectedUpdatedAt !== undefined;
    const expectedUpdatedAt = hasExpected ? (body.expectedUpdatedAt ?? null) : undefined;
    let callerIsAdmin = adminAuth?.mode === 'admin_bearer' && adminAuth.user.role === 'admin';
    if (!callerIsAdmin && body?.isAdmin === true && adminAuth?.mode === 'secret') {
      callerIsAdmin = true;
    } else if (!callerIsAdmin && body?.isAdmin === undefined && cls.ownerUserId) {
      const ownerRow = await env.DB
        .prepare('SELECT role FROM users WHERE id = ? LIMIT 1')
        .bind(cls.ownerUserId)
        .first<{ role?: string }>();
      if (ownerRow?.role === 'admin') {
        callerIsAdmin = true;
      }
    }
    const maxSeatCap = callerIsAdmin ? 500 : 100;
    const safeSeatLimit = Math.max(3, Math.min(maxSeatCap, Math.floor(cls.seatLimit || 30)));

    // Ensure monotonic next updatedAt strictly greater than expectedUpdatedAt so CAS-chained statements are uniquely scoped
    const prevMs =
      typeof expectedUpdatedAt === 'string' && Number.isFinite(Date.parse(expectedUpdatedAt))
        ? Date.parse(expectedUpdatedAt)
        : 0;
    const rawNextMs = Number.isFinite(Date.parse(cls.updatedAt)) ? Date.parse(cls.updatedAt) : Date.now();
    const nextUpdatedAt = new Date(Math.max(Date.now(), rawNextMs, prevMs > 0 ? prevMs + 1 : 0)).toISOString();
    const nextCls: D1TeacherClassroom = { ...cls, updatedAt: nextUpdatedAt, seatLimit: safeSeatLimit };

    if (hasExpected) {
      const statements = [
        expectedUpdatedAt === null
          ? env.DB
              .prepare(
                `INSERT OR IGNORE INTO teacher_classes (id, owner_user_id, owner_name, name, club_name, join_code, seat_limit, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
              )
              .bind(
                nextCls.id,
                nextCls.ownerUserId,
                nextCls.ownerName,
                nextCls.name,
                nextCls.clubName,
                nextCls.joinCode,
                safeSeatLimit,
                nextCls.createdAt,
                nextUpdatedAt
              )
          : env.DB
              .prepare(
                `UPDATE teacher_classes
                 SET owner_user_id = ?,
                     owner_name = ?,
                     name = ?,
                     club_name = ?,
                     join_code = ?,
                     seat_limit = ?,
                     updated_at = ?
                 WHERE id = ? AND updated_at = ?`
              )
              .bind(
                nextCls.ownerUserId,
                nextCls.ownerName,
                nextCls.name,
                nextCls.clubName,
                nextCls.joinCode,
                safeSeatLimit,
                nextUpdatedAt,
                nextCls.id,
                expectedUpdatedAt
              ),
        env.DB
          .prepare(
            `DELETE FROM teacher_class_members
             WHERE class_id = ?
               AND EXISTS (SELECT 1 FROM teacher_classes WHERE id = ? AND updated_at = ?)`
          )
          .bind(nextCls.id, nextCls.id, nextUpdatedAt),
        env.DB
          .prepare(
            `DELETE FROM teacher_assignments
             WHERE class_id = ?
               AND EXISTS (SELECT 1 FROM teacher_classes WHERE id = ? AND updated_at = ?)`
          )
          .bind(nextCls.id, nextCls.id, nextUpdatedAt),
      ];

      for (const m of nextCls.members || []) {
        statements.push(
          env.DB
            .prepare(
              `INSERT INTO teacher_class_members (
                 id, class_id, student_code, display_name, email, username, user_id,
                 status, seat_assigned_at, reallocated_from,
                 predicted_toeic_score, weekly_fsrs_cards, weekly_assignments_done, streak_days,
                 granted_club_entitlement, granted_by_class_id
               )
               SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
               WHERE EXISTS (SELECT 1 FROM teacher_classes WHERE id = ? AND updated_at = ?)`
            )
            .bind(
              m.id,
              nextCls.id,
              m.studentCode,
              m.displayName,
              m.email.toLowerCase(),
              m.username || null,
              m.userId || null,
              m.status === 'revoked' ? 'revoked' : 'active',
              m.seatAssignedAt,
              m.reallocatedFrom || null,
              Math.floor(m.predictedToeicScore || 450),
              Math.floor(m.weeklyFsrsCards || 0),
              Math.floor(m.weeklyAssignmentsDone || 0),
              Math.floor(m.streakDays || 0),
              m.grantedClubEntitlement ? 1 : 0,
              m.grantedByClassId || null,
              nextCls.id,
              nextUpdatedAt
            )
        );
      }

      for (const a of nextCls.assignments || []) {
        statements.push(
          env.DB
            .prepare(
              `INSERT INTO teacher_assignments (
                 id, class_id, title, exam_id, target_label, due_at, anti_tab_switch, created_at
               )
               SELECT ?, ?, ?, ?, ?, ?, ?, ?
               WHERE EXISTS (SELECT 1 FROM teacher_classes WHERE id = ? AND updated_at = ?)`
            )
            .bind(
              a.id,
              nextCls.id,
              a.title,
              a.examId,
              a.targetLabel,
              a.dueAt,
              a.antiTabSwitch ? 1 : 0,
              a.createdAt,
              nextCls.id,
              nextUpdatedAt
            )
        );
      }

      const batchRes = await env.DB.batch<{ meta?: { changes?: number } }>(statements);
      const headerChanges = Number(batchRes[0]?.meta?.changes ?? 0);
      if (headerChanges !== 1) {
        return jsonResponse(
          {
            error: 'Dữ liệu lớp học vừa được cập nhật từ phiên khác. Vui lòng tải lại và thử lại.',
            conflict: true,
          },
          409
        );
      }
      return jsonResponse({ ok: true, classroom: nextCls });
    }

    const statements = [
      env.DB
        .prepare(
          `INSERT INTO teacher_classes (id, owner_user_id, owner_name, name, club_name, join_code, seat_limit, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             owner_user_id = excluded.owner_user_id,
             owner_name = excluded.owner_name,
             name = excluded.name,
             club_name = excluded.club_name,
             join_code = excluded.join_code,
             seat_limit = excluded.seat_limit,
             updated_at = excluded.updated_at`
        )
        .bind(
          nextCls.id,
          nextCls.ownerUserId,
          nextCls.ownerName,
          nextCls.name,
          nextCls.clubName,
          nextCls.joinCode,
          safeSeatLimit,
          nextCls.createdAt,
          nextUpdatedAt
        ),
      env.DB.prepare('DELETE FROM teacher_class_members WHERE class_id = ?').bind(nextCls.id),
      env.DB.prepare('DELETE FROM teacher_assignments WHERE class_id = ?').bind(nextCls.id),
    ];

    for (const m of nextCls.members || []) {
      statements.push(
        env.DB
          .prepare(
            `INSERT INTO teacher_class_members (
               id, class_id, student_code, display_name, email, username, user_id,
               status, seat_assigned_at, reallocated_from,
               predicted_toeic_score, weekly_fsrs_cards, weekly_assignments_done, streak_days,
               granted_club_entitlement, granted_by_class_id
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            m.id,
            nextCls.id,
            m.studentCode,
            m.displayName,
            m.email.toLowerCase(),
            m.username || null,
            m.userId || null,
            m.status === 'revoked' ? 'revoked' : 'active',
            m.seatAssignedAt,
            m.reallocatedFrom || null,
            Math.floor(m.predictedToeicScore || 450),
            Math.floor(m.weeklyFsrsCards || 0),
            Math.floor(m.weeklyAssignmentsDone || 0),
            Math.floor(m.streakDays || 0),
            m.grantedClubEntitlement ? 1 : 0,
            m.grantedByClassId || null
          )
      );
    }

    for (const a of nextCls.assignments || []) {
      statements.push(
        env.DB
          .prepare(
            `INSERT INTO teacher_assignments (
               id, class_id, title, exam_id, target_label, due_at, anti_tab_switch, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            a.id,
            nextCls.id,
            a.title,
            a.examId,
            a.targetLabel,
            a.dueAt,
            a.antiTabSwitch ? 1 : 0,
            a.createdAt
          )
      );
    }

    // Perf/Reliability (PERF-002): Chunk D1 batch execution to <= 80 statements per batch for 500-seat classrooms
    for (let i = 0; i < statements.length; i += 80) {
      await env.DB.batch(statements.slice(i, i + 80));
    }
    return jsonResponse({ ok: true, classroom: nextCls });
  }

  // DELETE /api/teacher/classes/:id (Admin class_ops / owner cleanup)
  const deleteClassMatch = url.pathname.match(/^\/api\/teacher\/classes\/([^/]+)$/);
  if (deleteClassMatch && request.method === 'DELETE') {
    if (adminAuth) {
      const scopeErr = requireWorkerAdminScope(adminAuth, ['class_ops', 'owner']);
      if (scopeErr) return scopeErr;
    }
    const classId = decodeURIComponent(deleteClassMatch[1]);
    const existing = await env.DB.prepare('SELECT id, name FROM teacher_classes WHERE id = ?')
      .bind(classId)
      .first<{ id?: string; name?: string }>();
    if (!existing?.id) {
      return jsonResponse({ ok: true, deleted: false });
    }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM teacher_class_members WHERE class_id = ?').bind(classId),
      env.DB.prepare('DELETE FROM teacher_assignments WHERE class_id = ?').bind(classId),
      env.DB.prepare('DELETE FROM teacher_classes WHERE id = ?').bind(classId),
    ]);
    return jsonResponse({ ok: true, deleted: true, className: String(existing.name || '') });
  }

  return null;
}
