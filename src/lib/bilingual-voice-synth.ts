/**
 * Bilingual Voice Splitter & Seamless MPEG-2 MP3 Assembler.
 * Splits mixed Vietnamese + English teacher scripts into clean language runs
 * so Vietnamese runs on Brian Multilingual and English runs on Ava Multilingual,
 * with a clean natural MPEG-2 silence micro-pause at every language transition.
 */

export interface BilingualVoiceSegment {
  lang: 'vi' | 'en';
  text: string;
}

const VIETNAMESE_DIACRITIC_RE =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

const COMMON_UNACCENTED_VI_WORDS = new Set([
  'ai', 'an', 'anh', 'ba', 'ban', 'bao', 'bay', 'ben', 'bi', 'biet', 'bo', 'bon', 'buoc',
  'ca', 'cac', 'cach', 'cai', 'can', 'cau', 'chac', 'cham', 'chan', 'chay', 'chi', 'chia',
  'chinh', 'cho', 'chon', 'chot', 'chu', 'chua', 'chung', 'chuyen', 'co', 'con', 'cong',
  'cu', 'cua', 'cung', 'da', 'dan', 'dang', 'danh', 'dap', 'dat', 'dau', 'day', 'de', 'dem',
  'den', 'di', 'diem', 'dien', 'do', 'doc', 'doi', 'dong', 'du', 'dung', 'duoc', 'em', 'gap',
  'ghi', 'gi', 'gia', 'giai', 'giang', 'giao', 'giup', 'goi', 'hai', 'hay', 'het', 'hieu',
  'hinh', 'ho', 'hoa', 'hoac', 'hoc', 'hoi', 'hom', 'hon', 'huong', 'it', 'ke', 'kem', 'ket',
  'kha', 'khac', 'khi', 'kho', 'khong', 'khuc', 'kia', 'ky', 'la', 'lai', 'lam', 'lan', 'lap',
  'lay', 'len', 'lien', 'lo', 'loai', 'loi', 'luc', 'luon', 'luu', 'ma', 'manh', 'mat', 'may',
  'meo', 'minh', 'mo', 'moi', 'mot', 'muon', 'na', 'nam', 'nao', 'nay', 'nen', 'neu', 'ngay',
  'nghe', 'nghi', 'nghia', 'ngoai', 'ngu', 'nguoi', 'nha', 'nhan', 'nhanh', 'nhau', 'nhe',
  'nhieu', 'nhin', 'nho', 'nhom', 'nhu', 'nhung', 'noi', 'nua', 'nuoc', 'o', 'on', 'phan',
  'phat', 'phi', 'phong', 'phuong', 'qua', 'quan', 'quay', 'quen', 'ra', 'rang', 'rat', 'rieng',
  'ro', 'roi', 'rut', 'sai', 'sang', 'sao', 'sat', 'sau', 'se', 'so', 'song', 'su', 'sua',
  'suy', 'ta', 'tai', 'tam', 'tang', 'tao', 'tap', 'tat', 'ten', 'thang', 'thanh', 'thao',
  'thay', 'the', 'them', 'theo', 'thi', 'thich', 'thieu', 'thoai', 'thoi', 'thong', 'thu',
  'thuc', 'thuong', 'tieng', 'tiep', 'tim', 'tinh', 'to', 'toan', 'toi', 'tot', 'tra', 'tranh',
  'tren', 'tro', 'trong', 'truoc', 'tu', 'tuc', 'tuy', 'va', 'vai', 'van', 'vao', 'vay', 've',
  'vi', 'viec', 'viet', 'vo', 'voi', 'vua', 'xem', 'xong', 'xuong', 'y', 'yeu',
]);

