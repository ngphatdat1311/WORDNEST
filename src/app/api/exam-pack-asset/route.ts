import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import {
  AI_GENERATED_EXAM_SPECS,
  FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS,
  getExclusiveWordNestAssetSet,
} from '@/lib/ai-generated-exams-meta';
import { API_RATE_LIMITS, checkApiRateLimit } from '@/lib/api-rate-limit.server';
import { getD1Config } from '@/lib/auth/auth-storage.server';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  resolveOtaLocalFilePath,
  resolveServerDataAssetFilePath,
  sanitizeOtaRelPath,
} from '@/lib/exam-ota-store.server';
import {
  isExternalCopyrightedExamsEnabled,
  isWordNestExclusiveAssetPath,
} from '@/lib/feature-flags';
import { MAX_PARTIAL_CHUNK_BYTES, parseHttpByteRange } from '@/lib/http-range';
import { canAccessExam, resolveEffectivePlanTier, type EffectivePlanTier } from '@/lib/plan-entitlements';

export const runtime = 'nodejs';
export const maxDuration = 30;

const EXCLUSIVE_WORDNEST_ASSETS = getExclusiveWordNestAssetSet();
const KNOWN_EXCLUSIVE_EXAM_IDS = AI_GENERATED_EXAM_SPECS.map((s) => s.id).sort(
  (a, b) => b.length - a.length
);
const PAID_MINI_LC_REL_RE = /^audio\/mini-lc-[a-z0-9._-]+\.mp3$/i;

const PRIVATE_ASSET_HEADERS = {
  ...PRIVATE_NO_STORE_HEADERS,
  Vary: 'Cookie, Authorization',
} as const;

function getWorkerBaseUrl(): string {
  return (
    process.env.WORDNEST_CLOUD_URL ||
    process.env.WORDNEST_D1_WORKER_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
}

function extractExamIdFromAssetRelPath(safeRel: string): string | null {
  const slashIdx = safeRel.indexOf('/');
  if (slashIdx <= 0) return null;
  const dir = safeRel.slice(0, slashIdx);
  const baseName = path.basename(safeRel, path.extname(safeRel));
  if (!baseName) return null;

  if (dir === 'exams-latex' || dir === 'exam-audio' || dir === 'exams-transcripts') {
    return baseName;
  }

  if (dir === 'exam-images') {
    for (const id of KNOWN_EXCLUSIVE_EXAM_IDS) {
      if (baseName === id || baseName.startsWith(`${id}-`)) {
        return id;
      }
    }
    const stripped = baseName.replace(/-q\d+$/i, '');
    return stripped || baseName;
  }

  return baseName;
}

function getMimeType(relPath: string): string {
  const ext = path.extname(relPath).toLowerCase();
  if (ext === '.tex') return 'text/plain; charset=utf-8';
  if (ext === '.json') return 'application/json; charset=utf-8';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.mp3') return 'audio/mpeg';
  if (ext === '.pdf') return 'application/pdf';
  return 'application/octet-stream';
}

async function statRegularFile(filePath: string): Promise<fs.Stats | null> {
  try {
    const stat = await fs.promises.stat(filePath);
    return stat.isFile() ? stat : null;
  } catch {
    return null;
  }
}

/**
 * Rewrites embedded `\includegraphics{/exam-images/...}` inside paid `.tex` files
 * to route through `/api/exam-pack-asset?path=...` without probing `public/` via NFT-traced globs.
 */
function rewriteTexImagePaths(tex: string, isFreeSample: boolean): string {
  if (isFreeSample) return tex;
  const regex = /(\\includegraphics(?:\[[^\]]*\])?\{)([^}]+)(\})/g;
  return tex.replace(regex, (full, pre: string, src: string, post: string) => {
    const clean = sanitizeOtaRelPath(src);
    if (!clean) return full;
    if (clean.startsWith('exam-images/toeic-ai-450-t1-lc-q')) return full;
    const safeQueryPath = clean
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `${pre}/api/exam-pack-asset?path=${safeQueryPath}${post}`;
  });
}

