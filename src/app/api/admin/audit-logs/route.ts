import { NextRequest, NextResponse } from 'next/server';
import { dbGetAdminOverview } from '@/lib/auth-db.server';
import { callD1WorkerJson, getStorageMode } from '@/lib/auth/auth-storage.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

export interface AuditLogItem {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminScope(req, ['sys_ops', 'support', 'owner'], {
    auditDeniedAction: 'admin_audit_logs_read',
  });
  if (auth.errorResponse) return auth.errorResponse;

  const sp = req.nextUrl.searchParams;
  const rawLimit = Number(sp.get('limit') || '50');
  const rawOffset = Number(sp.get('offset') || '0');
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 50;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
  const q = (sp.get('q') || '').trim().toLowerCase().slice(0, 120);
  const actor = (sp.get('actor') || '').trim().toLowerCase().slice(0, 80);
  const action = (sp.get('action') || '').trim().toLowerCase().slice(0, 80);
  const resultFilter = (sp.get('result') || '').trim().toLowerCase();

  try {
    if (getStorageMode() === 'cloudflare_d1') {
      const qs = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
        ...(q ? { q } : {}),
        ...(actor ? { actor } : {}),
        ...(action ? { action } : {}),
        ...(resultFilter ? { result: resultFilter } : {}),
      });
      const data = await callD1WorkerJson<{
        ok: boolean;
        logs: AuditLogItem[];
        total: number;
        limit: number;
        offset: number;
        hasMore: boolean;
      }>(`/api/admin/audit-logs?${qs.toString()}`, { method: 'GET' });
      return NextResponse.json(data, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    const overview = await dbGetAdminOverview();
    const allLogs: AuditLogItem[] = (overview.auditLogs || []).map((entry) => ({
      id: entry.id,
      at: entry.createdAt,
      actor: entry.actor,
      action: entry.action,
      target: entry.target || '',
      detail: entry.detail || '',
    }));
    const filtered = allLogs.filter((entry) => {
      if (actor && entry.actor.toLowerCase() !== actor) return false;
      if (action && entry.action.toLowerCase() !== action) return false;
      if (resultFilter === 'ok' && !entry.detail.toLowerCase().startsWith('[ok]')) return false;
      if (
        resultFilter === 'denied' &&
        !entry.detail.toLowerCase().startsWith('[denied]') &&
        entry.action.toLowerCase() !== 'admin_scope_denied'
      ) {
        return false;
      }
      if (resultFilter === 'failed' && !entry.detail.toLowerCase().startsWith('[failed]')) {
        return false;
      }
      if (q) {
        const hay = `${entry.actor} ${entry.action} ${entry.target} ${entry.detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const page = filtered.slice(offset, offset + limit);
    return NextResponse.json(
      {
        ok: true,
        logs: page,
        total: filtered.length,
        limit,
        offset,
        hasMore: offset + page.length < filtered.length,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('[GET /api/admin/audit-logs]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { error: 'Không thể tải nhật ký kiểm toán lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
