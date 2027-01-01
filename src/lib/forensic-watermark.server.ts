/**
 * WordNest Forensic Invisible Watermarking Engine (Server-Only)
 *
 * Embeds a cryptographically derived 44-bit invisible frame (22 Zero-Width characters)
 * into server-delivered explanation prose so unauthorized scraping/re-distribution
 * can be traced back to the exact leaking account without degrading readability or
 * breaking verbatim evidence quotes.
 *
 * Frame layout (44 bits = 22 Zero-Width chars, 2 bits/char MSB-first):
 *   [4-bit Sync: 0b1011] + [32-bit UserTag = HMAC-SHA256(secret, userId)[0..3]] + [8-bit CRC-8/SMBUS]
 *
 * Alphabet (2-bit mapping):
 *   0b00 -> U+200B (ZERO WIDTH SPACE)
 *   0b01 -> U+200C (ZERO WIDTH NON-JOINER)
 *   0b10 -> U+200D (ZERO WIDTH JOINER)
 *   0b11 -> U+FEFF (ZERO WIDTH NO-BREAK SPACE / BOM)
 */

function assertServerRuntime(): void {
  if (typeof window !== 'undefined') {
    throw new Error('[forensic-watermark] This module is strictly server-only.');
  }
}

assertServerRuntime();

const ZW_ALPHABET = ['\u200B', '\u200C', '\u200D', '\uFEFF'] as const;
const ZW_TO_BITS = new Map<string, number>([
  ['\u200B', 0b00],
  ['\u200C', 0b01],
  ['\u200D', 0b10],
  ['\uFEFF', 0b11],
]);

export const WATERMARK_SYNC_NIBBLE = 0b1011;
export const WATERMARK_FRAME_BITS = 44;
export const WATERMARK_FRAME_CHARS = 22;

const EPHEMERAL_SECRET_SYMBOL = Symbol.for('wordnest.forensicWatermarkEphemeralSecret.v1');
const EPHEMERAL_WARNED_SYMBOL = Symbol.for('wordnest.forensicWatermarkWarned.v1');

const globalForWatermark = globalThis as unknown as Record<symbol, unknown>;

const textEncoder = new TextEncoder();

function getEphemeralProcessSecret(): string {
  const cached = globalForWatermark[EPHEMERAL_SECRET_SYMBOL];
  if (typeof cached === 'string' && cached.length >= 32) {
    return cached;
  }
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  const generated = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  globalForWatermark[EPHEMERAL_SECRET_SYMBOL] = generated;
  return generated;
}

/**
 * Resolves the HMAC secret used for forensic watermarking.
 * Priority:
 *  1. `process.env.FORENSIC_WATERMARK_SECRET`
 *  2. Domain-separated derivation from `process.env.WORDNEST_SESSION_SECRET`
 *  3. Ephemeral per-process CSPRNG secret (never hardcodes a static secret in production)
 */
export function resolveWatermarkSecret(): string {
  assertServerRuntime();
  const explicit = (process.env.FORENSIC_WATERMARK_SECRET || '').trim();
  if (explicit) return explicit;

  const sessionSecret = (process.env.WORDNEST_SESSION_SECRET || '').trim();
  if (sessionSecret) {
    return `wordnest:forensic-watermark:v1:${sessionSecret}`;
  }

  if (process.env.NODE_ENV === 'production' && !globalForWatermark[EPHEMERAL_WARNED_SYMBOL]) {
    globalForWatermark[EPHEMERAL_WARNED_SYMBOL] = true;
    console.warn(
      '[forensic-watermark] FORENSIC_WATERMARK_SECRET is not configured; using ephemeral per-process CSPRNG key.'
    );
  }
  return getEphemeralProcessSecret();
}

/**
 * Standard CRC-8/SMBUS (polynomial 0x07, init 0x00) over the 5-byte payload
 * `[syncNibble, tagByte3, tagByte2, tagByte1, tagByte0]`.
 */
export function computeWatermarkCrc8(syncNibble: number, userTag: number): number {
  const bytes = [
    syncNibble & 0x0f,
    (userTag >>> 24) & 0xff,
    (userTag >>> 16) & 0xff,
    (userTag >>> 8) & 0xff,
    userTag & 0xff,
  ];
  let crc = 0x00;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x80) !== 0) {
        crc = ((crc << 1) ^ 0x07) & 0xff;
      } else {
        crc = (crc << 1) & 0xff;
      }
    }
  }
  return crc & 0xff;
}

