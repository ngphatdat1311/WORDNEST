import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { getExclusiveWordNestAssetSet } from '@/lib/ai-generated-exams';
import {
  getRemoteReleaseAssetUrl,
  resolveOtaLocalFilePath,
  sanitizeOtaRelPath,
} from '@/lib/exam-ota-store.server';
import {
  isExternalCopyrightedExamsEnabled,
  isWordNestExclusiveAssetPath,
} from '@/lib/feature-flags';

export const runtime = 'nodejs';
export const maxDuration = 30;

const EXCLUSIVE_WORDNEST_ASSETS = getExclusiveWordNestAssetSet();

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

function serveLocalFileWithRange(req: NextRequest, filePath: string, relPath: string): NextResponse {
  const stat = fs.statSync(/*turbopackIgnore: true*/ filePath);
  const total = stat.size;
  const contentType = getMimeType(relPath);

  // Rewrite embedded \includegraphics{/exam-images/...} in OTA .tex to /api/exam-pack-asset when not in public/
  if (relPath.endsWith('.tex')) {
    let tex = fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8');
    tex = tex.replace(/(\\includegraphics(?:\[[^\]]*\])?\{)([^}]+)(\})/g, (full, pre, src, post) => {
      const clean = sanitizeOtaRelPath(src);
      if (!clean) return full;
      const inPublic = fs.existsSync(/*turbopackIgnore: true*/ path.join(process.cwd(), 'public', clean));
      if (inPublic) return full;
      return `${pre}/api/exam-pack-asset?path=${encodeURIComponent(clean)}${post}`;
    });
    return new NextResponse(tex, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  const rangeHeader = req.headers.get('range');
  if (rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader.trim())) {
    const [startStr, endStr] = rangeHeader.replace(/^bytes=/i, '').split('-');
    const start = startStr ? Math.min(Number(startStr), total - 1) : 0;
    const end = endStr ? Math.min(Number(endStr), total - 1) : total - 1;
    if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start >= 0) {
      const chunkLen = end - start + 1;
      const fd = fs.openSync(/*turbopackIgnore: true*/ filePath, 'r');
      const buf = Buffer.alloc(chunkLen);
      try {
        fs.readSync(fd, buf, 0, chunkLen, start);
      } finally {
        fs.closeSync(fd);
      }
      return new NextResponse(buf, {
        status: 206,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(chunkLen),
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }
  }

  const buf = fs.readFileSync(/*turbopackIgnore: true*/ filePath);
  return new NextResponse(buf, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(total),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

export async function GET(req: NextRequest) {
  const rawPath = req.nextUrl.searchParams.get('path') || '';
  const safeRel = sanitizeOtaRelPath(rawPath);
  if (!safeRel) {
    return NextResponse.json({ error: 'Invalid asset path' }, { status: 400 });
  }

  if (
    !isExternalCopyrightedExamsEnabled() &&
    !EXCLUSIVE_WORDNEST_ASSETS.has(safeRel) &&
    !isWordNestExclusiveAssetPath(safeRel)
  ) {
    return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
  }

  // 1. Prefer locally synced OTA file
  const otaFile = resolveOtaLocalFilePath(safeRel);
  if (otaFile && fs.existsSync(/*turbopackIgnore: true*/ otaFile)) {
    return serveLocalFileWithRange(req, otaFile, safeRel);
  }

  // 2. Fallback to bundled public/ file
  const publicRoot = path.resolve(process.cwd(), 'public');
  const publicFile = path.resolve(publicRoot, safeRel);
  if (publicFile.startsWith(publicRoot + path.sep) && fs.existsSync(/*turbopackIgnore: true*/ publicFile)) {
    return serveLocalFileWithRange(req, publicFile, safeRel);
  }

  // 3. Stream on-demand from public GitHub Release exam-catalog-latest (ideal for 14MB MP3s)
  const remoteUrl = getRemoteReleaseAssetUrl(safeRel);
  if (!remoteUrl) {
    return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
  }

  try {
    const upstreamHeaders: Record<string, string> = {
      'User-Agent': 'WordNest-ExamOTA/2.14',
    };
    const range = req.headers.get('range');
    if (range) upstreamHeaders['Range'] = range;

    const upstream = await fetch(remoteUrl, {
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(25_000)]),
    });

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json({ error: 'Remote exam asset unavailable' }, { status: 404 });
    }

    const respHeaders = new Headers();
    respHeaders.set('Content-Type', upstream.headers.get('content-type') || getMimeType(safeRel));
    respHeaders.set('Accept-Ranges', 'bytes');
    respHeaders.set('Cache-Control', 'public, max-age=3600');
    for (const h of ['content-length', 'content-range']) {
      const val = upstream.headers.get(h);
      if (val) respHeaders.set(h, val);
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: respHeaders,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to stream remote exam asset' }, { status: 502 });
  }
}
