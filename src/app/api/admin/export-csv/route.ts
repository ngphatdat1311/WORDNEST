import { NextRequest, NextResponse } from 'next/server';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { buildAdminCommercialDashboard } from '@/lib/admin-commercial.server';
import { formatAdminAuditDetail, type AdminScope } from '@/lib/admin-rbac';
import { dbGetAdminOverview, dbListUsers, dbRecordAuditEvent } from '@/lib/auth-db.server';
import { callD1WorkerJson, getStorageMode } from '@/lib/auth/auth-storage.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';

export const runtime = 'nodejs';

type ExportResource = 'users' | 'orders' | 'audit_logs' | 'coupons' | 'waitlist' | 'feedback';

const RESOURCE_SCOPES: Record<ExportResource, readonly AdminScope[]> = {
  users: ['support', 'billing_ops', 'owner'],
  orders: ['billing_ops'],
  coupons: ['billing_ops'],
  waitlist: ['billing_ops'],
  feedback: ['content_ops'],
  audit_logs: ['sys_ops', 'owner'],
};

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and applies RFC-4180 CSV quoting.
 */
export function serializeSafeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const trimmedLead = raw.replace(/^[\x00-\x20]+/, '');
  const safe = /^[\t\r\n]/.test(raw) || /^[=+\-@]/.test(trimmedLead) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildSafeCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(serializeSafeCsvCell).join(','),
    ...rows.map((row) => row.map(serializeSafeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  // Security (ADM-003): Authenticate Admin BEFORE validating ?resource= to prevent unauthenticated enumeration
  const baseAuth = await requireAdminScope(req, ['owner', 'sys_ops', 'support', 'billing_ops', 'content_ops', 'class_ops']);
  if (baseAuth.errorResponse) return baseAuth.errorResponse;

  const rawResource = (req.nextUrl.searchParams.get('resource') || '').trim().toLowerCase();
  if (!Object.hasOwn(RESOURCE_SCOPES, rawResource)) {
    return NextResponse.json(
      { error: 'Tài nguyên xuất CSV không hợp lệ (hỗ trợ: users, orders, audit_logs, coupons, waitlist, feedback).' },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  const resource = rawResource as ExportResource;
  const auth = await requireAdminScope(req, RESOURCE_SCOPES[resource], {
    auditDeniedAction: `admin_csv_export_${resource}`,
  });
  if (auth.errorResponse) return auth.errorResponse;
  const rl = checkApiRateLimit(API_RATE_LIMITS.adminExport, auth.user.id);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Bạn xuất CSV quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
      {
        status: 429,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          'Retry-After': String(rl.retryAfterSec),
        },
      }
    );
  }

  try {
    let csv = '';
    let rowCount = 0;

    if (resource === 'users') {
      const users = await dbListUsers(true);
      rowCount = users.length;
      csv = buildSafeCsv(
        ['ID', 'Username', 'DisplayName', 'Email', 'Role', 'PlanTier', 'PlanExpiresAt', 'Disabled', 'CreatedAt', 'LastLoginAt'],
        users.map((u) => [
          u.id,
          u.username,
          u.displayName,
          u.email || '',
          u.role,
          u.planTier || 'free',
          u.planExpiresAt || '',
          u.disabled ? 'locked' : 'active',
          u.createdAt,
          u.lastLoginAt || '',
        ])
      );
    } else if (resource === 'audit_logs') {
      let logs: Array<{ id: string; at: string; actor: string; action: string; target: string; detail: string }> = [];
      if (getStorageMode() === 'cloudflare_d1') {
        const res = await callD1WorkerJson<{ logs?: typeof logs }>('/api/admin/audit-logs?limit=200&offset=0', {
          method: 'GET',
        });
        logs = res.logs || [];
      } else {
        const ov = await dbGetAdminOverview();
        logs = (ov.auditLogs || []).map((entry) => ({
          id: entry.id,
          at: entry.createdAt,
          actor: entry.actor,
          action: entry.action,
          target: entry.target || '',
          detail: entry.detail || '',
        }));
      }
      rowCount = logs.length;
      csv = buildSafeCsv(
        ['ID', 'Timestamp', 'Actor', 'Action', 'Target', 'Detail'],
        logs.map((l) => [l.id, l.at, l.actor, l.action, l.target, l.detail])
      );
    } else {
      const dash = await buildAdminCommercialDashboard(Date.now(), {
        includeBilling: resource === 'orders' || resource === 'coupons' || resource === 'waitlist',
        includeContent: resource === 'feedback',
      });
      if (resource === 'orders') {
        const orders = dash.orders || [];
        rowCount = orders.length;
        csv = buildSafeCsv(
          ['OrderCode', 'UserID', 'PlanTier', 'DurationDays', 'FinalAmountVND', 'Status', 'Provider', 'CreatedAt', 'PaidAt'],
          orders.map((o) => [
            o.orderCode,
            o.userId,
            o.planTier,
            o.durationDays,
            o.finalAmountVnd,
            o.status,
            o.paymentProvider,
            o.createdAt,
            o.paidAt || '',
          ])
        );
      } else if (resource === 'coupons') {
        const coupons = dash.coupons || [];
        rowCount = coupons.length;
        csv = buildSafeCsv(
          ['Code', 'Kind', 'GrantPlanTier', 'DiscountValue', 'MaxUses', 'UsedCount', 'Active', 'ExpiresAt', 'CreatedAt'],
          coupons.map((c) => [
            c.code,
            c.kind,
            c.grantPlanTier || '',
            c.discountValue ?? '',
            c.maxUses,
            c.usedCount,
            c.active ? 'active' : 'inactive',
            c.expiresAt || '',
            c.createdAt,
          ])
        );
      } else if (resource === 'waitlist') {
        const list = dash.waitlist || [];
        rowCount = list.length;
        csv = buildSafeCsv(
          ['ID', 'Email', 'FullName', 'TargetTrack', 'Source', 'CreatedAt'],
          list.map((w) => [w.id, w.email, w.fullName || '', w.targetTrack || '', w.source || '', w.createdAt])
        );
      } else {
        const fb = dash.feedback || [];
        rowCount = fb.length;
        csv = buildSafeCsv(
          ['ID', 'ExamID', 'QuestionNumber', 'Reason', 'Status', 'Note', 'CreatedAt'],
          fb.map((f) => [f.id, f.examId, f.questionNumber, f.reason, f.status, f.note, f.createdAt])
        );
      }
    }

    await dbRecordAuditEvent({
      actor: auth.user.username,
      action: 'admin_csv_export',
      target: resource,
      detail: formatAdminAuditDetail({
        result: 'ok',
        summary: `Xuất CSV ${resource} (${rowCount} dòng)`,
      }),
    }).catch(() => {});

    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="wordnest-${resource}-${stamp}.csv"`,
      },
    });
  } catch (err) {
    console.error('[GET /api/admin/export-csv]', err instanceof Error ? err.name : 'UnknownError');
    return NextResponse.json(
      { error: 'Không thể xuất file CSV lúc này.' },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