function createNodeFileWebStream(
  filePath: string,
  options?: { start?: number; end?: number }
): ReadableStream<Uint8Array> {
  const nodeStream = fs.createReadStream(filePath, options);
  let closed = false;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on('data', (chunk: string | Buffer) => {
        if (closed) return;
        const bytes =
          typeof chunk === 'string'
            ? new TextEncoder().encode(chunk)
            : new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
        try {
          controller.enqueue(bytes);
          if (controller.desiredSize !== null && controller.desiredSize <= 0) {
            nodeStream.pause();
          }
        } catch {
          closed = true;
          nodeStream.destroy();
        }
      });

      nodeStream.once('end', () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // Ignore if already closed or cancelled
        }
      });

      nodeStream.once('error', (err) => {
        if (closed) return;
        closed = true;
        try {
          controller.error(err);
        } catch {
          // Ignore if already closed or cancelled
        }
      });
    },
    pull() {
      if (!closed && nodeStream.isPaused()) {
        nodeStream.resume();
      }
    },
    cancel() {
      closed = true;
      nodeStream.destroy();
    },
  });
}

async function serveLocalFileWithRange(
  req: NextRequest,
  filePath: string,
  stat: fs.Stats,
  relPath: string,
  isPublicCover: boolean,
  isFreeSample: boolean,
  method: 'GET' | 'HEAD'
): Promise<NextResponse> {
  const total = stat.size;
  const contentType = getMimeType(relPath);
  const baseHeaders: Record<string, string> = isPublicCover
    ? {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600',
      }
    : {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        ...PRIVATE_ASSET_HEADERS,
      };

  if (relPath.endsWith('.tex')) {
    const rawTex = await fs.promises.readFile(filePath, 'utf8');
    const tex = rewriteTexImagePaths(rawTex, isFreeSample);
    const byteLength = Buffer.byteLength(tex, 'utf8');
    return new NextResponse(method === 'HEAD' ? null : tex, {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Length': String(byteLength),
      },
    });
  }

  if (method === 'HEAD') {
    return new NextResponse(null, {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Length': String(total),
      },
    });
  }

  const rangeHeader = req.headers.get('range');
  if (rangeHeader !== null) {
    const parsed = parseHttpByteRange(rangeHeader, total, MAX_PARTIAL_CHUNK_BYTES);
    if (!parsed.ok) {
      return new NextResponse(null, {
        status: 416,
        headers: {
          'Content-Range': parsed.contentRange,
          'Accept-Ranges': 'bytes',
          ...(isPublicCover ? { 'Cache-Control': 'public, max-age=3600' } : PRIVATE_ASSET_HEADERS),
        },
      });
    }

    const stream = createNodeFileWebStream(filePath, {
      start: parsed.start,
      end: parsed.end,
    });

    return new NextResponse(stream, {
      status: 206,
      headers: {
        ...baseHeaders,
        'Content-Length': String(parsed.chunkLength),
        'Content-Range': parsed.contentRange,
      },
    });
  }

  if (total === 0) {
    return new NextResponse(null, {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Length': '0',
      },
    });
  }

  const stream = createNodeFileWebStream(filePath);
  return new NextResponse(stream, {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(total),
    },
  });
}

function toHeadCompatibleError(res: NextResponse, method: 'GET' | 'HEAD'): NextResponse {
  if (method !== 'HEAD') return res;
  return new NextResponse(null, { status: res.status, headers: res.headers });
}

function resolvePublicFileSafe(safeRel: string): string | null {
  // Construct root dynamically so `@vercel/nft` does not glob all files under `public/`
  const publicDirName = 'public';
  const publicRoot = path.resolve(process.cwd(), publicDirName);
  const candidate = path.resolve(publicRoot, safeRel);
  if (!candidate.startsWith(publicRoot + path.sep)) return null;
  return candidate;
}

