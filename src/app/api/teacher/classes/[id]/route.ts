import { NextRequest, NextResponse } from 'next/server';
import { hasAdminScope } from '@/lib/admin-rbac';
import { checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { PRIVATE_NO_STORE_HEADERS, requireTeacherOrAdminUser } from '@/lib/auth-session.server';
import { resolveSafeApiError } from '@/lib/safe-api-error.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';
import {
  createClassAssignment,
  deleteClassAssignment,
  importMembersFromCsv,
  reallocateClassSeat,
  updateClassAssignment,
} from '@/lib/teacher-portal-db.server';

export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTeacherOrAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rl = checkApiRateLimit(
    { bucket: 'teacher_class_mutate', maxRequests: 40, windowMs: 10 * 60_000 },
    auth.user.id
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Bạn thao tác cập nhật lớp quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      {
        status: 429,
        headers: { ...PRIVATE_NO_STORE_HEADERS, 'Retry-After': String(rl.retryAfterSec) },
      }
    );
  }

  const { id } = await context.params;
  const isAdmin = auth.user.role === 'admin';
  const canGrantClubTier = isAdmin && hasAdminScope(auth.user, 'billing_ops');

  try {
    const raw = await readRequestTextWithByteLimit(req, 256 * 1024);
    if (!raw.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu lớp học vượt quá giới hạn 256KB.' },
        { status: raw.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: {
      action?:
        | 'import_csv'
        | 'create_assignment'
        | 'update_assignment'
        | 'delete_assignment'
        | 'reallocate_seat';
      csvText?: string;
      assignmentId?: string;
      title?: string;
      examId?: string;
      targetLabel?: string;
      dueAt?: string;
      dueDate?: string;
      antiTabSwitch?: boolean;
      fromMemberId?: string;
      newDisplayName?: string;
      newEmail?: string;
      newStudentCode?: string;
    };
    try {
      const parsed = JSON.parse(raw.text || '{}');
      body = (parsed && typeof parsed === 'object' ? parsed : {}) as typeof body;
    } catch {
      return NextResponse.json(
        { error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (body.action === 'import_csv') {
      const result = await importMembersFromCsv({
        classId: id,
        actorUserId: auth.user.id,
        isAdmin,
        canGrantClubTier,
        actorUsername: auth.user.username,
        csvText: String(body.csvText || ''),
      });
      return NextResponse.json({ ok: true, ...result }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.action === 'create_assignment') {
      if (!body.title?.trim()) {
        return NextResponse.json(
          { error: 'Vui lòng nhập tiêu đề bài tập tuần.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const classroom = await createClassAssignment({
        classId: id,
        actorUserId: auth.user.id,
        isAdmin,
        title: body.title,
        examId: body.examId || 'toeic-ai-450-t1-rc',
        targetLabel: body.targetLabel || 'Hoàn thành 100 câu',
        dueAt: body.dueAt || new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
        antiTabSwitch: Boolean(body.antiTabSwitch),
      });
      return NextResponse.json({ ok: true, classroom }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.action === 'update_assignment') {
      const assignmentId = String(body.assignmentId || '').trim();
      if (!assignmentId) {
        return NextResponse.json(
          { error: 'Thiếu mã bài tập (assignmentId) cần cập nhật.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const classroom = await updateClassAssignment({
        classId: id,
        actorUserId: auth.user.id,
        isAdmin,
        assignmentId,
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.dueDate !== undefined ? { dueDate: body.dueDate } : {}),
        ...(body.dueAt !== undefined ? { dueAt: body.dueAt } : {}),
        ...(typeof body.antiTabSwitch === 'boolean' ? { antiTabSwitch: body.antiTabSwitch } : {}),
      });
      return NextResponse.json({ ok: true, classroom }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.action === 'delete_assignment') {
      const assignmentId = String(body.assignmentId || '').trim();
      if (!assignmentId) {
        return NextResponse.json(
          { error: 'Thiếu mã bài tập (assignmentId) cần xóa.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const classroom = await deleteClassAssignment({
        classId: id,
        actorUserId: auth.user.id,
        isAdmin,
        assignmentId,
      });
      return NextResponse.json({ ok: true, classroom }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (body.action === 'reallocate_seat') {
      if (!body.fromMemberId || !body.newDisplayName?.trim() || !body.newEmail?.trim()) {
        return NextResponse.json(
          { error: 'Cần chọn thành viên cũ và nhập đủ Họ tên, Email thành viên mới.' },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const classroom = await reallocateClassSeat({
        classId: id,
        actorUserId: auth.user.id,
        isAdmin,
        fromMemberId: body.fromMemberId,
        newDisplayName: body.newDisplayName,
        newEmail: body.newEmail,
        newStudentCode: body.newStudentCode || 'SVNEW',
      });
      return NextResponse.json({ ok: true, classroom }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    return NextResponse.json(
      { error: 'Hành động không hợp lệ.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const safe = resolveSafeApiError(err, 'Không thể cập nhật lớp học.', {
      allowDomainMessage: true,
      domainStatus: 400,
      defaultStatus: 500,
    });
    return NextResponse.json(
      { error: safe.message },
      { status: safe.status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
