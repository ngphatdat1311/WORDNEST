/**
 * Cloudflare Worker Private R2 Paid Asset & OTA Manifest Routes (`D3` / `MR-01` / `MR-03` / `W2A-S3`).
 *
 * - `GET/HEAD /public/assets/<relPath>`:
 *   Verifies Bearer JWT + active device + effective plan tier before streaming from Private R2 (`env.EXAM_ASSETS`).
 *   Supports HTTP Range 206 & 416, enforces `Cache-Control: private, no-store, max-age=0` & `Vary: Authorization`,
 *   and fails closed (`503`) if `env.EXAM_ASSETS` is unbound.
 * - `GET /public/ota/manifest`:
 *   Returns entitlement-filtered exam catalog metadata with ZERO `answerKeys`.
 */
import {
  AI_GENERATED_EXAM_SPECS,
  FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS,
} from '../../../src/lib/ai-generated-exams-meta.ts';
import { LOCAL_EXAM_CATALOG_MANIFEST } from '../../../src/lib/exam-catalog-version.ts';
import { MAX_PARTIAL_CHUNK_BYTES, parseHttpByteRange } from '../../../src/lib/http-range.ts';
import {
  authenticateBearerUser,
  authErrorResponse,
  jsonResponse,
  resolveEffectivePlanTierWorker,
} from './helpers.ts';
import type { AdminAuthResult, Env } from './types.ts';

const VALID_USER_PLAN_HEADERS = new Set(['free', 'self_study', 'pro', 'club', 'admin']);

const PRIVATE_ASSET_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  Vary: 'Authorization',
} as const;

const SAFE_ASSET_KEY_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,180}$/;
const PAID_MINI_LC_RE = /^audio\/mini-lc-[a-z0-9._-]+\.mp3$/i;
const ALLOWED_ASSET_PREFIXES = [
  'exams-latex/',
  'exam-audio/',
  'exams-transcripts/',
  'exam-images/',
  'exam-covers/',
  'audio/',
] as const;

const KNOWN_EXAM_IDS = AI_GENERATED_EXAM_SPECS.map((s) => s.id).sort((a, b) => b.length - a.length);

function sanitizeAssetKey(rawPath: string): string | null {
  let decoded = rawPath;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  const cleaned = decoded.trim().replace(/^\/+/, '').replace(/\\/g, '/');
  if (
    !cleaned ||
    cleaned.includes('\0') ||
    cleaned.includes('..') ||
    cleaned.includes('//') ||
    !SAFE_ASSET_KEY_RE.test(cleaned)
  ) {
    return null;
  }
  if (cleaned.startsWith('exam-explanations/')) {
    return null;
  }
  if (!ALLOWED_ASSET_PREFIXES.some((prefix) => cleaned.startsWith(prefix))) {
    return null;
  }
  return cleaned;
}

function getMimeType(key: string): string {
  const lower = key.toLowerCase();
  if (lower.endsWith('.tex')) return 'text/plain; charset=utf-8';
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return 'application/octet-stream';
}

function extractExamId(key: string): string | null {
  const slashIdx = key.indexOf('/');
  if (slashIdx <= 0) return null;
  const dir = key.slice(0, slashIdx);
  const fileName = key.slice(slashIdx + 1);
  const dotIdx = fileName.lastIndexOf('.');
  const baseName = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
  if (!baseName) return null;

  if (dir === 'exams-latex' || dir === 'exam-audio' || dir === 'exams-transcripts') {
    return baseName;
  }
  if (dir === 'exam-images') {
    for (const id of KNOWN_EXAM_IDS) {
      if (baseName === id || baseName.startsWith(`${id}-`)) {
        return id;
      }
    }
    return baseName.replace(/-q\d+$/i, '') || baseName;
  }
  return null;
}

