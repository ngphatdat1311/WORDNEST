import { NextRequest, NextResponse } from 'next/server';
import { ALL_ADMIN_SCOPES, hasAdminScope } from '@/lib/admin-rbac';
import { callD1WorkerJson, getD1EndpointUrl, getStorageMode } from '@/lib/auth-db.server';
import { PRIVATE_NO_STORE_HEADERS, requireAdminScope } from '@/lib/auth-session.server';
import { DRIVE_LIBRARY_EXAMS } from '@/lib/drive-exam-catalog';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '@/lib/exam-catalog-version';
import { isExternalCopyrightedExamsEnabled } from '@/lib/feature-flags';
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
  const d1Healthy =
    storageMode !== 'cloudflare_d1' ||
    (d1Status.reachable && (workerInternalHealth ? workerInternalHealth.d1Ok : true));
  const status = d1Healthy ? 'ok' : 'degraded';
  return NextResponse.json(
    {
      ok: true,
      status,
      healthy: d1Healthy,
      checkedAt: new Date().toISOString(),
      storageMode,
      d1WorkerUrl: d1Url,
      d1Status,
      ...(workerInternalHealth ? { workerInternalHealth } : {}),
      ai: {
        serverGeminiConfigured:
          aiSummary.enabled > 0 ||
          Boolean((process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEYS || '').trim()),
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
