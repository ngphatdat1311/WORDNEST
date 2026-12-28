import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import {
  listRawAiKeys,
  probeSingleGeminiKey,
  toPublicAiKey,
} from '@/lib/gemini-key-pool.server';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const auth = await requireAdminScope(req, 'sys_ops');
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await req.json().catch(() => ({}))) as { id?: string };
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
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi kiểm tra trạng thái Gemini Key.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
