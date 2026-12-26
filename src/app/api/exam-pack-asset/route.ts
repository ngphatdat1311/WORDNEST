import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { AI_GENERATED_EXAM_SPECS, getExclusiveWordNestAssetSet } from '@/lib/ai-generated-exams';
import { PRIVATE_NO_STORE_HEADERS, requireAuthenticatedUser } from '@/lib/auth-session.server';
import {
  getRemoteReleaseAssetUrl,
  resolveOtaLocalFilePath,
  sanitizeOtaRelPath,
} from '@/lib/exam-ota-store.server';
import {
  isExternalCopyrightedExamsEnabled,
  isWordNestExclusiveAssetPath,
} from '@/lib/feature-flags';
import { MAX_PARTIAL_CHUNK_BYTES, parseHttpByteRange } from '@/lib/http-range';
import { canAccessExam, resolveEffectivePlanTier } from '@/lib/plan-entitlements';

export const runtime = 'nodejs';
export const maxDuration = 30;

const EXCLUSIVE_WORDNEST_ASSETS = getExclusiveWordNestAssetSet();
const KNOWN_EXCLUSIVE_EXAM_IDS = AI_GENERATED_EXAM_SPECS.map((s) => s.id).sort(
  (a, b) => b.length - a.length
);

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
    const stat = await fs.promises.stat(/*turbopackIgnore: true*/ filePath);
    return stat.isFile() ? stat : null;
  } catch {
    return null;
  }
}

async function rewriteTexImagePaths(tex: string): Promise<string> {
  const regex = /(\\includegraphics(?:\[[^\]]*\])?\{)([^}]+)(\})/g;
  const matches = Array.from(tex.matchAll(regex));
  if (matches.length === 0) return tex;

  const publicRoot = path.resolve(process.cwd(), 'public');
  const replacements = await Promise.all(
    matches.map(async (m) => {
      const [full, pre, src, post] = m;
      const clean = sanitizeOtaRelPath(src);
      if (!clean) return full;
      const candidate = path.resolve(publicRoot, clean);
      if (candidate.startsWith(publicRoot + path.sep) && (await statRegularFile(candidate))) {
        return full;
      }
      return `${pre}/api/exam-pack-asset?path=${encodeURIComponent(clean)}${post}`;
    })
  );

  let out = '';
  let lastIndex = 0;
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const idx = m.index ?? 0;
    out += tex.slice(lastIndex, idx) + replacements[i];
    lastIndex = idx + m[0].length;
  }
  out += tex.slice(lastIndex);
  return out;
}

function createNodeFileWebStream(
  filePath: string,
  options?: { start?: number; end?: number }
): ReadableStream<Uint8Array> {
  const nodeStream = fs.createReadStream(/*turbopackIgnore: true*/ filePath, options);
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
  isPublicAsset: boolean,
  method: 'GET' | 'HEAD'
): Promise<NextResponse> {
  const total = stat.size;
  const contentType = getMimeType(relPath);
  const cacheControl = isPublicAsset ? 'public, max-age=3600' : 'private, max-age=300';

  // Rewrite embedded \includegraphics{/exam-images/...} in OTA .tex to /api/exam-pack-asset when not in public/
  if (relPath.endsWith('.tex')) {
    const rawTex = await fs.promises.readFile(/*turbopackIgnore: true*/ filePath, 'utf8');
    const tex = await rewriteTexImagePaths(rawTex);
    const byteLength = Buffer.byteLength(tex, 'utf8');
    const texHeaders = {
      'Content-Type': contentType,
      'Content-Length': String(byteLength),
      'Accept-Ranges': 'bytes',
      'Cache-Control': isPublicAsset ? 'public, max-age=300' : 'private, no-store, max-age=0',
    };
    return new NextResponse(method === 'HEAD' ? null : tex, {
      status: 200,
      headers: texHeaders,
    });
  }

  if (method === 'HEAD') {
    return new NextResponse(null, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes',
        'Cache-Control': cacheControl,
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
          'Cache-Control': cacheControl,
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
        'Content-Type': contentType,
        'Content-Length': String(parsed.chunkLength),
        'Content-Range': parsed.contentRange,
        'Accept-Ranges': 'bytes',
        'Cache-Control': cacheControl,
      },
    });
  }

  if (total === 0) {
    return new NextResponse(null, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': '0',
        'Accept-Ranges': 'bytes',
        'Cache-Control': cacheControl,
      },
    });
  }

  const stream = createNodeFileWebStream(filePath);
  return new NextResponse(stream, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(total),
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheControl,
    },
  });
}

function toHeadCompatibleError(res: NextResponse, method: 'GET' | 'HEAD'): NextResponse {
  if (method !== 'HEAD') return res;
  return new NextResponse(null, { status: res.status, headers: res.headers });
}