function looksLikeEnglishChunk(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  if (VIETNAMESE_DIACRITIC_RE.test(clean)) return false;

  const words = clean.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || [];
  if (words.length === 0) return false;

  // Single letter option (A, B, C, D) stays Vietnamese ("đáp án B")
  if (words.length === 1 && words[0].length <= 2) return false;

  // If >= 2 alphabetic words with no Vietnamese diacritics and majority aren't unaccented Vietnamese
  const nonViCount = words.filter((w) => !COMMON_UNACCENTED_VI_WORDS.has(w.toLowerCase())).length;
  if (words.length >= 2) {
    return nonViCount >= Math.ceil(words.length * 0.6);
  }

  // Single word: must be >= 4 chars and clearly English (not a common unaccented Vietnamese word)
  const w = (words[0] || '').toLowerCase();
  if (w.length < 4 || COMMON_UNACCENTED_VI_WORDS.has(w)) return false;
  // Common English word patterns (f, j, w, z, double consonants, English suffixes)
  return /[fjwz]|(tion|sion|ment|ness|able|ible|ing|ed|ous|ive|ful|less|ly|er|or|ist|ize|ise|ate|ship|hood|ward|th|sh|ch|ck|gh|ph|qu|wh|wr|kn|ps|sc|sk|sl|sm|sn|sp|st|sw|tr|tw|bl|br|cl|cr|dr|fl|fr|gl|gr|pl|pr)$/i.test(
    w
  );
}

function splitPlainChunkAuto(text: string): BilingualVoiceSegment[] {
  const out: BilingualVoiceSegment[] = [];
  // First split on quoted segments ("..." or “...” or '...') which are commonly English quotes
  const quoteRe = /(["“”'][^"“”']{2,180}["“”'])/g;
  const parts = text.split(quoteRe);

  for (const part of parts) {
    if (!part) continue;
    const isQuoted =
      (part.startsWith('"') && part.endsWith('"')) ||
      (part.startsWith('“') && part.endsWith('”')) ||
      (part.startsWith("'") && part.endsWith("'"));

    if (isQuoted) {
      const inner = part.slice(1, -1).trim();
      if (inner && looksLikeEnglishChunk(inner)) {
        out.push({ lang: 'en', text: inner });
        continue;
      }
      if (inner) {
        out.push({ lang: 'vi', text: inner });
      }
      continue;
    }

    // For unquoted prose, detect inline English multi-word runs (strictly bounded by non-letter chars so Vietnamese words with diacritics are NEVER split!)
    const tokenRe =
      /(?<!\p{L})([A-Za-z]+(?:['-][A-Za-z]+)*(?:\s+[A-Za-z]+(?:['-][A-Za-z]+)*)*)(?!\p{L})/gu;
    let lastIdx = 0;
    let m: RegExpExecArray | null;
    while ((m = tokenRe.exec(part)) !== null) {
      const candidate = m[0];
      const candWords = candidate.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || [];
      // Avoid switching for abbreviations like Part 1, TOEIC, IELTS, ETS or single short words
      const isAcronymOrPart =
        /^(?:TOEIC|IELTS|ETS|YBM|PDF|AI|Part|Test|Audio|Script|Transcript)$/i.test(candidate.trim());
      const isEnglishRun =
        !isAcronymOrPart &&
        (candWords.length >= 2
          ? looksLikeEnglishChunk(candidate)
          : candWords.length === 1 && candWords[0].length >= 5 && looksLikeEnglishChunk(candidate));

      if (isEnglishRun) {
        const before = part.slice(lastIdx, m.index).trim();
        if (before) out.push({ lang: 'vi', text: before });
        out.push({ lang: 'en', text: candidate.trim() });
        lastIdx = m.index + candidate.length;
      }
    }
    const tail = part.slice(lastIdx).trim();
    if (tail) out.push({ lang: 'vi', text: tail });
  }

  return out;
}

/**
 * Splits a teacher voice script into ordered Vietnamese & English runs.
 * Honors explicit <en>...</en> tags first, then auto-detects quoted & inline English phrases.
 */
