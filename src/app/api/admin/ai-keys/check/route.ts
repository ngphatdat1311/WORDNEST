import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import {
  listRawAiKeys,
  probeSingleGeminiKey,
  toPublicAiKey,
} from '@/lib/gemini-key-pool.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const auth = await requireAdminScope(req, 'sys_ops');
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const rawBody = await readRequestTextWithByteLimit(req, 16 * 1024);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: 'Dữ liệu yêu cầu quá lớn.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { id?: string } = {};
    try {
      const parsed = JSON.parse(rawBody.text || '{}');
      if (parsed && typeof parsed === 'object') body = parsed as { id?: string };
    } catch {
      body = {};
    }
    const { keys, source } = await listRawAiKeys(true);
    const targets = body?.id ? keys.filter((k) => k.id === body.id) : keys;
    const checked = await Promise.all(targets.map((k) => probeSingleGeminiKey(k)));
    const checkedById = new Map(checked.map((c) => [c.id, c]));
    const merged = keys.map((k) => toPublicAiKey(checkedById.get(k.id) || k, source));
    return NextResponse.json(
      {
        ok: true,
        checkedCount: checked.length,
        healthyCount: merged.filter((k) => k.enabled && k.lastStatus === 'ok').length,
        keys: merged,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: 'Lỗi kiểm tra trạng thái Gemini Key.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
