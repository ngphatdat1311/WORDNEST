import { NextRequest, NextResponse } from 'next/server';
import { dbDeleteUser, dbUpdateUser, toPublicUser, UserRole } from '@/lib/auth-db.server';
import { requireAdminUser } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => null)) as {
      displayName?: string;
      role?: UserRole;
      disabled?: boolean;
      newPassword?: string;
    } | null;

    const updated = await dbUpdateUser({
      userId: id,
      actor: auth.user.username,
      actorId: auth.user.id,
      displayName: body?.displayName,
      role: body?.role,
      disabled: body?.disabled,
      newPassword: body?.newPassword,
    });
    return NextResponse.json({ ok: true, user: toPublicUser(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể cập nhật tài khoản.' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await context.params;
    await dbDeleteUser({
      userId: id,
      actor: auth.user.username,
      actorId: auth.user.id,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể xóa tài khoản.' },
      { status: 400 }
    );
  }
}