/**
 * Computes a deterministic 32-bit unsigned integer tag for `userId` using Web Crypto HMAC-SHA256.
 */
export async function compute32BitUserTag(userId: string, secret?: string): Promise<number> {
  assertServerRuntime();
  const normalizedUserId = String(userId || '').trim();
  if (!normalizedUserId) {
    throw new Error('[forensic-watermark] userId is required');
  }
  const keyMaterial = (secret && secret.trim()) || resolveWatermarkSecret();
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('[forensic-watermark] Web Crypto subtle API is unavailable');
  }
  const cryptoKey = await subtle.importKey(
    'raw',
    textEncoder.encode(keyMaterial),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await subtle.sign(
    'HMAC',
    cryptoKey,
    textEncoder.encode(`wordnest:wm:v1:${normalizedUserId}`)
  );
  const view = new DataView(sigBuf);
  return view.getUint32(0, false) >>> 0;
}

export function formatUserTagHex(userTag: number): string {
  return (userTag >>> 0).toString(16).padStart(8, '0');
}

function packWatermarkFrame(userTag: number): string {
  const tag = userTag >>> 0;
  const crc = computeWatermarkCrc8(WATERMARK_SYNC_NIBBLE, tag);
  // 44 bits packed into a BigInt: [4-bit sync][32-bit tag][8-bit crc]
  const packed =
    (BigInt(WATERMARK_SYNC_NIBBLE & 0x0f) << 40n) |
    (BigInt(tag) << 8n) |
    BigInt(crc & 0xff);

  let frame = '';
  for (let i = WATERMARK_FRAME_CHARS - 1; i >= 0; i--) {
    const shift = BigInt(i * 2);
    const twoBits = Number((packed >> shift) & 0x03n);
    frame += ZW_ALPHABET[twoBits];
  }
  return frame;
}

function tryDecodeFrameAt(run: string, offset: number): number | null {
  if (offset + WATERMARK_FRAME_CHARS > run.length) return null;
  let packed = 0n;
  for (let i = 0; i < WATERMARK_FRAME_CHARS; i++) {
    const bits = ZW_TO_BITS.get(run[offset + i]);
    if (bits === undefined) return null;
    packed = (packed << 2n) | BigInt(bits);
  }
  const sync = Number((packed >> 40n) & 0x0fn);
  if (sync !== WATERMARK_SYNC_NIBBLE) return null;
  const userTag = Number((packed >> 8n) & 0xffffffffn) >>> 0;
  const crc = Number(packed & 0xffn);
  const expectedCrc = computeWatermarkCrc8(sync, userTag);
  if (crc !== expectedCrc) return null;
  return userTag;
}

