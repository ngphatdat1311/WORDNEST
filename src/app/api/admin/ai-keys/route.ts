import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth-session.server';
import {
  addAiKey,
  listRawAiKeys,
  probeSingleGeminiKey,
  toPublicAiKey,
} from '@/lib/gemini-key-pool.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { keys, source } = await listRawAiKeys(true);
    return NextResponse.json({
      ok: true,
      source,
      keys: keys.map((k) => toPublicAiKey(k, source)),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tải danh sách Gemini Key.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await req.json().catch(() => null)) as { label?: string; apiKey?: string } | null;
    if (!body?.apiKey) {
      return NextResponse.json({ error: 'Vui lòng nhập Gemini API Key.' }, { status: 400 });
    }
    const created = await addAiKey({
      label: body.label || 'Gemini Pro Key',
      apiKey: body.apiKey,
      actor: auth.user.username,
    });
    // Immediately probe the newly added key live so Admin sees its status right away!
    const probed = await probeSingleGeminiKey(created);
    return NextResponse.json({ ok: true, key: toPublicAiKey(probed, 'database') }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể thêm Gemini API Key.' },
      { status: 400 }
    );
  }
}
