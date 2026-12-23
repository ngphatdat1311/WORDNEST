import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth-session.server';
import { deleteAiKey, toPublicAiKey, updateAiKey } from '@/lib/gemini-key-pool.server';

export const runtime = 'nodejs';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => null)) as { label?: string; enabled?: boolean } | null;
    const updated = await updateAiKey({
      id,
      label: body?.label,
      enabled: body?.enabled,
    });
    if (!updated) {
      return NextResponse.json({ error: 'Không tìm thấy Gemini Key.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, key: toPublicAiKey(updated, 'database') });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể cập nhật Gemini Key.' },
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
    await deleteAiKey(id, auth.user.username);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể xóa Gemini Key.' },
      { status: 400 }
    );
  }
}
