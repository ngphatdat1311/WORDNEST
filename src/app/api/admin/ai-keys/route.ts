import { NextRequest, NextResponse } from 'next/server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminUser } from '@/lib/auth-session.server';
import {
  addAiKey,
  listRawAiKeys,
  probeSingleGeminiKey,
  toPublicAiKey,
} from '@/lib/gemini-key-pool.server';
import { readRequestTextWithByteLimit } from '@/lib/server-cache';

export const runtime = 'nodejs';
const MAX_ADMIN_BODY_BYTES = 64 * 1024;

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { keys, source } = await listRawAiKeys(true);
    return NextResponse.json(
      {
        ok: true,
        source,
        keys: keys.map((k) => toPublicAiKey(k, source)),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể tải danh sách Gemini Key.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const rawBody = await readRequestTextWithByteLimit(req, MAX_ADMIN_BODY_BYTES);
    if (!rawBody.ok) {
      return NextResponse.json(
        { error: rawBody.status === 413 ? 'Dữ liệu yêu cầu quá lớn.' : 'Dữ liệu JSON không hợp lệ.' },
        { status: rawBody.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    let body: { label?: string; apiKey?: string } | null = null;
    try {
      body = JSON.parse(rawBody.text);
    } catch {
      body = null;
    }
    if (!body?.apiKey) {
      return NextResponse.json(
        { error: 'Vui lòng nhập Gemini API Key.' },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const created = await addAiKey({
      label: body.label || 'Gemini Pro Key',
      apiKey: body.apiKey,
      actor: auth.user.username,
    });
    // Immediately probe the newly added key live so Admin sees its status right away!
    const probed = await probeSingleGeminiKey(created);
    return NextResponse.json(
      { ok: true, key: toPublicAiKey(probed, 'database') },
      { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Không thể thêm Gemini API Key.' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