function isAuthorizedForAsset(tier: string, key: string): boolean {
  if (key.startsWith('exam-covers/')) return true;
  if (tier !== 'free') return true;
  if (PAID_MINI_LC_RE.test(key)) return false;
  if (key.startsWith('audio/dictation-toeic-')) return true;
  const examId = extractExamId(key);
  if (!examId) return false;
  return FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(examId);
}

export async function handlePublicAssetRoutes(
  request: Request,
  url: URL,
  env: Env
): Promise<Response | null> {
  // 1. GET /public/ota/manifest — Entitlement-filtered metadata ONLY (ZERO answerKeys)
  if (url.pathname === '/public/ota/manifest') {
    if (request.method !== 'GET') {
      return jsonResponse({ error: 'Method Not Allowed' }, 405, PRIVATE_ASSET_HEADERS);
    }
    const auth = await authenticateBearerUser(request, env);
    if (!auth.ok) return authErrorResponse(auth);

    const tier = resolveEffectivePlanTierWorker(auth.user);
    const exams =
      tier === 'free'
        ? AI_GENERATED_EXAM_SPECS.filter((s) => FREE_OPERATIONAL_TOEIC_SAMPLE_EXAM_IDS.has(s.id))
        : AI_GENERATED_EXAM_SPECS;

    const assets: string[] = [];
    for (const spec of exams) {
      for (const u of [spec.latexUrl, spec.coverImageUrl, spec.transcriptSegmentsUrl]) {
        if (u && !u.startsWith('http') && !u.startsWith('/api/')) {
          assets.push(u.replace(/^\/+/, ''));
        }
      }
      if (spec.track === 'toeic_lr' && spec.skill === 'listening') {
        for (let q = 1; q <= 6; q++) {
          assets.push(`exam-images/${spec.id}-q${q}.jpg`);
        }
      }
    }

    return jsonResponse(
      {
        catalogVersion: LOCAL_EXAM_CATALOG_MANIFEST.catalogVersion,
        updatedAt: LOCAL_EXAM_CATALOG_MANIFEST.updatedAt,
        highlights: LOCAL_EXAM_CATALOG_MANIFEST.highlights,
        tier,
        exams,
        assets: Array.from(new Set(assets)).sort(),
      },
      200,
      PRIVATE_ASSET_HEADERS
    );
  }

  // 2. GET / HEAD /public/assets/<relPath> — Private R2 streaming with Range 206 & 416
  if (!url.pathname.startsWith('/public/assets/')) {
    return null;
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, PRIVATE_ASSET_HEADERS);
  }

  const auth = await authenticateBearerUser(request, env);
  if (!auth.ok) return authErrorResponse(auth);

  const rawKey = url.pathname.slice('/public/assets/'.length);
  const key = sanitizeAssetKey(rawKey);
  if (!key) {
    return jsonResponse({ error: 'Invalid asset path' }, 400, PRIVATE_ASSET_HEADERS);
  }

  const tier = resolveEffectivePlanTierWorker(auth.user);
  return streamPrivateR2Asset(request, key, tier, env);
}