async function handleExamPackAssetRequest(
  req: NextRequest,
  method: 'GET' | 'HEAD'
): Promise<NextResponse> {
  const rawPath = req.nextUrl.searchParams.get('path') || '';
  const safeRel = sanitizeOtaRelPath(rawPath);
  if (!safeRel) {
    return toHeadCompatibleError(
      NextResponse.json({ error: 'Invalid asset path' }, { status: 400 }),
      method
    );
  }

  // Explanation banks are server-only and served exclusively via `/api/exam-explanations`
  if (safeRel.startsWith('exam-explanations/')) {
    return toHeadCompatibleError(
      NextResponse.json({ error: 'Asset not found' }, { status: 404 }),
      method
    );
  }

  if (
    !isExternalCopyrightedExamsEnabled() &&
    !EXCLUSIVE_WORDNEST_ASSETS.has(safeRel) &&
    !isWordNestExclusiveAssetPath(safeRel)
  ) {
    return toHeadCompatibleError(
      NextResponse.json({ error: 'Asset not found' }, { status: 404 }),
      method
    );
  }

  // Library cover images (`exam-covers/*`) remain public for catalog cards;
  // all actual exam assets require authentication and plan entitlement check.
  const isPublicCover = safeRel.startsWith('exam-covers/');
  if (!isPublicCover) {
    const auth = await requireAuthenticatedUser(req);
    if (auth.errorResponse) {
      return toHeadCompatibleError(auth.errorResponse, method);
    }

    const examId = extractExamIdFromAssetRelPath(safeRel);
    if (examId) {
      const tier = resolveEffectivePlanTier(auth.user);
      const access = canAccessExam(tier, examId);
      if (!access.allowed) {
        return toHeadCompatibleError(
          NextResponse.json(
            {
              error: access.reasonVi || 'Bộ đề này yêu cầu gói Tự Học trở lên.',
              requiredTier: access.requiredTier || 'self_study',
              upgradeUrl: '/bang-gia',
            },
            { status: 403, headers: PRIVATE_NO_STORE_HEADERS }
          ),
          method
        );
      }
    }
  }

  // 1. Prefer locally synced OTA file
  const otaFile = resolveOtaLocalFilePath(safeRel);
  if (otaFile) {
    const otaStat = await statRegularFile(otaFile);
    if (otaStat) {
      return serveLocalFileWithRange(req, otaFile, otaStat, safeRel, isPublicCover, method);
    }
  }

  // 2. Fallback to bundled public/ file
  const publicRoot = path.resolve(process.cwd(), 'public');
  const publicFile = path.resolve(publicRoot, safeRel);
  if (publicFile.startsWith(publicRoot + path.sep)) {
    const publicStat = await statRegularFile(publicFile);
    if (publicStat) {
      return serveLocalFileWithRange(req, publicFile, publicStat, safeRel, isPublicCover, method);
    }
  }

  // 3. Stream on-demand from public GitHub Release exam-catalog-latest (ideal for 14MB MP3s)
  const remoteUrl = getRemoteReleaseAssetUrl(safeRel);
  if (!remoteUrl) {
    return toHeadCompatibleError(
      NextResponse.json({ error: 'Asset not found' }, { status: 404 }),
      method
    );
  }

  try {
    const upstreamHeaders: Record<string, string> = {
      'User-Agent': 'WordNest-ExamOTA/2.14',
    };
    const range = method === 'GET' ? req.headers.get('range') : null;
    if (range) upstreamHeaders['Range'] = range;

    const upstream = await fetch(remoteUrl, {
      method,
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(25_000)]),
    });

    if (upstream.status === 416) {
      const headers = new Headers();
      headers.set('Accept-Ranges', 'bytes');
      const cr = upstream.headers.get('content-range');
      if (cr) headers.set('Content-Range', cr);
      return new NextResponse(null, { status: 416, headers });
    }

    if (!upstream.ok && upstream.status !== 206) {
      return toHeadCompatibleError(
        NextResponse.json({ error: 'Remote exam asset unavailable' }, { status: 404 }),
        method
      );
    }

    const respHeaders = new Headers();
    respHeaders.set('Content-Type', upstream.headers.get('content-type') || getMimeType(safeRel));
    respHeaders.set('Accept-Ranges', 'bytes');
    respHeaders.set(
      'Cache-Control',
      isPublicCover ? 'public, max-age=3600' : 'private, max-age=300'
    );
    for (const h of ['content-length', 'content-range']) {
      const val = upstream.headers.get(h);
      if (val) respHeaders.set(h, val);
    }

    if (method === 'HEAD') {
      await upstream.body?.cancel().catch(() => {});
      return new NextResponse(null, {
        status: 200,
        headers: respHeaders,
      });
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: respHeaders,
    });
  } catch {
    return toHeadCompatibleError(
      NextResponse.json({ error: 'Failed to stream remote exam asset' }, { status: 502 }),
      method
    );
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handleExamPackAssetRequest(req, 'GET');
}

export async function HEAD(req: NextRequest): Promise<NextResponse> {
  return handleExamPackAssetRequest(req, 'HEAD');
}