export function splitBilingualVoiceSegments(rawText: string): BilingualVoiceSegment[] {
  const cleaned = String(rawText || '')
    .replace(/[*_`#~•]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];

  const rawSegments: BilingualVoiceSegment[] = [];
  const enTagRe = /<en>([\s\S]*?)<\/en>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = enTagRe.exec(cleaned)) !== null) {
    const before = cleaned.slice(lastIndex, match.index).trim();
    if (before) {
      rawSegments.push(...splitPlainChunkAuto(before));
    }
    const enInner = (match[1] || '').replace(/^["“']+|["”']+$/g, '').trim();
    if (enInner) {
      // Keep standalone single option letters (A/B/C/D or (A)-(D)) in Vietnamese so we don't micro-switch voices for one letter
      const lang: 'vi' | 'en' = /^\(?[A-D]\)?$/i.test(enInner) ? 'vi' : 'en';
      rawSegments.push({ lang, text: enInner });
    }
    lastIndex = match.index + match[0].length;
  }

  const remainder = cleaned.slice(lastIndex).trim();
  if (remainder) {
    rawSegments.push(...splitPlainChunkAuto(remainder));
  }

  // Merge adjacent segments of the same language and drop punctuation-only slivers
  const merged: BilingualVoiceSegment[] = [];
  for (const seg of rawSegments) {
    const cleanSegText = seg.text.replace(/^[,;:.\-–—\s]+|[\s]+$/g, '').trim();
    if (!cleanSegText || !/[A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF]/.test(cleanSegText)) {
      // Attach lone terminal punctuation to previous segment if present
      if (merged.length > 0 && /^[.!?]+$/.test(seg.text.trim())) {
        merged[merged.length - 1].text += seg.text.trim();
      }
      continue;
    }
    const prev = merged[merged.length - 1];
    if (prev && prev.lang === seg.lang) {
      prev.text = `${prev.text} ${cleanSegText}`.replace(/\s+([.,!?;:])/g, '$1');
    } else {
      merged.push({ lang: seg.lang, text: cleanSegText });
    }
  }

  return merged;
}

/**
 * Exact 144-byte MPEG-2 Layer III (24kHz, 48kbps, Mono) silent frame.
 * Matches Edge Neural output format `audio-24khz-48kbitrate-mono-mp3` bit-for-bit (24ms/frame).
 */
const MPEG2_24KHZ_48KBPS_MONO_FRAME_BYTES = 144;
const MPEG2_24KHZ_FRAME_DURATION_MS = 24;

export function buildMp3SilenceBuffer(durationMs: number): Uint8Array {
  const safeMs = Math.max(0, Math.min(2000, Math.round(durationMs)));
  const frameCount = Math.max(1, Math.round(safeMs / MPEG2_24KHZ_FRAME_DURATION_MS));
  const out = new Uint8Array(frameCount * MPEG2_24KHZ_48KBPS_MONO_FRAME_BYTES);
  for (let i = 0; i < frameCount; i++) {
    const off = i * MPEG2_24KHZ_48KBPS_MONO_FRAME_BYTES;
    out[off] = 0xff;
    out[off + 1] = 0xf3;
    out[off + 2] = 0x64;
    out[off + 3] = 0xc4;
    // Remaining 140 bytes are zero = clean digital silence frame in MPEG-2 Layer III
  }
  return out;
}

function stripId3v2Prefix(bytes: Uint8Array): Uint8Array {
  if (bytes.byteLength > 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    const size =
      ((bytes[6] & 0x7f) << 21) |
      ((bytes[7] & 0x7f) << 14) |
      ((bytes[8] & 0x7f) << 7) |
      (bytes[9] & 0x7f);
    const start = 10 + size;
    if (start < bytes.byteLength) return bytes.subarray(start);
  }
  return bytes;
}

/**
 * Concatenates multiple MPEG-2 24kHz 48kbps Mono MP3 chunks into a single valid MP3 stream,
 * inserting a clean natural micro-pause whenever the spoken language switches (VI <-> EN).
 */
export function concatMp3ChunksWithPause(
  chunks: Array<{ lang: 'vi' | 'en'; bytes: Uint8Array }>,
  switchPauseMs = 150
): Uint8Array {
  const parts: Uint8Array[] = [];
  let totalLen = 0;
  const pauseBuf = switchPauseMs > 0 ? buildMp3SilenceBuffer(switchPauseMs) : null;

  for (let i = 0; i < chunks.length; i++) {
    const cur = chunks[i];
    if (!cur.bytes || cur.bytes.byteLength === 0) continue;
    if (i > 0 && pauseBuf && chunks[i - 1].lang !== cur.lang) {
      parts.push(pauseBuf);
      totalLen += pauseBuf.byteLength;
    }
    const clean = stripId3v2Prefix(cur.bytes);
    parts.push(clean);
    totalLen += clean.byteLength;
  }

  const combined = new Uint8Array(totalLen);
  let offset = 0;
  for (const p of parts) {
    combined.set(p, offset);
    offset += p.byteLength;
  }
  return combined;
}
