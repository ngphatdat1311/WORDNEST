import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import { deleteAiKey, toPublicAiKey, updateAiKey } from '@/lib/gemini-key-pool.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_ADMIN_BODY_BYTES = 64 * 1024;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const rawBody = await readRequestTextWithByteLimit(req, MAX_ADMIN_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: rawBody.status === 413 ? 'Dữ liệu yêu cầu quá lớn.' : 'Dữ liệu JSON không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { label?: string; enabled?: boolean } | null = null;
    try {
      body = JSON.parse(rawBody.text);
    } catch {
      body = null;
    }
    const updated = await updateAiKey({
      id,
      label: body?.label,
      enabled: body?.enabled,
    });
    if (!updated) {
      return NextResponse.json(
        { error: 'Không tìm thấy Gemini Key.' },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { ok: true, key: toPublicAiKey(updated, 'database') },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể cập nhật Gemini Key.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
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
    return NextResponse.json({ ok: true }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể xóa Gemini Key.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