async function handleExamPackAssetRequest(
  req: NextRequest,
  method: 'GET' | 'HEAD'
): Promise<NextResponse> {
  const rawPath = req.nextUrl.searchParams.get('path') || '';
  const safeRel = sanitizeOtaRelPath(rawPath);
  if (!safeRel) {
    return toHeadCompatibleError(
      NextResponse.json({ error: 'Invalid asset path' }, { status: 400, headers: PRIVATE_ASSET_HEADERS }),
      method
    );
  }

  // Explanation banks are server-only and served exclusively via `/api/exam-explanations`
  if (safeRel.startsWith('exam-explanations/')) {
    return toHeadCompatibleError(
      NextResponse.json({ error: 'Asset not found' }, { status: 404, headers: PRIVATE_ASSET_HEADERS }),
      method
    );
  }

  const isPaidMiniLc = PAID_MINI_LC_REL_RE.test(safeRel);
  const isFreeDictationAudio = /^audio\/dictation-toeic-[a-z0-9._-]+\.mp3$/i.test(safeRel);
  if (
    !isPaidMiniLc &&
    !isFreeDictationAudio &&
    !isExternalCopyrightedExamsEnabled() &&
    !EXCLUSIVE_WORDNEST_ASSETS.has(safeRel) &&
    !isWordNestExclusiveAssetPath(safeRel)
  ) {
    return toHeadCompatibleError(
      NextResponse.json({ error: 'Asset not found' }, { status: 404, headers: PRIVATE_ASSET_HEADERS }),
      method
    );
  }

  // Library cover images (`exam-covers/*`) remain public for catalog cards;
  // all actual exam assets require authentication and plan entitlement check.
  const isPublicCover = safeRel.startsWith('exam-covers/');
  const examId = isPaidMiniLc || isFreeDictationAudio ? null : extractExamIdFromAssetRelPath(safeRel);
  const isFreeSample = Boolean(
    isFreeDictationAudio || (examId && FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(examId))
  );

  let authUserId: string | null = null;
  let bearerToken: string | undefined;
  let effectiveTier: EffectivePlanTier = 'free';

  if (!isPublicCover) {
    const auth = await requireAuthenticatedUser(req);
    if (auth.errorResponse) {
      return toHeadCompatibleError(auth.errorResponse, method);
    }
    authUserId = auth.user.id;
    bearerToken = auth.sessionToken;

    const rl = checkApiRateLimit(API_RATE_LIMITS.examPackAssetRead, auth.user.id);
    if (!rl.allowed) {
      return toHeadCompatibleError(
        NextResponse.json(
          { error: `Bạn tải tài nguyên quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.` },
          {
            status: 429,
            headers: {
              ...PRIVATE_ASSET_HEADERS,
              'Retry-After': String(rl.retryAfterSec),
            },
          }
        ),
        method
      );
    }

    const tier = resolveEffectivePlanTier(auth.user);
    effectiveTier = tier;
    if (isPaidMiniLc) {
      if (tier === 'free') {
        return toHeadCompatibleError(
          NextResponse.json(
            {
              error: 'Audio Mini-Listening yêu cầu gói Tự Học trở lên.',
              requiredTier: 'self_study',
              upgradeUrl: '/bang-gia',
            },
            { status: 403, headers: PRIVATE_ASSET_HEADERS }
          ),
          method
        );
      }
    } else if (examId) {
      const access = canAccessExam(tier, examId);
      const isNonOperationalFreeEntry = tier === 'free' && !isFreeSample;
      if (!access.allowed || isNonOperationalFreeEntry) {
        return toHeadCompatibleError(
          NextResponse.json(
            {
              error: access.reasonVi || 'Bộ đề này yêu cầu gói Tự Học trở lên.',
              requiredTier: access.requiredTier || 'self_study',
              upgradeUrl: '/bang-gia',
            },
            { status: 403, headers: PRIVATE_ASSET_HEADERS }
          ),
          method
        );
      }
    }
  }

  // 1. Prefer per-user locally synced Desktop OTA file (`users/<uidHash>/exam-packs/files/...`)
  if (authUserId) {
    const userOtaFile = resolveOtaLocalFilePath(safeRel, authUserId);
    if (userOtaFile) {
      const stat = await statRegularFile(userOtaFile);
      if (stat) {
        return serveLocalFileWithRange(req, userOtaFile, stat, safeRel, isPublicCover, isFreeSample, method);
      }
    }
  }

  // 2. Local server-only paid exam assets (`src/server-data/exam-assets/...`)
  const serverDataFile = resolveServerDataAssetFilePath(safeRel);
  if (serverDataFile) {
    const stat = await statRegularFile(serverDataFile);
    if (stat) {
      return serveLocalFileWithRange(req, serverDataFile, stat, safeRel, isPublicCover, isFreeSample, method);
    }
  }

  // 3. Public covers or operational free TOEIC sample files bundled in `public/`
  if (isPublicCover || isFreeSample) {
    const publicFile = resolvePublicFileSafe(safeRel);
    if (publicFile) {
      const stat = await statRegularFile(publicFile);
      if (stat) {
        return serveLocalFileWithRange(req, publicFile, stat, safeRel, isPublicCover, isFreeSample, method);
      }
    }
  }

  // 4. Authenticated Cloudflare Worker Private R2 stream (NO public GitHub Release fallback for paid assets!)
  // - Web Direct D1 mode (SEC-05): authenticate server-to-server via `GET ${d1Config.url}/api/assets/${safeRel}`
  //   with `X-WordNest-Worker-Secret` + `X-WordNest-User-Plan` (never forwarding Vercel user session token).
  // - Desktop Cloud Gateway mode: keep `GET ${workerUrl}/public/assets/${safeRel}` with Bearer token untouched.
  const d1Config = getD1Config();
  const workerUrl = getWorkerBaseUrl();
  const useInternalDirectProxy = Boolean(!isPublicCover && d1Config);
  const useCloudGatewayProxy = Boolean(!isPublicCover && !d1Config && workerUrl && bearerToken);

  if (useInternalDirectProxy || useCloudGatewayProxy) {
    try {
      const upstreamUrl = useInternalDirectProxy
        ? `${d1Config!.url}/api/assets/${safeRel}`
        : `${workerUrl}/public/assets/${safeRel}`;
      const upstreamHeaders: Record<string, string> = useInternalDirectProxy
        ? {
            'X-WordNest-Worker-Secret': d1Config!.secret,
            'X-WordNest-User-Plan': effectiveTier,
            'User-Agent': 'WordNest-AssetProxy/3.2',
          }
        : {
            Authorization: `Bearer ${bearerToken}`,
            'User-Agent': 'WordNest-AssetProxy/3.2',
          };
      const range = method === 'GET' ? req.headers.get('range') : null;
      if (range) upstreamHeaders['Range'] = range;

      const upstream = await fetch(upstreamUrl, {
        method,
        headers: upstreamHeaders,
        redirect: 'manual',
        signal: AbortSignal.any([req.signal, AbortSignal.timeout(25_000)]),
      });

      if (upstream.status === 416) {
        const headers = new Headers(PRIVATE_ASSET_HEADERS);
        headers.set('Accept-Ranges', 'bytes');
        const cr = upstream.headers.get('content-range');
        if (cr) headers.set('Content-Range', cr);
        return new NextResponse(null, { status: 416, headers });
      }

      if (upstream.status === 401 || upstream.status === 403) {
        await upstream.body?.cancel().catch(() => {});
        return toHeadCompatibleError(
          NextResponse.json(
            { error: 'Không có quyền truy cập tài nguyên đề thi này.' },
            { status: upstream.status, headers: PRIVATE_ASSET_HEADERS }
          ),
          method
        );
      }

      if (upstream.status === 429 || upstream.status >= 500) {
        await upstream.body?.cancel().catch(() => {});
        return toHeadCompatibleError(
          NextResponse.json(
            {
              error:
                upstream.status === 429
                  ? 'Bạn tải tài nguyên đề thi quá nhanh. Vui lòng thử lại sau vài giây.'
                  : 'Kho tài nguyên đề thi đang tạm gián đoạn. Vui lòng thử lại sau giây lát.',
            },
            { status: upstream.status === 429 ? 429 : 503, headers: PRIVATE_ASSET_HEADERS }
          ),
          method
        );
      }

      if (upstream.ok || upstream.status === 206) {
        const respHeaders = new Headers(PRIVATE_ASSET_HEADERS);
        respHeaders.set('Content-Type', upstream.headers.get('content-type') || getMimeType(safeRel));
        respHeaders.set('Accept-Ranges', 'bytes');
        for (const h of ['content-length', 'content-range']) {
          const val = upstream.headers.get(h);
          if (val) respHeaders.set(h, val);
        }

        if (method === 'HEAD') {
          await upstream.body?.cancel().catch(() => {});
          return new NextResponse(null, { status: 200, headers: respHeaders });
        }

        if (safeRel.endsWith('.tex')) {
          const rawTex = await upstream.text();
          const rewritten = rewriteTexImagePaths(rawTex, isFreeSample);
          respHeaders.set('Content-Length', String(Buffer.byteLength(rewritten, 'utf8')));
          return new NextResponse(rewritten, { status: 200, headers: respHeaders });
        }

        return new NextResponse(upstream.body, {
          status: upstream.status,
          headers: respHeaders,
        });
      }

      await upstream.body?.cancel().catch(() => {});
    } catch {
      return toHeadCompatibleError(
        NextResponse.json(
          { error: 'Failed to stream private exam asset' },
          { status: 502, headers: PRIVATE_ASSET_HEADERS }
        ),
        method
      );
    }
  }

  return toHeadCompatibleError(
    NextResponse.json({ error: 'Asset not found' }, { status: 404, headers: PRIVATE_ASSET_HEADERS }),
    method
  );
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handleExamPackAssetRequest(req, 'GET');
}

export async function HEAD(req: NextRequest): Promise<NextResponse> {
  return handleExamPackAssetRequest(req, 'HEAD');
}
