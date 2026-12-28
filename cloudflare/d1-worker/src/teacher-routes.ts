/**
 * WordNest Cloudflare D1 Worker — Teacher & Club Portal Routes (`/api/teacher/*` & `/public/teacher/*`)
 * - Server-to-server (`/api/teacher/*`): protected by `authorizeAdminRequest` (Worker secret or Admin Bearer).
 * - Learner Cloud Gateway (`/public/teacher/learner-assignments`): protected by `authenticateBearerUser`,
 *   strictly scoped to the authenticated learner's active class memberships.
 */

import {
  authenticateBearerUser,
  authErrorResponse,
  jsonResponse,
} from './helpers.ts';
import { ensureSchema } from './schema.ts';
import type { D1Database, Env } from './types.ts';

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
  const results: D1TeacherClassroom[] = [];
  for (const row of classRows) {
    const [membersRes, assignmentsRes] = await Promise.all([
      db
        .prepare('SELECT * FROM teacher_class_members WHERE class_id = ? ORDER BY seat_assigned_at ASC')
        .bind(row.id)
        .all<TeacherMemberRow>(),
      db
        .prepare('SELECT * FROM teacher_assignments WHERE class_id = ? ORDER BY created_at DESC')
        .bind(row.id)
        .all<TeacherAssignmentRow>(),
    ]);
    results.push({
      id: String(row.id),
      ownerUserId: String(row.owner_user_id),
      ownerName: String(row.owner_name),
      name: String(row.name),
      clubName: String(row.club_name),
      joinCode: String(row.join_code),
      seatLimit: Number(row.seat_limit || 30),
      members: (membersRes.results || []).map(mapMemberRow),
      assignments: (assignmentsRes.results || []).map(mapAssignmentRow),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    });
  }
  return results;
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
          `SELECT DISTINCT c.*
           FROM teacher_classes c
           INNER JOIN teacher_class_members m ON m.class_id = c.id
           WHERE m.status = 'active' AND (m.user_id = ? OR LOWER(m.email) = ?)
           ORDER BY c.updated_at DESC`
        )
        .bind(userId, cleanEmail)
        .all<TeacherClassRow>()
    : await db
        .prepare(
          `SELECT DISTINCT c.*
           FROM teacher_classes c
           INNER JOIN teacher_class_members m ON m.class_id = c.id
           WHERE m.status = 'active' AND m.user_id = ?
           ORDER BY c.updated_at DESC`
        )
        .bind(userId)
        .all<TeacherClassRow>();

  const memberships: Array<{
    classId: string;
    className: string;
    clubName: string;
    ownerName: string;
    joinCode: string;
    assignments: D1TeacherAssignment[];
  }> = [];

  for (const row of classRes.results || []) {
    const asgRes = await db
      .prepare('SELECT * FROM teacher_assignments WHERE class_id = ? ORDER BY created_at DESC')
      .bind(row.id)
      .all<TeacherAssignmentRow>();
    memberships.push({
      classId: String(row.id),
      className: String(row.name),
      clubName: String(row.club_name),
      ownerName: String(row.owner_name),
      joinCode: String(row.join_code),
      assignments: (asgRes.results || []).map(mapAssignmentRow),
    });
  }
  return memberships;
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
      auth.user.email || null
    );
    return jsonResponse({ ok: true, memberships });
  }
  return null;
}

export async function handleTeacherAdminRoutes(
  request: Request,
  url: URL,
  env: Env
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/teacher/')) return null;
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

  // PUT /api/teacher/classes/:id — atomic upsert of classroom + members + assignments
  if (request.method === 'PUT' && byIdMatch) {
    const classId = decodeURIComponent(byIdMatch[1]);
    const body = (await request.json().catch(() => null)) as {
      classroom?: D1TeacherClassroom;
    } | null;
    const cls = body?.classroom;
    if (!cls || cls.id !== classId || !cls.name || !cls.joinCode) {
      return jsonResponse({ error: 'Invalid classroom payload.' }, 400);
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
          cls.id,
          cls.ownerUserId,
          cls.ownerName,
          cls.name,
          cls.clubName,
          cls.joinCode,
          Math.max(3, Math.min(500, Math.floor(cls.seatLimit || 30))),
          cls.createdAt,
          cls.updatedAt
        ),
      env.DB.prepare('DELETE FROM teacher_class_members WHERE class_id = ?').bind(cls.id),
      env.DB.prepare('DELETE FROM teacher_assignments WHERE class_id = ?').bind(cls.id),
    ];

    for (const m of cls.members || []) {
      statements.push(
        env.DB
          .prepare(
            `INSERT INTO teacher_class_members (
               id, class_id, student_code, display_name, email, username, user_id,
               status, seat_assigned_at, reallocated_from,
               predicted_toeic_score, weekly_fsrs_cards, weekly_assignments_done, streak_days
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            m.id,
            cls.id,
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
            Math.floor(m.streakDays || 0)
          )
      );
    }

    for (const a of cls.assignments || []) {
      statements.push(
        env.DB
          .prepare(
            `INSERT INTO teacher_assignments (
               id, class_id, title, exam_id, target_label, due_at, anti_tab_switch, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            a.id,
            cls.id,
            a.title,
            a.examId,
            a.targetLabel,
            a.dueAt,
            a.antiTabSwitch ? 1 : 0,
            a.createdAt
          )
      );
    }

    await env.DB.batch(statements);
    return jsonResponse({ ok: true, classroom: cls });
  }

  return null;
}