async function streamPrivateR2Asset(
  request: Request,
  key: string,
  tier: string,
  env: Env
): Promise<Response> {
  if (!isAuthorizedForAsset(tier, key)) {
    return jsonResponse(
      {
        error: 'Tài nguyên đề thi này yêu cầu gói Tự Học trở lên.',
        code: 'PLAN_EXPIRED_RENEW_REQUIRED',
        requiredTier: 'self_study',
      },
      403,
      PRIVATE_ASSET_HEADERS
    );
  }

  if (!env.EXAM_ASSETS) {
    return jsonResponse(
      {
        error: 'Private R2 asset bucket is not configured.',
        code: 'R2_BUCKET_UNBOUND',
      },
      503,
      PRIVATE_ASSET_HEADERS
    );
  }

  const headObj = await env.EXAM_ASSETS.head(key);
  if (!headObj) {
    return jsonResponse({ error: 'Asset not found' }, 404, PRIVATE_ASSET_HEADERS);
  }

  const totalSize = headObj.size;
  const contentType = headObj.httpMetadata?.contentType || getMimeType(key);

  if (request.method === 'HEAD') {
    return new Response(null, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(totalSize),
        'Accept-Ranges': 'bytes',
        ...PRIVATE_ASSET_HEADERS,
      },
    });
  }

  const rangeHeader = request.headers.get('range');
  if (rangeHeader !== null) {
    const parsed = parseHttpByteRange(rangeHeader, totalSize, MAX_PARTIAL_CHUNK_BYTES);
    if (!parsed.ok) {
      return new Response(null, {
        status: 416,
        headers: {
          'Content-Range': parsed.contentRange,
          'Accept-Ranges': 'bytes',
          ...PRIVATE_ASSET_HEADERS,
        },
      });
    }

    const obj = await env.EXAM_ASSETS.get(key, {
      range: { offset: parsed.start, length: parsed.chunkLength },
    });
    if (!obj) {
      return jsonResponse({ error: 'Asset not found' }, 404, PRIVATE_ASSET_HEADERS);
    }

    return new Response(obj.body, {
      status: 206,
      headers: {
        'Content-Type': obj.httpMetadata?.contentType || contentType,
        'Content-Length': String(parsed.chunkLength),
        'Content-Range': parsed.contentRange,
        'Accept-Ranges': 'bytes',
        ...PRIVATE_ASSET_HEADERS,
      },
    });
  }

  const obj = await env.EXAM_ASSETS.get(key);
  if (!obj) {
    return jsonResponse({ error: 'Asset not found' }, 404, PRIVATE_ASSET_HEADERS);
  }

  return new Response(obj.body, {
    status: 200,
    headers: {
      'Content-Type': obj.httpMetadata?.contentType || contentType,
      'Content-Length': String(obj.size),
      'Accept-Ranges': 'bytes',
      ...PRIVATE_ASSET_HEADERS,
    },
  });
}

/**
 * Internal server-to-server Private R2 proxy (`GET/HEAD /api/assets/<relPath>`) for Vercel Direct D1 mode (SEC-05).
 * Authenticated strictly by `X-WordNest-Worker-Secret` (rejects `admin_bearer`) and enforces
 * `X-WordNest-User-Plan` entitlement header defense-in-depth before streaming from Private R2.
 */
export async function handleInternalAssetRoutes(
  request: Request,
  url: URL,
  env: Env,
  adminAuth: Extract<AdminAuthResult, { ok: true }>
): Promise<Response | null> {
  if (!url.pathname.startsWith('/api/assets/')) {
    return null;
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, PRIVATE_ASSET_HEADERS);
  }

  if (adminAuth.mode !== 'secret') {
    return jsonResponse(
      {
        error: 'Endpoint tài nguyên nội bộ chỉ chấp nhận xác thực máy chủ (X-WordNest-Worker-Secret).',
        code: 'ADMIN_SCOPE_DENIED',
      },
      403,
      PRIVATE_ASSET_HEADERS
    );
  }

  const rawKey = url.pathname.slice('/api/assets/'.length);
  const key = sanitizeAssetKey(rawKey);
  if (!key) {
    return jsonResponse({ error: 'Invalid asset path' }, 400, PRIVATE_ASSET_HEADERS);
  }

  const rawPlan = (request.headers.get('X-WordNest-User-Plan') || '').trim().toLowerCase();
  if (!VALID_USER_PLAN_HEADERS.has(rawPlan)) {
    return jsonResponse(
      {
        error: 'Thiếu hoặc sai header X-WordNest-User-Plan cho yêu cầu tải tài nguyên.',
        code: 'PLAN_HEADER_REQUIRED',
      },
      403,
      PRIVATE_ASSET_HEADERS
    );
  }

  return streamPrivateR2Asset(request, key, rawPlan, env);
}
