/**
 * RFC 9110 HTTP byte-range parser with bounded streaming chunk size.
 * Shared by media streaming endpoints (e.g., `/api/exam-pack-asset`).
 */

export const MAX_PARTIAL_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MB cap per 206 chunk

export type ParsedByteRangeResult =
  | {
      ok: true;
      start: number;
      end: number;
      chunkLength: number;
      totalSize: number;
      contentRange: string;
    }
  | {
      ok: false;
      status: 416;
      contentRange: string;
    };

export function parseHttpByteRange(
  rangeHeader: string,
  fileSize: number,
  maxChunkBytes: number = MAX_PARTIAL_CHUNK_BYTES
): ParsedByteRangeResult {
  const safeTotal = Number.isSafeInteger(fileSize) && fileSize >= 0 ? fileSize : 0;
  const unsatisfiable = (): ParsedByteRangeResult => ({
    ok: false,
    status: 416,
    contentRange: `bytes */${safeTotal}`,
  });

  if (safeTotal <= 0) {
    return unsatisfiable();
  }

  const safeCap =
    Number.isSafeInteger(maxChunkBytes) && maxChunkBytes > 0
      ? maxChunkBytes
      : MAX_PARTIAL_CHUNK_BYTES;

  const trimmed = rangeHeader.trim();
  const match = /^bytes=(\d*)-(\d*)$/i.exec(trimmed);
  if (!match) {
    return unsatisfiable();
  }

  const [, startStr, endStr] = match;
  if (!startStr && !endStr) {
    return unsatisfiable();
  }

  // Suffix-byte-range-spec: bytes=-N (last N bytes of the representation)
  if (!startStr && endStr) {
    const suffixLength = Number(endStr);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return unsatisfiable();
    }
    const start = suffixLength >= safeTotal ? 0 : safeTotal - suffixLength;
    const end = Math.min(safeTotal - 1, start + safeCap - 1);
    const chunkLength = end - start + 1;
    return {
      ok: true,
      start,
      end,
      chunkLength,
      totalSize: safeTotal,
      contentRange: `bytes ${start}-${end}/${safeTotal}`,
    };
  }

  const start = Number(startStr);
  if (!Number.isSafeInteger(start) || start < 0 || start >= safeTotal) {
    return unsatisfiable();
  }

  // Open-ended range: bytes=start-
  if (!endStr) {
    const end = Math.min(safeTotal - 1, start + safeCap - 1);
    const chunkLength = end - start + 1;
    return {
      ok: true,
      start,
      end,
      chunkLength,
      totalSize: safeTotal,
      contentRange: `bytes ${start}-${end}/${safeTotal}`,
    };
  }

  // Explicit closed range: bytes=start-end
  const requestedEnd = Number(endStr);
  if (!Number.isSafeInteger(requestedEnd) || start > requestedEnd) {
    return unsatisfiable();
  }

  const clampedEnd = Math.min(safeTotal - 1, requestedEnd);
  const end = Math.min(clampedEnd, start + safeCap - 1);
  const chunkLength = end - start + 1;
  return {
    ok: true,
    start,
    end,
    chunkLength,
    totalSize: safeTotal,
    contentRange: `bytes ${start}-${end}/${safeTotal}`,
  };
}
