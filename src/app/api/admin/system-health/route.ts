import { NextRequest, NextResponse } from 'next/server';
import { ALL_ADMIN_SCOPES, hasAdminScope } from '@/lib/admin-rbac';
import { callD1WorkerJson, getD1EndpointUrl, getStorageMode } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { DRIVE_LIBRARY_EXAMS } from '@/lib/drive-exam-catalog';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '@/lib/exam-catalog-version';
import { isCommercialBuild, isExternalCopyrightedExamsEnabled } from '@/lib/feature-flags';
import { getSharedGeminiKeySummary } from '@/lib/gemini-key-pool.server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAdminScope(req, ALL_ADMIN_SCOPES);
  if (auth.errorResponse) return auth.errorResponse;

  const storageMode = getStorageMode();
  const d1Url = getD1EndpointUrl();
  let d1Status: { reachable: boolean; latencyMs: number | null; detail: string } = {
    reachable: false,
    latencyMs: null,
    detail: 'Đang chạy chế độ Local DB cục bộ',
  };
  let workerInternalHealth: {
    d1Ok: boolean;
    d1LatencyMs: number | null;
    privateR2Bound: boolean;
    payosConfigured: boolean;
    resendConfigured: boolean;
    lastCronRun: unknown;
  } | null = null;

  if (storageMode === 'cloudflare_d1' && d1Url) {
    const t0 = Date.now();
    try {
      const res = await fetch(`${d1Url}/health`, {
        cache: 'no-store',
        signal: AbortSignal.any([req.signal, AbortSignal.timeout(5000)]),
      });
      const latencyMs = Date.now() - t0;
      d1Status = {
        reachable: res.ok,
        latencyMs,
        detail: res.ok ? `Kết nối ổn định (${latencyMs}ms)` : `HTTP ${res.status}`,
      };
      if (res.ok && hasAdminScope(auth.user, ['sys_ops', 'owner'])) {
        const internal = await callD1WorkerJson<{
          d1Ok?: boolean;
          d1LatencyMs?: number;
          privateR2Bound?: boolean;
          payosConfigured?: boolean;
          resendConfigured?: boolean;
          lastCronRun?: unknown;
        }>('/api/admin/internal-health', { method: 'GET' }).catch(() => null);
        if (internal) {
          workerInternalHealth = {
            d1Ok: Boolean(internal.d1Ok),
            d1LatencyMs: typeof internal.d1LatencyMs === 'number' ? internal.d1LatencyMs : null,
            privateR2Bound: Boolean(internal.privateR2Bound),
            payosConfigured: Boolean(internal.payosConfigured),
            resendConfigured: Boolean(internal.resendConfigured),
            lastCronRun: internal.lastCronRun ?? null,
          };
        }
      }
    } catch (err) {
      d1Status = {
        reachable: false,
        latencyMs: Date.now() - t0,
        detail:
          err instanceof Error
            ? `Không kết nối được Worker (${err.name})`
            : 'Không kết nối được Worker',
      };
    }
  }

  const visibleExams = isExternalCopyrightedExamsEnabled()
    ? DRIVE_LIBRARY_EXAMS
    : DRIVE_LIBRARY_EXAMS.filter((e) => e.examOrigin === 'ai_generated');
  const totalExams = visibleExams.length;
  const keyedExams = visibleExams.filter((e) =>
    e.questions.some((q) => q.hasAnswerKey !== false && Boolean(q.correctAnswer))
  ).length;
  const latexExams = visibleExams.filter((e) => Boolean(e.latexUrl)).length;
  const audioExams = visibleExams.filter((e) => Boolean(e.audioUrl)).length;

  const aiSummary = await getSharedGeminiKeySummary();
  const mem = process.memoryUsage();
  const serverGeminiConfigured =
    aiSummary.enabled > 0 ||
    Boolean((process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEYS || '').trim());
  const d1Healthy =
    storageMode !== 'cloudflare_d1' ||
    (d1Status.reachable && (workerInternalHealth ? workerInternalHealth.d1Ok : true));
  const allGeminiKeysFailed = aiSummary.total > 0 && aiSummary.healthy === 0;

  const warnings: string[] = [];
  if (storageMode === 'cloudflare_d1' && !d1Status.reachable) {
    warnings.push('Không kết nối được Cloudflare D1 Worker (/health).');
  }
  if (workerInternalHealth && !workerInternalHealth.d1Ok) {
    warnings.push('Cơ sở dữ liệu Cloudflare D1 bên trong Worker đang báo lỗi.');
  }
  if (allGeminiKeysFailed) {
    warnings.push(
      `Toàn bộ ${aiSummary.total} khóa Gemini trong bể khóa đều đang không khả dụng (healthyKeys = 0).`
    );
  } else if (!serverGeminiConfigured) {
    warnings.push('Chưa cấu hình khóa Gemini phía máy chủ (Cô My sẽ không trả lời bằng khóa hệ thống).');
  }
  if (isCommercialBuild()) {
    if (storageMode !== 'cloudflare_d1') {
      warnings.push('Chế độ thương mại đang chạy Local DB thay vì Cloudflare D1.');
    }
    if (workerInternalHealth) {
      if (!workerInternalHealth.payosConfigured) {
        warnings.push('Chế độ thương mại thiếu cấu hình PayOS trên Cloudflare Worker.');
      }
      if (!workerInternalHealth.resendConfigured) {
        warnings.push('Chế độ thương mại thiếu cấu hình Resend email (OTP/biên lai) trên Cloudflare Worker.');
      }
      if (!workerInternalHealth.privateR2Bound) {
        warnings.push('Chế độ thương mại chưa gắn Private R2 bucket (EXAM_ASSETS) trên Cloudflare Worker.');
      }
    } else if (storageMode !== 'cloudflare_d1') {
      const hasLocalPayos = Boolean(
        (process.env.PAYOS_CLIENT_ID || '').trim() &&
          (process.env.PAYOS_API_KEY || '').trim() &&
          (process.env.PAYOS_CHECKSUM_KEY || '').trim()
      );
      if (!hasLocalPayos) {
        warnings.push('Chế độ thương mại thiếu cấu hình PayOS.');
      }
      if (!(process.env.RESEND_API_KEY || '').trim()) {
        warnings.push('Chế độ thương mại thiếu cấu hình Resend email.');
      }
    }
  }

  const isDegraded = !d1Healthy || allGeminiKeysFailed;
  const status = isDegraded ? 'degraded' : 'ok';
  return NextResponse.json(
    {
      ok: true,
      status,
      healthy: !isDegraded,
      warnings,
      checkedAt: new Date().toISOString(),
      storageMode,
      d1WorkerUrl: d1Url,
      d1Status,
      ...(workerInternalHealth ? { workerInternalHealth } : {}),
      ai: {
        serverGeminiConfigured,
        totalKeys: aiSummary.total,
        enabledKeys: aiSummary.enabled,
        healthyKeys: aiSummary.healthy,
      },
      catalog: {
        version: LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion,
        totalExams,
        keyedExams,
        unkeyedExams: totalExams - keyedExams,
        latexExams,
        audioExams,
      },
      runtime: {
        nodeVersion: process.version,
        uptimeSec: Math.round(process.uptime()),
        rssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
      },
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
}