function findClosestWhitespaceIndex(text: string, targetIndex: number, excludeIndex?: number): number {
  let bestIdx = -1;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ' || ch === '\t' || ch === '\n') {
      if (excludeIndex !== undefined && i === excludeIndex) continue;
      const dist = Math.abs(i - targetIndex);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

/**
 * Embeds the 22-character invisible forensic watermark frame at two natural whitespace
 * boundaries (~25% and ~72% of the text) so it survives partial copy-paste excerpts.
 */
export async function encodeForensicWatermark(
  text: string,
  userId: string,
  secret?: string
): Promise<string> {
  assertServerRuntime();
  if (!text || typeof text !== 'string') return text;
  const normalizedUserId = String(userId || '').trim();
  if (!normalizedUserId) return text;

  const userTag = await compute32BitUserTag(normalizedUserId, secret);
  const frame = packWatermarkFrame(userTag);

  const pos1 = findClosestWhitespaceIndex(text, Math.floor(text.length * 0.25));
  if (pos1 < 0) {
    return `${text}${frame}`;
  }

  const pos2 = findClosestWhitespaceIndex(text, Math.floor(text.length * 0.72), pos1);
  if (pos2 < 0) {
    const insertAt = pos1 + 1;
    return `${text.slice(0, insertAt)}${frame}${text.slice(insertAt)}`;
  }

  const first = Math.min(pos1, pos2) + 1;
  const second = Math.max(pos1, pos2) + 1;
  return `${text.slice(0, first)}${frame}${text.slice(first, second)}${frame}${text.slice(second)}`;
}

export interface DecodedForensicWatermark {
  found: boolean;
  userTag: number | null;
  userTagHex: string | null;
  matches: number[];
  validFrameCount: number;
}

/**
 * Extracts and validates all 44-bit forensic watermark frames from a leaked text sample.
 * Rejects random noise via 4-bit Sync header + 8-bit CRC-8 verification.
 */
export function decodeForensicWatermark(leakedText: string): DecodedForensicWatermark {
  assertServerRuntime();
  if (!leakedText || typeof leakedText !== 'string') {
    return { found: false, userTag: null, userTagHex: null, matches: [], validFrameCount: 0 };
  }

  const tagCounts = new Map<number, number>();
  let validFrameCount = 0;

  let i = 0;
  while (i < leakedText.length) {
    if (!ZW_TO_BITS.has(leakedText[i])) {
      i += 1;
      continue;
    }
    let j = i;
    while (j < leakedText.length && ZW_TO_BITS.has(leakedText[j])) {
      j += 1;
    }
    const run = leakedText.slice(i, j);
    if (run.length >= WATERMARK_FRAME_CHARS) {
      let offset = 0;
      while (offset + WATERMARK_FRAME_CHARS <= run.length) {
        const decodedTag = tryDecodeFrameAt(run, offset);
        if (decodedTag !== null) {
          tagCounts.set(decodedTag, (tagCounts.get(decodedTag) || 0) + 1);
          validFrameCount += 1;
          offset += WATERMARK_FRAME_CHARS;
        } else {
          offset += 1;
        }
      }
    }
    i = j;
  }

  if (tagCounts.size === 0) {
    return { found: false, userTag: null, userTagHex: null, matches: [], validFrameCount: 0 };
  }

  const ranked = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]);
  const primaryTag = ranked[0][0];
  return {
    found: true,
    userTag: primaryTag,
    userTagHex: formatUserTagHex(primaryTag),
    matches: ranked.map(([tag]) => tag),
    validFrameCount,
  };
}

export interface WatermarkableExplanationEntry {
  answer?: string;
  explanationVi: string;
  translationVi?: string;
  distractorAnalysisVi?: string;
  evidenceQuote?: string;
  trapNoteVi?: string;
  theoryTitle?: string;
  theoryFormula?: string;
  vocabItems?: Array<{
    word: string;
    phonetic?: string;
    meaning: string;
    type?: string;
  }>;
}

/**
 * Watermarks ONLY prose explanation fields (`explanationVi`, `distractorAnalysisVi`, `trapNoteVi`).
 * NEVER mutates `evidenceQuote`, `answer`, or structured metadata so verbatim highlight & grading stay 100% intact.
 */
export async function watermarkExplanationEntry<T extends WatermarkableExplanationEntry>(
  entry: T,
  userId: string,
  secret?: string
): Promise<T> {
  assertServerRuntime();
  if (!entry || !userId) return entry;

  const [explanationVi, distractorAnalysisVi, trapNoteVi] = await Promise.all([
    typeof entry.explanationVi === 'string' && entry.explanationVi.length > 0
      ? encodeForensicWatermark(entry.explanationVi, userId, secret)
      : Promise.resolve(entry.explanationVi),
    typeof entry.distractorAnalysisVi === 'string' && entry.distractorAnalysisVi.length > 0
      ? encodeForensicWatermark(entry.distractorAnalysisVi, userId, secret)
      : Promise.resolve(entry.distractorAnalysisVi),
    typeof entry.trapNoteVi === 'string' && entry.trapNoteVi.length > 0
      ? encodeForensicWatermark(entry.trapNoteVi, userId, secret)
      : Promise.resolve(entry.trapNoteVi),
  ]);

  return {
    ...entry,
    explanationVi,
    ...(entry.distractorAnalysisVi !== undefined ? { distractorAnalysisVi } : {}),
    ...(entry.trapNoteVi !== undefined ? { trapNoteVi } : {}),
  };
}
