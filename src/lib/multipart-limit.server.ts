/**
 * Incremental byte-capped request body & multipart/form-data reader (T5-10).
 * Protects Node.js API routes against chunked-encoding OOM DoS where attackers
 * omit or spoof the `Content-Length` header.
 */

export const MAX_TUTOR_COMPANION_MULTIPART_BYTES = 12 * 1024 * 1024; // 12 MB (8 MB audio + multipart framing)
export const MAX_TUTOR_STT_MULTIPART_BYTES = 8 * 1024 * 1024; // 8 MB (6 MB audio + multipart framing)

export type BoundedBodyReadResult =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; status: 400 | 413 };

export type BoundedMultipartResult =
  | { ok: true; formData: FormData; totalBytes: number }
  | { ok: false; status: 400 | 413 };

export interface BoundedRequestBodyLike {
  body: ReadableStream<Uint8Array> | null;
  headers: Pick<Headers, 'get'>;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

export interface BoundedMultipartRequestLike extends BoundedRequestBodyLike {
  url: string;
  method: string;
}

/**
 * Reads raw request bytes incrementally while enforcing a hard `maxBytes` cap.
 * Cancels the underlying ReadableStream immediately upon overflow so unbounded
 * chunked uploads can never exhaust server memory.
 */
export async function readRequestBodyWithByteLimit(
  request: BoundedRequestBodyLike,
  maxBytes: number
): Promise<BoundedBodyReadResult> {
  const safeMax = Math.max(0, Math.floor(maxBytes));
  const declaredHeader = request.headers.get('content-length');
  if (declaredHeader !== null && declaredHeader.trim() !== '') {
    const declaredLen = Number(declaredHeader);
    if (Number.isFinite(declaredLen) && declaredLen > safeMax) {
      if (request.body) {
        try {
          await request.body.cancel();
        } catch {
          // Ignore cancel errors
        }
      }
      return { ok: false, status: 413 };
    }
  }

  if (!request.body) {
    try {
      const ab = await request.arrayBuffer();
      if (ab.byteLength > safeMax) {
        return { ok: false, status: 413 };
      }
      return { ok: true, bytes: new Uint8Array(ab) };
    } catch {
      return { ok: false, status: 400 };
    }
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      totalBytes += value.byteLength;
      if (totalBytes > safeMax) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => {});
    return { ok: false, status: 400 };
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore if already released
    }
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes: merged };
}

/**
 * Reads a `multipart/form-data` request up to `maxBytes` and parses `FormData`
 * from the bounded byte buffer (safe against `Transfer-Encoding: chunked` DoS).
 */
export async function parseMultipartFormDataWithByteLimit(
  request: BoundedMultipartRequestLike,
  maxBytes: number
): Promise<BoundedMultipartResult> {
  const read = await readRequestBodyWithByteLimit(request, maxBytes);
  if (!read.ok) return read;

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) {
    headers.set('content-type', contentType);
  }

  const boundedCopy = new Uint8Array(read.bytes);
  const boundedRequest = new Request(request.url || 'http://localhost/upload', {
    method: request.method && request.method !== 'GET' && request.method !== 'HEAD' ? request.method : 'POST',
    headers,
    body: boundedCopy,
  });

  try {
    const formData = await boundedRequest.formData();
    return { ok: true, formData, totalBytes: read.bytes.byteLength };
  } catch {
    return { ok: false, status: 400 };
  }
}
